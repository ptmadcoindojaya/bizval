import { ComputedPipelineSnapshot } from '../agent/toolRegistry';
import {
  evaluateSe2ChecklistSummary,
  getAutoDetectSourceLabel,
  getDefaultSe2Classification,
  getSe2Condition,
  isItemAutoAvailable,
  Se2BusinessCategoryId,
  Se2WorkspaceAvailabilityFlags,
} from '../data/se2Pj2026BusinessMatrix';
import { getDefaultKkpnAdminConfig } from '../storage/localWorkspaceStore';
import { TaxBracketProgression } from './taxCalculations';
import { KkpnAdminConfig, ValuationProject } from '../types/valuation';
import { KEMENKEU_LOGO_DATA_URI } from '../assets/kemenkeuLogo';

export const KEMENKEU_LOGO_PATH = KEMENKEU_LOGO_DATA_URI;

// ============================================================================
// INDONESIAN OFFICIAL NUMBER FORMATTERS (SE-2/PJ/2026)
// ============================================================================

export function formatIdInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `(${absFormatted})` : absFormatted;
}

export function formatIdSignedInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-${absFormatted}` : absFormatted;
}

export function formatIdDecimal(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatIdPct(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0%';
  return `${formatIdDecimal(value, decimals)}%`;
}

// ============================================================================
// STRUCTURED KKPn DOCUMENT MODEL (SE-2/PJ/2026)
// ============================================================================

export interface KkpnMatrixRow {
  no: number;
  kategori: string;
  kondisi: string;
  pendekatan: string;
  marked: boolean;
}

export interface KkpnMatrixGroup {
  headingPrefix: string;
  headingUnderline: string;
  rows: KkpnMatrixRow[];
}

export interface KkpnDataTersediaRow {
  no: number;
  macroLabel: string;
  macroAvailable: boolean | null;
  industryLabel: string;
  industryAvailable: boolean | null;
  objectLabel: string;
  objectAvailable: boolean | null;
  keterangan: string;
}

export interface KkpnCalculationRow {
  id: string;
  uraian: string;
  nilai: number | null;
  nilaiDisplay: string;
  faktorDiskonto: number | null;
  faktorDiskontoDisplay: string;
  presentValue: number | null;
  presentValueDisplay: string;
  isItalic?: boolean;
  isBold?: boolean;
  isHighlight?: boolean;
  isSectionLabel?: boolean;
}

export interface KkpnWaccLine {
  parameter: string;
  simbol: string;
  nilaiDisplay: string;
  sumber: string;
}

export interface KkpnDiscountFactorLine {
  no: number;
  faktor: string;
  kondisi: string;
  pilihan: string;
  skor: number;
}

export interface KkpnDocumentModel {
  admin: KkpnAdminConfig;
  selectedApproach: string;
  // Bagian I
  bagianI: {
    sppnNomor: string;
    sppnTanggal: string;
    wpNama: string;
    wpNpwp: string;
    wpAlamat: string;
    wpTahunPajak: string;
    objJenisPenilaian: string;
    objPenilaian: string;
    objNama: string;
    objNpwp: string;
    objAlamat: string;
    objNop: string;
  };
  // Bagian II
  bagianII: {
    leadText: string;
    groups: KkpnMatrixGroup[];
    selectedCategoryLabel: string;
    selectedConditionLabel: string;
    selectedApproach: string;
    recommendedApproach: string;
  };
  // Bagian III
  bagianIII: {
    objekPenilaian: string;
    kategoriLabel: string;
    kondisiLabel: string;
    rows: KkpnDataTersediaRow[];
    completionPct: number;
    checkedCount: number;
    totalItems: number;
    analystNotes: string;
  };
  // Bagian IV + Lampiran WACC / DLOC / DLOM
  bagianIV: {
    tanggalPenilaian: string;
    pendekatan: string;
    sumberDataLines: string[];
    metodePenilaianText: string;
    asumsiPembatasLines: string[];
    calculationRows: KkpnCalculationRow[];
    rawTransferredValue: number;
    ownershipPct: number;
    sharesTransferred: number;
    totalShares: number;
    isFloorSptActive: boolean;
    floorValuePerShare: number;
    // Lampiran IV.A WACC / CAPM
    waccBasisYear: number;
    waccLines: KkpnWaccLine[];
    hamadaFormula: string;
    // Lampiran IV.B DLOC
    dlocSummary: {
      applied: boolean;
      jenisDloc: string;
      profil: string;
      rangeDisplay: string;
      totalScore: number;
      maxScore: number;
      computedPct: number;
      appliedPct: number;
      isManualOverride: boolean;
      factors: KkpnDiscountFactorLine[];
    };
    // Lampiran IV.C DLOM
    dlomSummary: {
      applied: boolean;
      jenisDlom: string;
      kodeGrid: string;
      kodeMnemonic: string;
      rangeDisplay: string;
      totalScore: number;
      maxScore: number;
      computedPct: number;
      appliedPct: number;
      isManualOverride: boolean;
      factors: KkpnDiscountFactorLine[];
    };
  };
  // Bagian V
  bagianV: {
    uraianObjek: string;
    wpBasisLabel: string;
    nilaiWajibPajak: number;
    nilaiPenilaiPajak: number;
    selisihNilai: number;
    // Detailed Stage 5 Capital Gain & PPh Summary + Progressive Brackets
    stage5Summary: {
      sharesTransferred: number;
      ownershipPct: number;
      companyName: string;
      taxpayerName: string;
      taxSubjectShortLabel: string;
      isGrossRegime: boolean;
      dppAmount: number;
      dppDescription: string;
      nilaiBukuTotal: number;
      nilaiBukuPerLembar: number;
      nilaiWajarTotal: number;
      nilaiWajarPerLembar: number;
      capitalGainFmv: number;
      gainPerLembar: number;
      regimPph: string;
      regimeShortLabel: string;
      taxRegimeExplanation: string;
      tarifEfektifPct: number;
      potensiPphTerutang: number;
      bracketsProgressionFmv: TaxBracketProgression[];
    };
  };
}

function categoryIdToOfficialLabel(catId: Se2BusinessCategoryId): string {
  if (catId === 'kategori_2') return 'Kategori 2';
  if (catId === 'kategori_3') return 'Kategori 3';
  return 'Kategori 1';
}

function resolveRegimeShortLabel(project: ValuationProject): string {
  const inp = project.stage5.inputs;
  if (inp.customPphRatePct !== undefined) {
    return `Tarif Kustom (${formatIdPct(inp.customPphRatePct, 2)})`;
  }
  switch (inp.taxpayerCategory) {
    case 'wp_badan_non_bursa':
      return inp.isArticle31EEligible
        ? 'PPh Badan Pasal 17 jo. Pasal 31E'
        : 'PPh Badan Pasal 17 UU HPP';
    case 'wp_op_non_bursa':
      if (inp.individualScheme === 'FINAL_PP55_05') return 'Simulasi PPh Final 0,5% (PP 55/2022)';
      if (inp.individualScheme === 'FLAT_MARGINAL') return 'PPh OP Tarif Marginal Datar';
      return 'PPh OP Pasal 17 UU HPP';
    case 'saham_bursa_final':
      return 'PPh Final Pasal 4 ayat (2) Bursa (0,1%)';
    case 'wpln_pasal_26':
      return 'PPh Pasal 26 / KMK-434 (5% Bruto)';
  }
}

function resolveTaxSubjectShortLabel(project: ValuationProject): string {
  switch (project.stage5.inputs.taxpayerCategory) {
    case 'wp_badan_non_bursa':
      return 'Wajib Pajak Badan Dalam Negeri';
    case 'wp_op_non_bursa':
      return 'Wajib Pajak Orang Pribadi';
    case 'saham_bursa_final':
      return 'WP Transaksi Saham Bursa Efek';
    case 'wpln_pasal_26':
      return 'Wajib Pajak Luar Negeri (WPLN)';
  }
}

export function buildDefaultSumberDataLines(
  project: ValuationProject,
  snapshot: ComputedPipelineSnapshot
): string[] {
  const refYear = snapshot.costOfCapital.referenceYear;
  const histYears = project.stage1.historicalYears.map((y) => y.year).sort((a, b) => a - b);
  const histRange =
    histYears.length >= 2
      ? `Tahun Pajak ${histYears[0]}–${histYears[histYears.length - 1]}`
      : `Tahun Pajak ${refYear}`;

  return [
    `1. SPT Tahunan PPh Badan ${project.metadata.companyName} (${histRange});`,
    `2. Laporan keuangan Lampiran 8A SPT Tahunan (${histRange});`,
    `3. Data kondisi ekonomi makro dan suku bunga kredit perbankan (SEKI Bank Indonesia & BPS Basis T-1 / Tahun ${refYear});`,
    `4. Data industri, beta sektoral, ERP, dan country risk premium (Aswath Damodaran — ${project.metadata.damodaranSector}, Basis T-1 / Tahun ${refYear});`,
    `5. Data identitas Wajib Pajak, struktur kepemilikan saham, serta parameter transaksi pengalihan saham.`,
  ];
}

export function buildDefaultAsumsiPembatasLines(
  project: ValuationProject,
  snapshot: ComputedPipelineSnapshot
): string[] {
  const { stage4Bundle, valuation } = snapshot;
  const pctStr = formatIdPct(valuation.ownershipTransferredPct, 2);
  const waccStr = formatIdPct(stage4Bundle.dcfModel.waccBreakdown.wacc, 2);
  const keStr = formatIdPct(stage4Bundle.dcfModel.waccBreakdown.costOfEquityKe, 2);
  const dlocText = stage4Bundle.effectiveApplyDloc
    ? `mengaplikasikan DLOC sebesar ${formatIdPct(stage4Bundle.effectiveDlocPct, 2)} (saham ${stage4Bundle.effectiveSahamYangDinilai.toLowerCase()}, pengendalian: ${stage4Bundle.effectivePengendalian})`
    : `tidak mengaplikasikan DLOC (0,00%) karena posisi kepemilikan bersifat pengendali / tidak memenuhi syarat diskon kendali`;
  const dlomText = stage4Bundle.waterfall.applyDlom
    ? `mengaplikasikan DLOM sebesar ${formatIdPct(stage4Bundle.effectiveDlomPct, 2)} (${stage4Bundle.dlomResult.benchmark.jenisDlom})`
    : `tidak mengaplikasikan DLOM (0,00%)`;

  return [
    `Pada Penilaian ${pctStr} saham ${project.metadata.companyName}, penilai menggunakan asumsi dan kondisi pembatas sebagai berikut:`,
    `1. Penilaian dilakukan atas dasar kelangsungan usaha (going concern) menggunakan informasi keuangan historis Lampiran 8A dan data makro/industri dengan cut-off basis T-1 (Tahun ${snapshot.costOfCapital.referenceYear}) tanpa menggunakan informasi di atas tanggal penilaian;`,
    `2. Tingkat diskonto dihitung secara deterministik menggunakan WACC sebesar ${waccStr} (Cost of Equity CAPM ${keStr}) dan tingkat pertumbuhan terminal sebesar ${formatIdPct(project.stage3.assumptions.terminalGrowthRatePct, 2)};`,
    `3. Penyesuaian nilai ekuitas dilakukan dengan ${dlocText}, serta ${dlomText};`,
    `4. Penilaian dilakukan semata-mata untuk tujuan perpajakan sesuai PMK Nomor 79 Tahun 2023 dan SE-2/PJ/2026 berdasarkan data dan dokumen yang tersedia hingga tanggal Kertas Kerja Penilaian.`,
  ];
}

export function buildKkpnDocumentModel(
  project: ValuationProject,
  snapshot: ComputedPipelineSnapshot
): KkpnDocumentModel {
  const valYear = project.metadata.valuationYear || project.stage2.valuationYear;
  const refYear = snapshot.costOfCapital.referenceYear;
  const defaults = getDefaultKkpnAdminConfig(
    project.stage6.appraiserTeam || project.createdByName,
    valYear
  );
  const admin: KkpnAdminConfig = {
    ...defaults,
    ...(project.stage6.kkpnAdmin ?? {}),
  };

  // SE-2/PJ/2026 classification from Stage 2
  const se2State = project.stage2.se2Classification ?? getDefaultSe2Classification();
  const se2Summary = evaluateSe2ChecklistSummary(se2State);
  const activeCondition = getSe2Condition(se2State.categoryId, se2State.conditionNumber);
  const selectedApproach = se2Summary.selectedApproach;

  // Share & ownership figures from Stage 4 & Stage 5
  const { stage4Bundle, costOfCapital, taxResult } = snapshot;
  const wf = stage4Bundle.waterfall;
  const ownershipPct = wf.ownershipPct;
  const ownershipPctStr = formatIdPct(ownershipPct, 2);
  const sharesTransferred = wf.sharesTransferred;
  const totalShares = wf.totalShares;

  // ---- BAGIAN I ----
  const bagianI = {
    sppnNomor: admin.nomorSppn || '-',
    sppnTanggal: admin.tanggalSppn || '-',
    wpNama: project.metadata.taxpayerName || '-',
    wpNpwp: project.metadata.taxpayerNpwp || '-',
    wpAlamat: project.metadata.taxpayerAddress || '-',
    wpTahunPajak: String(valYear),
    objJenisPenilaian: 'Penilaian Bisnis II',
    objPenilaian: `${ownershipPctStr} Saham (${formatIdInt(sharesTransferred)} dari ${formatIdInt(totalShares)} lembar)`,
    objNama: `Saham ${project.metadata.companyName || '-'}`,
    objNpwp: project.metadata.npwp || '-',
    objAlamat: project.metadata.address || '-',
    objNop: admin.nopObjek || '-',
  };

  // ---- BAGIAN II — Full Official Matrix ----
  const activeCatLabel = categoryIdToOfficialLabel(se2State.categoryId);
  const activeCondLabel = `Kondisi ${se2State.conditionNumber}`;

  const bisnisRows: Array<{ no: number; catId: Se2BusinessCategoryId; condNum: number; pendekatan: string }> = [
    { no: 1, catId: 'kategori_1', condNum: 1, pendekatan: 'Pendekatan Aset' },
    { no: 2, catId: 'kategori_1', condNum: 2, pendekatan: 'Pendekatan Pasar' },
    { no: 3, catId: 'kategori_1', condNum: 3, pendekatan: 'Pendekatan Pendapatan' },
    { no: 4, catId: 'kategori_1', condNum: 4, pendekatan: 'Pendekatan Pasar' },
    { no: 5, catId: 'kategori_1', condNum: 5, pendekatan: 'Pendekatan Aset' },
    { no: 6, catId: 'kategori_2', condNum: 1, pendekatan: 'Pendekatan Pendapatan' },
    { no: 7, catId: 'kategori_2', condNum: 2, pendekatan: 'Pendekatan Pasar' },
    { no: 8, catId: 'kategori_3', condNum: 1, pendekatan: 'Pendekatan Pasar' },
    { no: 9, catId: 'kategori_3', condNum: 2, pendekatan: 'Pendekatan Pasar' },
    { no: 10, catId: 'kategori_3', condNum: 3, pendekatan: 'Pendekatan Pendapatan' },
  ];

  const groups: KkpnMatrixGroup[] = [
    {
      headingPrefix: 'Dalam Hal Objek Penilaian adalah ',
      headingUnderline: 'Harta Berwujud',
      rows: [
        { no: 1, kategori: 'Kategori 1', kondisi: 'Kondisi 1', pendekatan: 'Pendekatan Pasar', marked: false },
        { no: 2, kategori: 'Kategori 1', kondisi: 'Kondisi 2', pendekatan: 'Pendekatan Biaya', marked: false },
        { no: 3, kategori: 'Kategori 1', kondisi: 'Kondisi 3', pendekatan: 'Pendekatan Pendapatan', marked: false },
        { no: 4, kategori: 'Kategori 2', kondisi: 'Kondisi 1', pendekatan: 'Pendekatan Pasar', marked: false },
        { no: 5, kategori: 'Kategori 3', kondisi: 'Kondisi 1', pendekatan: 'Pendekatan Pendapatan', marked: false },
      ],
    },
    {
      headingPrefix: 'Dalam Hal Objek Penilaian adalah ',
      headingUnderline: 'Harta Tidak Berwujud',
      rows: [
        { no: 1, kategori: 'Kategori 1', kondisi: 'Kondisi 1', pendekatan: 'Pendekatan Pendapatan', marked: false },
        { no: 2, kategori: 'Kategori 1', kondisi: 'Kondisi 2', pendekatan: 'Pendekatan Biaya', marked: false },
        { no: 3, kategori: 'Kategori 1', kondisi: 'Kondisi 3', pendekatan: 'Pendekatan Pasar', marked: false },
        { no: 4, kategori: 'Kategori 2', kondisi: 'Kondisi 1', pendekatan: 'Pendekatan Pendapatan', marked: false },
      ],
    },
    {
      headingPrefix: 'Dalam Hal Objek Penilaian adalah ',
      headingUnderline: 'Bisnis',
      rows: bisnisRows.map((r) => ({
        no: r.no,
        kategori: categoryIdToOfficialLabel(r.catId),
        kondisi: `Kondisi ${r.condNum}`,
        pendekatan: r.pendekatan,
        marked: r.catId === se2State.categoryId && r.condNum === se2State.conditionNumber,
      })),
    },
  ];

  // ---- BAGIAN III — Data yang Tersedia ----
  const availabilityFlags: Se2WorkspaceAvailabilityFlags = {
    hasSekiMacro: Boolean(snapshot.macroBenchmark.valuationMacro),
    hasDamodaranErpCrp: Number.isFinite(costOfCapital.equityRiskPremiumPct),
    hasSekiIndustry: Number.isFinite(snapshot.macroBenchmark.valuationMacro?.sectorGrowthPct),
    hasDamodaranBeta: Number.isFinite(costOfCapital.damodaranUnleveredBeta),
    hasIdentityShareTx:
      project.metadata.totalSharesOutstanding > 0 && project.metadata.sharesOwnedOrTransferred > 0,
    hasStage1Historical:
      project.stage1.historicalYears.length > 0 || (project.stage1.neracaYears?.length ?? 0) > 0,
    hasStage3Proforma: snapshot.proForma.rows.length > 0,
  };

  const macroItems = activeCondition.dataRequirements.macro;
  const industryItems = activeCondition.dataRequirements.industry;
  const objectItems = activeCondition.dataRequirements.object;
  const maxRows = Math.max(macroItems.length, industryItems.length, objectItems.length, 1);

  const bagianIIIRows: KkpnDataTersediaRow[] = [];
  for (let i = 0; i < maxRows; i++) {
    const m = macroItems[i];
    const ind = industryItems[i];
    const obj = objectItems[i];

    const mAvail = m ? Boolean(se2State.checklist?.[m.id] || isItemAutoAvailable(m, availabilityFlags)) : null;
    const indAvail = ind
      ? Boolean(se2State.checklist?.[ind.id] || isItemAutoAvailable(ind, availabilityFlags))
      : null;
    const objAvail = obj
      ? Boolean(se2State.checklist?.[obj.id] || isItemAutoAvailable(obj, availabilityFlags))
      : null;

    const statusTags: string[] = [];
    if (m) {
      const src = getAutoDetectSourceLabel(m);
      statusTags.push(mAvail ? `Makro: Tersedia${src ? ` (${src})` : ''}` : 'Makro: Belum lengkap');
    }
    if (ind) {
      const src = getAutoDetectSourceLabel(ind);
      statusTags.push(indAvail ? `Industri: Tersedia${src ? ` (${src})` : ''}` : 'Industri: Belum lengkap');
    }
    if (obj) {
      const src = getAutoDetectSourceLabel(obj);
      statusTags.push(objAvail ? `Objek: Tersedia${src ? ` (${src})` : ''}` : 'Objek: Perlu verifikasi');
    }

    bagianIIIRows.push({
      no: i + 1,
      macroLabel: m?.label ?? '',
      macroAvailable: mAvail,
      industryLabel: ind?.label ?? '',
      industryAvailable: indAvail,
      objectLabel: obj?.label ?? '',
      objectAvailable: objAvail,
      keterangan: statusTags.join('; '),
    });
  }

  // ---- BAGIAN IV — Penghitungan Nilai (Tanpa baris DIBULATKAN) ----
  const defaultSumberData = buildDefaultSumberDataLines(project, snapshot);
  const sumberDataLines = admin.sumberDataText?.trim()
    ? admin.sumberDataText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    : defaultSumberData;

  const defaultAsumsi = buildDefaultAsumsiPembatasLines(project, snapshot);
  const asumsiPembatasLines = admin.asumsiPembatasText?.trim()
    ? admin.asumsiPembatasText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    : defaultAsumsi;

  const activeMethod = stage4Bundle.resolvedConfig.activeMethod;
  const activeApproachMode = stage4Bundle.resolvedConfig.activeApproachMode;
  const activeDcf = stage4Bundle.activeDcfSummary;
  const isFcfe = activeMethod === 'FCFE';

  let metodePenilaianText: string;
  if (activeApproachMode === 'ntav') {
    metodePenilaianText = `Pengujian nilai wajar ${ownershipPctStr} saham ${project.metadata.companyName} dilakukan dengan menggunakan Pendekatan Aset (Asset-Based Approach) metode Penyesuaian Aset Bersih / Net Tangible Asset Value (NTAV) sesuai profil objek penilaian.`;
  } else if (activeApproachMode === 'reconciled') {
    metodePenilaianText = `Pengujian nilai wajar ${ownershipPctStr} saham ${project.metadata.companyName} dilakukan dengan rekonsiliasi multi-metode (DCF ${activeMethod} bobot ${project.stage4.inputs.weightDcfPct}%, Market Multiples bobot ${project.stage4.inputs.weightMultiplesPct}%, dan Adjusted NAV bobot ${project.stage4.inputs.weightNavPct}%) dengan fokus utama pada metode Discounted Cash Flow (DCF).`;
  } else {
    metodePenilaianText = `Pengujian nilai jual/nilai pasar wajar saham dilakukan dengan menghitung nilai ${ownershipPctStr} saham ${project.metadata.companyName} menggunakan ${selectedApproach} metode Discounted Cash Flow (DCF) — ${isFcfe ? 'Free Cash Flow to Equity (FCFE)' : 'Free Cash Flow to Firm (FCFF)'} dengan tingkat diskonto ${isFcfe ? 'Cost of Equity (Ke)' : 'Weighted Average Cost of Capital (WACC)'}.`;
  }

  const calculationRows: KkpnCalculationRow[] = [];
  const discountRatePct = activeDcf.discountRateApplied;

  // Row 1: Discount Rate
  calculationRows.push({
    id: 'discount_rate',
    uraian: `Tingkat Diskonto yang digunakan dalam DCF (${isFcfe ? 'Cost of Equity / Ke' : 'WACC'})`,
    nilai: null,
    nilaiDisplay: '',
    faktorDiskonto: discountRatePct,
    faktorDiskontoDisplay: formatIdPct(discountRatePct, 2),
    presentValue: null,
    presentValueDisplay: '',
    isBold: true,
  });

  // Row 2: Cash flow method label
  calculationRows.push({
    id: 'cf_header',
    uraian: `${isFcfe ? 'Free Cash Flow to Equity (FCFE)' : 'Free Cash Flow to Firm (FCFF)'} — Masa Proyeksi`,
    nilai: null,
    nilaiDisplay: '',
    faktorDiskonto: null,
    faktorDiskontoDisplay: '',
    presentValue: null,
    presentValueDisplay: '',
    isItalic: true,
    isSectionLabel: true,
  });

  // Projection year rows (Tahun T s.d. T+4)
  for (const yr of stage4Bundle.dcfModel.cashFlowYears) {
    const cfNominal = isFcfe ? yr.fcfe : yr.fcff;
    const df = isFcfe ? yr.discountFactorKe : yr.discountFactorWACC;
    const pv = isFcfe ? yr.pvFCFE : yr.pvFCFF;
    calculationRows.push({
      id: `proj_${yr.yearIndex}`,
      uraian: `Proyeksi Tahun ${yr.yearNumber}F (${yr.label})`,
      nilai: cfNominal,
      nilaiDisplay: formatIdInt(cfNominal),
      faktorDiskonto: df,
      faktorDiskontoDisplay: formatIdDecimal(df, 4),
      presentValue: pv,
      presentValueDisplay: formatIdInt(pv),
    });
  }

  // Terminal Value row
  const tvConfig = stage4Bundle.dcfModel.terminalValueConfig;
  const tvCaption =
    tvConfig.method === 'exit_multiple'
      ? `Terminal Value (Exit Multiple ${formatIdDecimal(tvConfig.exitMultipleEVtoEBITDA, 2)}x EV/EBITDA)`
      : `Terminal Value (g = ${formatIdPct(tvConfig.longTermGrowthRateG, 2)})`;

  calculationRows.push({
    id: 'terminal_value',
    uraian: tvCaption,
    nilai: activeDcf.terminalValueNominal,
    nilaiDisplay: formatIdInt(activeDcf.terminalValueNominal),
    faktorDiskonto: activeDcf.discountFactorTerminal,
    faktorDiskontoDisplay: formatIdDecimal(activeDcf.discountFactorTerminal, 4),
    presentValue: activeDcf.pvTerminalValue,
    presentValueDisplay: formatIdInt(activeDcf.pvTerminalValue),
  });

  // EV-to-Equity Bridge when FCFF
  if (!isFcfe) {
    calculationRows.push({
      id: 'enterprise_value',
      uraian: 'Enterprise Value (EV) — 100%',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: activeDcf.enterpriseValue,
      presentValueDisplay: formatIdInt(activeDcf.enterpriseValue),
      isItalic: true,
      isBold: true,
    });
    const cashPlusNonOp = activeDcf.cashAndEquivalents + activeDcf.nonOperatingAssets;
    calculationRows.push({
      id: 'plus_cash',
      uraian: '(+) Kas & Setara Kas + Aset Non-Operasional (T-1)',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: cashPlusNonOp,
      presentValueDisplay: formatIdInt(cashPlusNonOp),
    });
    calculationRows.push({
      id: 'minus_debt',
      uraian: '(-) Total Utang Berbunga (T-1)',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: -activeDcf.totalInterestBearingDebt,
      presentValueDisplay: formatIdInt(-activeDcf.totalInterestBearingDebt),
    });
  }

  // If Multi-Method or NTAV differs from raw DCF equity, show reconciliation note row
  if (activeApproachMode !== 'dcf') {
    calculationRows.push({
      id: 'dcf_equity_ref',
      uraian: `Indikasi Ekuitas DCF ${activeMethod} (100%)`,
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: activeDcf.indicativeEquityValue,
      presentValueDisplay: formatIdInt(activeDcf.indicativeEquityValue),
      isItalic: true,
    });
    const bridgeDelta = wf.step1BaseEquity100Pct - activeDcf.indicativeEquityValue;
    calculationRows.push({
      id: 'approach_reconcile',
      uraian: `Penyesuaian Rekonsiliasi (${stage4Bundle.baseApproachLabel})`,
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: bridgeDelta,
      presentValueDisplay: formatIdInt(bridgeDelta),
    });
  }

  // Indicated Value of Equity (100%)
  calculationRows.push({
    id: 'indicated_equity_100',
    uraian: 'Indicated Value of Equity (100%)',
    nilai: null,
    nilaiDisplay: '',
    faktorDiskonto: null,
    faktorDiskontoDisplay: '',
    presentValue: wf.step1BaseEquity100Pct,
    presentValueDisplay: formatIdInt(wf.step1BaseEquity100Pct),
    isItalic: true,
    isBold: true,
  });

  // DLOC row (if applied)
  if (wf.applyDloc && wf.step2DlocPctApplied > 0) {
    calculationRows.push({
      id: 'dloc_row',
      uraian: 'DLOC (Discount for Lack of Control)',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: wf.step2DlocPctApplied,
      faktorDiskontoDisplay: formatIdPct(wf.step2DlocPctApplied, 2),
      presentValue: -wf.step2DlocDiscountRp,
      presentValueDisplay: formatIdInt(-wf.step2DlocDiscountRp),
    });
    calculationRows.push({
      id: 'marketable_minority',
      uraian: 'Marketable Minority Value of Equity (100%)',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: null,
      faktorDiskontoDisplay: '',
      presentValue: wf.step2MarketableMinorityValue,
      presentValueDisplay: formatIdInt(wf.step2MarketableMinorityValue),
      isItalic: true,
    });
  }

  // DLOM row (if applied)
  if (wf.applyDlom && wf.step3DlomPctApplied > 0) {
    calculationRows.push({
      id: 'dlom_row',
      uraian: 'DLOM (Discount for Lack of Marketability)',
      nilai: null,
      nilaiDisplay: '',
      faktorDiskonto: wf.step3DlomPctApplied,
      faktorDiskontoDisplay: formatIdPct(wf.step3DlomPctApplied, 2),
      presentValue: -wf.step3DlomDiscountRp,
      presentValueDisplay: formatIdInt(-wf.step3DlomDiscountRp),
    });
  }

  // Market Value of Equity 100% shares
  calculationRows.push({
    id: 'mv_equity_100',
    uraian: wf.isFloorSptActive
      ? 'Market Value of Equity 100% shares (Safety Floor Nilai Nominal SPT Aktif)'
      : 'Market Value of Equity 100% shares',
    nilai: null,
    nilaiDisplay: '',
    faktorDiskonto: null,
    faktorDiskontoDisplay: '',
    presentValue: wf.step3FinalFairValueOfEquity,
    presentValueDisplay: formatIdInt(wf.step3FinalFairValueOfEquity),
    isItalic: true,
    isBold: true,
  });

  // Final row of Bagian IV: Market Value of Equity {pct}% shares (NO DIBULATKAN row)
  const rawTransferredValue = Math.round(taxResult.fairMarketValueTransferred);

  calculationRows.push({
    id: 'mv_equity_portion',
    uraian: `Market Value of Equity ${ownershipPctStr} shares (${formatIdInt(sharesTransferred)} lembar)`,
    nilai: null,
    nilaiDisplay: '',
    faktorDiskonto: ownershipPct,
    faktorDiskontoDisplay: ownershipPctStr,
    presentValue: rawTransferredValue,
    presentValueDisplay: formatIdInt(rawTransferredValue),
    isItalic: true,
    isBold: true,
    isHighlight: true,
  });

  // ---- Lampiran IV.A: Rincian WACC / CAPM & Hamada (Basis T-1) ----
  const waccB = stage4Bundle.dcfModel.waccBreakdown;
  const waccLines: KkpnWaccLine[] = [
    {
      parameter: 'Risk-Free Rate (SBN 10 Tahun)',
      simbol: 'Rf',
      nilaiDisplay: formatIdPct(costOfCapital.riskFreeRatePct, 2),
      sumber: `SEKI BI / Pasar SBN Basis T-1 (${refYear})`,
    },
    {
      parameter: 'Equity Risk Premium (ERP) Indonesia',
      simbol: 'ERP',
      nilaiDisplay: formatIdPct(costOfCapital.equityRiskPremiumPct, 2),
      sumber: `Damodaran (${costOfCapital.erpBasis.toUpperCase()}) Basis T-1 (${refYear})`,
    },
    {
      parameter: 'Unlevered Beta Sektoral',
      simbol: 'βu',
      nilaiDisplay: formatIdDecimal(costOfCapital.appliedUnleveredBeta, 3),
      sumber: `Damodaran — ${project.metadata.damodaranSector}`,
    },
    {
      parameter: 'Rasio Utang Berbunga / Ekuitas (D/E)',
      simbol: 'D/E',
      nilaiDisplay: formatIdPct(costOfCapital.appliedDebtToEquityPct, 2),
      sumber:
        costOfCapital.capitalStructureSource === 'historical_t_minus_1'
          ? `Lampiran 8A Historis T-1 (${refYear})`
          : 'Penyesuaian Manual Penilai',
    },
    {
      parameter: 'Re-levered Beta (Persamaan Hamada)',
      simbol: 'βL',
      nilaiDisplay: formatIdDecimal(costOfCapital.appliedLeveredBeta, 3),
      sumber: costOfCapital.hamadaFormulaString,
    },
    {
      parameter: 'Size Premium & Specific Company Risk Premium',
      simbol: 'SCRP',
      nilaiDisplay: formatIdPct(
        costOfCapital.sizePremiumPct + costOfCapital.specificCompanyRiskPct,
        2
      ),
      sumber: `Size ${formatIdPct(costOfCapital.sizePremiumPct, 2)} + Specific ${formatIdPct(costOfCapital.specificCompanyRiskPct, 2)}`,
    },
    {
      parameter: 'Cost of Equity (CAPM Termodifikasi)',
      simbol: 'Ke',
      nilaiDisplay: formatIdPct(waccB.costOfEquityKe, 2),
      sumber: 'Rf + (βL × ERP) + Size + Specific Risk',
    },
    {
      parameter: 'Cost of Debt Pre-Tax',
      simbol: 'Kd',
      nilaiDisplay: formatIdPct(waccB.costOfDebtPreTax, 2),
      sumber: `SEKI / Sumber Kd (${costOfCapital.kdSource})`,
    },
    {
      parameter: 'Tarif PPh Badan (Tax Shield)',
      simbol: 'T',
      nilaiDisplay: formatIdPct(costOfCapital.corporateTaxRatePct, 2),
      sumber: 'UU PPh / UU HPP',
    },
    {
      parameter: 'Cost of Debt After-Tax',
      simbol: 'Kd(1-T)',
      nilaiDisplay: formatIdPct(waccB.costOfDebtAfterTaxKd, 2),
      sumber: 'Kd × (1 - T)',
    },
    {
      parameter: 'Bobot Struktur Modal (Ekuitas / Utang)',
      simbol: 'We / Wd',
      nilaiDisplay: `${formatIdPct(waccB.weightEquityWe * 100, 2)} / ${formatIdPct(waccB.weightDebtWd * 100, 2)}`,
      sumber: 'Struktur Modal Efektif',
    },
    {
      parameter: 'Weighted Average Cost of Capital (WACC)',
      simbol: 'WACC',
      nilaiDisplay: formatIdPct(waccB.wacc, 2),
      sumber: '(We × Ke) + (Wd × Kd × (1 - T))',
    },
  ];

  // ---- Lampiran IV.B: DLOC ----
  const dlocSummary = {
    applied: wf.applyDloc && wf.step2DlocPctApplied > 0,
    jenisDloc: stage4Bundle.dlocResult.jenisDloc,
    profil: `${stage4Bundle.effectiveJenisPerusahaan} · ${stage4Bundle.effectiveSahamYangDinilai} · ${stage4Bundle.effectivePengendalian}`,
    rangeDisplay: `${formatIdPct(stage4Bundle.dlocResult.rangeMinPct, 0)} – ${formatIdPct(stage4Bundle.dlocResult.rangeMaxPct, 0)}`,
    totalScore: stage4Bundle.dlocResult.totalScore,
    maxScore: stage4Bundle.dlocResult.maxScore,
    computedPct: stage4Bundle.dlocResult.nilaiDlocFinalPct,
    appliedPct: wf.applyDloc ? wf.step2DlocPctApplied : 0,
    isManualOverride: stage4Bundle.resolvedConfig.useManualDiscountOverride,
    factors: stage4Bundle.resolvedConfig.dlocFactors.map((f) => ({
      no: f.no,
      faktor: f.faktor,
      kondisi: f.hubunganPerusahaan,
      pilihan: f.selectedLabel,
      skor: f.score,
    })),
  };

  // ---- Lampiran IV.C: DLOM ----
  const dlomSummary = {
    applied: wf.applyDlom && wf.step3DlomPctApplied > 0,
    jenisDlom: stage4Bundle.dlomResult.jenisDlom,
    kodeGrid: stage4Bundle.dlomResult.benchmark.kodeGrid,
    kodeMnemonic: stage4Bundle.dlomResult.benchmark.kodeMnemonic,
    rangeDisplay: `${formatIdPct(stage4Bundle.dlomResult.rangeMinPct, 0)} – ${formatIdPct(stage4Bundle.dlomResult.rangeMaxPct, 0)}`,
    totalScore: stage4Bundle.dlomResult.totalScore,
    maxScore: stage4Bundle.dlomResult.maxScore,
    computedPct: stage4Bundle.dlomResult.nilaiDlomFinalPct,
    appliedPct: wf.applyDlom ? wf.step3DlomPctApplied : 0,
    isManualOverride: stage4Bundle.resolvedConfig.useManualDiscountOverride,
    factors: stage4Bundle.resolvedConfig.dlomFactors.map((f) => ({
      no: f.no,
      faktor: f.faktor,
      kondisi: f.kondisiPerusahaan,
      pilihan: f.selectedLabel,
      skor: f.score,
    })),
  };

  // ---- BAGIAN V — Perbandingan Nilai + Rincian Tahap 5 (Termasuk Tabel Lapisan Progresif) ----
  let nilaiWajibPajak = Math.round(taxResult.totalAcquisitionCost);
  let wpBasisLabel = 'Total Nilai Buku / Dasar Perolehan (Tahap 5)';

  if (admin.bagianVComparisonBasis === 'reported_tx_stage5') {
    nilaiWajibPajak = Math.round(taxResult.reportedTransactionValue);
    wpBasisLabel = 'Nilai Transaksi Dilaporkan Wajib Pajak (Tahap 5)';
  } else if (
    admin.bagianVComparisonBasis === 'custom' &&
    typeof admin.customWpComparisonValueRp === 'number' &&
    Number.isFinite(admin.customWpComparisonValueRp)
  ) {
    nilaiWajibPajak = Math.round(admin.customWpComparisonValueRp);
    wpBasisLabel = 'Nilai Menurut Wajib Pajak (Input Manual Penilai)';
  }

  const nilaiPenilaiPajak = rawTransferredValue;
  const selisihNilai = nilaiPenilaiPajak - nilaiWajibPajak;

  const isGrossRegime =
    project.stage5.inputs.taxpayerCategory === 'saham_bursa_final' ||
    project.stage5.inputs.taxpayerCategory === 'wpln_pasal_26';
  const dppAmount = isGrossRegime
    ? Math.round(taxResult.fairMarketValueTransferred)
    : Math.round(Math.max(0, taxResult.capitalGainBasedOnFmv));
  const taxSubjectShortLabel = resolveTaxSubjectShortLabel(project);
  const regimeShortLabel = resolveRegimeShortLabel(project);
  const dppDescription = isGrossRegime
    ? `Nilai bruto pengalihan ${formatIdInt(taxResult.ownershipTransferredPct > 0 ? project.stage5.inputs.sharesTransferred : sharesTransferred)} lembar saham (${formatIdPct(taxResult.ownershipTransferredPct, 2)}) ${project.metadata.companyName} oleh ${taxSubjectShortLabel} (${project.metadata.taxpayerName || 'Wajib Pajak'}).`
    : `Keuntungan pengalihan ${formatIdInt(project.stage5.inputs.sharesTransferred)} lembar saham (${formatIdPct(taxResult.ownershipTransferredPct, 2)}) ${project.metadata.companyName} untuk ${taxSubjectShortLabel} (${project.metadata.taxpayerName || 'Wajib Pajak'}).`;

  return {
    admin,
    selectedApproach,
    bagianI,
    bagianII: {
      leadText:
        'Pendekatan Penilaian ditentukan berdasarkan objek Penilaian, kategori dan kondisi terkait objek Penilaian, serta ketersediaan data yang relevan terkait objek Penilaian.',
      groups,
      selectedCategoryLabel: activeCatLabel,
      selectedConditionLabel: activeCondLabel,
      selectedApproach,
      recommendedApproach: se2Summary.recommendedApproach,
    },
    bagianIII: {
      objekPenilaian: `${ownershipPctStr} Saham`,
      kategoriLabel: activeCatLabel,
      kondisiLabel: activeCondLabel,
      rows: bagianIIIRows,
      completionPct: se2Summary.completionPct,
      checkedCount: se2Summary.checkedCount,
      totalItems: se2Summary.totalItems,
      analystNotes: se2Summary.notes,
    },
    bagianIV: {
      tanggalPenilaian: project.stage6.valuationDate || project.metadata.transactionDate || '-',
      pendekatan: selectedApproach,
      sumberDataLines,
      metodePenilaianText,
      asumsiPembatasLines,
      calculationRows,
      rawTransferredValue,
      ownershipPct,
      sharesTransferred,
      totalShares,
      isFloorSptActive: wf.isFloorSptActive,
      floorValuePerShare: wf.floorValuePerShare,
      waccBasisYear: refYear,
      waccLines,
      hamadaFormula: costOfCapital.hamadaFormulaString,
      dlocSummary,
      dlomSummary,
    },
    bagianV: {
      uraianObjek: `Nilai Pasar ${ownershipPctStr} Saham ${project.metadata.companyName} (${formatIdInt(sharesTransferred)} Lembar)`,
      wpBasisLabel,
      nilaiWajibPajak,
      nilaiPenilaiPajak,
      selisihNilai,
      stage5Summary: {
        sharesTransferred: project.stage5.inputs.sharesTransferred,
        ownershipPct: taxResult.ownershipTransferredPct,
        companyName: project.metadata.companyName,
        taxpayerName: project.metadata.taxpayerName || 'Wajib Pajak',
        taxSubjectShortLabel,
        isGrossRegime,
        dppAmount,
        dppDescription,
        nilaiBukuTotal: taxResult.totalAcquisitionCost,
        nilaiBukuPerLembar: taxResult.acquisitionCostPerShareUsed,
        nilaiWajarTotal: taxResult.fairMarketValueTransferred,
        nilaiWajarPerLembar: taxResult.fairValuePerShareUsed,
        capitalGainFmv: taxResult.capitalGainBasedOnFmv,
        gainPerLembar: taxResult.gainPerShareBasedOnFmv,
        regimPph: taxResult.taxRuleReference,
        regimeShortLabel,
        taxRegimeExplanation: taxResult.taxRegimeExplanation,
        tarifEfektifPct: taxResult.effectiveTaxRatePct,
        potensiPphTerutang: taxResult.estimatedPphBasedOnFmv,
        bracketsProgressionFmv: taxResult.bracketsProgressionFmv ?? [],
      },
    },
  };
}
