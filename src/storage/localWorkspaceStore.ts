import { AgentChatMessage, AgentStageId, StageAgentReview } from '../types/agent';
import { SessionMetadata } from '../types/auth';
import {
  AhuBeneficialOwnerSummary,
  AhuLegalMetadata,
  AhuRelatedPartyBasis,
  AhuShareholderEntity,
  AhuTransactionData,
  KkpnAdminConfig,
  ValuationProject,
} from '../types/valuation';
import { generateId } from './crypto';
import {
  appendActivityLog,
  DEFAULT_ADMIN_USERNAME,
  getActiveSession,
  getUsers,
  updateSessionMetadata,
} from './localAuthStore';
import { lookupKluByCode } from '../data/kluDatabase';
import {
  DEFAULT_PMK79_JENIS_NILAI_CODE,
  DEFAULT_PMK79_PENGGUNAAN_HASIL_CODE,
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../data/pmk79Pasal5Data';
import { getDefaultSe2Classification, getSe2Condition } from '../data/se2Pj2026BusinessMatrix';

// Legacy v1 global keys (read-only for one-time per-owner migration; never shared with new users)
const LEGACY_PROJECTS_KEY = 'valuasipajak_projects_v1';
const LEGACY_AGENT_REVIEWS_KEY = 'valuasipajak_agent_reviews_v1';
const LEGACY_AGENT_CHAT_KEY = 'valuasipajak_agent_chat_v1';
const LEGACY_MIGRATED_IDS_KEY = 'valuasipajak_legacy_migrated_ids_v2';

// Scoped v2 per-user key prefixes
const PROJECTS_KEY_PREFIX = 'valuasipajak_projects_v2::';
const AGENT_REVIEWS_KEY_PREFIX = 'valuasipajak_agent_reviews_v2::';
const AGENT_CHAT_KEY_PREFIX = 'valuasipajak_agent_chat_v2::';
const ACTIVE_PROJECT_KEY_PREFIX = 'valuasipajak_active_project_v2::';

export type WorkspaceUserScope = Pick<SessionMetadata, 'userId' | 'username'> & {
  role?: SessionMetadata['role'];
};

export type ProjectAgentReviewsMap = Record<string, Partial<Record<AgentStageId, StageAgentReview>>>;
export type ProjectAgentChatMap = Record<string, AgentChatMessage[]>;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function resolveUserScope(scope?: WorkspaceUserScope | null): WorkspaceUserScope | null {
  if (scope && (scope.userId || scope.username)) {
    return scope;
  }
  const active = getActiveSession();
  if (active) {
    return { userId: active.userId, username: active.username, role: active.role };
  }
  return null;
}

export function getWorkspaceNamespaceId(scope: WorkspaceUserScope): string {
  const raw = (scope.userId || scope.username || '').trim().toLowerCase();
  if (!raw) {
    throw new Error('Identitas user aktif tidak ditemukan untuk isolasi workspace.');
  }
  return raw;
}

function getProjectsStorageKey(scope: WorkspaceUserScope): string {
  return `${PROJECTS_KEY_PREFIX}${getWorkspaceNamespaceId(scope)}`;
}

function getAgentReviewsStorageKey(scope: WorkspaceUserScope): string {
  return `${AGENT_REVIEWS_KEY_PREFIX}${getWorkspaceNamespaceId(scope)}`;
}

function getAgentChatStorageKey(scope: WorkspaceUserScope): string {
  return `${AGENT_CHAT_KEY_PREFIX}${getWorkspaceNamespaceId(scope)}`;
}

function getActiveProjectStorageKey(scope: WorkspaceUserScope): string {
  return `${ACTIVE_PROJECT_KEY_PREFIX}${getWorkspaceNamespaceId(scope)}`;
}

/**
 * Inisialisasi satu kali namespace v2 milik user yang sedang login.
 * - Akun baru yang belum pernah menyimpan data akan selalu memulai dengan array kosong (`[]`).
 * - Data legacy v1 (jika ada di browser sebelum pembaruan isolasi) HANYA dimigrasikan
 *   ke pemilik aslinya (`createdByUserId === scope.userId`, atau proyek yatim v1 ke akun `admin` default)
 *   dan tidak pernah dibagikan ke akun baru maupun diklaim dua kali.
 */
function ensureUserWorkspaceInitialized(scope: WorkspaceUserScope): void {
  const projectsKey = getProjectsStorageKey(scope);
  try {
    if (localStorage.getItem(projectsKey) !== null) {
      return;
    }
  } catch {
    return;
  }

  const legacyProjects = readJson<ValuationProject[]>(LEGACY_PROJECTS_KEY, []);
  if (legacyProjects.length === 0) {
    writeJson(projectsKey, []);
    return;
  }

  const migratedIds = new Set(readJson<string[]>(LEGACY_MIGRATED_IDS_KEY, []));
  const knownUserIds = new Set(getUsers().map((u) => u.id));
  const isDefaultAdmin = scope.username.trim().toLowerCase() === DEFAULT_ADMIN_USERNAME;

  const ownedLegacy = legacyProjects.filter((p) => {
    if (!p?.id || migratedIds.has(p.id)) return false;
    if (p.createdByUserId && p.createdByUserId === scope.userId) return true;
    // Orphaned legacy projects (e.g. from earlier sessions where userId changed or local-import) belong only to default admin
    if (isDefaultAdmin && (!p.createdByUserId || !knownUserIds.has(p.createdByUserId))) {
      return true;
    }
    return false;
  });

  if (ownedLegacy.length === 0) {
    writeJson(projectsKey, []);
    return;
  }

  const hydratedOwned = ownedLegacy.map(hydrateProject);
  writeJson(projectsKey, hydratedOwned);

  const legacyReviews = readJson<ProjectAgentReviewsMap>(LEGACY_AGENT_REVIEWS_KEY, {});
  const legacyChats = readJson<ProjectAgentChatMap>(LEGACY_AGENT_CHAT_KEY, {});
  const scopedReviews: ProjectAgentReviewsMap = {};
  const scopedChats: ProjectAgentChatMap = {};

  for (const p of hydratedOwned) {
    migratedIds.add(p.id);
    if (legacyReviews[p.id]) scopedReviews[p.id] = legacyReviews[p.id];
    if (legacyChats[p.id]) scopedChats[p.id] = legacyChats[p.id];
  }

  if (Object.keys(scopedReviews).length > 0) {
    writeJson(getAgentReviewsStorageKey(scope), scopedReviews);
  }
  if (Object.keys(scopedChats).length > 0) {
    writeJson(getAgentChatStorageKey(scope), scopedChats);
  }
  writeJson(LEGACY_MIGRATED_IDS_KEY, Array.from(migratedIds));
}

export function getDefaultKkpnAdminConfig(
  _appraiserName = '',
  _valuationYear = new Date().getFullYear()
): KkpnAdminConfig {
  return {
    nomorSppn: '',
    tanggalSppn: '',
    tanggalKkpn: '',
    kotaKkpn: '',
    kanwilDjp: '',
    namaUnitKerja: '',
    alamatUnitKerja: '',
    nopObjek: '',
    supervisorName: '',
    supervisorNip: '',
    ketuaTimName: '',
    ketuaTimNip: '',
    anggotaTimName: '',
    anggotaTimNip: '',
    pejabatMengetahuiJabatan: '',
    pejabatMengetahuiName: '',
    pejabatMengetahuiNip: '',
    sumberDataText: '',
    asumsiPembatasText: '',
    bagianVComparisonBasis: 'book_value_stage5',
  };
}

export function getDefaultAhuTransactionData(): AhuTransactionData {
  return {
    nomorAkta1: '',
    tanggalAkta1: '',
    nomorAkta2: '',
    tanggalAkta2: '',
    shareholders: [],
    relatedPartyBases: [],
    relatedPartyNotes: '',
  };
}

function hydrateAhuTransactionData(raw?: AhuTransactionData): AhuTransactionData {
  if (!raw || typeof raw !== 'object') {
    return getDefaultAhuTransactionData();
  }
  const nomorAkta1 = typeof raw.nomorAkta1 === 'string' ? raw.nomorAkta1 : '';
  const tanggalAkta1 = typeof raw.tanggalAkta1 === 'string' ? raw.tanggalAkta1 : '';
  const nomorAkta2 = typeof raw.nomorAkta2 === 'string' ? raw.nomorAkta2 : '';
  const tanggalAkta2 = typeof raw.tanggalAkta2 === 'string' ? raw.tanggalAkta2 : '';

  const normalizeNumOrEmpty = (val: unknown): number | '' => {
    if (val === '' || val === null || val === undefined) return '';
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : '';
  };

  const normalizePct = (val: unknown): number | string => {
    if (val === '' || val === null || val === undefined) return '';
    if (typeof val === 'number') return Number.isFinite(val) ? val : '';
    if (typeof val === 'string') return val;
    return '';
  };

  const shareholders: AhuShareholderEntity[] = Array.isArray(raw.shareholders)
    ? raw.shareholders
        .filter((item): item is AhuShareholderEntity => Boolean(item) && typeof item === 'object')
        .map((item, idx) => ({
          id:
            typeof item.id === 'string' && item.id.trim().length > 0
              ? item.id
              : `ahu-row-${idx + 1}`,
          nama_pemegang_saham:
            typeof item.nama_pemegang_saham === 'string' ? item.nama_pemegang_saham : '',
          alamat: typeof item.alamat === 'string' ? item.alamat : '',
          npwp: typeof item.npwp === 'string' ? item.npwp : '',
          nomor_akta_1: typeof item.nomor_akta_1 === 'string' ? item.nomor_akta_1 : nomorAkta1,
          tanggal_akta_1:
            typeof item.tanggal_akta_1 === 'string' ? item.tanggal_akta_1 : tanggalAkta1,
          jabatan_1: typeof item.jabatan_1 === 'string' ? item.jabatan_1 : '',
          jumlah_saham_1: normalizeNumOrEmpty(item.jumlah_saham_1),
          nilai_modal_1: normalizeNumOrEmpty(item.nilai_modal_1),
          persentase_1: normalizePct(item.persentase_1),
          nomor_akta_2: typeof item.nomor_akta_2 === 'string' ? item.nomor_akta_2 : nomorAkta2,
          tanggal_akta_2:
            typeof item.tanggal_akta_2 === 'string' ? item.tanggal_akta_2 : tanggalAkta2,
          jabatan_2: typeof item.jabatan_2 === 'string' ? item.jabatan_2 : '',
          jumlah_saham_2: normalizeNumOrEmpty(item.jumlah_saham_2),
          nilai_modal_2: normalizeNumOrEmpty(item.nilai_modal_2),
          persentase_2: normalizePct(item.persentase_2),
          isHighlighted: Boolean(
            item.isHighlighted ||
              item.highlightRole === 'menyerahkan' ||
              item.highlightRole === 'menerima'
          ),
          highlightRole:
            item.highlightRole === 'menyerahkan' || item.highlightRole === 'menerima'
              ? item.highlightRole
              : null,
        }))
    : [];

  const relatedPartyBases: AhuRelatedPartyBasis[] = Array.isArray(raw.relatedPartyBases)
    ? raw.relatedPartyBases.filter(
        (b): b is AhuRelatedPartyBasis =>
          b === 'kepemilikan' || b === 'penguasaan' || b === 'hubungan_keluarga'
      )
    : [];

  let ahuMetadata: AhuLegalMetadata | undefined;
  if (raw.ahuMetadata && typeof raw.ahuMetadata === 'object') {
    const m = raw.ahuMetadata;
    const optStr = (v: unknown): string | undefined =>
      typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined;
    const optPosNum = (v: unknown): number | undefined => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const beneficialOwners: AhuBeneficialOwnerSummary[] | undefined = Array.isArray(
      m.beneficialOwners
    )
      ? m.beneficialOwners
          .filter(
            (bo): bo is AhuBeneficialOwnerSummary =>
              Boolean(bo) &&
              typeof bo === 'object' &&
              typeof bo.namaLengkap === 'string' &&
              bo.namaLengkap.trim().length > 0
          )
          .map((bo) => ({
            namaLengkap: bo.namaLengkap.trim(),
            hubunganBo: typeof bo.hubunganBo === 'string' ? bo.hubunganBo.trim() : '',
            nomorIdentitas: optStr(bo.nomorIdentitas),
            npwp: optStr(bo.npwp),
            alamat: optStr(bo.alamat),
          }))
      : undefined;

    ahuMetadata = {
      sourceFilename: optStr(m.sourceFilename),
      idPerseroan: optStr(m.idPerseroan),
      namaPerseroan: optStr(m.namaPerseroan),
      bentukBadan: optStr(m.bentukBadan),
      npwpBadan: optStr(m.npwpBadan),
      jenisModal: optStr(m.jenisModal),
      alamatPerseroan: optStr(m.alamatPerseroan),
      nomorSk1: optStr(m.nomorSk1),
      tanggalSk1: optStr(m.tanggalSk1),
      namaNotaris1: optStr(m.namaNotaris1),
      nomorSk2: optStr(m.nomorSk2),
      tanggalSk2: optStr(m.tanggalSk2),
      namaNotaris2: optStr(m.namaNotaris2),
      modalDasarTotal: optPosNum(m.modalDasarTotal),
      modalDasarLembar: optPosNum(m.modalDasarLembar),
      hargaPerLembar: optPosNum(m.hargaPerLembar),
      modalDitempatkanLembar: optPosNum(m.modalDitempatkanLembar),
      modalDisetorTotal: optPosNum(m.modalDisetorTotal),
      beneficialOwners:
        beneficialOwners && beneficialOwners.length > 0 ? beneficialOwners : undefined,
    };
  }

  return {
    nomorAkta1,
    tanggalAkta1,
    nomorAkta2,
    tanggalAkta2,
    shareholders,
    relatedPartyBases,
    relatedPartyNotes: typeof raw.relatedPartyNotes === 'string' ? raw.relatedPartyNotes : '',
    ahuMetadata,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function createEmptyProject(session: SessionMetadata, customName?: string): ValuationProject {
  const now = new Date().toISOString();
  const valuationYear = Math.min(2026, Math.max(2018, new Date().getFullYear()));
  const lastSptYear = Math.max(2015, valuationYear - 1);
  const defaultJenisNilai = getPmk79JenisNilaiByCode(DEFAULT_PMK79_JENIS_NILAI_CODE);
  const defaultPenggunaanHasil = getPmk79PenggunaanHasilByCode(DEFAULT_PMK79_PENGGUNAAN_HASIL_CODE);

  return {
    id: generateId('prj'),
    createdAt: now,
    updatedAt: now,
    createdByUserId: session.userId,
    createdByName: session.fullName,
    lastModifiedByName: session.fullName,
    metadata: {
      taxpayerName: '',
      taxpayerNpwp: '',
      taxpayerCategory: 'wp_badan_non_bursa',
      taxpayerAddress: '',
      companyName: (customName ?? '').trim(),
      npwp: '',
      address: '',
      legalEntityType: 'PT Tertutup',
      transactionDate: '',
      valuationObjective: '',
      pmk79JenisNilaiCode: defaultJenisNilai.code,
      pmk79JenisNilaiText: defaultJenisNilai.officialText,
      pmk79PenggunaanHasilCode: defaultPenggunaanHasil.code,
      pmk79PenggunaanHasilText: defaultPenggunaanHasil.officialText,
      totalSharesOutstanding: 0,
      sharesOwnedOrTransferred: 0,
      parValuePerShare: 0,
      acquisitionCostBasis: 'par_value',
      acquisitionCostPerShare: 0,
      valuationYear,
      lastSptYear,
      kluCode: '',
      kluDescription: '',
      sekiSectorId: 39,
      sekiSectorOverride: false,
      damodaranSector: 'Retail (Distributors)',
      damodaranSectorOverride: false,
    },
    stage1: {
      rawPasteText: '',
      targetTranscriptYear: lastSptYear,
      unitScale: 'satuan',
      neracaYears: [],
      historicalYears: [],
      parserWarnings: [],
    },
    stage2: {
      kluCode: '',
      valuationYear,
      sekiSectorId: 39,
      damodaranSector: 'Retail (Distributors)',
      costOfCapitalConfig: {
        activeMethod: 'bizval',
        erpBasis: 'rating',
        kdSource: 'seki_ki',
        capitalStructureSource: 'historical_t_minus_1',
        sizePremiumPct: 2.25,
        specificCompanyRiskPct: 1.5,
        autoSyncToStages3And4: true,
      },
      se2Classification: getDefaultSe2Classification(),
      analystMacroNotes: '',
    },
    stage3: {
      assumptions: {
        projectionHorizonYears: 5,
        revenueGrowthRates: [0, 0, 0, 0, 0],
        cogsPctOfRevenue: 0,
        opexPctOfRevenue: 0,
        depreciationPctOfFixedAssets: 0,
        capexPctOfRevenue: 0,
        effectiveTaxRatePct: 22.0,
        arDays: 0,
        inventoryDays: 0,
        apDays: 0,
        dividendPayoutRatioPct: 0,
        interestRateOnDebtPct: 0,
        terminalGrowthRatePct: 4.5,
      },
    },
    stage4: {
      inputs: {
        riskFreeRatePct: 6.4,
        equityRiskPremiumPct: 6.12,
        betaLevered: 1.05,
        sizePremiumPct: 2.25,
        specificCompanyRiskPct: 1.5,
        costOfDebtPreTaxPct: 8.35,
        targetDebtWeightPct: 0,
        terminalMethod: 'gordon',
        exitEvEbitdaMultiple: 6.8,
        peerPerMultiple: 10.5,
        peerPbvMultiple: 1.6,
        peerEvEbitdaMultiple: 6.8,
        fixedAssetRevaluationAdjustment: 0,
        nonOperatingAssetAdjustment: 0,
        contingentLiabilityAdjustment: 0,
        weightDcfPct: 50,
        weightMultiplesPct: 35,
        weightNavPct: 15,
        controlPremiumPct: 0,
        dlomPct: 20,
        totalIssuedShares: 0,
      },
    },
    stage5: {
      inputs: {
        taxpayerCategory: 'wp_badan_non_bursa',
        sharesTransferred: 0,
        acquisitionCostPerShare: 0,
        reportedTransactionPricePerShare: 0,
        sellingCosts: 0,
        useValuationFairValueAsTaxBase: true,
        bookValueBasis: 'PAR_VALUE',
        corporateTaxRatePct: 22,
        isArticle31EEligible: false,
        individualScheme: 'PROGRESIF_PASAL_17',
        individualFlatRatePct: 35,
      },
    },
    stage6: {
      reportNumber: '',
      valuationPurpose: '',
      valuationDate: '',
      appraiserTeam: '',
      executiveSummary: '',
      sections: [],
      complianceNotes: [],
      kkpnAdmin: getDefaultKkpnAdminConfig('', valuationYear),
    },
    ahuData: getDefaultAhuTransactionData(),
  };
}

export function hydrateProject(raw: ValuationProject): ValuationProject {
  const defaultValYear = Math.min(2026, Math.max(2018, new Date().getFullYear()));
  const valYear = raw.metadata?.valuationYear ?? raw.stage2?.valuationYear ?? defaultValYear;
  const maxAllowedSpt = Math.max(2015, valYear - 1);
  const lastSpt = Math.min(maxAllowedSpt, raw.metadata?.lastSptYear ?? maxAllowedSpt);
  const kluCode = raw.metadata?.kluCode ?? raw.stage2?.kluCode ?? '';
  const kluLookup = kluCode ? lookupKluByCode(kluCode) : null;
  const sekiSectorId = raw.metadata?.sekiSectorId ?? raw.stage2?.sekiSectorId ?? kluLookup?.sekiSectorId ?? 39;
  const damodaranSector =
    raw.metadata?.damodaranSector ??
    raw.stage2?.damodaranSector ??
    kluLookup?.damodaranSector ??
    'Retail (Distributors)';
  const targetYear = Math.min(lastSpt, raw.stage1?.targetTranscriptYear ?? lastSpt);
  const resolvedJenisNilai = getPmk79JenisNilaiByCode(raw.metadata?.pmk79JenisNilaiCode);
  const resolvedPenggunaanHasil = getPmk79PenggunaanHasilByCode(
    raw.metadata?.pmk79PenggunaanHasilCode
  );
  const totalSharesOutstanding = Math.max(
    0,
    raw.metadata?.totalSharesOutstanding ?? raw.stage4?.inputs?.totalIssuedShares ?? 0
  );
  const sharesOwnedOrTransferred = Math.max(
    0,
    raw.metadata?.sharesOwnedOrTransferred ?? raw.stage5?.inputs?.sharesTransferred ?? 0
  );
  const parValuePerShare = Math.max(
    0,
    raw.metadata?.parValuePerShare ?? raw.stage5?.inputs?.acquisitionCostPerShare ?? 0
  );
  const acquisitionCostBasis = raw.metadata?.acquisitionCostBasis ?? 'par_value';
  const acquisitionCostPerShare = Math.max(
    0,
    raw.metadata?.acquisitionCostPerShare ??
      raw.stage5?.inputs?.acquisitionCostPerShare ??
      parValuePerShare
  );

  return {
    ...raw,
    metadata: {
      taxpayerName: raw.metadata?.taxpayerName ?? '',
      taxpayerNpwp: raw.metadata?.taxpayerNpwp ?? '',
      taxpayerCategory: raw.metadata?.taxpayerCategory ?? raw.stage5?.inputs?.taxpayerCategory ?? 'wp_badan_non_bursa',
      taxpayerAddress: raw.metadata?.taxpayerAddress ?? '',
      companyName: raw.metadata?.companyName ?? '',
      npwp: raw.metadata?.npwp ?? '',
      address: raw.metadata?.address ?? '',
      legalEntityType: raw.metadata?.legalEntityType ?? 'PT Tertutup',
      transactionDate: raw.metadata?.transactionDate ?? '',
      valuationObjective: raw.metadata?.valuationObjective ?? '',
      pmk79JenisNilaiCode: resolvedJenisNilai.code,
      pmk79JenisNilaiText: resolvedJenisNilai.officialText,
      pmk79PenggunaanHasilCode: resolvedPenggunaanHasil.code,
      pmk79PenggunaanHasilText: resolvedPenggunaanHasil.officialText,
      totalSharesOutstanding,
      sharesOwnedOrTransferred,
      parValuePerShare,
      acquisitionCostBasis,
      acquisitionCostPerShare,
      valuationYear: valYear,
      lastSptYear: lastSpt,
      kluCode,
      kluDescription: raw.metadata?.kluDescription ?? kluLookup?.description ?? '',
      sekiSectorId,
      sekiSectorOverride: Boolean(raw.metadata?.sekiSectorOverride),
      damodaranSector,
      damodaranSectorOverride: Boolean(raw.metadata?.damodaranSectorOverride),
    },
    stage1: {
      ...raw.stage1,
      targetTranscriptYear: targetYear,
    },
    stage2: {
      ...raw.stage2,
      kluCode,
      valuationYear: valYear,
      sekiSectorId,
      damodaranSector,
      costOfCapitalConfig: {
        activeMethod: raw.stage2?.costOfCapitalConfig?.activeMethod ?? 'bizval',
        erpBasis: raw.stage2?.costOfCapitalConfig?.erpBasis ?? 'rating',
        kdSource: raw.stage2?.costOfCapitalConfig?.kdSource ?? 'seki_ki',
        capitalStructureSource:
          raw.stage2?.costOfCapitalConfig?.capitalStructureSource ?? 'historical_t_minus_1',
        sizePremiumPct:
          raw.stage2?.costOfCapitalConfig?.sizePremiumPct ??
          raw.stage4?.inputs?.sizePremiumPct ??
          2.25,
        specificCompanyRiskPct:
          raw.stage2?.costOfCapitalConfig?.specificCompanyRiskPct ??
          raw.stage4?.inputs?.specificCompanyRiskPct ??
          1.5,
        autoSyncToStages3And4:
          raw.stage2?.costOfCapitalConfig?.autoSyncToStages3And4 ?? true,
        ...(raw.stage2?.costOfCapitalConfig ?? {}),
      },
      se2Classification: (() => {
        const saved = raw.stage2?.se2Classification;
        if (!saved) return getDefaultSe2Classification();
        const cond = getSe2Condition(saved.categoryId, saved.conditionNumber);
        return {
          categoryId: cond.categoryId,
          conditionNumber: cond.conditionNumber,
          recommendedApproach: cond.recommendedApproach,
          selectedApproach: saved.selectedApproach ?? cond.recommendedApproach,
          checklist: { ...(saved.checklist ?? {}) },
          notes: saved.notes ?? '',
          updatedAt: saved.updatedAt,
        };
      })(),
    },
    stage3: {
      ...raw.stage3,
      assumptions: {
        ...raw.stage3?.assumptions,
      },
      revenueDrivers: raw.stage3?.revenueDrivers
        ? {
            ...raw.stage3.revenueDrivers,
            macroReferenceYear: lastSpt,
          }
        : undefined,
      proformaIncomeDrivers: raw.stage3?.proformaIncomeDrivers
        ? { ...raw.stage3.proformaIncomeDrivers }
        : undefined,
      proformaIncomeResult: raw.stage3?.proformaIncomeResult,
      proformaBalanceSheetConfig: raw.stage3?.proformaBalanceSheetConfig
        ? {
            ...raw.stage3.proformaBalanceSheetConfig,
            workingCapitalConfig: { ...raw.stage3.proformaBalanceSheetConfig.workingCapitalConfig },
            fixedAssetsConfig: { ...raw.stage3.proformaBalanceSheetConfig.fixedAssetsConfig },
            financingConfig: { ...raw.stage3.proformaBalanceSheetConfig.financingConfig },
          }
        : undefined,
      proformaBalanceSheetResult: raw.stage3?.proformaBalanceSheetResult,
    },
    stage4: {
      ...raw.stage4,
      inputs: {
        ...raw.stage4?.inputs,
        totalIssuedShares: totalSharesOutstanding,
      },
      config: raw.stage4?.config
        ? {
            ...raw.stage4.config,
            dlocFactors: raw.stage4.config.dlocFactors?.map((f) => ({
              ...f,
              options: f.options.map((o) => ({ ...o })),
            })),
            dlomFactors: raw.stage4.config.dlomFactors?.map((f) => ({
              ...f,
              options: f.options.map((o) => ({ ...o })),
            })),
          }
        : undefined,
    },
    stage5: {
      ...raw.stage5,
      inputs: {
        taxpayerCategory: raw.stage5?.inputs?.taxpayerCategory ?? raw.metadata?.taxpayerCategory ?? 'wp_badan_non_bursa',
        sharesTransferred: raw.stage5?.inputs?.sharesTransferred ?? sharesOwnedOrTransferred,
        acquisitionCostPerShare: raw.stage5?.inputs?.acquisitionCostPerShare ?? acquisitionCostPerShare,
        reportedTransactionPricePerShare: raw.stage5?.inputs?.reportedTransactionPricePerShare ?? 0,
        sellingCosts: raw.stage5?.inputs?.sellingCosts ?? 0,
        customPphRatePct: raw.stage5?.inputs?.customPphRatePct,
        useValuationFairValueAsTaxBase: raw.stage5?.inputs?.useValuationFairValueAsTaxBase ?? true,
        bookValueBasis:
          raw.stage5?.inputs?.bookValueBasis ??
          (acquisitionCostBasis === 'equity_book_value'
            ? 'EQUITY_BOOK_VALUE'
            : acquisitionCostBasis === 'custom'
              ? 'CUSTOM'
              : 'PAR_VALUE'),
        corporateTaxRatePct: raw.stage5?.inputs?.corporateTaxRatePct ?? 22,
        isArticle31EEligible: raw.stage5?.inputs?.isArticle31EEligible ?? false,
        individualScheme: raw.stage5?.inputs?.individualScheme ?? 'PROGRESIF_PASAL_17',
        individualFlatRatePct: raw.stage5?.inputs?.individualFlatRatePct ?? 35,
      },
      lastComputedSummary: raw.stage5?.lastComputedSummary,
    },
    stage6: {
      ...raw.stage6,
      kkpnAdmin: {
        ...getDefaultKkpnAdminConfig('', valYear),
        ...(raw.stage6?.kkpnAdmin ?? {}),
      },
    },
    ahuData: hydrateAhuTransactionData(raw.ahuData),
  };
}

export function getActiveProjectIdForUser(scope?: WorkspaceUserScope | null): string | null {
  const resolved = resolveUserScope(scope);
  if (!resolved) return null;
  try {
    const val = localStorage.getItem(getActiveProjectStorageKey(resolved));
    return val && val.trim().length > 0 ? val : null;
  } catch {
    return null;
  }
}

export function setActiveProjectIdForUser(
  scope: WorkspaceUserScope,
  projectId: string | null
): void {
  const key = getActiveProjectStorageKey(scope);
  try {
    if (projectId && projectId.trim().length > 0) {
      localStorage.setItem(key, projectId);
      updateSessionMetadata({ activeProjectId: projectId }, scope.userId);
    } else {
      localStorage.removeItem(key);
      updateSessionMetadata({ activeProjectId: undefined }, scope.userId);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function listProjects(scope?: WorkspaceUserScope | null): ValuationProject[] {
  const resolved = resolveUserScope(scope);
  if (!resolved) return [];
  ensureUserWorkspaceInitialized(resolved);
  return readJson<ValuationProject[]>(getProjectsStorageKey(resolved), []).map(hydrateProject);
}

export function saveProject(
  project: ValuationProject,
  session: SessionMetadata,
  logChange = false
): ValuationProject {
  ensureUserWorkspaceInitialized(session);
  const updated: ValuationProject = {
    ...project,
    updatedAt: new Date().toISOString(),
    lastModifiedByName: session.fullName,
  };
  const projects = listProjects(session);
  const exists = projects.some((p) => p.id === updated.id);
  const next = exists
    ? projects.map((p) => (p.id === updated.id ? updated : p))
    : [updated, ...projects];
  writeJson(getProjectsStorageKey(session), next);
  setActiveProjectIdForUser(session, updated.id);

  if (logChange) {
    appendActivityLog({
      category: 'project',
      action: exists ? 'Simpan Kasus Penilaian' : 'Buat Kasus Penilaian Baru',
      details: `Kasus "${updated.metadata.companyName}" disimpan ke workspace lokal (${session.username}).`,
      sessionOverride: session,
    });
  }
  return updated;
}

export function deleteProject(projectId: string, session: SessionMetadata): ValuationProject[] {
  ensureUserWorkspaceInitialized(session);
  const projects = listProjects(session);
  const target = projects.find((p) => p.id === projectId);
  const next = projects.filter((p) => p.id !== projectId);
  writeJson(getProjectsStorageKey(session), next);

  // Clean up reviews & chats for deleted project within this user's namespace
  const reviewsKey = getAgentReviewsStorageKey(session);
  const allReviews = readJson<ProjectAgentReviewsMap>(reviewsKey, {});
  if (projectId in allReviews) {
    delete allReviews[projectId];
    writeJson(reviewsKey, allReviews);
  }
  const chatKey = getAgentChatStorageKey(session);
  const allChats = readJson<ProjectAgentChatMap>(chatKey, {});
  if (projectId in allChats) {
    delete allChats[projectId];
    writeJson(chatKey, allChats);
  }

  const nextActiveId = next[0]?.id ?? null;
  setActiveProjectIdForUser(session, nextActiveId);

  if (target) {
    appendActivityLog({
      category: 'project',
      action: 'Hapus Kasus Penilaian',
      details: `Menghapus kasus "${target.metadata.companyName}" dari workspace lokal (${session.username}).`,
      sessionOverride: session,
    });
  }
  return next;
}

export function getProjectReviews(
  projectId: string,
  scope?: WorkspaceUserScope | null
): Partial<Record<AgentStageId, StageAgentReview>> {
  const resolved = resolveUserScope(scope);
  if (!resolved || !projectId) return {};
  ensureUserWorkspaceInitialized(resolved);
  const all = readJson<ProjectAgentReviewsMap>(getAgentReviewsStorageKey(resolved), {});
  return all[projectId] ?? {};
}

export function saveStageReview(
  projectId: string,
  review: StageAgentReview,
  scope?: WorkspaceUserScope | null
): void {
  const resolved = resolveUserScope(scope);
  if (!resolved || !projectId) return;
  ensureUserWorkspaceInitialized(resolved);
  const key = getAgentReviewsStorageKey(resolved);
  const all = readJson<ProjectAgentReviewsMap>(key, {});
  all[projectId] = {
    ...(all[projectId] ?? {}),
    [review.stageId]: review,
  };
  writeJson(key, all);
}

export function getProjectChatMessages(
  projectId: string,
  scope?: WorkspaceUserScope | null
): AgentChatMessage[] {
  const resolved = resolveUserScope(scope);
  if (!resolved || !projectId) return [];
  ensureUserWorkspaceInitialized(resolved);
  const all = readJson<ProjectAgentChatMap>(getAgentChatStorageKey(resolved), {});
  return all[projectId] ?? [];
}

export function appendProjectChatMessage(
  projectId: string,
  msg: AgentChatMessage,
  scope?: WorkspaceUserScope | null
): AgentChatMessage[] {
  const resolved = resolveUserScope(scope);
  if (!resolved || !projectId) return [];
  ensureUserWorkspaceInitialized(resolved);
  const key = getAgentChatStorageKey(resolved);
  const all = readJson<ProjectAgentChatMap>(key, {});
  const next = [...(all[projectId] ?? []), msg].slice(-120);
  all[projectId] = next;
  writeJson(key, all);
  return next;
}

export function replaceProjectAgentState(
  projectId: string,
  reviews?: Partial<Record<AgentStageId, StageAgentReview>>,
  messages?: AgentChatMessage[],
  scope?: WorkspaceUserScope | null
): void {
  const resolved = resolveUserScope(scope);
  if (!resolved || !projectId) return;
  ensureUserWorkspaceInitialized(resolved);
  if (reviews !== undefined) {
    const key = getAgentReviewsStorageKey(resolved);
    const allReviews = readJson<ProjectAgentReviewsMap>(key, {});
    allReviews[projectId] = reviews;
    writeJson(key, allReviews);
  }
  if (messages !== undefined) {
    const key = getAgentChatStorageKey(resolved);
    const allChats = readJson<ProjectAgentChatMap>(key, {});
    allChats[projectId] = messages.slice(-120);
    writeJson(key, allChats);
  }
}

export function importProjectToWorkspace(
  importedProject: ValuationProject,
  session: SessionMetadata,
  opts?: {
    sourceFilename?: string;
    stageReviews?: Partial<Record<AgentStageId, StageAgentReview>>;
    chatMessages?: AgentChatMessage[];
  }
): { project: ValuationProject; allProjects: ValuationProject[] } {
  ensureUserWorkspaceInitialized(session);
  const hydrated = hydrateProject(importedProject);
  const existing = listProjects(session);
  const exists = existing.some((p) => p.id === hydrated.id);
  const nextProjects = exists
    ? existing.map((p) => (p.id === hydrated.id ? hydrated : p))
    : [hydrated, ...existing];

  writeJson(getProjectsStorageKey(session), nextProjects);
  setActiveProjectIdForUser(session, hydrated.id);
  replaceProjectAgentState(hydrated.id, opts?.stageReviews, opts?.chatMessages, session);

  appendActivityLog({
    category: 'project',
    action: 'Muat Snapshot JSON',
    details: `Memulihkan kasus "${hydrated.metadata.companyName}" (Tahun T = ${hydrated.metadata.valuationYear})${opts?.sourceFilename ? ` dari file "${opts.sourceFilename}"` : ''} ke workspace lokal (${session.username}).`,
    sessionOverride: session,
  });

  return {
    project: hydrated,
    allProjects: nextProjects,
  };
}

