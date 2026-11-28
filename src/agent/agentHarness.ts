import {
  AgentFinding,
  AgentStageId,
  STAGE_DEFINITIONS,
  StageAgentReview,
} from '../types/agent';
import { SessionMetadata } from '../types/auth';
import { ReportSection, ValuationProject } from '../types/valuation';
import { appendActivityLog } from '../storage/localAuthStore';
import {
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../data/pmk79Pasal5Data';
import { executeDeterministicStageTool } from './toolRegistry';

function buildPmk79Context(project: ValuationProject) {
  const jenisNilai = getPmk79JenisNilaiByCode(project.metadata.pmk79JenisNilaiCode);
  const penggunaanHasil = getPmk79PenggunaanHasilByCode(project.metadata.pmk79PenggunaanHasilCode);
  return {
    jenisNilaiCode: jenisNilai.code,
    jenisNilaiShortTitle: jenisNilai.shortTitle,
    jenisNilaiOfficialText: jenisNilai.officialText,
    penggunaanHasilCode: penggunaanHasil.code,
    penggunaanHasilShortTitle: penggunaanHasil.shortTitle,
    penggunaanHasilOfficialText: penggunaanHasil.officialText,
  };
}

interface StageReviewApiResponse {
  ok?: boolean;
  error?: string;
  result?: {
    executiveSummary: string;
    findings: AgentFinding[];
    checkpointQuestions: string[];
    recommendedNextAction: string;
    narrativeDraft: string;
  };
}

interface ReportDraftApiResponse {
  ok?: boolean;
  error?: string;
  result?: {
    executiveSummary: string;
    sections: ReportSection[];
    complianceNotes: string[];
  };
}

interface FollowUpApiResponse {
  ok?: boolean;
  error?: string;
  answer?: string;
}

/**
 * Client-side Agent Harness Orchestrator:
 * Step 1: Runs deterministic local tool(s) in the browser.
 * Step 2: Sends verified numeric output + checkpoint context to LLM reasoning layer (/api/agent/reason).
 * Step 3: Returns a structured StageAgentReview paused at `needs_review` for Human-in-the-Loop Checkpoint confirmation.
 */
export async function runStageAgentReview(params: {
  stageId: AgentStageId;
  project: ValuationProject;
  session: SessionMetadata;
  existingReviews: Partial<Record<AgentStageId, StageAgentReview>>;
  userNote?: string;
}): Promise<StageAgentReview> {
  const { stageId, project, session, existingReviews, userNote } = params;
  const stageDef = STAGE_DEFINITIONS.find((s) => s.id === stageId)!;

  // 1. Run deterministic local tool first (100% browser-side)
  const { trace, deterministicPayload } = executeDeterministicStageTool(stageId, project);

  appendActivityLog({
    category: 'stage_tool',
    stageId,
    action: `Eksekusi Tool Deterministik Tahap ${stageId}`,
    details: trace.map((t) => `${t.toolName}: ${t.summary}`).join(' | '),
    sessionOverride: session,
  });

  // Collect previous checkpoints for cross-stage continuity
  const previousCheckpoints = ([1, 2, 3, 4, 5, 6] as AgentStageId[])
    .filter((id) => id < stageId && existingReviews[id])
    .map((id) => ({
      stageId: id,
      status: existingReviews[id]!.status,
      summary: existingReviews[id]!.executiveSummary,
      userApprovalNote: existingReviews[id]!.userApprovalNote,
    }));

  // 2. Call stateless LLM reasoning layer
  const response = await fetch('/api/agent/reason', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'stage_review',
      stageId,
      stageTitle: stageDef.title,
      companyName: project.metadata.companyName,
      valuationYear: project.metadata.valuationYear,
      macroReferenceYear: project.metadata.lastSptYear,
      kluCode: project.metadata.kluCode,
      pmk79Context: buildPmk79Context(project),
      deterministicOutput: deterministicPayload,
      userNote,
      previousCheckpoints,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as StageReviewApiResponse;

  if (!response.ok || !data.ok || !data.result) {
    throw new Error(
      data.error || `Gagal menjalankan penalaran AI Agent (HTTP ${response.status}).`
    );
  }

  const normalizedFindings: AgentFinding[] = (data.result.findings ?? []).map((f) => ({
    severity:
      f.severity === 'critical' || f.severity === 'warning' || f.severity === 'info'
        ? f.severity
        : 'info',
    title: f.title,
    detail: f.detail,
  }));

  const review: StageAgentReview = {
    stageId,
    executedAt: new Date().toISOString(),
    executedByUsername: session.username,
    toolTrace: trace,
    executiveSummary: data.result.executiveSummary,
    findings: normalizedFindings,
    checkpointQuestions: data.result.checkpointQuestions ?? [],
    recommendedNextAction: data.result.recommendedNextAction,
    narrativeDraft: data.result.narrativeDraft,
    status: 'needs_review',
  };

  appendActivityLog({
    category: 'agent_run',
    stageId,
    action: `Analisis AI Agent Tahap ${stageId}`,
    details: `AI Agent menghasilkan ${normalizedFindings.length} temuan dan menunggu persetujuan Checkpoint penilai.`,
    sessionOverride: session,
  });

  return review;
}

/**
 * Generates an integrated AI-polished narrative draft across Bab I–VI using exact deterministic outputs.
 */
export async function runAiReportSynthesis(params: {
  project: ValuationProject;
  session: SessionMetadata;
  userNote?: string;
}): Promise<{
  executiveSummary: string;
  sections: ReportSection[];
  complianceNotes: string[];
}> {
  const { project, session, userNote } = params;
  const { deterministicPayload } = executeDeterministicStageTool(6, project);

  const response = await fetch('/api/agent/reason', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'report_draft',
      stageId: 6,
      stageTitle: 'Penyusunan Draf Laporan Penilaian Terpadu',
      companyName: project.metadata.companyName,
      valuationYear: project.metadata.valuationYear,
      macroReferenceYear: project.metadata.lastSptYear,
      kluCode: project.metadata.kluCode,
      pmk79Context: buildPmk79Context(project),
      deterministicOutput: deterministicPayload,
      userNote,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as ReportDraftApiResponse;
  if (!response.ok || !data.ok || !data.result) {
    throw new Error(data.error || `Gagal menyusun narasi laporan AI (HTTP ${response.status}).`);
  }

  appendActivityLog({
    category: 'agent_run',
    stageId: 6,
    action: 'Sintesis Draf Laporan AI (Bab I–VI)',
    details: `Menyusun ${data.result.sections.length} bab laporan penilaian berbasis angka deterministik.`,
    sessionOverride: session,
  });

  return data.result;
}

/**
 * Interactive follow-up question anchored to the current stage's deterministic output.
 */
export async function askStageAgentQuestion(params: {
  stageId: AgentStageId;
  project: ValuationProject;
  session: SessionMetadata;
  question: string;
}): Promise<string> {
  const { stageId, project, session, question } = params;
  const stageDef = STAGE_DEFINITIONS.find((s) => s.id === stageId)!;
  const { deterministicPayload } = executeDeterministicStageTool(stageId, project);

  const response = await fetch('/api/agent/reason', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'followup_qa',
      stageId,
      stageTitle: stageDef.title,
      companyName: project.metadata.companyName,
      valuationYear: project.metadata.valuationYear,
      macroReferenceYear: project.metadata.lastSptYear,
      kluCode: project.metadata.kluCode,
      pmk79Context: buildPmk79Context(project),
      deterministicOutput: deterministicPayload,
      question,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as FollowUpApiResponse;
  if (!response.ok || !data.ok || !data.answer) {
    throw new Error(data.error || `Gagal memperoleh jawaban AI Agent (HTTP ${response.status}).`);
  }

  appendActivityLog({
    category: 'agent_run',
    stageId,
    action: `Diskusi Review Tahap ${stageId}`,
    details: `Pertanyaan penilai: "${question.slice(0, 90)}"`,
    sessionOverride: session,
  });

  return data.answer;
}
