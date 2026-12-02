import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  FlaskConical,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AllocationRunResult, UserRole } from '../types';

interface Props {
  allocation: AllocationRunResult | null;
  onSelectRole: (role: UserRole, tab: string) => void;
  onNavigate: (tab: string) => void;
}

const WORKFLOW_STEPS = [
  { step: '01', title: 'Test', desc: 'Baseline diagnostic measures real competency' },
  { step: '02', title: 'Teach', desc: 'Faculty-style guidance (Structured / Independent / Example)' },
  { step: '03', title: 'Retest', desc: 'Post-guidance & transfer tests measure growth' },
  { step: '04', title: 'Match', desc: '30% Traditional Profile + 70% Evidence Matrix' },
  { step: '05', title: 'Optimize', desc: 'SciPy MILP enforces capacity & workload fairness' },
  { step: '06', title: 'Explain', desc: '100% transparent reason & gap dossier per student' },
];

export const HomeOverview: React.FC<Props> = ({ allocation, onSelectRole, onNavigate }) => {
  const kpis = allocation?.kpis;

  return (
    <div className="space-y-8">
      {/* Editorial Hero */}
      <section className="rounded-2xl border border-[#E5E0D8] bg-white p-8 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" />
              Hybrid Evidence-Based Faculty Allocation
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141824] sm:text-4xl">
              Don’t just allocate a guide. Allocate the right opportunity for growth.
            </h1>
            <p className="text-base leading-relaxed text-[#5B6170]">
              GuideWise AI replaces guesswork and AI-inflated project claims with a{' '}
              <span className="font-semibold text-[#141824]">Dynamic Mentorship Assessment</span>{' '}
              (30% Profile + 70% Verified Learning Evidence) and{' '}
              <span className="font-semibold text-[#141824]">Fairness-Aware MILP Optimization</span>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => onNavigate('assessment')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141824] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#252B3B]"
              >
                Try Dynamic Assessment
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] px-4 py-2.5 text-sm font-semibold text-[#141824] transition hover:bg-[#EDE9E0]"
              >
                Inspect Allocation Dossier
              </button>
            </div>
          </div>

          {/* 30 / 70 Signature Split Card */}
          <div className="w-full max-w-sm rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
              Hybrid Scoring Formula
            </div>
            <div className="mt-2 font-mono-num text-lg font-semibold text-[#141824]">
              Hᵢⱼ = 0.30·Pᵢⱼ + 0.70·Eᵢⱼ
            </div>
            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#E5E0D8]">
              <div className="bg-[#1D4ED8]" style={{ width: '30%' }} title="30% Traditional Profile" />
              <div className="bg-[#0F766E]" style={{ width: '70%' }} title="70% Evidence-Based" />
            </div>
            <div className="mt-2 flex justify-between text-xs font-medium">
              <span className="text-[#1D4ED8]">30% Profile &amp; Preferences</span>
              <span className="text-[#0F766E]">70% Verified Evidence</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E5E0D8] pt-3 text-xs text-[#5B6170]">
              <div>• Mentorship Response (25%)</div>
              <div>• Knowledge Gaps (20%)</div>
              <div>• Feedback Transfer (15%)</div>
              <div>• Faculty Expertise (15%)</div>
            </div>
          </div>
        </div>
      </section>

      {/* Live System KPIs */}
      {kpis && (
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5B6170]">
              <span>Allocation Coverage</span>
              <Users className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-semibold text-[#141824]">
              {kpis.allocated_count}/{kpis.total_students}{' '}
              <span className="text-sm text-[#0F766E]">({kpis.allocation_coverage_pct}%)</span>
            </div>
            <div className="mt-1 text-xs text-[#5B6170]">0 capacity violations</div>
          </div>

          <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5B6170]">
              <span>Avg Hybrid Compatibility</span>
              <Award className="h-4 w-4 text-[#1D4ED8]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-semibold text-[#141824]">
              {kpis.average_compatibility}%
            </div>
            <div className="mt-1 text-xs text-[#5B6170]">Target: 85%+</div>
          </div>

          <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5B6170]">
              <span>Preference Satisfaction</span>
              <Scale className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-semibold text-[#141824]">
              {kpis.preference_satisfaction_pct}%
            </div>
            <div className="mt-1 text-xs text-[#5B6170]">
              {kpis.first_choice_count} students in 1st choice
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5B6170]">
              <span>Explainable Assignments</span>
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-semibold text-[#141824]">
              {kpis.explainable_pct}%
            </div>
            <div className="mt-1 text-xs text-[#5B6170]">
              {kpis.duplicate_assignments} duplicate assignments
            </div>
          </div>
        </section>
      )}

      {/* Signature 6-Step Pipeline */}
      <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#141824]">
          End-to-End Innovation Pipeline
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-4 transition hover:border-[#141824]/30"
            >
              <div className="font-mono-num text-xs font-semibold text-[#0F766E]">{item.step}</div>
              <div className="mt-1 font-display text-base font-semibold text-[#141824]">
                {item.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6170]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Role Selection */}
      <section className="grid gap-4 md:grid-cols-3">
        <button
          onClick={() => onSelectRole('student', 'student')}
          className="group rounded-2xl border border-[#E5E0D8] bg-white p-6 text-left transition hover:border-[#0F766E]"
        >
          <div className="flex items-center justify-between">
            <BookOpen className="h-6 w-6 text-[#0F766E]" />
            <ArrowRight className="h-4 w-4 text-[#5B6170] transition group-hover:translate-x-1" />
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold text-[#141824]">Student Portal</h3>
          <p className="mt-1 text-sm text-[#5B6170]">
            Manage profile, rank faculty preferences, complete dynamic mentorship assessments, and view allocation reasons.
          </p>
        </button>

        <button
          onClick={() => onSelectRole('faculty', 'faculty')}
          className="group rounded-2xl border border-[#E5E0D8] bg-white p-6 text-left transition hover:border-[#1D4ED8]"
        >
          <div className="flex items-center justify-between">
            <Compass className="h-6 w-6 text-[#1D4ED8]" />
            <ArrowRight className="h-4 w-4 text-[#5B6170] transition group-hover:translate-x-1" />
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold text-[#141824]">Faculty Portal</h3>
          <p className="mt-1 text-sm text-[#5B6170]">
            Configure expertise, mentoring style, guidance samples, capacity limits, and inspect assigned students’ skill gaps.
          </p>
        </button>

        <button
          onClick={() => onSelectRole('admin', 'admin')}
          className="group rounded-2xl border border-[#E5E0D8] bg-white p-6 text-left transition hover:border-[#C2410C]"
        >
          <div className="flex items-center justify-between">
            <FlaskConical className="h-6 w-6 text-[#C2410C]" />
            <ArrowRight className="h-4 w-4 text-[#5B6170] transition group-hover:translate-x-1" />
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold text-[#141824]">
            Admin / HOD Control
          </h3>
          <p className="mt-1 text-sm text-[#5B6170]">
            Upload bulk CSVs, tune 30/70 weights, run MILP optimization, simulate what-if scenarios, and publish results.
          </p>
        </button>
      </section>
    </div>
  );
};
