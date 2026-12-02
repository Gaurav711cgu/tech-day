from __future__ import annotations

import csv
import io
from pathlib import Path
from typing import Dict, List, Optional
import uuid

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from backend.domain.models import (
    AdminOverrideRequest,
    AllocationExplanation,
    AllocationRunResult,
    AssessmentPackage,
    AssessmentSubmission,
    AuditLogEntry,
    CompetencyProfile,
    Faculty,
    FacultyCreate,
    LoginRequest,
    LoginResponse,
    MentoringStyle,
    PairwiseCompatibility,
    SimulationRequest,
    Student,
    StudentCreate,
    UserRole,
    WeightConfig,
)
from backend.engines.assessment import (
    build_assessment_package,
    evaluate_assessment_submission,
)
from backend.engines.explainer import build_allocation_run_result
from backend.engines.matching import build_compatibility_matrix
from backend.engines.optimization import solve_fair_allocation, solve_greedy_allocation
from backend.services.gemini_client import (
    generate_ai_explanation,
    is_gemini_configured,
    parse_nl_what_if,
)
from backend.services.store import store

app = FastAPI(
    title="GuideWise AI – Hybrid Evidence-Based Faculty Allocation System",
    version="1.0.0",
    description="Hybrid profile + dynamic mentorship assessment + fairness-aware MILP faculty allocation API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _ensure_initial_allocation() -> None:
    """Compute initial matrix and allocation if store has none yet."""
    if not store.latest_matrix:
        store.latest_matrix = build_compatibility_matrix(
            store.students, store.faculty, store.evidences, store.weights
        )
    if store.latest_allocation is None:
        hybrid_assign = solve_fair_allocation(
            store.students, store.faculty, store.latest_matrix, use_hybrid=True
        )
        trad_assign = solve_fair_allocation(
            store.students, store.faculty, store.latest_matrix, use_hybrid=False
        )
        greedy_assign = solve_greedy_allocation(
            store.students, store.faculty, store.latest_matrix
        )
        store.latest_allocation = build_allocation_run_result(
            students=store.students,
            faculty_list=store.faculty,
            matrix=store.latest_matrix,
            evidences=store.evidences,
            hybrid_assignments=hybrid_assign,
            traditional_assignments=trad_assign,
            weights=store.weights,
            greedy_assignments=greedy_assign,
        )
        store.save()


@app.on_event("startup")
def on_startup() -> None:
    _ensure_initial_allocation()


@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "service": "GuideWise AI"}


@app.get("/system/ai-status")
def ai_status() -> Dict[str, object]:
    return {
        "gemini_configured": is_gemini_configured(),
        "embedding_model": "gemini-embedding-001 (3072-dim)" if is_gemini_configured() else "tfidf-fallback",
    }


@app.post("/auth/login", response_model=LoginResponse)
def login(req: LoginRequest) -> LoginResponse:
    entity_id: Optional[str] = None
    if req.role == UserRole.STUDENT:
        match = next(
            (s for s in store.students if s.student_id.lower() == req.username.lower() or s.name.lower() == req.username.lower()),
            store.students[0] if store.students else None,
        )
        entity_id = match.student_id if match else None
    elif req.role == UserRole.FACULTY:
        match = next(
            (f for f in store.faculty if f.faculty_id.lower() == req.username.lower() or f.name.lower() == req.username.lower()),
            store.faculty[0] if store.faculty else None,
        )
        entity_id = match.faculty_id if match else None

    store.add_audit(req.username, "LOGIN", f"Authenticated as {req.role.value} ({entity_id or 'admin'})")
    return LoginResponse(
        token=f"gw-{req.role.value}-{uuid.uuid4().hex[:12]}",
        username=req.username,
        role=req.role,
        entity_id=entity_id,
    )


@app.get("/students", response_model=List[Student])
def list_students() -> List[Student]:
    return store.students


@app.post("/students", response_model=Student)
def create_or_update_student(payload: StudentCreate) -> Student:
    sid = payload.student_id or f"ST{101 + len(store.students)}"
    existing_idx = next(
        (i for i, s in enumerate(store.students) if s.student_id == sid), None
    )
    if existing_idx is not None:
        old = store.students[existing_idx]
        updated = Student(
            **payload.model_dump(exclude={"student_id"}),
            student_id=sid,
            assessment_completed=old.assessment_completed,
            verified_skills=old.verified_skills,
            knowledge_gaps=old.knowledge_gaps,
            missing_evidence=old.missing_evidence,
        )
        store.students[existing_idx] = updated
        store.add_audit("STUDENT_PORTAL", "STUDENT_UPDATED", f"Updated student {sid} ({updated.name})")
        return updated

    new_student = Student(
        **payload.model_dump(exclude={"student_id"}),
        student_id=sid,
        assessment_completed=False,
        verified_skills=[],
        knowledge_gaps=[],
        missing_evidence=True,
    )
    store.students.append(new_student)
    store.add_audit("STUDENT_PORTAL", "STUDENT_CREATED", f"Registered student {sid} ({new_student.name})")
    return new_student


@app.get("/students/{student_id}", response_model=Student)
def get_student(student_id: str) -> Student:
    student = next((s for s in store.students if s.student_id == student_id), None)
    if not student:
        raise HTTPException(status_code=404, detail=f"Student {student_id} not found")
    return student


@app.post("/students/bulk-csv")
async def upload_students_csv(file: UploadFile = File(...)) -> Dict[str, object]:
    content = (await file.read()).decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(content))
    required_cols = {"name", "project_domain", "project_interest"}
    if not reader.fieldnames or not required_cols.issubset({c.strip() for c in reader.fieldnames}):
        raise HTTPException(
            status_code=400,
            detail="Invalid CSV schema. Required columns: name, project_domain, project_interest",
        )
    added = 0
    errors: List[str] = []
    for row_num, row in enumerate(reader, start=2):
        name = (row.get("name") or "").strip()
        domain = (row.get("project_domain") or "").strip()
        interest = (row.get("project_interest") or "").strip()
        if not name or not domain or not interest:
            errors.append(f"Row {row_num}: missing required name/project_domain/project_interest")
            continue
        try:
            cgpa = float(row.get("cgpa") or 8.0)
            if not (0.0 <= cgpa <= 10.0):
                raise ValueError("CGPA out of range [0, 10]")
        except ValueError as exc:
            errors.append(f"Row {row_num}: invalid cgpa ({exc})")
            continue

        sid = (row.get("student_id") or "").strip() or f"ST{101 + len(store.students)}"
        skills = [x.strip() for x in (row.get("claimed_skills") or "").split(";") if x.strip()]
        prefs = [x.strip() for x in (row.get("ranked_preferences") or "").split(";") if x.strip()]
        create_or_update_student(
            StudentCreate(
                student_id=sid,
                name=name,
                email=(row.get("email") or "").strip(),
                cgpa=cgpa,
                project_domain=domain,
                project_interest=interest,
                claimed_skills=skills,
                project_description=(row.get("project_description") or "").strip(),
                ranked_preferences=prefs,
                availability_slot=(row.get("availability_slot") or "Morning").strip(),
            )
        )
        added += 1

    store.add_audit("ADMIN", "BULK_CSV_STUDENTS", f"Imported {added} students ({len(errors)} validation errors)")
    return {"imported": added, "errors": errors, "total_students": len(store.students)}


@app.get("/faculty", response_model=List[Faculty])
def list_faculty() -> List[Faculty]:
    return store.faculty


@app.post("/faculty", response_model=Faculty)
def create_or_update_faculty(payload: FacultyCreate) -> Faculty:
    fid = payload.faculty_id or f"FAC-{chr(65 + len(store.faculty))}"
    existing_idx = next(
        (i for i, f in enumerate(store.faculty) if f.faculty_id == fid), None
    )
    fac = Faculty(**payload.model_dump(exclude={"faculty_id"}), faculty_id=fid)
    if existing_idx is not None:
        store.faculty[existing_idx] = fac
        store.add_audit("FACULTY_PORTAL", "FACULTY_UPDATED", f"Updated faculty {fid} ({fac.name})")
    else:
        store.faculty.append(fac)
        store.add_audit("FACULTY_PORTAL", "FACULTY_CREATED", f"Added faculty {fid} ({fac.name})")
    return fac


@app.patch("/faculty/{faculty_id}", response_model=Faculty)
def patch_faculty(faculty_id: str, updates: Dict[str, object]) -> Faculty:
    idx = next((i for i, f in enumerate(store.faculty) if f.faculty_id == faculty_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail=f"Faculty {faculty_id} not found")
    current = store.faculty[idx].model_dump()
    for k in ("available", "max_capacity", "mentoring_style", "expertise_areas", "eligible_domains", "availability_slot", "guidance_samples", "preferred_students", "rejected_students"):
        if k in updates:
            current[k] = updates[k]
    updated = Faculty(**current)
    store.faculty[idx] = updated
    store.add_audit("FACULTY_PORTAL", "FACULTY_PATCHED", f"Updated {faculty_id}: {list(updates.keys())}")
    return updated


@app.get("/assessments/{student_id}", response_model=AssessmentPackage)
def get_assessment(
    student_id: str,
    faculty_id: Optional[str] = Query(default=None),
) -> AssessmentPackage:
    student = get_student(student_id)
    target_fid = faculty_id or (student.ranked_preferences[0] if student.ranked_preferences else store.faculty[0].faculty_id)
    faculty = next((f for f in store.faculty if f.faculty_id == target_fid), store.faculty[0])
    return build_assessment_package(student, faculty, store.question_bank)


@app.post("/assessments/submit")
def submit_assessment(submission: AssessmentSubmission) -> Dict[str, object]:
    student = get_student(submission.student_id)
    faculty = next((f for f in store.faculty if f.faculty_id == submission.faculty_id), None)
    if not faculty:
        raise HTTPException(status_code=404, detail=f"Faculty {submission.faculty_id} not found")

    package = build_assessment_package(student, faculty, store.question_bank)
    evidence = evaluate_assessment_submission(submission, package)

    # Replace existing evidence for same (student, faculty) pair
    store.evidences = [
        e
        for e in store.evidences
        if not (e.student_id == submission.student_id and e.faculty_id == submission.faculty_id)
    ]
    store.evidences.append(evidence)

    # Update student's verified profile
    student.assessment_completed = True
    student.missing_evidence = False
    student.verified_skills = list(dict.fromkeys(student.verified_skills + evidence.verified_skills))
    student.knowledge_gaps = evidence.identified_gaps

    store.add_audit(
        student.student_id,
        "ASSESSMENT_SUBMITTED",
        f"Completed dynamic assessment under {faculty.name} (Baseline {evidence.baseline_score}% -> Post {evidence.post_guidance_score}%, +{evidence.learning_improvement} pts)",
    )
    return {"evidence": evidence, "student": student}


@app.get("/competency/{student_id}", response_model=CompetencyProfile)
def get_competency(student_id: str) -> CompetencyProfile:
    student = get_student(student_id)
    evs = [e for e in store.evidences if e.student_id == student_id]
    return CompetencyProfile(
        student_id=student.student_id,
        assessment_completed=student.assessment_completed,
        missing_evidence=student.missing_evidence,
        verified_skills=student.verified_skills,
        knowledge_gaps=student.knowledge_gaps,
        faculty_evidences=evs,
    )


@app.get("/weights", response_model=WeightConfig)
def get_weights() -> WeightConfig:
    return store.weights


@app.post("/weights", response_model=WeightConfig)
def update_weights(weights: WeightConfig) -> WeightConfig:
    store.weights = weights
    store.add_audit(
        "ADMIN",
        "WEIGHTS_UPDATED",
        f"Updated weights: Profile {weights.profile_weight:.0%} / Evidence {weights.evidence_weight:.0%}",
    )
    return store.weights


@app.post("/matching/calculate", response_model=List[PairwiseCompatibility])
def calculate_matching(weights: Optional[WeightConfig] = None) -> List[PairwiseCompatibility]:
    active_weights = weights or store.weights
    if weights is not None:
        store.weights = weights
    store.latest_matrix = build_compatibility_matrix(
        store.students, store.faculty, store.evidences, active_weights
    )
    store.add_audit(
        "ADMIN",
        "MATCHING_CALCULATED",
        f"Calculated {len(store.latest_matrix)} pairwise hybrid compatibility scores.",
    )
    return store.latest_matrix


@app.get("/matching/matrix", response_model=List[PairwiseCompatibility])
def get_matching_matrix() -> List[PairwiseCompatibility]:
    _ensure_initial_allocation()
    return store.latest_matrix


@app.post("/allocation/run", response_model=AllocationRunResult)
def run_allocation(weights: Optional[WeightConfig] = None) -> AllocationRunResult:
    active_weights = weights or store.weights
    if weights is not None:
        store.weights = weights
    matrix = build_compatibility_matrix(
        store.students, store.faculty, store.evidences, active_weights
    )
    store.latest_matrix = matrix

    hybrid_assign = solve_fair_allocation(
        store.students, store.faculty, matrix, use_hybrid=True
    )
    trad_assign = solve_fair_allocation(
        store.students, store.faculty, matrix, use_hybrid=False
    )
    greedy_assign = solve_greedy_allocation(
        store.students, store.faculty, matrix
    )
    result = build_allocation_run_result(
        students=store.students,
        faculty_list=store.faculty,
        matrix=matrix,
        evidences=store.evidences,
        hybrid_assignments=hybrid_assign,
        traditional_assignments=trad_assign,
        weights=active_weights,
        is_simulation=False,
        approved=False,
        greedy_assignments=greedy_assign,
    )
    store.latest_allocation = result
    store.add_audit(
        "ADMIN",
        "ALLOCATION_EXECUTED",
        f"Run {result.run_id}: {result.kpis.allocated_count}/{result.kpis.total_students} allocated, avg score {result.kpis.average_compatibility}%.",
    )
    return result


@app.get("/allocation/results", response_model=AllocationRunResult)
def get_allocation_results() -> AllocationRunResult:
    _ensure_initial_allocation()
    assert store.latest_allocation is not None
    return store.latest_allocation


@app.get("/allocation/explain/{student_id}", response_model=AllocationExplanation)
def explain_allocation(student_id: str) -> AllocationExplanation:
    _ensure_initial_allocation()
    assert store.latest_allocation is not None
    exp = next(
        (a for a in store.latest_allocation.assignments if a.student_id == student_id),
        None,
    )
    if not exp:
        raise HTTPException(status_code=404, detail=f"No allocation record for {student_id}")
    return exp


@app.post("/allocation/ai-explain/{student_id}")
def ai_explain_allocation(student_id: str) -> Dict[str, object]:
    exp = explain_allocation(student_id)
    return generate_ai_explanation(exp)


@app.post("/allocation/override", response_model=AllocationRunResult)
def override_allocation(req: AdminOverrideRequest) -> AllocationRunResult:
    _ensure_initial_allocation()
    assert store.latest_allocation is not None
    if not req.reason.strip():
        raise HTTPException(status_code=400, detail="Override reason is required (FR-43).")

    # Build current assignment map and apply override
    current_map: Dict[str, Optional[str]] = {
        a.student_id: a.assigned_faculty_id for a in store.latest_allocation.assignments
    }
    if req.student_id not in current_map:
        raise HTTPException(status_code=404, detail=f"Student {req.student_id} not found")
    target_fac = next((f for f in store.faculty if f.faculty_id == req.faculty_id), None)
    if not target_fac:
        raise HTTPException(status_code=404, detail=f"Faculty {req.faculty_id} not found")
    if not target_fac.available:
        raise HTTPException(status_code=400, detail=f"Cannot override to unavailable faculty {target_fac.name} (BR-03).")

    # Re-validate capacity constraint after manual override (BR-02)
    current_map[req.student_id] = req.faculty_id
    new_count = sum(1 for fid in current_map.values() if fid == req.faculty_id)
    if new_count > target_fac.max_capacity:
        raise HTTPException(
            status_code=400,
            detail=f"Override rejected: {target_fac.name} would exceed capacity ({new_count}/{target_fac.max_capacity}, BR-02).",
        )
    trad_map = store.latest_allocation.traditional_comparison.traditional_assignments

    result = build_allocation_run_result(
        students=store.students,
        faculty_list=store.faculty,
        matrix=store.latest_matrix,
        evidences=store.evidences,
        hybrid_assignments=current_map,
        traditional_assignments=trad_map,
        weights=store.weights,
        is_simulation=False,
        approved=False,
    )
    for a in result.assignments:
        if a.student_id == req.student_id:
            a.is_override = True
            a.override_reason = req.reason
            a.reason_for_allocation = f"[Admin Override] {req.reason} — {a.reason_for_allocation}"
    store.latest_allocation = result
    store.add_audit(
        "ADMIN",
        "ALLOCATION_OVERRIDE",
        f"Overrode {req.student_id} -> {req.faculty_id}. Reason: {req.reason}",
    )
    return result


@app.post("/allocation/approve", response_model=AllocationRunResult)
def approve_allocation() -> AllocationRunResult:
    _ensure_initial_allocation()
    assert store.latest_allocation is not None
    store.latest_allocation.approved = True
    store.add_audit(
        "ADMIN",
        "ALLOCATION_APPROVED",
        f"Approved and published allocation run {store.latest_allocation.run_id}.",
    )
    return store.latest_allocation


@app.post("/simulation/run", response_model=AllocationRunResult)
def run_simulation(sim: SimulationRequest) -> AllocationRunResult:
    """Run a non-destructive What-If simulation without mutating stored faculty or approved allocation (FR-59..64)."""
    sim_weights = sim.weights or store.weights
    sim_faculty: List[Faculty] = []
    for f in store.faculty:
        data = f.model_dump()
        override = sim.faculty_overrides.get(f.faculty_id)
        if override:
            if "available" in override:
                data["available"] = bool(override["available"])
            if "max_capacity" in override:
                data["max_capacity"] = int(override["max_capacity"])
        sim_faculty.append(Faculty(**data))

    sim_matrix = build_compatibility_matrix(
        store.students, sim_faculty, store.evidences, sim_weights
    )
    hybrid_assign = solve_fair_allocation(
        store.students, sim_faculty, sim_matrix, use_hybrid=True
    )
    trad_assign = solve_fair_allocation(
        store.students, sim_faculty, sim_matrix, use_hybrid=False
    )
    greedy_assign = solve_greedy_allocation(
        store.students, sim_faculty, sim_matrix
    )
    sim_result = build_allocation_run_result(
        students=store.students,
        faculty_list=sim_faculty,
        matrix=sim_matrix,
        evidences=store.evidences,
        hybrid_assignments=hybrid_assign,
        traditional_assignments=trad_assign,
        weights=sim_weights,
        is_simulation=True,
        approved=False,
        greedy_assignments=greedy_assign,
    )
    store.add_audit(
        "ADMIN",
        "SIMULATION_RUN",
        f"Simulated allocation ({sim_result.kpis.allocated_count}/{sim_result.kpis.total_students} allocated, avg {sim_result.kpis.average_compatibility}%). Original preserved.",
    )
    return sim_result


@app.post("/simulation/nl-query")
def nl_simulation_query(payload: Dict[str, str]) -> Dict[str, object]:
    query = (payload.get("query") or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query text is required.")
    sim_req, parser_source = parse_nl_what_if(query, store.faculty, store.weights)
    sim_result = run_simulation(sim_req)
    return {
        "parser_source": parser_source,
        "parsed_request": sim_req.model_dump(),
        "simulation": sim_result.model_dump(),
    }


@app.get("/simulation/sensitivity")
def run_sensitivity_table() -> List[Dict[str, object]]:
    """Compare 70:30, 50:50, and 30:70 (Profile:Evidence) splits side by side."""
    scenarios = [
        ("70:30 (Profile-Heavy)", 0.70, 0.30),
        ("50:50 (Balanced)", 0.50, 0.50),
        ("30:70 (Evidence-Heavy)", 0.30, 0.70),
    ]
    rows: List[Dict[str, object]] = []
    for label, pw, ew in scenarios:
        w = store.weights.model_copy(update={"profile_weight": pw, "evidence_weight": ew})
        mat = build_compatibility_matrix(store.students, store.faculty, store.evidences, w)
        hyb = solve_fair_allocation(store.students, store.faculty, mat, use_hybrid=True)
        trad = solve_fair_allocation(store.students, store.faculty, mat, use_hybrid=False)
        res = build_allocation_run_result(
            students=store.students,
            faculty_list=store.faculty,
            matrix=mat,
            evidences=store.evidences,
            hybrid_assignments=hyb,
            traditional_assignments=trad,
            weights=w,
            is_simulation=True,
        )
        rows.append(
            {
                "label": label,
                "profile_weight": pw,
                "evidence_weight": ew,
                "allocated_count": res.kpis.allocated_count,
                "total_students": res.kpis.total_students,
                "average_compatibility": res.kpis.average_compatibility,
                "top1_satisfaction_pct": res.kpis.top1_satisfaction_pct,
                "top3_satisfaction_pct": res.kpis.top3_satisfaction_pct,
                "workload_std_dev": res.kpis.workload_std_dev,
                "workload_gini": res.kpis.workload_gini,
            }
        )
    return rows


@app.post("/simulation/nl-query")
def nl_simulation_query(payload: Dict[str, str]) -> Dict[str, object]:
    query = (payload.get("query") or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query text is required.")
    sim_req, parser_source = parse_nl_what_if(query, store.faculty, store.weights)
    sim_result = run_simulation(sim_req)
    return {
        "parser_source": parser_source,
        "parsed_request": sim_req.model_dump(),
        "simulation": sim_result.model_dump(),
    }


@app.get("/simulation/sensitivity")
def run_sensitivity_table() -> List[Dict[str, object]]:
    """Compare 70:30, 50:50, and 30:70 (Profile:Evidence) splits side by side."""
    scenarios = [
        ("70:30 (Profile-Heavy)", 0.70, 0.30),
        ("50:50 (Balanced)", 0.50, 0.50),
        ("30:70 (Evidence-Heavy)", 0.30, 0.70),
    ]
    rows: List[Dict[str, object]] = []
    for label, pw, ew in scenarios:
        w = store.weights.model_copy(update={"profile_weight": pw, "evidence_weight": ew})
        mat = build_compatibility_matrix(store.students, store.faculty, store.evidences, w)
        hyb = solve_fair_allocation(store.students, store.faculty, mat, use_hybrid=True)
        trad = solve_fair_allocation(store.students, store.faculty, mat, use_hybrid=False)
        res = build_allocation_run_result(
            students=store.students,
            faculty_list=store.faculty,
            matrix=mat,
            evidences=store.evidences,
            hybrid_assignments=hyb,
            traditional_assignments=trad,
            weights=w,
            is_simulation=True,
        )
        rows.append(
            {
                "label": label,
                "profile_weight": pw,
                "evidence_weight": ew,
                "allocated_count": res.kpis.allocated_count,
                "total_students": res.kpis.total_students,
                "average_compatibility": res.kpis.average_compatibility,
                "top1_satisfaction_pct": res.kpis.top1_satisfaction_pct,
                "top3_satisfaction_pct": res.kpis.top3_satisfaction_pct,
                "workload_std_dev": res.kpis.workload_std_dev,
                "workload_gini": res.kpis.workload_gini,
            }
        )
    return rows


@app.get("/reports/export")
def export_report_csv() -> PlainTextResponse:
    _ensure_initial_allocation()
    assert store.latest_allocation is not None
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Student ID",
            "Student Name",
            "Assigned Faculty ID",
            "Assigned Faculty Name",
            "Hybrid Score (%)",
            "Profile Score (%)",
            "Evidence Score (%)",
            "Preference Rank",
            "Knowledge Gaps",
            "Allocation Reason",
            "Why Not First Preference",
        ]
    )
    for a in store.latest_allocation.assignments:
        writer.writerow(
            [
                a.student_id,
                a.student_name,
                a.assigned_faculty_id or "UNALLOCATED",
                a.assigned_faculty_name or "N/A",
                a.hybrid_score,
                a.profile_score,
                a.evidence_score,
                a.preference_rank or "N/A",
                "; ".join(a.competency_gaps),
                a.reason_for_allocation,
                a.why_not_first_preference or "",
            ]
        )
    return PlainTextResponse(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=guidewise_allocation_report.csv"},
    )


@app.get("/audit-logs", response_model=List[AuditLogEntry])
def get_audit_logs() -> List[AuditLogEntry]:
    return store.audit_logs


@app.post("/system/reset")
def reset_system() -> Dict[str, str]:
    store.reset_seed()
    _ensure_initial_allocation()
    return {"status": "reset_complete"}


@app.get("/system/assumptions")
def get_assumptions() -> Dict[str, object]:
    return {
        "scoring_split": "30% Traditional Profile + 70% Verified Evidence (configurable; compare 70:30, 50:50, and 30:70 in Sensitivity Table).",
        "evidence_definition": "Pre-allocation micro-trial (Baseline -> Faculty Guidance -> Retest -> Transfer). For CSV-imported cohorts without quiz columns, deterministic seed=42 pre-trial scores are generated for baseline simulation.",
        "cold_start_policy": "Students without completed assessments receive a neutral 55.0 evidence baseline and are flagged low_confidence=True (never penalized with 0, BR-08).",
        "academic_standing_policy": "CGPA is recorded on student profiles for advisor visibility but is NOT used as a hard priority gate to avoid disadvantaging high-growth students.",
        "matching_method": "Dense semantic embeddings (gemini-embedding-001, 3072-dim) with automatic TF-IDF + acronym fallback.",
        "optimization_objective": "Two-tier SciPy MILP: (1) Maximize allocated count, (2) Maximize sum(compatibility) - 18.0 * max_faculty_utilization + deterministic preference tie-break.",
    }


@app.post("/system/generate")
def generate_synthetic_students(count: int = Query(default=6, ge=1, le=50), seed: int = Query(default=42)) -> Dict[str, object]:
    import random
    rng = random.Random(seed)
    domains = ["Artificial Intelligence", "Data Science", "Cybersecurity", "Cloud Systems"]
    interests = {
        "Artificial Intelligence": ["Explainable ML", "Computer Vision", "LLM Evaluation"],
        "Data Science": ["Churn Modeling", "Time Series Forecasting", "Fraud Analytics"],
        "Cybersecurity": ["Intrusion Detection", "Threat Intelligence", "Zero-Trust"],
        "Cloud Systems": ["Serverless MLOps", "Distributed Streaming", "Kubernetes Autoscaling"],
    }
    fac_ids = [f.faculty_id for f in store.faculty]
    added = 0
    for i in range(count):
        dom = rng.choice(domains)
        sid = f"ST{200 + len(store.students) + i}"
        prefs = rng.sample(fac_ids, k=min(3, len(fac_ids)))
        store.students.append(
            Student(
                student_id=sid,
                name=f"Synthetic Student {sid}",
                email=f"{sid.lower()}@university.edu",
                cgpa=round(rng.uniform(7.0, 9.6), 2),
                project_domain=dom,
                project_interest=rng.choice(interests[dom]),
                claimed_skills=["Python", dom],
                project_description=f"Synthetic {dom} capstone project generated with seed={seed}.",
                ranked_preferences=prefs,
                availability_slot="Morning",
                assessment_completed=False,
                verified_skills=[],
                knowledge_gaps=[],
                missing_evidence=True,
            )
        )
        added += 1
    store.add_audit("ADMIN", "SYNTHETIC_GENERATED", f"Generated {added} synthetic students (seed={seed}).")
    return {"generated": added, "seed": seed, "total_students": len(store.students)}


# Serve built React frontend if available
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
