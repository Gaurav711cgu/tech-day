import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  FlaskConical,
  Grid3X3,
  Home,
  Layers,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { api } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AllocationResults } from './components/AllocationResults';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AssessmentScreen } from './components/AssessmentScreen';
import { CompatibilityMatrix } from './components/CompatibilityMatrix';
import { FacultyPortal } from './components/FacultyPortal';
import { HomeOverview } from './components/HomeOverview';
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

const TABS = [
  { id: 'home', label: 'Overview', icon: Home },
  { id: 'student', label: 'Student Portal', icon: BookOpen },
  { id: 'assessment', label: 'Dynamic Assessment', icon: Layers },
  { id: 'faculty', label: 'Faculty Portal', icon: Compass },
  { id: 'admin', label: 'Admin Control', icon: Sliders },
  { id: 'matrix', label: 'Compatibility Matrix', icon: Grid3X3 },
  { id: 'results', label: 'Allocation Dossier', icon: ShieldCheck },
  { id: 'analytics', label: 'Analytics & Fairness', icon: BarChart3 },
  { id: 'simulation', label: 'What-If Simulation', icon: FlaskConical },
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
  const [selectedStudentId, setSelectedStudentId] = useState<string>('ST101');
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
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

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

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#141824]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E0D8] bg-[#F7F5F0]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#141824] font-display text-lg font-bold text-white">
              G
            </div>
            <div>
              <div className="font-display text-lg font-semibold leading-none text-[#141824]">
                GuideWise AI
              </div>
              <div className="text-[11px] text-[#5B6170]">
                Evidence-Based Faculty Allocation · 30% Profile / 70% Evidence
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#5B6170]">Role:</span>
            {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`rounded-md px-2.5 py-1 font-semibold capitalize transition ${
                  role === r
                    ? 'bg-[#141824] text-white'
                    : 'border border-[#D4CEC3] bg-white text-[#5B6170] hover:text-[#141824]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* 9-Screen Navigation Strip */}
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#5B6170] hover:bg-white hover:text-[#141824]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-6 rounded-xl border border-[#C2410C]/30 bg-[#C2410C]/10 p-4 text-sm text-[#C2410C]">
            Backend connection error: {error}. Make sure FastAPI is running on port 8000.
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-12 text-center text-sm text-[#5B6170]">
            Loading GuideWise AI engines &amp; compatibility matrix...
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeOverview
                allocation={allocation}
                onSelectRole={(r, tab) => {
                  setRole(r);
                  setActiveTab(tab);
                }}
                onNavigate={setActiveTab}
              />
            )}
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
  );
}
