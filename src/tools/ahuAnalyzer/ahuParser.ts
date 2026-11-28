export interface AhuPersonRecord {
  id: string;
  canonicalKey: string;
  nama: string;
  jabatan: string;
  tempatLahir: string;
  tanggalLahir: string;
  nik: string;
  npwp: string;
  alamat: string;
  jumlahLembar: number;
  totalNilai: number;
  persentase: number;
}

export interface AhuBeneficialOwner {
  namaLengkap: string;
  hubunganBo: string;
  nomorIdentitas: string;
  npwp: string;
  alamat: string;
}

export interface AhuAktaInfo {
  nomorAkta: string;
  tanggalAkta: string;
  namaNotaris: string;
}

export interface AhuTransaction {
  txNumber: number; // #1 (oldest) to #N (newest)
  originalIndex: number;
  idTransaksi: string;
  nomorSk: string;
  tanggalSk: string;
  tanggalSkFormatted: string;
  tahunSk: string;
  timestamp: number;
  namaNotaris: string;
  tipePerubahan: string;
  aktaList: AhuAktaInfo[];
  modalDasarTotal: number;
  modalDasarLembar: number;
  hargaPerLembar: number;
  modalDitempatkanLembar: number;
  modalDisetorTotal: number;
  totalLembarSaham: number;
  totalNilaiSaham: number;
  records: AhuPersonRecord[]; // All officers & shareholders
  shareholdersOnly: AhuPersonRecord[]; // Records with jumlahLembar > 0
}

export type ShareChangeStatus =
  | 'PEMEGANG_SAHAM_BARU'
  | 'KELUAR_PELEPASAN_PENUH'
  | 'PENAMBAHAN_SAHAM'
  | 'PENGURANGAN_SAHAM'
  | 'SAHAM_TETAP'
  | 'PENGURUS_TANPA_SAHAM';

export interface ShareholderDiffItem {
  canonicalKey: string;
  nama: string;
  nik: string;
  npwp: string;
  jabatanPrev: string;
  jabatanCurr: string;
  jabatanChanged: boolean;
  lembarPrev: number;
  lembarCurr: number;
  deltaLembar: number;
  nilaiPrev: number;
  nilaiCurr: number;
  deltaNilai: number;
  persenPrev: number;
  persenCurr: number;
  deltaPersen: number;
  status: ShareChangeStatus;
}

export type TransferEventType =
  | 'PERALIHAN_SAHAM_MURNI'
  | 'PERALIHAN_DAN_PERUBAHAN_MODAL'
  | 'PENINGKATAN_MODAL_SAHAM_BARU'
  | 'PENGURANGAN_MODAL_SAHAM'
  | 'PERUBAHAN_PENGURUS_TANPA_PERALIHAN_SAHAM';

export interface TransferFlowLink {
  fromName: string;
  toName: string;
  lembar: number;
  nilaiEstimasi: number;
  kind: 'TRANSFER_ANTAR_PEMEGANG_SAHAM' | 'SETORAN_MODAL_BARU' | 'PENARIKAN_MODAL';
}

export interface TransactionComparison {
  pairId: string;
  fromTx: AhuTransaction;
  toTx: AhuTransaction;
  label: string; // e.g. "Transaksi #1 -> #2"
  tanggalPeristiwa: string;
  tahunPeristiwa: string;
  nomorSkPeristiwa: string;
  notarisPeristiwa: string;
  aktaSummary: string;
  hasShareChange: boolean;
  hasDirectShareTransfer: boolean; // Someone decreased/exited shares
  hasCapitalChange: boolean; // Total company shares changed
  hasOfficerChange: boolean;
  eventType: TransferEventType;
  eventTitle: string;
  eventSummary: string;
  totalLembarPrev: number;
  totalLembarCurr: number;
  deltaTotalLembar: number;
  totalNilaiPrev: number;
  totalNilaiCurr: number;
  deltaTotalNilai: number;
  totalLembarDialihkan: number; // Sum of decreases
  totalLembarDiterima: number; // Sum of increases
  diffs: ShareholderDiffItem[];
  shareholderDiffsOnly: ShareholderDiffItem[]; // Exclude pure 0 -> 0 officers
  transferFlows: TransferFlowLink[];
}

export interface AhuCompanyProfile {
  idPerseroan: string;
  nama: string;
  bentukBadan: string;
  npwpBadan: string;
  jenisModal: string;
  nomorSkTerakhir: string;
  tanggalSkTerakhir: string;
  namaNotarisTerakhir: string;
  tempatPendirian: string;
  jalan: string;
  kelurahan: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  modalDasarTotal: number;
  modalDasarLembar: number;
  hargaPerLembar: number;
  modalDitempatkanLembar: number;
  modalDisetorTotal: number;
  currentRecords: AhuPersonRecord[];
  beneficialOwners: AhuBeneficialOwner[];
  transactions: AhuTransaction[];
  sequentialComparisons: TransactionComparison[];
  allUniqueShareholders: {
    canonicalKey: string;
    nama: string;
    color: string;
  }[];
}

export interface DeedDateInfo {
  nomorAkta: string;
  tanggalAktaRaw: string;
  tanggalAktaFormatted: string;
  tahunAkta: string;
  timestampAkta: number;
  usedFallbackSk: boolean;
}

const SHAREHOLDER_PALETTE = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#7C3AED',
  '#E11D48',
  '#0284C7',
  '#16A34A',
  '#EA580C',
  '#4F46E5',
  '#9333EA',
  '#059669',
  '#DC2626',
];

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const TEXT_MONTH_ALIAS: Record<string, number> = {
  januari: 0,
  jan: 0,
  january: 0,
  februari: 1,
  feb: 1,
  february: 1,
  pebruari: 1,
  maret: 2,
  mar: 2,
  march: 2,
  april: 3,
  apr: 3,
  mei: 4,
  may: 4,
  juni: 5,
  jun: 5,
  june: 5,
  juli: 6,
  jul: 6,
  july: 6,
  agustus: 7,
  agu: 7,
  agt: 7,
  aug: 7,
  august: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  oct: 9,
  october: 9,
  november: 10,
  nov: 10,
  nopember: 10,
  nop: 10,
  desember: 11,
  des: 11,
  dec: 11,
  december: 11,
};

export function parseAhuNumeric(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  const trimmed = val.trim();
  if (!trimmed) return 0;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) || 0;
  }
  const digitsOnly = trimmed.replace(/[^\d-]/g, '');
  return Number(digitsOnly) || 0;
}

export function normalizeEntityKey(name: string, _nik?: string, _npwp?: string): string {
  if (!name) return 'ENTITAS_TANPA_NAMA';
  let cleaned = name
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

  const honorifics = [
    /^NYONYA\s+/i,
    /^NY\.\s*/i,
    /^NY\s+/i,
    /^TUAN\s+/i,
    /^TN\.\s*/i,
    /^TN\s+/i,
    /^NONA\s+/i,
    /^NN\.\s*/i,
    /^NN\s+/i,
    /^MR\.\s*/i,
    /^MRS\.\s*/i,
    /^MS\.\s*/i,
    /^H\.\s+/i,
    /^HJ\.\s+/i,
    /^IR\.\s+/i,
    /^DRS\.\s+/i,
    /^DRA\.\s+/i,
    /^DR\.\s+/i,
  ];
  for (const regex of honorifics) {
    cleaned = cleaned.replace(regex, '');
  }

  cleaned = cleaned
    .replace(/^PT\.\s*/i, 'PT ')
    .replace(/^CV\.\s*/i, 'CV ')
    .replace(/[.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || name.toUpperCase().trim();
}

export function parseAhuDate(dateStr: unknown): {
  timestamp: number;
  formatted: string;
  year: string;
  isoDate: string;
} {
  if (!dateStr || typeof dateStr !== 'string') {
    return { timestamp: 0, formatted: '-', year: '-', isoDate: '' };
  }
  const clean = dateStr.trim();
  if (!clean) {
    return { timestamp: 0, formatted: '-', year: '-', isoDate: '' };
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    const ts = Date.parse(`${year}-${month}-${day}T00:00:00Z`);
    const mIdx = Math.max(0, Math.min(11, Number(month) - 1));
    return {
      timestamp: Number.isNaN(ts) ? 0 : ts,
      formatted: `${day} ${SHORT_MONTHS_ID[mIdx]} ${year}`,
      year,
      isoDate: `${year}-${month}-${day}`,
    };
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    const ts = Date.parse(`${year}-${month}-${day}T00:00:00Z`);
    const mIdx = Math.max(0, Math.min(11, Number(month) - 1));
    return {
      timestamp: Number.isNaN(ts) ? 0 : ts,
      formatted: `${day} ${SHORT_MONTHS_ID[mIdx]} ${year}`,
      year,
      isoDate: `${year}-${month}-${day}`,
    };
  }

  // DD Month YYYY (Indonesian or English)
  const textMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (textMatch) {
    const day = textMatch[1].padStart(2, '0');
    const mIdx = TEXT_MONTH_ALIAS[textMatch[2].toLowerCase()];
    const year = textMatch[3];
    if (mIdx !== undefined) {
      const month = String(mIdx + 1).padStart(2, '0');
      const ts = Date.parse(`${year}-${month}-${day}T00:00:00Z`);
      return {
        timestamp: Number.isNaN(ts) ? 0 : ts,
        formatted: `${day} ${SHORT_MONTHS_ID[mIdx]} ${year}`,
        year,
        isoDate: `${year}-${month}-${day}`,
      };
    }
  }

  const yearFallback = clean.match(/\b(19\d{2}|20\d{2})\b/);
  const parsedTs = Date.parse(clean);
  return {
    timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
    formatted: clean,
    year: yearFallback ? yearFallback[1] : '-',
    isoDate: clean,
  };
}

function extractYearFromSkNumber(nomorSk: string): string {
  if (!nomorSk) return '-';
  const match = nomorSk.match(/Tahun\s*(\d{4})/i) || nomorSk.match(/\b(19\d{2}|20\d{2})\b/);
  return match ? match[1] : '-';
}

/**
 * Extracts the primary year and date from `tanggalAkta` in `tx.aktaList` first.
 * Falls back to `tx.tanggalSk` / `tx.tahunSk` only if `tanggalAkta` is unavailable.
 */
export function resolveTransactionDeedDate(tx: AhuTransaction): DeedDateInfo {
  if (Array.isArray(tx.aktaList) && tx.aktaList.length > 0) {
    for (const akta of tx.aktaList) {
      if (akta.tanggalAkta && akta.tanggalAkta !== '-') {
        const parsed = parseAhuDate(akta.tanggalAkta);
        if (parsed.year !== '-') {
          return {
            nomorAkta: akta.nomorAkta || '-',
            tanggalAktaRaw: akta.tanggalAkta,
            tanggalAktaFormatted: parsed.formatted,
            tahunAkta: parsed.year,
            timestampAkta: parsed.timestamp || tx.timestamp,
            usedFallbackSk: false,
          };
        }
      }
    }
  }

  return {
    nomorAkta:
      tx.aktaList.length > 0
        ? tx.aktaList.map((a) => a.nomorAkta).filter((n) => n && n !== '-').join(', ') || '-'
        : '-',
    tanggalAktaRaw: tx.tanggalSk,
    tanggalAktaFormatted: tx.tanggalSkFormatted,
    tahunAkta: tx.tahunSk,
    timestampAkta: tx.timestamp,
    usedFallbackSk: true,
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Detects whether a parsed JSON document follows the official Ditjen AHU structure
 * (e.g., `{ payload: { transaksi: [...], pengurusDanPemegangSaham: [...] } }` or `{ id, data: [...] }` items).
 */
export function isOfficialAhuJsonStructure(parsed: unknown): boolean {
  if (!isPlainRecord(parsed)) return false;
  const candidate = isPlainRecord(parsed.payload)
    ? parsed.payload
    : isPlainRecord(parsed.data)
      ? parsed.data
      : parsed;

  if (!isPlainRecord(candidate)) return false;

  const hasOfficialTopKey =
    Array.isArray(candidate.transaksi) ||
    Array.isArray(candidate.riwayatTransaksi) ||
    Array.isArray(candidate.pemegangSaham) ||
    Array.isArray(candidate.pengurusDanPemegangSaham) ||
    Array.isArray(candidate.pemilikManfaat) ||
    candidate.idPerseroan !== undefined ||
    candidate.npwpBadan !== undefined ||
    candidate.modalDasar !== undefined ||
    candidate.modalDitempatkan !== undefined;

  if (hasOfficialTopKey) return true;

  // Check if snake_case lists wrap records in Ditjen AHU `{ id, data: [...] }` format
  const rawList =
    candidate.pengurus_dan_pemegang_saham ?? candidate.pemegang_saham;
  if (Array.isArray(rawList) && rawList.length > 0) {
    const first = rawList[0];
    if (isPlainRecord(first) && Array.isArray(first.data)) {
      return true;
    }
    if (
      isPlainRecord(first) &&
      (first.nama_badan_hukum !== undefined ||
        first.jumlah_lembar_saham_modal_ditempatkan !== undefined ||
        first.total_harga_saham_yang_dipegang !== undefined ||
        first.alamat_lengkap_dewan !== undefined)
    ) {
      return true;
    }
  }

  return false;
}

function parsePersonList(rawList: unknown[]): AhuPersonRecord[] {
  if (!Array.isArray(rawList)) return [];

  const mapByCanonical = new Map<string, AhuPersonRecord>();

  rawList.forEach((item: any, idx: number) => {
    if (!item) return;
    const dataItems = Array.isArray(item.data)
      ? item.data
      : item.data && typeof item.data === 'object'
        ? [item.data]
        : [item];

    dataItems.forEach((d: any) => {
      if (!d || typeof d !== 'object') return;
      const nama = String(
        d.nama_badan_hukum ||
          d.nama_lengkap ||
          d.nama ||
          d.namaPemegangSaham ||
          d.nama_pemegang_saham ||
          ''
      ).trim();
      if (!nama) return;

      const jabatan = String(d.jabatan || d.posisi || d.jenis_jabatan || '-').trim();
      const tempatLahir = String(d.tempat_lahir || d.tempatLahir || '').trim();
      const tanggalLahir = String(d.tanggal_lahir || d.tanggalLahir || '').trim();
      const nik = String(d.nik || d.nomor_identitas || d.no_identitas || '').trim();
      const npwp = String(d.NPWP || d.npwp || '').trim();
      const alamat = String(
        d.alamat_lengkap_dewan || d.alamat_lengkap || d.alamat || ''
      ).trim();

      const jumlahLembar = parseAhuNumeric(
        d.jumlah_lembar_saham_modal_ditempatkan ??
          d.jumlah_lembar_saham ??
          d.jumlah_lembar ??
          d.jumlahSaham ??
          d.lembar_saham ??
          0
      );

      const totalNilai = parseAhuNumeric(
        d.total_harga_saham_yang_dipegang ??
          d.total_harga_saham ??
          d.nilai_saham ??
          d.totalNilai ??
          d.jumlah_modal ??
          0
      );

      const canonicalKey = normalizeEntityKey(nama, nik, npwp);

      const existing = mapByCanonical.get(canonicalKey);
      if (existing) {
        if (jabatan && jabatan !== '-' && !existing.jabatan.includes(jabatan)) {
          existing.jabatan =
            existing.jabatan === '-' ? jabatan : `${existing.jabatan}, ${jabatan}`;
        }
        existing.jumlahLembar += jumlahLembar;
        existing.totalNilai += totalNilai;
        if (!existing.nik && nik) existing.nik = nik;
        if (!existing.npwp && npwp) existing.npwp = npwp;
        if (!existing.alamat && alamat) existing.alamat = alamat;
        if (!existing.tempatLahir && tempatLahir) existing.tempatLahir = tempatLahir;
        if (!existing.tanggalLahir && tanggalLahir) existing.tanggalLahir = tanggalLahir;
      } else {
        mapByCanonical.set(canonicalKey, {
          id: String(item.id ?? idx + 1),
          canonicalKey,
          nama,
          jabatan: jabatan || '-',
          tempatLahir,
          tanggalLahir,
          nik,
          npwp,
          alamat,
          jumlahLembar,
          totalNilai,
          persentase: 0,
        });
      }
    });
  });

  const records = Array.from(mapByCanonical.values());
  const totalShares = records.reduce((acc, r) => acc + r.jumlahLembar, 0);

  records.forEach((r) => {
    r.persentase = totalShares > 0 ? (r.jumlahLembar / totalShares) * 100 : 0;
  });

  return records;
}

function parseCapitalInfo(source: any): {
  modalDasarTotal: number;
  modalDasarLembar: number;
  hargaPerLembar: number;
  modalDitempatkanLembar: number;
  modalDisetorTotal: number;
} {
  let modalDasarTotal = 0;
  let modalDasarLembar = 0;
  let hargaPerLembar = 0;
  let modalDitempatkanLembar = 0;
  let modalDisetorTotal = 0;

  if (!source || typeof source !== 'object') {
    return {
      modalDasarTotal,
      modalDasarLembar,
      hargaPerLembar,
      modalDitempatkanLembar,
      modalDisetorTotal,
    };
  }

  const md = source.modalDasar || source.modal_dasar;
  if (Array.isArray(md) && md.length > 0) {
    const mdData = Array.isArray(md[0]?.data) ? md[0].data[0] : md[0]?.data || md[0];
    if (mdData) {
      modalDasarTotal = parseAhuNumeric(mdData.modal_dasar_total ?? mdData.total);
      modalDasarLembar = parseAhuNumeric(mdData.modal_dasar_jumlah_saham ?? mdData.jumlah_saham);
      hargaPerLembar = parseAhuNumeric(
        mdData.modal_dasar_harga_per_lembar ?? mdData.harga_per_lembar
      );
    }
  } else if (typeof md === 'number' || typeof md === 'string') {
    modalDasarTotal = parseAhuNumeric(md);
  }

  const mdt = source.modalDitempatkan || source.modal_ditempatkan;
  if (Array.isArray(mdt) && mdt.length > 0) {
    const mdtData = Array.isArray(mdt[0]?.data) ? mdt[0].data[0] : mdt[0]?.data || mdt[0];
    if (mdtData) {
      modalDitempatkanLembar = parseAhuNumeric(
        mdtData.modal_ditempatkan_jumlah_saham ?? mdtData.jumlah_saham
      );
    }
  } else if (typeof mdt === 'number' || typeof mdt === 'string') {
    modalDitempatkanLembar = parseAhuNumeric(mdt);
  }

  modalDisetorTotal = parseAhuNumeric(source.modalDisetor ?? source.modal_disetor);

  return {
    modalDasarTotal,
    modalDasarLembar,
    hargaPerLembar,
    modalDitempatkanLembar,
    modalDisetorTotal,
  };
}

export function compareTwoTransactions(
  fromTx: AhuTransaction,
  toTx: AhuTransaction
): TransactionComparison {
  const prevMap = new Map<string, AhuPersonRecord>();
  fromTx.records.forEach((r) => prevMap.set(r.canonicalKey, r));

  const currMap = new Map<string, AhuPersonRecord>();
  toTx.records.forEach((r) => currMap.set(r.canonicalKey, r));

  const allKeys = new Set<string>([...prevMap.keys(), ...currMap.keys()]);

  const diffs: ShareholderDiffItem[] = [];

  allKeys.forEach((key) => {
    const prev = prevMap.get(key);
    const curr = currMap.get(key);

    const nama = curr?.nama || prev?.nama || key;
    const nik = curr?.nik || prev?.nik || '-';
    const npwp = curr?.npwp || prev?.npwp || '-';
    const jabatanPrev = prev?.jabatan || '-';
    const jabatanCurr = curr?.jabatan || '-';
    const jabatanChanged = jabatanPrev !== jabatanCurr;

    const lembarPrev = prev?.jumlahLembar || 0;
    const lembarCurr = curr?.jumlahLembar || 0;
    const deltaLembar = lembarCurr - lembarPrev;

    const nilaiPrev = prev?.totalNilai || 0;
    const nilaiCurr = curr?.totalNilai || 0;
    const deltaNilai = nilaiCurr - nilaiPrev;

    const persenPrev = prev?.persentase || 0;
    const persenCurr = curr?.persentase || 0;
    const deltaPersen = persenCurr - persenPrev;

    let status: ShareChangeStatus = 'PENGURUS_TANPA_SAHAM';
    if (lembarPrev === 0 && lembarCurr > 0) {
      status = 'PEMEGANG_SAHAM_BARU';
    } else if (lembarPrev > 0 && lembarCurr === 0) {
      status = 'KELUAR_PELEPASAN_PENUH';
    } else if (lembarPrev > 0 && lembarCurr > lembarPrev) {
      status = 'PENAMBAHAN_SAHAM';
    } else if (lembarPrev > 0 && lembarCurr > 0 && lembarCurr < lembarPrev) {
      status = 'PENGURANGAN_SAHAM';
    } else if (lembarPrev > 0 && lembarCurr === lembarPrev) {
      status = 'SAHAM_TETAP';
    }

    diffs.push({
      canonicalKey: key,
      nama,
      nik,
      npwp,
      jabatanPrev,
      jabatanCurr,
      jabatanChanged,
      lembarPrev,
      lembarCurr,
      deltaLembar,
      nilaiPrev,
      nilaiCurr,
      deltaNilai,
      persenPrev,
      persenCurr,
      deltaPersen,
      status,
    });
  });

  const statusPriority: Record<ShareChangeStatus, number> = {
    PEMEGANG_SAHAM_BARU: 1,
    KELUAR_PELEPASAN_PENUH: 2,
    PENAMBAHAN_SAHAM: 3,
    PENGURANGAN_SAHAM: 4,
    SAHAM_TETAP: 5,
    PENGURUS_TANPA_SAHAM: 6,
  };

  diffs.sort((a, b) => {
    const pDiff = statusPriority[a.status] - statusPriority[b.status];
    if (pDiff !== 0) return pDiff;
    return Math.abs(b.deltaLembar) - Math.abs(a.deltaLembar) || b.lembarCurr - a.lembarCurr;
  });

  const shareholderDiffsOnly = diffs.filter(
    (d) => d.status !== 'PENGURUS_TANPA_SAHAM'
  );

  const totalLembarPrev = fromTx.totalLembarSaham;
  const totalLembarCurr = toTx.totalLembarSaham;
  const deltaTotalLembar = totalLembarCurr - totalLembarPrev;

  const totalNilaiPrev = fromTx.totalNilaiSaham;
  const totalNilaiCurr = toTx.totalNilaiSaham;
  const deltaTotalNilai = totalNilaiCurr - totalNilaiPrev;

  const totalLembarDialihkan = shareholderDiffsOnly
    .filter((d) => d.deltaLembar < 0)
    .reduce((acc, d) => acc + Math.abs(d.deltaLembar), 0);

  const totalLembarDiterima = shareholderDiffsOnly
    .filter((d) => d.deltaLembar > 0)
    .reduce((acc, d) => acc + d.deltaLembar, 0);

  const hasShareChange = totalLembarDialihkan > 0 || totalLembarDiterima > 0;
  const hasDirectShareTransfer = totalLembarDialihkan > 0 && totalLembarDiterima > 0;
  const hasCapitalChange = deltaTotalLembar !== 0;
  const hasOfficerChange = diffs.some((d) => d.jabatanChanged);

  let eventType: TransferEventType = 'PERUBAHAN_PENGURUS_TANPA_PERALIHAN_SAHAM';
  let eventTitle = 'Tidak Ada Peralihan Saham (Perubahan Pengurus / AD)';
  let eventSummary =
    'Susunan pemegang saham dan jumlah lembar saham yang dimiliki tetap sama dengan transaksi sebelumnya.';

  if (totalLembarDialihkan > 0 && deltaTotalLembar === 0) {
    eventType = 'PERALIHAN_SAHAM_MURNI';
    eventTitle = 'Teridentifikasi Peralihan Saham Murni (Pengalihan Hak Atas Saham)';
    eventSummary = `Terjadi peralihan kepemilikan sebanyak ${totalLembarDialihkan.toLocaleString('id-ID')} lembar saham antar pemegang saham tanpa perubahan total modal ditempatkan perseroan.`;
  } else if (totalLembarDialihkan > 0 && deltaTotalLembar !== 0) {
    eventType = 'PERALIHAN_DAN_PERUBAHAN_MODAL';
    eventTitle = 'Teridentifikasi Peralihan Saham & Perubahan Modal Perseroan';
    eventSummary = `Terjadi pelepasan/pengalihan ${totalLembarDialihkan.toLocaleString('id-ID')} lembar saham sekaligus perubahan total saham ditempatkan sebesar ${deltaTotalLembar > 0 ? '+' : ''}${deltaTotalLembar.toLocaleString('id-ID')} lembar.`;
  } else if (totalLembarDialihkan === 0 && totalLembarDiterima > 0) {
    eventType = 'PENINGKATAN_MODAL_SAHAM_BARU';
    eventTitle = 'Penerbitan Saham Baru / Peningkatan Modal Ditempatkan';
    eventSummary = `Penambahan ${totalLembarDiterima.toLocaleString('id-ID')} lembar saham baru (peningkatan modal ditempatkan) yang mengubah persentase kepemilikan saham.`;
  } else if (totalLembarDialihkan > 0 && totalLembarDiterima === 0) {
    eventType = 'PENGURANGAN_MODAL_SAHAM';
    eventTitle = 'Pengurangan Modal Saham / Penarikan Saham';
    eventSummary = `Pengurangan ${totalLembarDialihkan.toLocaleString('id-ID')} lembar saham dari modal ditempatkan perseroan.`;
  }

  const transferFlows: TransferFlowLink[] = [];
  const sellers = shareholderDiffsOnly
    .filter((d) => d.deltaLembar < 0)
    .map((d) => ({
      nama: d.nama,
      remainingLembar: Math.abs(d.deltaLembar),
      hargaPerLembar:
        d.lembarPrev > 0 ? d.nilaiPrev / d.lembarPrev : toTx.hargaPerLembar || 0,
    }));

  const buyers = shareholderDiffsOnly
    .filter((d) => d.deltaLembar > 0)
    .map((d) => ({
      nama: d.nama,
      remainingLembar: d.deltaLembar,
      hargaPerLembar:
        d.lembarCurr > 0 ? d.nilaiCurr / d.lembarCurr : toTx.hargaPerLembar || 0,
    }));

  for (const seller of sellers) {
    for (const buyer of buyers) {
      if (seller.remainingLembar <= 0 || buyer.remainingLembar <= 0) continue;
      const matched = Math.min(seller.remainingLembar, buyer.remainingLembar);
      const unitVal = buyer.hargaPerLembar || seller.hargaPerLembar || 0;
      transferFlows.push({
        fromName: seller.nama,
        toName: buyer.nama,
        lembar: matched,
        nilaiEstimasi: matched * unitVal,
        kind: 'TRANSFER_ANTAR_PEMEGANG_SAHAM',
      });
      seller.remainingLembar -= matched;
      buyer.remainingLembar -= matched;
    }
  }

  for (const buyer of buyers) {
    if (buyer.remainingLembar > 0) {
      transferFlows.push({
        fromName: 'Penerbitan Saham Baru (Modal Perseroan)',
        toName: buyer.nama,
        lembar: buyer.remainingLembar,
        nilaiEstimasi: buyer.remainingLembar * buyer.hargaPerLembar,
        kind: 'SETORAN_MODAL_BARU',
      });
    }
  }

  for (const seller of sellers) {
    if (seller.remainingLembar > 0) {
      transferFlows.push({
        fromName: seller.nama,
        toName: 'Penarikan / Pengurangan Modal Perseroan',
        lembar: seller.remainingLembar,
        nilaiEstimasi: seller.remainingLembar * seller.hargaPerLembar,
        kind: 'PENARIKAN_MODAL',
      });
    }
  }

  const aktaSummary =
    toTx.aktaList.length > 0
      ? toTx.aktaList
          .map(
            (a) =>
              `No. ${a.nomorAkta}${a.tanggalAkta && a.tanggalAkta !== '-' ? ` (${a.tanggalAkta})` : ''}`
          )
          .join(', ')
      : '-';

  return {
    pairId: `${fromTx.txNumber}_to_${toTx.txNumber}`,
    fromTx,
    toTx,
    label: `Transaksi #${fromTx.txNumber} → #${toTx.txNumber}`,
    tanggalPeristiwa: toTx.tanggalSkFormatted,
    tahunPeristiwa: toTx.tahunSk,
    nomorSkPeristiwa: toTx.nomorSk,
    notarisPeristiwa: toTx.namaNotaris,
    aktaSummary,
    hasShareChange,
    hasDirectShareTransfer,
    hasCapitalChange,
    hasOfficerChange,
    eventType,
    eventTitle,
    eventSummary,
    totalLembarPrev,
    totalLembarCurr,
    deltaTotalLembar,
    totalNilaiPrev,
    totalNilaiCurr,
    deltaTotalNilai,
    totalLembarDialihkan,
    totalLembarDiterima,
    diffs,
    shareholderDiffsOnly,
    transferFlows,
  };
}

export function parseAhuJsonInput(rawJsonString: string): AhuCompanyProfile {
  const parsed = JSON.parse(rawJsonString);
  const payload = parsed?.payload || parsed?.data || parsed;

  if (!payload || typeof payload !== 'object') {
    throw new Error('Struktur objek JSON tidak ditemukan.');
  }

  const topCap = parseCapitalInfo(payload);

  const topRawPersons =
    payload.pemegangSaham ||
    payload.pengurusDanPemegangSaham ||
    payload.pemegang_saham ||
    payload.pengurus_dan_pemegang_saham ||
    [];
  const topRecords = parsePersonList(topRawPersons);

  const rawBo = payload.pemilikManfaat || payload.pemilik_manfaat || [];
  const beneficialOwners: AhuBeneficialOwner[] = Array.isArray(rawBo)
    ? rawBo.map((bo: any) => ({
        namaLengkap: String(bo.namaLengkap || bo.nama_lengkap || bo.nama || '-'),
        hubunganBo: String(bo.hubunganBo || bo.hubungan_bo || bo.hubungan || '-'),
        nomorIdentitas: String(bo.nomorIdentitas || bo.nomor_identitas || bo.nik || '-'),
        npwp: String(bo.npwp || bo.NPWP || '-'),
        alamat: String(bo.alamat || bo.alamat_lengkap || '-'),
      }))
    : [];

  const rawTxList: any[] = Array.isArray(payload.transaksi)
    ? payload.transaksi
    : Array.isArray(payload.riwayatTransaksi)
      ? payload.riwayatTransaksi
      : Array.isArray(payload)
        ? payload
        : [];

  const parsedTransactions: Omit<AhuTransaction, 'txNumber'>[] = [];

  rawTxList.forEach((tx: any, idx: number) => {
    if (!tx || typeof tx !== 'object') return;
    const rawPersons =
      tx.pengurusDanPemegangSaham ||
      tx.pemegangSaham ||
      tx.pengurus_dan_pemegang_saham ||
      tx.pemegang_saham ||
      [];
    const records = parsePersonList(rawPersons);
    const shareholdersOnly = records.filter((r) => r.jumlahLembar > 0);

    const totalLembarSaham = records.reduce((acc, r) => acc + r.jumlahLembar, 0);
    const totalNilaiSaham = records.reduce((acc, r) => acc + r.totalNilai, 0);

    const nomorSk = String(tx.nomorSk || tx.nomor_sk || tx.no_sk || '-').trim();
    const rawTanggalSk = String(
      tx.tanggalSk || tx.tanggal_sk || tx.tgl_sk || tx.tanggal || ''
    ).trim();
    const dateInfo = parseAhuDate(rawTanggalSk);
    const tahunSk =
      dateInfo.year !== '-' ? dateInfo.year : extractYearFromSkNumber(nomorSk);

    const aktaList: AhuAktaInfo[] = [];
    if (Array.isArray(tx.aktaNotaris)) {
      tx.aktaNotaris.forEach((a: any) => {
        if (!a) return;
        aktaList.push({
          nomorAkta: String(a.nomor_akta || a.nomorAkta || '-'),
          tanggalAkta: String(a.tanggal_akta || a.tanggalAkta || '-'),
          namaNotaris: String(a.nama_notaris || a.namaNotaris || tx.namaNotaris || '-'),
        });
      });
    } else if (tx.nomorAkta || tx.nomor_akta) {
      aktaList.push({
        nomorAkta: String(tx.nomorAkta || tx.nomor_akta),
        tanggalAkta: String(tx.tanggalAkta || tx.tanggal_akta || '-'),
        namaNotaris: String(tx.namaNotaris || tx.nama_notaris || '-'),
      });
    }

    const txCap = parseCapitalInfo(tx);
    const derivedHargaPerLembar =
      txCap.hargaPerLembar ||
      (totalLembarSaham > 0 ? Math.round(totalNilaiSaham / totalLembarSaham) : 0) ||
      topCap.hargaPerLembar;

    parsedTransactions.push({
      originalIndex: idx,
      idTransaksi: String(tx.idTransaksi || tx.id_transaksi || tx.id || idx + 1),
      nomorSk,
      tanggalSk: rawTanggalSk || '-',
      tanggalSkFormatted: dateInfo.formatted,
      tahunSk,
      timestamp: dateInfo.timestamp,
      namaNotaris: String(
        tx.namaNotaris ||
          tx.nama_notaris ||
          aktaList[0]?.namaNotaris ||
          payload.namaNotaris ||
          '-'
      ).trim(),
      tipePerubahan: String(
        tx.tipePerubahan ||
          tx.tipe_perubahan ||
          tx.jenisPerubahan ||
          tx.jenis_perubahan ||
          'Perubahan Data Perseroan'
      ).trim(),
      aktaList,
      modalDasarTotal: txCap.modalDasarTotal || topCap.modalDasarTotal,
      modalDasarLembar: txCap.modalDasarLembar || topCap.modalDasarLembar,
      hargaPerLembar: derivedHargaPerLembar,
      modalDitempatkanLembar: txCap.modalDitempatkanLembar || totalLembarSaham,
      modalDisetorTotal: txCap.modalDisetorTotal || totalNilaiSaham,
      totalLembarSaham,
      totalNilaiSaham,
      records,
      shareholdersOnly,
    });
  });

  if (parsedTransactions.length === 0 && topRecords.length > 0) {
    const nomorSk = String(payload.nomorSk || payload.nomor_sk || '-').trim();
    const rawTanggalSk = String(payload.tanggalSk || payload.tanggal_sk || '').trim();
    const dateInfo = parseAhuDate(rawTanggalSk);
    const tahunSk =
      dateInfo.year !== '-' ? dateInfo.year : extractYearFromSkNumber(nomorSk);
    const totalLembarSaham = topRecords.reduce((acc, r) => acc + r.jumlahLembar, 0);
    const totalNilaiSaham = topRecords.reduce((acc, r) => acc + r.totalNilai, 0);

    parsedTransactions.push({
      originalIndex: 0,
      idTransaksi: String(payload.idPerseroan || '1'),
      nomorSk,
      tanggalSk: rawTanggalSk || '-',
      tanggalSkFormatted: dateInfo.formatted,
      tahunSk,
      timestamp: dateInfo.timestamp,
      namaNotaris: String(payload.namaNotaris || '-'),
      tipePerubahan: 'Data Profil Perseroan',
      aktaList: [],
      modalDasarTotal: topCap.modalDasarTotal,
      modalDasarLembar: topCap.modalDasarLembar,
      hargaPerLembar:
        topCap.hargaPerLembar ||
        (totalLembarSaham > 0 ? Math.round(totalNilaiSaham / totalLembarSaham) : 0),
      modalDitempatkanLembar: topCap.modalDitempatkanLembar || totalLembarSaham,
      modalDisetorTotal: topCap.modalDisetorTotal || totalNilaiSaham,
      totalLembarSaham,
      totalNilaiSaham,
      records: topRecords,
      shareholdersOnly: topRecords.filter((r) => r.jumlahLembar > 0),
    });
  }

  parsedTransactions.sort((a, b) => {
    if (a.timestamp > 0 && b.timestamp > 0 && a.timestamp !== b.timestamp) {
      return a.timestamp - b.timestamp;
    }
    const idA = parseAhuNumeric(a.idTransaksi);
    const idB = parseAhuNumeric(b.idTransaksi);
    if (idA !== idB && idA > 0 && idB > 0) {
      return idA - idB;
    }
    return b.originalIndex - a.originalIndex;
  });

  const transactions: AhuTransaction[] = parsedTransactions.map((t, i) => ({
    ...t,
    txNumber: i + 1,
  }));

  const sequentialComparisons: TransactionComparison[] = [];
  for (let i = 0; i < transactions.length - 1; i++) {
    sequentialComparisons.push(
      compareTwoTransactions(transactions[i], transactions[i + 1])
    );
  }

  const uniqueShareholderMap = new Map<string, string>();
  transactions.forEach((tx) => {
    tx.shareholdersOnly.forEach((s) => {
      if (!uniqueShareholderMap.has(s.canonicalKey)) {
        uniqueShareholderMap.set(s.canonicalKey, s.nama);
      }
    });
  });
  topRecords
    .filter((r) => r.jumlahLembar > 0)
    .forEach((s) => {
      if (!uniqueShareholderMap.has(s.canonicalKey)) {
        uniqueShareholderMap.set(s.canonicalKey, s.nama);
      }
    });

  const allUniqueShareholders = Array.from(uniqueShareholderMap.entries()).map(
    ([canonicalKey, nama], idx) => ({
      canonicalKey,
      nama,
      color: SHAREHOLDER_PALETTE[idx % SHAREHOLDER_PALETTE.length],
    })
  );

  const latestTx = transactions[transactions.length - 1];
  const currentRecords =
    topRecords.length > 0 ? topRecords : latestTx?.records || [];

  const finalModalDasarTotal =
    topCap.modalDasarTotal || latestTx?.modalDasarTotal || 0;
  const finalModalDasarLembar =
    topCap.modalDasarLembar || latestTx?.modalDasarLembar || 0;
  const finalHargaPerLembar =
    topCap.hargaPerLembar || latestTx?.hargaPerLembar || 0;
  const finalModalDitempatkanLembar =
    topCap.modalDitempatkanLembar || latestTx?.totalLembarSaham || 0;
  const finalModalDisetorTotal =
    topCap.modalDisetorTotal || latestTx?.totalNilaiSaham || 0;

  return {
    idPerseroan: String(payload.idPerseroan || payload.id_perseroan || '-'),
    nama: String(
      payload.nama || payload.namaPerseroan || payload.nama_perseroan || 'Perseroan Terbatas'
    ),
    bentukBadan: String(payload.bentukBadan || payload.bentuk_badan || 'PERSEROAN TERBATAS'),
    npwpBadan: String(payload.npwpBadan || payload.npwp_badan || payload.npwp || '-'),
    jenisModal: String(payload.jenisModal || payload.jenis_modal || 'PMDN'),
    nomorSkTerakhir: String(
      payload.nomorSk || payload.nomor_sk || latestTx?.nomorSk || '-'
    ),
    tanggalSkTerakhir: String(
      payload.tanggalSk || payload.tanggal_sk || latestTx?.tanggalSkFormatted || '-'
    ),
    namaNotarisTerakhir: String(
      payload.namaNotaris || payload.nama_notaris || latestTx?.namaNotaris || '-'
    ),
    tempatPendirian: String(
      payload.tempatPendirian ||
        payload.tempat_pendirian ||
        payload.kabupaten ||
        '-'
    ),
    jalan: String(payload.jalan || payload.alamat || '-'),
    kelurahan: String(payload.kelurahan || '-'),
    kecamatan: String(payload.kecamatan || '-'),
    kabupaten: String(payload.kabupaten || '-'),
    provinsi: String(payload.provinsi || '-'),
    modalDasarTotal: finalModalDasarTotal,
    modalDasarLembar: finalModalDasarLembar,
    hargaPerLembar: finalHargaPerLembar,
    modalDitempatkanLembar: finalModalDitempatkanLembar,
    modalDisetorTotal: finalModalDisetorTotal,
    currentRecords,
    beneficialOwners,
    transactions,
    sequentialComparisons,
    allUniqueShareholders,
  };
}

export function formatAhuIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export function formatAhuCount(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export function formatAhuPercent(val: number): string {
  return `${(val || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}
