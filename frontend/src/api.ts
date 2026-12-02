import type {
  AllocationRunResult,
  AssessmentPackage,
  AuditLogEntry,
  CompetencyProfile,
  Faculty,
  PairwiseCompatibility,
  Student,
  WeightConfig,
} from './types';

// When served via Vite dev server, '/api' proxies to 127.0.0.1:8000; when served from FastAPI static files, use ''
const BASE_URL = import.meta.env.DEV ? '/api' : '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStudents: () => request<Student[]>('/students'),
  saveStudent: (payload: Partial<Student>) =>
    request<Student>('/students', { method: 'POST', body: JSON.stringify(payload) }),
  uploadStudentsCsv: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${BASE_URL}/students/bulk-csv`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(await res.text());
    return res.json() as Promise<{ imported: number; errors: string[]; total_students: number }>;
  },

  getFaculty: () => request<Faculty[]>('/faculty'),
  saveFaculty: (payload: Partial<Faculty>) =>
    request<Faculty>('/faculty', { method: 'POST', body: JSON.stringify(payload) }),
  patchFaculty: (id: string, updates: Partial<Faculty>) =>
    request<Faculty>(`/faculty/${id}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  getAssessment: (studentId: string, facultyId?: string) =>
    request<AssessmentPackage>(
      `/assessments/${studentId}${facultyId ? `?faculty_id=${encodeURIComponent(facultyId)}` : ''}`
    ),
  submitAssessment: (payload: {
    student_id: string;
    faculty_id: string;
    baseline_answers: number[];
    post_guidance_answers: number[];
    transfer_answers: number[];
    decision_answer: number;
  }) =>
    request<{ evidence: unknown; student: Student }>('/assessments/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCompetency: (studentId: string) => request<CompetencyProfile>(`/competency/${studentId}`),

  getWeights: () => request<WeightConfig>('/weights'),
  getMatrix: () => request<PairwiseCompatibility[]>('/matching/matrix'),
  runAllocation: (weights?: WeightConfig) =>
    request<AllocationRunResult>('/allocation/run', {
      method: 'POST',
      body: weights ? JSON.stringify(weights) : undefined,
    }),
  getAllocationResults: () => request<AllocationRunResult>('/allocation/results'),
  overrideAllocation: (student_id: string, faculty_id: string, reason: string) =>
    request<AllocationRunResult>('/allocation/override', {
      method: 'POST',
      body: JSON.stringify({ student_id, faculty_id, reason }),
    }),
  approveAllocation: () =>
    request<AllocationRunResult>('/allocation/approve', { method: 'POST' }),
  runSimulation: (payload: {
    weights?: WeightConfig;
    faculty_overrides: Record<string, { available?: boolean; max_capacity?: number }>;
  }) =>
    request<AllocationRunResult>('/simulation/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  nlWhatIf: (query: string) =>
    request<{ parser_source: string; parsed_request: unknown; simulation: AllocationRunResult }>(
      '/simulation/nl-query',
      { method: 'POST', body: JSON.stringify({ query }) }
    ),
  getSensitivityTable: () =>
    request<
      Array<{
        label: string;
        profile_weight: number;
        evidence_weight: number;
        allocated_count: number;
        total_students: number;
        average_compatibility: number;
        top1_satisfaction_pct: number;
        top3_satisfaction_pct: number;
        workload_std_dev: number;
        workload_gini: number;
      }>
    >('/simulation/sensitivity'),
  aiExplain: (studentId: string) =>
    request<{ source: string; explanation: string }>(`/allocation/ai-explain/${studentId}`, {
      method: 'POST',
    }),
  exportCsvUrl: () => `${BASE_URL}/reports/export`,
  getAuditLogs: () => request<AuditLogEntry[]>('/audit-logs'),
  getAssumptions: () => request<Record<string, string>>('/system/assumptions'),
  generateSynthetic: (count = 4, seed = 42) =>
    request<{ generated: number; seed: number; total_students: number }>(
      `/system/generate?count=${count}&seed=${seed}`,
      { method: 'POST' }
    ),
  resetSystem: () => request<{ status: string }>('/system/reset', { method: 'POST' }),
};
