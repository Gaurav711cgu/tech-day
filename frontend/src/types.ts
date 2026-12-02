export type UserRole = 'student' | 'faculty' | 'admin';

export interface Student {
  student_id: string;
  name: string;
  email: string;
  cgpa: number;
  project_domain: string;
  project_interest: string;
  claimed_skills: string[];
  project_description: string;
  ranked_preferences: string[];
  availability_slot: string;
  assessment_completed: boolean;
  verified_skills: string[];
  knowledge_gaps: string[];
  missing_evidence: boolean;
}

export interface Faculty {
  faculty_id: string;
  name: string;
  department: string;
  expertise_areas: string[];
  eligible_domains: string[];
  mentoring_style: 'Independent' | 'Structured' | 'Example-based';
  max_capacity: number;
  available: boolean;
  availability_slot: string;
  guidance_samples: Record<string, string>;
  preferred_students: string[];
  rejected_students: string[];
}

export interface QuestionItem {
  question_id: string;
  domain: string;
  skill_tag: string;
  stage: string;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
  difficulty: string;
}

export interface AssessmentPackage {
  student_id: string;
  faculty_id: string;
  faculty_name: string;
  mentoring_style: string;
  baseline_questions: QuestionItem[];
  guidance_title: string;
  guidance_content: string;
  post_guidance_questions: QuestionItem[];
  transfer_questions: QuestionItem[];
  decision_question: QuestionItem;
}

export interface FacultyAssessmentEvidence {
  student_id: string;
  faculty_id: string;
  baseline_score: number;
  post_guidance_score: number;
  learning_improvement: number;
  mentorship_response_score: number;
  feedback_transfer_score: number;
  decision_compatibility_score: number;
  identified_gaps: string[];
  verified_skills: string[];
  timestamp: string;
}

export interface CompetencyProfile {
  student_id: string;
  assessment_completed: boolean;
  missing_evidence: boolean;
  verified_skills: string[];
  knowledge_gaps: string[];
  faculty_evidences: FacultyAssessmentEvidence[];
}

export interface WeightConfig {
  profile_weight: number;
  evidence_weight: number;
  mentorship_response_w: number;
  knowledge_gap_w: number;
  feedback_transfer_w: number;
  faculty_expertise_w: number;
  decision_compatibility_w: number;
  student_interest_w: number;
  project_domain_w: number;
  student_preference_w: number;
}

export interface PairwiseCompatibility {
  student_id: string;
  student_name: string;
  faculty_id: string;
  faculty_name: string;
  eligible: boolean;
  ineligible_reason?: string | null;
  low_confidence: boolean;
  mentorship_response: number;
  knowledge_gap_compatibility: number;
  feedback_transfer: number;
  decision_compatibility: number;
  faculty_expertise: number;
  project_domain: number;
  student_interest: number;
  student_preference: number;
  profile_score: number;
  evidence_score: number;
  hybrid_score: number;
}

export interface AllocationExplanation {
  student_id: string;
  student_name: string;
  assigned_faculty_id?: string | null;
  assigned_faculty_name?: string | null;
  hybrid_score: number;
  profile_score: number;
  evidence_score: number;
  preference_rank?: number | null;
  breakdown?: PairwiseCompatibility | null;
  reason_for_allocation: string;
  why_not_first_preference?: string | null;
  competency_gaps: string[];
  recommended_learning_areas: string[];
  alternatives: Array<{
    faculty_id: string;
    faculty_name: string;
    hybrid_score: number;
    profile_score?: number;
    evidence_score?: number;
  }>;
  unallocated_reason?: string | null;
  unallocated_code?: string | null;
  suggested_remedy?: string | null;
  waitlist_rank?: number | null;
  waitlist_target_faculty?: string | null;
  is_override: boolean;
  override_reason?: string | null;
}

export interface FacultyWorkload {
  faculty_id: string;
  faculty_name: string;
  department: string;
  mentoring_style: string;
  assigned_count: number;
  max_capacity: number;
  utilization_pct: number;
  available: boolean;
  assigned_students: string[];
}

export interface AllocationKPIs {
  total_students: number;
  total_faculty: number;
  allocated_count: number;
  unallocated_count: number;
  allocation_coverage_pct: number;
  average_compatibility: number;
  preference_satisfaction_pct: number;
  first_choice_count: number;
  capacity_violations: number;
  duplicate_assignments: number;
  workload_std_dev: number;
  workload_gini: number;
  avg_preference_rank: number;
  worst_preference_rank?: number | null;
  top1_satisfaction_pct: number;
  top3_satisfaction_pct: number;
  group_fairness: Array<{
    band: string;
    count: number;
    allocated: number;
    allocation_rate_pct: number;
    top3_satisfaction_pct: number;
  }>;
  group_allocation_gap_pct: number;
  group_top3_gap_pct: number;
  waitlist_count: number;
  explainable_pct: number;
}

export interface TraditionalComparison {
  traditional_avg_score: number;
  hybrid_avg_score: number;
  greedy_avg_score: number;
  greedy_allocated_count: number;
  greedy_workload_std: number;
  traditional_pref_satisfaction_pct: number;
  hybrid_pref_satisfaction_pct: number;
  traditional_workload_std: number;
  hybrid_workload_std: number;
  reassigned_count: number;
  traditional_assignments: Record<string, string | null>;
}

export interface AllocationRunResult {
  run_id: string;
  timestamp: string;
  approved: boolean;
  weights: WeightConfig;
  kpis: AllocationKPIs;
  assignments: AllocationExplanation[];
  faculty_workloads: FacultyWorkload[];
  traditional_comparison: TraditionalComparison;
  is_simulation: boolean;
}

export interface AuditLogEntry {
  log_id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
}
