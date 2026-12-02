from __future__ import annotations

from typing import Dict, List, Optional, Tuple
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.domain.models import (
    Faculty,
    FacultyAssessmentEvidence,
    PairwiseCompatibility,
    Student,
    WeightConfig,
)
from backend.services.gemini_client import get_text_embeddings


_TERM_EXPANSIONS = {
    "ml": "machine learning",
    "dl": "deep learning",
    "cv": "computer vision",
    "nlp": "natural language processing",
    "ai": "artificial intelligence",
    "iot": "internet of things",
}


def _expand_terms(text: str) -> str:
    tokens = text.lower().split()
    expanded = []
    for tok in tokens:
        clean = tok.strip(",.;:|")
        expanded.append(_TERM_EXPANSIONS.get(clean, tok))
    return " ".join(expanded)


def _compute_text_similarity(
    text_a: str,
    text_b: str,
    embeddings: Optional[Dict[str, List[float]]] = None,
) -> float:
    """Compute semantic embedding cosine similarity (gemini-embedding-001) or TF-IDF fallback, scaled to [0, 100]."""
    a_raw = (text_a or "").strip()
    b_raw = (text_b or "").strip()
    if not a_raw or not b_raw:
        return 0.0

    if embeddings and a_raw in embeddings and b_raw in embeddings:
        va = np.array(embeddings[a_raw], dtype=float)
        vb = np.array(embeddings[b_raw], dtype=float)
        denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
        if denom > 0.0:
            cos = float(np.dot(va, vb) / denom)
            # Gemini embeddings typically range ~0.50 (unrelated) to ~0.90+ (strong match)
            scaled = ((cos - 0.45) / 0.45) * 100.0
            return round(min(100.0, max(0.0, scaled)), 2)

    a = _expand_terms(a_raw)
    b = _expand_terms(b_raw)
    try:
        vec = TfidfVectorizer(stop_words="english")
        tfidf = vec.fit_transform([a, b])
        sim = float(cosine_similarity(tfidf[0:1], tfidf[1:2])[0][0])
        return round(min(100.0, max(0.0, sim * 100.0)), 2)
    except ValueError:
        return 0.0


def _token_overlap_score(items_a: List[str], items_b: List[str]) -> float:
    """Compute normalized overlap between two lists of skill/topic strings [0, 100]."""
    set_a = {x.strip().lower() for x in items_a if x.strip()}
    set_b = {x.strip().lower() for x in items_b if x.strip()}
    if not set_a or not set_b:
        return 0.0
    # Substring-aware matching for realistic academic tags (e.g., "Deep Learning" vs "Learning")
    matches = 0
    for a in set_a:
        if any(a in b or b in a for b in set_b):
            matches += 1
    denom = min(len(set_a), len(set_b))
    return round(min(100.0, (matches / max(1, denom)) * 100.0), 2)


def _preference_score(student: Student, faculty: Faculty) -> float:
    """Score ranked faculty preference (1st=100, 2nd=75, 3rd=50, 4th+=30, unlisted=20)."""
    if faculty.faculty_id not in student.ranked_preferences:
        return 20.0
    rank = student.ranked_preferences.index(faculty.faculty_id)
    mapping = {0: 100.0, 1: 75.0, 2: 50.0}
    return mapping.get(rank, 30.0)


def _check_eligibility(student: Student, faculty: Faculty) -> Tuple[bool, Optional[str]]:
    """Enforce hard constraints BR-03 (available), BR-04 (domain eligibility), BR-05 (scheduling)."""
    if not faculty.available:
        return False, f"{faculty.name} is currently unavailable/inactive (BR-03)."
    if faculty.max_capacity <= 0:
        return False, f"{faculty.name} has 0 available capacity (BR-02)."
    if student.student_id in faculty.rejected_students:
        return False, f"{faculty.name} declined/rejected {student.student_id} (Faculty Preference)."

    eligible_lower = {d.strip().lower() for d in faculty.eligible_domains + faculty.expertise_areas if d.strip()}
    student_domains = {
        d.strip().lower()
        for d in [student.project_domain] + student.project_interest.split(",")
        if d.strip() and d.strip().lower() != "unspecified"
    }
    if student_domains and not (student_domains & eligible_lower):
        return (
            False,
            f"{faculty.name} has no matching expertise for '{student.project_domain}' (BR-04).",
        )
    if not student_domains and not student.project_description.strip():
        return False, "Student has no declared interests or project description (BR-04)."

    # Scheduling check (BR-05): "Flexible" matches any slot; otherwise must match
    if (
        student.availability_slot != "Flexible"
        and faculty.availability_slot != "Flexible"
        and student.availability_slot != faculty.availability_slot
    ):
        return (
            False,
            f"Schedule mismatch: Student ({student.availability_slot}) vs Faculty ({faculty.availability_slot}) (BR-05).",
        )
    return True, None


def compute_pairwise_compatibility(
    student: Student,
    faculty: Faculty,
    evidences: List[FacultyAssessmentEvidence],
    weights: WeightConfig,
    embeddings: Optional[Dict[str, List[float]]] = None,
) -> PairwiseCompatibility:
    """Compute 8-metric hybrid compatibility score between student i and faculty j."""
    eligible, ineligible_reason = _check_eligibility(student, faculty)

    # 1. Traditional Profile Metrics
    # Faculty expertise: semantic embedding (or TF-IDF) + skill overlap
    student_text = f"{student.project_domain} {student.project_interest} {' '.join(student.claimed_skills)} {student.project_description}".strip()
    faculty_text = f"{' '.join(faculty.eligible_domains)} {' '.join(faculty.expertise_areas)}".strip()
    semantic_sim = _compute_text_similarity(student_text, faculty_text, embeddings)
    skill_overlap = _token_overlap_score(
        student.claimed_skills + [student.project_interest], faculty.expertise_areas
    )
    faculty_expertise_score = round(min(100.0, 0.55 * semantic_sim + 0.45 * skill_overlap + (15.0 if eligible else 0.0)), 2)

    # Project domain compatibility
    domain_exact = student.project_domain.strip().lower() in {
        d.strip().lower() for d in faculty.eligible_domains
    }
    project_domain_score = 100.0 if domain_exact else 25.0

    # Student interest alignment
    interest_sim = _compute_text_similarity(student.project_interest, faculty_text, embeddings)
    interest_overlap = _token_overlap_score([student.project_interest], faculty.expertise_areas + faculty.eligible_domains)
    student_interest_score = round(min(100.0, max(interest_sim, interest_overlap) * 0.85 + 15.0), 2)

    # Student ranked preference
    student_pref_score = _preference_score(student, faculty)

    # 2. Evidence-Based Metrics
    # Look for direct evidence with this faculty, or fall back to student's general evidence (marked low_confidence)
    direct_ev = next(
        (e for e in evidences if e.student_id == student.student_id and e.faculty_id == faculty.faculty_id),
        None,
    )
    any_ev = next(
        (e for e in evidences if e.student_id == student.student_id),
        None,
    )

    low_confidence = False
    if direct_ev is not None:
        mentorship_response = direct_ev.mentorship_response_score
        feedback_transfer = direct_ev.feedback_transfer_score
        decision_compat = direct_ev.decision_compatibility_score
        gaps = direct_ev.identified_gaps
    elif any_ev is not None:
        # Student completed assessment under another faculty style; infer with slight uncertainty
        mentorship_response = round(any_ev.mentorship_response_score * 0.90, 2)
        feedback_transfer = round(any_ev.feedback_transfer_score * 0.92, 2)
        decision_compat = round(any_ev.decision_compatibility_score * 0.88, 2)
        gaps = any_ev.identified_gaps
        low_confidence = True
    else:
        # BR-08: Missing assessment data must NOT automatically disadvantage a student (neutral 55.0 + flag)
        mentorship_response = 55.0
        feedback_transfer = 55.0
        decision_compat = 55.0
        gaps = student.knowledge_gaps
        low_confidence = True

    # Knowledge gap compatibility: does faculty have expertise in skills the student demonstrably lacks?
    if gaps:
        gap_match = _token_overlap_score(gaps, faculty.expertise_areas + faculty.eligible_domains)
        knowledge_gap_compat = round(min(100.0, max(35.0, gap_match * 0.85 + 25.0)), 2)
    else:
        # No gaps detected -> high readiness across eligible faculty
        knowledge_gap_compat = 88.0 if eligible else 40.0

    # Aggregate Traditional Profile Score P_ij (weighted over the 4 traditional metrics)
    trad_denom = (
        weights.faculty_expertise_w
        + weights.student_interest_w
        + weights.project_domain_w
        + weights.student_preference_w
    ) or 1.0
    profile_score = round(
        (
            weights.faculty_expertise_w * faculty_expertise_score
            + weights.student_interest_w * student_interest_score
            + weights.project_domain_w * project_domain_score
            + weights.student_preference_w * student_pref_score
        )
        / trad_denom,
        2,
    )

    # Aggregate Evidence-Based Score E_ij (weighted over the 4 evidence metrics)
    evid_denom = (
        weights.mentorship_response_w
        + weights.knowledge_gap_w
        + weights.feedback_transfer_w
        + weights.decision_compatibility_w
    ) or 1.0
    evidence_score = round(
        (
            weights.mentorship_response_w * mentorship_response
            + weights.knowledge_gap_w * knowledge_gap_compat
            + weights.feedback_transfer_w * feedback_transfer
            + weights.decision_compatibility_w * decision_compat
        )
        / evid_denom,
        2,
    )

    # Hybrid Formula: H_ij = w_profile * P_ij + w_evidence * E_ij
    top_denom = (weights.profile_weight + weights.evidence_weight) or 1.0
    hybrid_score = round(
        (weights.profile_weight * profile_score + weights.evidence_weight * evidence_score)
        / top_denom,
        2,
    )

    return PairwiseCompatibility(
        student_id=student.student_id,
        student_name=student.name,
        faculty_id=faculty.faculty_id,
        faculty_name=faculty.name,
        eligible=eligible,
        ineligible_reason=ineligible_reason,
        low_confidence=low_confidence,
        mentorship_response=mentorship_response,
        knowledge_gap_compatibility=knowledge_gap_compat,
        feedback_transfer=feedback_transfer,
        decision_compatibility=decision_compat,
        faculty_expertise=faculty_expertise_score,
        project_domain=project_domain_score,
        student_interest=student_interest_score,
        student_preference=student_pref_score,
        profile_score=profile_score,
        evidence_score=evidence_score,
        hybrid_score=hybrid_score,
    )


def build_compatibility_matrix(
    students: List[Student],
    faculty_list: List[Faculty],
    evidences: List[FacultyAssessmentEvidence],
    weights: WeightConfig,
) -> List[PairwiseCompatibility]:
    """Generate the full Student x Faculty compatibility matrix using batch semantic embeddings."""
    texts: List[str] = []
    for s in students:
        texts.append(f"{s.project_domain} {s.project_interest} {' '.join(s.claimed_skills)} {s.project_description}".strip())
        if s.project_interest.strip():
            texts.append(s.project_interest.strip())
    for f in faculty_list:
        texts.append(f"{' '.join(f.eligible_domains)} {' '.join(f.expertise_areas)}".strip())

    embeddings = get_text_embeddings(texts)

    matrix: List[PairwiseCompatibility] = []
    for student in students:
        for faculty in faculty_list:
            matrix.append(
                compute_pairwise_compatibility(student, faculty, evidences, weights, embeddings)
            )
    return matrix
