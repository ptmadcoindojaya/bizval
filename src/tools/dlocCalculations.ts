import { DlocFactor, DlocCalculationResult } from '../types/dloc';
import { DlomBenchmarkLookup } from '../types/dlom';

/**
 * 5 Faktor Pertimbangan Penentuan DLoC / Premium for Control
 * Default sesuai kertas kerja acuan: Skor = 5, Range = 30% - 70%, DLoC = 70,00%.
 */
export const INITIAL_DLOC_FACTORS: DlocFactor[] = [
  {
    id: 'dloc-1',
    no: 1,
    faktor: 'Perjanjian antara pemegang saham',
    hubunganPerusahaan:
      'Apakah terdapat perjanjian dari pemegang saham yang mengatur posisi dalam susunan manajemen perusahaan yang akan menjalankan perusahaan tanpa melihat jumlah kepemilikan saham ? (Ya/Tidak)',
    options: [
      {
        label: 'Tidak',
        score: 1.0,
        description:
          'Tidak ada perjanjian proteksi manajemen bagi minoritas (pemegang saham mayoritas memegang kendali penuh)',
      },
      {
        label: 'Ya',
        score: 0.5,
        description:
          'Terdapat perjanjian pemegang saham yang memberikan hak penunjukan perwakilan manajemen kepada minoritas',
      },
    ],
    selectedLabel: 'Tidak',
    score: 1.0,
  },
  {
    id: 'dloc-2',
    no: 2,
    faktor: 'Kerugian saham minoritas',
    hubunganPerusahaan:
      'Besarnya kerugian pemegang saham minoritas dari perusahaan tertutup apabila dibandingkan dengan pemegang saham minoritas perusahaan terbuka ? (Rendah, Sedang atau Tinggi)',
    options: [
      {
        label: 'Tinggi',
        score: 1.0,
        description:
          'Kerugian pemegang saham minoritas sangat tinggi karena tidak adanya pasar terbuka dan tiadanya perlindungan regulasi bursa',
      },
      { label: 'Sedang', score: 0.75, description: 'Dampak kerugian pemegang saham minoritas moderat' },
      {
        label: 'Rendah',
        score: 0.5,
        description: 'Kerugian minoritas relatif rendah berkat struktur dividen atau aset yang likuid',
      },
    ],
    selectedLabel: 'Tinggi',
    score: 1.0,
  },
  {
    id: 'dloc-3',
    no: 3,
    faktor: 'Pemegang saham pengendali',
    hubunganPerusahaan:
      'Hal-hal yang dilakukan oleh pemegang saham pengendali terhadap perusahaan yang dikendalikan untuk membuat saham yang dimilikinya lebih menguntungkan ? (Rendah, Moderat, atau Dominan)',
    options: [
      {
        label: 'Dominan',
        score: 1.0,
        description:
          'Tindakan pemegang saham pengendali sangat dominan dalam mengarahkan kebijakan korporasi, dividen, dan transaksi afiliasi',
      },
      {
        label: 'Moderat',
        score: 0.75,
        description: 'Pengendali memiliki pengaruh terukur dengan keterlibatan dewan komisaris independen',
      },
      {
        label: 'Rendah',
        score: 0.5,
        description: 'Pengendali tidak menggunakan wewenangnya untuk menguntungkan diri sendiri',
      },
    ],
    selectedLabel: 'Dominan',
    score: 1.0,
  },
  {
    id: 'dloc-4',
    no: 4,
    faktor: 'Penunjukkan manajemen',
    hubunganPerusahaan:
      'Apakah manajemen perusahaan ditunjuk oleh pemegang saham mayoritas ? (Tidak ada, Sebagian atau Seluruhnya)',
    options: [
      {
        label: 'Seluruhnya',
        score: 1.0,
        description: 'Seluruh direksi dan komisaris ditunjuk secara sepihak oleh pemegang saham mayoritas',
      },
      {
        label: 'Sebagian',
        score: 0.75,
        description: 'Sebagian manajemen ditunjuk oleh mayoritas dengan kursi perwakilan profesional',
      },
      {
        label: 'Tidak ada',
        score: 0.5,
        description: 'Manajemen ditunjuk secara independen oleh komite nominasi profesional',
      },
    ],
    selectedLabel: 'Seluruhnya',
    score: 1.0,
  },
  {
    id: 'dloc-5',
    no: 5,
    faktor: 'Pengendalian operasional perusahaan',
    hubunganPerusahaan:
      'Apakah pemegang saham mayoritas sebagai pengendali operasional perusahaan ? (Tidak, Sebagian atau Ya Seluruhnya)',
    options: [
      {
        label: 'Seluruhnya',
        score: 1.0,
        description: 'Pemegang saham mayoritas memegang kendali operasional harian secara mutlak',
      },
      {
        label: 'Sebagian',
        score: 0.75,
        description: 'Pengendalian operasional terbagi antara manajemen eksekutif dan pemegang saham',
      },
      {
        label: 'Tidak',
        score: 0.5,
        description: 'Operasional perusahaan didelegasikan sepenuhnya kepada manajemen profesional independen',
      },
    ],
    selectedLabel: 'Seluruhnya',
    score: 1.0,
  },
];

export function cloneInitialDlocFactors(): DlocFactor[] {
  return INITIAL_DLOC_FACTORS.map((f) => ({
    ...f,
    options: f.options.map((o) => ({ ...o })),
  }));
}

export function calculateDlocModel(
  factors: DlocFactor[],
  benchmark: DlomBenchmarkLookup,
  customRangeMin?: number,
  customRangeMax?: number
): DlocCalculationResult {
  const totalScore = factors.reduce((sum, item) => sum + item.score, 0);
  const maxScore = 5;

  const rangeMin = customRangeMin !== undefined ? customRangeMin : benchmark.rangeDlocMinPct;
  const rangeMax = customRangeMax !== undefined ? customRangeMax : benchmark.rangeDlocMaxPct;
  const rangeSpread = Math.max(0, rangeMax - rangeMin);

  const proporsiRasio = maxScore > 0 ? totalScore / maxScore : 0;
  const proporsiTambahanPct = proporsiRasio * rangeSpread;
  const nilaiDlocFinalPct = Math.round((rangeMin + proporsiTambahanPct) * 100) / 100;

  const formattedScore = totalScore.toString().replace('.', ',');
  const formattedDloc = nilaiDlocFinalPct.toFixed(2).replace('.', ',');
  const formattedRatioPct = Math.round(proporsiRasio * 100);

  const justifikasiPenilai =
    `Berdasarkan kuesioner pertimbangan DLoC / Premium for Control (5 faktor hubungan perusahaan dengan pemegang saham: ` +
    `perjanjian pemegang saham, proteksi saham minoritas, dominasi pengendali, penunjukan jajaran manajemen, serta pengendalian ` +
    `operasional korporasi) yang menghasilkan skor ${formattedScore} dari maksimum ${maxScore} (rasio ${formattedRatioPct}%), serta ` +
    `karakteristik entitas sebagai ${benchmark.jenisPerusahaan.toLowerCase()} dengan status ${benchmark.sahamYangDinilai.toLowerCase()} ` +
    `dan pengendalian ${benchmark.pengendalian.toLowerCase()} (${benchmark.jenisDlocPc}), maka ditentukan rentang referensi DLoC ` +
    `sebesar ${rangeMin}% - ${rangeMax}% dan besaran DLoC / Premium for Control objek penilaian sebesar ${formattedDloc}%. ` +
    `Penetapan ini memenuhi kaidah kewajaran pasar dan ketentuan penilaian perpajakan PMK 79/2023, PMK 172/2023, serta SPI 330.`;

  return {
    benchmark,
    jenisDloc: benchmark.jenisDlocPc,
    rangeMinPct: rangeMin,
    rangeMaxPct: rangeMax,
    maxScore,
    totalScore,
    proporsiRasio,
    proporsiTambahanPct,
    nilaiDlocFinalPct,
    justifikasiPenilai,
  };
}

export function generateDlocMarkdownTable(
  factors: DlocFactor[],
  calcResult: DlocCalculationResult,
  companyName: string
): string {
  let md = `# KERTAS KERJA PERTIMBANGAN DLOC / PREMIUM FOR CONTROL\n`;
  md += `**Entitas Objek Penilaian:** ${companyName}\n`;
  md += `**Jenis Pengendalian:** ${calcResult.jenisDloc}\n`;
  md += `**Range Acuan DLoC/PC:** ${calcResult.rangeMinPct}% - ${calcResult.rangeMaxPct}%\n\n`;

  md += `## 1. KUESIONER FAKTOR HUBUNGAN PEMEGANG SAHAM (5 FAKTOR)\n`;
  md += `| NO | FAKTOR PERTIMBANGAN | HUBUNGAN PERUSAHAAN DENGAN PEMEGANG SAHAM | NILAI KENDALI |\n`;
  md += `|:---:|:---|:---|:---:|\n`;
  factors.forEach((f) => {
    md += `| ${f.no} | ${f.faktor} | ${f.hubunganPerusahaan} | ${f.selectedLabel} (${f.score}) |\n`;
  });
  md += `| | **JUMLAH** | | **${calcResult.totalScore}** |\n\n`;

  md += `## 2. PERHITUNGAN DLoC / PREMIUM FOR CONTROL\n`;
  md += `- **Batas Bawah:** ${calcResult.rangeMinPct}%\n`;
  md += `- **Batas Atas:** ${calcResult.rangeMaxPct}%\n`;
  md += `- **Maksimum Skor:** ${calcResult.maxScore}\n`;
  md += `- **Jumlah Skor Subjek Penilaian:** ${calcResult.totalScore}\n`;
  md += `- **Proporsi Tambahan di atas Batas Bawah:** ${calcResult.proporsiRasio.toFixed(2)} (${calcResult.proporsiTambahanPct.toFixed(2)}%)\n`;
  md += `- **DLoC / Premium for Control Objek Penilaian = ${calcResult.nilaiDlocFinalPct.toFixed(2)}%**\n\n`;

  md += `## 3. JUSTIFIKASI TEKNIS PAJAK (TAX AUDIT TRAIL)\n`;
  md += `${calcResult.justifikasiPenilai}\n`;

  return md;
}
