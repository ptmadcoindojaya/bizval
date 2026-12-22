import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, X, FolderPlus, Upload } from 'lucide-react';
import {
  AgentChatMessage,
  AgentStageId,
  StageAgentReview,
} from './types/agent';
import { SessionMetadata } from './types/auth';
import { ValuationProject } from './types/valuation';
import {
  appendActivityLog,
  clearActiveSession,
  ensureDefaultAdminSeeded,
  logoutLocalUser,
} from './storage/localAuthStore';
import {
  createEmptyProject,
  deleteProject,
  getActiveProjectIdForUser,
  getProjectChatMessages,
  getProjectReviews,
  importProjectToWorkspace,
  listProjects,
  saveProject,
  setActiveProjectIdForUser,
} from './storage/localWorkspaceStore';
import {
  createProjectJsonBackup,
  downloadProjectJsonBackup,
  parseProjectJsonBackup,
} from './storage/projectJsonBackup';
import { computeFullDeterministicPipeline } from './agent/toolRegistry';
import { deriveAssumptionsFromHistory } from './tools/proFormaEngine';
import {
  buildInitialRevenueDriverConfig,
  calculateRevenueProjections,
} from './tools/revenueProjection';
import {
  calculateHistoricalCostBaselines,
  calculateProFormaIncomeStatement,
  getDefaultCostDriversConfig,
} from './tools/proformaIncomeCalculations';
import {
  calculateHistoricalWorkingCapitalBaselines,
  calculateProformaBalanceSheet,
  getDefaultBalanceSheetConfigs,
} from './tools/proformaBalanceSheetCalculations';
import { LoginView } from './components/LoginView';
import { Sidebar, WorkspaceSection } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { TaxpayerIdentityView } from './components/TaxpayerIdentityView';
import { Stage1Lampiran8A } from './components/stages/Stage1Lampiran8A';
import { Stage2MacroKlu } from './components/stages/Stage2MacroKlu';
import { Stage3ProForma } from './components/stages/Stage3ProForma';
import { Stage4Valuation } from './components/stages/Stage4Valuation';
import { Stage5TaxCapitalGain } from './components/stages/Stage5TaxCapitalGain';
import { Stage6ReportDraft } from './components/stages/Stage6ReportDraft';
import { UserManagementView } from './components/admin/UserManagementView';
import { ActivityLogView } from './components/admin/ActivityLogView';

const WORKSPACE_THEME_STORAGE_KEY = 'bizval_workspace_theme';
export type WorkspaceTheme = 'dark' | 'light';

function readSavedWorkspaceTheme(): WorkspaceTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(WORKSPACE_THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<SessionMetadata | null>(null);
  const [workspaceTheme, setWorkspaceTheme] = useState<WorkspaceTheme>(() =>
    readSavedWorkspaceTheme()
  );

  const [projects, setProjects] = useState<ValuationProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('identity');
  const [activeStage, setActiveStage] = useState<AgentStageId>(1);
  const [isSidebarVisible, setIsSidebarVisible] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  // Sync html background & color-scheme so login and dark workspace never flash white
  useEffect(() => {
    const isDarkSurface = !session || workspaceTheme === 'dark';
    document.documentElement.style.backgroundColor = isDarkSurface ? '#020617' : '#f8fafc';
    document.documentElement.style.colorScheme = isDarkSurface ? 'dark' : 'light';
  }, [session, workspaceTheme]);

  const handleToggleWorkspaceTheme = () => {
    setWorkspaceTheme((prev) => {
      const next: WorkspaceTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(WORKSPACE_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / privacy errors
      }
      return next;
    });
  };

  // Close mobile drawer on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSidebarVisible && window.innerWidth < 768) {
        setIsSidebarVisible(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarVisible]);

  const [stageReviews, setStageReviews] = useState<Partial<Record<AgentStageId, StageAgentReview>>>({});
  const [chatMessages, setChatMessages] = useState<AgentChatMessage[]>([]);

  const [savedJustNow, setSavedJustNow] = useState(false);
  const [logVersion, setLogVersion] = useState(0);
  const [importEpoch, setImportEpoch] = useState(0);
  const [emptyNewCaseName, setEmptyNewCaseName] = useState('');
  const emptyImportFileRef = useRef<HTMLInputElement | null>(null);
  const [jsonBanner, setJsonBanner] = useState<{
    type: 'success' | 'error';
    title: string;
    detail: string;
  } | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showJsonBanner = (
    type: 'success' | 'error',
    title: string,
    detail: string
  ) => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setJsonBanner({ type, title, detail });
    if (type === 'success') {
      bannerTimerRef.current = setTimeout(() => {
        setJsonBanner(null);
        bannerTimerRef.current = null;
      }, 6500);
    }
  };

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  // Initialize local admin seed & always require explicit login on initial load / refresh
  useEffect(() => {
    let mounted = true;
    (async () => {
      await ensureDefaultAdminSeeded();
      clearActiveSession();
      if (mounted) {
        setSession(null);
        setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load strictly user-isolated local workspace whenever session logs in or switches user
  useEffect(() => {
    // Always reset in-memory workspace state first so no prior user's data can linger
    setJsonBanner(null);
    setEmptyNewCaseName('');
    setActiveSection('identity');
    setActiveStage(1);
    setImportEpoch((v) => v + 1);

    if (!session) {
      setProjects([]);
      setActiveProjectId('');
      setStageReviews({});
      setChatMessages([]);
      return;
    }

    const stored = listProjects(session);
    setProjects(stored);

    if (stored.length === 0) {
      setActiveProjectId('');
      setStageReviews({});
      setChatMessages([]);
      return;
    }

    const preferredId = getActiveProjectIdForUser(session) ?? session.activeProjectId;
    const chosenId =
      preferredId && stored.some((p) => p.id === preferredId)
        ? preferredId
        : stored[0].id;
    setActiveProjectId(chosenId);
    setActiveProjectIdForUser(session, chosenId);
    setStageReviews(getProjectReviews(chosenId, session));
    setChatMessages(getProjectChatMessages(chosenId, session));
  }, [session?.sessionId, session?.userId]);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  }, [projects, activeProjectId]);

  const pipelineSnapshot = useMemo(() => {
    if (!activeProject) return null;
    return computeFullDeterministicPipeline(activeProject);
  }, [activeProject]);

  const bumpLogs = () => setLogVersion((v) => v + 1);

  const handleUpdateProject = (updater: (prev: ValuationProject) => ValuationProject) => {
    if (!session || !activeProject) return;
    const nextProject = updater(activeProject);
    const saved = saveProject(nextProject, session, false);
    setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
  };

  const handleSaveExplicit = () => {
    if (!session || !activeProject) return;
    const saved = saveProject(activeProject, session, true);
    setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    setSavedJustNow(true);
    bumpLogs();
    setTimeout(() => setSavedJustNow(false), 1800);
  };

  const handleExportProjectJson = () => {
    if (!session || !activeProject) return;
    try {
      const backup = createProjectJsonBackup({
        project: activeProject,
        session,
        stageReviews,
        chatMessages,
        activeSection: activeSection === 'stage' ? 'stage' : 'identity',
        activeStage,
      });
      const filename = downloadProjectJsonBackup(backup);
      appendActivityLog({
        category: 'project',
        action: 'Simpan Snapshot JSON',
        details: `Mengekspor seluruh state kasus "${activeProject.metadata.companyName}" (Tahun T = ${activeProject.metadata.valuationYear}) ke file "${filename}".`,
        sessionOverride: session,
      });
      bumpLogs();
      showJsonBanner(
        'success',
        'Snapshot JSON berhasil disimpan',
        `File "${filename}" telah diunduh (mencakup Identitas WP, Tahap 1–6, administrasi KKPn/LPn, dan seluruh parameter valuasi).`
      );
    } catch (err: unknown) {
      showJsonBanner(
        'error',
        'Gagal mengekspor file JSON',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyiapkan file JSON.'
      );
    }
  };

  const handleImportProjectJsonFile = (file: File) => {
    if (!session) return;
    if (!file.name.toLowerCase().endsWith('.json') && file.type && !file.type.includes('json')) {
      showJsonBanner(
        'error',
        'Format file tidak didukung',
        `File "${file.name}" bukan file .json. Pilih file cadangan hasil "Simpan JSON" yang valid.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rawText = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseProjectJsonBackup(rawText);
        const { project: restored, allProjects } = importProjectToWorkspace(
          parsed.project,
          session,
          {
            sourceFilename: file.name,
            stageReviews: parsed.stageReviews,
            chatMessages: parsed.chatMessages,
          }
        );

        setProjects(allProjects);
        setActiveProjectId(restored.id);
        setStageReviews(getProjectReviews(restored.id, session));
        setChatMessages(getProjectChatMessages(restored.id, session));
        if (activeSection !== 'identity' && activeSection !== 'stage') {
          setActiveSection('identity');
        }
        setImportEpoch((v) => v + 1);
        bumpLogs();

        const savedTimeNote = parsed.exportedAt
          ? ` · Disimpan pada ${new Date(parsed.exportedAt).toLocaleString('id-ID')}`
          : '';
        showJsonBanner(
          'success',
          'State kasus berhasil dimuat dari JSON',
          `Kasus "${restored.metadata.companyName}" (Tahun T = ${restored.metadata.valuationYear}, Basis T-1 = ${restored.metadata.lastSptYear}) dari "${file.name}" telah dipulihkan utuh ke workspace akun "${session.username}" dan disinkronkan ke penyimpanan lokal${savedTimeNote}.`
        );
      } catch (err: unknown) {
        showJsonBanner(
          'error',
          'Gagal memuat file JSON',
          err instanceof Error
            ? err.message
            : 'Struktur file JSON tidak valid atau rusak.'
        );
      }
    };
    reader.onerror = () => {
      showJsonBanner(
        'error',
        'Gagal membaca file lokal',
        `Browser tidak dapat membaca file "${file.name}". Coba pilih ulang file JSON Anda.`
      );
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleSelectProject = (projectId: string) => {
    if (!session) return;
    setActiveProjectId(projectId);
    setActiveProjectIdForUser(session, projectId);
    setStageReviews(getProjectReviews(projectId, session));
    setChatMessages(getProjectChatMessages(projectId, session));
  };

  const handleCreateProject = (companyName: string) => {
    if (!session) return;
    const created = saveProject(createEmptyProject(session, companyName), session, true);
    const nextList = [created, ...projects];
    setProjects(nextList);
    handleSelectProject(created.id);
    setActiveSection('identity');
    setActiveStage(1);
    bumpLogs();
  };

  const handleDeleteProject = (projectId: string) => {
    if (!session) return;
    const remaining = deleteProject(projectId, session);
    setProjects(remaining);
    if (remaining[0]) {
      handleSelectProject(remaining[0].id);
    } else {
      setActiveProjectId('');
      setStageReviews({});
      setChatMessages([]);
      setActiveSection('identity');
      setActiveStage(1);
    }
    bumpLogs();
  };

  const handleLogout = () => {
    logoutLocalUser();
    setProjects([]);
    setActiveProjectId('');
    setStageReviews({});
    setChatMessages([]);
    setJsonBanner(null);
    setEmptyNewCaseName('');
    setActiveSection('identity');
    setActiveStage(1);
    setImportEpoch((v) => v + 1);
    setSession(null);
  };

  const handleSyncMacroToValuation = () => {
    if (!pipelineSnapshot || !activeProject) return;
    const { klu, valuationYear, macroReferenceYear } = pipelineSnapshot.macroBenchmark;
    const coc = pipelineSnapshot.costOfCapital;

    handleUpdateProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        assumptions: {
          ...prev.stage3.assumptions,
          effectiveTaxRatePct: coc.corporateTaxRatePct,
          interestRateOnDebtPct: coc.costOfDebtPreTaxPct,
        },
      },
      stage4: {
        ...prev.stage4,
        inputs: {
          ...prev.stage4.inputs,
          riskFreeRatePct: coc.riskFreeRatePct,
          equityRiskPremiumPct: coc.equityRiskPremiumPct,
          countryRiskPremiumPct:
            coc.activeMethod === 'diskonto_michael' ? coc.countryRiskPremiumPct : 0,
          betaLevered: coc.appliedLeveredBeta,
          sizePremiumPct: coc.sizePremiumPct,
          specificCompanyRiskPct: coc.specificCompanyRiskPct,
          costOfDebtPreTaxPct: coc.costOfDebtPreTaxPct,
          targetDebtWeightPct: coc.appliedWdPct,
          peerPerMultiple: klu.typicalPerMedian,
          peerPbvMultiple: klu.typicalPbvMedian,
          peerEvEbitdaMultiple: klu.typicalEvEbitdaMedian,
        },
      },
    }));
    if (session) {
      appendActivityLog({
        category: 'stage_tool',
        stageId: 2,
        action: 'Simpan & Sinkronkan Parameter Biaya Modal & Multiples ke Tahap 3 & 4',
        details: `Basis T-1 (${macroReferenceYear}) untuk Tahun Penilaian T (${valuationYear}): βL ${coc.appliedLeveredBeta.toFixed(2)}, Ke ${coc.costOfEquityPct.toFixed(2)}%, Kd(at) ${coc.costOfDebtAfterTaxPct.toFixed(2)}%, WACC ${coc.waccPct.toFixed(2)}% (Wd ${coc.appliedWdPct.toFixed(1)}%) dan multiples KLU ${klu.code} disimpan ke Tahap 3 & 4.`,
        sessionOverride: session,
      });
      bumpLogs();
    }
  };

  const handleAutoCalibrateProForma = () => {
    if (!activeProject || !pipelineSnapshot) return;
    const calibrated = deriveAssumptionsFromHistory(
      activeProject.stage1.historicalYears,
      pipelineSnapshot.historicalMetrics,
      pipelineSnapshot.macroBenchmark.valuationMacro.sectorGrowthPct
    );
    const calibratedRevenueDrivers = buildInitialRevenueDriverConfig({
      historicalMetrics: pipelineSnapshot.revenueProjection.historicalMetrics,
      macroBenchmark: pipelineSnapshot.macroBenchmark,
    });
    const calibratedRevResult = calculateRevenueProjections(
      calibratedRevenueDrivers,
      pipelineSnapshot.revenueProjection.historicalMetrics,
      activeProject.metadata.companyName,
      activeProject.metadata.valuationYear
    );
    const coc = pipelineSnapshot.costOfCapital;
    const macroRefYear = pipelineSnapshot.macroBenchmark.macroReferenceYear;
    const histCostBase = calculateHistoricalCostBaselines(
      pipelineSnapshot.computedNeracaYears,
      activeProject.stage1.historicalYears,
      macroRefYear
    );
    const calibratedIncomeDrivers = getDefaultCostDriversConfig(histCostBase, {
      inflationPct: pipelineSnapshot.macroBenchmark.valuationMacro.inflationPct,
      loanInterestRatePct: coc.costOfDebtPreTaxPct,
      corporateTaxRatePct: coc.corporateTaxRatePct,
    });
    const calibratedIncomeResult = calculateProFormaIncomeStatement({
      projectionRows: calibratedRevResult.projectionRows,
      baseYear: calibratedRevResult.baseYear,
      baseRevenue: calibratedRevResult.baseRevenue,
      historicalYearsData: pipelineSnapshot.computedNeracaYears,
      fallbackHistoricalYears: activeProject.stage1.historicalYears,
      referenceYear: macroRefYear,
      stage2Reference: {
        inflationPct: pipelineSnapshot.macroBenchmark.valuationMacro.inflationPct,
        loanInterestRatePct: coc.costOfDebtPreTaxPct,
        corporateTaxRatePct: coc.corporateTaxRatePct,
      },
      customDrivers: calibratedIncomeDrivers,
      companyName: activeProject.metadata.companyName,
    });
    const histWcBaselines = calculateHistoricalWorkingCapitalBaselines(
      pipelineSnapshot.computedNeracaYears,
      activeProject.stage1.historicalYears,
      macroRefYear
    );
    const calibratedBsConfig = getDefaultBalanceSheetConfigs(
      histWcBaselines,
      calibratedIncomeResult
    );
    const calibratedBsResult = calculateProformaBalanceSheet({
      yearsData: pipelineSnapshot.computedNeracaYears,
      fallbackHistoricalYears: activeProject.stage1.historicalYears,
      referenceYear: macroRefYear,
      incomeResult: calibratedIncomeResult,
      savedConfig: calibratedBsConfig,
      companyName: activeProject.metadata.companyName,
    });

    handleUpdateProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        revenueDrivers: calibratedRevenueDrivers,
        proformaIncomeDrivers: calibratedIncomeDrivers,
        proformaIncomeResult: calibratedIncomeResult,
        proformaBalanceSheetConfig: calibratedBsConfig,
        proformaBalanceSheetResult: calibratedBsResult,
        assumptions: {
          ...calibrated,
          revenueGrowthRates: [...calibratedRevenueDrivers.growthRatesBase],
          cogsPctOfRevenue: calibratedIncomeDrivers.cogsPercentOfSales,
          capexPctOfRevenue: calibratedBsConfig.fixedAssetsConfig.capexPercentOfSales,
          effectiveTaxRatePct: calibratedIncomeDrivers.corporateTaxRate,
          interestRateOnDebtPct: coc.costOfDebtPreTaxPct,
          arDays: calibratedBsConfig.workingCapitalConfig.dsoDays,
          inventoryDays: calibratedBsConfig.workingCapitalConfig.dioDays,
          apDays: calibratedBsConfig.workingCapitalConfig.dpoDays,
          dividendPayoutRatioPct: calibratedBsConfig.financingConfig.dividendPayoutRatio,
        },
      },
    }));
    if (session) {
      appendActivityLog({
        category: 'stage_tool',
        stageId: 3,
        action: 'Kalibrasi Otomatis Proyeksi Pendapatan, Laba Rugi & Neraca Pro-Forma',
        details: `Tahap 3 (Basis T-1: ${activeProject.metadata.lastSptYear} → Tahun T: ${activeProject.metadata.valuationYear}) dikalibrasi dari Lampiran 8A & SEKI VII.1 #${calibratedRevenueDrivers.selectedSectorId}: GPM ${calibratedIncomeResult.baseCase.avgGrossMargin.toFixed(2)}%, EBIT ${calibratedIncomeResult.baseCase.avgEbitMargin.toFixed(2)}%, CCC ${calibratedBsResult.baseCase.avgCCC} hari, Maks. DER ${calibratedBsResult.baseCase.maxDER.toFixed(2)}x.`,
        sessionOverride: session,
      });
      bumpLogs();
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-sm text-slate-300">
        Memuat ruang kerja lokal Bizval...
      </div>
    );
  }

  if (!session) {
    return <LoginView onLoginSuccess={(newSession) => setSession(newSession)} />;
  }

  return (
    <div
      data-workspace-theme={workspaceTheme}
      className="min-h-screen flex bg-slate-50 text-slate-900 print-shell relative"
    >
      {/* Mobile drawer backdrop */}
      {isSidebarVisible && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          onClick={() => setIsSidebarVisible(false)}
          className="no-print fixed inset-0 z-30 bg-slate-900/40 md:hidden"
        />
      )}

      <div
        aria-hidden={!isSidebarVisible}
        className={`no-print flex shrink-0 overflow-hidden transition-[width,opacity,transform] duration-200 ease-in-out fixed inset-y-0 left-0 z-40 md:static md:z-auto ${
          isSidebarVisible
            ? 'w-64 opacity-100 translate-x-0'
            : 'w-0 opacity-0 -translate-x-full md:translate-x-0 pointer-events-none'
        }`}
      >
        <Sidebar
          session={session}
          projects={projects}
          activeProject={activeProject}
          activeSection={activeSection}
          activeStage={activeStage}
          workspaceTheme={workspaceTheme}
          onSelectStage={(stage) => {
            if (!activeProject) return;
            setActiveStage(stage);
            setActiveSection('stage');
            if (window.innerWidth < 768) setIsSidebarVisible(false);
          }}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            if (window.innerWidth < 768) setIsSidebarVisible(false);
          }}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
          onLogout={handleLogout}
          onCloseMobile={() => setIsSidebarVisible(false)}
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden print-reset-layout">
        <div className="no-print">
          <TopHeader
            companyName={activeProject?.metadata.companyName ?? ''}
            hasActiveProject={Boolean(activeProject)}
            activeSection={activeSection}
            activeStage={activeStage}
            savedJustNow={savedJustNow}
            isSidebarVisible={isSidebarVisible}
            workspaceTheme={workspaceTheme}
            onToggleSidebar={() => setIsSidebarVisible((prev) => !prev)}
            onToggleTheme={handleToggleWorkspaceTheme}
            onSaveNow={handleSaveExplicit}
            onExportJson={handleExportProjectJson}
            onImportJsonFile={handleImportProjectJsonFile}
          />
          {jsonBanner && (
            <div
              role={jsonBanner.type === 'error' ? 'alert' : 'status'}
              className={`px-6 py-2.5 border-b text-xs flex items-start justify-between gap-3 ${
                jsonBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                {jsonBanner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <span className="font-semibold">{jsonBanner.title}:</span>{' '}
                  <span className="opacity-90">{jsonBanner.detail}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setJsonBanner(null)}
                aria-label="Tutup notifikasi"
                className="p-0.5 rounded hover:bg-black/5 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden print-reset-layout">
          <main className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8 print-main">
            <div
              key={`${session.userId}-${activeProject?.id ?? 'empty'}-${importEpoch}`}
              className={`${
                isSidebarVisible ? 'max-w-5xl' : 'max-w-7xl'
              } mx-auto transition-[max-width] duration-200 ease-in-out print-container`}
            >
              {activeSection === 'users' && (
                <UserManagementView session={session} onUsersChanged={bumpLogs} />
              )}

              {activeSection === 'logs' && (
                <ActivityLogView
                  session={session}
                  logVersion={logVersion}
                  onLogsCleared={bumpLogs}
                />
              )}

              {(activeSection === 'identity' || activeSection === 'stage') &&
                (!activeProject || !pipelineSnapshot) && (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 max-w-2xl mx-auto mt-6 shadow-xs space-y-6">
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
                        <FolderPlus className="w-4 h-4" />
                        <span>Workspace Terisolasi · {session.fullName} ({session.username})</span>
                      </div>
                      <h1 className="text-lg font-semibold text-slate-900">
                        Belum Ada Kasus Penilaian di Workspace Anda
                      </h1>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Setiap akun memiliki ruang kerja lokal yang terpisah dan bersih. Mulai dengan
                        membuat kasus penilaian bisnis baru, atau muat file cadangan{' '}
                        <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded">.json</code>{' '}
                        dari perangkat Anda.
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = emptyNewCaseName.trim();
                        if (!name) return;
                        handleCreateProject(name);
                        setEmptyNewCaseName('');
                      }}
                      className="space-y-3 pt-2 border-t border-slate-100"
                    >
                      <label
                        htmlFor="empty-new-case-name"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Nama Perusahaan / Objek Penilaian Baru
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          id="empty-new-case-name"
                          type="text"
                          value={emptyNewCaseName}
                          onChange={(e) => setEmptyNewCaseName(e.target.value)}
                          placeholder="Contoh: PT Contoh Sejahtera Utama"
                          className="flex-1 h-9 px-3 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="submit"
                          disabled={!emptyNewCaseName.trim()}
                          className="h-9 px-4 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                          <span>Buat Kasus Baru</span>
                        </button>
                      </div>
                    </form>

                    <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        Sudah punya file cadangan dari akun lain atau perangkat lain?
                      </p>
                      <input
                        ref={emptyImportFileRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) handleImportProjectJsonFile(f);
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => emptyImportFileRef.current?.click()}
                        className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Muat File JSON</span>
                      </button>
                    </div>
                  </div>
                )}

              {activeProject && pipelineSnapshot && activeSection === 'identity' && (
                <TaxpayerIdentityView
                  project={activeProject}
                  benchmark={pipelineSnapshot.macroBenchmark}
                  historicalMetrics={pipelineSnapshot.historicalMetrics}
                  onChangeProject={handleUpdateProject}
                  onProceedToStage1={() => {
                    setActiveSection('stage');
                    setActiveStage(1);
                  }}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 1 && (
                <Stage1Lampiran8A
                  project={activeProject}
                  computedNeracaYears={pipelineSnapshot.computedNeracaYears}
                  metrics={pipelineSnapshot.historicalMetrics}
                  anomalies={pipelineSnapshot.stage1Anomalies}
                  onChangeProject={handleUpdateProject}
                  onEditIdentity={() => setActiveSection('identity')}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 2 && (
                <Stage2MacroKlu
                  project={activeProject}
                  benchmark={pipelineSnapshot.macroBenchmark}
                  costOfCapital={pipelineSnapshot.costOfCapital}
                  onChangeProject={handleUpdateProject}
                  onEditIdentity={() => setActiveSection('identity')}
                  onSyncMacroToValuation={handleSyncMacroToValuation}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 3 && (
                <Stage3ProForma
                  project={activeProject}
                  computedNeracaYears={pipelineSnapshot.computedNeracaYears}
                  macroBenchmark={pipelineSnapshot.macroBenchmark}
                  revenueProjection={pipelineSnapshot.revenueProjection}
                  proFormaIncome={pipelineSnapshot.proFormaIncome}
                  proFormaBalanceSheet={pipelineSnapshot.proFormaBalanceSheet}
                  proForma={pipelineSnapshot.proForma}
                  effectiveAssumptions={pipelineSnapshot.effectiveStage3Assumptions}
                  costOfCapital={pipelineSnapshot.costOfCapital}
                  onChangeProject={handleUpdateProject}
                  onAutoCalibrateAssumptions={handleAutoCalibrateProForma}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 4 && (
                <Stage4Valuation
                  project={activeProject}
                  macroBenchmark={pipelineSnapshot.macroBenchmark}
                  valuation={pipelineSnapshot.valuation}
                  effectiveInputs={pipelineSnapshot.effectiveStage4Inputs}
                  costOfCapital={pipelineSnapshot.costOfCapital}
                  stage4Bundle={pipelineSnapshot.stage4Bundle}
                  onChangeProject={handleUpdateProject}
                  onProceedToStage5={() => {
                    setActiveStage(5);
                  }}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 5 && (
                <Stage5TaxCapitalGain
                  project={activeProject}
                  valuation={pipelineSnapshot.valuation}
                  taxResult={pipelineSnapshot.taxResult}
                  onChangeProject={handleUpdateProject}
                  onProceedToStage6={() => {
                    setActiveStage(6);
                  }}
                />
              )}

              {activeProject && pipelineSnapshot && activeSection === 'stage' && activeStage === 6 && (
                <Stage6ReportDraft
                  project={activeProject}
                  snapshot={pipelineSnapshot}
                  session={session}
                  onChangeProject={handleUpdateProject}
                  onLogMutated={bumpLogs}
                />
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
