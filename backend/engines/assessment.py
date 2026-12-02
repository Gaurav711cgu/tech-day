from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Tuple

from backend.domain.models import (
    AssessmentPackage,
    AssessmentSubmission,
    Faculty,
    FacultyAssessmentEvidence,
    QuestionItem,
    Student,
)


def build_assessment_package(
    student: Student,
    faculty: Faculty,
    question_bank: List[QuestionItem],
) -> AssessmentPackage:
    """Assemble a faculty-tailored dynamic assessment package (Test -> Teach -> Retest -> Transfer -> Decision)."""
    domain = student.project_domain
    domain_questions = [q for q in question_bank if q.domain.lower() == domain.lower()]
    if not domain_questions:
        domain_questions = question_bank

    baseline = [q for q in domain_questions if q.stage == "baseline"][:2]
    post = [q for q in domain_questions if q.stage == "post_guidance"][:2]
    transfer = [q for q in domain_questions if q.stage == "transfer"][:2]
    decision_list = [q for q in domain_questions if q.stage == "decision"]

    # Fallback if a domain has fewer questions in any stage
    if not baseline:
        baseline = [q for q in question_bank if q.stage == "baseline"][:2]
    if not post:
        post = [q for q in question_bank if q.stage == "post_guidance"][:2]
    if not transfer:
        transfer = [q for q in question_bank if q.stage == "transfer"][:2]
    decision_q = (
        decision_list[0]
        if decision_list
        else next(q for q in question_bank if q.stage == "decision")
    )

    guidance_content = faculty.guidance_samples.get(
        domain,
        next(iter(faculty.guidance_samples.values()), "Focus on core principles, validation, and iterative verification."),
    )

    return AssessmentPackage(
        student_id=student.student_id,
        faculty_id=faculty.faculty_id,
        faculty_name=faculty.name,
        mentoring_style=faculty.mentoring_style,
        baseline_questions=baseline,
        guidance_title=f"{faculty.name}'s {faculty.mentoring_style.value} Guidance ({domain})",
        guidance_content=guidance_content,
        post_guidance_questions=post,
        transfer_questions=transfer,
        decision_question=decision_q,
    )


def _score_stage(questions: List[QuestionItem], answers: List[int]) -> Tuple[float, List[str], List[str]]:
    if not questions:
        return 0.0, [], []
    correct = 0
    gaps: List[str] = []
    verified: List[str] = []
    for idx, q in enumerate(questions):
        ans = answers[idx] if idx < len(answers) else -1
        if ans == q.correct_index:
            correct += 1
            verified.append(q.skill_tag)
        else:
            gaps.append(q.skill_tag)
    score = round((correct / len(questions)) * 100.0, 2)
    return score, gaps, verified


def evaluate_assessment_submission(
    submission: AssessmentSubmission,
    package: AssessmentPackage,
) -> FacultyAssessmentEvidence:
    """Evaluate a completed dynamic assessment submission and produce evidence metrics."""
    baseline_score, base_gaps, base_verified = _score_stage(
        package.baseline_questions, submission.baseline_answers
    )
    post_score, post_gaps, post_verified = _score_stage(
        package.post_guidance_questions, submission.post_guidance_answers
    )
    transfer_score, transfer_gaps, transfer_verified = _score_stage(
        package.transfer_questions, submission.transfer_answers
    )

    decision_correct = (
        submission.decision_answer == package.decision_question.correct_index
    )
    decision_score = 100.0 if decision_correct else 45.0

    learning_improvement = round(post_score - baseline_score, 2)

    # Mentorship response rewards both high post-guidance mastery and positive growth after guidance
    growth_bonus = max(0.0, learning_improvement) * 0.45
    mentorship_response = round(min(100.0, max(0.0, 0.65 * post_score + 0.20 * baseline_score + growth_bonus)), 2)

    # Knowledge gaps = skills missed in baseline/transfer that were not mastered in post-guidance
    mastered = set(post_verified) | set(transfer_verified)
    all_gaps = []
    for g in base_gaps + post_gaps + transfer_gaps:
        if g not in mastered and g not in all_gaps:
            all_gaps.append(g)
    # If student missed baseline but mastered post-guidance, still record initial gap for faculty awareness
    if not all_gaps and base_gaps:
        all_gaps = list(dict.fromkeys(base_gaps))

    verified_skills = list(dict.fromkeys(base_verified + post_verified + transfer_verified))

    return FacultyAssessmentEvidence(
        student_id=submission.student_id,
        faculty_id=submission.faculty_id,
        baseline_score=baseline_score,
        post_guidance_score=post_score,
        learning_improvement=learning_improvement,
        mentorship_response_score=mentorship_response,
        feedback_transfer_score=transfer_score,
        decision_compatibility_score=decision_score,
        identified_gaps=all_gaps,
        verified_skills=verified_skills,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
