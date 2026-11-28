export type JenisPerusahaan = 'Non Terbuka (Ttp)' | 'Terbuka (Tbk)';
export type SahamYangDinilai = 'Mayoritas' | 'Minoritas';
export type PengendalianSaham = 'Normal' | 'Tidak Mengendalikan' | 'Mengendalikan';

export interface DlomFactorOption {
  label: string;
  score: number;
  description?: string;
}

export interface DlomFactor {
  id: string;
  no: number;
  faktor: string;
  kondisiPerusahaan: string;
  options: DlomFactorOption[];
  selectedLabel: string;
  score: number;
}

export interface DlomBenchmarkLookup {
  kodeUrut: number; // 1 s.d. 8
  jenisPerusahaan: JenisPerusahaan;
  sahamYangDinilai: SahamYangDinilai;
  pengendalian: PengendalianSaham;
  kodeMnemonic: string; // misal 'TtpMnNorm'
  kodeGrid: string; // misal '1Ba'
  rangeDlomDisplay: string; // misal '30% - 50%' atau '20% >'
  rangeMinPct: number; // misal 30
  rangeMaxPct: number; // misal 50
  maxScore: number; // 10
  jenisDlom: string; // misal 'DLoM Perusahaan Tertutup Minoritas Normal'
  jenisDlocPc: string; // misal 'Pengendalian Perusahaan Tertutup Minoritas Normal'
  rangeDlocPcDisplay: string; // misal '30% - 70%' atau '20% - 35%'
  rangeDlocMinPct: number;
  rangeDlocMaxPct: number;
  deskripsi: string;
}

export interface DlomCalculationResult {
  benchmark: DlomBenchmarkLookup;
  jenisDlom: string;
  rangeMinPct: number;
  rangeMaxPct: number;
  maxScore: number;
  totalScore: number;
  proporsiTambahanPct: number; // (totalScore / maxScore) * (rangeMaxPct - rangeMinPct)
  nilaiDlomFinalPct: number; // rangeMinPct + proporsiTambahanPct
  justifikasiPenilai: string;
}
