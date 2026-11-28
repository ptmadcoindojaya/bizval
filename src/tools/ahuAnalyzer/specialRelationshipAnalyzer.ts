import { AhuRelatedPartyBasis } from '../../types/valuation';
import {
  AhuCompanyProfile,
  AhuPersonRecord,
  AhuTransaction,
  TransactionComparison,
  compareTwoTransactions,
  formatAhuCount,
  formatAhuPercent,
  normalizeEntityKey,
} from './ahuParser';

export type SpecialRelationBadgeType =
  | 'KEPEMILIKAN_25'
  | 'HUBUNGAN_KELUARGA'
  | 'KONTROL_MANAJEMEN'
  | 'AFILIASI_KORPORASI'
  | 'DOMISILI_SAMA';

export interface SpecialRelationBadge {
  type: SpecialRelationBadgeType;
  label: string;
  pasalRef: string;
}

export interface FamilyCluster {
  familyName: string;
  detectionBasis: 'KESAMAAN_MARGA_NAMA' | 'KESAMAAN_ALAMAT_DOMISILI';
  sharedAddress?: string;
  members: {
    canonicalKey: string;
    nama: string;
    jabatanTerakhir: string;
    tanggalLahir: string;
    tahunLahir: number | null;
    alamat: string;
    maxPersentaseSaham: number;
    currentLembar: number;
    isBeneficialOwner: boolean;
    txNumbersInvolved: number[];
  }[];
  kinshipAssessment: string;
  taxExemptionNote: string;
}

export interface EntityRelationshipFinding {
  canonicalKey: string;
  nama: string;
  isCorporate: boolean;
  jabatanHistory: string[];
  maxPersentase: number;
  latestPersentase: number;
  latestLembar: number;
  latestNilai: number;
  tanggalLahir: string;
  tahunLahir: number | null;
  alamat: string;
  nik: string;
  npwp: string;
  badges: SpecialRelationBadge[];
  relatedParties: {
    targetName: string;
    relationType: string;
    pasalRef: string;
    detail: string;
  }[];
  detectedInTransactions: {
    txNumber: number;
    nomorSk: string;
    tanggalSk: string;
    tahunSk: string;
  }[];
}

export interface TransferSpecialRelationAnalysis {
  comparison: TransactionComparison;
  isAffiliatedTransfer: boolean;
  badges: SpecialRelationBadge[];
  involvedRelationships: {
    fromParty: string;
    toParty: string;
    lembar: number;
    nilaiEstimasi: number;
    relationshipTypes: string[];
    pasal18Category: string[];
    kinshipDegreeAssessment:
      | 'GARIS_LURUS_SATU_DERAJAT'
      | 'GARIS_MENYAMPING_SAUDARA'
      | 'PASANGAN_ATAU_SEMENDA_DOMISILI'
      | 'AFILIASI_MANAJEMEN_ATAU_MODAL'
      | 'PIHAK_KETIGA_INDEPENDEN';
    hibahWarisAssessment: {
      status:
        | 'BERPOTENSI_DIKECUALIKAN_DENGAN_CATATAN'
        | 'TIDAK_MEMENUHI_SYARAT_HIBAH_PAJAK'
        | 'OBJEK_PAJAK_PENGALIHAN_SAHAM';
      title: string;
      explanation: string;
    };
    tpAssessment: string;
  }[];
  narrativePerEvent: string;
}

export interface SpecialRelationshipReport {
  hasSpecialRelationship: boolean;
  ownership25Findings: EntityRelationshipFinding[];
  managementControlFindings: EntityRelationshipFinding[];
  familyClusters: FamilyCluster[];
  corporateEntities: EntityRelationshipFinding[];
  entityFindings: EntityRelationshipFinding[];
  transferAnalyses: TransferSpecialRelationAnalysis[];
  executiveNarrativeSummary: string[];
}

export interface SelectedPairSpecialRelationSummary {
  comparison: TransactionComparison | null;
  transferAnalysis: TransferSpecialRelationAnalysis | null;
  isAffiliated: boolean;
  badges: SpecialRelationBadge[];
  suggestedBases: AhuRelatedPartyBasis[];
  suggestedNotes: string;
  familyClusters: FamilyCluster[];
  ownership25Names: string[];
  managementNames: string[];
}

const STOP_WORDS_NAME = new Set([
  'TUAN',
  'TN',
  'NYONYA',
  'NY',
  'NONA',
  'NN',
  'MR',
  'MRS',
  'MS',
  'H',
  'HJ',
  'IR',
  'DR',
  'DRS',
  'DRA',
  'PROF',
  'SH',
  'SE',
  'MM',
  'MBA',
  'MSC',
  'ST',
  'MT',
  'AK',
  'BKP',
  'PT',
  'CV',
  'UD',
  'YAYASAN',
  'KOPERASI',
  'PERSEROAN',
  'TERBATAS',
  'INDONESIA',
  'MUHAMMAD',
  'MOHAMMAD',
  'MOCHAMAD',
  'ACHMAD',
  'AHMAD',
  'ABDUL',
  'SITI',
  'SRI',
  'DEWI',
  'PUTRA',
  'PUTRI',
  'AGUS',
  'BUDI',
  'ANDI',
  'DWI',
  'TRI',
  'EKA',
]);

function isCorporateEntity(name: string): boolean {
  const upper = name.toUpperCase().trim();
  return (
    /^(PT|CV|UD|YAYASAN|KOPERASI|FIRMA|PERUM|PERSERO)\b/.test(upper) ||
    /\b(TBK|PTE LTD|LTD|INC|CORP|B\.V\.|GMBH|HOLDING|INVESTAMA|NIAGA|PERMATA|MAKMUR|SEJAHTERA|SENTOSA|ABADI|JAYA)\b/.test(
      upper
    )
  );
}

function extractBirthYear(tglLahir: string): number | null {
  if (!tglLahir || tglLahir === '-') return null;
  const match = tglLahir.match(/\b(19\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

function extractCandidateFamilyTokens(canonicalName: string): string[] {
  if (isCorporateEntity(canonicalName)) return [];
  const words = canonicalName
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOP_WORDS_NAME.has(w));

  if (words.length <= 1) return [];
  const lastToken = words[words.length - 1];
  const tokens = [lastToken];
  if (words.length >= 3) {
    const secondLast = words[words.length - 2];
    if (secondLast.length >= 5 && !STOP_WORDS_NAME.has(secondLast)) {
      tokens.push(secondLast);
    }
  }
  return Array.from(new Set(tokens));
}

function normalizeAddressForMatch(addr: string): string {
  if (!addr || addr === '-') return '';
  return addr
    .toUpperCase()
    .replace(/\bJALAN\b/g, 'JL')
    .replace(/\bJLN\b/g, 'JL')
    .replace(/\bNOMOR\b/g, 'NO')
    .replace(/[.,/\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface InternalPersonEntry {
  canonicalKey: string;
  nama: string;
  isCorporate: boolean;
  jabatanSet: Set<string>;
  maxPersentase: number;
  latestPersentase: number;
  latestLembar: number;
  latestNilai: number;
  tanggalLahir: string;
  tahunLahir: number | null;
  alamat: string;
  nik: string;
  npwp: string;
  isBeneficialOwner: boolean;
  txInvolved: Map<
    number,
    { txNumber: number; nomorSk: string; tanggalSk: string; tahunSk: string }
  >;
}

function buildTransferAnalysisForComparison(
  comp: TransactionComparison,
  profile: AhuCompanyProfile,
  allPersons: InternalPersonEntry[],
  familyClusters: FamilyCluster[]
): TransferSpecialRelationAnalysis {
  const eventBadgesMap = new Map<SpecialRelationBadgeType, SpecialRelationBadge>();
  const involvedRelationships: TransferSpecialRelationAnalysis['involvedRelationships'] = [];

  comp.transferFlows.forEach((flow) => {
    const fromKey = normalizeEntityKey(flow.fromName);
    const toKey = normalizeEntityKey(flow.toName);
    const fromPerson = allPersons.find(
      (p) => p.nama === flow.fromName || p.canonicalKey === fromKey
    );
    const toPerson = allPersons.find(
      (p) => p.nama === flow.toName || p.canonicalKey === toKey
    );

    const fromDiff = comp.diffs.find(
      (d) => d.nama === flow.fromName || d.canonicalKey === fromKey
    );
    const toDiff = comp.diffs.find(
      (d) => d.nama === flow.toName || d.canonicalKey === toKey
    );

    const relationshipTypes: string[] = [];
    const pasal18Category: string[] = [];
    let kinshipDegreeAssessment: TransferSpecialRelationAnalysis['involvedRelationships'][0]['kinshipDegreeAssessment'] =
      'PIHAK_KETIGA_INDEPENDEN';

    // 1. Check >= 25% Ownership before or after transfer
    const fromPctMax = Math.max(fromDiff?.persenPrev || 0, fromDiff?.persenCurr || 0);
    const toPctMax = Math.max(toDiff?.persenPrev || 0, toDiff?.persenCurr || 0);

    if (fromPctMax >= 25 || toPctMax >= 25) {
      relationshipTypes.push(
        `Penyertaan Modal >= 25% (${
          fromPctMax >= 25
            ? `${flow.fromName}: ${formatAhuPercent(fromPctMax)}`
            : `${flow.toName}: ${formatAhuPercent(toPctMax)}`
        })`
      );
      pasal18Category.push('Pasal 18 ayat (4) huruf a UU PPh (Penyertaan Modal >= 25%)');
      eventBadgesMap.set('KEPEMILIKAN_25', {
        type: 'KEPEMILIKAN_25',
        label: 'Terindikasi Hubungan Istimewa - Kepemilikan >=25%',
        pasalRef: 'Pasal 18 ayat (4) huruf a',
      });
      kinshipDegreeAssessment = 'AFILIASI_MANAJEMEN_ATAU_MODAL';
    }

    // 2. Check Management Control (Direktur / Komisaris)
    const fromHasMgmt =
      fromDiff &&
      (/DIREKTUR|KOMISARIS/i.test(fromDiff.jabatanPrev) ||
        /DIREKTUR|KOMISARIS/i.test(fromDiff.jabatanCurr));
    const toHasMgmt =
      toDiff &&
      (/DIREKTUR|KOMISARIS/i.test(toDiff.jabatanPrev) ||
        /DIREKTUR|KOMISARIS/i.test(toDiff.jabatanCurr));

    if (fromHasMgmt || toHasMgmt) {
      relationshipTypes.push(
        `Hubungan Penguasaan / Kontrol Manajemen (${
          fromHasMgmt
            ? `${flow.fromName} [${fromDiff?.jabatanCurr !== '-' ? fromDiff?.jabatanCurr : fromDiff?.jabatanPrev}]`
            : ''
        }${fromHasMgmt && toHasMgmt ? ' & ' : ''}${
          toHasMgmt
            ? `${flow.toName} [${toDiff?.jabatanCurr !== '-' ? toDiff?.jabatanCurr : toDiff?.jabatanPrev}]`
            : ''
        })`
      );
      pasal18Category.push('Pasal 18 ayat (4) huruf b UU PPh (Penguasaan Manajemen)');
      eventBadgesMap.set('KONTROL_MANAJEMEN', {
        type: 'KONTROL_MANAJEMEN',
        label: 'Hubungan Penguasaan / Kontrol Manajemen',
        pasalRef: 'Pasal 18 ayat (4) huruf b',
      });
      if (kinshipDegreeAssessment === 'PIHAK_KETIGA_INDEPENDEN') {
        kinshipDegreeAssessment = 'AFILIASI_MANAJEMEN_ATAU_MODAL';
      }
    }

    // 3. Check Family / Surname & Household Connection
    const fromTokens = fromPerson
      ? extractCandidateFamilyTokens(fromPerson.canonicalKey)
      : [];
    const toTokens = toPerson
      ? extractCandidateFamilyTokens(toPerson.canonicalKey)
      : [];
    const sharedSurnames = fromTokens.filter((t) => toTokens.includes(t));

    const sameAddress =
      fromPerson &&
      toPerson &&
      normalizeAddressForMatch(fromPerson.alamat) !== '' &&
      normalizeAddressForMatch(fromPerson.alamat) ===
        normalizeAddressForMatch(toPerson.alamat);

    const toBelongsToFamilyCluster = familyClusters.find(
      (fc) =>
        fc.detectionBasis === 'KESAMAAN_MARGA_NAMA' &&
        toPerson &&
        fc.members.some((m) => m.canonicalKey === toPerson.canonicalKey)
    );
    const fromBelongsToFamilyCluster = familyClusters.find(
      (fc) =>
        fc.detectionBasis === 'KESAMAAN_MARGA_NAMA' &&
        fromPerson &&
        fc.members.some((m) => m.canonicalKey === fromPerson.canonicalKey)
    );

    let indirectFamilyBridge: string | null = null;
    if (fromPerson && toPerson && sharedSurnames.length === 0) {
      const fromAddr = normalizeAddressForMatch(fromPerson.alamat);
      const toAddr = normalizeAddressForMatch(toPerson.alamat);

      if (fromAddr) {
        const bridgePerson = allPersons.find(
          (bp) =>
            bp.canonicalKey !== fromPerson.canonicalKey &&
            normalizeAddressForMatch(bp.alamat) === fromAddr &&
            extractCandidateFamilyTokens(bp.canonicalKey).some((tok) =>
              toTokens.includes(tok)
            )
        );
        if (bridgePerson) {
          indirectFamilyBridge = `${fromPerson.nama} berdomisili serumah dengan ${bridgePerson.nama} (${fromPerson.alamat}) yang bermarga sama dengan ${toPerson.nama}`;
        }
      }
      if (!indirectFamilyBridge && toAddr) {
        const bridgePerson = allPersons.find(
          (bp) =>
            bp.canonicalKey !== toPerson.canonicalKey &&
            normalizeAddressForMatch(bp.alamat) === toAddr &&
            extractCandidateFamilyTokens(bp.canonicalKey).some((tok) =>
              fromTokens.includes(tok)
            )
        );
        if (bridgePerson) {
          indirectFamilyBridge = `${toPerson.nama} berdomisili serumah dengan ${bridgePerson.nama} (${toPerson.alamat}) yang bermarga sama dengan ${fromPerson.nama}`;
        }
      }
    }

    const hasFamilyLink =
      sharedSurnames.length > 0 ||
      sameAddress ||
      Boolean(indirectFamilyBridge) ||
      Boolean(toBelongsToFamilyCluster || fromBelongsToFamilyCluster);

    if (hasFamilyLink) {
      eventBadgesMap.set('HUBUNGAN_KELUARGA', {
        type: 'HUBUNGAN_KELUARGA',
        label: 'Hubungan Keluarga / Darah / Semenda',
        pasalRef: 'Pasal 18 ayat (4) huruf c',
      });
      pasal18Category.push(
        'Pasal 18 ayat (4) huruf c UU PPh (Hubungan Keluarga Sedarah / Semenda)'
      );

      if (sharedSurnames.length > 0) {
        relationshipTypes.push(
          `Kesamaan Nama Keluarga / Marga (${sharedSurnames.join(', ')})`
        );
      }
      if (sameAddress && fromPerson) {
        relationshipTypes.push(
          `Kesamaan Alamat Domisili Rumah Tangga (${fromPerson.alamat})`
        );
        eventBadgesMap.set('DOMISILI_SAMA', {
          type: 'DOMISILI_SAMA',
          label: 'Domisili Rumah Tangga Sama',
          pasalRef: 'Pasal 18 ayat (4) huruf c',
        });
      }
      if (indirectFamilyBridge) {
        relationshipTypes.push(
          `Keterkaitan Keluarga Inti & Domisili (${indirectFamilyBridge})`
        );
      } else if (
        !sharedSurnames.length &&
        (toBelongsToFamilyCluster || fromBelongsToFamilyCluster)
      ) {
        const fcName =
          toBelongsToFamilyCluster?.familyName ||
          fromBelongsToFamilyCluster?.familyName;
        relationshipTypes.push(
          `Bagian dari Kelompok Pemegang Saham Keluarga (${fcName})`
        );
      }

      if (fromPerson?.tahunLahir && toPerson?.tahunLahir) {
        const ageDiff = Math.abs(fromPerson.tahunLahir - toPerson.tahunLahir);
        if (ageDiff >= 18) {
          kinshipDegreeAssessment = 'GARIS_LURUS_SATU_DERAJAT';
        } else {
          kinshipDegreeAssessment = 'GARIS_MENYAMPING_SAUDARA';
        }
      } else if (sameAddress || indirectFamilyBridge) {
        kinshipDegreeAssessment = 'PASANGAN_ATAU_SEMENDA_DOMISILI';
      } else {
        kinshipDegreeAssessment = 'GARIS_LURUS_SATU_DERAJAT';
      }
    }

    // Evaluate Hibah / Warisan Tax Exemption Eligibility
    let hibahWarisAssessment: TransferSpecialRelationAnalysis['involvedRelationships'][0]['hibahWarisAssessment'];

    if (flow.kind === 'SETORAN_MODAL_BARU') {
      hibahWarisAssessment = {
        status: 'OBJEK_PAJAK_PENGALIHAN_SAHAM',
        title: 'Setoran Modal Saham Baru (Pasal 4 ayat (3) huruf c UU PPh)',
        explanation:
          'Merupakan penyetoran modal saham baru ke dalam perseroan. Bagi perseroan penerima setoran modal bukan objek pajak (Pasal 4 ayat (3) huruf c UU PPh), namun perubahan persentase kepemilikan antar pihak berelasi wajib diuji kewajaran harga emisinya jika menimbulkan dilusi nilai ekonomis.',
      };
    } else if (kinshipDegreeAssessment === 'GARIS_LURUS_SATU_DERAJAT') {
      hibahWarisAssessment = {
        status: 'BERPOTENSI_DIKECUALIKAN_DENGAN_CATATAN',
        title:
          'Potensi Pengecualian Hibah/Waris Garis Keturunan Lurus Satu Derajat (Pasal 4 ayat (3) huruf a/b UU PPh)',
        explanation: `Tahun kelahiran pengalih (${fromPerson?.tahunLahir || '-'}) dan penerima (${toPerson?.tahunLahir || '-'}) mengindikasikan hubungan Orang Tua dan Anak Kandung (garis keturunan lurus satu derajat). Sesuai Pasal 4 ayat (3) huruf a UU PPh jo. PMK-90/PMK.03/2020, hibah saham dikecualikan dari objek PPh hanya jika tidak terdapat hubungan usaha, pekerjaan, kepemilikan, atau penguasaan di antara para pihak. Karena keduanya tercatat dalam struktur PT ${profile.nama}, pengecualian hibah berisiko dikoreksi kecuali peralihan terjadi karena warisan.`,
      };
    } else if (kinshipDegreeAssessment === 'GARIS_MENYAMPING_SAUDARA') {
      hibahWarisAssessment = {
        status: 'TIDAK_MEMENUHI_SYARAT_HIBAH_PAJAK',
        title:
          'Tidak Memenuhi Syarat Pengecualian Hibah (Hubungan Saudara Kandung / Garis Ke Samping)',
        explanation:
          'Pasal 4 ayat (3) huruf a UU PPh hanya mengecualikan hibah kepada keluarga sedarah dalam garis keturunan lurus satu derajat. Pengalihan atau hibah saham antar saudara kandung merupakan objek pajak PPh dan wajib diuji menggunakan nilai pasar wajar sesuai Pasal 18 ayat (3) dan Pasal 10 ayat (4) UU PPh.',
      };
    } else if (kinshipDegreeAssessment === 'PASANGAN_ATAU_SEMENDA_DOMISILI') {
      hibahWarisAssessment = {
        status: 'BERPOTENSI_DIKECUALIKAN_DENGAN_CATATAN',
        title:
          'Perlu Verifikasi Status Keluarga Inti / Warisan (Pasal 4 ayat (3) huruf a/b & Pasal 8 UU PPh)',
        explanation:
          'Terdapat keterkaitan domisili atau keluarga inti. Apabila peralihan terjadi karena warisan maka bukan objek pajak, sedangkan untuk hibah wajib memastikan derajat kekerabatan garis lurus satu derajat dan ketiadaan hubungan kepemilikan atau penguasaan.',
      };
    } else {
      hibahWarisAssessment = {
        status: 'OBJEK_PAJAK_PENGALIHAN_SAHAM',
        title: 'Objek Pajak Pengalihan Saham & Pengujian Kewajaran (Pasal 4 ayat (1) huruf d UU PPh)',
        explanation:
          'Keuntungan karena penjualan atau pengalihan saham merupakan objek Pajak Penghasilan dan wajib menggunakan harga pasar wajar sesuai prinsip kewajaran dan kelaziman usaha.',
      };
    }

    const tpAssessment =
      pasal18Category.length > 0
        ? `Transaksi tergolong transaksi yang dipengaruhi hubungan istimewa (${Array.from(new Set(pasal18Category)).join('; ')}). Sesuai Pasal 18 ayat (3) UU PPh dan PMK-172 Tahun 2023, penentuan harga pengalihan atas ${formatAhuCount(flow.lembar)} lembar saham wajib menerapkan Prinsip Kewajaran dan Kelaziman Usaha.`
        : 'Tidak terdeteksi indikator langsung Pasal 18 ayat (4) antara pengalih dan penerima pada alur ini, namun kewajaran harga transaksi tetap perlu diuji terhadap nilai pasar wajar.';

    involvedRelationships.push({
      fromParty: flow.fromName,
      toParty: flow.toName,
      lembar: flow.lembar,
      nilaiEstimasi: flow.nilaiEstimasi,
      relationshipTypes:
        relationshipTypes.length > 0
          ? relationshipTypes
          : ['Transaksi Perubahan Kepemilikan Saham'],
      pasal18Category: Array.from(new Set(pasal18Category)),
      kinshipDegreeAssessment,
      hibahWarisAssessment,
      tpAssessment,
    });
  });

  const badges = Array.from(eventBadgesMap.values());
  const isAffiliatedTransfer = badges.length > 0;

  const yearLabel =
    comp.tahunPeristiwa && comp.tahunPeristiwa !== '-'
      ? `Tahun ${comp.tahunPeristiwa}`
      : comp.tanggalPeristiwa;

  const narrativePerEvent = isAffiliatedTransfer
    ? `Pada ${yearLabel} (${comp.label}), terjadi ${comp.eventTitle.toLowerCase()} antara pihak berelasi (${involvedRelationships
        .map(
          (ir) =>
            `${ir.fromParty} kepada ${ir.toParty} sebanyak ${formatAhuCount(ir.lembar)} lembar`
        )
        .join('; ')}).`
    : `Pada ${yearLabel} (${comp.label}), terjadi perubahan kepemilikan sebesar ${formatAhuCount(comp.totalLembarDialihkan || comp.totalLembarDiterima)} lembar saham.`;

  return {
    comparison: comp,
    isAffiliatedTransfer,
    badges,
    involvedRelationships,
    narrativePerEvent,
  };
}

function collectPersonsAndClusters(profile: AhuCompanyProfile): {
  allPersons: InternalPersonEntry[];
  familyClusters: FamilyCluster[];
} {
  const personRegistry = new Map<string, InternalPersonEntry>();

  const registerRecord = (
    rec: AhuPersonRecord,
    txMeta?: { txNumber: number; nomorSk: string; tanggalSk: string; tahunSk: string },
    isLatest = false
  ) => {
    const existing = personRegistry.get(rec.canonicalKey);
    const birthYear = extractBirthYear(rec.tanggalLahir);
    if (existing) {
      if (rec.jabatan && rec.jabatan !== '-') {
        rec.jabatan
          .split(',')
          .map((j) => j.trim())
          .filter(Boolean)
          .forEach((j) => existing.jabatanSet.add(j));
      }
      if (rec.persentase > existing.maxPersentase) {
        existing.maxPersentase = rec.persentase;
      }
      if (isLatest) {
        existing.latestPersentase = rec.persentase;
        existing.latestLembar = rec.jumlahLembar;
        existing.latestNilai = rec.totalNilai;
      }
      if (!existing.tanggalLahir && rec.tanggalLahir) {
        existing.tanggalLahir = rec.tanggalLahir;
      }
      if (!existing.tahunLahir && birthYear) {
        existing.tahunLahir = birthYear;
      }
      if (!existing.alamat && rec.alamat) {
        existing.alamat = rec.alamat;
      }
      if (!existing.nik && rec.nik) {
        existing.nik = rec.nik;
      }
      if (!existing.npwp && rec.npwp) {
        existing.npwp = rec.npwp;
      }
      if (txMeta) {
        existing.txInvolved.set(txMeta.txNumber, txMeta);
      }
    } else {
      const jabatanSet = new Set<string>();
      if (rec.jabatan && rec.jabatan !== '-') {
        rec.jabatan
          .split(',')
          .map((j) => j.trim())
          .filter(Boolean)
          .forEach((j) => jabatanSet.add(j));
      }
      const txInvolved = new Map<
        number,
        { txNumber: number; nomorSk: string; tanggalSk: string; tahunSk: string }
      >();
      if (txMeta) {
        txInvolved.set(txMeta.txNumber, txMeta);
      }
      personRegistry.set(rec.canonicalKey, {
        canonicalKey: rec.canonicalKey,
        nama: rec.nama,
        isCorporate: isCorporateEntity(rec.nama),
        jabatanSet,
        maxPersentase: rec.persentase,
        latestPersentase: isLatest ? rec.persentase : 0,
        latestLembar: isLatest ? rec.jumlahLembar : 0,
        latestNilai: isLatest ? rec.totalNilai : 0,
        tanggalLahir: rec.tanggalLahir || '',
        tahunLahir: birthYear,
        alamat: rec.alamat || '',
        nik: rec.nik || '',
        npwp: rec.npwp || '',
        isBeneficialOwner: false,
        txInvolved,
      });
    }
  };

  profile.transactions.forEach((tx, idx) => {
    const isLatest = idx === profile.transactions.length - 1;
    tx.records.forEach((r) =>
      registerRecord(
        r,
        {
          txNumber: tx.txNumber,
          nomorSk: tx.nomorSk,
          tanggalSk: tx.tanggalSkFormatted,
          tahunSk: tx.tahunSk,
        },
        isLatest
      )
    );
  });

  profile.currentRecords.forEach((r) => {
    registerRecord(r, undefined, true);
  });

  profile.beneficialOwners.forEach((bo) => {
    const cleanKey = normalizeEntityKey(bo.namaLengkap);
    const existing = personRegistry.get(cleanKey);
    if (existing) {
      existing.isBeneficialOwner = true;
      existing.jabatanSet.add(`PEMILIK MANFAAT (${bo.hubunganBo})`);
      if (!existing.alamat && bo.alamat && bo.alamat !== '-') existing.alamat = bo.alamat;
    } else if (bo.namaLengkap && bo.namaLengkap !== '-') {
      personRegistry.set(cleanKey, {
        canonicalKey: cleanKey,
        nama: bo.namaLengkap,
        isCorporate: isCorporateEntity(bo.namaLengkap),
        jabatanSet: new Set([`PEMILIK MANFAAT (${bo.hubunganBo})`]),
        maxPersentase: 0,
        latestPersentase: 0,
        latestLembar: 0,
        latestNilai: 0,
        tanggalLahir: '',
        tahunLahir: null,
        alamat: bo.alamat && bo.alamat !== '-' ? bo.alamat : '',
        nik: bo.nomorIdentitas && bo.nomorIdentitas !== '-' ? bo.nomorIdentitas : '',
        npwp: bo.npwp && bo.npwp !== '-' ? bo.npwp : '',
        isBeneficialOwner: true,
        txInvolved: new Map(),
      });
    }
  });

  const allPersons = Array.from(personRegistry.values());

  // Family / Surname Clusters
  const tokenToPersons = new Map<string, InternalPersonEntry[]>();
  allPersons.forEach((p) => {
    const tokens = extractCandidateFamilyTokens(p.canonicalKey);
    tokens.forEach((tok) => {
      const list = tokenToPersons.get(tok) || [];
      list.push(p);
      tokenToPersons.set(tok, list);
    });
  });

  const familyClusters: FamilyCluster[] = [];
  const processedClusterKeys = new Set<string>();

  tokenToPersons.forEach((members, familyToken) => {
    if (members.length < 2) return;
    const memberKeySig = members
      .map((m) => m.canonicalKey)
      .sort()
      .join('|');
    if (processedClusterKeys.has(memberKeySig)) return;
    processedClusterKeys.add(memberKeySig);

    const years = members
      .map((m) => m.tahunLahir)
      .filter((y): y is number => y !== null)
      .sort((a, b) => a - b);

    let kinshipAssessment =
      'Terdeteksi kesamaan nama keluarga atau marga pada beberapa pemegang saham dan pengurus, yang mengindikasikan hubungan keluarga sedarah atau semenda.';
    let taxExemptionNote =
      'Perlu verifikasi Kartu Keluarga atau Akta Kelahiran: hibah saham hanya dikecualikan dari objek PPh (Pasal 4 ayat (3) huruf a UU PPh) jika dilakukan pada garis keturunan lurus satu derajat tanpa hubungan usaha, pekerjaan, kepemilikan, atau penguasaan.';

    if (years.length >= 2) {
      const minYear = years[0];
      const maxYear = years[years.length - 1];
      const maxSpread = maxYear - minYear;
      if (maxSpread >= 18) {
        kinshipAssessment = `Terdeteksi rentang tahun kelahiran lintas generasi (${minYear} s.d. ${maxYear}, selisih ${maxSpread} tahun) dalam keluarga/marga ${familyToken}, yang mengindikasikan hubungan keluarga sedarah garis keturunan lurus satu derajat (orang tua dan anak) serta saudara kandung pada generasi berikutnya.`;
      } else if (maxSpread <= 15) {
        kinshipAssessment = `Para anggota bermarga ${familyToken} memiliki tahun kelahiran dalam satu generasi yang berdekatan (${years.join(', ')}, rentang ${maxSpread} tahun), yang mengindikasikan hubungan keluarga sedarah garis menyamping satu derajat (saudara kandung).`;
        taxExemptionNote = `Karena tahun kelahiran menunjukkan indikasi saudara kandung (garis keturunan ke samping satu derajat), pengalihan saham melalui hibah antarsaudara kandung tidak memenuhi syarat pengecualian Pasal 4 ayat (3) huruf a UU PPh dan tetap tergolong Hubungan Istimewa menurut Pasal 18 ayat (4) huruf c UU PPh.`;
      }
    }

    familyClusters.push({
      familyName: `Keluarga / Marga ${familyToken}`,
      detectionBasis: 'KESAMAAN_MARGA_NAMA',
      members: members.map((m) => ({
        canonicalKey: m.canonicalKey,
        nama: m.nama,
        jabatanTerakhir: Array.from(m.jabatanSet).join(', ') || '-',
        tanggalLahir: m.tanggalLahir || '-',
        tahunLahir: m.tahunLahir,
        alamat: m.alamat || '-',
        maxPersentaseSaham: m.maxPersentase,
        currentLembar: m.latestLembar,
        isBeneficialOwner: m.isBeneficialOwner,
        txNumbersInvolved: Array.from(m.txInvolved.keys()).sort((a, b) => a - b),
      })),
      kinshipAssessment,
      taxExemptionNote,
    });
  });

  // Shared Household Address Clusters
  const addressToPersons = new Map<string, InternalPersonEntry[]>();
  allPersons.forEach((p) => {
    const normAddr = normalizeAddressForMatch(p.alamat);
    if (!normAddr || normAddr.length < 8) return;
    const list = addressToPersons.get(normAddr) || [];
    list.push(p);
    addressToPersons.set(normAddr, list);
  });

  addressToPersons.forEach((members, normAddr) => {
    if (members.length < 2) return;
    familyClusters.push({
      familyName: `Kesamaan Domisili Rumah Tangga (${members[0].alamat})`,
      detectionBasis: 'KESAMAAN_ALAMAT_DOMISILI',
      sharedAddress: members[0].alamat || normAddr,
      members: members.map((m) => ({
        canonicalKey: m.canonicalKey,
        nama: m.nama,
        jabatanTerakhir: Array.from(m.jabatanSet).join(', ') || '-',
        tanggalLahir: m.tanggalLahir || '-',
        tahunLahir: m.tahunLahir,
        alamat: m.alamat || '-',
        maxPersentaseSaham: m.maxPersentase,
        currentLembar: m.latestLembar,
        isBeneficialOwner: m.isBeneficialOwner,
        txNumbersInvolved: Array.from(m.txInvolved.keys()).sort((a, b) => a - b),
      })),
      kinshipAssessment: `Terdeteksi ${members.length} pihak (${members.map((m) => m.nama).join(', ')}) memiliki alamat domisili yang sama pada "${members[0].alamat}", yang mengindikasikan hubungan keluarga inti dalam satu rumah tangga.`,
      taxExemptionNote:
        'Apabila merupakan hubungan suami-istri atau orang tua-anak kandung, tergolong Hubungan Istimewa Pasal 18 ayat (4) huruf c UU PPh.',
    });
  });

  return { allPersons, familyClusters };
}

export function analyzeSpecialRelationships(
  profile: AhuCompanyProfile
): SpecialRelationshipReport {
  const { allPersons, familyClusters } = collectPersonsAndClusters(profile);

  const entityFindings: EntityRelationshipFinding[] = allPersons.map((p) => {
    const badges: SpecialRelationBadge[] = [];
    const relatedParties: EntityRelationshipFinding['relatedParties'] = [];

    if (p.maxPersentase >= 25) {
      badges.push({
        type: 'KEPEMILIKAN_25',
        label: `Kepemilikan >=25% (${formatAhuPercent(p.maxPersentase)})`,
        pasalRef: 'Pasal 18 ayat (4) huruf a UU PPh',
      });
    }

    const rolesArr = Array.from(p.jabatanSet);
    const hasManagementRole = rolesArr.some((r) =>
      /DIREKTUR|KOMISARIS|PEMILIK MANFAAT|PENGURUS/i.test(r)
    );
    if (hasManagementRole) {
      badges.push({
        type: 'KONTROL_MANAJEMEN',
        label: `Kontrol Manajemen (${rolesArr.join(', ')})`,
        pasalRef: 'Pasal 18 ayat (4) huruf b UU PPh',
      });
    }

    familyClusters
      .filter((fc) => fc.detectionBasis === 'KESAMAAN_MARGA_NAMA')
      .forEach((fc) => {
        if (fc.members.some((m) => m.canonicalKey === p.canonicalKey)) {
          badges.push({
            type: 'HUBUNGAN_KELUARGA',
            label: `Hubungan Keluarga / Marga (${fc.familyName.replace('Keluarga / Marga ', '')})`,
            pasalRef: 'Pasal 18 ayat (4) huruf c UU PPh',
          });

          fc.members
            .filter((m) => m.canonicalKey !== p.canonicalKey)
            .forEach((other) => {
              let degDesc = 'Indikasi keluarga sedarah/semenda (kesamaan nama marga)';
              if (p.tahunLahir && other.tahunLahir) {
                const diff = Math.abs(p.tahunLahir - other.tahunLahir);
                degDesc =
                  diff >= 18
                    ? `Indikasi Garis Keturunan Lurus Satu Derajat / Orang Tua dan Anak (selisih usia ~${diff} thn)`
                    : `Indikasi Garis Keturunan Ke Samping Satu Derajat / Saudara Kandung (selisih usia ~${diff} thn)`;
              }
              relatedParties.push({
                targetName: other.nama,
                relationType: fc.familyName,
                pasalRef: 'Pasal 18 ayat (4) huruf c',
                detail: degDesc,
              });
            });
        }
      });

    familyClusters
      .filter((fc) => fc.detectionBasis === 'KESAMAAN_ALAMAT_DOMISILI')
      .forEach((fc) => {
        if (fc.members.some((m) => m.canonicalKey === p.canonicalKey)) {
          badges.push({
            type: 'DOMISILI_SAMA',
            label: 'Domisili Rumah Tangga Sama',
            pasalRef: 'Pasal 18 ayat (4) huruf c UU PPh',
          });

          fc.members
            .filter((m) => m.canonicalKey !== p.canonicalKey)
            .forEach((other) => {
              if (!relatedParties.some((rp) => rp.targetName === other.nama)) {
                relatedParties.push({
                  targetName: other.nama,
                  relationType: 'Kesamaan Alamat Domisili Rumah Tangga',
                  pasalRef: 'Pasal 18 ayat (4) huruf c',
                  detail: `Berdomisili di alamat yang sama: ${fc.sharedAddress}`,
                });
              }
            });
        }
      });

    if (p.isCorporate) {
      badges.push({
        type: 'AFILIASI_KORPORASI',
        label: 'Afiliasi Korporasi / Badan Hukum',
        pasalRef: 'Pasal 18 ayat (4) huruf a & b UU PPh',
      });
    }

    return {
      canonicalKey: p.canonicalKey,
      nama: p.nama,
      isCorporate: p.isCorporate,
      jabatanHistory: rolesArr,
      maxPersentase: p.maxPersentase,
      latestPersentase: p.latestPersentase,
      latestLembar: p.latestLembar,
      latestNilai: p.latestNilai,
      tanggalLahir: p.tanggalLahir || '-',
      tahunLahir: p.tahunLahir,
      alamat: p.alamat || '-',
      nik: p.nik || '-',
      npwp: p.npwp || '-',
      badges,
      relatedParties,
      detectedInTransactions: Array.from(p.txInvolved.values()).sort(
        (a, b) => a.txNumber - b.txNumber
      ),
    };
  });

  entityFindings.sort(
    (a, b) => b.maxPersentase - a.maxPersentase || b.badges.length - a.badges.length
  );

  const transferComparisons = profile.sequentialComparisons.filter((c) => c.hasShareChange);
  const transferAnalyses = transferComparisons.map((comp) =>
    buildTransferAnalysisForComparison(comp, profile, allPersons, familyClusters)
  );

  const ownership25Findings = entityFindings.filter((e) =>
    e.badges.some((b) => b.type === 'KEPEMILIKAN_25')
  );
  const managementControlFindings = entityFindings.filter((e) =>
    e.badges.some((b) => b.type === 'KONTROL_MANAJEMEN')
  );
  const corporateEntities = entityFindings.filter((e) => e.isCorporate);

  const hasSpecialRelationship =
    ownership25Findings.length > 0 ||
    familyClusters.length > 0 ||
    transferAnalyses.some((t) => t.isAffiliatedTransfer);

  const executiveNarrativeSummary: string[] = [];
  const txYears = Array.from(
    new Set(profile.transactions.map((t) => t.tahunSk).filter((y) => y && y !== '-'))
  ).sort((a, b) => Number(a) - Number(b));

  const periodText =
    txYears.length > 1
      ? `periode Tahun ${txYears[0]} s.d. ${txYears[txYears.length - 1]}`
      : txYears.length === 1
        ? `Tahun ${txYears[0]}`
        : `${profile.transactions.length} transaksi`;

  executiveNarrativeSummary.push(
    `Berdasarkan analisis data AHU ${profile.nama} (${periodText}), teridentifikasi indikator Hubungan Istimewa sesuai Pasal 18 ayat (4) UU PPh yang mencakup aspek penyertaan modal, penguasaan manajemen, serta keterkaitan keluarga atau domisili.`
  );

  if (ownership25Findings.length > 0) {
    const names25 = ownership25Findings
      .map((f) => `${f.nama} (${formatAhuPercent(f.maxPersentase)})`)
      .join(', ');
    executiveNarrativeSummary.push(`Kepemilikan saham signifikan (>= 25%): ${names25}.`);
  }

  if (familyClusters.length > 0) {
    const famSummary = familyClusters
      .map((fc) => `${fc.familyName} (${fc.members.map((m) => m.nama).join(', ')})`)
      .join('; ');
    executiveNarrativeSummary.push(`Indikasi keterkaitan keluarga atau domisili: ${famSummary}.`);
  }

  return {
    hasSpecialRelationship,
    ownership25Findings,
    managementControlFindings,
    familyClusters,
    corporateEntities,
    entityFindings,
    transferAnalyses,
    executiveNarrativeSummary,
  };
}

/**
 * Evaluates a specific Akta 1 vs Akta 2 pair selected by the user in Bizval
 * (even when the user selects non-adjacent deeds) and maps findings directly to
 * Bizval's `AhuRelatedPartyBasis[]` and formal concise notes (without em dashes).
 */
export function analyzeSelectedPairSpecialRelationship(params: {
  profile: AhuCompanyProfile;
  specialReport: SpecialRelationshipReport;
  akta1Tx: AhuTransaction | null;
  akta2Tx: AhuTransaction | null;
}): SelectedPairSpecialRelationSummary {
  const { profile, specialReport, akta1Tx, akta2Tx } = params;
  const comparison =
    akta1Tx && akta2Tx ? compareTwoTransactions(akta1Tx, akta2Tx) : null;

  let transferAnalysis: TransferSpecialRelationAnalysis | null = null;
  if (comparison) {
    const existing = specialReport.transferAnalyses.find(
      (ta) => ta.comparison.pairId === comparison.pairId
    );
    if (existing) {
      transferAnalysis = existing;
    } else {
      const { allPersons, familyClusters } = collectPersonsAndClusters(profile);
      transferAnalysis = buildTransferAnalysisForComparison(
        comparison,
        profile,
        allPersons,
        familyClusters
      );
    }
  }

  const badgeMap = new Map<SpecialRelationBadgeType, SpecialRelationBadge>();
  if (transferAnalysis) {
    transferAnalysis.badges.forEach((b) => badgeMap.set(b.type, b));
  }

  // Also examine active shareholders in the chosen deed(s) for structural Pasal 18(4) signals
  const activeKeys = new Set<string>();
  const targetTxs = [akta1Tx, akta2Tx].filter((t): t is AhuTransaction => Boolean(t));
  targetTxs.forEach((tx) => {
    tx.shareholdersOnly.forEach((s) => activeKeys.add(s.canonicalKey));
  });

  const activeFindings = specialReport.entityFindings.filter((ef) =>
    activeKeys.size > 0 ? activeKeys.has(ef.canonicalKey) : true
  );

  const ownership25Names = activeFindings
    .filter((ef) => ef.maxPersentase >= 25)
    .map((ef) => `${ef.nama} (${formatAhuPercent(ef.maxPersentase)})`);

  const managementNames = activeFindings
    .filter((ef) =>
      ef.jabatanHistory.some((j) => /DIREKTUR|KOMISARIS|PEMILIK MANFAAT|PENGURUS/i.test(j))
    )
    .map((ef) => `${ef.nama} (${ef.jabatanHistory[0] || 'Pengurus'})`);

  const relevantFamilyClusters = specialReport.familyClusters.filter((fc) =>
    fc.members.some((m) => activeKeys.size === 0 || activeKeys.has(m.canonicalKey))
  );

  if (ownership25Names.length > 0 && !badgeMap.has('KEPEMILIKAN_25')) {
    badgeMap.set('KEPEMILIKAN_25', {
      type: 'KEPEMILIKAN_25',
      label: 'Penyertaan Modal >= 25%',
      pasalRef: 'Pasal 18 ayat (4) huruf a',
    });
  }
  if (managementNames.length > 0 && !badgeMap.has('KONTROL_MANAJEMEN')) {
    badgeMap.set('KONTROL_MANAJEMEN', {
      type: 'KONTROL_MANAJEMEN',
      label: 'Penguasaan / Rangkap Jabatan Pengurus',
      pasalRef: 'Pasal 18 ayat (4) huruf b',
    });
  }
  if (
    relevantFamilyClusters.some((fc) => fc.detectionBasis === 'KESAMAAN_MARGA_NAMA') &&
    !badgeMap.has('HUBUNGAN_KELUARGA')
  ) {
    badgeMap.set('HUBUNGAN_KELUARGA', {
      type: 'HUBUNGAN_KELUARGA',
      label: 'Hubungan Keluarga / Kesamaan Marga',
      pasalRef: 'Pasal 18 ayat (4) huruf c',
    });
  }
  if (
    relevantFamilyClusters.some((fc) => fc.detectionBasis === 'KESAMAAN_ALAMAT_DOMISILI') &&
    !badgeMap.has('DOMISILI_SAMA')
  ) {
    badgeMap.set('DOMISILI_SAMA', {
      type: 'DOMISILI_SAMA',
      label: 'Kesamaan Alamat Domisili Rumah Tangga',
      pasalRef: 'Pasal 18 ayat (4) huruf c',
    });
  }

  const badges = Array.from(badgeMap.values());
  const suggestedBasesSet = new Set<AhuRelatedPartyBasis>();
  if (badgeMap.has('KEPEMILIKAN_25') || badgeMap.has('AFILIASI_KORPORASI')) {
    suggestedBasesSet.add('kepemilikan');
  }
  if (badgeMap.has('KONTROL_MANAJEMEN')) {
    suggestedBasesSet.add('penguasaan');
  }
  if (badgeMap.has('HUBUNGAN_KELUARGA') || badgeMap.has('DOMISILI_SAMA')) {
    suggestedBasesSet.add('hubungan_keluarga');
  }

  const suggestedBases = Array.from(suggestedBasesSet);

  // Build concise, formal Indonesian note suitable for LPn Bagian II.A (no em dashes)
  const noteParts: string[] = [];
  if (ownership25Names.length > 0) {
    noteParts.push(
      `penyertaan modal sekurang-kurangnya 25% oleh ${ownership25Names.slice(0, 3).join(', ')}`
    );
  }
  if (managementNames.length > 0) {
    noteParts.push(
      `penguasaan manajemen melalui rangkap jabatan pengurus (${managementNames.slice(0, 3).join(', ')})`
    );
  }
  if (relevantFamilyClusters.length > 0) {
    const famLabels = relevantFamilyClusters
      .slice(0, 2)
      .map((fc) =>
        fc.detectionBasis === 'KESAMAAN_MARGA_NAMA'
          ? `kesamaan nama keluarga pada ${fc.familyName.replace('Keluarga / Marga ', 'keluarga ')}`
          : `kesamaan alamat domisili antar pihak terkait`
      );
    noteParts.push(Array.from(new Set(famLabels)).join(' serta '));
  }

  const suggestedNotes =
    noteParts.length > 0
      ? `teridentifikasi ${noteParts.join(', ')}`
      : '';

  return {
    comparison,
    transferAnalysis,
    isAffiliated: badges.length > 0,
    badges,
    suggestedBases,
    suggestedNotes,
    familyClusters: relevantFamilyClusters,
    ownership25Names,
    managementNames,
  };
}
