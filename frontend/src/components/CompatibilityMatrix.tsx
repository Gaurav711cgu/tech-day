import React, { useState } from 'react';
import { AlertTriangle, XCircle } from 'lucide-react';
import type { Faculty, PairwiseCompatibility, Student } from '../types';

interface Props {
  students: Student[];
  faculty: Faculty[];
  matrix: PairwiseCompatibility[];
}

export const CompatibilityMatrix: React.FC<Props> = ({ students, faculty, matrix }) => {
  const [mode, setMode] = useState<'hybrid_score' | 'profile_score' | 'evidence_score'>('hybrid_score');
  const [selectedCell, setSelectedCell] = useState<PairwiseCompatibility | null>(null);

  const getCell = (sid: string, fid: string) =>
    matrix.find((m) => m.student_id === sid && m.faculty_id === fid);

  const cellColor = (score: number, eligible: boolean) => {
    if (!eligible) return 'bg-[#F1EFEA] text-[#8E939E]';
    if (score >= 85) return 'bg-[#0F766E]/15 text-[#0F766E] font-semibold';
    if (score >= 70) return 'bg-[#1D4ED8]/10 text-[#1D4ED8] font-medium';
    return 'bg-[#C2410C]/10 text-[#C2410C]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0D8] bg-white p-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#141824]">
            Student × Faculty Compatibility Matrix
          </h2>
          <p className="text-xs text-[#5B6170]">
            Click any cell to inspect the 8-metric breakdown. Ineligible domain/schedule pairs are blocked (BR-04/BR-05).
          </p>
        </div>
        <div className="flex rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] p-1 text-xs font-semibold">
          {[
            { id: 'hybrid_score', label: 'Hybrid (30/70)' },
            { id: 'evidence_score', label: 'Evidence Only' },
            { id: 'profile_score', label: 'Profile Only' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id as typeof mode)}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === m.id ? 'bg-[#141824] text-white' : 'text-[#5B6170]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E0D8] bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#F7F5F0] text-xs uppercase tracking-wider text-[#5B6170]">
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Domain</th>
              {faculty.map((f) => (
                <th key={f.faculty_id} className="px-4 py-3 text-center">
                  <div>{f.faculty_id}</div>
                  <div className="text-[11px] font-normal normal-case text-[#5B6170]">{f.name}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {students.map((s) => (
              <tr key={s.student_id} className="hover:bg-[#F7F5F0]/60">
                <td className="px-4 py-3 font-medium">
                  <span className="font-mono-num text-xs text-[#5B6170]">{s.student_id}</span>{' '}
                  {s.name}
                  {s.missing_evidence && (
                    <span
                      title="Missing assessment evidence (BR-08)"
                      className="ml-2 inline-flex items-center text-[#C2410C]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#5B6170]">{s.project_domain}</td>
                {faculty.map((f) => {
                  const cell = getCell(s.student_id, f.faculty_id);
                  if (!cell) return <td key={f.faculty_id} className="px-4 py-3 text-center">—</td>;
                  const val = cell[mode];
                  return (
                    <td key={f.faculty_id} className="px-2 py-2 text-center">
                      <button
                        onClick={() => setSelectedCell(cell)}
                        className={`w-full rounded-lg px-2 py-2 font-mono-num text-xs transition hover:ring-2 hover:ring-[#141824]/30 ${cellColor(
                          val,
                          cell.eligible
                        )}`}
                      >
                        {cell.eligible ? `${val.toFixed(1)}%` : 'Ineligible'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedCell && (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#141824]">
              Pairwise Breakdown: {selectedCell.student_name} × {selectedCell.faculty_name}
            </h3>
            <button
              onClick={() => setSelectedCell(null)}
              className="text-xs font-semibold text-[#5B6170] hover:text-[#141824]"
            >
              Close
            </button>
          </div>
          {!selectedCell.eligible && (
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#C2410C]/10 px-3 py-2 text-xs font-medium text-[#C2410C]">
              <XCircle className="h-4 w-4" />
              {selectedCell.ineligible_reason}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Hybrid Score', selectedCell.hybrid_score],
              ['Profile Score', selectedCell.profile_score],
              ['Evidence Score', selectedCell.evidence_score],
              ['Mentorship Response', selectedCell.mentorship_response],
              ['Knowledge Gap Fit', selectedCell.knowledge_gap_compatibility],
              ['Feedback Transfer', selectedCell.feedback_transfer],
              ['Decision Compat.', selectedCell.decision_compatibility],
              ['Faculty Expertise', selectedCell.faculty_expertise],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl bg-[#F7F5F0] p-3">
                <div className="text-xs text-[#5B6170]">{label}</div>
                <div className="mt-1 font-mono-num text-lg font-semibold text-[#141824]">
                  {Number(val).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
