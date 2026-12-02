import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, Info } from 'lucide-react';
import { api } from '../api';
import type { AllocationExplanation, AllocationRunResult, Faculty } from '../types';

interface Props {
  allocation: AllocationRunResult | null;
  faculty: Faculty[];
  onRefresh: () => Promise<void>;
}

export const AllocationResults: React.FC<Props> = ({ allocation, faculty, onRefresh }) => {
  const [selectedId, setSelectedId] = useState<string>('ST101');
  const [overrideFac, setOverrideFac] = useState<string>(faculty[0]?.faculty_id || 'FAC-A');
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [savingOverride, setSavingOverride] = useState(false);

  if (!allocation) return null;

  const selected: AllocationExplanation =
    allocation.assignments.find((a) => a.student_id === selectedId) || allocation.assignments[0];

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !overrideReason.trim()) return;
    setSavingOverride(true);
    setOverrideError(null);
    try {
      await api.overrideAllocation(selected.student_id, overrideFac, overrideReason);
      setOverrideReason('');
      await onRefresh();
    } catch (err) {
      setOverrideError((err as Error).message);
    } finally {
      setSavingOverride(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Allocation Table */}
      <div className="space-y-4 lg:col-span-6">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
          <div className="border-b border-[#E5E0D8] bg-[#F7F5F0] px-5 py-3.5">
            <h2 className="font-display text-lg font-semibold text-[#141824]">
              Allocation Results ({allocation.kpis.allocated_count}/{allocation.kpis.total_students})
            </h2>
            <p className="text-xs text-[#5B6170]">
              Click any student row to inspect the Explainable AI Dossier.
            </p>
          </div>
          <div className="divide-y divide-[#E5E0D8]">
            {allocation.assignments.map((a) => (
              <button
                key={a.student_id}
                onClick={() => setSelectedId(a.student_id)}
                className={`flex w-full items-center justify-between px-5 py-3.5 text-left transition ${
                  selected?.student_id === a.student_id ? 'bg-[#0F766E]/10' : 'hover:bg-[#F7F5F0]'
                }`}
              >
                <div>
                  <div className="font-medium text-[#141824]">
                    <span className="font-mono-num text-xs text-[#5B6170]">{a.student_id}</span>{' '}
                    {a.student_name}
                  </div>
                  <div className="text-xs text-[#5B6170]">
                    {a.assigned_faculty_name ? (
                      <>
                        Assigned: <span className="font-semibold text-[#141824]">{a.assigned_faculty_name}</span>
                        {a.preference_rank ? ` (Pref #${a.preference_rank})` : ' (Alternative)'}
                      </>
                    ) : (
                      <span className="font-semibold text-[#C2410C]">Unallocated</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  {a.assigned_faculty_id ? (
                    <span className="font-mono-num text-sm font-semibold text-[#0F766E]">
                      {a.hybrid_score}%
                    </span>
                  ) : (
                    <AlertCircle className="h-4 w-4 text-[#C2410C]" />
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Explainable AI Dossier */}
      {selected && (
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-4">
              <div>
                <div className="font-mono-num text-xs text-[#5B6170]">
                  Explainable AI Dossier · {selected.student_id}
                </div>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#141824]">
                  {selected.assigned_faculty_name || 'Unallocated'}
                </h3>
                <div className="text-xs text-[#5B6170]">Student: {selected.student_name}</div>
              </div>
              {selected.assigned_faculty_id && (
                <div className="text-right">
                  <div className="font-mono-num text-3xl font-semibold text-[#0F766E]">
                    {selected.hybrid_score}%
                  </div>
                  <div className="text-[11px] text-[#5B6170]">
                    Profile {selected.profile_score}% · Evidence {selected.evidence_score}%
                  </div>
                </div>
              )}
            </div>

            {selected.unallocated_reason ? (
              <div className="space-y-2 rounded-xl bg-[#C2410C]/10 p-4 text-sm text-[#C2410C]">
                <div>
                  {selected.unallocated_code && (
                    <span className="mr-2 rounded bg-[#C2410C] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white">
                      {selected.unallocated_code}
                    </span>
                  )}
                  <span className="font-semibold">Unallocated Reason: </span>
                  {selected.unallocated_reason}
                </div>
                {selected.suggested_remedy && (
                  <div className="text-xs font-medium text-[#141824]">
                    <span className="font-semibold">Suggested Remedy: </span>
                    {selected.suggested_remedy}
                  </div>
                )}
              </div>
            ) : (
              <>
                {selected.breakdown && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                      Compatibility Breakdown
                    </div>
                    {[
                      ['Profile Compatibility', selected.profile_score, 'bg-[#1D4ED8]'],
                      ['Mentorship Response', selected.breakdown.mentorship_response, 'bg-[#0F766E]'],
                      ['Knowledge Gap Compatibility', selected.breakdown.knowledge_gap_compatibility, 'bg-[#0F766E]'],
                      ['Feedback Transfer', selected.breakdown.feedback_transfer, 'bg-[#0F766E]'],
                      ['Decision Compatibility', selected.breakdown.decision_compatibility, 'bg-[#0F766E]'],
                    ].map(([label, score, color]) => (
                      <div key={String(label)} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#141824]">{label}</span>
                          <span className="font-mono-num font-semibold">{Number(score).toFixed(1)}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F5F0]">
                          <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Number(score))}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-xl bg-[#F7F5F0] p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                    <CheckCircle2 className="h-4 w-4" />
                    Reason for Allocation
                  </div>
                  <p className="text-sm leading-relaxed text-[#141824]">{selected.reason_for_allocation}</p>
                </div>

                {selected.why_not_first_preference && (
                  <div className="rounded-xl border border-[#E5E0D8] bg-white p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                      <Info className="h-4 w-4" />
                      Why Not First Preference?
                    </div>
                    <p className="text-xs leading-relaxed text-[#5B6170]">
                      {selected.why_not_first_preference}
                    </p>
                  </div>
                )}

                {selected.competency_gaps.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                      Identified Competency Gaps &amp; Recommended Focus
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selected.competency_gaps.map((g) => (
                        <span
                          key={g}
                          className="rounded-md bg-[#C2410C]/10 px-2.5 py-1 text-xs font-medium text-[#C2410C]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Admin Override Form (FR-43) */}
            <form onSubmit={handleOverride} className="border-t border-[#E5E0D8] pt-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                <Edit3 className="h-3.5 w-3.5" />
                Administrator Override (Recorded in Audit Log)
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={overrideFac}
                  onChange={(e) => setOverrideFac(e.target.value)}
                  className="rounded-lg border border-[#D4CEC3] px-2.5 py-2 text-xs"
                >
                  {faculty.map((f) => (
                    <option key={f.faculty_id} value={f.faculty_id}>
                      {f.faculty_id}: {f.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Mandatory override reason..."
                  className="sm:col-span-2 rounded-lg border border-[#D4CEC3] px-3 py-2 text-xs"
                />
              </div>
              {overrideError && (
                <div className="rounded-lg bg-[#C2410C]/10 px-3 py-2 text-xs font-medium text-[#C2410C]">
                  {overrideError}
                </div>
              )}
              <button
                type="submit"
                disabled={savingOverride}
                className="rounded-lg border border-[#141824] px-3 py-1.5 text-xs font-semibold text-[#141824] hover:bg-[#141824] hover:text-white"
              >
                {savingOverride ? 'Applying...' : 'Apply Manual Override'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
