import { DlomBenchmarkLookup } from './dlom';

export interface DlocFactorOption {
  label: string;
  score: number;
  description?: string;
}

export interface DlocFactor {
  id: string;
  no: number;
  faktor: string;
  hubunganPerusahaan: string;
  options: DlocFactorOption[];
  selectedLabel: string;
  score: number;
}

export interface DlocCalculationResult {
  benchmark: DlomBenchmarkLookup;
  jenisDloc: string;
  rangeMinPct: number; // e.g. 30
  rangeMaxPct: number; // e.g. 70
  maxScore: number; // 5
  totalScore: number; // 5
  proporsiRasio: number; // totalScore / maxScore (1.00)
  proporsiTambahanPct: number; // proporsiRasio * (rangeMaxPct - rangeMinPct)
  nilaiDlocFinalPct: number; // rangeMinPct + proporsiTambahanPct (70.00%)
  justifikasiPenilai: string;
}
