import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Play, RotateCcw, Sparkles, Upload } from 'lucide-react';
import { api } from '../api';
import type { AllocationRunResult, AuditLogEntry, WeightConfig } from '../types';

interface Props {
  allocation: AllocationRunResult | null;
  weights: WeightConfig;
  auditLogs: AuditLogEntry[];
  onWeightsChange: (w: WeightConfig) => void;
  onRunAllocation: (w: WeightConfig) => Promise<void>;
  onApprove: () => Promise<void>;
  onReset: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

export const AdminDashboard: React.FC<Props> = ({
  allocation,
  weights,
  auditLogs,
  onWeightsChange,
  onRunAllocation,
  onApprove,
  onReset,
  onRefresh,
}) => {
  const [running, setRunning] = useState(false);
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [assumptions, setAssumptions] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    api.getAssumptions().then(setAssumptions).catch(() => setAssumptions(null));
  }, []);

  const handleGenerateSynthetic = async () => {
    const res = await api.generateSynthetic(4, 42);
    await onRefresh();
    setCsvStatus(`Generated ${res.generated} synthetic students (seed=${res.seed}). Total: ${res.total_students}`);
  };

  const handleProfileSlider = (val: number) => {
    const profile_weight = Number((val / 100).toFixed(2));
    const evidence_weight = Number((1 - profile_weight).toFixed(2));
    onWeightsChange({ ...weights, profile_weight, evidence_weight });
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      await onRunAllocation(weights);
    } finally {
      setRunning(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadStudentsCsv(file);
      await onRefresh();
      setCsvStatus(`Imported ${res.imported} students (${res.errors.length} errors). Total: ${res.total_students}`);
    } catch (err) {
      setCsvStatus(`CSV Error: ${(err as Error).message}`);
    }
  };

  const kpis = allocation?.kpis;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0D8] bg-white p-6">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-semibold text-[#141824]">
              Admin / HOD Control Center
            </h2>
            {allocation?.approved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Published
              </span>
            )}
          </div>
          <p className="text-xs text-[#5B6170]">
            Configure evaluation weights, upload bulk CSV records, execute MILP optimization, and publish.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-[#141824] px-4 py-2 text-sm font-semibold text-white hover:bg-[#252B3B]"
          >
            <Play className="h-4 w-4" />
            {running ? 'Optimizing...' : 'Run Allocation Engine'}
          </button>
          <button
            onClick={onApprove}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D655E]"
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve &amp; Publish
          </button>
          <a
            href={api.exportCsvUrl()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] px-3.5 py-2 text-sm font-semibold text-[#141824] hover:bg-[#EDE9E0]"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC3] px-3 py-2 text-xs font-semibold text-[#5B6170] hover:bg-[#F7F5F0]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Seed
          </button>
        </div>
      </div>

      {/* Weights & CSV Upload */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#141824]">
            Hybrid Weight Configuration
          </h3>
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[#1D4ED8]">
                Traditional Profile: {Math.round(weights.profile_weight * 100)}%
              </span>
              <span className="text-[#0F766E]">
                Verified Evidence: {Math.round(weights.evidence_weight * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(weights.profile_weight * 100)}
              onChange={(e) => handleProfileSlider(Number(e.target.value))}
              className="mt-2 w-full accent-[#141824]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs text-[#5B6170]">
            <div>Mentorship Response: {(weights.mentorship_response_w * 100).toFixed(0)}%</div>
            <div>Knowledge Gap Fit: {(weights.knowledge_gap_w * 100).toFixed(0)}%</div>
            <div>Feedback Transfer: {(weights.feedback_transfer_w * 100).toFixed(0)}%</div>
            <div>Faculty Expertise: {(weights.faculty_expertise_w * 100).toFixed(0)}%</div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#141824]">
            Bulk Student CSV Import (FR-05 / FR-06)
          </h3>
          <p className="text-xs text-[#5B6170]">
            Required columns: <code className="font-mono-num">name, project_domain, project_interest</code>.
            Optional: <code className="font-mono-num">cgpa, claimed_skills, ranked_preferences</code>.
          </p>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#141824]/40 bg-[#F7F5F0] px-4 py-3 text-sm font-medium text-[#141824] hover:bg-[#EDE9E0]">
              <Upload className="h-4 w-4" />
              Select CSV File to Import
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <button
              onClick={handleGenerateSynthetic}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC3] bg-white px-3.5 py-2 text-xs font-semibold text-[#141824] hover:bg-[#F7F5F0]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0F766E]" />
              +4 Synthetic (Seed 42)
            </button>
          </div>
          {csvStatus && (
            <div className="rounded-lg bg-[#0F766E]/10 px-3 py-2 text-xs font-medium text-[#0F766E]">
              {csvStatus}
            </div>
          )}
          {kpis && (
            <div className="grid grid-cols-3 gap-2 border-t border-[#E5E0D8] pt-3 text-xs">
              <div>
                <div className="text-[#5B6170]">Students</div>
                <div className="font-mono-num text-base font-semibold">{kpis.total_students}</div>
              </div>
              <div>
                <div className="text-[#5B6170]">Faculty</div>
                <div className="font-mono-num text-base font-semibold">{kpis.total_faculty}</div>
              </div>
              <div>
                <div className="text-[#5B6170]">Violations</div>
                <div className="font-mono-num text-base font-semibold text-[#0F766E]">
                  {kpis.capacity_violations}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stated Assumptions (Brief Requirement) */}
      {assumptions && (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
          <h3 className="font-display text-lg font-semibold text-[#141824]">
            Stated System Assumptions &amp; Policy
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {Object.entries(assumptions).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[#F7F5F0] p-3 text-xs">
                <div className="font-semibold uppercase tracking-wider text-[#5B6170]">
                  {k.replace(/_/g, ' ')}
                </div>
                <p className="mt-1 leading-relaxed text-[#141824]">{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Trail */}
      <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
        <h3 className="font-display text-lg font-semibold text-[#141824]">
          System Audit Trail (NFR-14)
        </h3>
        <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
          {auditLogs.slice(0, 12).map((log) => (
            <div
              key={log.log_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F5F0] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-num font-semibold text-[#141824]">{log.action}</span>
                <span className="text-[#5B6170]">by {log.actor}</span>
              </div>
              <span className="text-[#141824]">{log.details}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
