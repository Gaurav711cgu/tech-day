import React from 'react';
import { BarChart3, Scale, ShieldCheck } from 'lucide-react';
import type { AllocationRunResult } from '../types';

interface Props {
  allocation: AllocationRunResult | null;
}

export const AnalyticsDashboard: React.FC<Props> = ({ allocation }) => {
  if (!allocation) return null;
  const { kpis, faculty_workloads, traditional_comparison } = allocation;

  return (
    <div className="space-y-6">
      {/* Traditional vs Hybrid Comparison */}
      <section className="rounded-lg border border-[#E1E5E0] bg-white p-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#183D36]" />
          <h2 className="font-semibold text-xl font-semibold text-[#183D36]">
            Traditional (Profile-Only) vs. Hybrid (30/70) Allocation
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#68736D]">
          Both models are solved with the same SciPy MILP optimizer; Hybrid unlocks higher verified mentorship compatibility.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md bg-[#F7F8F5] p-4">
            <div className="text-xs text-[#68736D]">Avg True Compatibility</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold text-[#183D36]">
                {traditional_comparison.hybrid_avg_score}%
              </span>
              <span className="tabular-nums text-xs text-[#68736D]">
                vs {traditional_comparison.traditional_avg_score}% trad · {traditional_comparison.greedy_avg_score}% greedy
              </span>
            </div>
          </div>

          <div className="rounded-md bg-[#F7F8F5] p-4">
            <div className="text-xs text-[#68736D]">Preference Fairness</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold text-[#183D36]">
                Top-1: {kpis.top1_satisfaction_pct}%
              </span>
              <span className="tabular-nums text-xs text-[#68736D]">
                Top-3: {kpis.top3_satisfaction_pct}%
              </span>
            </div>
            <div className="text-[11px] text-[#68736D]">
              Avg rank: {kpis.avg_preference_rank} · Worst rank: {kpis.worst_preference_rank ?? 'N/A'}
            </div>
          </div>

          <div className="rounded-md bg-[#F7F8F5] p-4">
            <div className="text-xs text-[#68736D]">Workload Balance (Std / Gini)</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold text-[#183D36]">
                {traditional_comparison.hybrid_workload_std}%
              </span>
              <span className="tabular-nums text-xs text-[#68736D]">
                Gini {kpis.workload_gini} (greedy {traditional_comparison.greedy_workload_std}%)
              </span>
            </div>
          </div>

          <div className="rounded-md bg-[#F7F8F5] p-4">
            <div className="text-xs text-[#68736D]">Evidence-Driven Reassignments</div>
            <div className="mt-2 tabular-nums text-2xl font-semibold text-[#B42318]">
              {traditional_comparison.reassigned_count} students
            </div>
            <div className="text-[11px] text-[#68736D]">Moved to better-fit mentors</div>
          </div>
        </div>
      </section>

      {/* Group Fairness Across CGPA Bands */}
      {kpis.group_fairness && kpis.group_fairness.length > 0 && (
        <section className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-[#183D36]">
                Group Fairness Audit (Across CGPA Bands)
              </h3>
              <p className="text-xs text-[#68736D]">
                Verifies that allocation rate and Top-3 preference satisfaction remain balanced across academic bands (Min-Guarantee floor: 55.0%).
              </p>
            </div>
            <div className="flex gap-2 text-xs tabular-nums">
              <span className="rounded-sm bg-[#EDF2ED] px-2.5 py-1 font-medium text-[#183D36]">
                Alloc Gap: {kpis.group_allocation_gap_pct}%
              </span>
              <span className="rounded-sm bg-[#EDF2ED] px-2.5 py-1 font-medium text-[#183D36]">
                Top-3 Gap: {kpis.group_top3_gap_pct}%
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E5E0] bg-[#F7F8F5] text-[#68736D]">
                  <th className="px-4 py-2.5 font-semibold">CGPA Band</th>
                  <th className="px-4 py-2.5 font-semibold">Students</th>
                  <th className="px-4 py-2.5 font-semibold">Allocated</th>
                  <th className="px-4 py-2.5 font-semibold">Allocation Rate</th>
                  <th className="px-4 py-2.5 font-semibold">Top-3 Pref Satisfaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E0] tabular-nums">
                {kpis.group_fairness.map((g) => (
                  <tr key={g.band}>
                    <td className="px-4 py-2.5 font-semibold text-[#183D36]">{g.band}</td>
                    <td className="px-4 py-2.5">{g.count}</td>
                    <td className="px-4 py-2.5">{g.allocated}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#183D36]">{g.allocation_rate_pct}%</td>
                    <td className="px-4 py-2.5">{g.top3_satisfaction_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Faculty Workload Distribution */}
      <section className="rounded-lg border border-[#E1E5E0] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#183D36]" />
            <h3 className="font-semibold text-lg font-semibold text-[#183D36]">
              Faculty Workload &amp; Capacity Balance
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#183D36]/10 px-3 py-1 text-xs font-semibold text-[#183D36]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {kpis.capacity_violations} Capacity Violations
          </span>
        </div>

        <div className="space-y-4">
          {faculty_workloads.map((w) => (
            <div key={w.faculty_id} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between text-sm">
                <div>
                  <span className="font-semibold text-[#183D36]">{w.faculty_name}</span>{' '}
                  <span className="text-xs text-[#68736D]">
                    ({w.mentoring_style} · {!w.available ? 'Unavailable' : 'Active'})
                  </span>
                </div>
                <div className="tabular-nums text-xs font-semibold text-[#183D36]">
                  {w.assigned_count}/{w.max_capacity} seats ({w.utilization_pct}%)
                </div>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#F7F8F5]">
                <div
                  className={`h-full transition-all ${
                    !w.available ? 'bg-[#8E939E]' : w.utilization_pct >= 95 ? 'bg-[#183D36]' : 'bg-[#183D36]'
                  }`}
                  style={{ width: `${Math.min(100, w.utilization_pct)}%` }}
                />
              </div>
              <div className="text-xs text-[#68736D]">
                Students: {w.assigned_students.length > 0 ? w.assigned_students.join(', ') : 'None'}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
