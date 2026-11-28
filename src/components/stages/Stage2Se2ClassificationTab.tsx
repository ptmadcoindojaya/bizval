import React, { useMemo } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Compass,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { ValuationProject } from '../../types/valuation';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import {
  SE2_BUSINESS_CATEGORIES,
  SE2_PJ_2026_META,
  Se2ApproachName,
  Se2BusinessCategoryId,
  Se2BusinessClassificationState,
  Se2DataGroup,
  Se2WorkspaceAvailabilityFlags,
  evaluateSe2ChecklistSummary,
  getAllDataItemsForCondition,
  getAutoDetectSourceLabel,
  getDefaultSe2Classification,
  getSe2Condition,
  getSe2ConditionsByCategory,
  isItemAutoAvailable,
} from '../../data/se2Pj2026BusinessMatrix';

interface Stage2Se2ClassificationTabProps {
  project: ValuationProject;
  benchmark: MacroBenchmarkComparison;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
}

const APPROACH_OPTIONS: Se2ApproachName[] = [
  'Pendekatan Pendapatan',
  'Pendekatan Pasar',
  'Pendekatan Aset',
];

const DATA_GROUPS: Array<{ id: Se2DataGroup; title: string; subtitle: string }> = [
  {
    id: 'macro',
    title: 'Data Makro Ekonomi',
    subtitle: 'Rujukan makroekonomi Indonesia pada basis T-1',
  },
  {
    id: 'industry',
    title: 'Data Sektor Industri',
    subtitle: 'Pertumbuhan sektor, beta, dan data pasar industri',
  },
  {
    id: 'object',
    title: 'Data Objek Penilaian',
    subtitle: 'Dokumen legal, transaksi, keuangan, aset & pembanding',
  },
];

function approachToneClasses(approach: Se2ApproachName): string {
  if (approach === 'Pendekatan Pendapatan') return 'text-blue-700';
  if (approach === 'Pendekatan Pasar') return 'text-emerald-700';
  return 'text-amber-700';
}

export const Stage2Se2ClassificationTab: React.FC<Stage2Se2ClassificationTabProps> = ({
  project,
  benchmark,
  onChangeProject,
}) => {
  const se2State: Se2BusinessClassificationState = useMemo(
    () => project.stage2.se2Classification ?? getDefaultSe2Classification(),
    [project.stage2.se2Classification]
  );

  const activeCategoryConditions = useMemo(
    () => getSe2ConditionsByCategory(se2State.categoryId),
    [se2State.categoryId]
  );

  const activeCondition = useMemo(
    () => getSe2Condition(se2State.categoryId, se2State.conditionNumber),
    [se2State.categoryId, se2State.conditionNumber]
  );

  const summary = useMemo(() => evaluateSe2ChecklistSummary(se2State), [se2State]);

  const workspaceFlags: Se2WorkspaceAvailabilityFlags = useMemo(
    () => ({
      hasSekiMacro: Boolean(benchmark.valuationMacro && benchmark.macroReferenceYear > 0),
      hasDamodaranErpCrp: benchmark.damodaranErpRatingPct > 0,
      hasSekiIndustry: Boolean(benchmark.sekiSectorId && benchmark.sekiSectorName),
      hasDamodaranBeta: Boolean(benchmark.damodaranBeta || benchmark.klu.unleveredBeta > 0),
      hasIdentityShareTx:
        (project.metadata.totalSharesOutstanding ?? 0) > 0 &&
        (project.metadata.sharesOwnedOrTransferred ?? 0) > 0,
      hasStage1Historical:
        project.stage1.historicalYears.length > 0 || (project.stage1.neracaYears?.length ?? 0) > 0,
      hasStage3Proforma: Boolean(
        project.stage3.proformaIncomeResult ||
          project.stage3.proformaBalanceSheetResult ||
          project.stage3.revenueDrivers
      ),
    }),
    [benchmark, project.metadata, project.stage1, project.stage3]
  );

  const commitSe2State = (next: Se2BusinessClassificationState) => {
    onChangeProject((prev) => ({
      ...prev,
      stage2: {
        ...prev.stage2,
        se2Classification: {
          ...next,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const buildAutoSyncedChecklistForCondition = (
    cond: ReturnType<typeof getSe2Condition>,
    existingChecklist: Record<string, boolean>
  ): Record<string, boolean> => {
    const nextMap = { ...existingChecklist };
    for (const item of getAllDataItemsForCondition(cond)) {
      if (nextMap[item.id] === undefined && isItemAutoAvailable(item, workspaceFlags)) {
        nextMap[item.id] = true;
      }
    }
    return nextMap;
  };

  const handleSelectCategory = (categoryId: Se2BusinessCategoryId) => {
    const defaultCondNum = categoryId === 'kategori_1' ? 3 : 1;
    const nextCond = getSe2Condition(categoryId, defaultCondNum);
    commitSe2State({
      ...se2State,
      categoryId,
      conditionNumber: nextCond.conditionNumber,
      recommendedApproach: nextCond.recommendedApproach,
      selectedApproach: nextCond.recommendedApproach,
      checklist: buildAutoSyncedChecklistForCondition(nextCond, se2State.checklist),
    });
  };

  const handleSelectCondition = (conditionNumber: number) => {
    const nextCond = getSe2Condition(se2State.categoryId, conditionNumber);
    commitSe2State({
      ...se2State,
      conditionNumber: nextCond.conditionNumber,
      recommendedApproach: nextCond.recommendedApproach,
      selectedApproach: nextCond.recommendedApproach,
      checklist: buildAutoSyncedChecklistForCondition(nextCond, se2State.checklist),
    });
  };

  const handleToggleItem = (itemId: string) => {
    commitSe2State({
      ...se2State,
      checklist: {
        ...se2State.checklist,
        [itemId]: !se2State.checklist[itemId],
      },
    });
  };

  const handleAutoSyncFromAppData = () => {
    const nextChecklist = { ...se2State.checklist };
    for (const item of getAllDataItemsForCondition(activeCondition)) {
      if (isItemAutoAvailable(item, workspaceFlags)) {
        nextChecklist[item.id] = true;
      }
    }
    commitSe2State({
      ...se2State,
      checklist: nextChecklist,
    });
  };

  const handleMarkAllConditionItems = (checked: boolean) => {
    const nextChecklist = { ...se2State.checklist };
    for (const item of getAllDataItemsForCondition(activeCondition)) {
      nextChecklist[item.id] = checked;
    }
    commitSe2State({
      ...se2State,
      checklist: nextChecklist,
    });
  };

  const handleSelectApproach = (nextApproach: Se2ApproachName) => {
    commitSe2State({
      ...se2State,
      selectedApproach: nextApproach,
    });
  };

  const handleNotesChange = (notes: string) => {
    commitSe2State({
      ...se2State,
      notes,
    });
  };

  return (
    <div className="space-y-6">
      {/* Bagian 1: Pemilihan Kategori & Kondisi Bisnis (SE-2/PJ/2026 Kriteria II) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Pemetaan Kategori &amp; Kondisi Penilaian Bisnis &mdash; Lampiran{' '}
                {SE2_PJ_2026_META.regulationNumber}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {SE2_PJ_2026_META.scopeLabel} ({SE2_PJ_2026_META.regulationDate}). Pemetaan ini
              bersifat administratif &amp; dokumentasi KKPn dan tidak mengubah rumus perhitungan
              WACC, Pro-Forma, Valuasi, maupun PPh.
            </p>
          </div>

          <div className="text-xs text-slate-500 whitespace-nowrap">
            Status Ceklis:{' '}
            <span className="num font-semibold text-slate-900">
              {summary.checkedCount}/{summary.totalItems} ({summary.completionPct}%)
            </span>
          </div>
        </div>

        {/* Step 1: Pilih Kategori Objek Bisnis */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-800">
            1. Pilih Kategori Objek Penilaian Bisnis
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SE2_BUSINESS_CATEGORIES.map((cat) => {
              const isActive = se2State.categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`text-left p-3.5 rounded-md border transition-colors ${
                    isActive
                      ? 'bg-blue-50/70 border-blue-600'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        isActive ? 'text-blue-900' : 'text-slate-900'
                      }`}
                    >
                      {cat.code}
                    </span>
                    <span className="text-[11px] text-slate-500 num">
                      Kondisi 1&ndash;{cat.conditionCount}
                    </span>
                  </div>
                  <div
                    className={`text-xs font-medium mt-1 ${
                      isActive ? 'text-blue-800' : 'text-slate-700'
                    }`}
                  >
                    {cat.title}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    {cat.scopeDescription}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Pilih Kondisi Terkait Objek + Hasil Pendekatan Otomatis */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-100">
          <div className="lg:col-span-6 space-y-2">
            <label
              htmlFor="se2-condition-select"
              className="block text-xs font-semibold text-slate-800"
            >
              2. Pilih Kondisi Terkait Objek ({summary.category.code})
            </label>
            <select
              id="se2-condition-select"
              value={activeCondition.conditionNumber}
              onChange={(e) => handleSelectCondition(Number(e.target.value))}
              className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {activeCategoryConditions.map((cond) => (
                <option key={cond.id} value={cond.conditionNumber}>
                  Kondisi {cond.conditionNumber} &rarr; {cond.recommendedApproach} —{' '}
                  {cond.shortDescription}
                </option>
              ))}
            </select>

            {/* Compact Condition List for Quick One-Click Switching */}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
              {activeCategoryConditions.map((cond) => {
                const selected = cond.conditionNumber === activeCondition.conditionNumber;
                return (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() => handleSelectCondition(cond.conditionNumber)}
                    className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-blue-50/70 text-slate-900'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">
                        Kondisi {cond.conditionNumber}
                      </span>
                      <span className="text-slate-400 mx-1.5">&middot;</span>
                      <span className="text-slate-600">{cond.shortDescription}</span>
                    </div>
                    <span
                      className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${approachToneClasses(
                        cond.recommendedApproach
                      )}`}
                    >
                      {cond.recommendedApproach.replace('Pendekatan ', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Automatic Approach & Verbatim Conditions Summary */}
          <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-md p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Pendekatan Penilaian Menurut Matriks SE-2/PJ/2026
                </div>
                <div
                  className={`text-base font-bold mt-0.5 ${approachToneClasses(
                    activeCondition.recommendedApproach
                  )}`}
                >
                  {activeCondition.recommendedApproach}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {activeCondition.title} &middot; {summary.category.title}
                </div>
              </div>

              <div className="min-w-[190px]">
                <label
                  htmlFor="se2-selected-approach"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Pendekatan Terpilih di KKPn
                </label>
                <select
                  id="se2-selected-approach"
                  value={se2State.selectedApproach}
                  onChange={(e) => handleSelectApproach(e.target.value as Se2ApproachName)}
                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {APPROACH_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!summary.approachAlignedWithMatrix && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Pendekatan terpilih di KKPn (<strong>{se2State.selectedApproach}</strong>) berbeda
                  dari rekomendasi matriks SE-2/PJ/2026 (
                  <strong>{activeCondition.recommendedApproach}</strong>). Dokumentasikan alasannya
                  pada kolom Catatan Administrasi di bawah.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-800">
                Syarat / Kondisi Terkait Objek (Lampiran SE-2/PJ/2026)
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {activeCondition.objectConditions.map((condText, idx) => (
                  <li key={idx}>{condText}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Bagian 2: Rincian Data yang Harus Dikumpulkan & Checklist Kelengkapan */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Rincian Data Wajib Dikumpulkan &amp; Checklist Kelengkapan ({activeCondition.title})
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Centang data yang telah tersedia untuk mendukung{' '}
              <span className="font-medium text-slate-700">{se2State.selectedApproach}</span>.
              Status kelengkapan tersimpan lokal dan diteruskan ke KKPn serta Draf Laporan Tahap 6.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
            <button
              type="button"
              onClick={handleAutoSyncFromAppData}
              className="px-2.5 py-1.5 font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Deteksi dari Data Aplikasi
            </button>
            <button
              type="button"
              onClick={() => handleMarkAllConditionItems(true)}
              className="px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
            >
              Centang Semua
            </button>
            <button
              type="button"
              onClick={() => handleMarkAllConditionItems(false)}
              className="px-2.5 py-1.5 font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        {/* 3 Grouped Data Columns: Makro, Sektor Industri, Objek Penilaian */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {DATA_GROUPS.map((grp) => {
            const items = activeCondition.dataRequirements[grp.id];
            const checkedInGroup = items.filter((it) => Boolean(se2State.checklist[it.id])).length;
            return (
              <div
                key={grp.id}
                className="border border-slate-200 rounded-md p-4 bg-slate-50/40 flex flex-col space-y-3"
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">{grp.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{grp.subtitle}</p>
                  </div>
                  <span className="text-[11px] num font-semibold text-slate-700 whitespace-nowrap">
                    {checkedInGroup}/{items.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {items.map((item) => {
                    const isChecked = Boolean(se2State.checklist[item.id]);
                    const autoAvailable = isItemAutoAvailable(item, workspaceFlags);
                    const autoSource = getAutoDetectSourceLabel(item);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-2.5 text-xs cursor-pointer select-none group"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleItem(item.id)}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
                        />
                        <div className="min-w-0 leading-snug">
                          <span
                            className={
                              isChecked
                                ? 'text-slate-900 font-medium'
                                : 'text-slate-700 group-hover:text-slate-900'
                            }
                          >
                            {item.label}
                          </span>
                          {autoSource && (
                            <div
                              className={`text-[10px] mt-0.5 ${
                                autoAvailable ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {autoAvailable
                                ? `Terdeteksi tersedia di ${autoSource}`
                                : `Menunggu data di ${autoSource}`}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bagian 3: Ringkasan Administrasi & Catatan Penilai */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-600 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">
              Ringkasan Kelengkapan Administrasi &amp; Catatan Penentuan Pendekatan (KKPn)
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Missing / Readiness Summary */}
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Ringkasan Kesiapan Data</span>
                <span
                  className={`num font-semibold ${
                    summary.completionPct === 100 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {summary.completionPct}% Lengkap
                </span>
              </div>

              {summary.completionPct === 100 ? (
                <div className="flex items-start gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    Seluruh rincian data yang dipersyaratkan pada{' '}
                    <strong>{activeCondition.title}</strong> telah dicentang tersedia dan siap
                    didokumentasikan pada KKPn / Tahap 6.
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5 text-slate-700">
                  <div className="text-[11px] font-medium text-amber-800">
                    Data yang belum dicentang tersedia ({summary.totalItems - summary.checkedCount}{' '}
                    item):
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-600">
                    {[
                      ...summary.missingByGroup.macro.map((x) => `[Makro] ${x}`),
                      ...summary.missingByGroup.industry.map((x) => `[Industri] ${x}`),
                      ...summary.missingByGroup.object.map((x) => `[Objek] ${x}`),
                    ].map((txt, idx) => (
                      <li key={idx}>{txt}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Penilai Administrative Notes */}
          <div className="lg:col-span-7 space-y-1.5">
            <label htmlFor="se2-admin-notes" className="block text-xs font-semibold text-slate-800">
              Catatan Penilai atas Pemilihan Kategori/Kondisi &amp; Ketersediaan Data
            </label>
            <p className="text-[11px] text-slate-500">
              Catat sumber akta pendirian, status ketersediaan proyeksi/pembanding/rincian aset,
              atau pertimbangan khusus lainnya. Catatan ini otomatis terbawa ke dokumentasi KKPn
              Tahap 2 dan Bab V Draf Laporan Tahap 6.
            </p>
            <textarea
              id="se2-admin-notes"
              rows={4}
              value={se2State.notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Contoh: Objek adalah PT tertutup aktif sedang tumbuh; SPT Lampiran 8A historis 5 tahun tersedia, proyeksi pro-forma disusun di Tahap 3, dan akta perubahan terakhir telah dilampirkan..."
              className="w-full p-3 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
