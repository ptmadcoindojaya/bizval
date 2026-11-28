export type AgentStageId = 1 | 2 | 3 | 4 | 5 | 6;

export type CheckpointStatus = 'pending' | 'needs_review' | 'approved' | 'revision_requested';

export interface AgentFinding {
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
}

export interface ToolExecutionTrace {
  toolId: string;
  toolName: string;
  executedAt: string;
  durationMs: number;
  status: 'success' | 'warning' | 'error';
  summary: string;
}

export interface StageAgentReview {
  stageId: AgentStageId;
  executedAt: string;
  executedByUsername: string;
  toolTrace: ToolExecutionTrace[];
  executiveSummary: string;
  findings: AgentFinding[];
  checkpointQuestions: string[];
  recommendedNextAction: string;
  narrativeDraft: string;
  status: CheckpointStatus;
  approvedAt?: string;
  approvedByName?: string;
  userApprovalNote?: string;
}

export interface AgentChatMessage {
  id: string;
  stageId: AgentStageId;
  role: 'user' | 'agent' | 'system';
  content: string;
  timestamp: string;
  authorName?: string;
}

export interface StageDefinition {
  id: AgentStageId;
  shortLabel: string;
  title: string;
  subtitle: string;
  deterministicToolName: string;
  llmRoleSummary: string;
}

export const STAGE_DEFINITIONS: StageDefinition[] = [
  {
    id: 1,
    shortLabel: 'Lampiran 8A',
    title: 'Parsing Lampiran 8A & Pemeriksaan Awal',
    subtitle: 'Ekstraksi copy-paste Excel SPT Tahunan (3–5 tahun), neraca, laba rugi, grafik, dan deteksi anomali.',
    deterministicToolName: 'excelParser.parseAndAudit8A',
    llmRoleSummary: 'Memeriksa kelengkapan akun, kewajaran rasio historis, dan anomali laporan keuangan.',
  },
  {
    id: 2,
    shortLabel: 'Makro & KLU',
    title: 'Analisis Makroekonomi & KLU',
    subtitle: 'Pemetaan indikator makro berdasarkan kode KLU tahun penilaian dan korelasi kinerja historis.',
    deterministicToolName: 'macroKluRegistry.computeBenchmark',
    llmRoleSummary: 'Mengaitkan tren makro/sektoral KLU dengan kinerja historis Wajib Pajak.',
  },
  {
    id: 3,
    shortLabel: 'Pro-Forma',
    title: 'Proyeksi Laba Rugi & Neraca Pro-Forma',
    subtitle: 'Model proyeksi 5 tahun pendapatan, laba rugi, neraca seimbang, dan FCFF beserta validasi asumsi.',
    deterministicToolName: 'proFormaEngine.buildProForma',
    llmRoleSummary: 'Menguji konsistensi asumsi pertumbuhan, margin, working capital, dan keseimbangan neraca.',
  },
  {
    id: 4,
    shortLabel: 'Valuasi',
    title: 'Proses Valuasi & Penyesuaian Nilai',
    subtitle: 'Kalkulasi DCF/WACC, Market Multiples, Adjusted NAV, rekonsiliasi bobot, serta DLOM/Control Premium.',
    deterministicToolName: 'valuationEngine.computeValuation',
    llmRoleSummary: 'Mengevaluasi kewajaran parameter WACC, pembobotan pendekatan, dan sensitivitas nilai wajar.',
  },
  {
    id: 5,
    shortLabel: 'Capital Gain & PPh',
    title: 'Capital Gain & Estimasi PPh',
    subtitle: 'Penghitungan potensi capital gain, selisih nilai wajar vs harga transaksi, dan estimasi PPh terutang.',
    deterministicToolName: 'taxCapitalGainEngine.computeTax',
    llmRoleSummary: 'Menjelaskan eksposur koreksi fiskal, dasar hukum PPh, dan risiko kewajaran transaksi afiliasi.',
  },
  {
    id: 6,
    shortLabel: 'Draf Laporan',
    title: 'Penyusunan Draf Laporan Penilaian',
    subtitle: 'Integrasi seluruh angka deterministik dan narasi penilaian menjadi dokumen laporan terpadu.',
    deterministicToolName: 'reportBuilder.assembleStructuredReport',
    llmRoleSummary: 'Menyusun narasi terpadu Bab I–VI dan daftar pemeriksaan kepatuhan laporan penilaian.',
  },
];
