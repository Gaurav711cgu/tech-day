import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Plus, Save } from 'lucide-react';
import { api } from '../api';
import type { AllocationExplanation, CompetencyProfile, Faculty, Student } from '../types';

interface Props {
  students: Student[];
  faculty: Faculty[];
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  onRefresh: () => Promise<void>;
  onStartAssessment: (studentId: string) => void;
  assignments: AllocationExplanation[];
}

const DOMAINS = ['Artificial Intelligence', 'Data Science', 'Cybersecurity', 'Cloud Systems', 'Computer Vision'];

export const StudentPortal: React.FC<Props> = ({
  students,
  faculty,
  selectedStudentId,
  onSelectStudent,
  onRefresh,
  onStartAssessment,
  assignments,
}) => {
  const current = students.find((s) => s.student_id === selectedStudentId) || students[0];
  const [form, setForm] = useState({
    student_id: '',
    name: '',
    email: '',
    cgpa: 8.4,
    project_domain: 'Artificial Intelligence',
    project_interest: '',
    claimed_skills: '',
    project_description: '',
    pref1: 'FAC-A',
    pref2: 'FAC-B',
    pref3: 'FAC-C',
    availability_slot: 'Morning',
  });
  const [competency, setCompetency] = useState<CompetencyProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!current) return;
    setForm({
      student_id: current.student_id,
      name: current.name,
      email: current.email,
      cgpa: current.cgpa,
      project_domain: current.project_domain,
      project_interest: current.project_interest,
      claimed_skills: current.claimed_skills.join(', '),
      project_description: current.project_description,
      pref1: current.ranked_preferences[0] || faculty[0]?.faculty_id || '',
      pref2: current.ranked_preferences[1] || faculty[1]?.faculty_id || '',
      pref3: current.ranked_preferences[2] || '',
      availability_slot: current.availability_slot,
    });
    api.getCompetency(current.student_id).then(setCompetency).catch(() => setCompetency(null));
  }, [current?.student_id, faculty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const prefs = Array.from(new Set([form.pref1, form.pref2, form.pref3].filter(Boolean)));
      const saved = await api.saveStudent({
        student_id: form.student_id || undefined,
        name: form.name,
        email: form.email,
        cgpa: Number(form.cgpa),
        project_domain: form.project_domain,
        project_interest: form.project_interest,
        claimed_skills: form.claimed_skills.split(',').map((x) => x.trim()).filter(Boolean),
        project_description: form.project_description,
        ranked_preferences: prefs,
        availability_slot: form.availability_slot,
      });
      await onRefresh();
      onSelectStudent(saved.student_id);
      setMessage(`Saved profile for ${saved.name} (${saved.student_id}).`);
    } catch (err) {
      setMessage(`Error: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleNewStudent = () => {
    setForm({
      student_id: '',
      name: '',
      email: '',
      cgpa: 8.2,
      project_domain: 'Artificial Intelligence',
      project_interest: '',
      claimed_skills: 'Python, Machine Learning',
      project_description: '',
      pref1: faculty[0]?.faculty_id || '',
      pref2: faculty[1]?.faculty_id || '',
      pref3: faculty[2]?.faculty_id || '',
      availability_slot: 'Morning',
    });
    setMessage(null);
  };

  const assignment = assignments.find((a) => a.student_id === current?.student_id);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Student Selector & Form */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E0D8] bg-white p-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
              Active Student
            </label>
            <select
              value={current?.student_id || ''}
              onChange={(e) => onSelectStudent(e.target.value)}
              className="rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] px-3 py-1.5 text-sm font-medium"
            >
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.student_id} — {s.name} ({s.project_domain})
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleNewStudent}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC3] px-3 py-1.5 text-xs font-semibold text-[#141824] hover:bg-[#F7F5F0]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Student
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-[#E5E0D8] bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#141824]">
            {form.student_id ? `Profile & Preferences (${form.student_id})` : 'Register New Student'}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#5B6170]">Full Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm"
                placeholder="e.g. Aarav Sharma"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B6170]">CGPA (0–10)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                required
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#5B6170]">Project Domain</label>
              <select
                value={form.project_domain}
                onChange={(e) => setForm({ ...form, project_domain: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm"
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B6170]">Project Interest</label>
              <input
                required
                value={form.project_interest}
                onChange={(e) => setForm({ ...form, project_interest: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm"
                placeholder="e.g. Explainable ML"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B6170]">
              Claimed Skills (supporting info only — verified via assessment)
            </label>
            <input
              value={form.claimed_skills}
              onChange={(e) => setForm({ ...form, claimed_skills: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm"
              placeholder="Python, ML, TensorFlow"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B6170]">Project Description</label>
            <textarea
              rows={2}
              value={form.project_description}
              onChange={(e) => setForm({ ...form, project_description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: '1st Preference', key: 'pref1' as const },
              { label: '2nd Preference', key: 'pref2' as const },
              { label: '3rd Preference', key: 'pref3' as const },
            ].map((p) => (
              <div key={p.key}>
                <label className="block text-xs font-semibold text-[#5B6170]">{p.label}</label>
                <select
                  value={form[p.key]}
                  onChange={(e) => setForm({ ...form, [p.key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D4CEC3] px-2.5 py-2 text-xs"
                >
                  <option value="">None</option>
                  {faculty.map((f) => (
                    <option key={f.faculty_id} value={f.faculty_id}>
                      {f.faculty_id}: {f.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {message && (
            <div className="rounded-lg bg-[#0F766E]/10 px-3 py-2 text-xs font-medium text-[#0F766E]">
              {message}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#141824] px-4 py-2 text-sm font-semibold text-white hover:bg-[#252B3B] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Student Profile'}
            </button>
            {current && (
              <button
                type="button"
                onClick={() => onStartAssessment(current.student_id)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D655E]"
              >
                <Play className="h-4 w-4" />
                Launch Dynamic Assessment
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Right: Competency & Allocation Status */}
      <div className="space-y-4 lg:col-span-5">
        {current && (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#141824]">
                Verified Competency &amp; Evidence
              </h3>
              {current.missing_evidence ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C2410C]/10 px-2.5 py-1 text-xs font-semibold text-[#C2410C]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Evidence Missing (BR-08)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F766E]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                Verified Skills
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {current.verified_skills.length > 0 ? (
                  current.verified_skills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md bg-[#0F766E]/10 px-2.5 py-1 text-xs font-medium text-[#0F766E]"
                    >
                      {sk}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[#5B6170]">
                    No verified skills yet — complete dynamic assessment.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                Identified Knowledge Gaps
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {current.knowledge_gaps.length > 0 ? (
                  current.knowledge_gaps.map((g) => (
                    <span
                      key={g}
                      className="rounded-md bg-[#C2410C]/10 px-2.5 py-1 text-xs font-medium text-[#C2410C]"
                    >
                      {g}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[#5B6170]">None detected</span>
                )}
              </div>
            </div>

            {competency && competency.faculty_evidences.length > 0 && (
              <div className="space-y-2 border-t border-[#E5E0D8] pt-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                  Mentorship Response History
                </div>
                {competency.faculty_evidences.map((ev) => (
                  <div
                    key={`${ev.student_id}-${ev.faculty_id}`}
                    className="flex items-center justify-between rounded-lg bg-[#F7F5F0] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#141824]">{ev.faculty_id}</span>
                    <span className="font-mono-num text-[#5B6170]">
                      Base {ev.baseline_score}% → Post {ev.post_guidance_score}%
                    </span>
                    <span className="font-mono-num font-semibold text-[#0F766E]">
                      +{ev.learning_improvement} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {assignment && (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
              Current Allocation Result
            </div>
            <div className="flex items-baseline justify-between">
              <div className="font-display text-xl font-semibold text-[#141824]">
                {assignment.assigned_faculty_name || 'Unallocated'}
              </div>
              {assignment.assigned_faculty_id && (
                <div className="font-mono-num text-xl font-semibold text-[#0F766E]">
                  {assignment.hybrid_score}%
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[#5B6170]">
              {assignment.reason_for_allocation}
            </p>
            {assignment.why_not_first_preference && (
              <div className="rounded-lg bg-[#F7F5F0] p-3 text-xs text-[#141824]">
                <span className="font-semibold">Why not 1st preference? </span>
                {assignment.why_not_first_preference}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
