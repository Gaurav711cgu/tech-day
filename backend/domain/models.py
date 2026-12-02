from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class UserRole(str, Enum):
    STUDENT = "student"
    FACULTY = "faculty"
    ADMIN = "admin"


class MentoringStyle(str, Enum):
    INDEPENDENT = "Independent"
    STRUCTURED = "Structured"
    EXAMPLE_BASED = "Example-based"


class LoginRequest(BaseModel):
    username: str
    role: UserRole


class LoginResponse(BaseModel):
    token: str
    username: str
    role: UserRole
    entity_id: Optional[str] = None


class StudentCreate(BaseModel):
    student_id: Optional[str] = None
    name: str
    email: str = ""
    cgpa: float = Field(ge=0.0, le=10.0, default=8.0)
    project_domain: str
    project_interest: str
    claimed_skills: List[str] = Field(default_factory=list)
    project_description: str = ""
    ranked_preferences: List[str] = Field(default_factory=list)
    availability_slot: str = "Morning"


class Student(StudentCreate):
    student_id: str
    assessment_completed: bool = False
    verified_skills: List[str] = Field(default_factory=list)
    knowledge_gaps: List[str] = Field(default_factory=list)
    missing_evidence: bool = True


class FacultyCreate(BaseModel):
    faculty_id: Optional[str] = None
    name: str
    department: str = "Computer Science & Engineering"
    expertise_areas: List[str] = Field(default_factory=list)
    eligible_domains: List[str] = Field(default_factory=list)
    mentoring_style: MentoringStyle = MentoringStyle.STRUCTURED
    max_capacity: int = Field(ge=0, le=50, default=4)
    available: bool = True
    availability_slot: str = "Morning"
    guidance_samples: Dict[str, str] = Field(default_factory=dict)
    preferred_students: List[str] = Field(default_factory=list)
    rejected_students: List[str] = Field(default_factory=list)


class Faculty(FacultyCreate):
    faculty_id: str


class QuestionItem(BaseModel):
    question_id: str
    domain: str
    skill_tag: str
    stage: str  # "baseline", "post_guidance", "transfer", "decision"
    prompt: str
    options: List[str]
    correct_index: int
    explanation: str
    difficulty: str = "Medium"


class AssessmentPackage(BaseModel):
    student_id: str
    faculty_id: str
    faculty_name: str
    mentoring_style: MentoringStyle
    baseline_questions: List[QuestionItem]
    guidance_title: str
    guidance_content: str
    post_guidance_questions: List[QuestionItem]
    transfer_questions: List[QuestionItem]
    decision_question: QuestionItem


class AssessmentSubmission(BaseModel):
    student_id: str
    faculty_id: str
    baseline_answers: List[int]
    post_guidance_answers: List[int]
    transfer_answers: List[int]
    decision_answer: int


class FacultyAssessmentEvidence(BaseModel):
    student_id: str
    faculty_id: str
    baseline_score: float
    post_guidance_score: float
    learning_improvement: float
    mentorship_response_score: float
    feedback_transfer_score: float
    decision_compatibility_score: float
    identified_gaps: List[str]
    verified_skills: List[str]
    timestamp: str


class CompetencyProfile(BaseModel):
    student_id: str
    assessment_completed: bool
    missing_evidence: bool
    verified_skills: List[str]
    knowledge_gaps: List[str]
    faculty_evidences: List[FacultyAssessmentEvidence]


class WeightConfig(BaseModel):
    # Top-level split (default 30% traditional, 70% evidence)
    profile_weight: float = Field(ge=0.0, le=1.0, default=0.30)
    evidence_weight: float = Field(ge=0.0, le=1.0, default=0.70)
    # Granular 8-metric weights (sum to 1.00 by default)
    mentorship_response_w: float = 0.25
    knowledge_gap_w: float = 0.20
    feedback_transfer_w: float = 0.15
    faculty_expertise_w: float = 0.15
    decision_compatibility_w: float = 0.10
    student_interest_w: float = 0.05
    project_domain_w: float = 0.05
    student_preference_w: float = 0.05


class PairwiseCompatibility(BaseModel):
    student_id: str
    student_name: str
    faculty_id: str
    faculty_name: str
    eligible: bool
    ineligible_reason: Optional[str] = None
    low_confidence: bool = False
    # 8-metric breakdown (0-100)
    mentorship_response: float
    knowledge_gap_compatibility: float
    feedback_transfer: float
    decision_compatibility: float
    faculty_expertise: float
    project_domain: float
    student_interest: float
    student_preference: float
    # Aggregated scores (0-100)
    profile_score: float
    evidence_score: float
    hybrid_score: float


class AllocationExplanation(BaseModel):
    student_id: str
    student_name: str
    assigned_faculty_id: Optional[str]
    assigned_faculty_name: Optional[str]
    hybrid_score: float
    profile_score: float
    evidence_score: float
    preference_rank: Optional[int]
    breakdown: Optional[PairwiseCompatibility]
    reason_for_allocation: str
    why_not_first_preference: Optional[str] = None
    competency_gaps: List[str] = Field(default_factory=list)
    recommended_learning_areas: List[str] = Field(default_factory=list)
    alternatives: List[Dict[str, object]] = Field(default_factory=list)
    unallocated_reason: Optional[str] = None
    unallocated_code: Optional[str] = None
    suggested_remedy: Optional[str] = None
    waitlist_rank: Optional[int] = None
    waitlist_target_faculty: Optional[str] = None
    is_override: bool = False
    override_reason: Optional[str] = None


class FacultyWorkload(BaseModel):
    faculty_id: str
    faculty_name: str
    department: str
    mentoring_style: str
    assigned_count: int
    max_capacity: int
    utilization_pct: float
    available: bool
    assigned_students: List[str]


class AllocationKPIs(BaseModel):
    total_students: int
    total_faculty: int
    allocated_count: int
    unallocated_count: int
    allocation_coverage_pct: float
    average_compatibility: float
    preference_satisfaction_pct: float
    first_choice_count: int
    capacity_violations: int
    duplicate_assignments: int
    workload_std_dev: float
    workload_gini: float = 0.0
    avg_preference_rank: float = 0.0
    worst_preference_rank: Optional[int] = None
    top1_satisfaction_pct: float = 0.0
    top3_satisfaction_pct: float = 0.0
    group_fairness: List[Dict[str, object]] = Field(default_factory=list)
    group_allocation_gap_pct: float = 0.0
    group_top3_gap_pct: float = 0.0
    waitlist_count: int = 0
    explainable_pct: float


class TraditionalComparison(BaseModel):
    traditional_avg_score: float
    hybrid_avg_score: float
    greedy_avg_score: float = 0.0
    greedy_allocated_count: int = 0
    greedy_workload_std: float = 0.0
    traditional_pref_satisfaction_pct: float
    hybrid_pref_satisfaction_pct: float
    traditional_workload_std: float
    hybrid_workload_std: float
    reassigned_count: int
    traditional_assignments: Dict[str, Optional[str]]


class AllocationRunResult(BaseModel):
    run_id: str
    timestamp: str
    approved: bool = False
    weights: WeightConfig
    kpis: AllocationKPIs
    assignments: List[AllocationExplanation]
    faculty_workloads: List[FacultyWorkload]
    traditional_comparison: TraditionalComparison
    is_simulation: bool = False


class SimulationRequest(BaseModel):
    weights: Optional[WeightConfig] = None
    faculty_overrides: Dict[str, Dict[str, object]] = Field(
        default_factory=dict,
        description="Map of faculty_id -> {'available': bool, 'max_capacity': int}",
    )


class AdminOverrideRequest(BaseModel):
    student_id: str
    faculty_id: str
    reason: str


class AuditLogEntry(BaseModel):
    log_id: str
    timestamp: str
    actor: str
    action: str
    details: str
