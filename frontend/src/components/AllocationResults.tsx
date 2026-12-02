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
  const [aiText, setAiText] = useState<{ source: string; explanation: string } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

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
        <div className="rounded-lg border border-[#E1E5E0] bg-white overflow-hidden">
          <div className="border-b border-[#E1E5E0] bg-[#F7F8F5] px-5 py-3.5">
            <h2 className="font-semibold text-lg font-semibold text-[#183D36]">
              Allocation Results ({allocation.kpis.allocated_count}/{allocation.kpis.total_students})
            </h2>
            <p className="text-xs text-[#68736D]">
              Click any student row to inspect the Explainable AI Dossier.
            </p>
          </div>
          <div className="divide-y divide-[#E1E5E0]">
            {allocation.assignments.map((a) => (
              <button
                key={a.student_id}
                onClick={() => setSelectedId(a.student_id)}
                className={`flex w-full items-center justify-between px-5 py-3.5 text-left transition ${
                  selected?.student_id === a.student_id ? 'bg-[#183D36]/10' : 'hover:bg-[#F7F8F5]'
                }`}
              >
                <div>
                  <div className="font-medium text-[#183D36]">
                    <span className="tabular-nums text-xs text-[#68736D]">{a.student_id}</span>{' '}
                    {a.student_name}
                  </div>
                  <div className="text-xs text-[#68736D]">
                    {a.assigned_faculty_name ? (
                      <>
                        Assigned: <span className="font-semibold text-[#183D36]">{a.assigned_faculty_name}</span>
                        {a.preference_rank ? ` (Pref #${a.preference_rank})` : ' (Alternative)'}
                      </>
                    ) : (
                      <span className="font-semibold text-[#B42318]">
                        Waitlist #{a.waitlist_rank ?? '—'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  {a.assigned_faculty_id ? (
                    <span className="tabular-nums text-sm font-semibold text-[#183D36]">
                      {a.hybrid_score}%
                    </span>
                  ) : (
                    <AlertCircle className="h-4 w-4 text-[#B42318]" />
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
          <div className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-[#E1E5E0] pb-4">
              <div>
                <div className="tabular-nums text-xs text-[#68736D]">
                  Explainable AI Dossier · {selected.student_id}
                </div>
                <h3 className="mt-1 font-semibold text-2xl font-semibold text-[#183D36]">
                  {selected.assigned_faculty_name || 'Unallocated'}
                </h3>
                <div className="text-xs text-[#68736D]">Student: {selected.student_name}</div>
              </div>
              {selected.assigned_faculty_id && (
                <div className="text-right">
                  <div className="tabular-nums text-3xl font-semibold text-[#183D36]">
                    {selected.hybrid_score}%
                  </div>
                  <div className="text-[11px] text-[#68736D]">
                    Profile {selected.profile_score}% · Evidence {selected.evidence_score}%
                  </div>
                </div>
              )}
            </div>

            {selected.unallocated_reason ? (
              <div className="space-y-2 rounded-md bg-[#B42318]/10 p-4 text-sm text-[#B42318]">
                <div>
                  {selected.unallocated_code && (
                    <span className="mr-2 rounded bg-[#B42318] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-white">
                      {selected.unallocated_code}
                    </span>
                  )}
                  <span className="font-semibold">Unallocated Reason: </span>
                  {selected.unallocated_reason}
                </div>
                {selected.suggested_remedy && (
                  <div className="text-xs font-medium text-[#183D36]">
                    <span className="font-semibold">Suggested Remedy: </span>
                    {selected.suggested_remedy}
                  </div>
                )}
                {selected.waitlist_rank && (
                  <div className="rounded-sm bg-white px-3 py-2 text-xs text-[#202522] border border-[#E1E5E0]">
                    <span className="font-semibold">Waitlist Position #{selected.waitlist_rank}:</span>{' '}
                    Queued for <span className="font-semibold">{selected.waitlist_target_faculty}</span> if a seat opens.
                  </div>
                )}
              </div>
            ) : (
              <>
                {selected.breakdown && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#68736D]">
                      Compatibility Breakdown
                    </div>
                    {[
                      ['Profile Compatibility', selected.profile_score, 'bg-[#183D36]'],
                      ['Mentorship Response', selected.breakdown.mentorship_response, 'bg-[#183D36]'],
                      ['Knowledge Gap Compatibility', selected.breakdown.knowledge_gap_compatibility, 'bg-[#183D36]'],
                      ['Feedback Transfer', selected.breakdown.feedback_transfer, 'bg-[#183D36]'],
                      ['Decision Compatibility', selected.breakdown.decision_compatibility, 'bg-[#183D36]'],
                    ].map(([label, score, color]) => (
                      <div key={String(label)} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#183D36]">{label}</span>
                          <span className="tabular-nums font-semibold">{Number(score).toFixed(1)}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F8F5]">
                          <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Number(score))}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-md bg-[#F7F8F5] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#183D36]">
                      <CheckCircle2 className="h-4 w-4" />
                      Reason for Allocation
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setLoadingAi(true);
                        try {
                          const res = await api.aiExplain(selected.student_id);
                          setAiText(res);
                        } finally {
                          setLoadingAi(false);
                        }
                      }}
                      disabled={loadingAi}
                      className="rounded-sm border border-[#183D36] px-2.5 py-1 text-[11px] font-semibold text-[#183D36] hover:bg-[#183D36] hover:text-white"
                    >
                      {loadingAi ? 'Generating...' : 'Gemini AI Summary'}
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-[#183D36]">{selected.reason_for_allocation}</p>
                  {aiText && (
                    <div className="mt-2 rounded-sm border border-[#E1E5E0] bg-white p-3 text-xs text-[#202522]">
                      <div className="mb-1 font-semibold uppercase tracking-wider text-[10px] text-[#183D36]">
                        AI Narrative ({aiText.source})
                      </div>
                      {aiText.explanation}
                    </div>
                  )}
                </div>

                {selected.why_not_first_preference && (
                  <div className="rounded-md border border-[#E1E5E0] bg-white p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#183D36]">
                      <Info className="h-4 w-4" />
                      Why Not First Preference?
                    </div>
                    <p className="text-xs leading-relaxed text-[#68736D]">
                      {selected.why_not_first_preference}
                    </p>
                  </div>
                )}

                {selected.competency_gaps.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#68736D]">
                      Identified Competency Gaps &amp; Recommended Focus
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selected.competency_gaps.map((g) => (
                        <span
                          key={g}
                          className="rounded-md bg-[#B42318]/10 px-2.5 py-1 text-xs font-medium text-[#B42318]"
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
            <form onSubmit={handleOverride} className="border-t border-[#E1E5E0] pt-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#68736D]">
                <Edit3 className="h-3.5 w-3.5" />
                Administrator Override (Recorded in Audit Log)
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={overrideFac}
                  onChange={(e) => setOverrideFac(e.target.value)}
                  className="rounded-lg border border-[#C3C8C3] px-2.5 py-2 text-xs"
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
                  className="sm:col-span-2 rounded-lg border border-[#C3C8C3] px-3 py-2 text-xs"
                />
              </div>
              {overrideError && (
                <div className="rounded-lg bg-[#B42318]/10 px-3 py-2 text-xs font-medium text-[#B42318]">
                  {overrideError}
                </div>
              )}
              <button
                type="submit"
                disabled={savingOverride}
                className="rounded-lg border border-[#183D36] px-3 py-1.5 text-xs font-semibold text-[#183D36] hover:bg-[#183D36] hover:text-white"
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
