import { ComputedNeracaYear, NeracaYearData } from '../types/financial';
import {
  AnomalyCheckItem,
  ComputedYearMetrics,
  HistoricalYearRecord,
} from '../types/valuation';
import { computeNeracaYears } from './excelParser';

export function getScaleMultiplier(scale: 'satuan' | 'ribuan' | 'jutaan'): number {
  if (scale === 'jutaan') return 1_000_000;
  if (scale === 'ribuan') return 1_000;
  return 1;
}

export function computeHistoricalMetrics(years: HistoricalYearRecord[]): ComputedYearMetrics[] {
  const sorted = [...years].sort((a, b) => a.year - b.year);

  return sorted.map((rec, idx) => {
    const bs = rec.balanceSheet;
    const is = rec.incomeStatement;

    const totalAsetLancar =
      bs.kasDanSetaraKas + bs.piutangUsaha + bs.persediaan + bs.asetLancarLainnya;
    const totalAsetTidakLancar = bs.asetTetapNeto + bs.asetTidakLancarLainnya;
    const totalAset = totalAsetLancar + totalAsetTidakLancar;

    const totalLiabilitasPendek =
      bs.utangUsaha + bs.utangBankJangkaPendek + bs.liabilitasJangkaPendekLainnya;
    const totalLiabilitasPanjang =
      bs.utangBankJangkaPanjang + bs.liabilitasJangkaPanjangLainnya;
    const totalLiabilitas = totalLiabilitasPendek + totalLiabilitasPanjang;

    const totalEkuitas = bs.modalSaham + bs.saldoLaba + bs.komponenEkuitasLainnya;
    const totalLiabilitasDanEkuitas = totalLiabilitas + totalEkuitas;
    const balanceDiff = totalAset - totalLiabilitasDanEkuitas;
    const isBalanced = Math.abs(balanceDiff) <= Math.max(1000, totalAset * 0.0005);

    const totalUtangBerbunga = bs.utangBankJangkaPendek + bs.utangBankJangkaPanjang;

    const labaKotor = is.pendapatanUsaha - is.bebanPokokPenjualan;
    const ebit = labaKotor - is.bebanUsaha - is.penyusutanDanAmortisasi;
    const ebitda = ebit + is.penyusutanDanAmortisasi;
    const ebt = ebit - is.bebanBunga + is.pendapatanBebanLainNeto;
    const labaBersih = ebt - is.bebanPajakPenghasilan;

    const rev = is.pendapatanUsaha;
    const grossMarginPct = rev > 0 ? (labaKotor / rev) * 100 : 0;
    const ebitdaMarginPct = rev > 0 ? (ebitda / rev) * 100 : 0;
    const netMarginPct = rev > 0 ? (labaBersih / rev) * 100 : 0;
    const roePct = totalEkuitas > 0 ? (labaBersih / totalEkuitas) * 100 : 0;
    const roaPct = totalAset > 0 ? (labaBersih / totalAset) * 100 : 0;
    const currentRatio = totalLiabilitasPendek > 0 ? totalAsetLancar / totalLiabilitasPendek : 0;
    const debtToEquity = totalEkuitas > 0 ? totalLiabilitas / totalEkuitas : 0;

    let revenueGrowthPct: number | null = null;
    if (idx > 0 && sorted[idx - 1].incomeStatement.pendapatanUsaha > 0) {
      const prevRev = sorted[idx - 1].incomeStatement.pendapatanUsaha;
      revenueGrowthPct = ((rev - prevRev) / prevRev) * 100;
    }

    return {
      year: rec.year,
      totalAsetLancar,
      totalAsetTidakLancar,
      totalAset,
      totalLiabilitasPendek,
      totalLiabilitasPanjang,
      totalLiabilitas,
      totalEkuitas,
      totalLiabilitasDanEkuitas,
      balanceDiff,
      isBalanced,
      totalUtangBerbunga,
      labaKotor,
      ebitda,
      ebit,
      ebt,
      labaBersih,
      grossMarginPct,
      ebitdaMarginPct,
      netMarginPct,
      roePct,
      roaPct,
      currentRatio,
      debtToEquity,
      revenueGrowthPct,
    };
  });
}

export function runHistoricalAnomalyAudit(
  years: HistoricalYearRecord[],
  metrics: ComputedYearMetrics[],
  neracaYears?: NeracaYearData[]
): AnomalyCheckItem[] {
  const findings: AnomalyCheckItem[] = [];

  if (years.length === 0) {
    findings.push({
      id: 'no-data',
      severity: 'critical',
      code: 'DATA_EMPTY',
      title: 'Belum Ada Data Historis Lampiran 8A',
      message: 'Tempel data Excel Lampiran 8A (Multi-Tahun atau Transkrip 2-Kolom) untuk memulai audit historis.',
    });
    return findings;
  }

  if (years.length < 3) {
    findings.push({
      id: 'few-years',
      severity: 'warning',
      code: 'PERIOD_SHORT',
      title: 'Periode Historis Aktif Kurang dari 3 Tahun',
      message: `Saat ini tersedia ${years.length} tahun data aktif. Penilaian bisnis untuk tujuan pajak menyarankan 3–5 tahun historis.`,
    });
  }

  const computedNeracaMap = new Map<number, ComputedNeracaYear>();
  if (neracaYears && neracaYears.length > 0) {
    computeNeracaYears(neracaYears).forEach((cn) => computedNeracaMap.set(cn.year, cn));
  }

  metrics.forEach((m, idx) => {
    const rec = years[idx];
    const cn = computedNeracaMap.get(m.year);

    const balanced = cn ? cn.neracaSeimbang : m.isBalanced;
    const diff = cn ? cn.selisihNeraca : m.balanceDiff;

    if (!balanced) {
      findings.push({
        id: `bs-unbal-${m.year}`,
        year: m.year,
        severity: 'critical',
        code: 'BS_IMBALANCE',
        title: `Neraca 8A-6 Tidak Seimbang (${m.year})`,
        message: `Selisih Total Aktiva terhadap Kewajiban + Ekuitas sebesar Rp ${Math.round(diff).toLocaleString('id-ID')}. Periksa kelengkapan pos neraca dan akun kontra (Akumulasi Penyusutan / Penyisihan Piutang).`,
      });
    }

    if (m.totalEkuitas <= 0) {
      findings.push({
        id: `neg-eq-${m.year}`,
        year: m.year,
        severity: 'critical',
        code: 'NEG_EQUITY',
        title: `Ekuitas Negatif / Nihil (${m.year})`,
        message: 'Ekuitas bernilai negatif atau nol; perlu evaluasi kelangsungan usaha (going concern) dan pendekatan berbasis aset.',
      });
    }

    if (rec.incomeStatement.pendapatanUsaha <= 0) {
      findings.push({
        id: `no-rev-${m.year}`,
        year: m.year,
        severity: 'warning',
        code: 'MISSING_INCOME_STATEMENT',
        title: `Penjualan Bersih Nihil / Belum Diimpor (${m.year})`,
        message: 'Pos Laba Rugi (Penjualan Bersih) bernilai 0 pada tahun ini. Pastikan bagian II. Elemen Laporan Laba/Rugi ikut ditempel.',
      });
    }

    if (m.grossMarginPct < 0) {
      findings.push({
        id: `neg-gm-${m.year}`,
        year: m.year,
        severity: 'warning',
        code: 'NEG_GROSS_MARGIN',
        title: `Margin Laba Kotor Negatif (${m.year})`,
        message: `HPP melebihi Penjualan Bersih (Gross Margin ${m.grossMarginPct.toFixed(1)}%). Cek indikasi salah klasifikasi akun atau transfer pricing.`,
      });
    }

    if (m.revenueGrowthPct !== null && (m.revenueGrowthPct > 60 || m.revenueGrowthPct < -35)) {
      findings.push({
        id: `rev-vol-${m.year}`,
        year: m.year,
        severity: 'warning',
        code: 'REV_SPIKE',
        title: `Fluktuasi Pendapatan Signifikan (${m.year})`,
        message: `Pertumbuhan pendapatan YoY tercatat ${m.revenueGrowthPct.toFixed(1)}%. Perlu konfirmasi apakah dipicu ekspansi kapasitas, lonjakan kontrak, atau faktor one-off.`,
      });
    }

    if (m.ebt > 0) {
      const etr = (rec.incomeStatement.bebanPajakPenghasilan / m.ebt) * 100;
      if (etr < 12 || etr > 32) {
        findings.push({
          id: `etr-${m.year}`,
          year: m.year,
          severity: 'warning',
          code: 'ABNORMAL_ETR',
          title: `Tarif Pajak Efektif Menyimpang (${m.year})`,
          message: `ETR tercatat ${etr.toFixed(1)}% dibanding tarif PPh Badan standar 22%. Periksa koreksi fiskal, penghasilan PPh final, atau rekonsiliasi pajak.`,
        });
      }
    }

    if (cn) {
      const relatedPartyAssets = cn.piutangUsahaPihakIstimewa + cn.piutangLainPihakIstimewa;
      const relatedPartyLiab =
        cn.hutangUsahaPihakIstimewa + cn.hutangUsahaJangkaPanjangPihakIstimewa;
      if (relatedPartyAssets > 0 || relatedPartyLiab > 0) {
        findings.push({
          id: `tp-aff-${m.year}`,
          year: m.year,
          severity: 'info',
          code: 'RELATED_PARTY_EXPOSURE',
          title: `Eksposur Transaksi Hubungan Istimewa (${m.year})`,
          message: `Teridentifikasi Piutang Pihak Istimewa Rp ${Math.round(relatedPartyAssets).toLocaleString('id-ID')} dan Hutang Pihak Istimewa Rp ${Math.round(relatedPartyLiab).toLocaleString('id-ID')}. Relevan untuk pengujian kewajaran Pasal 18 ayat (3) UU PPh.`,
        });
      }
    }
  });

  if (findings.length === 0) {
    findings.push({
      id: 'all-clean',
      severity: 'info',
      code: 'AUDIT_PASSED',
      title: 'Pemeriksaan Kelengkapan & Keseimbangan 8A-6 Lolos',
      message: `Seluruh ${years.length} tahun historis aktif memiliki Neraca 8A-6 seimbang, data Laba Rugi terisi, dan tarif pajak efektif dalam koridor normal.`,
    });
  }

  return findings;
}
