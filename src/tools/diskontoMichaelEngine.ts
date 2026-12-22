import {
  DISKONTO_ERP,
  DISKONTO_IDN_PEERS,
  DISKONTO_IDN_SNAP,
  DISKONTO_IMF,
  DISKONTO_INDUSTRIES,
  DISKONTO_SEKI,
  DISKONTO_SNAP_DATE,
  DISKONTO_SUN,
  DISKONTO_SUN_DAILY,
  DISKONTO_WB,
  DiskontoErpSnapshot,
  DiskontoIndustryRow,
} from '../data/diskontoMichaelData';
import {
  DiskontoMichaelBasis,
  DiskontoMichaelConfig,
  DiskontoMichaelCrpBasis,
  DiskontoMichaelGrowthMode,
  DiskontoMichaelWaraItem,
} from '../types/valuation';

export const DISKONTO_FIN_INDUSTRIES = [
  'Bank (Money Center)',
  'Banks (Regional)',
  'Brokerage & Investment Banking',
  'Financial Svcs. (Non-bank & Insurance)',
  'Insurance (General)',
  'Insurance (Life)',
  'Insurance (Prop/Cas.)',
  'Reinsurance',
] as const;

export const DISKONTO_FINITE_INDUSTRIES = [
  'Coal & Related Energy',
  'Metals & Mining',
  'Precious Metals',
  'Oil/Gas (Production and Exploration)',
  'Oil/Gas (Integrated)',
] as const;

export const DISKONTO_IDN_MIN = {
  bulan: 36,
  diam: 0.15,
  de: 5,
} as const;

export const DISKONTO_ELIGIBILITY_RULES = {
  minPeers: 5,
  maxSpreadRatio: 1.0, // <= 100%
  maxAvgZeroMonths: 0.1, // <= 10%
} as const;

export const DEFAULT_DISKONTO_WARA_ITEMS: DiskontoMichaelWaraItem[] = [
  { label: 'Modal Kerja Bersih', value: 20, ratePct: 8.5 },
  { label: 'Aset Tetap Operasional', value: 55, ratePct: 10.5 },
  { label: 'Aset Takberwujud & Goodwill', value: 25, ratePct: 15.0 },
];

export function getDefaultDiskontoMichaelConfig(): DiskontoMichaelConfig {
  return {
    basis: 'auto',
    crpBasis: 'crp',
    dsExcluded: true,
    growthMode: 'mod',
    peerOverrides: {},
    srpPct: 0,
    srpReason: '',
    waraItems: DEFAULT_DISKONTO_WARA_ITEMS.map((item) => ({ ...item })),
  };
}

// --- Pure functions ported directly from Diskonto v0.9.5 calc.js ---

export function tarif(year: number): number {
  return year >= 2020 ? 22 : year >= 2010 ? 25 : 28;
}

export function lever(bu: number, taxPct: number, de: number): number {
  return bu * (1 + (1 - taxPct / 100) * de);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((x, y) => x + y, 0) / values.length;
}

export function fisher(rPct: number, toInfPct: number, fromInfPct: number): number {
  return (((1 + rPct / 100) * (1 + toInfPct / 100)) / (1 + fromInfPct / 100) - 1) * 100;
}

export interface DiskontoRatesInput {
  rfRaw: number;
  ds: number;
  bu: number;
  de: number;
  tLever: number;
  tShield: number;
  erp: number;
  crp: number;
  crpMode?: 'add' | 'beta';
  srp: number;
  kd: number;
}

export interface DiskontoRatesOutput {
  rf: number;
  bl: number;
  ke: number;
  wd: number;
  we: number;
  kdn: number;
  wacc: number;
}

export function rates(s: DiskontoRatesInput): DiskontoRatesOutput {
  const rf = s.rfRaw - s.ds;
  const bl = lever(s.bu, s.tLever, s.de);
  const crpInBeta = s.crpMode === 'beta';
  const ke = rf + bl * (s.erp + (crpInBeta ? s.crp : 0)) + (crpInBeta ? 0 : s.crp) + s.srp;
  const wd = s.de / (1 + s.de);
  const we = 1 - wd;
  const kdn = s.kd * (1 - s.tShield / 100);
  const wacc = wd * kdn + we * ke;
  return { rf, bl, ke, wd, we, kdn, wacc };
}

export function range(
  s: DiskontoRatesInput,
  bus: number[],
  key: 'ke' | 'wacc' | 'bl'
): [number, number] {
  if (bus.length === 0) return [0, 0];
  const vals = bus.map((bu) => rates({ ...s, bu })[key]);
  return [Math.min(...vals), Math.max(...vals)];
}

export interface DiskontoWaraOutput {
  weights: number[];
  totalPct: number;
}

export function wara(items: Array<{ v: number; r: number }>): DiskontoWaraOutput | null {
  const totalValue = items.reduce((acc, item) => acc + Math.max(0, item.v), 0);
  if (!(totalValue > 0)) return null;
  const weights = items.map((item) => Math.max(0, item.v) / totalValue);
  const totalPct = items.reduce((acc, item, idx) => acc + weights[idx] * item.r, 0);
  return { weights, totalPct };
}

export interface DiskontoGrowthInput {
  inf: number;
  gdpR: number;
  sec10: number;
  sec5: number;
  hist: number | null;
  exp5: number | null;
  fund: number | null;
  rf: number;
  gM: DiskontoMichaelGrowthMode;
  hl?: string;
}

export interface DiskontoGrowthCandidate {
  label: string;
  valuePct: number;
}

export interface DiskontoGrowthOutput {
  cand: DiskontoGrowthCandidate[];
  pendek: number;
  min: number;
  max: number;
  gdpN: number;
  secN: number;
  atas: number;
  kons: number;
  mod: number;
  pilih: number;
}

export function growth(p: DiskontoGrowthInput): DiskontoGrowthOutput {
  const nom = (r: number) => ((1 + r / 100) * (1 + p.inf / 100) - 1) * 100;
  const rawCand: Array<[string, number | null]> = [
    ['Sektor Indonesia: rata-rata riil 5 tahun + inflasi', nom(p.sec5)],
    [p.hl || 'Damodaran: CAGR pendapatan 5 tahun, pasar berkembang', p.hist],
    ['Damodaran: ekspektasi pendapatan 5 tahun', p.exp5],
    ['Damodaran: pertumbuhan fundamental EBIT', p.fund],
  ];
  const cand: DiskontoGrowthCandidate[] = rawCand
    .filter((c): c is [string, number] => c[1] !== null && Number.isFinite(c[1]))
    .map(([label, valuePct]) => ({ label, valuePct }));

  const vals = cand.map((c) => c.valuePct);
  const med = vals.length > 0 ? median(vals) : nom(p.sec5);
  const pendek = Math.max(0, med);
  const gdpN = nom(p.gdpR);
  const secN = nom(p.sec10);
  const atas = Math.max(0, Math.min(gdpN, secN, p.rf));
  const dasar = [p.inf, atas];
  if (p.fund !== null && Number.isFinite(p.fund)) dasar.push(p.fund);
  const kons = Math.max(0, Math.min(...dasar));
  const mod = (kons + atas) / 2;
  const pilih = p.gM === 'kons' ? kons : p.gM === 'atas' ? atas : mod;

  return {
    cand,
    pendek,
    min: vals.length > 0 ? Math.min(...vals) : pendek,
    max: vals.length > 0 ? Math.max(...vals) : pendek,
    gdpN,
    secN,
    atas,
    kons,
    mod,
    pilih,
  };
}

// --- Pure peer BEI filtering & summary ported from Diskonto v0.9.5 idn.js ---

export interface DiskontoIdnPeerRow {
  ticker: string;
  beta: number | null;
  months: number | null;
  zeroMonthRatio: number; // 0..1
  de: number | null;
  revCagrPct: number | null;
  status: 'ok' | 'kosong';
  on: boolean;
  rejectReason: string;
  unleveredBeta: number | null;
  snapshotDate: string;
}

export interface DiskontoIdnSummary {
  n: number;
  usedTickers: string[];
  bu: number | null;
  q1: number | null;
  q3: number | null;
  spread: number | null;
  de: number | null;
  z: number | null;
  g: number | null;
}

export interface DiskontoIdnEligibility {
  eligible: boolean;
  minPeersOk: boolean;
  spreadOk: boolean;
  zeroMonthsOk: boolean;
  reasons: string[];
}

export function why(r: Pick<DiskontoIdnPeerRow, 'status' | 'beta' | 'months' | 'zeroMonthRatio' | 'de'>, isFin: boolean): string {
  if (r.status === 'kosong' || r.beta === null) return 'Data tidak tersedia';
  if (r.months !== null && r.months < DISKONTO_IDN_MIN.bulan) return 'Riwayat harga kurang dari 36 bulan';
  if (r.zeroMonthRatio > DISKONTO_IDN_MIN.diam) return 'Saham jarang bergerak';
  if (r.beta <= 0) return 'Beta tidak positif';
  if (r.de === null && !isFin) return 'Data utang tidak tersedia';
  if (r.de !== null && r.de > DISKONTO_IDN_MIN.de) return 'D/E di atas 5 kali';
  return '';
}

export function quantile(arr: number[], p: number): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  const f = Math.floor(i);
  return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (i - f);
}

export function buildIdnPeerRows(
  industryEn: string,
  referenceYear: number,
  taxPct: number,
  isFin: boolean,
  peerOverrides: Record<string, boolean> = {}
): DiskontoIdnPeerRow[] {
  const tickers = DISKONTO_IDN_PEERS[industryEn] ?? [];
  const prefer2026 = referenceYear >= 2026;

  return tickers.map((ticker) => {
    const snap = DISKONTO_IDN_SNAP[ticker];
    const triple = snap ? (prefer2026 ? snap.b ?? snap.a : snap.a ?? snap.b) : null;
    const snapshotDate = snap
      ? prefer2026
        ? snap.b
          ? '2026-12-20'
          : '2025-12-31'
        : snap.a
          ? '2025-12-31'
          : '2026-12-20'
      : '-';

    const beta = triple ? triple[0] : null;
    const zeroMonthRatio = triple ? triple[1] / 100 : 0;
    const de = triple ? triple[2] : null;
    const status: 'ok' | 'kosong' = triple ? 'ok' : 'kosong';
    const rejectReason = why({ status, beta, months: null, zeroMonthRatio, de }, isFin);
    const defaultOn = rejectReason === '';
    const on = peerOverrides[ticker] !== undefined ? peerOverrides[ticker] : defaultOn;
    const unleveredBeta =
      beta !== null && beta > 0 && (de !== null || isFin)
        ? beta / (1 + (1 - taxPct / 100) * (de ?? 0))
        : null;

    return {
      ticker,
      beta,
      months: null,
      zeroMonthRatio,
      de,
      revCagrPct: snap?.g ?? null,
      status,
      on,
      rejectReason,
      unleveredBeta,
      snapshotDate,
    };
  });
}

export function summary(
  rows: DiskontoIdnPeerRow[],
  taxPct: number,
  isFin: boolean
): DiskontoIdnSummary {
  const use = rows.filter((r) => r.on && !why(r, isFin));
  if (use.length === 0) {
    return {
      n: 0,
      usedTickers: [],
      bu: null,
      q1: null,
      q3: null,
      spread: null,
      de: null,
      z: null,
      g: null,
    };
  }
  const buArr = use.map((r) => (r.beta as number) / (1 + (1 - taxPct / 100) * (r.de ?? 0)));
  const bm = quantile(buArr, 0.5);
  const q1 = quantile(buArr, 0.25);
  const q3 = quantile(buArr, 0.75);
  const spread = bm > 0 ? (q3 - q1) / bm : null;
  const deMed = quantile(
    use.map((r) => r.de ?? 0),
    0.5
  );
  const avgZ = use.reduce((acc, r) => acc + r.zeroMonthRatio, 0) / use.length;
  const gs = use
    .map((r) => r.revCagrPct)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  return {
    n: use.length,
    usedTickers: use.map((r) => r.ticker),
    bu: bm,
    q1,
    q3,
    spread,
    de: deMed,
    z: avgZ,
    g: gs.length >= 3 ? quantile(gs, 0.5) : null,
  };
}

export function evaluateIdnEligibility(sum: DiskontoIdnSummary): DiskontoIdnEligibility {
  const minPeersOk = sum.n >= DISKONTO_ELIGIBILITY_RULES.minPeers;
  const spreadOk =
    sum.spread !== null &&
    Number.isFinite(sum.spread) &&
    sum.spread <= DISKONTO_ELIGIBILITY_RULES.maxSpreadRatio;
  const zeroMonthsOk =
    sum.z !== null &&
    Number.isFinite(sum.z) &&
    sum.z <= DISKONTO_ELIGIBILITY_RULES.maxAvgZeroMonths;

  const reasons: string[] = [];
  if (!minPeersOk) {
    reasons.push(`Jumlah emiten layak ${sum.n} (< minimal ${DISKONTO_ELIGIBILITY_RULES.minPeers} emiten).`);
  }
  if (!spreadOk) {
    reasons.push(
      sum.spread !== null
        ? `Sebaran kuartil βU ${(sum.spread * 100).toFixed(1)}% (> batas 100%).`
        : 'Sebaran kuartil βU belum dapat dihitung.'
    );
  }
  if (!zeroMonthsOk) {
    reasons.push(
      sum.z !== null
        ? `Rata-rata bulan tanpa gerak ${(sum.z * 100).toFixed(1)}% (> batas 10%).`
        : 'Likuiditas perdagangan belum dapat dihitung.'
    );
  }

  return {
    eligible: minPeersOk && spreadOk && zeroMonthsOk,
    minPeersOk,
    spreadOk,
    zeroMonthsOk,
    reasons,
  };
}

// --- Snapshot Lookup Helpers ---

export function findDiskontoIndustry(damodaranSector?: string): DiskontoIndustryRow {
  const fallback =
    DISKONTO_INDUSTRIES.find((i) => i.en === 'Total Market (without financials)') ??
    DISKONTO_INDUSTRIES[0];
  if (!damodaranSector) return fallback;

  const target = damodaranSector.trim().toLowerCase();
  const exact = DISKONTO_INDUSTRIES.find((i) => i.en.toLowerCase() === target);
  if (exact) return exact;

  const normalized = target.replace(/[^a-z0-9]+/g, ' ').trim();
  const fuzzy = DISKONTO_INDUSTRIES.find(
    (i) => i.en.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === normalized
  );
  if (fuzzy) return fuzzy;

  const partial = DISKONTO_INDUSTRIES.find(
    (i) => i.en.toLowerCase().includes(target) || target.includes(i.en.toLowerCase())
  );
  return partial ?? fallback;
}

function lookupSunForYear(referenceYear: number, fallbackRfPct?: number): { value: number; dateKey: string } {
  const dailyKeys = Object.keys(DISKONTO_SUN_DAILY)
    .filter((k) => Number(k.slice(0, 4)) <= referenceYear)
    .sort();
  const matchingDaily = dailyKeys.filter((k) => Number(k.slice(0, 4)) === referenceYear);
  if (matchingDaily.length > 0) {
    const key = matchingDaily[matchingDaily.length - 1];
    return { value: DISKONTO_SUN_DAILY[key], dateKey: key };
  }

  const monthlyKeys = Object.keys(DISKONTO_SUN)
    .filter((k) => Number(k.slice(0, 4)) <= referenceYear)
    .sort();
  if (monthlyKeys.length > 0) {
    const key = monthlyKeys[monthlyKeys.length - 1];
    return { value: DISKONTO_SUN[key], dateKey: key };
  }

  if (dailyKeys.length > 0) {
    const key = dailyKeys[dailyKeys.length - 1];
    return { value: DISKONTO_SUN_DAILY[key], dateKey: key };
  }
  return { value: fallbackRfPct ?? 6.8, dateKey: String(referenceYear) };
}

function lookupErpForYear(referenceYear: number): { entry: DiskontoErpSnapshot; dateKey: string } {
  const keys = Object.keys(DISKONTO_ERP).sort();
  const cutoff = `${referenceYear}-12`;
  const eligible = keys.filter((k) => k <= cutoff);
  const key = eligible.length > 0 ? eligible[eligible.length - 1] : keys[0];
  return { entry: DISKONTO_ERP[key], dateKey: key };
}

function lookupSekiIdrForYear(
  referenceYear: number,
  fallbackKdPct?: number
): { kmk: number; ki: number; dateKey: string } {
  const keys = Object.keys(DISKONTO_SEKI.IDR).sort();
  const cutoff = `${referenceYear}-12`;
  const eligible = keys.filter((k) => k <= cutoff);
  const key = eligible.length > 0 ? eligible[eligible.length - 1] : keys[0];
  const pair = DISKONTO_SEKI.IDR[key];
  if (pair) {
    return { kmk: pair[0], ki: pair[1], dateKey: key };
  }
  const fb = fallbackKdPct ?? 8.5;
  return { kmk: fb, ki: fb, dateKey: String(referenceYear) };
}

function lookupIndustryBetaEdition(
  ind: DiskontoIndustryRow,
  referenceYear: number
): { editionYear: number; bu: number; de: number } {
  // Damodaran January Y+1 edition reflects end-of-year Y
  const preferredYear = Math.min(2026, Math.max(2022, referenceYear + 1));
  if (ind.b[preferredYear]) {
    return { editionYear: preferredYear, ...ind.b[preferredYear] };
  }
  const available = Object.keys(ind.b)
    .map(Number)
    .sort((a, b) => b - a);
  const closest =
    available.find((y) => y <= preferredYear) ?? available[0] ?? 2026;
  const row = ind.b[closest] ?? { bu: 0.9, de: 0.33 };
  return { editionYear: closest, ...row };
}

function averageWbWindow(series: Record<number, number>, endYear: number, windowYears: number): number {
  const years = Object.keys(series)
    .map(Number)
    .filter((y) => y <= endYear)
    .sort((a, b) => b - a)
    .slice(0, windowYears);
  if (years.length === 0) {
    const all = Object.values(series);
    return mean(all);
  }
  return mean(years.map((y) => series[y]));
}

// --- Full Diskonto Michael Orchestrator ---

export interface DiskontoSensitivityGrid {
  buValues: number[];
  rfValues: number[];
  keMatrix: number[][];
  waccMatrix: number[][];
}

export interface DiskontoMichaelResult {
  snapshotDate: string;
  referenceYear: number;
  valuationYear: number;
  industry: DiskontoIndustryRow;
  isFinancialIndustry: boolean;
  isFiniteResourceIndustry: boolean;
  // Config resolved
  config: DiskontoMichaelConfig;
  effectiveBasis: 'dam' | 'idn';
  effectiveBasisLabel: string;
  // Market snapshot
  sunRawPct: number;
  sunDateKey: string;
  erpDateKey: string;
  erpSnapshot: DiskontoErpSnapshot;
  dsAppliedPct: number;
  rfEffectivePct: number;
  matureErpPct: number;
  crpAppliedPct: number;
  sekiDateKey: string;
  sekiKmkPct: number;
  sekiKiPct: number;
  kdPreTaxPct: number;
  taxRatePct: number;
  // Damodaran vs BEI comparison
  damEditionYear: number;
  damBu: number;
  damDe: number;
  damRates: DiskontoRatesOutput;
  idnPeers: DiskontoIdnPeerRow[];
  idnSummary: DiskontoIdnSummary;
  idnEligibility: DiskontoIdnEligibility;
  idnRates: DiskontoRatesOutput | null;
  // Active chosen parameters & rates (exact + 2-decimal aligned for Stage 4 parity)
  activeBu: number;
  activeDe: number;
  activeRatesExact: DiskontoRatesOutput;
  /** 2-decimal-aligned rates that match Stage 4 calculateWACC 100% identically */
  aligned: {
    rfPct: number;
    matureErpPct: number;
    crpPct: number;
    srpPct: number;
    bu: number;
    deRatio: number;
    dePct: number;
    bl: number;
    kePct: number;
    kdPreTaxPct: number;
    kdAfterTaxPct: number;
    wdPct: number;
    wePct: number;
    waccPct: number;
  };
  // Growth
  growthResult: DiskontoGrowthOutput;
  // WARA
  waraResult: DiskontoWaraOutput | null;
  waraDiffVsWaccPct: number | null;
  // Sensitivity βU × Rf
  sensitivity: DiskontoSensitivityGrid;
}

export function computeDiskontoMichael(params: {
  damodaranSector?: string;
  referenceYear: number;
  valuationYear: number;
  config?: Partial<DiskontoMichaelConfig>;
  corporateTaxRatePct?: number;
  fallbackRfPct?: number;
  fallbackKdPct?: number;
}): DiskontoMichaelResult {
  const {
    damodaranSector,
    referenceYear,
    valuationYear,
    corporateTaxRatePct,
    fallbackRfPct,
    fallbackKdPct,
  } = params;

  const baseCfg = getDefaultDiskontoMichaelConfig();
  const cfg: DiskontoMichaelConfig = {
    ...baseCfg,
    ...(params.config ?? {}),
    peerOverrides: { ...(params.config?.peerOverrides ?? {}) },
    waraItems:
      params.config?.waraItems && params.config.waraItems.length > 0
        ? params.config.waraItems
        : baseCfg.waraItems,
  };

  const industry = findDiskontoIndustry(damodaranSector);
  const isFinancialIndustry = (DISKONTO_FIN_INDUSTRIES as readonly string[]).includes(industry.en);
  const isFiniteResourceIndustry = (DISKONTO_FINITE_INDUSTRIES as readonly string[]).includes(industry.en);

  const taxRatePct = Number(
    Math.max(0, Math.min(50, corporateTaxRatePct ?? tarif(valuationYear))).toFixed(2)
  );

  // Market data lookups anchored on referenceYear (T-1)
  const sunLookup = lookupSunForYear(referenceYear, fallbackRfPct);
  const erpLookup = lookupErpForYear(referenceYear);
  const sekiLookup = lookupSekiIdrForYear(referenceYear, fallbackKdPct);

  const sunRawPct = sunLookup.value;
  const erpSnapshot = erpLookup.entry;
  const dsAppliedPct = cfg.dsExcluded ? erpSnapshot.ds : 0;
  const rfEffectivePct = sunRawPct - dsAppliedPct;
  const matureErpPct = erpSnapshot.matureErp;
  const crpAppliedPct = cfg.crpBasis === 'ds' ? erpSnapshot.ds : erpSnapshot.crp;
  const srpPct = Math.max(0, Number.isFinite(cfg.srpPct) ? cfg.srpPct : 0);
  const kdPreTaxPct = sekiLookup.ki;

  // Damodaran industry beta & D/E
  const damEdition = lookupIndustryBetaEdition(industry, referenceYear);
  const damBu = damEdition.bu;
  const damDe = damEdition.de;

  // BEI peers & eligibility
  const idnPeers = buildIdnPeerRows(
    industry.en,
    referenceYear,
    taxRatePct,
    isFinancialIndustry,
    cfg.peerOverrides
  );
  const idnSummary = summary(idnPeers, taxRatePct, isFinancialIndustry);
  const idnEligibility = evaluateIdnEligibility(idnSummary);

  // Compute rates for Damodaran and BEI
  const damRates = rates({
    rfRaw: sunRawPct,
    ds: dsAppliedPct,
    bu: damBu,
    de: damDe,
    tLever: taxRatePct,
    tShield: taxRatePct,
    erp: matureErpPct,
    crp: crpAppliedPct,
    crpMode: 'add',
    srp: srpPct,
    kd: kdPreTaxPct,
  });

  const idnRates =
    idnSummary.n > 0 && idnSummary.bu !== null && idnSummary.de !== null
      ? rates({
          rfRaw: sunRawPct,
          ds: dsAppliedPct,
          bu: idnSummary.bu,
          de: idnSummary.de,
          tLever: taxRatePct,
          tShield: taxRatePct,
          erp: matureErpPct,
          crp: crpAppliedPct,
          crpMode: 'add',
          srp: srpPct,
          kd: kdPreTaxPct,
        })
      : null;

  // Resolve effective basis
  let effectiveBasis: 'dam' | 'idn' = 'dam';
  if (cfg.basis === 'idn') {
    effectiveBasis = idnRates ? 'idn' : 'dam';
  } else if (cfg.basis === 'auto') {
    effectiveBasis = idnEligibility.eligible && idnRates ? 'idn' : 'dam';
  } else {
    effectiveBasis = 'dam';
  }

  const effectiveBasisLabel =
    effectiveBasis === 'idn'
      ? `Emiten BEI (${idnSummary.n} pembanding layak)`
      : `Damodaran Pasar Berkembang (Edisi ${damEdition.editionYear}, n=${industry.n})`;

  const activeBu = effectiveBasis === 'idn' && idnSummary.bu !== null ? idnSummary.bu : damBu;
  const activeDe = effectiveBasis === 'idn' && idnSummary.de !== null ? idnSummary.de : damDe;
  const activeRatesExact = effectiveBasis === 'idn' && idnRates ? idnRates : damRates;

  // 2-decimal aligned values so Stage 2 and Stage 4 calculateWACC produce 100.00% identical Ke & WACC
  const alignedRfPct = Number(rfEffectivePct.toFixed(2));
  const alignedMatureErpPct = Number(matureErpPct.toFixed(2));
  const alignedCrpPct = Number(crpAppliedPct.toFixed(2));
  const alignedSrpPct = Number(srpPct.toFixed(2));
  const alignedBu = Number(activeBu.toFixed(3));
  const alignedBl = Number(activeRatesExact.bl.toFixed(2));
  const alignedKdPreTaxPct = Number(kdPreTaxPct.toFixed(2));
  const alignedWdPct = isFinancialIndustry
    ? 0
    : Number((activeRatesExact.wd * 100).toFixed(2));
  const alignedWePct = Number((100 - alignedWdPct).toFixed(2));
  const alignedKePct = Number(
    (
      alignedRfPct +
      alignedBl * alignedMatureErpPct +
      alignedCrpPct +
      alignedSrpPct
    ).toFixed(2)
  );
  const alignedKdAfterTaxPct = Number(
    (alignedKdPreTaxPct * (1 - taxRatePct / 100)).toFixed(2)
  );
  const alignedWaccPct = isFinancialIndustry
    ? alignedKePct
    : Number(
        (
          (alignedWePct / 100) * alignedKePct +
          (alignedWdPct / 100) * alignedKdAfterTaxPct
        ).toFixed(2)
      );

  // Growth calculation
  const wbEndYear = Math.min(2025, referenceYear);
  const sectorKey = industry.sek === 'T' ? 'GDP' : industry.sek;
  const secSeries = DISKONTO_WB[sectorKey];
  const sec10 = averageWbWindow(secSeries, wbEndYear, 10);
  const sec5 = averageWbWindow(secSeries, wbEndYear, 5);
  const infLongTerm =
    DISKONTO_IMF.INF.IDN[valuationYear + 4] ??
    DISKONTO_IMF.INF.IDN[2030] ??
    DISKONTO_WB.CPI[wbEndYear] ??
    2.5;
  const gdpRealLongTerm =
    DISKONTO_IMF.GDP.IDN[valuationYear + 4] ??
    DISKONTO_IMF.GDP.IDN[2030] ??
    averageWbWindow(DISKONTO_WB.GDP, wbEndYear, 10);

  const histGrowthPct =
    effectiveBasis === 'idn' && idnSummary.g !== null
      ? idnSummary.g
      : industry.hist !== null
        ? industry.hist * 100
        : null;
  const histLabel =
    effectiveBasis === 'idn' && idnSummary.g !== null
      ? 'Emiten BEI: median CAGR pendapatan pembanding'
      : 'Damodaran: CAGR pendapatan 5 tahun, pasar berkembang';

  const growthResult = growth({
    inf: infLongTerm,
    gdpR: gdpRealLongTerm,
    sec10,
    sec5,
    hist: histGrowthPct,
    exp5: industry.exp5 !== null ? industry.exp5 * 100 : null,
    fund: industry.fund !== null ? industry.fund * 100 : null,
    rf: alignedRfPct,
    gM: cfg.growthMode,
    hl: histLabel,
  });

  // WARA calculation
  const waraItems = cfg.waraItems ?? DEFAULT_DISKONTO_WARA_ITEMS;
  const waraResult = wara(waraItems.map((item) => ({ v: item.value, r: item.ratePct })));
  const waraDiffVsWaccPct =
    waraResult !== null ? Number((waraResult.totalPct - alignedWaccPct).toFixed(2)) : null;

  // Sensitivity matrix βU × Rf (5 x 5)
  const buSteps = [-0.2, -0.1, 0, 0.1, 0.2].map((d) =>
    Number(Math.max(0.1, activeBu + d).toFixed(2))
  );
  const rfSteps = [-1.0, -0.5, 0, 0.5, 1.0].map((d) =>
    Number(Math.max(1.0, alignedRfPct + d).toFixed(2))
  );

  const keMatrix: number[][] = [];
  const waccMatrix: number[][] = [];
  for (const buVal of buSteps) {
    const keRow: number[] = [];
    const waccRow: number[] = [];
    for (const rfVal of rfSteps) {
      const rOut = rates({
        rfRaw: rfVal,
        ds: 0,
        bu: buVal,
        de: isFinancialIndustry ? 0 : activeDe,
        tLever: taxRatePct,
        tShield: taxRatePct,
        erp: alignedMatureErpPct,
        crp: alignedCrpPct,
        crpMode: 'add',
        srp: alignedSrpPct,
        kd: alignedKdPreTaxPct,
      });
      keRow.push(Number(rOut.ke.toFixed(2)));
      waccRow.push(Number((isFinancialIndustry ? rOut.ke : rOut.wacc).toFixed(2)));
    }
    keMatrix.push(keRow);
    waccMatrix.push(waccRow);
  }

  return {
    snapshotDate: DISKONTO_SNAP_DATE,
    referenceYear,
    valuationYear,
    industry,
    isFinancialIndustry,
    isFiniteResourceIndustry,
    config: cfg,
    effectiveBasis,
    effectiveBasisLabel,
    sunRawPct,
    sunDateKey: sunLookup.dateKey,
    erpDateKey: erpLookup.dateKey,
    erpSnapshot,
    dsAppliedPct,
    rfEffectivePct,
    matureErpPct,
    crpAppliedPct,
    sekiDateKey: sekiLookup.dateKey,
    sekiKmkPct: sekiLookup.kmk,
    sekiKiPct: sekiLookup.ki,
    kdPreTaxPct,
    taxRatePct,
    damEditionYear: damEdition.editionYear,
    damBu,
    damDe,
    damRates,
    idnPeers,
    idnSummary,
    idnEligibility,
    idnRates,
    activeBu,
    activeDe,
    activeRatesExact,
    aligned: {
      rfPct: alignedRfPct,
      matureErpPct: alignedMatureErpPct,
      crpPct: alignedCrpPct,
      srpPct: alignedSrpPct,
      bu: alignedBu,
      deRatio: Number(activeDe.toFixed(3)),
      dePct: Number((activeDe * 100).toFixed(1)),
      bl: alignedBl,
      kePct: alignedKePct,
      kdPreTaxPct: alignedKdPreTaxPct,
      kdAfterTaxPct: alignedKdAfterTaxPct,
      wdPct: alignedWdPct,
      wePct: alignedWePct,
      waccPct: alignedWaccPct,
    },
    growthResult,
    waraResult,
    waraDiffVsWaccPct,
    sensitivity: {
      buValues: buSteps,
      rfValues: rfSteps,
      keMatrix,
      waccMatrix,
    },
  };
}
