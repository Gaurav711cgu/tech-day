import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AllocationResults } from './components/AllocationResults';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AssessmentScreen } from './components/AssessmentScreen';
import { CompatibilityMatrix } from './components/CompatibilityMatrix';
import { FacultyPortal } from './components/FacultyPortal';
import { HomeOverview } from './components/HomeOverview';
import { ScoringArchitecture } from './components/ScoringArchitecture';
import { SimulationScreen } from './components/SimulationScreen';
import { StudentPortal } from './components/StudentPortal';
import type {
  AllocationRunResult,
  AuditLogEntry,
  Faculty,
  PairwiseCompatibility,
  Student,
  UserRole,
  WeightConfig,
} from './types';

const PORTAL_NAV = [
  { id: 'home', label: 'Institutional Home', icon: 'home' },
  { id: 'student', label: 'Student Portal', icon: 'school' },
  { id: 'assessment', label: 'Dynamic Assessment', icon: 'assignment' },
  { id: 'faculty', label: 'Faculty Portal', icon: 'groups' },
];

const OPS_NAV = [
  { id: 'architecture', label: 'Scoring & Architecture', icon: 'account_tree' },
  { id: 'admin', label: 'Admin Operations', icon: 'tune' },
  { id: 'matrix', label: 'Compatibility Matrix', icon: 'grid_on' },
  { id: 'results', label: 'Allocation Dossier', icon: 'fact_check' },
  { id: 'analytics', label: 'Fairness & Analytics', icon: 'bar_chart' },
  { id: 'simulation', label: 'What-If Simulation', icon: 'science' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('home');
  const [role, setRole] = useState<UserRole>('admin');
  const [students, setStudents] = useState<Student[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [matrix, setMatrix] = useState<PairwiseCompatibility[]>([]);
  const [allocation, setAllocation] = useState<AllocationRunResult | null>(null);
  const [weights, setWeights] = useState<WeightConfig>({
    profile_weight: 0.3,
    evidence_weight: 0.7,
    mentorship_response_w: 0.25,
    knowledge_gap_w: 0.2,
    feedback_transfer_w: 0.15,
    faculty_expertise_w: 0.15,
    decision_compatibility_w: 0.1,
    student_interest_w: 0.05,
    project_domain_w: 0.05,
    student_preference_w: 0.05,
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('S001');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [s, f, m, a, w, logs] = await Promise.all([
        api.getStudents(),
        api.getFaculty(),
        api.getMatrix(),
        api.getAllocationResults(),
        api.getWeights(),
        api.getAuditLogs(),
      ]);
      setStudents(s);
      setFaculty(f);
      setMatrix(m);
      setAllocation(a);
      setWeights(w);
      setAuditLogs(logs);
      if (s.length > 0 && !s.some((st) => st.student_id === selectedStudentId)) {
        setSelectedStudentId(s[0].student_id);
      }
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRunAllocation = async (w: WeightConfig) => {
    const res = await api.runAllocation(w);
    setAllocation(res);
    await loadAll();
  };

  const handleApprove = async () => {
    const res = await api.approveAllocation();
    setAllocation(res);
    await loadAll();
  };

  const handleReset = async () => {
    await api.resetSystem();
    await loadAll();
  };

  const currentTabMeta =
    [...PORTAL_NAV, ...OPS_NAV].find((t) => t.id === activeTab) || PORTAL_NAV[0];

  // Institutional Homepage uses Stitch's top navigation bar
  if (activeTab === 'home') {
    return (
      <div className="min-h-screen flex flex-col bg-background text-text-primary font-body">
        <header className="bg-surface border-b border-border sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-8">
              <button
                onClick={() => setActiveTab('home')}
                className="flex items-center gap-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    account_tree
                  </span>
                </div>
                <span className="text-[16px] font-semibold tracking-tight text-text-primary">
                  GuideWise
                </span>
              </button>
              <nav className="hidden md:flex items-center gap-1 text-[13px] font-medium text-text-secondary">
                {[...PORTAL_NAV.slice(1), ...OPS_NAV.slice(0, 3)].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className="px-3 py-1.5 rounded-md hover:bg-surface-subtle hover:text-text-primary transition-colors"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setRole('student');
                  setActiveTab('student');
                }}
                className="px-3 py-1.5 rounded-md border border-border-strong bg-surface text-[13px] font-medium text-text-primary hover:bg-surface-subtle"
              >
                Student Portal
              </button>
              <button
                onClick={() => {
                  setRole('admin');
                  setActiveTab('admin');
                }}
                className="px-3.5 py-1.5 rounded-md bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
              >
                Admin Operations
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
          {error && (
            <div className="mb-6 rounded-md border border-error/30 bg-error-container px-4 py-3 text-[13px] text-error">
              Backend connection error: {error}
            </div>
          )}
          <HomeOverview
            allocation={allocation}
            onSelectRole={(r, tab) => {
              setRole(r);
              setActiveTab(tab);
            }}
            onNavigate={setActiveTab}
          />
        </main>
      </div>
    );
  }

  // All Portal & Operations views use Stitch's 240px Dark Forest Sidebar (#142722)
  return (
    <div className="min-h-screen flex bg-background text-text-primary font-body">
      <aside className="w-[240px] shrink-0 bg-sidebar text-on-sidebar border-r border-sidebar-border flex flex-col justify-between">
        <div>
          <div className="h-16 px-4 border-b border-sidebar-border flex items-center justify-between">
            <button
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 text-left"
            >
              <div className="w-7 h-7 rounded-md bg-accent text-on-accent flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  account_tree
                </span>
              </div>
              <span className="text-[15px] font-semibold tracking-tight text-on-sidebar">
                GuideWise
              </span>
            </button>
          </div>

          <div className="p-3 space-y-5">
            <div>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
                Portals
              </div>
              <nav className="space-y-0.5">
                {PORTAL_NAV.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-sidebar-active text-on-sidebar'
                          : 'text-sidebar-muted hover:bg-sidebar-active/50 hover:text-on-sidebar'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {item.icon}
                      </span>
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
                Matching &amp; Audit
              </div>
              <nav className="space-y-0.5">
                {OPS_NAV.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-sidebar-active text-on-sidebar'
                          : 'text-sidebar-muted hover:bg-sidebar-active/50 hover:text-on-sidebar'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {item.icon}
                      </span>
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>

        {/* Role Switcher Footer */}
        <div className="p-3 border-t border-sidebar-border space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-sidebar-muted px-1">
            Active Persona
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`py-1 rounded-sm text-[11px] font-medium capitalize transition-colors ${
                  role === r
                    ? 'bg-accent text-on-accent'
                    : 'bg-sidebar-active/40 text-sidebar-muted hover:text-on-sidebar'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface border-b border-border px-6 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[14px]">
            <span className="text-text-secondary">GuideWise</span>
            <span className="text-text-secondary">/</span>
            <span className="font-semibold text-text-primary">{currentTabMeta.label}</span>
          </div>
          <div className="flex items-center gap-3 text-[12px] text-text-secondary tabular-nums">
            <span>
              Cohort: <strong className="text-text-primary">{students.length}</strong> students
            </span>
            <span>·</span>
            <span>
              Faculty: <strong className="text-text-primary">{faculty.length}</strong>
            </span>
            {allocation && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 rounded-sm bg-primary-container px-2 py-0.5 text-[11px] font-medium text-primary">
                  Run {allocation.run_id} ({allocation.kpis.allocated_count}/{allocation.kpis.total_students})
                </span>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {error && (
            <div className="mb-6 rounded-md border border-error/30 bg-error-container px-4 py-3 text-[13px] text-error">
              Backend connection error: {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-md border border-border bg-surface p-12 text-center text-[13px] text-text-secondary">
              Loading GuideWise allocation engine...
            </div>
          ) : (
            <>
              {activeTab === 'student' && (
                <StudentPortal
                  students={students}
                  faculty={faculty}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={setSelectedStudentId}
                  onRefresh={loadAll}
                  onStartAssessment={(id) => {
                    setSelectedStudentId(id);
                    setActiveTab('assessment');
                  }}
                  assignments={allocation?.assignments || []}
                />
              )}
              {activeTab === 'assessment' && (
                <AssessmentScreen
                  students={students}
                  faculty={faculty}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={setSelectedStudentId}
                  onAssessmentComplete={async () => {
                    await api.runAllocation(weights);
                    await loadAll();
                  }}
                />
              )}
              {activeTab === 'faculty' && (
                <FacultyPortal
                  faculty={faculty}
                  assignments={allocation?.assignments || []}
                  onRefresh={loadAll}
                />
              )}
              {activeTab === 'architecture' && (
                <ScoringArchitecture
                  students={students}
                  faculty={faculty}
                  matrix={matrix}
                  allocation={allocation}
                />
              )}
              {activeTab === 'admin' && (
                <AdminDashboard
                  allocation={allocation}
                  weights={weights}
                  auditLogs={auditLogs}
                  onWeightsChange={setWeights}
                  onRunAllocation={handleRunAllocation}
                  onApprove={handleApprove}
                  onReset={handleReset}
                  onRefresh={loadAll}
                />
              )}
              {activeTab === 'matrix' && (
                <CompatibilityMatrix students={students} faculty={faculty} matrix={matrix} />
              )}
              {activeTab === 'results' && (
                <AllocationResults
                  allocation={allocation}
                  faculty={faculty}
                  onRefresh={loadAll}
                />
              )}
              {activeTab === 'analytics' && <AnalyticsDashboard allocation={allocation} />}
              {activeTab === 'simulation' && (
                <SimulationScreen
                  originalAllocation={allocation}
                  faculty={faculty}
                  weights={weights}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
