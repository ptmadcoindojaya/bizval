import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Info,
  RotateCcw,
  Download,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import { ComputedNeracaYear, NeracaYearData } from '../../types/financial';
import { FormattedNumberInput } from '../common/FormattedNumberInput';
import {
  AnomalyCheckItem,
  ComputedYearMetrics,
  ValuationProject,
} from '../../types/valuation';
import {
  EXACT_USER_IMAGE_DATA,
  LABA_RUGI_MAPPING,
  STANDARD_8A6_ACCOUNTS,
  convertNeracaYearsToHistoricalRecords,
  generateCSVContent,
  generateTranscriptTemplateText,
  parseSingleYearTranscript,
} from '../../tools/excelParser';
import { getScaleMultiplier } from '../../tools/lampiran8aParser';
import { formatIdr, formatPct, formatRatio } from '../../utils/formatters';

interface Stage1Lampiran8AProps {
  project: ValuationProject;
  computedNeracaYears: ComputedNeracaYear[];
  metrics: ComputedYearMetrics[];
  anomalies: AnomalyCheckItem[];
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onEditIdentity: () => void;
}

const NERACA_CATEGORY_META: Array<{
  id: 'aktiva_lancar' | 'aktiva_tidak_lancar' | 'hutang_lancar' | 'kewajiban_tidak_lancar' | 'ekuitas';
  label: string;
  subtotalLabel: string;
  subtotalKey: keyof ComputedNeracaYear;
}> = [
  {
    id: 'aktiva_lancar',
    label: 'A. AKTIVA LANCAR (8A-6 No. 1–11)',
    subtotalLabel: 'Jumlah Aktiva Lancar',
    subtotalKey: 'totalAktivaLancar',
  },
  {
    id: 'aktiva_tidak_lancar',
    label: 'B. AKTIVA TIDAK LANCAR (8A-6 No. 12–20)',
    subtotalLabel: 'Jumlah Aktiva Tidak Lancar',
    subtotalKey: 'totalAktivaTidakLancar',
  },
  {
    id: 'hutang_lancar',
    label: 'C. KEWAJIBAN / HUTANG LANCAR (8A-6 No. 1–10)',
    subtotalLabel: 'Jumlah Hutang Lancar',
    subtotalKey: 'totalHutangLancar',
  },
  {
    id: 'kewajiban_tidak_lancar',
    label: 'D. KEWAJIBAN TIDAK LANCAR (8A-6 No. 11–15)',
    subtotalLabel: 'Jumlah Kewajiban Tidak Lancar',
    subtotalKey: 'totalKewajibanTidakLancar',
  },
  {
    id: 'ekuitas',
    label: 'E. EKUITAS (8A-6 No. 16–20)',
    subtotalLabel: 'Jumlah Ekuitas',
    subtotalKey: 'totalEkuitas',
  },
];

function isYearPopulated(row?: ComputedNeracaYear): boolean {
  if (!row) return false;
  return (
    Math.abs(row.totalAktiva) > 0 ||
    Math.abs(row.totalKewajibanDanEkuitas) > 0 ||
    Math.abs(row.penjualanBersih ?? 0) > 0
  );
}

export const Stage1Lampiran8A: React.FC<Stage1Lampiran8AProps> = ({
  project,
  computedNeracaYears,
  metrics,
  anomalies,
  onChangeProject,
  onEditIdentity,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'neraca' | 'labarugi' | 'ratios'>('neraca');
  const [chartTab, setChartTab] = useState<'labarugi' | 'neraca'>('labarugi');
  const [editingCell, setEditingCell] = useState(false);
  const [pendingOverwrite, setPendingOverwrite] = useState<{
    year: number;
    data: NeracaYearData;
    message: string;
  } | null>(null);

  const valuationYear = project.metadata.valuationYear;
  const lastSptYear = project.metadata.lastSptYear;
  const scaleMultiplier = getScaleMultiplier(project.stage1.unitScale);

  // Direct clickable year buttons: 5-year historical window ending strictly at T-1 (lastSptYear) — NEVER T or T+1
  const selectableYears = useMemo(
    () => [
      lastSptYear - 4,
      lastSptYear - 3,
      lastSptYear - 2,
      lastSptYear - 1,
      lastSptYear,
    ],
    [lastSptYear]
  );

  // Clamp selected year strictly within selectableYears (<= T-1)
  const rawTargetYear = project.stage1.targetTranscriptYear ?? lastSptYear;
  const selectedYear = selectableYears.includes(rawTargetYear)
    ? rawTargetYear
    : Math.min(lastSptYear, Math.max(selectableYears[0], rawTargetYear));

  // Clear pending overwrite confirmation if selectedYear changes
  useEffect(() => {
    setPendingOverwrite(null);
  }, [selectedYear, project.id]);

  const populatedYearSet = useMemo(() => {
    const set = new Set<number>();
    for (const row of computedNeracaYears) {
      if (isYearPopulated(row)) {
        set.add(row.year);
      }
    }
    return set;
  }, [computedNeracaYears]);

  const isSelectedYearAlreadyInputted = populatedYearSet.has(selectedYear);

  const applyNeracaYears = (
    nextNeracaYears: NeracaYearData[],
    extraPatch?: Partial<ValuationProject['stage1']>
  ) => {
    const sorted = [...nextNeracaYears].sort((a, b) => a.year - b.year);
    const nextScale = extraPatch?.unitScale ?? project.stage1.unitScale;
    const nextHistorical = convertNeracaYearsToHistoricalRecords(
      sorted,
      getScaleMultiplier(nextScale)
    );

    onChangeProject((prev) => ({
      ...prev,
      stage1: {
        ...prev.stage1,
        ...extraPatch,
        neracaYears: sorted,
        historicalYears: nextHistorical,
        lastParsedAt: new Date().toISOString(),
      },
    }));
  };

  const commitParsedTranscript = (parsedData: NeracaYearData, message: string, overwritten: boolean) => {
    const existing = project.stage1.neracaYears ?? [];
    const merged = [...existing.filter((y) => y.year !== parsedData.year), parsedData].sort(
      (a, b) => a.year - b.year
    );

    // Find next unpopulated year <= T-1 for smooth sequential entry
    const nextPopulated = new Set(populatedYearSet);
    nextPopulated.add(parsedData.year);
    const nextUnfilledYear =
      selectableYears.find((yr) => !nextPopulated.has(yr)) ?? parsedData.year;

    setPendingOverwrite(null);
    applyNeracaYears(merged, {
      rawPasteText: '', // Automatically clear copy-paste textarea after successful parse
      targetTranscriptYear: nextUnfilledYear,
      parserWarnings: [],
      lastParseMessage: overwritten
        ? `${message} (Data tahun buku ${parsedData.year} berhasil ditimpa atas konfirmasi pengguna; kolom input telah dibersihkan.)`
        : `${message} (Kolom input otomatis dikosongkan dan siap untuk tahun berikutnya.)`,
    });
  };

  const handleParseTranscript = () => {
    const raw = project.stage1.rawPasteText;
    if (!raw.trim()) return;

    if (selectedYear > lastSptYear) {
      onChangeProject((prev) => ({
        ...prev,
        stage1: {
          ...prev.stage1,
          parserWarnings: [
            `Tahun buku ${selectedYear} melebihi Tahun SPT Terakhir (T-1 = ${lastSptYear}) untuk Tahun Penilaian T = ${valuationYear}. Input dibatasi maksimal sampai T-1 (${lastSptYear}).`,
          ],
        },
      }));
      return;
    }

    const parsed = parseSingleYearTranscript(raw, selectedYear);
    if (!parsed.success) {
      setPendingOverwrite(null);
      onChangeProject((prev) => ({
        ...prev,
        stage1: {
          ...prev.stage1,
          parserWarnings: [parsed.message],
          lastParseMessage: parsed.message,
        },
      }));
      return;
    }

    // Double-input guard: block silent overwrite if selectedYear is already populated
    if (isSelectedYearAlreadyInputted) {
      setPendingOverwrite({
        year: selectedYear,
        data: parsed.data,
        message: parsed.message,
      });
      return;
    }

    commitParsedTranscript(parsed.data, parsed.message, false);
  };

  const handleConfirmOverwrite = () => {
    if (!pendingOverwrite) return;
    commitParsedTranscript(pendingOverwrite.data, pendingOverwrite.message, true);
  };

  const handleSelectYearButton = (year: number) => {
    setPendingOverwrite(null);
    onChangeProject((prev) => ({
      ...prev,
      stage1: {
        ...prev.stage1,
        targetTranscriptYear: year,
        parserWarnings: [],
      },
    }));
  };

  const handleFillTranscriptTemplate = () => {
    // Pick representative sample year (2019, 2020, or 2021) for the selected year button
    const offset = lastSptYear - selectedYear;
    const sampleIdx = offset >= 2 ? 2 : offset === 1 ? 3 : 4;
    const sampleRow = EXACT_USER_IMAGE_DATA[sampleIdx] ?? EXACT_USER_IMAGE_DATA[4];
    const text = generateTranscriptTemplateText({ ...sampleRow, year: selectedYear });

    setPendingOverwrite(null);
    onChangeProject((prev) => ({
      ...prev,
      stage1: {
        ...prev.stage1,
        unitScale: 'satuan',
        rawPasteText: text,
        parserWarnings: [],
      },
    }));
  };

  const handleLoadExactSample = () => {
    // Map the 3 active sample years (2019-2021) to [lastSptYear - 2, lastSptYear - 1, lastSptYear] so all years are strictly <= T
    const activeSamples = EXACT_USER_IMAGE_DATA.slice(2, 5);
    const mappedSamples: NeracaYearData[] = activeSamples.map((row, idx) => ({
      ...row,
      year: lastSptYear - 2 + idx,
    }));

    setPendingOverwrite(null);
    applyNeracaYears(mappedSamples, {
      rawPasteText: '',
      targetTranscriptYear: lastSptYear,
      unitScale: 'satuan',
      parserWarnings: [],
      lastParseMessage: `Memuat 3 tahun contoh standar Lampiran 8A-6 (${mappedSamples[0].year}–${mappedSamples[2].year}, terverifikasi seimbang).`,
    });
  };

  const handleChangeScale = (nextScale: 'satuan' | 'ribuan' | 'jutaan') => {
    const currentNeraca = project.stage1.neracaYears ?? [];
    applyNeracaYears(currentNeraca, { unitScale: nextScale });
  };

  const handleUpdateAccountCell = (year: number, key: keyof NeracaYearData, value: number) => {
    const current = project.stage1.neracaYears ?? [];
    const updated = current.map((row) =>
      row.year === year ? { ...row, [key]: value } : row
    );
    applyNeracaYears(updated);
  };

  const handleRemoveYear = (year: number) => {
    const remaining = (project.stage1.neracaYears ?? []).filter((y) => y.year !== year);
    applyNeracaYears(remaining, {
      lastParseMessage: `Data tahun buku ${year} telah dihapus dari kertas kerja Lampiran 8A.`,
    });
  };

  const handleExportCsv = () => {
    const years = project.stage1.neracaYears ?? [];
    if (years.length === 0) return;
    const csv = generateCSVContent(years);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lampiran-8a6-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeComputedNeraca = computedNeracaYears.filter(isYearPopulated);
  const latestActiveNeraca = activeComputedNeraca[activeComputedNeraca.length - 1];
  const latestMetric = metrics[metrics.length - 1];

  const incomeChartData = activeComputedNeraca.map((n) => {
    const m = metrics.find((x) => x.year === n.year);
    const rev = (n.penjualanBersih ?? 0) * scaleMultiplier;
    const lk = (n.labaKotor ?? m?.labaKotor ?? 0) * (n.labaKotor !== undefined ? scaleMultiplier : 1);
    const lu = (n.labaUsaha ?? m?.ebit ?? 0) * (n.labaUsaha !== undefined ? scaleMultiplier : 1);
    const lb = (n.labaBersih ?? m?.labaBersih ?? 0) * (n.labaBersih !== undefined ? scaleMultiplier : 1);
    return {
      year: String(n.year),
      penjualanM: Number((rev / 1_000_000_000).toFixed(2)),
      labaKotorM: Number((lk / 1_000_000_000).toFixed(2)),
      labaUsahaM: Number((lu / 1_000_000_000).toFixed(2)),
      labaBersihM: Number((lb / 1_000_000_000).toFixed(2)),
      netMargin: Number((m?.netMarginPct ?? 0).toFixed(1)),
    };
  });

  const balanceChartData = activeComputedNeraca.map((n) => ({
    year: String(n.year),
    aktivaLancarM: Number(((n.totalAktivaLancar * scaleMultiplier) / 1_000_000_000).toFixed(2)),
    aktivaTidakLancarM: Number(((n.totalAktivaTidakLancar * scaleMultiplier) / 1_000_000_000).toFixed(2)),
    kewajibanM: Number(((n.totalKewajiban * scaleMultiplier) / 1_000_000_000).toFixed(2)),
    ekuitasM: Number(((n.totalEkuitas * scaleMultiplier) / 1_000_000_000).toFixed(2)),
  }));

  const hasData = activeComputedNeraca.length > 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Tahap 1 dari 6 &middot; Transkrip 2 Kolom Standar 8A-6 DJP
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Input Lampiran 8A SPT Tahunan &amp; Pemeriksaan Historis
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Pilih tombol tahun buku (maksimal sampai Tahun SPT Terakhir T-1 ={' '}
            <span className="num font-medium text-slate-800">{lastSptYear}</span> untuk Tahun
            Penilaian T = <span className="num font-medium text-slate-800">{valuationYear}</span>,
            tanpa opsi T+1), tempel Transkrip 2 Kolom Form 8A dari Excel, lalu sistem otomatis
            mem-parsing, mengosongkan kolom input, dan menjaga agar tidak terjadi double input.
          </p>
        </div>
      </div>

      {/* Compact Identity Context Bar (Identity moved to dedicated menu) */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 min-w-0">
          <span className="font-semibold text-slate-900 truncate max-w-[260px]">
            {project.metadata.companyName}
          </span>
          <span className="text-slate-300">|</span>
          <span>
            WP: <span className="text-slate-800 font-medium">{project.metadata.taxpayerName}</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Tahun Penilaian (T):{' '}
            <span className="num font-semibold text-slate-900">{valuationYear}</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            SPT Terakhir (T-1):{' '}
            <span className="num font-semibold text-slate-900">{lastSptYear}</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            KLU: <span className="num font-semibold text-blue-700">{project.metadata.kluCode}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onEditIdentity}
          className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Ubah Identitas
        </button>
      </div>

      {/* Single-Flow 2-Column Transcript Paste Panel */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Input Transkrip 2 Kolom Excel — Form Lampiran 8A
              </h2>
              <p className="text-xs text-slate-500">
                Format standar 1 tahun per input (Aktiva di kiri, Pasiva di kanan, dilanjutkan II. Elemen Laba/Rugi)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadExactSample}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors whitespace-nowrap"
            >
              Muat Contoh 3 Tahun ({lastSptYear - 2}–{lastSptYear})
            </button>
            <button
              type="button"
              onClick={handleFillTranscriptTemplate}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
            >
              Isi Template Tahun {selectedYear}
            </button>
          </div>
        </div>

        {/* Direct Clickable Year Selector Buttons (Strictly <= T-1) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700">
              Pilih Tahun Buku (maksimal Tahun SPT Terakhir T-1 ={' '}
              <span className="num font-semibold text-slate-900">{lastSptYear}</span> untuk Tahun
              Penilaian T = <span className="num font-semibold text-slate-900">{valuationYear}</span>):
            </span>
            <span className="text-slate-500">
              Terinput:{' '}
              <span className="num font-semibold text-slate-900">{activeComputedNeraca.length}</span>{' '}
              dari 5 tahun
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {selectableYears.map((yr) => {
              const isSelected = yr === selectedYear;
              const isFilled = populatedYearSet.has(yr);
              const tagLabel =
                yr === lastSptYear ? 'T-1 (SPT)' : `T-${valuationYear - yr}`;

              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => handleSelectYearButton(yr)}
                  className={`px-3 py-2.5 rounded-md border text-left transition-colors flex flex-col gap-0.5 ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : isFilled
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-900 hover:bg-emerald-100/70'
                        : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="num text-sm font-semibold">{yr}</span>
                    {isFilled && (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11px] truncate ${
                      isSelected
                        ? 'text-slate-300'
                        : isFilled
                          ? 'text-emerald-800'
                          : 'text-slate-500'
                    }`}
                  >
                    {tagLabel} {isFilled ? '· Terinput' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Double-Input Guard Notice for Already Populated Selected Year */}
        {isSelectedYearAlreadyInputted && !pendingOverwrite && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">
                Tahun buku <span className="num">{selectedYear}</span> sudah terinput.
              </span>{' '}
              Pilih tombol tahun lain yang belum terisi untuk menghindari double input, atau tempel
              data baru lalu konfirmasi penimpaan secara eksplisit jika memang ingin memperbarui
              tahun <span className="num">{selectedYear}</span>.
            </div>
          </div>
        )}

        {/* Explicit Overwrite Confirmation Guard */}
        {pendingOverwrite && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md space-y-3 text-xs text-red-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Peringatan Double Input — Data Tahun Buku{' '}
                  <span className="num">{pendingOverwrite.year}</span> Sudah Ada
                </div>
                <p className="leading-relaxed">
                  Hasil parsing transkrip siap disimpan ({pendingOverwrite.message}), tetapi tahun{' '}
                  <span className="num font-semibold">{pendingOverwrite.year}</span> sudah memiliki
                  data di kertas kerja Lampiran 8A. Apakah Anda yakin ingin menimpa data tahun{' '}
                  <span className="num font-semibold">{pendingOverwrite.year}</span>?
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={handleConfirmOverwrite}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md"
              >
                Konfirmasi Timpa Tahun {pendingOverwrite.year}
              </button>
              <button
                type="button"
                onClick={() => setPendingOverwrite(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                Batal (Pertahankan Data Lama)
              </button>
            </div>
          </div>
        )}

        {/* Copy-Paste Textarea */}
        <textarea
          rows={6}
          value={project.stage1.rawPasteText}
          onChange={(e) => {
            setPendingOverwrite(null);
            onChangeProject((prev) => ({
              ...prev,
              stage1: { ...prev.stage1, rawPasteText: e.target.value },
            }));
          }}
          placeholder={`Tempel blok Transkrip 2 Kolom Form 8A untuk Tahun Buku ${selectedYear} (Aktiva di sisi kiri, Pasiva di sisi kanan, dilanjutkan II. Elemen Laporan Laba/Rugi)...`}
          className="w-full p-3 text-xs num bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        {/* Scale & Parse Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-medium text-slate-700">Satuan Sumber:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'satuan', label: 'Rupiah Penuh' },
                  { id: 'ribuan', label: 'Ribuan (000)' },
                  { id: 'jutaan', label: 'Jutaan (000.000)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeScale(opt.id)}
                  className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                    project.stage1.unitScale === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasData && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV 8A
              </button>
            )}
            {(project.stage1.rawPasteText || hasData) && (
              <button
                type="button"
                onClick={() => {
                  setPendingOverwrite(null);
                  onChangeProject((prev) => ({
                    ...prev,
                    stage1: {
                      ...prev.stage1,
                      rawPasteText: '',
                      neracaYears: [],
                      historicalYears: [],
                      parserWarnings: [],
                      lastParseMessage: undefined,
                    },
                  }));
                }}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Semua Tahun
              </button>
            )}
            <button
              type="button"
              onClick={handleParseTranscript}
              disabled={!project.stage1.rawPasteText.trim()}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
            >
              {isSelectedYearAlreadyInputted
                ? `Periksa & Timpa Tahun ${selectedYear}`
                : `Parse & Simpan Tahun ${selectedYear}`}
            </button>
          </div>
        </div>

        {project.stage1.lastParseMessage && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
            {project.stage1.lastParseMessage}
          </div>
        )}

        {project.stage1.parserWarnings.length > 0 && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 space-y-1">
            {project.stage1.parserWarnings.map((w, idx) => (
              <div key={idx}>{w}</div>
            ))}
          </div>
        )}
      </div>

      {/* Empty State or Parsed Content */}
      {!hasData ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-slate-900">Belum ada data Lampiran 8A yang diproses</p>
          <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
            Pilih tombol tahun buku di atas lalu tempel Transkrip 2 Kolom Form 8A dari Excel, atau
            muat 3 tahun contoh standar untuk mencoba alur verifikasi historis.
          </p>
          <button
            type="button"
            onClick={handleLoadExactSample}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            Muat Contoh 3 Tahun ({lastSptYear - 2}–{lastSptYear})
          </button>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          {latestActiveNeraca && latestMetric && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">Penjualan Bersih ({latestActiveNeraca.year})</div>
                <div className="num text-lg font-semibold text-slate-900 mt-1">
                  {formatIdr((latestActiveNeraca.penjualanBersih ?? 0) * scaleMultiplier, true)}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Pertumbuhan YoY:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatPct(latestMetric.revenueGrowthPct)}
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">Laba Bersih ({latestActiveNeraca.year})</div>
                <div className="num text-lg font-semibold text-slate-900 mt-1">
                  {formatIdr(
                    (latestActiveNeraca.labaBersih ?? latestMetric.labaBersih) *
                      (latestActiveNeraca.labaBersih !== undefined ? scaleMultiplier : 1),
                    true
                  )}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Gross Margin:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatPct(latestMetric.grossMarginPct)}
                  </span>{' '}
                  &middot; Net:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatPct(latestMetric.netMarginPct)}
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">Total Aktiva / Ekuitas ({latestActiveNeraca.year})</div>
                <div className="num text-lg font-semibold text-slate-900 mt-1">
                  {formatIdr(latestActiveNeraca.totalAktiva * scaleMultiplier, true)}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Ekuitas:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatIdr(latestActiveNeraca.totalEkuitas * scaleMultiplier, true)}
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">
                  Keseimbangan Neraca 8A-6 ({activeComputedNeraca.length} Thn)
                </div>
                <div
                  className={`text-lg font-semibold mt-1 ${
                    activeComputedNeraca.every((n) => n.neracaSeimbang)
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {activeComputedNeraca.every((n) => n.neracaSeimbang) ? 'Seimbang Penuh' : 'Ada Selisih'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Current Ratio:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatRatio(latestMetric.currentRatio)}
                  </span>{' '}
                  &middot; DER:{' '}
                  <span className="num font-medium text-slate-900">
                    {formatRatio(latestMetric.debtToEquity)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Chart & Deterministic Anomaly Audit Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {chartTab === 'labarugi'
                      ? 'Tren Laba Rugi Historis (Miliar Rp)'
                      : 'Komposisi Neraca 8A-6 (Miliar Rp)'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {chartTab === 'labarugi'
                      ? 'Penjualan Bersih, Laba Kotor, Laba Bersih & Net Margin (%)'
                      : 'Aktiva Lancar, Aktiva Tidak Lancar, Total Kewajiban & Total Ekuitas'}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
                  <button
                    type="button"
                    onClick={() => setChartTab('labarugi')}
                    className={`px-2.5 py-1 rounded font-medium whitespace-nowrap ${
                      chartTab === 'labarugi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Laba Rugi
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('neraca')}
                    className={`px-2.5 py-1 rounded font-medium whitespace-nowrap ${
                      chartTab === 'neraca' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Neraca
                  </button>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartTab === 'labarugi' ? (
                    <ComposedChart data={incomeChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar yAxisId="left" dataKey="penjualanM" name="Penjualan (M)" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                      <Bar yAxisId="left" dataKey="labaKotorM" name="Laba Kotor (M)" fill="#64748b" radius={[3, 3, 0, 0]} />
                      <Bar yAxisId="left" dataKey="labaBersihM" name="Laba Bersih (M)" fill="#0f766e" radius={[3, 3, 0, 0]} />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="netMargin"
                        name="Net Margin (%)"
                        stroke="#b45309"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </ComposedChart>
                  ) : (
                    <BarChart data={balanceChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="aktivaLancarM" name="Aktiva Lancar (M)" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="aktivaTidakLancarM" name="Aktiva Tdk Lancar (M)" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="kewajibanM" name="Total Kewajiban (M)" fill="#b45309" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="ekuitasM" name="Total Ekuitas (M)" fill="#0f766e" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                Pemeriksaan Kelengkapan &amp; Anomali 8A-6
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Validasi keseimbangan neraca, akun kontra, hubungan istimewa &amp; ETR deterministik
              </p>

              <div className="space-y-2.5 flex-1 overflow-y-auto max-h-64 pr-1">
                {anomalies.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-md border text-xs ${
                      item.severity === 'critical'
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : item.severity === 'warning'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      {item.severity === 'critical' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                      ) : item.severity === 'warning' ? (
                        <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      )}
                      <span>{item.title}</span>
                    </div>
                    <p className="mt-1 leading-relaxed opacity-90">{item.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Full 8A-6 Neraca, Laba Rugi, and Ratios Tables */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
                {(
                  [
                    { id: 'neraca', label: 'Neraca Standar 8A-6 (40 Akun)' },
                    { id: 'labarugi', label: 'Laba/Rugi Transkrip 8A (13 Akun)' },
                    { id: 'ratios', label: 'Rasio Keuangan' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSubTab(tab.id)}
                    className={`px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap ${
                      activeSubTab === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeSubTab !== 'ratios' && (
                <button
                  type="button"
                  onClick={() => setEditingCell((v) => !v)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                >
                  {editingCell ? 'Selesai Koreksi Manual' : 'Koreksi Angka Manual'}
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              {activeSubTab === 'neraca' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3 font-medium w-14">No</th>
                      <th className="py-2.5 px-4 font-medium min-w-[260px]">Uraian Akun 8A-6</th>
                      {activeComputedNeraca.map((y) => (
                        <th key={y.year} className="py-2.5 px-4 text-right font-medium num whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span>{y.year}</span>
                            <button
                              type="button"
                              title={`Hapus tahun ${y.year}`}
                              onClick={() => handleRemoveYear(y.year)}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {NERACA_CATEGORY_META.map((cat) => {
                      const rows = STANDARD_8A6_ACCOUNTS.filter((a) => a.category === cat.id);
                      return (
                        <React.Fragment key={cat.id}>
                          <tr className="bg-slate-100/80 font-semibold text-slate-800">
                            <td colSpan={2 + activeComputedNeraca.length} className="py-2 px-4">
                              {cat.label}
                            </td>
                          </tr>
                          {rows.map((acc) => (
                            <tr key={`${acc.category}-${acc.key}`} className="hover:bg-slate-50/70">
                              <td className="py-2 px-3 num text-slate-400">{acc.noAkun}</td>
                              <td className="py-2 px-4 text-slate-800">
                                {acc.uraian}
                                {acc.isContra && (
                                  <span className="ml-2 text-slate-400 font-normal">(Akun Kontra / Pengurang)</span>
                                )}
                              </td>
                              {activeComputedNeraca.map((rec) => {
                                const rawVal = (rec as unknown as Record<string, number>)[acc.key] ?? 0;
                                return (
                                  <td key={rec.year} className="py-2 px-4 text-right num text-slate-900">
                                    {editingCell ? (
                                      <FormattedNumberInput
                                        value={rawVal}
                                        allowNegative
                                        onChange={(val) =>
                                          handleUpdateAccountCell(rec.year, acc.key, val)
                                        }
                                        className="w-36 text-right px-2 py-1"
                                      />
                                    ) : (
                                      formatIdr(rawVal * scaleMultiplier)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                          <tr className="bg-slate-50 font-semibold text-slate-900">
                            <td className="py-2.5 px-3" />
                            <td className="py-2.5 px-4">{cat.subtotalLabel}</td>
                            {activeComputedNeraca.map((rec) => (
                              <td key={rec.year} className="py-2.5 px-4 text-right num">
                                {formatIdr(
                                  ((rec[cat.subtotalKey] as number) ?? 0) * scaleMultiplier
                                )}
                              </td>
                            ))}
                          </tr>
                        </React.Fragment>
                      );
                    })}
                    <tr className="bg-slate-900 text-white font-semibold">
                      <td className="py-2.5 px-3" />
                      <td className="py-2.5 px-4">JUMLAH AKTIVA</td>
                      {activeComputedNeraca.map((rec) => (
                        <td key={rec.year} className="py-2.5 px-4 text-right num">
                          {formatIdr(rec.totalAktiva * scaleMultiplier)}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-slate-800 text-white font-semibold">
                      <td className="py-2.5 px-3" />
                      <td className="py-2.5 px-4">JUMLAH KEWAJIBAN DAN EKUITAS</td>
                      {activeComputedNeraca.map((rec) => (
                        <td key={rec.year} className="py-2.5 px-4 text-right num">
                          {formatIdr(rec.totalKewajibanDanEkuitas * scaleMultiplier)}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-slate-100 font-semibold">
                      <td className="py-2.5 px-3" />
                      <td className="py-2.5 px-4 text-slate-900">Selisih Keseimbangan (Aktiva − Pasiva)</td>
                      {activeComputedNeraca.map((rec) => (
                        <td
                          key={rec.year}
                          className={`py-2.5 px-4 text-right num ${
                            rec.neracaSeimbang ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {formatIdr(rec.selisihNeraca * scaleMultiplier)}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              )}

              {activeSubTab === 'labarugi' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3 font-medium w-14">No</th>
                      <th className="py-2.5 px-4 font-medium min-w-[260px]">
                        II. Elemen Laporan Laba/Rugi (Transkrip 8A)
                      </th>
                      {activeComputedNeraca.map((y) => (
                        <th key={y.year} className="py-2.5 px-4 text-right font-medium num">
                          {y.year}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {LABA_RUGI_MAPPING.map((lr) => {
                      const isBold =
                        lr.key === 'penjualanBersih' ||
                        lr.key === 'labaKotor' ||
                        lr.key === 'labaUsaha' ||
                        lr.key === 'labaSebelumPajak' ||
                        lr.key === 'labaBersih';
                      return (
                        <tr
                          key={lr.key}
                          className={
                            lr.key === 'labaBersih'
                              ? 'bg-blue-50/70 font-semibold text-blue-950'
                              : isBold
                                ? 'bg-slate-50 font-semibold text-slate-900'
                                : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-2 px-3 num text-slate-400">{lr.no}</td>
                          <td className="py-2 px-4">{lr.uraian}</td>
                          {activeComputedNeraca.map((rec) => {
                            const rawVal = (rec as unknown as Record<string, number>)[lr.key] ?? 0;
                            return (
                              <td key={rec.year} className="py-2 px-4 text-right num">
                                {editingCell ? (
                                  <FormattedNumberInput
                                    value={rawVal}
                                    allowNegative
                                    onChange={(val) =>
                                      handleUpdateAccountCell(rec.year, lr.key, val)
                                    }
                                    className="w-36 text-right px-2 py-1"
                                  />
                                ) : (
                                  formatIdr(rawVal * scaleMultiplier)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {activeSubTab === 'ratios' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-4 font-medium">Rasio Keuangan Historis (Tahun Aktif)</th>
                      {metrics.map((m) => (
                        <th key={m.year} className="py-2.5 px-4 text-right font-medium num">
                          {m.year}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Pertumbuhan Penjualan Bersih (YoY)</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatPct(m.revenueGrowthPct)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Gross Profit Margin</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatPct(m.grossMarginPct)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">EBITDA Margin (Tersirat)</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatPct(m.ebitdaMarginPct)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Net Profit Margin</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatPct(m.netMarginPct)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Return on Equity (ROE)</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatPct(m.roePct)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Current Ratio</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatRatio(m.currentRatio)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Debt to Equity Ratio (DER)</td>
                      {metrics.map((m) => (
                        <td key={m.year} className="py-2.5 px-4 text-right num text-slate-900">
                          {formatRatio(m.debtToEquity)}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
