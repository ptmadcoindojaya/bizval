import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AhuHighlightRole,
  AhuRelatedPartyBasis,
  AhuShareholderEntity,
  AhuTransactionData,
} from '../types/valuation';
import {
  AhuIdentitySyncPayload,
  ParsedAhuJsonResult,
  buildAhuIdentitySyncPayload,
  buildAhuPrintableHtml,
  buildAhuTableTitle,
  buildAhuTransactionDataFromDeedSelection,
  buildAktaGroupTitle,
  buildAktaHeaderLabel,
  calculatePreciseCeilingPercentage,
  computeSingleSourceTotals,
  evaluateSelectedDeedsSpecialRelationship,
  exportAhuToXlsxBlob,
  formatAhuInt,
  formatAhuPctDisplay,
  formatAktaDateIndonesian,
  formatParsedDeedOptionLabel,
  inferAhuRowHighlightRoleFromDelta,
  parseAhuPercentageNumber,
  parseSingleAhuJsonFile,
  recommendAhuDeedsForValuationYear,
  resolveAhuRowHighlightKind,
} from '../tools/ahuUtils';
import { getDefaultAhuTransactionData } from '../storage/localWorkspaceStore';

export interface AhuIdentitySyncOptions {
  syncObjectIdentity: boolean;
  syncShareStructure: boolean;
  syncTaxpayer: boolean;
}

interface AhuTransactionTabProps {
  companyName: string;
  valuationYear: number;
  ahuData?: AhuTransactionData;
  onChangeAhuData: (nextData: AhuTransactionData) => void;
  /** Lifted in-memory JSON parse state so switching sub-tabs keeps deed picker intact */
  parsedAhuJson: ParsedAhuJsonResult | null;
  selectedAkta1DeedId: string;
  selectedAkta2DeedId: string;
  onParsedAhuJsonChange: (
    parsed: ParsedAhuJsonResult | null,
    akta1Id: string,
    akta2Id: string
  ) => void;
  onSelectedDeedsChange: (akta1Id: string, akta2Id: string) => void;
  /** Atomic callback to sync Tahun Penilaian (T / T-1) along with updated AHU deed selection */
  onChangeValuationYear?: (nextYear: number, nextAhuData?: AhuTransactionData) => void;
  /** Opt-in explicit callback to sync AHU fields into Identitas Wajib Pajak & Objek */
  onSyncIdentityFromAhu?: (
    payload: AhuIdentitySyncPayload,
    options: AhuIdentitySyncOptions
  ) => void;
}

const RELATED_PARTY_OPTIONS: Array<{
  value: AhuRelatedPartyBasis;
  label: string;
  hint: string;
}> = [
  {
    value: 'kepemilikan',
    label: 'Kepemilikan / Penyertaan Modal',
    hint: 'Penyertaan modal langsung/tidak langsung minimal 25% atau transaksi antar pemegang saham terafiliasi',
  },
  {
    value: 'penguasaan',
    label: 'Penguasaan Manajemen / Operasional',
    hint: 'Penguasaan melalui manajemen, direksi/komisaris, atau penggunaan teknologi yang sama',
  },
  {
    value: 'hubungan_keluarga',
    label: 'Hubungan Keluarga',
    hint: 'Hubungan keluarga sedarah maupun semenda dalam garis keturunan lurus dan/atau ke samping satu derajat',
  },
];

export const AhuTransactionTab: React.FC<AhuTransactionTabProps> = ({
  companyName,
  valuationYear,
  ahuData,
  onChangeAhuData,
  parsedAhuJson,
  selectedAkta1DeedId,
  selectedAkta2DeedId,
  onParsedAhuJsonChange,
  onSelectedDeedsChange,
  onChangeValuationYear,
  onSyncIdentityFromAhu,
}) => {
  const data = ahuData ?? getDefaultAhuTransactionData();
  const [isExporting, setIsExporting] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [jsonLoadError, setJsonLoadError] = useState<string | null>(null);
  const [lastAddedRowId, setLastAddedRowId] = useState<string | null>(null);
  const [syncObjectIdentity, setSyncObjectIdentity] = useState(true);
  const [syncShareStructure, setSyncShareStructure] = useState(true);
  const [syncTaxpayer, setSyncTaxpayer] = useState(true);
  const [selectedTransferorId, setSelectedTransferorId] = useState<string>('');
  const [syncInlineFeedback, setSyncInlineFeedback] = useState<string | null>(null);
  const saveNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowNameInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const ahuJsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const ahuRecommendation = useMemo(() => {
    if (!parsedAhuJson) return null;
    return recommendAhuDeedsForValuationYear(parsedAhuJson.deeds, valuationYear);
  }, [parsedAhuJson, valuationYear]);

  const detectedAhuYears = useMemo(() => {
    if (!parsedAhuJson) return [];
    return Array.from(
      new Set(
        parsedAhuJson.deeds
          .map((d) => d.year)
          .filter((y): y is number => y !== null && Number.isFinite(y))
      )
    ).sort((a, b) => b - a);
  }, [parsedAhuJson]);

  const ahuYearSelectOptions = useMemo(() => {
    const options = detectedAhuYears.map((year) => ({
      year,
      hasDeedInJson: true,
    }));
    if (
      detectedAhuYears.length > 0 &&
      Number.isFinite(valuationYear) &&
      !detectedAhuYears.includes(valuationYear)
    ) {
      options.unshift({
        year: valuationYear,
        hasDeedInJson: false,
      });
    }
    return options;
  }, [detectedAhuYears, valuationYear]);

  const recommendationStatusLabel = useMemo(() => {
    if (!ahuRecommendation) return '';
    if (ahuRecommendation.matchType === 'exact' && ahuRecommendation.recommendedYear !== null) {
      return `Akta tepat di ${ahuRecommendation.recommendedYear}`;
    }
    if (ahuRecommendation.matchType === 'nearest' && ahuRecommendation.recommendedYear !== null) {
      return ahuRecommendation.recommendedYear < valuationYear
        ? `Pakai akta sebelumnya (${ahuRecommendation.recommendedYear})`
        : `Pakai akta terdekat (${ahuRecommendation.recommendedYear})`;
    }
    return 'Tahun akta tidak tercatat';
  }, [ahuRecommendation, valuationYear]);

  const selectedPairSpecialAnalysis = useMemo(() => {
    if (!parsedAhuJson) return null;
    const akta1Deed = parsedAhuJson.deeds.find((d) => d.id === selectedAkta1DeedId) ?? null;
    const akta2Deed = parsedAhuJson.deeds.find((d) => d.id === selectedAkta2DeedId) ?? null;
    if (!akta1Deed && !akta2Deed) return null;
    return evaluateSelectedDeedsSpecialRelationship({
      parsedAhuJson,
      akta1Deed,
      akta2Deed,
    });
  }, [parsedAhuJson, selectedAkta1DeedId, selectedAkta2DeedId]);

  const identitySyncPayload = useMemo(
    () =>
      buildAhuIdentitySyncPayload({
        ahuData: data,
        parsedAhuJson,
        selectedTransferorId: selectedTransferorId || undefined,
      }),
    [data, parsedAhuJson, selectedTransferorId]
  );

  const hasSyncableIdentityData = Boolean(
    identitySyncPayload.companyName ||
      identitySyncPayload.npwp ||
      identitySyncPayload.address ||
      identitySyncPayload.totalSharesOutstanding ||
      identitySyncPayload.transferor
  );

  useEffect(() => {
    if (lastAddedRowId && rowNameInputRefs.current[lastAddedRowId]) {
      rowNameInputRefs.current[lastAddedRowId]?.focus();
      setLastAddedRowId(null);
    }
  }, [data.shareholders, lastAddedRowId]);

  const activeAkta1Header = buildAktaHeaderLabel(data.nomorAkta1, data.tanggalAkta1, 1);
  const activeAkta2Header = buildAktaHeaderLabel(data.nomorAkta2, data.tanggalAkta2, 2);
  const akta1GroupTitle = buildAktaGroupTitle(data.nomorAkta1, 1);
  const akta2GroupTitle = buildAktaGroupTitle(data.nomorAkta2, 2);
  const akta1DateFormatted = formatAktaDateIndonesian(data.tanggalAkta1);
  const akta2DateFormatted = formatAktaDateIndonesian(data.tanggalAkta2);
  const tableTitle = buildAhuTableTitle(companyName);

  const totals = useMemo(
    () => computeSingleSourceTotals(data.shareholders, activeAkta1Header, activeAkta2Header),
    [data.shareholders, activeAkta1Header, activeAkta2Header]
  );

  const highlightSummary = useMemo(() => {
    let menyerahkan = 0;
    let menerima = 0;
    let legacy = 0;
    for (const item of data.shareholders) {
      const kind = resolveAhuRowHighlightKind(item);
      if (kind === 'menyerahkan') menyerahkan += 1;
      else if (kind === 'menerima') menerima += 1;
      else if (kind === 'legacy') legacy += 1;
    }
    return {
      menyerahkan,
      menerima,
      legacy,
      total: menyerahkan + menerima + legacy,
    };
  }, [data.shareholders]);

  const commitChange = (next: AhuTransactionData) => {
    onChangeAhuData({
      ...next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAktaMetaChange = (
    field: 'nomorAkta1' | 'tanggalAkta1' | 'nomorAkta2' | 'tanggalAkta2',
    value: string
  ) => {
    const rowFieldMap: Record<
      typeof field,
      'nomor_akta_1' | 'tanggal_akta_1' | 'nomor_akta_2' | 'tanggal_akta_2'
    > = {
      nomorAkta1: 'nomor_akta_1',
      tanggalAkta1: 'tanggal_akta_1',
      nomorAkta2: 'nomor_akta_2',
      tanggalAkta2: 'tanggal_akta_2',
    };
    const rowField = rowFieldMap[field];
    commitChange({
      ...data,
      [field]: value,
      shareholders: data.shareholders.map((row) => ({
        ...row,
        [rowField]: value,
      })),
    });
  };

  const handleNormalizeDateOnBlur = (field: 'tanggalAkta1' | 'tanggalAkta2') => {
    const currentVal = data[field];
    const formatted = formatAktaDateIndonesian(currentVal);
    if (formatted && formatted !== currentVal) {
      handleAktaMetaChange(field, formatted);
    }
  };

  const handleAddRow = () => {
    const newId = `ahu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newRow: AhuShareholderEntity = {
      id: newId,
      nama_pemegang_saham: '',
      alamat: '',
      npwp: '',
      nomor_akta_1: data.nomorAkta1,
      tanggal_akta_1: data.tanggalAkta1,
      jabatan_1: '',
      jumlah_saham_1: '',
      nilai_modal_1: '',
      persentase_1: '',
      nomor_akta_2: data.nomorAkta2,
      tanggal_akta_2: data.tanggalAkta2,
      jabatan_2: '',
      jumlah_saham_2: '',
      nilai_modal_2: '',
      persentase_2: '',
      isHighlighted: false,
      highlightRole: null,
    };
    commitChange({
      ...data,
      shareholders: [...data.shareholders, newRow],
    });
    setLastAddedRowId(newId);
  };

  const handleSetRowHighlightRole = (id: string, role: AhuHighlightRole) => {
    commitChange({
      ...data,
      shareholders: data.shareholders.map((row) => {
        if (row.id !== id) return row;
        const currentKind = resolveAhuRowHighlightKind(row);
        const nextRole: AhuHighlightRole | null = currentKind === role ? null : role;
        return {
          ...row,
          isHighlighted: nextRole !== null,
          highlightRole: nextRole,
        };
      }),
    });
  };

  const handleAutoHighlightFromDelta = () => {
    commitChange({
      ...data,
      shareholders: data.shareholders.map((row) => {
        const inferred = inferAhuRowHighlightRoleFromDelta(row);
        return {
          ...row,
          isHighlighted: inferred !== null,
          highlightRole: inferred,
        };
      }),
    });
  };

  const handleResetHighlights = () => {
    commitChange({
      ...data,
      shareholders: data.shareholders.map((row) => ({
        ...row,
        isHighlighted: false,
        highlightRole: null,
      })),
    });
  };

  const handleRemoveRow = (id: string) => {
    commitChange({
      ...data,
      shareholders: data.shareholders.filter((r) => r.id !== id),
    });
  };

  const handleRowChange = (
    id: string,
    field: keyof AhuShareholderEntity,
    rawValue: string
  ) => {
    commitChange({
      ...data,
      shareholders: data.shareholders.map((row) => {
        if (row.id !== id) return row;

        if (
          field === 'jumlah_saham_1' ||
          field === 'nilai_modal_1' ||
          field === 'jumlah_saham_2' ||
          field === 'nilai_modal_2'
        ) {
          const digitsOnly = rawValue.replace(/[^0-9]/g, '');
          if (digitsOnly === '') {
            return { ...row, [field]: '' };
          }
          const numVal = Number(digitsOnly);
          return {
            ...row,
            [field]: Number.isNaN(numVal) ? '' : numVal,
          };
        }

        if (field === 'persentase_1' || field === 'persentase_2') {
          const cleanedPct = rawValue.replace(/[^0-9.,]/g, '');
          return {
            ...row,
            [field]: cleanedPct,
          };
        }

        return {
          ...row,
          [field]: rawValue,
        };
      }),
    });
  };

  const handleAutoCalculatePercentages = () => {
    const realTotalSaham1 = data.shareholders.reduce(
      (acc, r) => acc + (Number(r.jumlah_saham_1) || 0),
      0
    );
    const realTotalModal1 = data.shareholders.reduce(
      (acc, r) => acc + (Number(r.nilai_modal_1) || 0),
      0
    );
    const realTotalSaham2 = data.shareholders.reduce(
      (acc, r) => acc + (Number(r.jumlah_saham_2) || 0),
      0
    );
    const realTotalModal2 = data.shareholders.reduce(
      (acc, r) => acc + (Number(r.nilai_modal_2) || 0),
      0
    );

    const updatedRows = data.shareholders.map((r) => {
      let p1: number | string = '';
      const s1 = Number(r.jumlah_saham_1) || 0;
      const m1 = Number(r.nilai_modal_1) || 0;
      if (realTotalSaham1 > 0) {
        p1 = s1 > 0 ? calculatePreciseCeilingPercentage(s1, realTotalSaham1) : '';
      } else if (realTotalModal1 > 0) {
        p1 = m1 > 0 ? calculatePreciseCeilingPercentage(m1, realTotalModal1) : '';
      }

      let p2: number | string = '';
      const s2 = Number(r.jumlah_saham_2) || 0;
      const m2 = Number(r.nilai_modal_2) || 0;
      if (realTotalSaham2 > 0) {
        p2 = s2 > 0 ? calculatePreciseCeilingPercentage(s2, realTotalSaham2) : '';
      } else if (realTotalModal2 > 0) {
        p2 = m2 > 0 ? calculatePreciseCeilingPercentage(m2, realTotalModal2) : '';
      }

      return {
        ...r,
        persentase_1: p1,
        persentase_2: p2,
      };
    });

    commitChange({
      ...data,
      shareholders: updatedRows,
    });
  };

  const handleToggleRelatedPartyBasis = (basis: AhuRelatedPartyBasis) => {
    const current = data.relatedPartyBases ?? [];
    const exists = current.includes(basis);
    const nextBases = exists ? current.filter((b) => b !== basis) : [...current, basis];
    commitChange({
      ...data,
      relatedPartyBases: nextBases,
    });
  };

  const handleNormalizeAndConfirmSave = () => {
    const formattedDate1 = formatAktaDateIndonesian(data.tanggalAkta1) || data.tanggalAkta1;
    const formattedDate2 = formatAktaDateIndonesian(data.tanggalAkta2) || data.tanggalAkta2;
    const syncedRows = data.shareholders.map((row) => {
      const numP1 = parseAhuPercentageNumber(row.persentase_1);
      const numP2 = parseAhuPercentageNumber(row.persentase_2);
      return {
        ...row,
        nomor_akta_1: data.nomorAkta1,
        tanggal_akta_1: formattedDate1,
        jabatan_1: row.jabatan_1 ?? '',
        persentase_1: numP1 > 0 ? Math.round(numP1 * 100) / 100 : '',
        nomor_akta_2: data.nomorAkta2,
        tanggal_akta_2: formattedDate2,
        jabatan_2: row.jabatan_2 ?? '',
        persentase_2: numP2 > 0 ? Math.round(numP2 * 100) / 100 : '',
      };
    });
    commitChange({
      ...data,
      tanggalAkta1: formattedDate1,
      tanggalAkta2: formattedDate2,
      shareholders: syncedRows,
    });
    setSaveNotice(
      'Data Transaksi AHU tersimpan di workspace proyek dan otomatis tersinkron ke narasi LPn Bagian II.A & III.D serta cadangan Simpan JSON.'
    );
    setTimeout(() => setSaveNotice(null), 4000);
  };

  const showSaveNotice = (message: string, durationMs = 5000) => {
    setSaveNotice(message);
    if (saveNoticeTimerRef.current) {
      clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = setTimeout(() => {
      setSaveNotice(null);
      saveNoticeTimerRef.current = null;
    }, durationMs);
  };

  const buildMergedAhuDataForDeeds = (
    parsedResult: ParsedAhuJsonResult,
    akta1Id: string,
    akta2Id: string,
    autoApplySpecialRelationship = false
  ): AhuTransactionData | null => {
    const akta1Deed = parsedResult.deeds.find((d) => d.id === akta1Id) ?? null;
    const akta2Deed = parsedResult.deeds.find((d) => d.id === akta2Id) ?? null;
    if (!akta1Deed && !akta2Deed) return null;

    const pairSpecial = evaluateSelectedDeedsSpecialRelationship({
      parsedAhuJson: parsedResult,
      akta1Deed,
      akta2Deed,
    });

    const shouldApplySpecial =
      autoApplySpecialRelationship &&
      pairSpecial &&
      pairSpecial.suggestedBases.length > 0;

    return buildAhuTransactionDataFromDeedSelection({
      akta1Deed,
      akta2Deed,
      existingAhuData: data,
      ahuProfile: parsedResult.ahuProfile,
      sourceFilename: parsedResult.sourceFilename,
      autoHighlightChangedRows: true,
      applySuggestedRelatedParty: shouldApplySpecial
        ? {
            bases: pairSpecial.suggestedBases,
            notes: pairSpecial.suggestedNotes,
          }
        : null,
    });
  };

  const applySelectedJsonDeeds = (
    parsedResult: ParsedAhuJsonResult,
    akta1Id: string,
    akta2Id: string,
    options?: {
      customNotice?: string;
      autoApplySpecialRelationship?: boolean;
    }
  ) => {
    const merged = buildMergedAhuDataForDeeds(
      parsedResult,
      akta1Id,
      akta2Id,
      Boolean(options?.autoApplySpecialRelationship)
    );
    if (!merged) {
      setJsonLoadError('Pilih minimal satu akta (Akta 1 atau Akta 2) sebelum menerapkan ke tabel AHU.');
      return;
    }
    setJsonLoadError(null);
    commitChange(merged);
    setSelectedTransferorId('');
    showSaveNotice(
      options?.customNotice ??
        `Data AHU dari "${parsedResult.sourceFilename}" (${merged.shareholders.length} pemegang saham) berhasil diterapkan ke formulir & pratinjau tabel AHU.`,
      5000
    );
  };

  const handleAhuValuationYearChange = (nextYear: number) => {
    if (!parsedAhuJson || !Number.isFinite(nextYear)) return;
    const nextRec = recommendAhuDeedsForValuationYear(parsedAhuJson.deeds, nextYear);
    const nextAkta1 = nextRec.recommendedAkta1Id ?? '';
    const nextAkta2 = nextRec.recommendedAkta2Id ?? '';

    onSelectedDeedsChange(nextAkta1, nextAkta2);
    setSelectedTransferorId('');
    setJsonLoadError(null);

    const merged = buildMergedAhuDataForDeeds(parsedAhuJson, nextAkta1, nextAkta2, true);
    const stampedMerged = merged
      ? { ...merged, updatedAt: new Date().toISOString() }
      : undefined;

    if (onChangeValuationYear) {
      onChangeValuationYear(nextYear, stampedMerged);
    } else if (stampedMerged) {
      onChangeAhuData(stampedMerged);
    }

    const nextTMinus1 = Math.max(2015, nextYear - 1);
    const matchSummary =
      nextRec.matchType === 'exact'
        ? `akta tepat di ${nextYear}`
        : nextRec.recommendedYear !== null
          ? nextRec.recommendedYear < nextYear
            ? `akta sebelumnya (${nextRec.recommendedYear})`
            : `akta terdekat (${nextRec.recommendedYear})`
          : 'entri terbaru';
    showSaveNotice(
      `Tahun Penilaian disinkronkan ke T = ${nextYear} (Basis T-1 = ${nextTMinus1}). Pasangan Akta 1 & Akta 2 diperbarui memakai ${matchSummary}.`,
      5000
    );
  };

  const handleApplyDetectedSpecialRelationship = () => {
    if (!selectedPairSpecialAnalysis) return;
    commitChange({
      ...data,
      relatedPartyBases: selectedPairSpecialAnalysis.suggestedBases,
      relatedPartyNotes: selectedPairSpecialAnalysis.suggestedNotes || data.relatedPartyNotes || '',
    });
    setSaveNotice(
      'Hasil deteksi Hubungan Istimewa Pasal 18 ayat (4) UU PPh telah diterapkan ke formulir AHU dan otomatis tersinkron ke narasi LPn.'
    );
    setTimeout(() => setSaveNotice(null), 4500);
  };

  useEffect(() => {
    return () => {
      if (saveNoticeTimerRef.current) {
        clearTimeout(saveNoticeTimerRef.current);
      }
      if (syncFeedbackTimerRef.current) {
        clearTimeout(syncFeedbackTimerRef.current);
      }
    };
  }, []);

  const showSyncFeedback = (message: string) => {
    setSaveNotice(message);
    setSyncInlineFeedback(message);
    if (syncFeedbackTimerRef.current) {
      clearTimeout(syncFeedbackTimerRef.current);
    }
    syncFeedbackTimerRef.current = setTimeout(() => {
      setSyncInlineFeedback(null);
      syncFeedbackTimerRef.current = null;
    }, 5000);
  };

  const handleExecuteOptInIdentitySync = () => {
    if (!onSyncIdentityFromAhu) return;
    if (!syncObjectIdentity && !syncShareStructure && !syncTaxpayer) return;
    onSyncIdentityFromAhu(identitySyncPayload, {
      syncObjectIdentity,
      syncShareStructure,
      syncTaxpayer,
    });
    const syncedParts: string[] = [];
    if (syncObjectIdentity) syncedParts.push('Identitas Objek Pajak');
    if (syncShareStructure) syncedParts.push('Struktur Saham & Tanggal Transaksi');
    if (syncTaxpayer && identitySyncPayload.transferor) {
      syncedParts.push(`Identitas Wajib Pajak (${identitySyncPayload.transferor.nama})`);
    }
    showSyncFeedback(
      `Sinkronisasi opt-in berhasil diterapkan ke Tab Identitas Wajib Pajak & Objek: ${syncedParts.join(', ')}.`
    );
  };

  const handleQuickSyncTaxpayerOnly = () => {
    if (!onSyncIdentityFromAhu || !identitySyncPayload.transferor) return;
    const transferor = identitySyncPayload.transferor;
    const absShares = Math.abs(
      identitySyncPayload.sharesOwnedOrTransferred ?? transferor.deltaShares ?? 0
    );
    onSyncIdentityFromAhu(identitySyncPayload, {
      syncObjectIdentity: false,
      syncShareStructure: false,
      syncTaxpayer: true,
    });
    showSyncFeedback(
      `Data Wajib Pajak (Pengalih) "${transferor.nama}" beserta ${formatAhuInt(absShares) || '0'} lembar saham dialihkan berhasil dikirim ke Tab Identitas Wajib Pajak & Objek (Identitas Objek, Saham Beredar, dan Nilai Nominal tidak diubah).`
    );
  };

  const handleAhuJsonFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset value immediately so the same single file can be re-selected if needed
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json') && file.type && !file.type.includes('json')) {
      setJsonLoadError(
        `File "${file.name}" bukan file .json. Pilih satu file JSON AHU individu yang valid.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseSingleAhuJsonFile(text, file.name);
        const rec = recommendAhuDeedsForValuationYear(parsed.deeds, valuationYear);
        const nextAkta1 = rec.recommendedAkta1Id ?? '';
        const nextAkta2 = rec.recommendedAkta2Id ?? '';

        setJsonLoadError(null);
        onParsedAhuJsonChange(parsed, nextAkta1, nextAkta2);

        const formatTag =
          parsed.sourceFormat === 'ahu_official'
            ? 'Format Resmi Ditjen AHU'
            : 'Format JSON AHU';

        // Terapkan otomatis pasangan rekomendasi beserta deteksi awal Hubungan Istimewa
        applySelectedJsonDeeds(parsed, nextAkta1, nextAkta2, {
          autoApplySpecialRelationship: true,
          customNotice: `File JSON AHU "${file.name}" berhasil dimuat (${formatTag}, ${parsed.deeds.length} akta terdeteksi). Pasangan akta rekomendasi untuk Tahun Penilaian T = ${valuationYear} dan indikasi Hubungan Istimewa Pasal 18 ayat (4) telah diterapkan.`,
        });
      } catch (err: unknown) {
        onParsedAhuJsonChange(null, '', '');
        setJsonLoadError(
          err instanceof Error
            ? err.message
            : `Gagal membaca file JSON AHU "${file.name}".`
        );
      }
    };
    reader.onerror = () => {
      setJsonLoadError(`Browser tidak dapat membaca file "${file.name}". Coba pilih ulang file JSON AHU Anda.`);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadXlsx = () => {
    if (isExporting || data.shareholders.length === 0 || !totals.isOverallIntegrityValid) return;
    setIsExporting(true);
    try {
      const { blob, filename } = exportAhuToXlsxBlob(data, companyName || 'Perusahaan');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Gagal mengekspor Data AHU (.xlsx):', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPdf = () => {
    if (data.shareholders.length === 0) return;
    const html = buildAhuPrintableHtml(data, companyName || 'Perusahaan');
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  };

  return (
    <div className="space-y-6">
      {/* Summary Header Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Data Transaksi AHU (Administrasi Hukum Umum): Komparasi Lintas Akta
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-3xl">
              Komparasi pemegang saham dan pengurus Akta 1 vs Akta 2 untuk{' '}
              <strong className="text-slate-700">{companyName || 'Objek Penilaian'}</strong>. Data
              terisolasi dari kalkulasi Tahap 1-5 dan tersinkron ke LPn Bagian II.A &amp; III.D.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={ahuJsonFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleAhuJsonFileSelected}
              className="hidden"
              aria-label="Pilih satu file JSON AHU individu"
            />
            <button
              type="button"
              onClick={() => ahuJsonFileInputRef.current?.click()}
              title="Muat satu file JSON AHU individu untuk mengisi daftar pemegang saham, jabatan, dan komparasi lintas akta"
              className="px-3.5 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Muat JSON AHU
            </button>
            <button
              type="button"
              onClick={handleNormalizeAndConfirmSave}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Data AHU
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={data.shareholders.length === 0}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadXlsx}
              disabled={
                isExporting ||
                data.shareholders.length === 0 ||
                !totals.isOverallIntegrityValid
              }
              title={
                !totals.isOverallIntegrityValid
                  ? 'Ekspor dinonaktifkan sementara karena Total Persentase di luar rentang 99,98% – 100,02%'
                  : 'Unduh tabel Data Transaksi AHU berformat Excel (.xlsx)'
              }
              className="px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {isExporting ? 'Menyiapkan XLSX...' : 'Download Data AHU (.xlsx)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Pemegang Saham Tercatat</div>
            <div className="text-base font-semibold text-slate-900 num mt-0.5">
              {data.shareholders.length} Entitas
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Perbandingan susunan lintas Akta 1 vs Akta 2
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500 truncate">{activeAkta1Header}</div>
            <div className="text-base font-semibold text-slate-900 num mt-0.5">
              {formatAhuInt(totals.totalSaham1) || '0'} lbr &middot;{' '}
              <span className={!totals.isIntegrityValidAkta1 ? 'text-red-700' : 'text-blue-700'}>
                {formatAhuPctDisplay(totals.totalPersen1) || '0%'}
              </span>
            </div>
            <div className="text-xs text-slate-500 num mt-0.5">
              Modal Disetor: Rp{formatAhuInt(totals.totalModal1) || '0'}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500 truncate">{activeAkta2Header}</div>
            <div className="text-base font-semibold text-slate-900 num mt-0.5">
              {formatAhuInt(totals.totalSaham2) || '0'} lbr &middot;{' '}
              <span className={!totals.isIntegrityValidAkta2 ? 'text-red-700' : 'text-emerald-700'}>
                {formatAhuPctDisplay(totals.totalPersen2) || '0%'}
              </span>
            </div>
            <div className="text-xs text-slate-500 num mt-0.5">
              Modal Disetor: Rp{formatAhuInt(totals.totalModal2) || '0'}
            </div>
          </div>
        </div>

        {saveNotice && (
          <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{saveNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveNotice(null)}
              className="text-emerald-700 hover:underline font-medium shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {jsonLoadError && (
          <div
            role="alert"
            className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{jsonLoadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setJsonLoadError(null)}
              className="text-red-700 hover:underline font-medium shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {!totals.isOverallIntegrityValid && (
          <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-red-800">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>
                Validasi Integritas Persentase (Di Luar Batas Kewajaran 99,98% – 100,02%)
              </span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-xs text-red-700">
              {totals.integrityErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Panel Impor Single-File JSON AHU & Rekomendasi Tahun Akta berdasarkan Tahun Penilaian (T) */}
      {parsedAhuJson && ahuRecommendation && (
        <section className="bg-white border border-blue-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FileJson className="w-4 h-4 text-blue-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Sumber JSON AHU Dimuat: {parsedAhuJson.sourceFilename}
                </h3>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 num">
                  {parsedAhuJson.deeds.length} Akta Terdeteksi
                </span>
                {parsedAhuJson.sourceFormat === 'ahu_official' && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                    Format Resmi Ditjen AHU
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {parsedAhuJson.companyName ? (
                  <>
                    Entitas pada JSON:{' '}
                    <strong className="text-slate-700">{parsedAhuJson.companyName}</strong>.{' '}
                  </>
                ) : null}
                Pilih pasangan Akta 1 (Sebelum Perubahan) dan Akta 2 (Saat Perubahan) untuk
                pengujian.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onParsedAhuJsonChange(null, '', '')}
              className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-md shrink-0 cursor-pointer"
              title="Tutup panel pilihan akta JSON AHU"
              aria-label="Tutup panel pilihan akta JSON AHU"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Kotak Rekomendasi Berdasarkan Tahun Penilaian (T) */}
          <div
            className={`p-3.5 rounded-md border text-xs space-y-2 ${
              ahuRecommendation.matchType === 'exact'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : 'bg-amber-50/80 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Calendar
                  aria-hidden="true"
                  className={`w-4 h-4 shrink-0 ${
                    ahuRecommendation.matchType === 'exact' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                />
                <span className="font-semibold">
                  Rekomendasi Akta untuk Tahun Penilaian (T ={' '}
                  <span className="num">{valuationYear}</span>)
                </span>
                {recommendationStatusLabel && (
                  <span
                    className={`num text-[11px] px-2 py-0.5 rounded font-semibold ${
                      ahuRecommendation.matchType === 'exact'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    {recommendationStatusLabel}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {detectedAhuYears.length > 0 && onChangeValuationYear && (
                  <div className="inline-flex items-center gap-1.5">
                    <label
                      htmlFor="ahu-valuation-year-select"
                      className="text-xs font-medium whitespace-nowrap"
                    >
                      Tahun (T)
                    </label>
                    <select
                      id="ahu-valuation-year-select"
                      value={valuationYear}
                      onChange={(e) => handleAhuValuationYearChange(Number(e.target.value))}
                      className="h-8 px-2.5 text-xs font-semibold num bg-white text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                    >
                      {ahuYearSelectOptions.map((opt) => (
                        <option key={opt.year} value={opt.year}>
                          {opt.hasDeedInJson
                            ? `${opt.year}`
                            : `${opt.year} (T aktif, tanpa akta)`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const rec1 = ahuRecommendation.recommendedAkta1Id ?? '';
                    const rec2 = ahuRecommendation.recommendedAkta2Id ?? '';
                    onSelectedDeedsChange(rec1, rec2);
                    applySelectedJsonDeeds(parsedAhuJson, rec1, rec2, {
                      autoApplySpecialRelationship: true,
                      customNotice: `Pasangan akta rekomendasi untuk Tahun Penilaian T = ${valuationYear} beserta hasil deteksi Hubungan Istimewa telah diterapkan ke tabel AHU.`,
                    });
                  }}
                  className="h-8 px-3 text-xs font-medium bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Gunakan Rekomendasi T={valuationYear}
                </button>
              </div>
            </div>

            <p className="leading-relaxed opacity-95">{ahuRecommendation.reason}</p>
          </div>

          {parsedAhuJson.warnings.length > 0 && (
            <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
              {parsedAhuJson.warnings.join(' ')}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label
                htmlFor="ahu-json-akta1-select"
                className="block font-semibold text-blue-900"
              >
                Pilih Akta 1 (Sebelum Perubahan)
              </label>
              <select
                id="ahu-json-akta1-select"
                value={selectedAkta1DeedId}
                onChange={(e) => onSelectedDeedsChange(e.target.value, selectedAkta2DeedId)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">(Kosongkan / Tidak Dipilih)</option>
                {parsedAhuJson.deeds.map((deed) => {
                  const isRec1 = deed.id === ahuRecommendation.recommendedAkta1Id;
                  return (
                    <option key={deed.id} value={deed.id}>
                      {isRec1 ? '[Rekomendasi Akta 1] ' : ''}
                      {formatParsedDeedOptionLabel(deed)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ahu-json-akta2-select"
                className="block font-semibold text-emerald-900"
              >
                Pilih Akta 2 (Saat Perubahan, Acuan Tahun Penilaian T={valuationYear})
              </label>
              <select
                id="ahu-json-akta2-select"
                value={selectedAkta2DeedId}
                onChange={(e) => onSelectedDeedsChange(selectedAkta1DeedId, e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">(Kosongkan / Tidak Dipilih)</option>
                {parsedAhuJson.deeds.map((deed) => {
                  const isRec2 = deed.id === ahuRecommendation.recommendedAkta2Id;
                  const recTag = isRec2
                    ? ahuRecommendation.matchType === 'exact'
                      ? `[Rekomendasi T=${valuationYear}] `
                      : `[Terdekat T=${valuationYear}] `
                    : '';
                  return (
                    <option key={deed.id} value={deed.id}>
                      {recTag}
                      {formatParsedDeedOptionLabel(deed)}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {selectedPairSpecialAnalysis && (
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <ShieldAlert
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      selectedPairSpecialAnalysis.isAffiliated
                        ? 'text-amber-700'
                        : 'text-slate-500'
                    }`}
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="font-semibold text-slate-900">
                      {selectedPairSpecialAnalysis.comparison
                        ? selectedPairSpecialAnalysis.comparison.eventTitle
                        : 'Analisis Struktur Kepemilikan & Hubungan Istimewa (Pasal 18 ayat (4) UU PPh)'}
                    </div>
                    {selectedPairSpecialAnalysis.comparison && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {selectedPairSpecialAnalysis.comparison.eventSummary}
                      </p>
                    )}
                  </div>
                </div>

                {selectedPairSpecialAnalysis.suggestedBases.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyDetectedSpecialRelationship}
                    className="px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Terapkan Deteksi Hubungan Istimewa
                  </button>
                )}
              </div>

              {selectedPairSpecialAnalysis.comparison &&
                selectedPairSpecialAnalysis.comparison.transferFlows.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Estimasi Alur Peralihan Saham:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedPairSpecialAnalysis.comparison.transferFlows.map((flow, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-slate-200 text-xs text-slate-800"
                        >
                          <span className="font-medium">{flow.fromName}</span>
                          <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className="font-medium">{flow.toName}</span>
                          <span className="num font-semibold text-blue-800">
                            ({formatAhuInt(flow.lembar)} lbr)
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {selectedPairSpecialAnalysis.badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedPairSpecialAnalysis.badges.map((badge) => (
                    <span
                      key={badge.type}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
                      title={badge.pasalRef}
                    >
                      <span>{badge.label}</span>
                      <span className="text-[11px] text-amber-700">({badge.pasalRef})</span>
                    </span>
                  ))}
                </div>
              )}

              {selectedPairSpecialAnalysis.familyClusters.length > 0 && (
                <div className="text-xs text-slate-600 space-y-1 pt-1 border-t border-slate-200/80">
                  {selectedPairSpecialAnalysis.familyClusters.map((fc, idx) => (
                    <div key={idx}>
                      <strong className="text-slate-800">{fc.familyName}:</strong>{' '}
                      {fc.members.map((m) => m.nama).join(', ')}.
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Tahun tersedia pada JSON:{' '}
              <strong className="num text-slate-700">
                {detectedAhuYears.join(', ') || 'Tidak tercatat'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() =>
                applySelectedJsonDeeds(parsedAhuJson, selectedAkta1DeedId, selectedAkta2DeedId, {
                  autoApplySpecialRelationship: true,
                })
              }
              disabled={!selectedAkta1DeedId && !selectedAkta2DeedId}
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Terapkan Pilihan ke Tabel AHU
            </button>
          </div>
        </section>
      )}

      {/* Ringkasan Metadata Legal AHU Tersimpan (Notaris, SK, Modal Dasar, Pemilik Manfaat) */}
      {data.ahuMetadata &&
        (data.ahuMetadata.namaNotaris1 ||
          data.ahuMetadata.namaNotaris2 ||
          data.ahuMetadata.nomorSk1 ||
          data.ahuMetadata.nomorSk2 ||
          data.ahuMetadata.modalDasarTotal ||
          (data.ahuMetadata.beneficialOwners && data.ahuMetadata.beneficialOwners.length > 0)) && (
          <section className="bg-slate-50/80 border border-slate-200 rounded-lg p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <FileJson className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span>Metadata Legal AHU Tersimpan (Tersinkron ke Narasi LPn &amp; Simpan JSON)</span>
              </div>
              {data.ahuMetadata.sourceFilename && (
                <span className="text-[11px] text-slate-500">
                  Sumber: <strong className="text-slate-700">{data.ahuMetadata.sourceFilename}</strong>
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
              {(data.ahuMetadata.nomorSk2 || data.ahuMetadata.nomorSk1 || data.ahuMetadata.namaNotaris2 || data.ahuMetadata.namaNotaris1) && (
                <div className="space-y-0.5">
                  <div className="text-slate-500 font-medium">SK Kemenkumham &amp; Notaris</div>
                  {(data.ahuMetadata.nomorSk2 || data.ahuMetadata.nomorSk1) && (
                    <div className="text-slate-800 font-mono">
                      {data.ahuMetadata.nomorSk2 || data.ahuMetadata.nomorSk1}
                    </div>
                  )}
                  {(data.ahuMetadata.namaNotaris2 || data.ahuMetadata.namaNotaris1) && (
                    <div className="text-slate-700">
                      Notaris: {data.ahuMetadata.namaNotaris2 || data.ahuMetadata.namaNotaris1}
                    </div>
                  )}
                </div>
              )}

              {(data.ahuMetadata.modalDasarTotal || data.ahuMetadata.hargaPerLembar) && (
                <div className="space-y-0.5">
                  <div className="text-slate-500 font-medium">Struktur Modal Dasar &amp; Nominal</div>
                  {data.ahuMetadata.modalDasarTotal ? (
                    <div className="text-slate-800 num">
                      Modal Dasar: Rp{formatAhuInt(data.ahuMetadata.modalDasarTotal)}
                      {data.ahuMetadata.modalDasarLembar
                        ? ` (${formatAhuInt(data.ahuMetadata.modalDasarLembar)} lbr)`
                        : ''}
                    </div>
                  ) : null}
                  {data.ahuMetadata.hargaPerLembar ? (
                    <div className="text-slate-700 num">
                      Nilai Nominal: Rp{formatAhuInt(data.ahuMetadata.hargaPerLembar)} / lembar
                    </div>
                  ) : null}
                </div>
              )}

              {data.ahuMetadata.beneficialOwners && data.ahuMetadata.beneficialOwners.length > 0 && (
                <div className="space-y-0.5">
                  <div className="text-slate-500 font-medium">
                    Pemilik Manfaat / Beneficial Owner ({data.ahuMetadata.beneficialOwners.length})
                  </div>
                  <div className="text-slate-800">
                    {data.ahuMetadata.beneficialOwners
                      .map((bo) =>
                        bo.hubunganBo ? `${bo.namaLengkap} (${bo.hubunganBo})` : bo.namaLengkap
                      )
                      .join('; ')}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

      {/* Panel Sinkronisasi Opt-In ke Tab Identitas Wajib Pajak & Objek */}
      {onSyncIdentityFromAhu && hasSyncableIdentityData && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-2.5 border-b border-slate-200">
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Sinkronisasi Opt-In ke Tab Identitas Wajib Pajak &amp; Objek</span>
              </h3>
              <p className="text-xs text-slate-500">
                Salin data identitas dan struktur saham terpilih dari AHU ke Tab Identitas Wajib
                Pajak &amp; Objek secara opt-in.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExecuteOptInIdentitySync}
              disabled={!syncObjectIdentity && !syncShareStructure && !syncTaxpayer}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              Sinkronkan ke Identitas WP &amp; Objek
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex items-start gap-2.5 p-3 rounded-md border border-slate-200 bg-slate-50/60 cursor-pointer">
              <input
                type="checkbox"
                checked={syncObjectIdentity}
                onChange={(e) => setSyncObjectIdentity(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-slate-900">Identitas Objek Pajak</div>
                <div className="text-[11px] text-slate-600 truncate">
                  {identitySyncPayload.companyName || 'Nama PT tidak tercatat'}
                </div>
                {identitySyncPayload.npwp && (
                  <div className="text-[11px] text-slate-500 num">
                    NPWP: {identitySyncPayload.npwp}
                  </div>
                )}
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-md border border-slate-200 bg-slate-50/60 cursor-pointer">
              <input
                type="checkbox"
                checked={syncShareStructure}
                onChange={(e) => setSyncShareStructure(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-slate-900">Struktur Saham &amp; Tanggal</div>
                <div className="text-[11px] text-slate-600 num">
                  Total:{' '}
                  {identitySyncPayload.totalSharesOutstanding
                    ? `${formatAhuInt(identitySyncPayload.totalSharesOutstanding)} lbr`
                    : '-'}
                  {identitySyncPayload.parValuePerShare
                    ? ` (@Rp${formatAhuInt(identitySyncPayload.parValuePerShare)})`
                    : ''}
                </div>
                {identitySyncPayload.transactionDateDdMmYyyy && (
                  <div className="text-[11px] text-slate-500 num">
                    Tgl Akta: {identitySyncPayload.transactionDateDdMmYyyy}
                  </div>
                )}
              </div>
            </label>

            <div className="p-3 rounded-md border border-slate-200 bg-slate-50/60 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncTaxpayer && Boolean(identitySyncPayload.transferor)}
                    disabled={!identitySyncPayload.transferor}
                    onChange={(e) => setSyncTaxpayer(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 disabled:opacity-40 shrink-0"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900">Wajib Pajak (Pengalih)</div>
                    {identitySyncPayload.transferor ? (
                      <div className="text-[11px] text-slate-600 truncate">
                        {identitySyncPayload.transferor.nama} (
                        <span className="num">
                          {formatAhuInt(identitySyncPayload.transferor.deltaShares)} lbr
                        </span>
                        )
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        Tidak ada pihak berkurang lembar sahamnya pada pasangan akta ini
                      </div>
                    )}
                  </div>
                </label>

                <button
                  type="button"
                  onClick={handleQuickSyncTaxpayerOnly}
                  disabled={!identitySyncPayload.transferor}
                  title="Kirim hanya data Wajib Pajak (Pengalih) dan jumlah saham dialihkan ke Tab Identitas Wajib Pajak & Objek tanpa mengubah Identitas Objek atau Struktur Saham lainnya"
                  className="px-2 py-1 text-[11px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-45 disabled:cursor-not-allowed rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  <span>Kirim ke Identitas WP</span>
                </button>
              </div>

              {identitySyncPayload.transferorCandidates.length > 1 && (
                <select
                  aria-label="Pilih Wajib Pajak pengalih saham"
                  value={identitySyncPayload.transferor?.id ?? ''}
                  onChange={(e) => setSelectedTransferorId(e.target.value)}
                  className="w-full h-8 px-2 bg-white border border-slate-300 rounded text-[11px] focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {identitySyncPayload.transferorCandidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.nama} (-{formatAhuInt(cand.deltaShares)} lbr)
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {syncInlineFeedback && (
            <div
              role="status"
              className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>{syncInlineFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncInlineFeedback(null)}
                className="text-emerald-700 hover:underline font-medium shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-blue-800">
              Data Akta 1 (Sebelum Perubahan)
            </h3>
            <span className="text-xs font-mono text-slate-600">
              Total Riil: <strong>{formatAhuInt(totals.totalSaham1) || '0'}</strong> lbr
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Akta 1
              </label>
              <input
                type="text"
                value={data.nomorAkta1}
                onChange={(e) => handleAktaMetaChange('nomorAkta1', e.target.value)}
                placeholder="Contoh: 30"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Akta 1 (dd mmmm yyyy)
              </label>
              <input
                type="text"
                value={data.tanggalAkta1}
                onChange={(e) => handleAktaMetaChange('tanggalAkta1', e.target.value)}
                onBlur={() => handleNormalizeDateOnBlur('tanggalAkta1')}
                placeholder="Contoh: 01 Januari 2026"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-emerald-800">
              Data Akta 2 (Saat Perubahan)
            </h3>
            <span className="text-xs font-mono text-slate-600">
              Total Riil: <strong>{formatAhuInt(totals.totalSaham2) || '0'}</strong> lbr
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Akta 2
              </label>
              <input
                type="text"
                value={data.nomorAkta2}
                onChange={(e) => handleAktaMetaChange('nomorAkta2', e.target.value)}
                placeholder="Contoh: 19"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Akta 2 (dd mmmm yyyy)
              </label>
              <input
                type="text"
                value={data.tanggalAkta2}
                onChange={(e) => handleAktaMetaChange('tanggalAkta2', e.target.value)}
                onBlur={() => handleNormalizeDateOnBlur('tanggalAkta2')}
                placeholder="Contoh: 01 Januari 2026"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Identifikasi Unsur Hubungan Istimewa Lintas Pemegang Saham (Pasal 18 ayat (4) UU PPh)
              </h3>
              <p className="text-xs text-slate-500">
                Opsional: pilih dasar hubungan istimewa pada transaksi AHU untuk narasi LPn Bagian
                II.A dan III.D.
              </p>
            </div>
          </div>
          {selectedPairSpecialAnalysis && selectedPairSpecialAnalysis.suggestedBases.length > 0 && (
            <button
              type="button"
              onClick={handleApplyDetectedSpecialRelationship}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Isi Otomatis dari Deteksi AHU
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {RELATED_PARTY_OPTIONS.map((opt) => {
            const checked = (data.relatedPartyBases ?? []).includes(opt.value);
            return (
              <label
                key={opt.value}
                className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
                  checked
                    ? 'bg-blue-50/70 border-blue-500 text-slate-900'
                    : 'bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleRelatedPartyBasis(opt.value)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900">{opt.label}</div>
                  <div className="text-xs text-slate-500 leading-snug">{opt.hint}</div>
                </div>
              </label>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Catatan Keterkaitan / Pola Hubungan Istimewa (Opsional)
          </label>
          <input
            type="text"
            value={data.relatedPartyNotes ?? ''}
            onChange={(e) =>
              commitChange({
                ...data,
                relatedPartyNotes: e.target.value,
              })
            }
            placeholder="Contoh: Pengalihan saham dilakukan antar anggota keluarga inti / antar entitas dalam satu grup usaha"
            className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </section>

      {/* Bagian 1: Formulir Daftar Pemegang Saham (12 kolom + Aksi, dengan Jabatan per Akta) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              1. Formulir Daftar Pemegang Saham ({data.shareholders.length} Baris)
            </h3>
            <p className="text-xs text-slate-500">
              Urutan kolom tiap akta: <strong>Jabatan</strong> | <strong>Jml Saham (Lembar)</strong>{' '}
              | <strong>Modal Disetor (Rp)</strong> | <strong>%</strong>. Klik{' '}
              <strong>Hitung % Otomatis</strong> untuk pembulatan ke atas (Ceiling 2 desimal) dari
              total lembar saham per akta.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoCalculatePercentages}
              disabled={data.shareholders.length === 0}
              className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              Hitung % Otomatis
            </button>
            <button
              type="button"
              onClick={handleAddRow}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Baris
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs border-collapse min-w-[1320px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <th rowSpan={3} className="p-2 border-r border-slate-200 text-center w-10">
                  No
                </th>
                <th rowSpan={3} className="p-2 border-r border-slate-200 text-left min-w-[160px]">
                  Nama Pemegang Saham
                </th>
                <th rowSpan={3} className="p-2 border-r border-slate-200 text-left min-w-[170px]">
                  Alamat
                </th>
                <th rowSpan={3} className="p-2 border-r border-slate-200 text-left min-w-[140px]">
                  NPWP
                </th>
                <th
                  colSpan={4}
                  className="p-1.5 border-r border-b border-slate-200 text-center bg-blue-50/70 text-blue-900 font-semibold"
                >
                  {akta1GroupTitle}
                </th>
                <th
                  colSpan={4}
                  className="p-1.5 border-r border-b border-slate-200 text-center bg-emerald-50/70 text-emerald-900 font-semibold"
                >
                  {akta2GroupTitle}
                </th>
                <th rowSpan={3} className="p-2 text-center w-11">
                  Aksi
                </th>
              </tr>
              <tr className="bg-slate-50/90 text-[11px] border-b border-slate-200">
                <th
                  colSpan={4}
                  className="py-1 px-2 border-r border-slate-200 text-center bg-blue-50/40 text-blue-800 font-medium"
                >
                  {akta1DateFormatted || '(tanggal akta format 01 Januari 2026)'}
                </th>
                <th
                  colSpan={4}
                  className="py-1 px-2 border-r border-slate-200 text-center bg-emerald-50/40 text-emerald-800 font-medium"
                >
                  {akta2DateFormatted || '(tanggal akta format 01 Januari 2026)'}
                </th>
              </tr>
              <tr className="bg-slate-50 text-[11px] text-slate-600 border-b border-slate-200">
                <th className="p-2 border-r border-slate-200 text-left min-w-[125px]">Jabatan</th>
                <th className="p-2 border-r border-slate-200 text-right w-28">
                  Jml Saham (Lembar)
                </th>
                <th className="p-2 border-r border-slate-200 text-right w-36">
                  Modal Disetor (Rp)
                </th>
                <th className="p-2 border-r border-slate-200 text-right w-20">%</th>
                <th className="p-2 border-r border-slate-200 text-left min-w-[125px]">Jabatan</th>
                <th className="p-2 border-r border-slate-200 text-right w-28">
                  Jml Saham (Lembar)
                </th>
                <th className="p-2 border-r border-slate-200 text-right w-36">
                  Modal Disetor (Rp)
                </th>
                <th className="p-2 border-r border-slate-200 text-right w-20">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {data.shareholders.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="p-1.5 text-center font-mono text-slate-500 border-r border-slate-200">
                    {idx + 1}
                  </td>
                  <td className="p-1.5 border-r border-slate-200">
                    <input
                      ref={(el) => {
                        rowNameInputRefs.current[row.id] = el;
                      }}
                      type="text"
                      value={row.nama_pemegang_saham}
                      onChange={(e) =>
                        handleRowChange(row.id, 'nama_pemegang_saham', e.target.value)
                      }
                      placeholder="Nama Pemegang Saham"
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200">
                    <input
                      type="text"
                      value={row.alamat}
                      onChange={(e) => handleRowChange(row.id, 'alamat', e.target.value)}
                      placeholder="Alamat Lengkap"
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200">
                    <input
                      type="text"
                      value={row.npwp}
                      onChange={(e) => handleRowChange(row.id, 'npwp', e.target.value)}
                      placeholder="00.000.000.0-000.000"
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  {/* Akta 1: Jabatan | Jml Saham | Modal Disetor | % */}
                  <td className="p-1.5 border-r border-slate-200 bg-blue-50/20">
                    <input
                      type="text"
                      value={row.jabatan_1 ?? ''}
                      onChange={(e) => handleRowChange(row.id, 'jabatan_1', e.target.value)}
                      placeholder="Direktur / Komisaris / -"
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-blue-50/20">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatAhuInt(row.jumlah_saham_1)}
                      onChange={(e) => handleRowChange(row.id, 'jumlah_saham_1', e.target.value)}
                      placeholder="-"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-blue-50/20">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatAhuInt(row.nilai_modal_1)}
                      onChange={(e) => handleRowChange(row.id, 'nilai_modal_1', e.target.value)}
                      placeholder="-"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-blue-50/20">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={
                        typeof row.persentase_1 === 'number'
                          ? Number.isInteger(row.persentase_1)
                            ? String(row.persentase_1)
                            : row.persentase_1.toFixed(2).replace('.', ',')
                          : row.persentase_1
                      }
                      onChange={(e) => handleRowChange(row.id, 'persentase_1', e.target.value)}
                      placeholder="%"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </td>
                  {/* Akta 2: Jabatan | Jml Saham | Modal Disetor | % */}
                  <td className="p-1.5 border-r border-slate-200 bg-emerald-50/20">
                    <input
                      type="text"
                      value={row.jabatan_2 ?? ''}
                      onChange={(e) => handleRowChange(row.id, 'jabatan_2', e.target.value)}
                      placeholder="Direktur / Komisaris / -"
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-emerald-50/20">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatAhuInt(row.jumlah_saham_2)}
                      onChange={(e) => handleRowChange(row.id, 'jumlah_saham_2', e.target.value)}
                      placeholder="-"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-emerald-50/20">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatAhuInt(row.nilai_modal_2)}
                      onChange={(e) => handleRowChange(row.id, 'nilai_modal_2', e.target.value)}
                      placeholder="-"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="p-1.5 border-r border-slate-200 bg-emerald-50/20">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={
                        typeof row.persentase_2 === 'number'
                          ? Number.isInteger(row.persentase_2)
                            ? String(row.persentase_2)
                            : row.persentase_2.toFixed(2).replace('.', ',')
                          : row.persentase_2
                      }
                      onChange={(e) => handleRowChange(row.id, 'persentase_2', e.target.value)}
                      placeholder="%"
                      className="w-full px-2 py-1 text-right font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="p-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      className="p-1 rounded text-red-600 hover:bg-red-50 transition-colors"
                      title="Hapus Baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {data.shareholders.length === 0 && (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-slate-500">
                    Belum ada data pemegang saham AHU. Klik tombol{' '}
                    <strong className="text-slate-700">Tambah Baris</strong> untuk mencatat komposisi
                    pemegang saham dan jabatan lintas akta.
                  </td>
                </tr>
              )}
            </tbody>
            {data.shareholders.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-semibold border-t-2 border-slate-300">
                  <td colSpan={4} className="p-2 text-center border-r border-slate-200 text-slate-800">
                    Total Riil (Pembagi Persentase)
                  </td>
                  {/* Kolom Jabatan Akta 1 dikosongkan */}
                  <td className="p-2 border-r border-slate-200 bg-slate-100/70" />
                  <td className="p-2 text-right font-mono tabular-nums border-r border-slate-200 text-blue-900">
                    {formatAhuInt(totals.totalSaham1) || '0'}
                  </td>
                  <td className="p-2 text-right font-mono tabular-nums border-r border-slate-200 text-blue-900">
                    {formatAhuInt(totals.totalModal1) || '0'}
                  </td>
                  <td
                    className={`p-2 text-right font-mono tabular-nums border-r border-slate-200 ${
                      !totals.isIntegrityValidAkta1 ? 'text-red-700 bg-red-100/80' : 'text-blue-900'
                    }`}
                  >
                    {formatAhuPctDisplay(totals.totalPersen1) || '0%'}
                  </td>
                  {/* Kolom Jabatan Akta 2 dikosongkan */}
                  <td className="p-2 border-r border-slate-200 bg-slate-100/70" />
                  <td className="p-2 text-right font-mono tabular-nums border-r border-slate-200 text-emerald-900">
                    {formatAhuInt(totals.totalSaham2) || '0'}
                  </td>
                  <td className="p-2 text-right font-mono tabular-nums border-r border-slate-200 text-emerald-900">
                    {formatAhuInt(totals.totalModal2) || '0'}
                  </td>
                  <td
                    className={`p-2 text-right font-mono tabular-nums border-r border-slate-200 ${
                      !totals.isIntegrityValidAkta2
                        ? 'text-red-700 bg-red-100/80'
                        : 'text-emerald-900'
                    }`}
                  >
                    {formatAhuPctDisplay(totals.totalPersen2) || '0%'}
                  </td>
                  <td className="p-2" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Bagian 2: Pratinjau Tabel Data AHU (Format Standar Cetak / PDF / XLSX sesuai gambar referensi) */}
      {data.shareholders.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                2. Pratinjau Tabel Data AHU (Format Standar Cetak / PDF / XLSX)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak / PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadXlsx}
                disabled={isExporting || !totals.isOverallIntegrityValid}
                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh .xlsx
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-slate-600">
                Pilih <strong className="text-slate-800">&minus;</strong> (Menyerahkan) atau{' '}
                <strong className="text-slate-800">+</strong> (Menerima) di kiri baris untuk warna
                sorotan cetak/PDF/LPn/<strong>.xlsx</strong>.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleAutoHighlightFromDelta}
                className="px-2.5 py-1 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap cursor-pointer"
              >
                Tandai Otomatis dari Selisih Saham
              </button>
              <button
                type="button"
                onClick={handleResetHighlights}
                disabled={highlightSummary.total === 0}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed rounded-md inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset Sorotan
              </button>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 text-xs"
            role="status"
            aria-live="polite"
          >
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300 font-medium num">
              {highlightSummary.total} baris disorot
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-red-50 text-red-900 border border-red-200 font-medium num">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-xs bg-red-500 border border-red-600 inline-block shrink-0"
              />
              Menyerahkan: {highlightSummary.menyerahkan}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 font-medium num">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-xs bg-emerald-600 border border-emerald-700 inline-block shrink-0"
              />
              Menerima: {highlightSummary.menerima}
            </span>
            {highlightSummary.legacy > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-medium num">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-xs bg-amber-500 border border-amber-600 inline-block shrink-0"
                />
                Lainnya: {highlightSummary.legacy}
              </span>
            )}
          </div>

          <div className="official-paper-preview overflow-x-auto bg-white p-5 rounded-md border border-slate-300">
            <div className="pl-14 print:pl-0 text-center text-sm font-bold text-black mb-4">
              {tableTitle}
            </div>
            <table className="w-full border-collapse text-xs text-black font-sans min-w-[1176px]">
              <thead>
                <tr>
                  <th
                    rowSpan={3}
                    title="− Menyerahkan (Melepas) · + Menerima"
                    className="border-0 bg-transparent w-14 pr-2 py-1 text-center align-bottom text-[10px] font-medium text-slate-600 print:hidden"
                  >
                    &minus; / +
                  </th>
                  <th
                    rowSpan={3}
                    className="border border-black px-2 py-2 text-center font-normal align-middle w-10"
                  >
                    No
                  </th>
                  <th
                    rowSpan={3}
                    className="border border-black px-3 py-2 text-center font-normal align-middle w-40"
                  >
                    Nama
                    <br />
                    Pemegang
                    <br />
                    Saham
                  </th>
                  <th
                    rowSpan={3}
                    className="border border-black px-3 py-2 text-center font-normal align-middle w-44"
                  >
                    Alamat
                  </th>
                  <th
                    rowSpan={3}
                    className="border border-black px-3 py-2 text-center font-normal align-middle w-36"
                  >
                    NPWP
                  </th>
                  <th
                    colSpan={4}
                    className="border border-black px-3 py-1.5 text-center font-normal align-middle"
                  >
                    {akta1GroupTitle}
                  </th>
                  <th
                    colSpan={4}
                    className="border border-black px-3 py-1.5 text-center font-normal align-middle"
                  >
                    {akta2GroupTitle}
                  </th>
                </tr>
                <tr>
                  <th
                    colSpan={4}
                    className="border border-black px-3 py-1 text-center font-normal align-middle"
                  >
                    {akta1DateFormatted || '-'}
                  </th>
                  <th
                    colSpan={4}
                    className="border border-black px-3 py-1 text-center font-normal align-middle"
                  >
                    {akta2DateFormatted || '-'}
                  </th>
                </tr>
                <tr>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-28">
                    Jabatan
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-24">
                    Jml
                    <br />
                    Saham
                    <br />
                    (Lembar)
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-32">
                    Modal
                    <br />
                    Disetor
                    <br />
                    (Rp)
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-16">
                    %
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-28">
                    Jabatan
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-24">
                    Jml
                    <br />
                    Saham
                    <br />
                    (Lembar)
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-32">
                    Modal
                    <br />
                    Disetor
                    <br />
                    (Rp)
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-normal align-middle w-16">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.shareholders.map((item, idx) => {
                  const highlightKind = resolveAhuRowHighlightKind(item);
                  const rowBgClass =
                    highlightKind === 'menyerahkan'
                      ? 'bg-[#fee2e2] text-black'
                      : highlightKind === 'menerima'
                        ? 'bg-[#dcfce7] text-black'
                        : highlightKind === 'legacy'
                          ? 'bg-[#fef3c7] text-black'
                          : '';
                  const rowLabel = item.nama_pemegang_saham || `baris ke-${idx + 1}`;
                  const isMenyerahkan = highlightKind === 'menyerahkan';
                  const isMenerima = highlightKind === 'menerima';
                  return (
                    <tr key={`ahu-preview-${item.id}`}>
                      <td className="border-0 bg-transparent pr-2 py-1.5 text-center align-middle w-14 print:hidden">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetRowHighlightRole(item.id, 'menyerahkan')}
                            aria-pressed={isMenyerahkan}
                            aria-label={`Tandai ${rowLabel} sebagai Menyerahkan (Melepas) saham`}
                            title="Menyerahkan / Melepas saham"
                            className={`w-5 h-5 rounded border text-[11px] leading-none inline-flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-600 ${
                              isMenyerahkan
                                ? 'bg-[#dc2626] text-white border-[#b91c1c] font-bold'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-[#fee2e2] hover:text-[#991b1b] hover:border-[#fca5a5]'
                            }`}
                          >
                            &minus;
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetRowHighlightRole(item.id, 'menerima')}
                            aria-pressed={isMenerima}
                            aria-label={`Tandai ${rowLabel} sebagai Menerima saham`}
                            title="Menerima saham"
                            className={`w-5 h-5 rounded border text-[11px] leading-none inline-flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                              isMenerima
                                ? 'bg-[#15803d] text-white border-[#166534] font-bold'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-[#dcfce7] hover:text-[#166534] hover:border-[#86efac]'
                            }`}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-center align-middle tabular-nums ${rowBgClass}`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-left align-middle ${rowBgClass}`}
                      >
                        {item.nama_pemegang_saham}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-left align-middle ${rowBgClass}`}
                      >
                        {item.alamat}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-center align-middle font-mono ${rowBgClass}`}
                      >
                        {item.npwp}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-left align-middle ${rowBgClass}`}
                      >
                        {(item.jabatan_1 || '').trim()}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuInt(item.jumlah_saham_1)}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuInt(item.nilai_modal_1)}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuPctDisplay(item.persentase_1)}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-left align-middle ${rowBgClass}`}
                      >
                        {(item.jabatan_2 || '').trim()}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuInt(item.jumlah_saham_2)}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuInt(item.nilai_modal_2)}
                      </td>
                      <td
                        className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${rowBgClass}`}
                      >
                        {formatAhuPctDisplay(item.persentase_2)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="font-bold">
                  <td
                    aria-hidden="true"
                    className="border-0 bg-transparent w-14 p-0 print:hidden"
                  />
                  <td colSpan={4} className="border border-black px-3 py-1.5 text-center align-middle">
                    Total
                  </td>
                  {/* Kolom Jabatan Akta 1 dikosongkan */}
                  <td className="border border-black px-2 py-1.5" />
                  <td className="border border-black px-2 py-1.5 text-right align-middle tabular-nums">
                    {formatAhuInt(totals.totalSaham1)}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-right align-middle tabular-nums">
                    {formatAhuInt(totals.totalModal1)}
                  </td>
                  <td
                    className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${
                      !totals.isIntegrityValidAkta1 ? 'text-red-700 bg-red-50' : ''
                    }`}
                  >
                    {formatAhuPctDisplay(totals.totalPersen1)}
                  </td>
                  {/* Kolom Jabatan Akta 2 dikosongkan */}
                  <td className="border border-black px-2 py-1.5" />
                  <td className="border border-black px-2 py-1.5 text-right align-middle tabular-nums">
                    {formatAhuInt(totals.totalSaham2)}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-right align-middle tabular-nums">
                    {formatAhuInt(totals.totalModal2)}
                  </td>
                  <td
                    className={`border border-black px-2 py-1.5 text-right align-middle tabular-nums ${
                      !totals.isIntegrityValidAkta2 ? 'text-red-700 bg-red-50' : ''
                    }`}
                  >
                    {formatAhuPctDisplay(totals.totalPersen2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
