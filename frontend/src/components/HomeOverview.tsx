import React, { useState } from 'react';
import type { AllocationRunResult, UserRole } from '../types';

interface Props {
  allocation: AllocationRunResult | null;
  onSelectRole: (role: UserRole, tab: string) => void;
  onNavigate: (tab: string) => void;
}

const WORKFLOW_STEPS = [
  { step: '01', title: 'Collect Inputs', desc: 'Students share interests & preferences; faculty share expertise & seat limits.' },
  { step: '02', title: 'Semantic Match (30%)', desc: 'Compares topics by meaning (e.g. ML ↔ Machine Learning), not just exact words.' },
  { step: '03', title: 'Learning Quiz (70%)', desc: 'Short test + faculty guidance + retest measures real readiness & growth.' },
  { step: '04', title: 'Hybrid Score Matrix', desc: 'Combines 30% interests + 70% proven readiness into one 0–100 score per pair.' },
  { step: '05', title: 'Fairness Optimizer', desc: 'Assigns everyone possible while balancing faculty workload & respecting seat caps.' },
  { step: '06', title: 'Plain-English Reason', desc: 'Explains every match (or why someone could not be placed) with clear remedies.' },
];

export const HomeOverview: React.FC<Props> = ({ allocation, onSelectRole, onNavigate }) => {
  const kpis = allocation?.kpis;
  const [showDiagrams, setShowDiagrams] = useState(true);

  return (
    <div className="space-y-8">
      {/* Institutional Hero */}
      <section className="rounded-lg border border-border bg-surface p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-sm border border-primary/20 bg-primary-container px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
              Evidence-Based Faculty Allocation
            </div>
            <h1 className="text-[28px] sm:text-[30px] font-semibold leading-[38px] tracking-[-0.5px] text-text-primary">
              Faculty allocation, backed by verified learning evidence.
            </h1>
            <p className="text-[14px] leading-[21px] text-text-secondary">
              GuideWise replaces self-reported project claims with a structured{' '}
              <span className="font-medium text-text-primary">Dynamic Mentorship Assessment</span>{' '}
              (30% Profile + 70% Verified Evidence) and{' '}
              <span className="font-medium text-text-primary">Fairness-Aware MILP Optimization</span>.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onNavigate('assessment')}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-hover transition-colors"
              >
                Launch Dynamic Assessment
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
              <button
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface px-4 py-2 text-[13px] font-medium text-text-primary hover:bg-surface-subtle transition-colors"
              >
                Inspect Allocation Dossier
              </button>
            </div>
          </div>

          {/* 30 / 70 Hybrid Scoring Card */}
          <div className="w-full max-w-sm rounded-md border border-border bg-background p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Hybrid Scoring Model
            </div>
            <div className="mt-1.5 tabular-nums text-[18px] font-semibold text-text-primary">
              Hᵢⱼ = 0.30·Pᵢⱼ + 0.70·Eᵢⱼ
            </div>
            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-sm bg-surface-muted">
              <div className="bg-accent" style={{ width: '30%' }} title="30% Traditional Profile" />
              <div className="bg-primary" style={{ width: '70%' }} title="70% Evidence-Based" />
            </div>
            <div className="mt-2 flex justify-between text-[12px] font-medium tabular-nums">
              <span className="text-text-secondary">30% Profile &amp; Preferences</span>
              <span className="text-primary">70% Verified Evidence</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-[12px] text-text-secondary">
              <div>Mentorship Response (25%)</div>
              <div>Knowledge Gaps (20%)</div>
              <div>Feedback Transfer (15%)</div>
              <div>Faculty Expertise (15%)</div>
            </div>
          </div>
        </div>
      </section>

      {/* Live System KPIs */}
      {kpis && (
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-md border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Allocation Coverage</span>
              <span className="material-symbols-outlined text-[18px] text-primary">groups</span>
            </div>
            <div className="mt-2 tabular-nums text-[24px] font-semibold text-text-primary">
              {kpis.allocated_count}/{kpis.total_students}{' '}
              <span className="text-[13px] font-medium text-primary">
                ({kpis.allocation_coverage_pct}%)
              </span>
            </div>
            <div className="mt-1 text-[12px] text-text-secondary">
              {kpis.capacity_violations} capacity violations
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Avg Hybrid Compatibility</span>
              <span className="material-symbols-outlined text-[18px] text-primary">verified</span>
            </div>
            <div className="mt-2 tabular-nums text-[24px] font-semibold text-text-primary">
              {kpis.average_compatibility}%
            </div>
            <div className="mt-1 text-[12px] text-text-secondary">
              vs {allocation?.traditional_comparison.traditional_avg_score}% traditional
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Workload Balance (Gini)</span>
              <span className="material-symbols-outlined text-[18px] text-primary">balance</span>
            </div>
            <div className="mt-2 tabular-nums text-[24px] font-semibold text-text-primary">
              {kpis.workload_gini}
            </div>
            <div className="mt-1 text-[12px] text-text-secondary">
              Std dev: {kpis.workload_std_dev}% across faculty
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Explainable Assignments</span>
              <span className="material-symbols-outlined text-[18px] text-primary">fact_check</span>
            </div>
            <div className="mt-2 tabular-nums text-[24px] font-semibold text-text-primary">
              {kpis.explainable_pct}%
            </div>
            <div className="mt-1 text-[12px] text-text-secondary">
              {kpis.duplicate_assignments} duplicate assignments
            </div>
          </div>
        </section>
      )}

      {/* 6-Step Pipeline */}
      <section className="rounded-lg border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-text-primary">
              How GuideWise Works (Plain-English Guide)
            </h2>
            <p className="text-[12px] text-text-secondary">
              Each step explains what happens, how it works, and why it improves your final match.
            </p>
          </div>
          <button
            onClick={() => setShowDiagrams((v) => !v)}
            className="rounded-md border border-border-strong bg-background px-3 py-1.5 text-[12px] font-medium text-text-primary hover:bg-surface-subtle"
          >
            {showDiagrams ? 'Hide Architecture & Flow Diagrams' : 'Show Architecture & Flow Diagrams'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-md border border-border bg-background p-4"
            >
              <div className="tabular-nums text-[12px] font-semibold text-primary">{item.step}</div>
              <div className="mt-1 text-[14px] font-semibold text-text-primary">{item.title}</div>
              <p className="mt-1 text-[12px] leading-[18px] text-text-secondary">{item.desc}</p>
            </div>
          ))}
        </div>

        {showDiagrams && (
          <div className="mt-6 grid gap-4 border-t border-border pt-6 lg:grid-cols-2">
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-2 text-[12px] font-semibold text-text-primary">
                Working Flow (End-to-End)
              </div>
              <img
                src="/diagrams/workflow.jpg"
                alt="Working Flow Diagram"
                className="w-full rounded-sm border border-border object-contain"
              />
            </div>
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-2 text-[12px] font-semibold text-text-primary">
                System Architecture
              </div>
              <img
                src="/diagrams/architecture.jpg"
                alt="System Architecture Diagram"
                className="w-full rounded-sm border border-border object-contain"
              />
            </div>
          </div>
        )}
      </section>

      {/* Role Portals */}
      <section className="grid gap-4 md:grid-cols-3">
        <button
          onClick={() => onSelectRole('student', 'student')}
          className="group rounded-md border border-border bg-surface p-6 text-left transition-colors hover:border-primary"
        >
          <div className="flex items-center justify-between">
            <span className="material-symbols-outlined text-[22px] text-primary">school</span>
            <span className="material-symbols-outlined text-[18px] text-text-secondary group-hover:text-primary">
              arrow_forward
            </span>
          </div>
          <h3 className="mt-4 text-[18px] font-semibold text-text-primary">Student Portal</h3>
          <p className="mt-1 text-[13px] text-text-secondary">
            Manage profile, rank faculty preferences, complete dynamic assessments, and view allocation reasons.
          </p>
        </button>

        <button
          onClick={() => onSelectRole('faculty', 'faculty')}
          className="group rounded-md border border-border bg-surface p-6 text-left transition-colors hover:border-primary"
        >
          <div className="flex items-center justify-between">
            <span className="material-symbols-outlined text-[22px] text-primary">groups</span>
            <span className="material-symbols-outlined text-[18px] text-text-secondary group-hover:text-primary">
              arrow_forward
            </span>
          </div>
          <h3 className="mt-4 text-[18px] font-semibold text-text-primary">Faculty Portal</h3>
          <p className="mt-1 text-[13px] text-text-secondary">
            Configure expertise, mentoring style, guidance samples, capacity limits, and inspect assigned cohorts.
          </p>
        </button>

        <button
          onClick={() => onSelectRole('admin', 'admin')}
          className="group rounded-md border border-border bg-surface p-6 text-left transition-colors hover:border-primary"
        >
          <div className="flex items-center justify-between">
            <span className="material-symbols-outlined text-[22px] text-primary">tune</span>
            <span className="material-symbols-outlined text-[18px] text-text-secondary group-hover:text-primary">
              arrow_forward
            </span>
          </div>
          <h3 className="mt-4 text-[18px] font-semibold text-text-primary">Admin Operations</h3>
          <p className="mt-1 text-[13px] text-text-secondary">
            Upload bulk CSVs, tune 30/70 weights, run MILP optimization, simulate constraints, and publish results.
          </p>
        </button>
      </section>
    </div>
  );
};
