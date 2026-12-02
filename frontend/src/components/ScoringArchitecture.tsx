import React, { useState } from 'react';
import type { AllocationRunResult, Faculty, PairwiseCompatibility, Student } from '../types';

interface Props {
  students: Student[];
  faculty: Faculty[];
  matrix: PairwiseCompatibility[];
  allocation: AllocationRunResult | null;
}

export const ScoringArchitecture: React.FC<Props> = ({
  students,
  faculty,
  matrix,
  allocation,
}) => {
  const [studentId, setStudentId] = useState<string>(students[0]?.student_id || 'S001');
  const [facultyId, setFacultyId] = useState<string>('F04');

  const pair =
    matrix.find((m) => m.student_id === studentId && m.faculty_id === facultyId) ||
    matrix.find((m) => m.student_id === studentId) ||
    matrix[0];

  const pw = allocation?.weights.profile_weight ?? 0.3;
  const ew = allocation?.weights.evidence_weight ?? 0.7;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-lg border border-border bg-surface p-6">
        <h2 className="text-[20px] font-semibold text-text-primary">
          Scoring Process &amp; System Architecture
        </h2>
        <p className="mt-1 text-[13px] text-text-secondary">
          Live walkthrough of how GuideWise computes Profile (30%) + Evidence (70%) scores, fuses them into the matrix, and optimizes fairness.
        </p>
      </div>

      {/* Interactive Live Scoring Trace */}
      {pair && (
        <div className="rounded-lg border border-border bg-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-semibold text-text-primary">
                Live Scoring Formula Trace
              </h3>
              <p className="text-[12px] text-text-secondary">
                Select any student and professor to see every step of the calculation in real time.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="rounded-md border border-border-strong bg-background px-3 py-1.5 text-[13px] font-medium"
              >
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.student_id} — {s.name}
                  </option>
                ))}
              </select>
              <select
                value={facultyId}
                onChange={(e) => setFacultyId(e.target.value)}
                className="rounded-md border border-border-strong bg-background px-3 py-1.5 text-[13px] font-medium"
              >
                {faculty.map((f) => (
                  <option key={f.faculty_id} value={f.faculty_id}>
                    {f.faculty_id} — {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3-Column Live Pipeline */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Profile 30% */}
            <div className="rounded-md border border-border bg-background p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
                  1. Profile Engine ({Math.round(pw * 100)}%)
                </span>
                <span className="tabular-nums text-[18px] font-semibold text-text-primary">
                  {pair.profile_score.toFixed(1)}%
                </span>
              </div>
              <div className="space-y-1 text-[12px] text-text-secondary tabular-nums">
                <div className="flex justify-between">
                  <span>Faculty Expertise (Embeddings + Overlap)</span>
                  <strong className="text-text-primary">{pair.faculty_expertise.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Student Interest Alignment</span>
                  <strong className="text-text-primary">{pair.student_interest.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Project Domain Compatibility</span>
                  <strong className="text-text-primary">{pair.project_domain.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Ranked Preference Score</span>
                  <strong className="text-text-primary">{pair.student_preference.toFixed(1)}%</strong>
                </div>
              </div>
            </div>

            {/* Evidence 70% */}
            <div className="rounded-md border border-border bg-background p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-primary">
                  2. Evidence Engine ({Math.round(ew * 100)}%)
                </span>
                <span className="tabular-nums text-[18px] font-semibold text-primary">
                  {pair.evidence_score.toFixed(1)}%
                </span>
              </div>
              <div className="space-y-1 text-[12px] text-text-secondary tabular-nums">
                <div className="flex justify-between">
                  <span>Readiness / Mentorship Response</span>
                  <strong className="text-text-primary">{pair.mentorship_response.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Knowledge Gap Compatibility</span>
                  <strong className="text-text-primary">{pair.knowledge_gap_compatibility.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Feedback Transfer Score</span>
                  <strong className="text-text-primary">{pair.feedback_transfer.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Decision Compatibility</span>
                  <strong className="text-text-primary">{pair.decision_compatibility.toFixed(1)}%</strong>
                </div>
              </div>
            </div>

            {/* Hybrid Fusion & Fairness */}
            <div className="rounded-md border border-primary/30 bg-primary-container p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-primary">
                  3. Hybrid Fusion (Hᵢⱼ)
                </span>
                <span className="tabular-nums text-[22px] font-semibold text-primary">
                  {pair.hybrid_score.toFixed(2)}%
                </span>
              </div>
              <div className="tabular-nums rounded-sm bg-surface px-3 py-2 text-[12px] text-text-primary border border-border">
                H = ({pw.toFixed(2)} × {pair.profile_score.toFixed(1)}) + ({ew.toFixed(2)} × {pair.evidence_score.toFixed(1)}) ={' '}
                <strong>{pair.hybrid_score.toFixed(2)}%</strong>
              </div>
              <div className="text-[12px] text-text-primary">
                Eligibility:{' '}
                <strong>{pair.eligible ? 'Eligible for MILP Solver' : `Blocked (${pair.ineligible_reason})`}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Uploaded Architecture & Workflow Diagrams */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-5">
          <h3 className="mb-3 text-[15px] font-semibold text-text-primary">
            Working Flow (End-to-End)
          </h3>
          <img
            src="/diagrams/workflow.jpg"
            alt="GuideWise Working Flow Diagram"
            className="w-full rounded-sm border border-border object-contain"
          />
        </div>
        <div className="rounded-lg border border-border bg-surface p-5">
          <h3 className="mb-3 text-[15px] font-semibold text-text-primary">
            Final System Architecture
          </h3>
          <img
            src="/diagrams/architecture.jpg"
            alt="GuideWise Final Architecture Diagram"
            className="w-full rounded-sm border border-border object-contain"
          />
        </div>
      </div>
    </div>
  );
};
