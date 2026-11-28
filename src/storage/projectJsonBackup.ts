import { AgentChatMessage, AgentStageId, StageAgentReview } from '../types/agent';
import { SessionMetadata } from '../types/auth';
import { ValuationProject } from '../types/valuation';
import { generateId } from './crypto';
import { getDefaultKkpnAdminConfig, hydrateProject } from './localWorkspaceStore';

export const PROJECT_JSON_SCHEMA_ID = 'valuasipajak.business_valuation_backup' as const;
export const PROJECT_JSON_SCHEMA_VERSION = '2.0.0';

export interface ValuationProjectJsonBackup {
  schemaId: typeof PROJECT_JSON_SCHEMA_ID;
  schemaVersion: string;
  exportedAt: string;
  exportedBy?: {
    username: string;
    fullName: string;
    role: string;
  };
  appContext?: {
    activeSection: 'identity' | 'stage';
    activeStage: AgentStageId;
  };
  summary: {
    companyName: string;
    taxpayerName: string;
    valuationYear: number;
    lastSptYear: number;
    reportNumber: string;
  };
  project: ValuationProject;
  stageReviews?: Partial<Record<AgentStageId, StageAgentReview>>;
  chatMessages?: AgentChatMessage[];
}

export interface ParsedProjectJsonResult {
  project: ValuationProject;
  stageReviews?: Partial<Record<AgentStageId, StageAgentReview>>;
  chatMessages?: AgentChatMessage[];
  exportedAt?: string;
  schemaVersion: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepCloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Menghasilkan nama file `.json` yang bersih dan informatif, misalnya:
 * `Penilaian_Bisnis_PT_Nusantara_Maju_Sejahtera_2026.json`
 */
export function buildProjectJsonFilename(project: ValuationProject): string {
  const rawName =
    project.metadata.companyName?.trim() ||
    project.metadata.taxpayerName?.trim() ||
    'Objek_Penilaian';
  const sanitized = rawName
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
  const year =
    Number.isFinite(project.metadata.valuationYear) && project.metadata.valuationYear > 1900
      ? project.metadata.valuationYear
      : new Date().getFullYear();

  return `Penilaian_Bisnis_${sanitized || 'Objek_Penilaian'}_${year}.json`;
}

/**
 * Merakit snapshot JSON lengkap seluruh state kasus penilaian (Identitas WP + Tahap 1–6 + KKPn/LPn).
 */
export function createProjectJsonBackup(params: {
  project: ValuationProject;
  session?: SessionMetadata | null;
  stageReviews?: Partial<Record<AgentStageId, StageAgentReview>>;
  chatMessages?: AgentChatMessage[];
  activeSection?: 'identity' | 'stage';
  activeStage?: AgentStageId;
}): ValuationProjectJsonBackup {
  const { project, session, stageReviews, chatMessages, activeSection, activeStage } = params;
  const valYear = project.metadata.valuationYear || project.stage2.valuationYear || new Date().getFullYear();

  const resolvedProject: ValuationProject = deepCloneJson({
    ...project,
    stage6: {
      ...project.stage6,
      kkpnAdmin: {
        ...getDefaultKkpnAdminConfig(project.stage6.appraiserTeam || project.createdByName, valYear),
        ...(project.stage6.kkpnAdmin ?? {}),
      },
    },
  });

  return {
    schemaId: PROJECT_JSON_SCHEMA_ID,
    schemaVersion: PROJECT_JSON_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    exportedBy: session
      ? {
          username: session.username,
          fullName: session.fullName,
          role: session.role,
        }
      : undefined,
    appContext:
      activeSection && activeStage
        ? {
            activeSection,
            activeStage,
          }
        : undefined,
    summary: {
      companyName: resolvedProject.metadata.companyName || '-',
      taxpayerName: resolvedProject.metadata.taxpayerName || '-',
      valuationYear: resolvedProject.metadata.valuationYear,
      lastSptYear: resolvedProject.metadata.lastSptYear,
      reportNumber: resolvedProject.stage6.reportNumber || '-',
    },
    project: resolvedProject,
    stageReviews: stageReviews ? deepCloneJson(stageReviews) : undefined,
    chatMessages: chatMessages ? deepCloneJson(chatMessages) : undefined,
  };
}

/**
 * Mengunduh snapshot JSON ke perangkat lokal browser (100% client-side).
 */
export function downloadProjectJsonBackup(backup: ValuationProjectJsonBackup): string {
  const filename = buildProjectJsonFilename(backup.project);
  const serialized = JSON.stringify(backup, null, 2);
  const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

/**
 * Memvalidasi dan mengurai file JSON cadangan kasus penilaian.
 * Mendukung format amplop resmi (`ValuationProjectJsonBackup`) maupun objek `ValuationProject` langsung.
 */
export function parseProjectJsonBackup(rawText: string): ParsedProjectJsonResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('File JSON kosong. Pilih file cadangan penilaian yang valid.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Format file tidak valid: isi file bukan JSON yang dapat dibaca.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('Struktur JSON tidak valid: root dokumen harus berupa objek JSON.');
  }

  let candidateProject: unknown;
  let schemaVersion = '1.0.0-raw';
  let exportedAt: string | undefined;
  let stageReviews: Partial<Record<AgentStageId, StageAgentReview>> | undefined;
  let chatMessages: AgentChatMessage[] | undefined;

  if ('project' in parsed && isPlainObject(parsed.project)) {
    if (
      typeof parsed.schemaId === 'string' &&
      parsed.schemaId !== PROJECT_JSON_SCHEMA_ID
    ) {
      throw new Error(
        `File JSON berasal dari skema berbeda ("${parsed.schemaId}") dan tidak kompatibel dengan aplikasi ini.`
      );
    }
    candidateProject = parsed.project;
    schemaVersion =
      typeof parsed.schemaVersion === 'string' ? parsed.schemaVersion : PROJECT_JSON_SCHEMA_VERSION;
    exportedAt = typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined;
    if (isPlainObject(parsed.stageReviews)) {
      stageReviews = deepCloneJson(
        parsed.stageReviews as Partial<Record<AgentStageId, StageAgentReview>>
      );
    }
    if (Array.isArray(parsed.chatMessages)) {
      chatMessages = deepCloneJson(parsed.chatMessages as AgentChatMessage[]);
    }
  } else {
    candidateProject = parsed;
  }

  if (!isPlainObject(candidateProject)) {
    throw new Error('Objek proyek penilaian tidak ditemukan di dalam file JSON.');
  }

  const metadata = candidateProject.metadata;
  const stage1 = candidateProject.stage1;
  const stage2 = candidateProject.stage2;
  const stage3 = candidateProject.stage3;
  const stage4 = candidateProject.stage4;
  const stage5 = candidateProject.stage5;
  const stage6 = candidateProject.stage6;

  if (!isPlainObject(metadata)) {
    throw new Error('Data Identitas Wajib Pajak & Objek Penilaian (metadata) tidak ditemukan atau rusak.');
  }
  if (typeof metadata.companyName !== 'string') {
    throw new Error('Field "metadata.companyName" tidak valid pada file JSON.');
  }
  if (typeof metadata.valuationYear !== 'number' || !Number.isFinite(metadata.valuationYear)) {
    throw new Error('Field "metadata.valuationYear" harus berupa angka tahun yang valid.');
  }

  const missingStages: string[] = [];
  if (!isPlainObject(stage1) || !Array.isArray(stage1.historicalYears)) missingStages.push('Tahap 1 (stage1)');
  if (!isPlainObject(stage2)) missingStages.push('Tahap 2 (stage2)');
  if (!isPlainObject(stage3) || !isPlainObject(stage3.assumptions)) missingStages.push('Tahap 3 (stage3)');
  if (!isPlainObject(stage4) || !isPlainObject(stage4.inputs)) missingStages.push('Tahap 4 (stage4)');
  if (!isPlainObject(stage5) || !isPlainObject(stage5.inputs)) missingStages.push('Tahap 5 (stage5)');
  if (!isPlainObject(stage6)) missingStages.push('Tahap 6 (stage6)');

  if (missingStages.length > 0) {
    throw new Error(
      `Struktur state tidak lengkap. Bagian yang hilang atau tidak valid: ${missingStages.join(', ')}.`
    );
  }

  const now = new Date().toISOString();
  const rawProject = deepCloneJson(candidateProject as unknown as ValuationProject);
  const normalizedInput: ValuationProject = {
    ...rawProject,
    id:
      typeof rawProject.id === 'string' && rawProject.id.trim().length > 0
        ? rawProject.id.trim()
        : generateId('prj'),
    createdAt:
      typeof rawProject.createdAt === 'string' && rawProject.createdAt.trim().length > 0
        ? rawProject.createdAt
        : now,
    updatedAt:
      typeof rawProject.updatedAt === 'string' && rawProject.updatedAt.trim().length > 0
        ? rawProject.updatedAt
        : now,
    createdByUserId:
      typeof rawProject.createdByUserId === 'string' ? rawProject.createdByUserId : 'local-import',
    createdByName:
      typeof rawProject.createdByName === 'string' && rawProject.createdByName.trim().length > 0
        ? rawProject.createdByName
        : 'Tim Penilai Pajak',
    lastModifiedByName:
      typeof rawProject.lastModifiedByName === 'string' && rawProject.lastModifiedByName.trim().length > 0
        ? rawProject.lastModifiedByName
        : 'Tim Penilai Pajak',
  };

  const hydrated = hydrateProject(normalizedInput);

  return {
    project: hydrated,
    stageReviews,
    chatMessages,
    exportedAt,
    schemaVersion,
  };
}
