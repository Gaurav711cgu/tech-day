import React, { useEffect, useState } from 'react';
import { Save, Users } from 'lucide-react';
import { api } from '../api';
import type { AllocationExplanation, Faculty } from '../types';

interface Props {
  faculty: Faculty[];
  assignments: AllocationExplanation[];
  onRefresh: () => Promise<void>;
}

export const FacultyPortal: React.FC<Props> = ({ faculty, assignments, onRefresh }) => {
  const [selectedId, setSelectedId] = useState<string>(faculty[0]?.faculty_id || 'FAC-A');
  const current = faculty.find((f) => f.faculty_id === selectedId) || faculty[0];
  const [maxCap, setMaxCap] = useState<number>(current?.max_capacity || 3);
  const [available, setAvailable] = useState<boolean>(current?.available ?? true);
  const [style, setStyle] = useState<Faculty['mentoring_style']>(current?.mentoring_style || 'Structured');
  const [expertise, setExpertise] = useState<string>(current?.expertise_areas.join(', ') || '');
  const [preferredIds, setPreferredIds] = useState<string>(current?.preferred_students?.join(', ') || '');
  const [rejectedIds, setRejectedIds] = useState<string>(current?.rejected_students?.join(', ') || '');
  const [guidanceText, setGuidanceText] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!current) return;
    setMaxCap(current.max_capacity);
    setAvailable(current.available);
    setStyle(current.mentoring_style);
    setExpertise(current.expertise_areas.join(', '));
    setPreferredIds((current.preferred_students || []).join(', '));
    setRejectedIds((current.rejected_students || []).join(', '));
    const firstDomain = Object.keys(current.guidance_samples)[0] || current.eligible_domains[0] || '';
    setGuidanceText(current.guidance_samples[firstDomain] || '');
    setMsg(null);
  }, [current?.faculty_id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;
    setSaving(true);
    try {
      const firstDomain = Object.keys(current.guidance_samples)[0] || current.eligible_domains[0] || 'Artificial Intelligence';
      await api.patchFaculty(current.faculty_id, {
        max_capacity: Number(maxCap),
        available,
        mentoring_style: style,
        expertise_areas: expertise.split(',').map((x) => x.trim()).filter(Boolean),
        preferred_students: preferredIds.split(',').map((x) => x.trim()).filter(Boolean),
        rejected_students: rejectedIds.split(',').map((x) => x.trim()).filter(Boolean),
        guidance_samples: { ...current.guidance_samples, [firstDomain]: guidanceText },
      });
      await onRefresh();
      setMsg(`Updated ${current.name}. Re-run allocation in Admin to apply capacity/availability changes.`);
    } finally {
      setSaving(false);
    }
  };

  const assignedToMe = assignments.filter((a) => a.assigned_faculty_id === current?.faculty_id);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between rounded-md border border-[#E1E5E0] bg-white p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#68736D]">
            Select Faculty Member
          </span>
          <select
            value={current?.faculty_id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-[#C3C8C3] bg-[#F7F8F5] px-3 py-1.5 text-sm font-medium"
          >
            {faculty.map((f) => (
              <option key={f.faculty_id} value={f.faculty_id}>
                {f.faculty_id} — {f.name} ({f.mentoring_style})
              </option>
            ))}
          </select>
        </div>

        {current && (
          <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-[#E1E5E0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-xl font-semibold text-[#183D36]">{current.name}</h2>
              <span className="rounded-full bg-[#183D36]/10 px-3 py-1 text-xs font-semibold text-[#183D36]">
                {current.department}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#68736D]">Mentoring Style</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as Faculty['mentoring_style'])}
                  className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm"
                >
                  <option value="Independent">Independent</option>
                  <option value="Structured">Structured</option>
                  <option value="Example-based">Example-based</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#68736D]">Max Capacity</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={maxCap}
                  onChange={(e) => setMaxCap(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={available}
                    onChange={(e) => setAvailable(e.target.checked)}
                    className="h-4 w-4 accent-[#183D36]"
                  />
                  Available for Allocation
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#68736D]">Verified Expertise Areas</label>
              <input
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#68736D]">
                  Accepted / Preferred Student IDs (+8 bonus)
                </label>
                <input
                  value={preferredIds}
                  onChange={(e) => setPreferredIds(e.target.value)}
                  placeholder="e.g. S001, S004"
                  className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#68736D]">
                  Rejected / Declined Student IDs (blocked)
                </label>
                <input
                  value={rejectedIds}
                  onChange={(e) => setRejectedIds(e.target.value)}
                  placeholder="e.g. S012"
                  className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#68736D]">
                Faculty Guidance Sample (Delivered During Dynamic Assessment)
              </label>
              <textarea
                rows={3}
                value={guidanceText}
                onChange={(e) => setGuidanceText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C3C8C3] px-3 py-2 text-sm"
              />
            </div>

            {msg && (
              <div className="rounded-lg bg-[#183D36]/10 px-3 py-2 text-xs font-medium text-[#183D36]">
                {msg}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#183D36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#103630]"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Update Faculty Profile'}
            </button>
          </form>
        )}
      </div>

      {/* Right: Assigned Students & Gaps */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-semibold text-lg font-semibold text-[#183D36]">
              <Users className="h-5 w-5 text-[#183D36]" />
              Assigned Students ({assignedToMe.length}/{current?.max_capacity || 0})
            </h3>
          </div>
          {assignedToMe.length === 0 ? (
            <p className="text-sm text-[#68736D]">No students currently assigned to this faculty member.</p>
          ) : (
            <div className="space-y-3">
              {assignedToMe.map((a) => (
                <div key={a.student_id} className="rounded-md border border-[#E1E5E0] bg-[#F7F8F5] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#183D36]">
                      {a.student_id} — {a.student_name}
                    </span>
                    <span className="tabular-nums text-sm font-semibold text-[#183D36]">
                      {a.hybrid_score}%
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {a.competency_gaps.map((g) => (
                      <span
                        key={g}
                        className="rounded bg-[#B42318]/10 px-2 py-0.5 text-xs font-medium text-[#B42318]"
                      >
                        Gap: {g}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
