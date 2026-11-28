import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  AlertTriangle,
  Info,
  Play,
  Send,
  Wrench,
  ArrowRight,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  AgentChatMessage,
  AgentStageId,
  STAGE_DEFINITIONS,
  StageAgentReview,
} from '../types/agent';
import { formatDateTimeId } from '../utils/formatters';

interface AgentPanelProps {
  stageId: AgentStageId;
  review?: StageAgentReview;
  messages: AgentChatMessage[];
  running: boolean;
  error: string | null;
  onRunAgent: (userNote?: string) => void;
  onApproveCheckpoint: (note: string, advanceNext: boolean) => void;
  onRequestRevision: (note: string) => void;
  onSendFollowUp: (question: string) => Promise<void>;
  onCloseMobile?: () => void;
}

export const AgentPanel: React.FC<AgentPanelProps> = ({
  stageId,
  review,
  messages,
  running,
  error,
  onRunAgent,
  onApproveCheckpoint,
  onRequestRevision,
  onSendFollowUp,
  onCloseMobile,
}) => {
  const [analystNote, setAnalystNote] = useState('');
  const [approvalNote, setApprovalNote] = useState(review?.userApprovalNote ?? '');
  const [question, setQuestion] = useState('');
  const [sendingQa, setSendingQa] = useState(false);

  useEffect(() => {
    setApprovalNote(review?.userApprovalNote ?? '');
  }, [stageId, review?.userApprovalNote]);

  const stageDef = STAGE_DEFINITIONS.find((s) => s.id === stageId)!;
  const stageMessages = messages.filter((m) => m.stageId === stageId);

  const handleQaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sendingQa) return;
    setSendingQa(true);
    setQuestion('');
    try {
      await onSendFollowUp(trimmed);
    } finally {
      setSendingQa(false);
    }
  };

  const checkpointLabel = (status?: StageAgentReview['status']) => {
    if (status === 'approved') return { text: 'Disetujui Penilai', cls: 'text-emerald-700' };
    if (status === 'needs_review') return { text: 'Menunggu Konfirmasi Checkpoint', cls: 'text-amber-700' };
    if (status === 'revision_requested') return { text: 'Perlu Revisi', cls: 'text-red-700' };
    return { text: 'Belum Dijalankan', cls: 'text-slate-500' };
  };

  const statusMeta = checkpointLabel(review?.status);

  return (
    <aside className="w-full xl:w-[390px] shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bot className="w-4 h-4 text-blue-700" />
            <span>Agent Harness &middot; Tahap {stageId}</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Status: <span className={`font-medium ${statusMeta.cls}`}>{statusMeta.text}</span>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup panel agent"
            className="p-1 text-slate-400 hover:text-slate-700 xl:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Architecture Binding Summary */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-800">
            <Wrench className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="num truncate">{stageDef.deterministicToolName}</span>
          </div>
          <p className="text-slate-600 leading-relaxed">{stageDef.llmRoleSummary}</p>
        </div>

        {/* Trigger Agent Orchestration */}
        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-slate-700">
            Arahan / Fokus Pemeriksaan Penilai (Opsional)
          </label>
          <textarea
            rows={2}
            value={analystNote}
            onChange={(e) => setAnalystNote(e.target.value)}
            placeholder="Contoh: Fokus cek anomali margin kotor 2023 atau kewajaran DLOM 20%..."
            className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="button"
            disabled={running}
            onClick={() => onRunAgent(analystNote.trim() || undefined)}
            className="w-full h-9 px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {running
              ? 'Menjalankan Tool Deterministik & LLM...'
              : review
                ? 'Jalankan Ulang Review Tahap Ini'
                : 'Jalankan Tool & Review AI Agent'}
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
            <div className="font-semibold mb-0.5">Kegagalan Layanan AI Agent</div>
            <div className="leading-relaxed">{error}</div>
          </div>
        )}

        {/* Deterministic Trace & LLM Review Result */}
        {review && (
          <div className="space-y-4 pt-3 border-t border-slate-200">
            {/* Tool Trace */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">Jejak Tool Deterministik Lokal</div>
              {review.toolTrace.map((t, i) => (
                <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="num font-medium text-slate-800 truncate">{t.toolName}</span>
                    <span className="num text-slate-500 shrink-0">{t.durationMs} ms</span>
                  </div>
                  <div className="text-slate-600 mt-1 leading-relaxed">{t.summary}</div>
                </div>
              ))}
            </div>

            {/* Executive Summary */}
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">Ringkasan Analisis Agent</div>
              <p className="text-xs text-slate-700 leading-relaxed">{review.executiveSummary}</p>
            </div>

            {/* Findings */}
            {review.findings.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Temuan Kewajaran &amp; Anomali ({review.findings.length})
                </div>
                {review.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-md border text-xs ${
                      f.severity === 'critical'
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : f.severity === 'warning'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      {f.severity === 'critical' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                      ) : f.severity === 'warning' ? (
                        <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      )}
                      <span>{f.title}</span>
                    </div>
                    <p className="mt-1 leading-relaxed opacity-90">{f.detail}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Narrative Draft */}
            {review.narrativeDraft && (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">Draf Narasi Kertas Kerja</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {review.narrativeDraft}
                </div>
              </div>
            )}

            {/* Human-in-the-Loop Checkpoint Review Box */}
            <div className="p-3.5 bg-white border border-slate-300 rounded-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Jeda Konfirmasi Checkpoint (Human-in-the-Loop)
                </span>
              </div>

              {review.checkpointQuestions.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {review.checkpointQuestions.map((q, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {q}
                    </li>
                  ))}
                </ul>
              )}

              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">Rekomendasi:</span>{' '}
                {review.recommendedNextAction}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Persetujuan / Revisi Penilai
                </label>
                <input
                  type="text"
                  value={approvalNote}
                  onChange={(e) => setApprovalNote(e.target.value)}
                  placeholder="Contoh: Angka Lampiran 8A sudah diverifikasi terhadap SPT asli."
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onApproveCheckpoint(approvalNote, stageId < 6)}
                  className="flex-1 px-3 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {stageId < 6 ? 'Setujui & Lanjut Tahap' : 'Setujui Checkpoint Final'}
                  {stageId < 6 && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onRequestRevision(approvalNote)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Revisi
                </button>
              </div>

              {review.approvedAt && (
                <div className="text-xs text-emerald-700 pt-1 border-t border-slate-200">
                  Disetujui oleh {review.approvedByName} &middot; {formatDateTimeId(review.approvedAt)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Contextual Stage Follow-up Q&A */}
        <div className="pt-3 border-t border-slate-200 space-y-3">
          <div className="text-xs font-semibold text-slate-900">Diskusi Teknis Tahap {stageId}</div>
          {stageMessages.length === 0 ? (
            <p className="text-xs text-slate-500">
              Ajukan pertanyaan spesifik tentang angka, asumsi, atau ketentuan pajak pada tahap ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stageMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-md text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-50 text-slate-900 border border-blue-100'
                      : 'bg-slate-50 text-slate-800 border border-slate-200'
                  }`}
                >
                  <div className="font-medium text-slate-500 mb-1">
                    {msg.role === 'user' ? msg.authorName || 'Penilai' : 'Tax Valuation Agent'} &middot;{' '}
                    <span className="num">{formatDateTimeId(msg.timestamp)}</span>
                  </div>
                  <div className="whitespace-pre-line">{msg.content}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Q&A Input */}
      <form onSubmit={handleQaSubmit} className="p-3 border-t border-slate-200 bg-slate-50">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Tanya Agent tentang Tahap ${stageId}...`}
            className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={sendingQa || !question.trim()}
            aria-label="Kirim pertanyaan ke AI Agent"
            className="h-9 px-3 text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md inline-flex items-center justify-center"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
};
