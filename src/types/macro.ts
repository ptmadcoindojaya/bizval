export interface MacroSectorData {
  code: string;
  name: string;
  values: Record<number, number>;
}

export interface MacroInflationYear {
  year: number;
  targetDisplay: string;
  targetMid: number;
  targetMin: number;
  targetMax: number;
  realizationYoY: number | null;
  coreInflation?: number;
  volatileFood?: number;
  administeredPrices?: number;
}

export interface MacroExchangeRateYear {
  year: number;
  endOfYear: number;
  averageYear: number;
  appreciationDepreciationYoY: number;
}

export interface MacroInterestRateYear {
  year: number;
  kreditModalKerja: number;
  kreditInvestasi: number;
  kreditKonsumsi: number;
  rataRataKredit: number;
  biRate: number;
}

export interface MacroEconomyDataset {
  pdbBerlaku: MacroSectorData[];
  pdbKonstan: MacroSectorData[];
  inflation: MacroInflationYear[];
  exchangeRates: MacroExchangeRateYear[];
  interestRates: MacroInterestRateYear[];
}

export type SekiI26ColKey =
  | '2017'
  | '2018'
  | '2019'
  | '2020'
  | '2021'
  | '2022'
  | '2023'
  | '2024'
  | '2025_Mar';

export interface SekiI26Row {
  no: number;
  nameId: string;
  nameEn: string;
  isGroupHeader: boolean;
  groupName: string;
  values?: Record<SekiI26ColKey, number>;
}

export interface SekiVII1Row {
  no: number;
  nameId: string;
  nameEn: string;
  level: number;
  isHeader?: boolean;
  isTotal?: boolean;
  values: Record<string, number>;
}
