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
    if (score >= 85) return 'bg-[#183D36]/15 text-[#183D36] font-semibold';
    if (score >= 70) return 'bg-[#183D36]/10 text-[#183D36] font-medium';
    return 'bg-[#B42318]/10 text-[#B42318]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E1E5E0] bg-white p-5">
        <div>
          <h2 className="font-semibold text-xl font-semibold text-[#183D36]">
            Student × Faculty Compatibility Matrix
          </h2>
          <p className="text-xs text-[#68736D]">
            Click any cell to inspect the 8-metric breakdown. Ineligible domain/schedule pairs are blocked (BR-04/BR-05).
          </p>
        </div>
        <div className="flex rounded-lg border border-[#C3C8C3] bg-[#F7F8F5] p-1 text-xs font-semibold">
          {[
            { id: 'hybrid_score', label: 'Hybrid (30/70)' },
            { id: 'evidence_score', label: 'Evidence Only' },
            { id: 'profile_score', label: 'Profile Only' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id as typeof mode)}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === m.id ? 'bg-[#183D36] text-white' : 'text-[#68736D]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#E1E5E0] bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E1E5E0] bg-[#F7F8F5] text-xs uppercase tracking-wider text-[#68736D]">
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Domain</th>
              {faculty.map((f) => (
                <th key={f.faculty_id} className="px-4 py-3 text-center">
                  <div>{f.faculty_id}</div>
                  <div className="text-[11px] font-normal normal-case text-[#68736D]">{f.name}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E5E0]">
            {students.map((s) => (
              <tr key={s.student_id} className="hover:bg-[#F7F8F5]/60">
                <td className="px-4 py-3 font-medium">
                  <span className="tabular-nums text-xs text-[#68736D]">{s.student_id}</span>{' '}
                  {s.name}
                  {s.missing_evidence && (
                    <span
                      title="Missing assessment evidence (BR-08)"
                      className="ml-2 inline-flex items-center text-[#B42318]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#68736D]">{s.project_domain}</td>
                {faculty.map((f) => {
                  const cell = getCell(s.student_id, f.faculty_id);
                  if (!cell) return <td key={f.faculty_id} className="px-4 py-3 text-center">—</td>;
                  const val = cell[mode];
                  return (
                    <td key={f.faculty_id} className="px-2 py-2 text-center">
                      <button
                        onClick={() => setSelectedCell(cell)}
                        className={`w-full rounded-lg px-2 py-2 tabular-nums text-xs transition hover:ring-2 hover:ring-[#183D36]/30 ${cellColor(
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
        <div className="rounded-lg border border-[#E1E5E0] bg-white p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-lg font-semibold text-[#183D36]">
              Pairwise Breakdown: {selectedCell.student_name} × {selectedCell.faculty_name}
            </h3>
            <button
              onClick={() => setSelectedCell(null)}
              className="text-xs font-semibold text-[#68736D] hover:text-[#183D36]"
            >
              Close
            </button>
          </div>
          {!selectedCell.eligible && (
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#B42318]/10 px-3 py-2 text-xs font-medium text-[#B42318]">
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
              <div key={String(label)} className="rounded-md bg-[#F7F8F5] p-3">
                <div className="text-xs text-[#68736D]">{label}</div>
                <div className="mt-1 tabular-nums text-lg font-semibold text-[#183D36]">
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
