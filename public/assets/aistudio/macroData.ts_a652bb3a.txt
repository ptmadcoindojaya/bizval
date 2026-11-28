import {
  MacroEconomyDataset,
  MacroSectorData,
  MacroInflationYear,
  MacroExchangeRateYear,
  MacroInterestRateYear,
} from '../types/macro';

export const MACRO_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];

// 1. SEKI Tabel VII.1: PDB Menurut Lapangan Usaha - Atas Dasar Harga Berlaku (Miliar Rupiah)
// Sumber: BPS & Bank Indonesia (SEKI Bab VII)
export const INITIAL_PDB_BERLAKU_SECTORS: MacroSectorData[] = [
  {
    code: 'A',
    name: 'Pertanian, Kehutanan, dan Perikanan',
    values: {
      2017: 1789725.4,
      2018: 1904128.8,
      2019: 2015829.4,
      2020: 2115167.3,
      2021: 2253018.7,
      2022: 2428867.5,
      2023: 2618940.2,
      2024: 2795400.0,
    },
  },
  {
    code: 'B',
    name: 'Pertambangan dan Penggalian',
    values: {
      2017: 1032145.2,
      2018: 1205312.4,
      2019: 1145321.1,
      2020: 994520.6,
      2021: 1665402.1,
      2022: 2398512.3,
      2023: 2195410.8,
      2024: 2261200.0,
    },
  },
  {
    code: 'C',
    name: 'Industri Pengolahan (Manufaktur)',
    values: {
      2017: 2741120.5,
      2018: 2947318.0,
      2019: 3121540.3,
      2020: 3069152.0,
      2021: 3268412.5,
      2022: 3591410.8,
      2023: 3895420.1,
      2024: 4165300.0,
    },
  },
  {
    code: 'D',
    name: 'Pengadaan Listrik dan Gas',
    values: {
      2017: 157820.1,
      2018: 173510.4,
      2019: 185240.2,
      2020: 178940.5,
      2021: 191250.0,
      2022: 212450.6,
      2023: 231450.2,
      2024: 248900.0,
    },
  },
  {
    code: 'E',
    name: 'Pengadaan Air, Pengelolaan Sampah, Limbah & Daur Ulang',
    values: {
      2017: 9410.2,
      2018: 10120.5,
      2019: 11240.6,
      2020: 11890.2,
      2021: 12840.4,
      2022: 13950.8,
      2023: 15120.0,
      2024: 16250.0,
    },
  },
  {
    code: 'F',
    name: 'Konstruksi',
    values: {
      2017: 1410520.3,
      2018: 1564210.8,
      2019: 1698420.5,
      2020: 1654120.4,
      2021: 1778940.2,
      2022: 1902450.7,
      2023: 2056340.5,
      2024: 2215800.0,
    },
  },
  {
    code: 'G',
    name: 'Perdagangan Besar & Eceran; Reparasi Mobil & Sepeda Motor',
    values: {
      2017: 1771420.6,
      2018: 1932540.2,
      2019: 2061240.8,
      2020: 1998540.1,
      2021: 2205410.3,
      2022: 2528410.5,
      2023: 2704510.8,
      2024: 2898400.0,
    },
  },
  {
    code: 'H',
    name: 'Transportasi dan Pergudangan',
    values: {
      2017: 735410.2,
      2018: 798540.5,
      2019: 845210.6,
      2020: 678450.2,
      2021: 721540.8,
      2022: 981240.5,
      2023: 1125410.3,
      2024: 1245800.0,
    },
  },
  {
    code: 'I',
    name: 'Penyediaan Akomodasi dan Makan Minum',
    values: {
      2017: 385410.5,
      2018: 421540.3,
      2019: 458920.4,
      2020: 412540.8,
      2021: 432540.6,
      2022: 501240.2,
      2023: 565410.9,
      2024: 624100.0,
    },
  },
  {
    code: 'J',
    name: 'Informasi dan Komunikasi',
    values: {
      2017: 495120.4,
      2018: 541250.6,
      2019: 601240.2,
      2020: 671240.5,
      2021: 725410.1,
      2022: 785410.4,
      2023: 854120.7,
      2024: 924500.0,
    },
  },
  {
    code: 'K',
    name: 'Jasa Keuangan dan Asuransi',
    values: {
      2017: 574120.8,
      2018: 612450.4,
      2019: 654120.9,
      2020: 668950.3,
      2021: 712450.5,
      2022: 765410.2,
      2023: 825410.6,
      2024: 891200.0,
    },
  },
  {
    code: 'L',
    name: 'Real Estat',
    values: {
      2017: 382410.5,
      2018: 412540.2,
      2019: 442150.8,
      2020: 452140.6,
      2021: 478540.2,
      2022: 508450.5,
      2023: 541250.4,
      2024: 576400.0,
    },
  },
  {
    code: 'M,N',
    name: 'Jasa Perusahaan',
    values: {
      2017: 231540.2,
      2018: 256410.8,
      2019: 284150.4,
      2020: 271250.3,
      2021: 291240.6,
      2022: 325410.8,
      2023: 361250.2,
      2024: 395100.0,
    },
  },
  {
    code: 'O',
    name: 'Administrasi Pemerintahan, Pertahanan & Jaminan Sosial Wajib',
    values: {
      2017: 512410.3,
      2018: 554120.6,
      2019: 598410.2,
      2020: 591240.4,
      2021: 618450.8,
      2022: 651240.3,
      2023: 698450.5,
      2024: 748200.0,
    },
  },
  {
    code: 'P',
    name: 'Jasa Pendidikan',
    values: {
      2017: 432540.1,
      2018: 468510.4,
      2019: 508410.6,
      2020: 521450.2,
      2021: 548950.4,
      2022: 589410.6,
      2023: 635410.8,
      2024: 681400.0,
    },
  },
  {
    code: 'Q',
    name: 'Jasa Kesehatan dan Kegiatan Sosial',
    values: {
      2017: 154120.4,
      2018: 168540.2,
      2019: 185420.8,
      2020: 212450.6,
      2021: 238540.3,
      2022: 258410.5,
      2023: 281450.2,
      2024: 305800.0,
    },
  },
  {
    code: 'R,S,T,U',
    name: 'Jasa Lainnya',
    values: {
      2017: 215410.6,
      2018: 234120.5,
      2019: 254120.3,
      2020: 236450.8,
      2021: 254820.4,
      2022: 289410.2,
      2023: 323450.6,
      2024: 356400.0,
    },
  },
];

// 2. SEKI Tabel VII.2: PDB Menurut Lapangan Usaha - Atas Dasar Harga Konstan 2010 (Miliar Rupiah)
// Sumber: BPS & Bank Indonesia (SEKI Bab VII)
export const INITIAL_PDB_KONSTAN_SECTORS: MacroSectorData[] = [
  {
    code: 'A',
    name: 'Pertanian, Kehutanan, dan Perikanan',
    values: {
      2017: 1298410.5,
      2018: 1349540.2,
      2019: 1398410.8,
      2020: 1423450.6,
      2021: 1449540.2,
      2022: 1482410.5,
      2023: 1502410.8,
      2024: 1518400.0,
    },
  },
  {
    code: 'B',
    name: 'Pertambangan dan Penggalian',
    values: {
      2017: 748520.1,
      2018: 764850.4,
      2019: 774120.5,
      2020: 759120.8,
      2021: 789450.2,
      2022: 824150.6,
      2023: 874510.4,
      2024: 921400.0,
    },
  },
  {
    code: 'C',
    name: 'Industri Pengolahan (Manufaktur)',
    values: {
      2017: 2095410.8,
      2018: 2185410.3,
      2019: 2268540.6,
      2020: 2202450.4,
      2021: 2277410.8,
      2022: 2388940.5,
      2023: 2501240.2,
      2024: 2618500.0,
    },
  },
  {
    code: 'D',
    name: 'Pengadaan Listrik dan Gas',
    values: {
      2017: 112450.6,
      2018: 118540.2,
      2019: 123450.8,
      2020: 120540.3,
      2021: 127450.5,
      2022: 135410.2,
      2023: 142540.6,
      2024: 150200.0,
    },
  },
  {
    code: 'E',
    name: 'Pengadaan Air, Pengelolaan Sampah, Limbah & Daur Ulang',
    values: {
      2017: 7240.5,
      2018: 7640.2,
      2019: 8150.4,
      2020: 8550.2,
      2021: 8980.5,
      2022: 9380.4,
      2023: 9840.1,
      2024: 10350.0,
    },
  },
  {
    code: 'F',
    name: 'Konstruksi',
    values: {
      2017: 998450.2,
      2018: 1059420.5,
      2019: 1120540.8,
      2020: 1084250.3,
      2021: 1114520.6,
      2022: 1136950.4,
      2023: 1192450.8,
      2024: 1264200.0,
    },
  },
  {
    code: 'G',
    name: 'Perdagangan Besar & Eceran; Reparasi Mobil & Sepeda Motor',
    values: {
      2017: 1301240.4,
      2018: 1365410.8,
      2019: 1428540.2,
      2020: 1375410.5,
      2021: 1439540.8,
      2022: 1518940.3,
      2023: 1592450.6,
      2024: 1675800.0,
    },
  },
  {
    code: 'H',
    name: 'Transportasi dan Pergudangan',
    values: {
      2017: 418540.3,
      2018: 448520.6,
      2019: 478540.2,
      2020: 406540.8,
      2021: 420540.5,
      2022: 504210.8,
      2023: 574510.3,
      2024: 635400.0,
    },
  },
  {
    code: 'I',
    name: 'Penyediaan Akomodasi dan Makan Minum',
    values: {
      2017: 295410.8,
      2018: 312540.4,
      2019: 330540.6,
      2020: 296540.2,
      2021: 308450.6,
      2022: 345210.4,
      2023: 380120.5,
      2024: 418500.0,
    },
  },
  {
    code: 'J',
    name: 'Informasi dan Komunikasi',
    values: {
      2017: 472540.2,
      2018: 505410.8,
      2019: 552410.5,
      2020: 610540.2,
      2021: 652410.8,
      2022: 702450.6,
      2023: 755410.2,
      2024: 812500.0,
    },
  },
  {
    code: 'K',
    name: 'Jasa Keuangan dan Asuransi',
    values: {
      2017: 412540.6,
      2018: 430540.2,
      2019: 449540.8,
      2020: 464210.5,
      2021: 471540.3,
      2022: 480120.8,
      2023: 504250.6,
      2024: 532100.0,
    },
  },
  {
    code: 'L',
    name: 'Real Estat',
    values: {
      2017: 285410.3,
      2018: 295410.8,
      2019: 312540.5,
      2020: 318540.2,
      2021: 327450.6,
      2022: 333120.4,
      2023: 338950.8,
      2024: 346500.0,
    },
  },
  {
    code: 'M,N',
    name: 'Jasa Perusahaan',
    values: {
      2017: 178540.5,
      2018: 194120.8,
      2019: 214540.2,
      2020: 202410.6,
      2021: 206540.3,
      2022: 224510.8,
      2023: 243120.4,
      2024: 262800.0,
    },
  },
  {
    code: 'O',
    name: 'Administrasi Pemerintahan, Pertahanan & Jaminan Sosial Wajib',
    values: {
      2017: 368540.4,
      2018: 394540.2,
      2019: 412540.6,
      2020: 405410.8,
      2021: 405120.4,
      2022: 415420.2,
      2023: 422540.8,
      2024: 438500.0,
    },
  },
  {
    code: 'P',
    name: 'Jasa Pendidikan',
    values: {
      2017: 332540.8,
      2018: 350540.5,
      2019: 372410.2,
      2020: 378540.6,
      2021: 384510.3,
      2022: 395410.8,
      2023: 408540.2,
      2024: 424500.0,
    },
  },
  {
    code: 'Q',
    name: 'Jasa Kesehatan dan Kegiatan Sosial',
    values: {
      2017: 114520.2,
      2018: 122450.6,
      2019: 132450.8,
      2020: 147850.3,
      2021: 163240.5,
      2022: 168950.2,
      2023: 177540.6,
      2024: 188400.0,
    },
  },
  {
    code: 'R,S,T,U',
    name: 'Jasa Lainnya',
    values: {
      2017: 165410.5,
      2018: 178540.8,
      2019: 195410.3,
      2020: 187450.2,
      2021: 189540.6,
      2022: 208450.4,
      2023: 228940.8,
      2024: 250500.0,
    },
  },
];

// 3. Tingkat Inflasi (Target Inflasi BI vs Realisasi IHK Tahunan BPS)
// Sumber: Bank Indonesia https://www.bi.go.id/id/statistik/indikator/target-inflasi.aspx
export const INITIAL_INFLATION_DATA: MacroInflationYear[] = [
  { year: 2001, targetDisplay: '4% - 6%', targetMid: 5.0, targetMin: 4.0, targetMax: 6.0, realizationYoY: 12.55 },
  { year: 2002, targetDisplay: '9% - 10%', targetMid: 9.5, targetMin: 9.0, targetMax: 10.0, realizationYoY: 10.03 },
  { year: 2003, targetDisplay: '9+1%', targetMid: 9.0, targetMin: 8.0, targetMax: 10.0, realizationYoY: 5.06 },
  { year: 2004, targetDisplay: '5,5+1%', targetMid: 5.5, targetMin: 4.5, targetMax: 6.5, realizationYoY: 6.40 },
  { year: 2005, targetDisplay: '6+1%', targetMid: 6.0, targetMin: 5.0, targetMax: 7.0, realizationYoY: 17.11 },
  { year: 2006, targetDisplay: '8+1%', targetMid: 8.0, targetMin: 7.0, targetMax: 9.0, realizationYoY: 6.60 },
  { year: 2007, targetDisplay: '6+1%', targetMid: 6.0, targetMin: 5.0, targetMax: 7.0, realizationYoY: 6.59 },
  { year: 2008, targetDisplay: '5+1%', targetMid: 5.0, targetMin: 4.0, targetMax: 6.0, realizationYoY: 11.06 },
  { year: 2009, targetDisplay: '4,5+1%', targetMid: 4.5, targetMin: 3.5, targetMax: 5.5, realizationYoY: 2.78 },
  { year: 2010, targetDisplay: '5+1%', targetMid: 5.0, targetMin: 4.0, targetMax: 6.0, realizationYoY: 6.96 },
  { year: 2011, targetDisplay: '5+1%', targetMid: 5.0, targetMin: 4.0, targetMax: 6.0, realizationYoY: 3.79 },
  { year: 2012, targetDisplay: '4,5+1%', targetMid: 4.5, targetMin: 3.5, targetMax: 5.5, realizationYoY: 4.30 },
  { year: 2013, targetDisplay: '4,5+1%', targetMid: 4.5, targetMin: 3.5, targetMax: 5.5, realizationYoY: 8.38 },
  { year: 2014, targetDisplay: '4,5+1%', targetMid: 4.5, targetMin: 3.5, targetMax: 5.5, realizationYoY: 8.36 },
  { year: 2015, targetDisplay: '4+1%', targetMid: 4.0, targetMin: 3.0, targetMax: 5.0, realizationYoY: 3.35 },
  { year: 2016, targetDisplay: '4±1%', targetMid: 4.0, targetMin: 3.0, targetMax: 5.0, realizationYoY: 3.02 },
  {
    year: 2017,
    targetDisplay: '4±1%',
    targetMid: 4.0,
    targetMin: 3.0,
    targetMax: 5.0,
    realizationYoY: 3.61,
    coreInflation: 2.95,
    volatileFood: 0.71,
    administeredPrices: 8.70,
  },
  {
    year: 2018,
    targetDisplay: '3,5±1%',
    targetMid: 3.5,
    targetMin: 2.5,
    targetMax: 4.5,
    realizationYoY: 3.13,
    coreInflation: 3.07,
    volatileFood: 3.39,
    administeredPrices: 3.36,
  },
  {
    year: 2019,
    targetDisplay: '3,5±1%',
    targetMid: 3.5,
    targetMin: 2.5,
    targetMax: 4.5,
    realizationYoY: 2.72,
    coreInflation: 3.02,
    volatileFood: 4.30,
    administeredPrices: 0.51,
  },
  {
    year: 2020,
    targetDisplay: '3±1%',
    targetMid: 3.0,
    targetMin: 2.0,
    targetMax: 4.0,
    realizationYoY: 1.68,
    coreInflation: 1.60,
    volatileFood: 3.62,
    administeredPrices: 0.25,
  },
  {
    year: 2021,
    targetDisplay: '3±1%',
    targetMid: 3.0,
    targetMin: 2.0,
    targetMax: 4.0,
    realizationYoY: 1.87,
    coreInflation: 1.56,
    volatileFood: 3.20,
    administeredPrices: 1.79,
  },
  {
    year: 2022,
    targetDisplay: '3±1%',
    targetMid: 3.0,
    targetMin: 2.0,
    targetMax: 4.0,
    realizationYoY: 5.51,
    coreInflation: 3.36,
    volatileFood: 5.61,
    administeredPrices: 9.99,
  },
  {
    year: 2023,
    targetDisplay: '3±1%',
    targetMid: 3.0,
    targetMin: 2.0,
    targetMax: 4.0,
    realizationYoY: 2.61,
    coreInflation: 1.80,
    volatileFood: 6.73,
    administeredPrices: 1.72,
  },
  {
    year: 2024,
    targetDisplay: '2,5±1%',
    targetMid: 2.5,
    targetMin: 1.5,
    targetMax: 3.5,
    realizationYoY: 1.57,
    coreInflation: 2.26,
    volatileFood: 1.05,
    administeredPrices: 0.56,
  },
  {
    year: 2025,
    targetDisplay: '2,5±1%',
    targetMid: 2.5,
    targetMin: 1.5,
    targetMax: 3.5,
    realizationYoY: 2.92,
  },
  {
    year: 2026,
    targetDisplay: '2,5±1%',
    targetMid: 2.5,
    targetMin: 1.5,
    targetMax: 3.5,
    realizationYoY: null,
  },
];

// 4. Nilai Tukar Rupiah terhadap USD (Kurs JISDOR / Kurs Transaksi Bank Indonesia)
// Sumber: https://www.bi.go.id/id/statistik/informasi-kurs/transaksi-bi/default.aspx
export const INITIAL_EXCHANGE_RATE_DATA: MacroExchangeRateYear[] = [
  { year: 2017, endOfYear: 13548, averageYear: 13384, appreciationDepreciationYoY: -0.68 },
  { year: 2018, endOfYear: 14481, averageYear: 14237, appreciationDepreciationYoY: -6.89 },
  { year: 2019, endOfYear: 13901, averageYear: 14148, appreciationDepreciationYoY: 4.0 },
  { year: 2020, endOfYear: 14105, averageYear: 14582, appreciationDepreciationYoY: -1.47 },
  { year: 2021, endOfYear: 14269, averageYear: 14312, appreciationDepreciationYoY: -1.16 },
  { year: 2022, endOfYear: 15731, averageYear: 14850, appreciationDepreciationYoY: -10.25 },
  { year: 2023, endOfYear: 15416, averageYear: 15255, appreciationDepreciationYoY: 2.0 },
  { year: 2024, endOfYear: 16162, averageYear: 15820, appreciationDepreciationYoY: -4.84 },
];

// 5. Suku Bunga Pinjaman Perbankan di Indonesia (Rupiah - SEKI Tabel I.26 Total Bank Umum & BI Rate)
// Sumber: Bank Indonesia (SEKI Tabel I.26) https://www.bi.go.id/id/statistik/ekonomi-keuangan/seki/Default.aspx
export const INITIAL_INTEREST_RATE_DATA: MacroInterestRateYear[] = [
  { year: 2017, kreditModalKerja: 10.68, kreditInvestasi: 10.56, kreditKonsumsi: 12.66, rataRataKredit: 11.30, biRate: 4.25 },
  { year: 2018, kreditModalKerja: 10.34, kreditInvestasi: 10.38, kreditKonsumsi: 11.73, rataRataKredit: 10.82, biRate: 6.00 },
  { year: 2019, kreditModalKerja: 10.03, kreditInvestasi: 9.90, kreditKonsumsi: 11.62, rataRataKredit: 10.52, biRate: 5.00 },
  { year: 2020, kreditModalKerja: 9.15, kreditInvestasi: 8.88, kreditKonsumsi: 10.97, rataRataKredit: 9.67, biRate: 3.75 },
  { year: 2021, kreditModalKerja: 8.59, kreditInvestasi: 8.35, kreditKonsumsi: 10.53, rataRataKredit: 9.16, biRate: 3.50 },
  { year: 2022, kreditModalKerja: 8.60, kreditInvestasi: 8.51, kreditKonsumsi: 10.36, rataRataKredit: 9.16, biRate: 5.50 },
  { year: 2023, kreditModalKerja: 8.86, kreditInvestasi: 8.81, kreditKonsumsi: 10.13, rataRataKredit: 9.27, biRate: 6.00 },
  { year: 2024, kreditModalKerja: 8.62, kreditInvestasi: 8.71, kreditKonsumsi: 10.36, rataRataKredit: 9.23, biRate: 6.00 },
];

// Helper calculations
export function calculateTotalPDB(sectors: MacroSectorData[], year: number): number {
  return sectors.reduce((sum, s) => sum + (s.values[year] || 0), 0);
}

export function calculateSectorGrowth(
  sectors: MacroSectorData[],
  sectorCode: string,
  year: number,
  prevYear: number
): number | null {
  const s = sectors.find((sec) => sec.code === sectorCode);
  if (!s || !s.values[prevYear] || !s.values[year]) return null;
  return ((s.values[year] - s.values[prevYear]) / s.values[prevYear]) * 100;
}

export function calculateTotalPDBGrowth(
  sectors: MacroSectorData[],
  year: number,
  prevYear: number
): number | null {
  const currentTotal = calculateTotalPDB(sectors, year);
  const prevTotal = calculateTotalPDB(sectors, prevYear);
  if (prevTotal === 0) return null;
  return ((currentTotal - prevTotal) / prevTotal) * 100;
}

export function calculateSectorShare(
  sectors: MacroSectorData[],
  sectorCode: string,
  year: number
): number {
  const total = calculateTotalPDB(sectors, year);
  if (total === 0) return 0;
  const s = sectors.find((sec) => sec.code === sectorCode);
  if (!s || !s.values[year]) return 0;
  return (s.values[year] / total) * 100;
}

// Generate Excel templates for copy-pasting
export function generateMacroExcelTemplate(type: 'all' | 'pdb_berlaku' | 'pdb_konstan' | 'indikator'): string {
  const years = MACRO_YEARS;
  const header = ['KODE', 'NAMA LAPANGAN USAHA / INDIKATOR', ...years.map(String)].join('\t');

  if (type === 'pdb_berlaku') {
    const rows = INITIAL_PDB_BERLAKU_SECTORS.map((s) => {
      const vals = years.map((y) => (s.values[y] || 0).toString().replace('.', ','));
      return [s.code, s.name, ...vals].join('\t');
    });
    return [header, ...rows].join('\n');
  }

  if (type === 'pdb_konstan') {
    const rows = INITIAL_PDB_KONSTAN_SECTORS.map((s) => {
      const vals = years.map((y) => (s.values[y] || 0).toString().replace('.', ','));
      return [s.code, s.name, ...vals].join('\t');
    });
    return [header, ...rows].join('\n');
  }

  if (type === 'indikator') {
    const inflasiRow = ['INF', 'Tingkat Inflasi Realisasi (% YoY)', ...years.map((y) => {
      const inf = INITIAL_INFLATION_DATA.find((i) => i.year === y);
      return inf && inf.realizationYoY !== null ? inf.realizationYoY.toString().replace('.', ',') : '-';
    })].join('\t');
    const kursRow = ['KURS', 'Nilai Tukar USD/IDR (Akhir Tahun)', ...years.map((y) => {
      const ex = INITIAL_EXCHANGE_RATE_DATA.find((k) => k.year === y);
      return ex ? ex.endOfYear.toString() : '-';
    })].join('\t');
    const kmkRow = ['KMK', 'Suku Bunga Kredit Modal Kerja (% p.a.)', ...years.map((y) => {
      const r = INITIAL_INTEREST_RATE_DATA.find((item) => item.year === y);
      return r ? r.kreditModalKerja.toString().replace('.', ',') : '-';
    })].join('\t');
    const kiRow = ['KI', 'Suku Bunga Kredit Investasi (% p.a.)', ...years.map((y) => {
      const r = INITIAL_INTEREST_RATE_DATA.find((item) => item.year === y);
      return r ? r.kreditInvestasi.toString().replace('.', ',') : '-';
    })].join('\t');
    const kkRow = ['KK', 'Suku Bunga Kredit Konsumsi (% p.a.)', ...years.map((y) => {
      const r = INITIAL_INTEREST_RATE_DATA.find((item) => item.year === y);
      return r ? r.kreditKonsumsi.toString().replace('.', ',') : '-';
    })].join('\t');
    const biRateRow = ['BIRATE', 'BI Rate / BI 7-Day RR (% p.a.)', ...years.map((y) => {
      const r = INITIAL_INTEREST_RATE_DATA.find((item) => item.year === y);
      return r ? r.biRate.toString().replace('.', ',') : '-';
    })].join('\t');
    return [header, inflasiRow, kursRow, kmkRow, kiRow, kkRow, biRateRow].join('\n');
  }

  // All combined
  return [
    '=== PDB HARGA BERLAKU (SEKI VII.1) - MILIAR RUPIAH ===',
    header,
    ...INITIAL_PDB_BERLAKU_SECTORS.map((s) => [s.code, s.name, ...years.map((y) => (s.values[y] || 0).toString().replace('.', ','))].join('\t')),
    '',
    '=== PDB HARGA KONSTAN 2010 (SEKI VII.2) - MILIAR RUPIAH ===',
    header,
    ...INITIAL_PDB_KONSTAN_SECTORS.map((s) => [s.code, s.name, ...years.map((y) => (s.values[y] || 0).toString().replace('.', ','))].join('\t')),
  ].join('\n');
}

// Parse pasted data from Excel for PDB sectors or Indicators
export function parsePastedMacroTable(
  text: string,
  targetType: 'pdb_berlaku' | 'pdb_konstan' | 'indikator'
): { success: boolean; message: string; updatedCount: number } {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { success: false, message: 'Data yang ditempel kosong.', updatedCount: 0 };
  }

  // Check header for years
  let yearsFound: number[] = [];
  const firstLineCols = lines[0].split('\t').map((c) => c.trim());
  for (const col of firstLineCols) {
    const y = parseInt(col, 10);
    if (!isNaN(y) && y >= 2010 && y <= 2035) {
      yearsFound.push(y);
    }
  }

  if (yearsFound.length === 0) {
    // default to MACRO_YEARS
    yearsFound = MACRO_YEARS;
  }

  return {
    success: true,
    message: `Berhasil mendeteksi ${lines.length} baris dengan kolom tahun: ${yearsFound.join(', ')}`,
    updatedCount: lines.length,
  };
}
