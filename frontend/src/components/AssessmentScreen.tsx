import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { AssessmentPackage, Faculty, FacultyAssessmentEvidence, Student } from '../types';

interface Props {
  students: Student[];
  faculty: Faculty[];
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  onAssessmentComplete: () => Promise<void>;
}

export const AssessmentScreen: React.FC<Props> = ({
  students,
  faculty,
  selectedStudentId,
  onSelectStudent,
  onAssessmentComplete,
}) => {
  const [facultyId, setFacultyId] = useState<string>(faculty[1]?.faculty_id || faculty[0]?.faculty_id || 'FAC-B');
  const [pkg, setPkg] = useState<AssessmentPackage | null>(null);
  const [stage, setStage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [baselineAns, setBaselineAns] = useState<number[]>([]);
  const [postAns, setPostAns] = useState<number[]>([]);
  const [transferAns, setTransferAns] = useState<number[]>([]);
  const [decisionAns, setDecisionAns] = useState<number>(1);
  const [result, setResult] = useState<FacultyAssessmentEvidence | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedStudentId || !facultyId) return;
    setResult(null);
    setStage(1);
    api.getAssessment(selectedStudentId, facultyId).then((data) => {
      setPkg(data);
      setBaselineAns(data.baseline_questions.map(() => 0));
      setPostAns(data.post_guidance_questions.map(() => 1));
      setTransferAns(data.transfer_questions.map(() => 0));
      setDecisionAns(1);
    });
  }, [selectedStudentId, facultyId]);

  const handleSubmit = async () => {
    if (!pkg) return;
    setSubmitting(true);
    try {
      const res = await api.submitAssessment({
        student_id: pkg.student_id,
        faculty_id: pkg.faculty_id,
        baseline_answers: baselineAns,
        post_guidance_answers: postAns,
        transfer_answers: transferAns,
        decision_answer: decisionAns,
      });
      setResult(res.evidence as FacultyAssessmentEvidence);
      setStage(5);
      await onAssessmentComplete();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0D8] bg-white p-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#141824]">
            Dynamic Mentorship Assessment Engine
          </h2>
          <p className="text-xs text-[#5B6170]">
            Test → Teach (Faculty Guidance) → Retest → Feedback Transfer → Decision Compatibility
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            value={selectedStudentId}
            onChange={(e) => onSelectStudent(e.target.value)}
            className="rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] px-3 py-2 text-sm font-medium"
          >
            {students.map((s) => (
              <option key={s.student_id} value={s.student_id}>
                {s.student_id} — {s.name} ({s.project_domain})
              </option>
            ))}
          </select>
          <select
            value={facultyId}
            onChange={(e) => setFacultyId(e.target.value)}
            className="rounded-lg border border-[#D4CEC3] bg-[#F7F5F0] px-3 py-2 text-sm font-medium"
          >
            {faculty.map((f) => (
              <option key={f.faculty_id} value={f.faculty_id}>
                {f.name} ({f.mentoring_style})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stage Stepper */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { num: 1, label: '1. Baseline Test' },
          { num: 2, label: '2. Faculty Guidance' },
          { num: 3, label: '3. Post-Guidance Retest' },
          { num: 4, label: '4. Transfer & Decision' },
        ].map((s) => (
          <button
            key={s.num}
            onClick={() => stage !== 5 && setStage(s.num as 1 | 2 | 3 | 4)}
            className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
              stage === s.num
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : stage > s.num
                ? 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E]'
                : 'border-[#E5E0D8] bg-white text-[#5B6170]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {pkg && (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
          {stage === 1 && (
            <div className="space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                Stage 1 — Baseline Diagnostic (Measure Existing Competency)
              </div>
              {pkg.baseline_questions.map((q, qi) => (
                <div key={q.question_id} className="space-y-2 rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-4">
                  <div className="flex items-center justify-between text-xs text-[#5B6170]">
                    <span className="font-mono-num">{q.question_id}</span>
                    <span className="rounded bg-white px-2 py-0.5 font-medium">{q.skill_tag}</span>
                  </div>
                  <p className="font-medium text-[#141824]">{q.prompt}</p>
                  <div className="grid gap-2 pt-1">
                    {q.options.map((opt, oi) => (
                      <label
                        key={oi}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                          baselineAns[qi] === oi
                            ? 'border-[#141824] bg-white font-medium'
                            : 'border-transparent bg-white/60 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`base-${qi}`}
                          checked={baselineAns[qi] === oi}
                          onChange={() => {
                            const next = [...baselineAns];
                            next[qi] = oi;
                            setBaselineAns(next);
                          }}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={() => setStage(2)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141824] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Continue to Faculty Guidance <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {stage === 2 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#1D4ED8]/10 px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <BookOpen className="h-3.5 w-3.5" />
                Stage 2 — {pkg.guidance_title}
              </div>
              <div className="rounded-xl border border-[#1D4ED8]/20 bg-[#F7F5F0] p-6">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                  Mentoring Style: {pkg.mentoring_style}
                </div>
                <p className="mt-3 text-base leading-relaxed text-[#141824]">{pkg.guidance_content}</p>
              </div>
              <button
                onClick={() => setStage(3)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Proceed to Post-Guidance Retest <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {stage === 3 && (
            <div className="space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                Stage 3 — Post-Guidance Retest (Measure Learning Improvement)
              </div>
              {pkg.post_guidance_questions.map((q, qi) => (
                <div key={q.question_id} className="space-y-2 rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-4">
                  <div className="flex items-center justify-between text-xs text-[#5B6170]">
                    <span className="font-mono-num">{q.question_id}</span>
                    <span className="rounded bg-white px-2 py-0.5 font-medium">{q.skill_tag}</span>
                  </div>
                  <p className="font-medium text-[#141824]">{q.prompt}</p>
                  <div className="grid gap-2 pt-1">
                    {q.options.map((opt, oi) => (
                      <label
                        key={oi}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                          postAns[qi] === oi
                            ? 'border-[#0F766E] bg-white font-medium'
                            : 'border-transparent bg-white/60 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`post-${qi}`}
                          checked={postAns[qi] === oi}
                          onChange={() => {
                            const next = [...postAns];
                            next[qi] = oi;
                            setPostAns(next);
                          }}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={() => setStage(4)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141824] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Continue to Transfer &amp; Decision <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {stage === 4 && (
            <div className="space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5B6170]">
                Stage 4 — Feedback Transfer &amp; Mentoring Decision Scenario
              </div>
              {pkg.transfer_questions.map((q, qi) => (
                <div key={q.question_id} className="space-y-2 rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-4">
                  <div className="text-xs font-semibold text-[#1D4ED8]">Modified Transfer Problem</div>
                  <p className="font-medium text-[#141824]">{q.prompt}</p>
                  <div className="grid gap-2 pt-1">
                    {q.options.map((opt, oi) => (
                      <label
                        key={oi}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg bg-white/80 px-3 py-2 text-sm"
                      >
                        <input
                          type="radio"
                          name={`trans-${qi}`}
                          checked={transferAns[qi] === oi}
                          onChange={() => {
                            const next = [...transferAns];
                            next[qi] = oi;
                            setTransferAns(next);
                          }}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <div className="space-y-2 rounded-xl border border-[#E5E0D8] bg-[#F7F5F0] p-4">
                <div className="text-xs font-semibold text-[#0F766E]">Mentoring Decision Scenario</div>
                <p className="font-medium text-[#141824]">{pkg.decision_question.prompt}</p>
                <div className="grid gap-2 pt-1">
                  {pkg.decision_question.options.map((opt, oi) => (
                    <label
                      key={oi}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg bg-white/80 px-3 py-2 text-sm"
                    >
                      <input
                        type="radio"
                        name="decision-q"
                        checked={decisionAns === oi}
                        onChange={() => setDecisionAns(oi)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D655E]"
              >
                <Sparkles className="h-4 w-4" />
                {submitting ? 'Evaluating & Updating Matrix...' : 'Submit Assessment & Recalculate Allocation'}
              </button>
            </div>
          )}

          {stage === 5 && result && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <CheckCircle2 className="h-6 w-6" />
                <h3 className="font-display text-xl font-semibold text-[#141824]">
                  Verified Evidence Recorded &amp; Allocation Updated
                </h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-[#F7F5F0] p-4">
                  <div className="text-xs text-[#5B6170]">Baseline Score</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold">{result.baseline_score}%</div>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] p-4">
                  <div className="text-xs text-[#5B6170]">Post-Guidance Score</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0F766E]">
                    {result.post_guidance_score}%
                  </div>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] p-4">
                  <div className="text-xs text-[#5B6170]">Learning Growth</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0F766E]">
                    {result.learning_improvement >= 0 ? `+${result.learning_improvement}` : result.learning_improvement} pts
                  </div>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] p-4">
                  <div className="text-xs text-[#5B6170]">Feedback Transfer</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold">
                    {result.feedback_transfer_score}%
                  </div>
                </div>
              </div>
              <button
                onClick={() => setStage(1)}
                className="rounded-lg border border-[#D4CEC3] px-4 py-2 text-xs font-semibold text-[#141824]"
              >
                Retake / Test Another Faculty Style
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
