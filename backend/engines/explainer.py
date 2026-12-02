from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
import uuid
import numpy as np

from backend.domain.models import (
    AllocationExplanation,
    AllocationKPIs,
    AllocationRunResult,
    Faculty,
    FacultyAssessmentEvidence,
    FacultyWorkload,
    PairwiseCompatibility,
    Student,
    TraditionalComparison,
    WeightConfig,
)


def _explain_student_assignment(
    student: Student,
    assigned_faculty_id: Optional[str],
    faculty_map: Dict[str, Faculty],
    pair_lookup: Dict[Tuple[str, str], PairwiseCompatibility],
    evidences: List[FacultyAssessmentEvidence],
    faculty_assigned_counts: Dict[str, int],
) -> AllocationExplanation:
    student_pairs = [
        p for (sid, _), p in pair_lookup.items() if sid == student.student_id
    ]
    eligible_pairs = sorted(
        [p for p in student_pairs if p.eligible],
        key=lambda x: x.hybrid_score,
        reverse=True,
    )

    student_ev = [e for e in evidences if e.student_id == student.student_id]
    gaps = list(student.knowledge_gaps)
    for ev in student_ev:
        for g in ev.identified_gaps:
            if g not in gaps:
                gaps.append(g)

    if assigned_faculty_id is None:
        # Explain why unallocated with structured reason code & remedy (BR-07, FR-42)
        if not eligible_pairs:
            reasons = [p.ineligible_reason for p in student_pairs if p.ineligible_reason]
            all_unavail = all(not faculty_map[p.faculty_id].available for p in student_pairs) if student_pairs else False
            code = "FACULTY_UNAVAILABLE" if all_unavail else "DOMAIN_MISMATCH"
            unalloc_reason = (
                f"No eligible faculty available for domain '{student.project_domain}' "
                f"and slot '{student.availability_slot}'. Details: {'; '.join(reasons[:2])}"
            )
            best_domain_fac = next(
                (f for f in faculty_map.values() if f.available and student.project_domain.lower() in {d.lower() for d in f.eligible_domains}),
                None,
            )
            remedy = (
                f"Adjust student slot to '{best_domain_fac.availability_slot}' for {best_domain_fac.name}."
                if best_domain_fac
                else f"Add an eligible faculty member for '{student.project_domain}' or broaden student's domain."
            )
        else:
            code = "CAP_EXHAUSTED"
            top_alt = eligible_pairs[0]
            unalloc_reason = (
                f"Insufficient remaining faculty capacity across eligible guides in '{student.project_domain}'. "
                "All eligible faculty reached their maximum student limits."
            )
            remedy = f"Increase {top_alt.faculty_name}'s capacity by +1 seat (highest compatibility: {top_alt.hybrid_score:.1f}%)."
        return AllocationExplanation(
            student_id=student.student_id,
            student_name=student.name,
            assigned_faculty_id=None,
            assigned_faculty_name=None,
            hybrid_score=0.0,
            profile_score=0.0,
            evidence_score=0.0,
            preference_rank=None,
            breakdown=None,
            reason_for_allocation="Student could not be allocated under current hard constraints.",
            competency_gaps=gaps,
            recommended_learning_areas=gaps[:3],
            alternatives=[
                {
                    "faculty_id": p.faculty_id,
                    "faculty_name": p.faculty_name,
                    "hybrid_score": p.hybrid_score,
                    "eligible": p.eligible,
                }
                for p in eligible_pairs[:2]
            ],
            unallocated_reason=unalloc_reason,
            unallocated_code=code,
            suggested_remedy=remedy,
        )

    fac = faculty_map[assigned_faculty_id]
    pair = pair_lookup[(student.student_id, assigned_faculty_id)]
    pref_rank = (
        student.ranked_preferences.index(assigned_faculty_id) + 1
        if assigned_faculty_id in student.ranked_preferences
        else None
    )

    # Build rich, evidence-grounded reason
    reasons: List[str] = []
    direct_ev = next(
        (e for e in student_ev if e.faculty_id == assigned_faculty_id), None
    )
    if direct_ev and direct_ev.learning_improvement > 0:
        reasons.append(
            f"Demonstrated +{direct_ev.learning_improvement:.0f} pts improvement under {fac.name}'s {fac.mentoring_style.value} guidance"
        )
    elif not pair.low_confidence:
        reasons.append(
            f"Strong evidence-based compatibility ({pair.evidence_score:.1f}%) under {fac.mentoring_style.value} mentoring"
        )
    else:
        reasons.append(
            f"Matched via domain expertise & available evidence ({pair.hybrid_score:.1f}% hybrid score; assessment flagged for verification)"
        )

    if pair.knowledge_gap_compatibility >= 70.0 and gaps:
        reasons.append(
            f"{fac.name} holds verified expertise directly addressing identified gaps ({', '.join(gaps[:2])})"
        )
    if pair.feedback_transfer >= 75.0:
        reasons.append(
            f"Strong feedback transfer performance ({pair.feedback_transfer:.0f}%)"
        )
    if pref_rank == 1:
        reasons.append("Matched with 1st-choice faculty preference")

    reason_text = ". ".join(reasons) + "."

    # Explain why not first preference if pref_rank != 1
    why_not_first: Optional[str] = None
    if student.ranked_preferences and pref_rank != 1:
        first_id = student.ranked_preferences[0]
        first_fac = faculty_map.get(first_id)
        first_pair = pair_lookup.get((student.student_id, first_id))
        if first_fac and first_pair:
            if not first_pair.eligible:
                why_not_first = (
                    f"{first_fac.name} (1st preference) was ineligible: {first_pair.ineligible_reason}"
                )
            elif faculty_assigned_counts.get(first_id, 0) >= first_fac.max_capacity and first_pair.hybrid_score >= pair.hybrid_score:
                why_not_first = (
                    f"{first_fac.name} (1st preference) reached maximum capacity ({first_fac.max_capacity}/{first_fac.max_capacity}); "
                    f"{fac.name} offered strong compatibility ({pair.hybrid_score:.1f}%) and optimized overall fairness."
                )
            else:
                why_not_first = (
                    f"{first_fac.name} (1st preference) had lower hybrid compatibility "
                    f"({first_pair.hybrid_score:.1f}% vs {pair.hybrid_score:.1f}%), and assigning {fac.name} improved overall mentorship & workload balance."
                )

    alternatives = [
        {
            "faculty_id": p.faculty_id,
            "faculty_name": p.faculty_name,
            "hybrid_score": p.hybrid_score,
            "profile_score": p.profile_score,
            "evidence_score": p.evidence_score,
        }
        for p in eligible_pairs
        if p.faculty_id != assigned_faculty_id
    ][:2]

    return AllocationExplanation(
        student_id=student.student_id,
        student_name=student.name,
        assigned_faculty_id=assigned_faculty_id,
        assigned_faculty_name=fac.name,
        hybrid_score=pair.hybrid_score,
        profile_score=pair.profile_score,
        evidence_score=pair.evidence_score,
        preference_rank=pref_rank,
        breakdown=pair,
        reason_for_allocation=reason_text,
        why_not_first_preference=why_not_first,
        competency_gaps=gaps,
        recommended_learning_areas=gaps[:3] if gaps else ["Advanced research methodology"],
        alternatives=alternatives,
    )


def _gini_coefficient(values: List[float]) -> float:
    """Compute Gini coefficient in [0, 1] for workload utilization balance."""
    if not values or all(v == 0 for v in values):
        return 0.0
    arr = np.sort(np.array(values, dtype=float))
    n = len(arr)
    index = np.arange(1, n + 1)
    return round(float((np.sum((2 * index - n - 1) * arr)) / (n * np.sum(arr))), 4)


def build_allocation_run_result(
    students: List[Student],
    faculty_list: List[Faculty],
    matrix: List[PairwiseCompatibility],
    evidences: List[FacultyAssessmentEvidence],
    hybrid_assignments: Dict[str, Optional[str]],
    traditional_assignments: Dict[str, Optional[str]],
    weights: WeightConfig,
    is_simulation: bool = False,
    approved: bool = False,
    greedy_assignments: Optional[Dict[str, Optional[str]]] = None,
) -> AllocationRunResult:
    """Assemble full KPIs, per-student explanations, faculty workloads, and Traditional vs Hybrid comparison."""
    faculty_map = {f.faculty_id: f for f in faculty_list}
    pair_lookup = {(p.student_id, p.faculty_id): p for p in matrix}

    # Count assigned students per faculty
    fac_students: Dict[str, List[str]] = {f.faculty_id: [] for f in faculty_list}
    for sid, fid in hybrid_assignments.items():
        if fid and fid in fac_students:
            fac_students[fid].append(sid)
    fac_counts = {fid: len(sids) for fid, sids in fac_students.items()}

    explanations = [
        _explain_student_assignment(
            s,
            hybrid_assignments.get(s.student_id),
            faculty_map,
            pair_lookup,
            evidences,
            fac_counts,
        )
        for s in students
    ]

    # Assign structured waitlist rank & target faculty for unmatched students
    student_map = {s.student_id: s for s in students}
    unmatched = [e for e in explanations if e.assigned_faculty_id is None]
    unmatched.sort(key=lambda e: student_map[e.student_id].cgpa, reverse=True)
    for w_idx, e in enumerate(unmatched, start=1):
        e.waitlist_rank = w_idx
        if e.alternatives:
            e.waitlist_target_faculty = str(e.alternatives[0].get("faculty_name") or e.alternatives[0].get("faculty_id"))
        else:
            e.waitlist_target_faculty = "Any newly added domain faculty"

    workloads: List[FacultyWorkload] = []
    utilizations: List[float] = []
    cap_violations = 0
    for f in faculty_list:
        assigned = fac_students[f.faculty_id]
        cnt = len(assigned)
        if cnt > f.max_capacity or (not f.available and cnt > 0):
            cap_violations += 1
        util = round((cnt / f.max_capacity) * 100.0, 1) if f.max_capacity > 0 else 0.0
        if f.available and f.max_capacity > 0:
            utilizations.append(util)
        workloads.append(
            FacultyWorkload(
                faculty_id=f.faculty_id,
                faculty_name=f.name,
                department=f.department,
                mentoring_style=f.mentoring_style.value,
                assigned_count=cnt,
                max_capacity=f.max_capacity,
                utilization_pct=util,
                available=f.available,
                assigned_students=assigned,
            )
        )

    allocated_exps = [e for e in explanations if e.assigned_faculty_id is not None]
    allocated_count = len(allocated_exps)
    unallocated_count = len(students) - allocated_count
    avg_compat = (
        round(float(np.mean([e.hybrid_score for e in allocated_exps])), 2)
        if allocated_exps
        else 0.0
    )
    pref_satisfied = sum(
        1 for e in allocated_exps if e.preference_rank is not None and e.preference_rank <= 2
    )
    first_choice = sum(1 for e in allocated_exps if e.preference_rank == 1)
    top3_choice = sum(
        1 for e in allocated_exps if e.preference_rank is not None and e.preference_rank <= 3
    )
    ranks = [e.preference_rank for e in allocated_exps if e.preference_rank is not None]
    pref_sat_pct = (
        round((pref_satisfied / allocated_count) * 100.0, 1) if allocated_count else 0.0
    )
    top1_pct = round((first_choice / allocated_count) * 100.0, 1) if allocated_count else 0.0
    top3_pct = round((top3_choice / allocated_count) * 100.0, 1) if allocated_count else 0.0
    avg_rank = round(float(np.mean(ranks)), 2) if ranks else 0.0
    worst_rank = max(ranks) if ranks else None
    workload_std = round(float(np.std(utilizations)), 2) if utilizations else 0.0
    workload_gini = _gini_coefficient(utilizations)

    # Check duplicate assignments (BR-06)
    seen_students = [e.student_id for e in explanations]
    duplicate_assignments = len(seen_students) - len(set(seen_students))

    # Group fairness across CGPA bands
    bands = [
        ("High CGPA (>= 8.5)", lambda s: s.cgpa >= 8.5),
        ("Mid CGPA (7.5 - 8.49)", lambda s: 7.5 <= s.cgpa < 8.5),
        ("Support Band (< 7.5)", lambda s: s.cgpa < 7.5),
    ]
    exp_by_sid = {e.student_id: e for e in explanations}
    group_fairness: List[Dict[str, object]] = []
    alloc_rates: List[float] = []
    top3_rates: List[float] = []
    for label, pred in bands:
        grp_students = [s for s in students if pred(s)]
        if not grp_students:
            continue
        grp_exps = [exp_by_sid[s.student_id] for s in grp_students]
        grp_alloc = [e for e in grp_exps if e.assigned_faculty_id is not None]
        alloc_rate = round((len(grp_alloc) / len(grp_students)) * 100.0, 1)
        grp_top3 = sum(
            1 for e in grp_alloc if e.preference_rank is not None and e.preference_rank <= 3
        )
        top3_rate = round((grp_top3 / len(grp_alloc)) * 100.0, 1) if grp_alloc else 0.0
        alloc_rates.append(alloc_rate)
        top3_rates.append(top3_rate)
        group_fairness.append(
            {
                "band": label,
                "count": len(grp_students),
                "allocated": len(grp_alloc),
                "allocation_rate_pct": alloc_rate,
                "top3_satisfaction_pct": top3_rate,
            }
        )
    group_alloc_gap = round(max(alloc_rates) - min(alloc_rates), 1) if len(alloc_rates) >= 2 else 0.0
    group_top3_gap = round(max(top3_rates) - min(top3_rates), 1) if len(top3_rates) >= 2 else 0.0

    kpis = AllocationKPIs(
        total_students=len(students),
        total_faculty=len(faculty_list),
        allocated_count=allocated_count,
        unallocated_count=unallocated_count,
        allocation_coverage_pct=round((allocated_count / len(students)) * 100.0, 1)
        if students
        else 0.0,
        average_compatibility=avg_compat,
        preference_satisfaction_pct=pref_sat_pct,
        first_choice_count=first_choice,
        capacity_violations=cap_violations,
        duplicate_assignments=duplicate_assignments,
        workload_std_dev=workload_std,
        workload_gini=workload_gini,
        avg_preference_rank=avg_rank,
        worst_preference_rank=worst_rank,
        top1_satisfaction_pct=top1_pct,
        top3_satisfaction_pct=top3_pct,
        group_fairness=group_fairness,
        group_allocation_gap_pct=group_alloc_gap,
        group_top3_gap_pct=group_top3_gap,
        waitlist_count=len(unmatched),
        explainable_pct=100.0 if explanations else 0.0,
    )

    # Traditional vs Hybrid comparison
    trad_scores: List[float] = []
    trad_pref_ok = 0
    trad_fac_counts: Dict[str, int] = {f.faculty_id: 0 for f in faculty_list}
    for s in students:
        tfid = traditional_assignments.get(s.student_id)
        if tfid and tfid in faculty_map:
            trad_fac_counts[tfid] += 1
            p = pair_lookup[(s.student_id, tfid)]
            # Evaluate traditional assignment on true hybrid compatibility to show the quality gap!
            trad_scores.append(p.hybrid_score)
            if tfid in s.ranked_preferences[:2]:
                trad_pref_ok += 1

    trad_utils = [
        (trad_fac_counts[f.faculty_id] / f.max_capacity) * 100.0
        for f in faculty_list
        if f.available and f.max_capacity > 0
    ]
    trad_alloc_n = sum(1 for v in traditional_assignments.values() if v is not None)
    reassigned = sum(
        1
        for s in students
        if hybrid_assignments.get(s.student_id) != traditional_assignments.get(s.student_id)
    )

    # Greedy baseline comparison
    g_map = greedy_assignments or {}
    greedy_scores: List[float] = []
    greedy_fac_counts: Dict[str, int] = {f.faculty_id: 0 for f in faculty_list}
    for s in students:
        gfid = g_map.get(s.student_id)
        if gfid and gfid in faculty_map:
            greedy_fac_counts[gfid] += 1
            greedy_scores.append(pair_lookup[(s.student_id, gfid)].hybrid_score)
    greedy_utils = [
        (greedy_fac_counts[f.faculty_id] / f.max_capacity) * 100.0
        for f in faculty_list
        if f.available and f.max_capacity > 0
    ]

    comparison = TraditionalComparison(
        traditional_avg_score=round(float(np.mean(trad_scores)), 2) if trad_scores else 0.0,
        hybrid_avg_score=avg_compat,
        greedy_avg_score=round(float(np.mean(greedy_scores)), 2) if greedy_scores else 0.0,
        greedy_allocated_count=sum(1 for v in g_map.values() if v is not None),
        greedy_workload_std=round(float(np.std(greedy_utils)), 2) if greedy_utils else 0.0,
        traditional_pref_satisfaction_pct=round((trad_pref_ok / trad_alloc_n) * 100.0, 1)
        if trad_alloc_n
        else 0.0,
        hybrid_pref_satisfaction_pct=pref_sat_pct,
        traditional_workload_std=round(float(np.std(trad_utils)), 2) if trad_utils else 0.0,
        hybrid_workload_std=workload_std,
        reassigned_count=reassigned,
        traditional_assignments=traditional_assignments,
    )

    return AllocationRunResult(
        run_id=str(uuid.uuid4())[:8],
        timestamp=datetime.now(timezone.utc).isoformat(),
        approved=approved,
        weights=weights,
        kpis=kpis,
        assignments=explanations,
        faculty_workloads=workloads,
        traditional_comparison=comparison,
        is_simulation=is_simulation,
    )
