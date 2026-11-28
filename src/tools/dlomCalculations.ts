import {
  DlomFactor,
  DlomBenchmarkLookup,
  DlomCalculationResult,
  JenisPerusahaan,
  SahamYangDinilai,
  PengendalianSaham,
} from '../types/dlom';

/**
 * 10 Faktor Pertimbangan Kualitatif DLOM Berdasarkan Matriks Empiris
 * Data default diinisialisasi sesuai acuan kertas kerja (Jumlah Skor = 9, DLOM = 48% pada rentang 30%-50%).
 */
export const INITIAL_DLOM_FACTORS: DlomFactor[] = [
  {
    id: 'factor-1',
    no: 1,
    faktor: 'Entry Barier Perijinan Usaha',
    kondisiPerusahaan:
      'Apakah telah ada pembatasan atas perijinan usaha, namun banyak investor yang berminat disebabkan prospek usaha di bidang industri tersebut memiliki prospek yang cerah ?',
    options: [
      { label: 'Terbatas', score: 0.5, description: 'Perijinan terbatas namun prospek menarik (risiko likuiditas moderat)' },
      { label: 'Ada', score: 1.0, description: 'Regulasi ketat membatasi kepemilikan dan likuiditas pengalihan saham' },
      { label: 'Tidak Ada', score: 1.0, description: 'Tidak ada proteksi perijinan, kompetisi bebas menekan daya tarik' },
    ],
    selectedLabel: 'Terbatas',
    score: 0.5,
  },
  {
    id: 'factor-2',
    no: 2,
    faktor: 'Entry Barier Skala Ekonomis Usaha',
    kondisiPerusahaan:
      'Apakah untuk industri tersebut membutuhkan skala ekonomis usaha yang besar, sehingga hanya investor tertentu dengan modal besar yang dapat masuk di bidang industri tersebut ?',
    options: [
      { label: 'Tidak Terbatas', score: 0.5, description: 'Investasi fleksibel dapat diakses berbagai tingkatan investor' },
      { label: 'Segmen Tertentu', score: 1.0, description: 'Hanya menjangkau ceruk pasar tertentu' },
      { label: 'Skala Besar', score: 1.0, description: 'Hanya investor modal sangat besar yang sanggup membeli (pasar pembeli sempit)' },
    ],
    selectedLabel: 'Skala Besar',
    score: 1.0,
  },
  {
    id: 'factor-3',
    no: 3,
    faktor: 'Dividen',
    kondisiPerusahaan:
      'Apakah kebijakan dividen perusahaan telah diputuskan setiap tahun melalui RUPS, serta ada pembagian dividen setiap tahun ?',
    options: [
      { label: 'Ya', score: 0.5, description: 'Dividen rutin tunai dibayarkan setiap tahun (arus kas lancar)' },
      { label: 'Kadang-kadang', score: 0.75, description: 'Dividen dibagikan tidak menentu tergantung laba ditahan' },
      { label: 'Tidak Ada', score: 1.0, description: 'Tidak ada dividen (pemegang saham minoritas tidak menerima arus kas langsung)' },
    ],
    selectedLabel: 'Tidak Ada',
    score: 1.0,
  },
  {
    id: 'factor-4',
    no: 4,
    faktor: 'Profitabilitas (EBITDA)',
    kondisiPerusahaan:
      'Apakah tingkat profitabilitas (EBITDA) perusahaan sesuai dengan tingkat profitabilitas industri sejenis ?',
    options: [
      { label: 'Diatas', score: 0.5, description: 'Marjin EBITDA di atas rata-rata industri kompetitor' },
      { label: 'Rata-rata', score: 0.75, description: 'Marjin EBITDA setara dengan industri' },
      { label: 'Dibawah', score: 1.0, description: 'Marjin EBITDA di bawah rata-rata industri (daya tarik investasi rendah)' },
    ],
    selectedLabel: 'Dibawah',
    score: 1.0,
  },
  {
    id: 'factor-5',
    no: 5,
    faktor: 'Fluktuasi Laba Bersih',
    kondisiPerusahaan: 'Apakah laba bersih perusahaan berfluktuasi ?',
    options: [
      { label: 'Tidak cenderung Meningkat', score: 0.5, description: 'Pertumbuhan laba stabil dan terprediksi' },
      { label: 'Sedang menuju stabil', score: 0.75, description: 'Sedang dalam konsolidasi operasional' },
      { label: 'Ya sangat fluktuatif', score: 1.0, description: 'Laba sangat bergejolak/fluktuatif sehingga risiko ketidakpastian tinggi' },
    ],
    selectedLabel: 'Ya sangat fluktuatif',
    score: 1.0,
  },
  {
    id: 'factor-6',
    no: 6,
    faktor: 'Struktur Permodalan (DER)',
    kondisiPerusahaan:
      'Apakah struktur permodalan (debt to equity ratio) perusahaan sesuai dengan rata-rata industri sejenis ?',
    options: [
      { label: 'Dibawah', score: 0.5, description: 'DER rendah, solvabilitas aman dari risiko gagal bayar' },
      { label: 'Rata-rata', score: 0.75, description: 'DER wajar seimbang dengan industri' },
      { label: 'Diatas', score: 1.0, description: 'DER di atas industri (leverage utang tinggi meningkatkan risiko kebangkrutan)' },
    ],
    selectedLabel: 'Diatas',
    score: 1.0,
  },
  {
    id: 'factor-7',
    no: 7,
    faktor: 'Liquiditas (Current Ratio)',
    kondisiPerusahaan:
      'Apakah liquiditas (current Ratio) perusahaan sesuai dengan rata-rata industri sejenis ?',
    options: [
      { label: 'Diatas', score: 0.5, description: 'Current Ratio kuat di atas industri (likuiditas aset lancar aman)' },
      { label: 'Rata-rata', score: 0.75, description: 'Current Ratio setara dengan industri' },
      { label: 'Dibawah', score: 1.0, description: 'Current Ratio di bawah industri (risiko tekanan kas jangka pendek)' },
    ],
    selectedLabel: 'Dibawah',
    score: 1.0,
  },
  {
    id: 'factor-8',
    no: 8,
    faktor: 'Pertumbuhan Penjualan',
    kondisiPerusahaan: 'Pertumbuhan penjualan perusahaan dibandingkan dengan rata-rata industri sejenis ?',
    options: [
      { label: 'Lebih Besar', score: 0.5, description: 'Pertumbuhan omset di atas pasar' },
      { label: 'Rata-rata', score: 0.5, description: 'Pertumbuhan omset rata-rata industri' },
      { label: 'Lebih Kecil', score: 1.0, description: 'Pertumbuhan omset tertinggal dari industri' },
    ],
    selectedLabel: 'Rata-rata',
    score: 0.5,
  },
  {
    id: 'factor-9',
    no: 9,
    faktor: 'Prospek Perusahaan dan Industri',
    kondisiPerusahaan: 'Bagaimana Prospek perusahaan maupun industrinya dimasa mendatang ?',
    options: [
      { label: 'Meningkat', score: 0.5, description: 'Siklus industri ekspansif dan cerah' },
      { label: 'Seperti saat ini', score: 0.75, description: 'Kondisi industri matur dan stabil' },
      { label: 'Menurun', score: 1.0, description: 'Industri menghadapi disrupsi atau penurunan permintaan' },
    ],
    selectedLabel: 'Menurun',
    score: 1.0,
  },
  {
    id: 'factor-10',
    no: 10,
    faktor: 'Kualitas Manajemen',
    kondisiPerusahaan:
      'Apakah kualitas manajemen perusahaan dapat mencapai tingkat keberhasilan operasi dan keuangan perusahaan serta mempunyai probabilitas yang tinggi untuk memperoleh hasil yang diharapkan ?',
    options: [
      { label: 'Ya', score: 0.5, description: 'Manajemen profesional, kompeten dan memiliki rekam jejak teruji' },
      { label: 'Seperti saat ini', score: 0.75, description: 'Kualitas manajemen rata-rata industri' },
      { label: 'Tidak', score: 1.0, description: 'Manajemen memiliki ketergantungan personil kunci/tata kelola terbatas' },
    ],
    selectedLabel: 'Tidak',
    score: 1.0,
  },
];

/**
 * Tabulasi Jenis DLOM dan DLoC / Premium of Control (8 Aturan/Kombinasi)
 */
export const DLOM_BENCHMARKS: DlomBenchmarkLookup[] = [
  {
    kodeUrut: 1,
    jenisPerusahaan: 'Non Terbuka (Ttp)',
    sahamYangDinilai: 'Mayoritas',
    pengendalian: 'Normal',
    kodeMnemonic: 'TtpMyNorm',
    kodeGrid: '1Aa',
    rangeDlomDisplay: '20% - 40%',
    rangeMinPct: 20,
    rangeMaxPct: 40,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Tertutup Mayoritas Normal',
    jenisDlocPc: 'Pengendalian Perusahaan Tertutup Mayoritas Normal',
    rangeDlocPcDisplay: '30% - 70%',
    rangeDlocMinPct: 30,
    rangeDlocMaxPct: 70,
    deskripsi: 'Perusahaan tertutup tanpa akses bursa, kepemilikan mayoritas dengan pengendalian normal.',
  },
  {
    kodeUrut: 2,
    jenisPerusahaan: 'Non Terbuka (Ttp)',
    sahamYangDinilai: 'Mayoritas',
    pengendalian: 'Tidak Mengendalikan',
    kodeMnemonic: 'TtpMyTCon',
    kodeGrid: '1Ab',
    rangeDlomDisplay: '30% - 50%',
    rangeMinPct: 30,
    rangeMaxPct: 50,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Tertutup Mayoritas Tidak Mengendalikan',
    jenisDlocPc: 'Pengendalian Perusahaan Tertutup Mayoritas Tidak Mengendalikan',
    rangeDlocPcDisplay: '30% - 70%',
    rangeDlocMinPct: 30,
    rangeDlocMaxPct: 70,
    deskripsi:
      'Perusahaan tertutup, kepemilikan mayoritas namun tidak memiliki kendali operasional (misal terikat perjanjian konsorsium).',
  },
  {
    kodeUrut: 3,
    jenisPerusahaan: 'Non Terbuka (Ttp)',
    sahamYangDinilai: 'Minoritas',
    pengendalian: 'Normal',
    kodeMnemonic: 'TtpMnNorm',
    kodeGrid: '1Ba',
    rangeDlomDisplay: '30% - 50%',
    rangeMinPct: 30,
    rangeMaxPct: 50,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Tertutup Minoritas Normal',
    jenisDlocPc: 'Pengendalian Perusahaan Tertutup Minoritas Normal',
    rangeDlocPcDisplay: '30% - 70%',
    rangeDlocMinPct: 30,
    rangeDlocMaxPct: 70,
    deskripsi:
      'Perusahaan tertutup tanpa likuiditas bursa, saham minoritas tanpa hak kendali manajerial langsung.',
  },
  {
    kodeUrut: 4,
    jenisPerusahaan: 'Non Terbuka (Ttp)',
    sahamYangDinilai: 'Minoritas',
    pengendalian: 'Mengendalikan',
    kodeMnemonic: 'TtpMnCont',
    kodeGrid: '1Bb',
    rangeDlomDisplay: '20% - 40%',
    rangeMinPct: 20,
    rangeMaxPct: 40,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Tertutup Minoritas Mengendalikan',
    jenisDlocPc: 'Pengendalian Perusahaan Tertutup Minoritas Mengendalikan',
    rangeDlocPcDisplay: '30% - 70%',
    rangeDlocMinPct: 30,
    rangeDlocMaxPct: 70,
    deskripsi:
      'Perusahaan tertutup, kepemilikan saham minoritas namun memiliki hak veto/pengendali de facto.',
  },
  {
    kodeUrut: 5,
    jenisPerusahaan: 'Terbuka (Tbk)',
    sahamYangDinilai: 'Mayoritas',
    pengendalian: 'Normal',
    kodeMnemonic: 'TbkMyNorm',
    kodeGrid: '2Aa',
    rangeDlomDisplay: '20% >',
    rangeMinPct: 0,
    rangeMaxPct: 20,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Terbuka Mayoritas Normal',
    jenisDlocPc: 'Pengendalian Perusahaan Terbuka Mayoritas Normal',
    rangeDlocPcDisplay: '20% - 35%',
    rangeDlocMinPct: 20,
    rangeDlocMaxPct: 35,
    deskripsi: 'Perusahaan publik terbuka di bursa efek, kepemilikan mayoritas dengan pengendalian normal.',
  },
  {
    kodeUrut: 6,
    jenisPerusahaan: 'Terbuka (Tbk)',
    sahamYangDinilai: 'Mayoritas',
    pengendalian: 'Tidak Mengendalikan',
    kodeMnemonic: 'TbkMyTCon',
    kodeGrid: '2Ab',
    rangeDlomDisplay: '10% > 30%',
    rangeMinPct: 10,
    rangeMaxPct: 30,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Terbuka Mayoritas Tidak Mengendalikan',
    jenisDlocPc: 'Pengendalian Perusahaan Terbuka Mayoritas Tidak Mengendalikan',
    rangeDlocPcDisplay: '20% - 35%',
    rangeDlocMinPct: 20,
    rangeDlocMaxPct: 35,
    deskripsi: 'Perusahaan publik terbuka, kepemilikan mayoritas namun tidak memiliki hak pengendalian aktif.',
  },
  {
    kodeUrut: 7,
    jenisPerusahaan: 'Terbuka (Tbk)',
    sahamYangDinilai: 'Minoritas',
    pengendalian: 'Normal',
    kodeMnemonic: 'TbkMnNorm',
    kodeGrid: '2Ba',
    rangeDlomDisplay: '10% - 30%',
    rangeMinPct: 10,
    rangeMaxPct: 30,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Terbuka Minoritas Normal',
    jenisDlocPc: 'Pengendalian Perusahaan Terbuka Minoritas Normal',
    rangeDlocPcDisplay: '20% - 35%',
    rangeDlocMinPct: 20,
    rangeDlocMaxPct: 35,
    deskripsi:
      'Perusahaan publik terbuka, saham minoritas normal (misal saham dengan restriksi likuiditas/lock-up).',
  },
  {
    kodeUrut: 8,
    jenisPerusahaan: 'Terbuka (Tbk)',
    sahamYangDinilai: 'Minoritas',
    pengendalian: 'Mengendalikan',
    kodeMnemonic: 'TbkMnCont',
    kodeGrid: '2Bb',
    rangeDlomDisplay: '20% >',
    rangeMinPct: 0,
    rangeMaxPct: 20,
    maxScore: 10,
    jenisDlom: 'DLoM Perusahaan Terbuka Minoritas Mengendalikan',
    jenisDlocPc: 'Pengendalian Perusahaan Terbuka Minoritas Mengendalikan',
    rangeDlocPcDisplay: '20% - 35%',
    rangeDlocMinPct: 20,
    rangeDlocMaxPct: 35,
    deskripsi:
      'Perusahaan publik terbuka, saham minoritas namun merupakan pengendali utama (ultimate controlling shareholder).',
  },
];

export function cloneInitialDlomFactors(): DlomFactor[] {
  return INITIAL_DLOM_FACTORS.map((f) => ({
    ...f,
    options: f.options.map((o) => ({ ...o })),
  }));
}

export function getValidPengendalianOptions(saham: SahamYangDinilai): PengendalianSaham[] {
  if (saham === 'Mayoritas') {
    return ['Normal', 'Tidak Mengendalikan'];
  }
  return ['Normal', 'Mengendalikan'];
}

export function lookupDlomBenchmark(
  jenisPerusahaan: JenisPerusahaan,
  sahamYangDinilai: SahamYangDinilai,
  pengendalian: PengendalianSaham
): DlomBenchmarkLookup {
  const found = DLOM_BENCHMARKS.find(
    (b) =>
      b.jenisPerusahaan === jenisPerusahaan &&
      b.sahamYangDinilai === sahamYangDinilai &&
      b.pengendalian === pengendalian
  );
  if (found) return found;

  const defaultOption = getValidPengendalianOptions(sahamYangDinilai)[0];
  const fallback = DLOM_BENCHMARKS.find(
    (b) =>
      b.jenisPerusahaan === jenisPerusahaan &&
      b.sahamYangDinilai === sahamYangDinilai &&
      b.pengendalian === defaultOption
  );
  return fallback || DLOM_BENCHMARKS[2];
}

export function calculateDlomModel(
  factors: DlomFactor[],
  benchmark: DlomBenchmarkLookup,
  customRangeMin?: number,
  customRangeMax?: number
): DlomCalculationResult {
  const totalScore = factors.reduce((sum, item) => sum + item.score, 0);
  const maxScore = benchmark.maxScore || 10;

  const rangeMin = customRangeMin !== undefined ? customRangeMin : benchmark.rangeMinPct;
  const rangeMax = customRangeMax !== undefined ? customRangeMax : benchmark.rangeMaxPct;
  const rangeSpread = Math.max(0, rangeMax - rangeMin);

  const scoreRatio = maxScore > 0 ? totalScore / maxScore : 0;
  const proporsiTambahanPct = scoreRatio * rangeSpread;
  const nilaiDlomFinalPct = Math.round((rangeMin + proporsiTambahanPct) * 100) / 100;

  const formattedScore = totalScore.toString().replace('.', ',');
  const formattedDlom = nilaiDlomFinalPct.toFixed(2).replace(/\.00$/, '').replace('.', ',');

  const justifikasiPenilai =
    `Berdasarkan kuesioner matriks pertimbangan DLOM yang komprehensif, dengan mempertimbangkan 10 faktor risiko pasar ` +
    `(hambatan perijinan, skala ekonomis, kebijakan dividen, profitabilitas EBITDA, volatilitas laba bersih, struktur permodalan DER, ` +
    `likuiditas aset lancar, tren penjualan, prospek bisnis dan industri, serta kapabilitas tata kelola manajemen) ` +
    `yang menghasilkan akumulasi skor ${formattedScore} dari maksimum ${maxScore}, serta karakteristik perusahaan yang merupakan ` +
    `${benchmark.jenisPerusahaan.toLowerCase()} dengan kepemilikan ${benchmark.sahamYangDinilai.toLowerCase()} dan ` +
    `pengendalian ${benchmark.pengendalian.toLowerCase()} (Kode: ${benchmark.kodeGrid} / ${benchmark.kodeMnemonic}), ` +
    `maka ditentukan rentang referensi DLOM sebesar ${rangeMin}% - ${rangeMax}% dan besaran DLOM objek penilaian sebesar ${formattedDlom}%. ` +
    `Penetapan ini mematuhi prinsip kelaziman dan kewajaran usaha (Arm's Length Principle) sesuai PMK 79/2023, PMK 172/2023, ` +
    `Standar Penilaian Indonesia (SPI 330), serta Pasal 18 UU Pajak Penghasilan.`;

  return {
    benchmark,
    jenisDlom: benchmark.jenisDlom,
    rangeMinPct: rangeMin,
    rangeMaxPct: rangeMax,
    maxScore,
    totalScore,
    proporsiTambahanPct,
    nilaiDlomFinalPct,
    justifikasiPenilai,
  };
}

export function generateDlomMarkdownTable(
  factors: DlomFactor[],
  calcResult: DlomCalculationResult,
  companyName: string
): string {
  let md = `# KERTAS KERJA PERTIMBANGAN DISCOUNT FOR LACK OF MARKETABILITY (DLOM)\n`;
  md += `**Entitas Objek Penilaian:** ${companyName}\n`;
  md += `**Tanggal Analisis:** ${new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}\n`;
  md += `**Dasar Kepatuhan:** PMK 79/2023, PMK 172/2023, SPI 330 (Penilaian Saham & Bisnis)\n\n`;

  md += `## 1. PROFIL OBJEK PENILAIAN TERPILIH\n`;
  md += `- **Jenis Perusahaan:** ${calcResult.benchmark.jenisPerusahaan} (Kode: ${calcResult.benchmark.jenisPerusahaan === 'Non Terbuka (Ttp)' ? '1' : '2'})\n`;
  md += `- **Saham yang Dinilai:** ${calcResult.benchmark.sahamYangDinilai} (Kode: ${calcResult.benchmark.sahamYangDinilai === 'Mayoritas' ? 'A' : 'B'})\n`;
  md += `- **Pengendalian:** ${calcResult.benchmark.pengendalian} (Kode: ${calcResult.benchmark.pengendalian === 'Normal' ? 'a' : 'b'})\n`;
  md += `- **Kode Kombinasi:** ${calcResult.benchmark.kodeGrid} | **Mnemonic:** ${calcResult.benchmark.kodeMnemonic} | **Kode Urut:** ${calcResult.benchmark.kodeUrut}\n`;
  md += `- **Jenis DLOM:** ${calcResult.jenisDlom}\n`;
  md += `- **Range DLOM Acuan:** ${calcResult.rangeMinPct}% - ${calcResult.rangeMaxPct}%\n\n`;

  md += `## 2. MATRIKS SKORING KUALITATIF (10 FAKTOR)\n`;
  md += `| No | Faktor Pertimbangan | Kondisi Perusahaan Dalam Industri | Nilai Marketabilitas |\n`;
  md += `|:---:|:---|:---|:---:|\n`;
  factors.forEach((f) => {
    md += `| ${f.no} | ${f.faktor} | ${f.kondisiPerusahaan} | ${f.selectedLabel} (${f.score.toString().replace('.', ',')}) |\n`;
  });
  md += `| | **JUMLAH SKOR** | | **${calcResult.totalScore.toString().replace('.', ',')}** |\n\n`;

  md += `## 3. PERHITUNGAN DAN HASIL AKHIR DLOM\n`;
  md += `- Batas Bawah: ${calcResult.rangeMinPct}%\n`;
  md += `- Batas Atas: ${calcResult.rangeMaxPct}%\n`;
  md += `- Maksimum Skor: ${calcResult.maxScore}\n`;
  md += `- Jumlah Skor: ${calcResult.totalScore.toString().replace('.', ',')}\n`;
  md += `- Proporsi Tambahan di Atas Batas Minimal: (${calcResult.totalScore} / ${calcResult.maxScore}) × (${calcResult.rangeMaxPct}% - ${calcResult.rangeMinPct}%) = ${calcResult.proporsiTambahanPct.toFixed(2)}%\n`;
  md += `- **DLOM Objek Penilaian = ${calcResult.nilaiDlomFinalPct.toFixed(2)}%**\n\n`;

  md += `## 4. JUSTIFIKASI PENILAI PAJAK (TAX AUDIT TRAIL)\n`;
  md += `${calcResult.justifikasiPenilai}\n`;

  return md;
}
