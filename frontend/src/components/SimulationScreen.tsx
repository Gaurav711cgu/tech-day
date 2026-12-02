import React, { useEffect, useState } from 'react';
import { FlaskConical, Play, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { AllocationRunResult, Faculty, WeightConfig } from '../types';

interface Props {
  originalAllocation: AllocationRunResult | null;
  faculty: Faculty[];
  weights: WeightConfig;
}

interface SensitivityRow {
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
}

export const SimulationScreen: React.FC<Props> = ({
  originalAllocation,
  faculty,
  weights,
}) => {
  const [overrides, setOverrides] = useState<
    Record<string, { available: boolean; max_capacity: number }>
  >(() =>
    Object.fromEntries(
      faculty.map((f) => [f.faculty_id, { available: f.available, max_capacity: f.max_capacity }])
    )
  );
  const [simProfilePct, setSimProfilePct] = useState<number>(Math.round(weights.profile_weight * 100));
  const [simResult, setSimResult] = useState<AllocationRunResult | null>(null);
  const [nlQuery, setNlQuery] = useState<string>('');
  const [nlSource, setNlSource] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState<SensitivityRow[]>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api.getSensitivityTable().then(setSensitivity).catch(() => setSensitivity([]));
  }, []);

  const handleRunSim = async () => {
    setRunning(true);
    setNlSource(null);
    try {
      const profile_weight = Number((simProfilePct / 100).toFixed(2));
      const evidence_weight = Number((1 - profile_weight).toFixed(2));
      const res = await api.runSimulation({
        weights: { ...weights, profile_weight, evidence_weight },
        faculty_overrides: overrides,
      });
      setSimResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleNlQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlQuery.trim()) return;
    setRunning(true);
    try {
      const res = await api.nlWhatIf(nlQuery);
      setSimResult(res.simulation);
      setNlSource(res.parser_source);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E1E5E0] bg-white p-6">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[#B42318]" />
            <h2 className="text-xl font-semibold text-[#183D36]">
              What-If Constraint &amp; Sensitivity Simulation
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#68736D]">
            Test faculty unavailability, capacity changes, natural-language queries, or 70:30 / 50:50 / 30:70 sensitivity.
          </p>
        </div>
        <button
          onClick={handleRunSim}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-md bg-[#183D36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#103630]"
        >
          <Play className="h-4 w-4" />
          {running ? 'Simulating...' : 'Run What-If Simulation'}
        </button>
      </div>

      {/* Natural-Language What-If Query Box */}
      <form
        onSubmit={handleNlQuery}
        className="rounded-lg border border-[#E1E5E0] bg-white p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#183D36]">
            <Sparkles className="h-4 w-4" />
            Natural-Language What-If (Gemini AI)
          </div>
          {nlSource && (
            <span className="rounded-sm bg-[#E5F4EF] px-2 py-0.5 text-[11px] font-medium text-[#183D36]">
              Parsed via {nlSource}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            placeholder='e.g. "Dr. Anirban Sen is on leave and use 50/50 weights"'
            className="flex-1 rounded-md border border-[#C3C8C3] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={running}
            className="rounded-md bg-[#183D36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#103630]"
          >
            Run NL Query
          </button>
        </div>
      </form>

      {/* Side-by-Side 70:30 / 50:50 / 30:70 Sensitivity Table */}
      {sensitivity.length > 0 && (
        <div className="rounded-lg border border-[#E1E5E0] bg-white overflow-hidden">
          <div className="border-b border-[#E1E5E0] bg-[#F7F8F5] px-5 py-3">
            <h3 className="text-sm font-semibold text-[#183D36]">
              Sensitivity Analysis (70:30 vs 50:50 vs 30:70 Profile:Evidence)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E5E0] bg-[#F7F8F5] text-[#68736D]">
                  <th className="px-4 py-2.5 font-semibold">Weight Split</th>
                  <th className="px-4 py-2.5 font-semibold">Allocated</th>
                  <th className="px-4 py-2.5 font-semibold">Avg Compatibility</th>
                  <th className="px-4 py-2.5 font-semibold">Top-1 Pref %</th>
                  <th className="px-4 py-2.5 font-semibold">Top-3 Pref %</th>
                  <th className="px-4 py-2.5 font-semibold">Workload Std Dev</th>
                  <th className="px-4 py-2.5 font-semibold">Gini</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E0] tabular-nums">
                {sensitivity.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F7F8F5]">
                    <td className="px-4 py-2.5 font-semibold text-[#183D36]">{row.label}</td>
                    <td className="px-4 py-2.5">
                      {row.allocated_count}/{row.total_students}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#183D36]">
                      {row.average_compatibility}%
                    </td>
                    <td className="px-4 py-2.5">{row.top1_satisfaction_pct}%</td>
                    <td className="px-4 py-2.5">{row.top3_satisfaction_pct}%</td>
                    <td className="px-4 py-2.5">{row.workload_std_dev}%</td>
                    <td className="px-4 py-2.5">{row.workload_gini}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-4 lg:col-span-7">
          <h3 className="text-lg font-semibold text-[#183D36]">
            Simulated Faculty Availability &amp; Capacity
          </h3>
          <div className="space-y-3">
            {faculty.map((f) => {
              const ov = overrides[f.faculty_id] || {
                available: f.available,
                max_capacity: f.max_capacity,
              };
              return (
                <div
                  key={f.faculty_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#F7F8F5] px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#183D36]">{f.name}</div>
                    <div className="text-xs text-[#68736D]">{f.eligible_domains.join(', ')}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={ov.available}
                        onChange={(e) =>
                          setOverrides({
                            ...overrides,
                            [f.faculty_id]: { ...ov, available: e.target.checked },
                          })
                        }
                      />
                      Available
                    </label>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span>Cap:</span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={ov.max_capacity}
                        onChange={(e) =>
                          setOverrides({
                            ...overrides,
                            [f.faculty_id]: { ...ov, max_capacity: Number(e.target.value) },
                          })
                        }
                        className="w-16 rounded border border-[#C3C8C3] bg-white px-2 py-1 tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-4 lg:col-span-5">
          <h3 className="text-lg font-semibold text-[#183D36]">Simulated Scoring Split</h3>
          <div>
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[#183D36]">Profile: {simProfilePct}%</span>
              <span className="text-[#183D36]">Evidence: {100 - simProfilePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={simProfilePct}
              onChange={(e) => setSimProfilePct(Number(e.target.value))}
              className="mt-2 w-full accent-[#183D36]"
            />
          </div>

          {simResult && originalAllocation && (
            <div className="space-y-3 border-t border-[#E1E5E0] pt-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#68736D]">
                Original vs. Simulated Impact
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-md bg-[#F7F8F5] p-3">
                  <div className="text-[#68736D]">Allocated</div>
                  <div className="mt-1 tabular-nums text-lg font-semibold">
                    {simResult.kpis.allocated_count}/{simResult.kpis.total_students}
                  </div>
                  <div className="text-[11px] text-[#68736D]">
                    Original: {originalAllocation.kpis.allocated_count}/{originalAllocation.kpis.total_students}
                  </div>
                </div>
                <div className="rounded-md bg-[#F7F8F5] p-3">
                  <div className="text-[#68736D]">Avg Compatibility</div>
                  <div className="mt-1 tabular-nums text-lg font-semibold text-[#183D36]">
                    {simResult.kpis.average_compatibility}%
                  </div>
                  <div className="text-[11px] text-[#68736D]">
                    Original: {originalAllocation.kpis.average_compatibility}%
                  </div>
                </div>
              </div>
              {simResult.kpis.unallocated_count > 0 && (
                <div className="rounded-md bg-[#FFEDEA] p-3 text-xs text-[#B42318]">
                  {simResult.kpis.unallocated_count} student(s) unallocated under simulated constraints.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
