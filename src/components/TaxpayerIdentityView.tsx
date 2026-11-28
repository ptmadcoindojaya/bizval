import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Layers,
  Lock,
  RotateCcw,
  Scale,
  Search,
  UserCheck,
} from 'lucide-react';
import { AhuIdentitySyncOptions, AhuTransactionTab } from './AhuTransactionTab';
import { AhuIdentitySyncPayload, ParsedAhuJsonResult } from '../tools/ahuUtils';
import {
  ComputedYearMetrics,
  ShareAcquisitionCostBasis,
  TaxPayerCategory,
  ValuationProject,
} from '../types/valuation';
import {
  KluLookupResult,
  ddMmYyyyToIsoDate,
  formatOfficialValuationDate,
  lookupKluByCode,
  normalizeToDdMmYyyy,
  resolveSekiSectorName,
  searchKluSuggestions,
} from '../data/kluDatabase';
import {
  PMK79_PASAL_5_AYAT_1_LEAD,
  PMK79_PASAL_5_AYAT_1_OPTIONS,
  PMK79_PASAL_5_AYAT_2_LEAD,
  PMK79_PASAL_5_AYAT_2_OPTIONS,
  Pmk79JenisNilaiCode,
  Pmk79PenggunaanHasilCode,
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../data/pmk79Pasal5Data';
import { getDamodaranIndustries } from '../data/damodaranData';
import {
  MacroBenchmarkComparison,
  SEKI_SELECTABLE_SECTORS,
  getTotalKluDictionaryCount,
} from '../tools/macroKluRegistry';
import { formatIdr, formatNumber, formatPct } from '../utils/formatters';

interface TaxpayerIdentityViewProps {
  project: ValuationProject;
  benchmark: MacroBenchmarkComparison;
  historicalMetrics: ComputedYearMetrics[];
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onProceedToStage1: () => void;
}

const TAXPAYER_CATEGORY_OPTIONS: Array<{ value: TaxPayerCategory; label: string }> = [
  { value: 'wp_badan_non_bursa', label: 'WP Badan Dalam Negeri — Saham Non-Bursa (Tarif PPh Badan 22%)' },
  { value: 'wp_op_non_bursa', label: 'WP Orang Pribadi DN — Saham Non-Bursa (Tarif Progresif Pasal 17)' },
  { value: 'saham_bursa_final', label: 'Transaksi Saham Bursa Efek (PPh Final 0,1% Bruto)' },
  { value: 'wpln_pasal_26', label: 'Wajib Pajak Luar Negeri / WPLN (PPh Pasal 26 — 5% Efektif)' },
];

const VALUATION_YEAR_OPTIONS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

export const TaxpayerIdentityView: React.FC<TaxpayerIdentityViewProps> = ({
  project,
  benchmark,
  historicalMetrics,
  onChangeProject,
  onProceedToStage1,
}) => {
  const meta = project.metadata;
  const [activeIdentityTab, setActiveIdentityTab] = useState<'identitas' | 'ahu'>('identitas');
  const [kluInput, setKluInput] = useState(meta.kluCode);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Lifted in-memory AHU JSON state so switching sub-tabs keeps deed selection & analysis intact,
  // while cleanly resetting whenever active project switches.
  const [parsedAhuJson, setParsedAhuJson] = useState<ParsedAhuJsonResult | null>(null);
  const [selectedAkta1DeedId, setSelectedAkta1DeedId] = useState<string>('');
  const [selectedAkta2DeedId, setSelectedAkta2DeedId] = useState<string>('');

  const ahuShareholderCount = project.ahuData?.shareholders?.length ?? 0;

  // Sync local input when switching cases
  React.useEffect(() => {
    setKluInput(meta.kluCode);
  }, [project.id, meta.kluCode]);

  React.useEffect(() => {
    setParsedAhuJson(null);
    setSelectedAkta1DeedId('');
    setSelectedAkta2DeedId('');
  }, [project.id]);

  const damodaranIndustries = useMemo(() => getDamodaranIndustries(), []);
  const totalKluCount = useMemo(() => getTotalKluDictionaryCount(), []);

  const kluRecommendation = useMemo(() => lookupKluByCode(meta.kluCode), [meta.kluCode]);
  const suggestions = useMemo(() => searchKluSuggestions(kluInput, 10), [kluInput]);

  const historicalWindowYears = useMemo(() => {
    const base = meta.lastSptYear;
    return [base - 4, base - 3, base - 2, base - 1, base];
  }, [meta.lastSptYear]);

  const sptYearOptions = useMemo(() => {
    const t = meta.valuationYear;
    return [t - 3, t - 2, t - 1].filter((y) => y >= 2015);
  }, [meta.valuationYear]);

  const applyKluResolution = (rawCode: string, explicitHit?: KluLookupResult | null) => {
    const cleaned = rawCode.replace(/[^\d]/g, '').slice(0, 5);
    setKluInput(cleaned);
    const resolved = explicitHit ?? lookupKluByCode(cleaned);

    onChangeProject((prev) => {
      const nextSekiId =
        resolved && !prev.metadata.sekiSectorOverride
          ? resolved.sekiSectorId
          : prev.metadata.sekiSectorId;
      const nextDamodaran =
        resolved && !prev.metadata.damodaranSectorOverride
          ? resolved.damodaranSector
          : prev.metadata.damodaranSector;

      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          kluCode: cleaned,
          kluDescription: resolved?.description ?? prev.metadata.kluDescription,
          sekiSectorId: nextSekiId,
          damodaranSector: nextDamodaran,
        },
        stage2: {
          ...prev.stage2,
          kluCode: cleaned || prev.stage2.kluCode,
          sekiSectorId: nextSekiId,
          damodaranSector: nextDamodaran,
          macroOverride: undefined,
        },
      };
    });
  };

  const handleSelectSuggestion = (item: KluLookupResult) => {
    setShowSuggestions(false);
    setKluInput(item.code);
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        kluCode: item.code,
        kluDescription: item.description,
        sekiSectorId: item.sekiSectorId,
        sekiSectorOverride: false,
        damodaranSector: item.damodaranSector,
        damodaranSectorOverride: false,
      },
      stage2: {
        ...prev.stage2,
        kluCode: item.code,
        sekiSectorId: item.sekiSectorId,
        damodaranSector: item.damodaranSector,
        macroOverride: undefined,
      },
    }));
  };

  const handleValuationYearChange = (nextT: number) => {
    const nextLastSpt = Math.max(2015, nextT - 1);
    onChangeProject((prev) => {
      const clampedTargetYear = Math.min(nextLastSpt, prev.stage1.targetTranscriptYear ?? nextLastSpt);
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          valuationYear: nextT,
          lastSptYear: nextLastSpt,
        },
        stage1: {
          ...prev.stage1,
          targetTranscriptYear: clampedTargetYear,
        },
        stage2: {
          ...prev.stage2,
          valuationYear: nextT,
          macroOverride: undefined,
        },
        stage6: {
          ...prev.stage6,
          valuationDate: formatOfficialValuationDate(prev.metadata.transactionDate, nextLastSpt),
        },
      };
    });
  };

  const handleLastSptYearChange = (nextSpt: number) => {
    const bounded = Math.min(meta.valuationYear - 1, nextSpt);
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        lastSptYear: bounded,
      },
      stage1: {
        ...prev.stage1,
        targetTranscriptYear: bounded,
      },
      stage2: {
        ...prev.stage2,
        macroOverride: undefined,
      },
      stage6: {
        ...prev.stage6,
        valuationDate: formatOfficialValuationDate(prev.metadata.transactionDate, bounded),
      },
    }));
  };

  const handleTransactionDateChange = (rawValue: string) => {
    const normalized = normalizeToDdMmYyyy(rawValue);
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        transactionDate: normalized,
      },
      stage6: {
        ...prev.stage6,
        valuationDate: formatOfficialValuationDate(normalized, prev.metadata.lastSptYear),
      },
    }));
  };

  const handleManualSekiChange = (nextSekiId: number) => {
    const isOverridden = kluRecommendation ? kluRecommendation.sekiSectorId !== nextSekiId : true;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        sekiSectorId: nextSekiId,
        sekiSectorOverride: isOverridden,
      },
      stage2: {
        ...prev.stage2,
        sekiSectorId: nextSekiId,
        macroOverride: undefined,
      },
    }));
  };

  const handleManualDamodaranChange = (nextSector: string) => {
    const isOverridden = kluRecommendation ? kluRecommendation.damodaranSector !== nextSector : true;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        damodaranSector: nextSector,
        damodaranSectorOverride: isOverridden,
      },
      stage2: {
        ...prev.stage2,
        damodaranSector: nextSector,
      },
    }));
  };

  const handleResetSekiToKlu = () => {
    if (!kluRecommendation) return;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        sekiSectorId: kluRecommendation.sekiSectorId,
        sekiSectorOverride: false,
      },
      stage2: {
        ...prev.stage2,
        sekiSectorId: kluRecommendation.sekiSectorId,
        macroOverride: undefined,
      },
    }));
  };

  const handleResetDamodaranToKlu = () => {
    if (!kluRecommendation) return;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        damodaranSector: kluRecommendation.damodaranSector,
        damodaranSectorOverride: false,
      },
      stage2: {
        ...prev.stage2,
        damodaranSector: kluRecommendation.damodaranSector,
      },
    }));
  };

  const officialDatePreview = meta.transactionDate?.trim()
    ? formatOfficialValuationDate(meta.transactionDate, meta.lastSptYear)
    : 'Belum diisi';
  const isoDateValue = ddMmYyyyToIsoDate(meta.transactionDate);
  const selectedJenisNilai = getPmk79JenisNilaiByCode(meta.pmk79JenisNilaiCode);
  const selectedPenggunaanHasil = getPmk79PenggunaanHasilByCode(meta.pmk79PenggunaanHasilCode);

  const handleJenisNilaiChange = (code: Pmk79JenisNilaiCode) => {
    const resolved = getPmk79JenisNilaiByCode(code);
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        pmk79JenisNilaiCode: resolved.code,
        pmk79JenisNilaiText: resolved.officialText,
      },
    }));
  };

  const handlePenggunaanHasilChange = (code: Pmk79PenggunaanHasilCode) => {
    const resolved = getPmk79PenggunaanHasilByCode(code);
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        pmk79PenggunaanHasilCode: resolved.code,
        pmk79PenggunaanHasilText: resolved.officialText,
      },
    }));
  };

  // Share Structure & Balance Sheet T-1 cross-check
  const latestTMinus1Record = useMemo(() => {
    const eligible = project.stage1.historicalYears
      .filter((r) => r.year <= meta.lastSptYear)
      .sort((a, b) => a.year - b.year);
    return eligible[eligible.length - 1] ?? null;
  }, [project.stage1.historicalYears, meta.lastSptYear]);

  const latestTMinus1Metric = useMemo(() => {
    const eligible = historicalMetrics
      .filter((m) => m.year <= meta.lastSptYear)
      .sort((a, b) => a.year - b.year);
    return eligible[eligible.length - 1] ?? null;
  }, [historicalMetrics, meta.lastSptYear]);

  const modalSahamNeracaTMinus1 = latestTMinus1Record?.balanceSheet.modalSaham ?? 0;
  const totalEkuitasTMinus1 = latestTMinus1Metric?.totalEkuitas ?? 0;

  const totalShares = Math.max(0, meta.totalSharesOutstanding ?? 0);
  const ownedShares = Math.max(0, meta.sharesOwnedOrTransferred ?? 0);
  const parValue = Math.max(0, meta.parValuePerShare ?? 0);
  const ownershipPct = totalShares > 0 ? (ownedShares / totalShares) * 100 : 0;
  const totalPaidUpCapital = totalShares * parValue;
  const transferredParValue = ownedShares * parValue;
  const equityBookValuePerShare =
    totalShares > 0 && totalEkuitasTMinus1 > 0 ? Math.round(totalEkuitasTMinus1 / totalShares) : 0;
  const sharesExceedTotal = totalShares > 0 && ownedShares > totalShares;

  const resolveEffectiveAcquisitionCost = (
    basis: ShareAcquisitionCostBasis,
    nextPar: number,
    nextTotalShares: number,
    customCost: number
  ): number => {
    if (basis === 'par_value') return Math.max(0, nextPar);
    if (basis === 'equity_book_value') {
      if (nextTotalShares > 0 && totalEkuitasTMinus1 > 0) {
        return Math.round(totalEkuitasTMinus1 / nextTotalShares);
      }
      return Math.max(0, nextPar);
    }
    return Math.max(0, customCost);
  };

  const effectiveAcquisitionCostPerShare = resolveEffectiveAcquisitionCost(
    meta.acquisitionCostBasis ?? 'par_value',
    parValue,
    totalShares,
    meta.acquisitionCostPerShare ?? parValue
  );
  const totalAcquisitionCostTransferred = ownedShares * effectiveAcquisitionCostPerShare;

  const formatShareCountWords = (count: number): string => {
    if (count >= 1_000_000_000) {
      return `${(count / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Miliar lembar`;
    }
    if (count >= 1_000_000) {
      return `${(count / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Juta lembar`;
    }
    return `${formatNumber(count)} lembar`;
  };

  const handleTotalSharesChange = (rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    const nextTotal = digits ? parseInt(digits, 10) : 0;
    onChangeProject((prev) => {
      const basis = prev.metadata.acquisitionCostBasis ?? 'par_value';
      const nextAcqCost = resolveEffectiveAcquisitionCost(
        basis,
        prev.metadata.parValuePerShare,
        nextTotal,
        prev.metadata.acquisitionCostPerShare
      );
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          totalSharesOutstanding: nextTotal,
          acquisitionCostPerShare: nextAcqCost,
        },
        stage4: {
          inputs: {
            ...prev.stage4.inputs,
            totalIssuedShares: Math.max(0, nextTotal),
          },
        },
        stage5: {
          inputs: {
            ...prev.stage5.inputs,
            acquisitionCostPerShare: nextAcqCost,
          },
        },
      };
    });
  };

  const handleOwnedSharesChange = (rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    const nextOwned = digits ? parseInt(digits, 10) : 0;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        sharesOwnedOrTransferred: nextOwned,
      },
      stage5: {
        inputs: {
          ...prev.stage5.inputs,
          sharesTransferred: nextOwned,
        },
      },
    }));
  };

  const handleParValueChange = (rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    const nextPar = digits ? parseInt(digits, 10) : 0;
    onChangeProject((prev) => {
      const basis = prev.metadata.acquisitionCostBasis ?? 'par_value';
      const nextAcqCost = resolveEffectiveAcquisitionCost(
        basis,
        nextPar,
        prev.metadata.totalSharesOutstanding,
        prev.metadata.acquisitionCostPerShare
      );
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          parValuePerShare: nextPar,
          acquisitionCostPerShare: nextAcqCost,
        },
        stage5: {
          inputs: {
            ...prev.stage5.inputs,
            acquisitionCostPerShare: nextAcqCost,
          },
        },
      };
    });
  };

  const handleAcquisitionBasisChange = (nextBasis: ShareAcquisitionCostBasis) => {
    onChangeProject((prev) => {
      const nextAcqCost = resolveEffectiveAcquisitionCost(
        nextBasis,
        prev.metadata.parValuePerShare,
        prev.metadata.totalSharesOutstanding,
        prev.metadata.acquisitionCostPerShare
      );
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          acquisitionCostBasis: nextBasis,
          acquisitionCostPerShare: nextAcqCost,
        },
        stage5: {
          inputs: {
            ...prev.stage5.inputs,
            acquisitionCostPerShare: nextAcqCost,
          },
        },
      };
    });
  };

  const handleCustomAcquisitionCostChange = (rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    const nextCost = digits ? parseInt(digits, 10) : 0;
    onChangeProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        acquisitionCostBasis: 'custom',
        acquisitionCostPerShare: nextCost,
      },
      stage5: {
        inputs: {
          ...prev.stage5.inputs,
          acquisitionCostPerShare: nextCost,
        },
      },
    }));
  };

  const handleSyncTotalSharesFromNeraca = () => {
    if (modalSahamNeracaTMinus1 <= 0) return;
    const effectivePar = parValue > 0 ? parValue : 1000;
    const derivedShares = Math.max(1, Math.round(modalSahamNeracaTMinus1 / effectivePar));
    onChangeProject((prev) => {
      const basis = prev.metadata.acquisitionCostBasis ?? 'par_value';
      const nextAcqCost = resolveEffectiveAcquisitionCost(
        basis,
        effectivePar,
        derivedShares,
        prev.metadata.acquisitionCostPerShare
      );
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          parValuePerShare: effectivePar,
          totalSharesOutstanding: derivedShares,
          acquisitionCostPerShare: nextAcqCost,
        },
        stage4: {
          inputs: {
            ...prev.stage4.inputs,
            totalIssuedShares: derivedShares,
          },
        },
        stage5: {
          inputs: {
            ...prev.stage5.inputs,
            acquisitionCostPerShare: nextAcqCost,
          },
        },
      };
    });
  };

  const handleSyncIdentityFromAhu = (
    payload: AhuIdentitySyncPayload,
    options: AhuIdentitySyncOptions
  ) => {
    onChangeProject((prev) => {
      const nextMetadata = { ...prev.metadata };
      let nextStage4Inputs = prev.stage4.inputs;
      let nextStage5Inputs = prev.stage5.inputs;
      let nextStage6 = prev.stage6;

      if (options.syncObjectIdentity) {
        if (payload.companyName) nextMetadata.companyName = payload.companyName;
        if (payload.npwp) nextMetadata.npwp = payload.npwp;
        if (payload.address) nextMetadata.address = payload.address;
        if (payload.legalEntityType) nextMetadata.legalEntityType = payload.legalEntityType;
      }

      if (options.syncShareStructure) {
        const nextTotal =
          payload.totalSharesOutstanding ?? prev.metadata.totalSharesOutstanding;
        const nextPar = payload.parValuePerShare ?? prev.metadata.parValuePerShare;
        const basis = prev.metadata.acquisitionCostBasis ?? 'par_value';
        const nextAcqCost = resolveEffectiveAcquisitionCost(
          basis,
          nextPar,
          nextTotal,
          prev.metadata.acquisitionCostPerShare
        );

        nextMetadata.totalSharesOutstanding = nextTotal;
        nextMetadata.parValuePerShare = nextPar;
        nextMetadata.acquisitionCostPerShare = nextAcqCost;

        if (payload.transactionDateDdMmYyyy) {
          const normalizedTxDate = normalizeToDdMmYyyy(payload.transactionDateDdMmYyyy);
          nextMetadata.transactionDate = normalizedTxDate;
          nextStage6 = {
            ...prev.stage6,
            valuationDate: formatOfficialValuationDate(
              normalizedTxDate,
              prev.metadata.lastSptYear
            ),
          };
        }

        nextStage4Inputs = {
          ...nextStage4Inputs,
          totalIssuedShares: Math.max(0, nextTotal),
        };
        nextStage5Inputs = {
          ...nextStage5Inputs,
          acquisitionCostPerShare: nextAcqCost,
        };
      }

      if (options.syncTaxpayer && payload.transferor) {
        nextMetadata.taxpayerName = payload.transferor.nama;
        if (payload.transferor.npwp) nextMetadata.taxpayerNpwp = payload.transferor.npwp;
        if (payload.transferor.alamat) nextMetadata.taxpayerAddress = payload.transferor.alamat;
        const absTransferredShares = Math.abs(
          payload.sharesOwnedOrTransferred ??
            payload.transferor.deltaShares ??
            0
        );
        if (absTransferredShares > 0) {
          nextMetadata.sharesOwnedOrTransferred = absTransferredShares;
          nextStage5Inputs = {
            ...nextStage5Inputs,
            sharesTransferred: absTransferredShares,
          };
        }
        const inferredCat: TaxPayerCategory = payload.transferor.isCorporate
          ? 'wp_badan_non_bursa'
          : 'wp_op_non_bursa';
        nextMetadata.taxpayerCategory = inferredCat;
        nextStage5Inputs = {
          ...nextStage5Inputs,
          taxpayerCategory: inferredCat,
        };
      }

      return {
        ...prev,
        metadata: nextMetadata,
        stage4: {
          ...prev.stage4,
          inputs: nextStage4Inputs,
        },
        stage5: {
          ...prev.stage5,
          inputs: nextStage5Inputs,
        },
        stage6: nextStage6,
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Tahap Pra-Penilaian &middot; Registrasi Subjek, Objek &amp; Sinkronisasi KLU DJP
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Identitas Wajib Pajak</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Lengkapi identitas Wajib Pajak pengalih saham, identitas entitas objek pajak, periode
            Tahun Penilaian (T) &amp; SPT Terakhir (T-1), serta kode KLU DJP untuk sinkronisasi
            otomatis sektor SEKI Bank Indonesia dan Damodaran sebelum memulai 6 tahap penilaian.
          </p>
        </div>

        <button
          type="button"
          onClick={onProceedToStage1}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          Lanjut ke Tahap 1: Lampiran 8A
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-Navigation Tabs: Identitas Wajib Pajak & Objek vs Data AHU */}
      <div className="border-b border-slate-200 flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setActiveIdentityTab('identitas')}
          className={`px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            activeIdentityTab === 'identitas'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Identitas Wajib Pajak &amp; Objek</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveIdentityTab('ahu')}
          className={`px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            activeIdentityTab === 'ahu'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>
            Data AHU{ahuShareholderCount > 0 ? ` (${ahuShareholderCount})` : ''}
          </span>
        </button>
      </div>

      {activeIdentityTab === 'ahu' ? (
        <AhuTransactionTab
          companyName={meta.companyName}
          valuationYear={meta.valuationYear}
          ahuData={project.ahuData}
          onChangeAhuData={(nextAhuData) =>
            onChangeProject((prev) => ({
              ...prev,
              ahuData: nextAhuData,
            }))
          }
          parsedAhuJson={parsedAhuJson}
          selectedAkta1DeedId={selectedAkta1DeedId}
          selectedAkta2DeedId={selectedAkta2DeedId}
          onParsedAhuJsonChange={(parsed, akta1Id, akta2Id) => {
            setParsedAhuJson(parsed);
            setSelectedAkta1DeedId(akta1Id);
            setSelectedAkta2DeedId(akta2Id);
          }}
          onSelectedDeedsChange={(akta1Id, akta2Id) => {
            setSelectedAkta1DeedId(akta1Id);
            setSelectedAkta2DeedId(akta2Id);
          }}
          onSyncIdentityFromAhu={handleSyncIdentityFromAhu}
        />
      ) : (
        <>
      {/* Section 1 & 2: Wajib Pajak (Pengalih) & Objek Pajak (Entitas Saham) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Identitas Wajib Pajak (Subjek Pajak Pengalih Saham) */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <UserCheck className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Identitas Wajib Pajak (Pengalih Saham)
              </h2>
              <p className="text-xs text-slate-500">
                Subjek pajak penjual / pemegang saham yang melakukan transaksi pengalihan
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Wajib Pajak (Subjek Pajak)
              </label>
              <input
                type="text"
                value={meta.taxpayerName}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, taxpayerName: e.target.value },
                  }))
                }
                placeholder="Nama Wajib Pajak pengalih saham"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NPWP / NIK Wajib Pajak
              </label>
              <input
                type="text"
                value={meta.taxpayerNpwp}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, taxpayerNpwp: e.target.value },
                  }))
                }
                placeholder="00.000.000.0-000.000"
                className="w-full h-9 px-3 text-sm num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kategori Subjek Pajak (Tersinkron ke Tahap 5 PPh)
              </label>
              <select
                value={meta.taxpayerCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as TaxPayerCategory;
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, taxpayerCategory: nextCat },
                    stage5: {
                      inputs: { ...prev.stage5.inputs, taxpayerCategory: nextCat },
                    },
                  }));
                }}
                className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {TAXPAYER_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat / KPP Terdaftar Wajib Pajak
              </label>
              <input
                type="text"
                value={meta.taxpayerAddress}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, taxpayerAddress: e.target.value },
                  }))
                }
                placeholder="Alamat domisili atau KPP tempat WP terdaftar"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </section>

        {/* Identitas Objek Pajak (Entitas / Saham yang Dialihkan) */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Building2 className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Identitas Objek Pajak (Entitas / Saham Dialihkan)
              </h2>
              <p className="text-xs text-slate-500">
                Badan usaha penerbit saham yang dinilai nilai pasar wajarnya
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Perusahaan Objek Penilaian
              </label>
              <input
                type="text"
                value={meta.companyName}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, companyName: e.target.value },
                  }))
                }
                placeholder="PT ..."
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NPWP Objek Pajak
                </label>
                <input
                  type="text"
                  value={meta.npwp}
                  onChange={(e) =>
                    onChangeProject((prev) => ({
                      ...prev,
                      metadata: { ...prev.metadata, npwp: e.target.value },
                    }))
                  }
                  placeholder="00.000.000.0-000.000"
                  className="w-full h-9 px-3 text-sm num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bentuk Badan Hukum
                </label>
                <select
                  value={meta.legalEntityType}
                  onChange={(e) =>
                    onChangeProject((prev) => ({
                      ...prev,
                      metadata: {
                        ...prev.metadata,
                        legalEntityType: e.target.value as ValuationProject['metadata']['legalEntityType'],
                      },
                    }))
                  }
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="PT Tertutup">PT Tertutup (Non-Bursa)</option>
                  <option value="PT Tbk">PT Tbk (Bursa Efek)</option>
                  <option value="PMA">PT PMA</option>
                  <option value="CV / Firma">CV / Firma</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Kedudukan Objek Pajak
              </label>
              <input
                type="text"
                value={meta.address}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, address: e.target.value },
                  }))
                }
                placeholder="Alamat kantor / pabrik perusahaan objek"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tujuan Penilaian Perpajakan
              </label>
              <input
                type="text"
                value={meta.valuationObjective}
                onChange={(e) =>
                  onChangeProject((prev) => ({
                    ...prev,
                    metadata: { ...prev.metadata, valuationObjective: e.target.value },
                    stage6: { ...prev.stage6, valuationPurpose: e.target.value },
                  }))
                }
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Section 2B: Dasar Penilaian PMK Nomor 79 Tahun 2023 Pasal 5 */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Dasar Penilaian Perpajakan &mdash; PMK Nomor 79 Tahun 2023 Pasal 5
              </h2>
              <p className="text-xs text-slate-500">
                Pilih Jenis Nilai (Pasal 5 ayat (1)) dan Penggunaan Hasil Penilaian (Pasal 5 ayat
                (2)); redaksi resmi terkunci otomatis dan diteruskan ke KKPn serta Bab I Draf
                Laporan Tahap 6
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            Redaksi Resmi Read-Only
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Field 1: Jenis Nilai (Pasal 5 ayat (1) huruf a-r) */}
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="pmk79-jenis-nilai"
                className="block text-xs font-semibold text-slate-800 mb-1"
              >
                1. Jenis Nilai (Pasal 5 ayat (1) huruf a&ndash;r)
              </label>
              <select
                id="pmk79-jenis-nilai"
                value={selectedJenisNilai.code}
                onChange={(e) => handleJenisNilaiChange(e.target.value as Pmk79JenisNilaiCode)}
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PMK79_PASAL_5_AYAT_1_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.dropdownLabel}
                  </option>
                ))}
              </select>
            </div>

            <div
              aria-readonly="true"
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                <span>
                  Redaksi Resmi &middot; PMK 79/2023 Pasal 5 ayat (1) huruf ({selectedJenisNilai.code})
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Lock className="w-3 h-3" />
                  Terkunci
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {PMK79_PASAL_5_AYAT_1_LEAD}
              </p>
              <div className="text-xs text-slate-900 leading-relaxed font-normal select-text pt-0.5">
                <span className="font-semibold text-blue-800 mr-1.5">
                  {selectedJenisNilai.code}.
                </span>
                {selectedJenisNilai.officialText}.
              </div>
            </div>
          </div>

          {/* Field 2: Penggunaan Hasil Penilaian (Pasal 5 ayat (2) huruf a-i) */}
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="pmk79-penggunaan-hasil"
                className="block text-xs font-semibold text-slate-800 mb-1"
              >
                2. Penggunaan Hasil Penilaian (Pasal 5 ayat (2) huruf a&ndash;i)
              </label>
              <select
                id="pmk79-penggunaan-hasil"
                value={selectedPenggunaanHasil.code}
                onChange={(e) =>
                  handlePenggunaanHasilChange(e.target.value as Pmk79PenggunaanHasilCode)
                }
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PMK79_PASAL_5_AYAT_2_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.dropdownLabel}
                  </option>
                ))}
              </select>
            </div>

            <div
              aria-readonly="true"
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                <span>
                  Redaksi Resmi &middot; PMK 79/2023 Pasal 5 ayat (2) huruf (
                  {selectedPenggunaanHasil.code})
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Lock className="w-3 h-3" />
                  Terkunci
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {PMK79_PASAL_5_AYAT_2_LEAD}
              </p>
              <div className="text-xs text-slate-900 leading-relaxed font-normal select-text pt-0.5">
                <span className="font-semibold text-blue-800 mr-1.5">
                  {selectedPenggunaanHasil.code}.
                </span>
                {selectedPenggunaanHasil.officialText}.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2C: Informasi Struktur Saham & Dasar Perolehan */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Informasi Struktur Saham &amp; Dasar Perolehan
              </h2>
              <p className="text-xs text-slate-500">
                Data lembar saham, porsi kepemilikan/pengalihan, dan nilai nominal/dasar perolehan
                yang otomatis diteruskan ke Tahap 4 (Nilai per Saham &amp; Porsi Dialihkan) serta
                Tahap 5 (Capital Gain &amp; PPh)
              </p>
            </div>
          </div>

          {modalSahamNeracaTMinus1 > 0 && (
            <button
              type="button"
              onClick={handleSyncTotalSharesFromNeraca}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sinkronkan dari Modal Saham Neraca{' '}
              <span className="num">{latestTMinus1Record?.year}</span> (
              <span className="num">{formatIdr(modalSahamNeracaTMinus1, true)}</span>)
            </button>
          )}
        </div>

        {/* 3 Primary Share Structure Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* 1. Jumlah Saham Beredar */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="shares-total" className="font-semibold text-slate-800">
                1. Jumlah Saham Beredar
              </label>
              <span className="text-[11px] text-slate-500">100% Saham</span>
            </div>
            <div className="relative">
              <input
                id="shares-total"
                type="text"
                inputMode="numeric"
                value={totalShares > 0 ? formatNumber(totalShares) : ''}
                onChange={(e) => handleTotalSharesChange(e.target.value)}
                placeholder="Contoh: 100.000"
                className="w-full h-10 pl-3 pr-11 text-sm num font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                Lbr
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Terbilang:</span>
              <span className="num font-medium text-slate-700">
                {formatShareCountWords(totalShares)}
              </span>
            </div>
          </div>

          {/* 2. Jumlah Saham Dimiliki / Dialihkan */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="shares-transferred" className="font-semibold text-slate-800">
                2. Saham Dimiliki / Dialihkan
              </label>
              <span
                className={`num text-xs font-semibold ${
                  sharesExceedTotal ? 'text-red-700' : 'text-blue-700'
                }`}
              >
                {ownershipPct.toFixed(2)}%
              </span>
            </div>
            <div className="relative">
              <input
                id="shares-transferred"
                type="text"
                inputMode="numeric"
                value={ownedShares > 0 ? formatNumber(ownedShares) : ''}
                onChange={(e) => handleOwnedSharesChange(e.target.value)}
                placeholder="Contoh: 40.000"
                className={`w-full h-10 pl-3 pr-11 text-sm num font-semibold bg-white border rounded-md focus:outline-none focus:ring-2 ${
                  sharesExceedTotal
                    ? 'border-red-400 focus:ring-red-600'
                    : 'border-slate-300 focus:ring-blue-600'
                }`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                Lbr
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Terbilang:</span>
              <span className="num font-medium text-slate-700">
                {formatShareCountWords(ownedShares)}
              </span>
            </div>
          </div>

          {/* 3. Nilai Nominal per Lembar */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="par-value-per-share" className="font-semibold text-slate-800">
                3. Nilai Nominal per Lembar
              </label>
              <span className="text-[11px] text-slate-500">Par Value</span>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 pointer-events-none">
                Rp
              </span>
              <input
                id="par-value-per-share"
                type="text"
                inputMode="numeric"
                value={parValue > 0 ? formatNumber(parValue) : ''}
                onChange={(e) => handleParValueChange(e.target.value)}
                placeholder="Contoh: 100.000"
                className="w-full h-10 pl-9 pr-3 text-sm num font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Nominal/lembar:</span>
              <span className="num font-medium text-slate-700">{formatIdr(parValue)}</span>
            </div>
          </div>
        </div>

        {sharesExceedTotal && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-900 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>
              Jumlah saham dimiliki/dialihkan (
              <strong className="num">{formatNumber(ownedShares)}</strong> lbr) melebihi total
              saham beredar (<strong className="num">{formatNumber(totalShares)}</strong> lbr).
              Harap sesuaikan agar persentase kepemilikan tidak melampaui 100%.
            </span>
          </div>
        )}

        {/* Dasar Perolehan Saham (Basis untuk Tahap 5 Capital Gain & PPh) */}
        <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Basis Harga / Dasar Perolehan Saham (untuk Analisis Capital Gain &amp; PPh Tahap 5)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pilih dasar nilai perolehan per lembar sesuai riwayat kepemilikan Wajib Pajak (dapat
                disesuaikan kembali secara manual di Tahap 5)
              </p>
            </div>
            <div className="text-xs font-semibold text-slate-900 num">
              Aktif: {formatIdr(effectiveAcquisitionCostPerShare)} / lbr
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleAcquisitionBasisChange('par_value')}
                className={`text-left p-2.5 rounded-md border text-xs transition-colors ${
                  (meta.acquisitionCostBasis ?? 'par_value') === 'par_value'
                    ? 'bg-blue-50 border-blue-600 text-blue-950'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">Nilai Nominal (Par Value)</div>
                <div className="num text-[11px] text-slate-600 mt-0.5">{formatIdr(parValue)}/lbr</div>
              </button>

              <button
                type="button"
                onClick={() => handleAcquisitionBasisChange('equity_book_value')}
                className={`text-left p-2.5 rounded-md border text-xs transition-colors ${
                  meta.acquisitionCostBasis === 'equity_book_value'
                    ? 'bg-blue-50 border-blue-600 text-blue-950'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">Nilai Buku Ekuitas T-1</div>
                <div className="num text-[11px] text-slate-600 mt-0.5">
                  {equityBookValuePerShare > 0
                    ? `${formatIdr(equityBookValuePerShare)}/lbr`
                    : 'Muat 8A T-1 dahulu'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAcquisitionBasisChange('custom')}
                className={`text-left p-2.5 rounded-md border text-xs transition-colors ${
                  meta.acquisitionCostBasis === 'custom'
                    ? 'bg-blue-50 border-blue-600 text-blue-950'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">Harga Perolehan Khusus</div>
                <div className="text-[11px] text-slate-600 mt-0.5">Sesuai akta / historis beli</div>
              </button>
            </div>

            <div className="lg:col-span-4">
              <label
                htmlFor="acquisition-cost-per-share"
                className="block text-[11px] font-medium text-slate-700 mb-1"
              >
                {meta.acquisitionCostBasis === 'custom'
                  ? 'Input Harga Perolehan per Lembar (Rp)'
                  : 'Dasar Perolehan Terhitung per Lembar (Rp)'}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 pointer-events-none">
                  Rp
                </span>
                <input
                  id="acquisition-cost-per-share"
                  type="text"
                  inputMode="numeric"
                  readOnly={meta.acquisitionCostBasis !== 'custom'}
                  value={
                    effectiveAcquisitionCostPerShare > 0
                      ? formatNumber(effectiveAcquisitionCostPerShare)
                      : ''
                  }
                  onChange={(e) => handleCustomAcquisitionCostChange(e.target.value)}
                  placeholder="Masukkan harga perolehan"
                  className={`w-full h-10 pl-9 pr-3 text-sm num font-semibold border rounded-md ${
                    meta.acquisitionCostBasis === 'custom'
                      ? 'bg-white border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600'
                      : 'bg-slate-100 border-slate-200 text-slate-700 cursor-default'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Derived Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-[11px] text-slate-500">Porsi Saham Dimiliki / Dialihkan</div>
            <div
              className={`num text-base font-semibold mt-0.5 ${
                sharesExceedTotal ? 'text-red-700' : 'text-blue-700'
              }`}
            >
              {ownershipPct.toFixed(2)}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              <span className="num">{formatNumber(ownedShares)}</span> /{' '}
              <span className="num">{formatNumber(totalShares)}</span> lbr &middot;{' '}
              {ownershipPct > 50 ? 'Mayoritas' : ownershipPct === 50 ? 'Setara 50%' : 'Minoritas'}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-[11px] text-slate-500">Total Modal Disetor (Paid-up)</div>
            <div className="num text-base font-semibold text-slate-900 mt-0.5">
              {formatIdr(totalPaidUpCapital, true)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 num truncate">
              {modalSahamNeracaTMinus1 > 0
                ? `Neraca 8A: ${formatIdr(modalSahamNeracaTMinus1, true)}`
                : formatIdr(totalPaidUpCapital)}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-[11px] text-slate-500">Nilai Nominal Porsi Dialihkan</div>
            <div className="num text-base font-semibold text-slate-900 mt-0.5">
              {formatIdr(transferredParValue, true)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 num truncate">
              {formatIdr(transferredParValue)}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-[11px] text-slate-500">Total Dasar Perolehan (Tahap 5)</div>
            <div className="num text-base font-semibold text-slate-900 mt-0.5">
              {formatIdr(totalAcquisitionCostTransferred, true)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {meta.acquisitionCostBasis === 'equity_book_value'
                ? 'Basis Nilai Buku Ekuitas T-1'
                : meta.acquisitionCostBasis === 'custom'
                  ? 'Basis Harga Perolehan Khusus'
                  : 'Basis Nilai Nominal (Par)'}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Tahun Penilaian (T) & Tahun SPT Terakhir (T-1) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
          <Calendar className="w-4 h-4 text-blue-700 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tahun Penilaian (T) &amp; Tahun SPT Terakhir yang Digunakan (T-1)
            </h2>
            <p className="text-xs text-slate-500">
              Menetapkan Tahun Penilaian (T) sebagai awal proyeksi dan Basis T-1 (SPT Terakhir)
              sebagai batas atas input Lampiran 8A serta acuan seluruh data makro SEKI &amp; Damodaran
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun Penilaian (T)
            </label>
            <select
              value={meta.valuationYear}
              onChange={(e) => handleValuationYearChange(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm num font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {VALUATION_YEAR_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1">
              Tahun berjalan penilaian (proyeksi dimulai dari tahun T)
            </p>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun SPT Terakhir Digunakan (T-1)
            </label>
            <select
              value={meta.lastSptYear}
              onChange={(e) => handleLastSptYearChange(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm num font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {sptYearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}{' '}
                  {yr === meta.valuationYear - 1
                    ? '(T-1 Standar)'
                    : `(T-${meta.valuationYear - yr})`}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1">
              Basis data historis 8A, makro SEKI &amp; Damodaran (maksimal T-1)
            </p>
          </div>

          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal Transaksi / Cut-Off Penilaian (dd/mm/yyyy)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={meta.transactionDate}
                onChange={(e) => handleTransactionDateChange(e.target.value)}
                placeholder="dd/mm/yyyy"
                className="w-40 h-10 px-3 text-sm num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="date"
                aria-label="Pilih tanggal transaksi"
                value={isoDateValue}
                onChange={(e) => handleTransactionDateChange(e.target.value)}
                className="h-10 px-2.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Format laporan resmi: <span className="font-medium text-slate-900">{officialDatePreview}</span>
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div>
            Rentang tombol tahun input Tahap 1 (Lampiran 8A):{' '}
            <span className="num font-semibold text-slate-900">
              {historicalWindowYears.join(' · ')}
            </span>
          </div>
          <div className="text-slate-500">
            Maksimal Tahun SPT Terakhir T-1 ({' '}
            <span className="num font-semibold text-slate-900">{meta.lastSptYear}</span> ) &middot;
            tidak melampaui T-1 dan tanpa opsi T+1
          </div>
        </div>
      </section>

      {/* Section 4: KLU DJP & Rekomendasi Sinkronisasi SEKI + Damodaran */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Kode KLU DJP &amp; Sinkronisasi Otomatis SEKI + Damodaran
              </h2>
              <p className="text-xs text-slate-500">
                Basis data KLU 5-digit DJP ({totalKluCount} entri) otomatis merekomendasikan sektor
                SEKI Bank Indonesia (Tabel VII.1/VII.2) dan sektor Damodaran, dengan opsi override manual
              </p>
            </div>
          </div>
        </div>

        {/* KLU Search & Resolution */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 relative">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kode KLU 5 Digit atau Cari Nama Lapangan Usaha
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={kluInput}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  const val = e.target.value;
                  setKluInput(val);
                  setShowSuggestions(true);
                  const digits = val.replace(/\D/g, '');
                  if (digits.length === 5) {
                    applyKluResolution(digits);
                  }
                }}
                placeholder="Ketik kode 5 digit (mis. 46900) atau kata kunci..."
                className="w-full h-10 pl-9 pr-3 text-sm num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 w-full bg-white border border-slate-300 rounded-md shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                {suggestions.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(item);
                    }}
                    className="w-full text-left px-3 py-2.5 hover:bg-blue-50/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-xs font-semibold text-blue-700">{item.code}</span>
                      <span className="text-[11px] text-slate-500 truncate">
                        SEKI #{item.sekiSectorId} &middot; {item.damodaranSector}
                      </span>
                    </div>
                    <div className="text-xs text-slate-800 mt-0.5">{item.description}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Uraian KLU Terdeteksi (DJP / KBLI 2020)
            </label>
            <div className="min-h-10 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 truncate">
                  <span className="num text-blue-700 mr-2">{meta.kluCode || '—'}</span>
                  {kluRecommendation?.description || meta.kluDescription || 'Belum teridentifikasi'}
                </div>
                {kluRecommendation && (
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      {kluRecommendation.isExactMatch
                        ? 'Cocok persis 5 digit di database KLU DJP'
                        : 'Fallback Golongan Pokok 2-digit KBLI'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SEKI & Damodaran Synchronization with Manual Override */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* SEKI Category */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-900">
                Kategori SEKI Bank Indonesia (Tabel VII.1 / VII.2)
              </label>
              {meta.sekiSectorOverride ? (
                <button
                  type="button"
                  onClick={handleResetSekiToKlu}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset ke Rekomendasi KLU
                </button>
              ) : (
                <span className="text-xs text-emerald-700 font-medium">Rekomendasi Otomatis KLU</span>
              )}
            </div>

            <select
              value={meta.sekiSectorId}
              onChange={(e) => handleManualSekiChange(Number(e.target.value))}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SEKI_SELECTABLE_SECTORS.map((sec) => (
                <option key={sec.no} value={sec.no}>
                  [{sec.no}] {sec.level === 2 ? '— ' : sec.level === 1 ? '· ' : ''}
                  {sec.nameId}
                </option>
              ))}
            </select>

            <div className="text-xs text-slate-600">
              {meta.sekiSectorOverride && kluRecommendation ? (
                <>
                  Override manual aktif (Rekomendasi KLU: #{kluRecommendation.sekiSectorId}{' '}
                  {resolveSekiSectorName(kluRecommendation.sekiSectorId)}).
                </>
              ) : (
                <>
                  Aktif: <span className="font-medium text-slate-900">{benchmark.sekiSectorName}</span>
                </>
              )}
            </div>
          </div>

          {/* Damodaran Industry */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-md space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-900">
                Sektor Industri Damodaran (Global Beta &amp; ERP)
              </label>
              {meta.damodaranSectorOverride ? (
                <button
                  type="button"
                  onClick={handleResetDamodaranToKlu}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset ke Rekomendasi KLU
                </button>
              ) : (
                <span className="text-xs text-emerald-700 font-medium">Rekomendasi Otomatis KLU</span>
              )}
            </div>

            <select
              value={meta.damodaranSector}
              onChange={(e) => handleManualDamodaranChange(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {damodaranIndustries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>

            <div className="text-xs text-slate-600">
              {meta.damodaranSectorOverride && kluRecommendation ? (
                <>
                  Override manual aktif (Rekomendasi KLU: {kluRecommendation.damodaranSector}).
                </>
              ) : (
                <>
                  Sample global:{' '}
                  <span className="num font-medium text-slate-900">
                    {benchmark.damodaranBeta?.firms ?? '—'}
                  </span>{' '}
                  perusahaan (Basis T-1:{' '}
                  <span className="num">{benchmark.damodaranBeta?.year ?? benchmark.macroReferenceYear}</span>)
                </>
              )}
            </div>
          </div>
        </div>

        {/* Live Reference Snapshot strictly using Basis T-1 for Valuation Year T */}
        <div className="pt-4 border-t border-slate-200">
          <div className="mb-3">
            <div className="text-xs font-semibold text-slate-800">
              Pratinjau Parameter Referensi Otomatis &mdash; Basis T-1 (
              <span className="num text-blue-700">{benchmark.macroReferenceYear}</span>) untuk Tahun
              Penilaian T (<span className="num text-slate-900">{benchmark.valuationYear}</span>)
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh rujukan makroekonomi (SEKI, SBN 10Y/Rf, suku bunga kredit) dan Damodaran (ERP,
              Beta) menggunakan realisasi penuh tahun{' '}
              <span className="num font-medium text-slate-700">{benchmark.macroReferenceYear}</span>{' '}
              (T-1) karena Tahun Penilaian{' '}
              <span className="num font-medium text-slate-700">{benchmark.valuationYear}</span> (T)
              masih berjalan.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">
                PDB Sektor SEKI VII.2 (<span className="num">{benchmark.macroReferenceYear}</span>)
              </div>
              <div className="num text-sm font-semibold text-blue-700 mt-0.5">
                {formatPct(benchmark.valuationMacro.sectorGrowthPct)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Nasional: <span className="num">{formatPct(benchmark.valuationMacro.gdpGrowthNationalPct)}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">
                Unlevered Beta (<span className="num">{benchmark.damodaranBeta?.year ?? benchmark.macroReferenceYear}</span>)
              </div>
              <div className="num text-sm font-semibold text-slate-900 mt-0.5">
                {(benchmark.damodaranBeta?.unleveredBetaCash ?? benchmark.klu.unleveredBeta).toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Raw Beta: <span className="num">{benchmark.damodaranBeta?.beta.toFixed(2) ?? '—'}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">
                Yield SBN 10Y / Rf (<span className="num">{benchmark.macroReferenceYear}</span>)
              </div>
              <div className="num text-sm font-semibold text-slate-900 mt-0.5">
                {formatPct(benchmark.valuationMacro.govtBond10YPct)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                BI Rate: <span className="num">{formatPct(benchmark.valuationMacro.biRatePct)}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">
                Indonesia ERP (<span className="num">{benchmark.macroReferenceYear}</span>)
              </div>
              <div className="num text-sm font-semibold text-slate-900 mt-0.5">
                {formatPct(benchmark.damodaranErpRatingPct)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                CDS: <span className="num">{formatPct(benchmark.damodaranErpCdsPct)}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">
                Kredit Investasi I.26 (<span className="num">{benchmark.macroReferenceYear}</span>)
              </div>
              <div className="num text-sm font-semibold text-slate-900 mt-0.5">
                {formatPct(benchmark.sekiLendingRateKiPct)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                KMK: <span className="num">{formatPct(benchmark.sekiLendingRateKmkPct)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
        </>
      )}
    </div>
  );
};
