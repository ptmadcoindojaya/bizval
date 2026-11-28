import React, { useState } from 'react';
import {
  FileText,
  Download,
  RefreshCw,
  FileCode2,
  Printer,
  CheckCircle2,
  Lock,
  ClipboardCheck,
} from 'lucide-react';
import { SessionMetadata } from '../../types/auth';
import { ReportSection, ValuationProject } from '../../types/valuation';
import { ComputedPipelineSnapshot } from '../../agent/toolRegistry';
import {
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../../data/pmk79Pasal5Data';
import {
  buildDeterministicReportDraft,
  buildLpnCoverModel,
  exportReportAsDocx,
  exportReportAsHtml,
  exportReportAsMarkdown,
  resolveReportSignerAdmin,
} from '../../tools/reportBuilder';
import {
  buildLpnFrontMatterModel,
  detectUppnLevelFromUnitName,
  getDefaultJabatanByUppnLevel,
  UppnLevel,
} from '../../tools/lpnFrontMatterBuilder';
import { printHtmlDocument } from '../../tools/printHelper';
import { appendActivityLog } from '../../storage/localAuthStore';
import { Stage6KkpnSection } from './Stage6KkpnSection';
import { LpnCoverPagePreview } from './LpnCoverPagePreview';
import { LpnFrontMatterPreview } from './LpnFrontMatterPreview';
import { KkpnAdminConfig } from '../../types/valuation';

interface Stage6ReportDraftProps {
  project: ValuationProject;
  snapshot: ComputedPipelineSnapshot;
  session: SessionMetadata;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onLogMutated: () => void;
}

export const Stage6ReportDraft: React.FC<Stage6ReportDraftProps> = ({
  project,
  snapshot,
  session,
  onChangeProject,
  onLogMutated,
}) => {
  const [activeTab, setActiveTab] = useState<'kkpn' | 'narrative'>('kkpn');
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isPrintingPdf, setIsPrintingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');

  const handleAssembleDeterministic = () => {
    setExportError(null);
    const assembled = buildDeterministicReportDraft({
      project,
      historicalMetrics: snapshot.historicalMetrics,
      macroBenchmark: snapshot.macroBenchmark,
      costOfCapital: snapshot.costOfCapital,
      proForma: snapshot.proForma,
      valuation: snapshot.valuation,
      taxResult: snapshot.taxResult,
    });

    onChangeProject((prev) => ({
      ...prev,
      stage6: {
        ...prev.stage6,
        executiveSummary: assembled.executiveSummary,
        sections: assembled.sections,
        complianceNotes: assembled.complianceNotes,
        lastGeneratedAt: new Date().toISOString(),
      },
    }));

    appendActivityLog({
      category: 'stage_tool',
      stageId: 6,
      action: 'Susun Draf Laporan Deterministik',
      details: `Merakit ${assembled.sections.length} bab draf laporan dari angka terverifikasi Tahap 1–5.`,
      sessionOverride: session,
    });
    onLogMutated();
  };

  const updateSectionContent = (id: string, content: string) => {
    onChangeProject((prev) => ({
      ...prev,
      stage6: {
        ...prev.stage6,
        sections: prev.stage6.sections.map((s): ReportSection =>
          s.id === id ? { ...s, content } : s
        ),
      },
    }));
  };

  const downloadFile = (content: string, filename: string, mime: string, logAction: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    appendActivityLog({
      category: 'export',
      stageId: 6,
      action: logAction,
      details: `Mengekspor file "${filename}" untuk ${project.metadata.companyName}.`,
      sessionOverride: session,
    });
    onLogMutated();
  };

  const handleExportReportDocx = async () => {
    setExportError(null);
    setIsExportingDocx(true);
    try {
      const blob = await exportReportAsDocx(project, session, snapshot);
      const filename = `laporan-penilaian-${slug}.docx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      appendActivityLog({
        category: 'export',
        stageId: 6,
        action: 'Export Laporan Word (.docx)',
        details: `Mengekspor file "${filename}" untuk ${project.metadata.companyName}.`,
        sessionOverride: session,
      });
      onLogMutated();
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor Laporan Word (.docx).');
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handlePrintReportPdf = async () => {
    setExportError(null);
    setPrintNotice(null);
    setIsPrintingPdf(true);
    try {
      const printableHtml = exportReportAsHtml(project, session, snapshot);
      await printHtmlDocument(printableHtml);
      setPrintNotice(
        'Dialog cetak browser dibuka. Pilih tujuan "Save as PDF" untuk menyimpan Laporan Penilaian (LPn) sebagai PDF.'
      );
    } catch {
      if (viewMode !== 'preview') {
        setViewMode('preview');
        requestAnimationFrame(() => {
          setTimeout(() => {
            window.focus();
            window.print();
          }, 90);
        });
      } else {
        window.focus();
        window.print();
      }
    } finally {
      setIsPrintingPdf(false);
    }
  };

  const updateReportAdmin = (patch: Partial<KkpnAdminConfig>) => {
    const base = resolveReportSignerAdmin(project);
    onChangeProject((prev) => ({
      ...prev,
      stage6: {
        ...prev.stage6,
        kkpnAdmin: {
          ...base,
          ...patch,
        },
      },
    }));
  };

  const slug = (project.metadata.companyName || 'laporan')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const hasDraft = project.stage6.sections.length > 0;
  const reportAdmin = resolveReportSignerAdmin(project);
  const lpnCover = buildLpnCoverModel(project);
  const lpnFrontMatter = buildLpnFrontMatterModel(project, snapshot);
  const selectedJenisNilai = getPmk79JenisNilaiByCode(project.metadata.pmk79JenisNilaiCode);
  const selectedPenggunaanHasil = getPmk79PenggunaanHasilByCode(
    project.metadata.pmk79PenggunaanHasilCode
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Tahap 6 dari 6 &middot; Tahun Penilaian T ({project.metadata.valuationYear}) &middot;
            Basis Data &amp; Makro T-1 ({project.metadata.lastSptYear})
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Draf Laporan &amp; Kertas Kerja Penilaian (KKPn)
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Susun Kertas Kerja Penilaian (KKPn SE-2/PJ/2026) Bisnis Kriteria II
            (ekspor Word &amp; Excel, cetak PDF) serta draf narasi laporan penilaian terstruktur (Bab I–VI) dari hasil terverifikasi Tahap 1–5.
          </p>
        </div>
      </div>

      {/* Stage 6 Tab Switcher: KKPn SE-2/PJ/2026 vs Draf Narasi Laporan */}
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('kkpn')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'kkpn'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          KKPn SE-2/PJ/2026
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('narrative')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'narrative'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" />
          Draf Narasi Laporan (Bab I–VI)
        </button>
      </div>

      {activeTab === 'kkpn' ? (
        <Stage6KkpnSection
          project={project}
          snapshot={snapshot}
          onUpdateProject={onChangeProject}
        />
      ) : (
        <>
      {/* Report Metadata Strip */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nomor Laporan (Sampul &amp; Isi)</label>
            <input
              type="text"
              value={project.stage6.reportNumber}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  stage6: { ...prev.stage6, reportNumber: e.target.value },
                }))
              }
              placeholder="LAP-001/WPJ.04/KP.02/2026"
              className="w-full h-9 px-3 num border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tanggal Laporan (Sampul LPn)</label>
            <input
              type="text"
              value={reportAdmin.tanggalKkpn}
              onChange={(e) => updateReportAdmin({ tanggalKkpn: e.target.value })}
              placeholder="26 April 2026"
              className="w-full h-9 px-3 border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tanggal Penilaian (Cut-off)</label>
            <input
              type="text"
              value={project.stage6.valuationDate}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  stage6: { ...prev.stage6, valuationDate: e.target.value },
                }))
              }
              className="w-full h-9 px-3 border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Unit Kerja / UPPn (Sampul LPn)</label>
            <input
              type="text"
              value={reportAdmin.namaUnitKerja}
              onChange={(e) => updateReportAdmin({ namaUnitKerja: e.target.value })}
              placeholder="KANTOR PELAYANAN PAJAK PRATAMA ..."
              className="w-full h-9 px-3 border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tim Penilai / Penyusun</label>
            <input
              type="text"
              value={project.stage6.appraiserTeam}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  stage6: { ...prev.stage6, appraiserTeam: e.target.value },
                }))
              }
              className="w-full h-9 px-3 border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Jenis Pelaksanaan Penilaian (Bagian I.E)
            </label>
            <select
              value={reportAdmin.jenisPelaksanaanPenilaian ?? 'kantor'}
              onChange={(e) =>
                updateReportAdmin({
                  jenisPelaksanaanPenilaian: e.target.value as 'kantor' | 'lapangan',
                })
              }
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md"
            >
              <option value="kantor">Penilaian Kantor (Analisis Data &amp; Dokumen)</option>
              <option value="lapangan">Penilaian Lapangan (Peninjauan Langsung)</option>
            </select>
          </div>
        </div>

        {/* Carried-over read-only PMK 79/2023 Pasal 5 scope */}
        <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
              <span>
                Jenis Nilai &middot; PMK 79/2023 Ps. 5 ayat (1) huruf ({selectedJenisNilai.code})
              </span>
              <Lock className="w-3 h-3 text-slate-400 shrink-0" />
            </div>
            <p className="text-slate-800 leading-relaxed">{selectedJenisNilai.officialText}.</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
              <span>
                Penggunaan Hasil &middot; PMK 79/2023 Ps. 5 ayat (2) huruf (
                {selectedPenggunaanHasil.code})
              </span>
              <Lock className="w-3 h-3 text-slate-400 shrink-0" />
            </div>
            <p className="text-slate-800 leading-relaxed">
              {selectedPenggunaanHasil.officialText}.
            </p>
          </div>
        </div>

        {/* Pejabat Mengetahui — Khusus Halaman Penutup Laporan Penilaian (LPn Nomor 46) */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-semibold text-slate-700">
              Pejabat Mengetahui — Bagian IV.B Nomor (46) (Khusus Laporan Penilaian / LPn)
            </span>
            <span className="text-[11px] text-slate-500">
              Tidak ditampilkan di KKPn — tampil di bawah blok TTE Tim Penilai pada Bagian IV.B LPn
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <select
              aria-label="Tingkat Unit Kerja / UPPn"
              value={
                reportAdmin.uppnLevel ?? detectUppnLevelFromUnitName(reportAdmin.namaUnitKerja)
              }
              onChange={(e) => {
                const level = e.target.value as UppnLevel;
                updateReportAdmin({
                  uppnLevel: level,
                  pejabatMengetahuiJabatan: getDefaultJabatanByUppnLevel(level),
                });
              }}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md"
            >
              <option value="kpp">UPPn KPP — Kepala Unit Pelaksana Penilaian</option>
              <option value="kanwil">UPPn Kanwil DJP — Kepala Bidang Penilaian</option>
              <option value="kpdjp">UPPn Direktorat / KPDJP — Kepala Subdirektorat</option>
            </select>
            <input
              type="text"
              value={reportAdmin.pejabatMengetahuiJabatan ?? ''}
              onChange={(e) => updateReportAdmin({ pejabatMengetahuiJabatan: e.target.value })}
              placeholder="Jabatan Pejabat Mengetahui (Nomor 46)"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={reportAdmin.pejabatMengetahuiName ?? ''}
              onChange={(e) => updateReportAdmin({ pejabatMengetahuiName: e.target.value })}
              placeholder="Nama Pejabat Mengetahui"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md"
            />
          </div>
        </div>
      </div>

      {/* Generation & Export Action Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAssembleDeterministic}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Rakit Draf Deterministik (Bab I–VI)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`px-2.5 py-1 rounded font-medium ${
                viewMode === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Editor Bab
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`px-2.5 py-1 rounded font-medium ${
                viewMode === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pratinjau Dokumen
            </button>
          </div>

          <button
            type="button"
            disabled={isExportingDocx}
            onClick={handleExportReportDocx}
            className="px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {isExportingDocx ? 'Menyusun .DOCX...' : 'Export .DOCX'}
          </button>
          <button
            type="button"
            disabled={!hasDraft}
            onClick={() =>
              downloadFile(
                exportReportAsMarkdown(project, session),
                `laporan-penilaian-${slug}.md`,
                'text/markdown;charset=utf-8',
                'Export Laporan Markdown'
              )
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export .MD
          </button>
          <button
            type="button"
            disabled={isPrintingPdf}
            onClick={handlePrintReportPdf}
            className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {isPrintingPdf ? 'Menyiapkan Cetak...' : 'Cetak PDF'}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                JSON.stringify({ exportedAt: new Date().toISOString(), session, project, snapshot }, null, 2),
                `kertas-kerja-${slug}.json`,
                'application/json',
                'Export Kertas Kerja JSON'
              )
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {printNotice && (
        <div className="no-print flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{printNotice}</span>
        </div>
      )}

      {exportError && (
        <div role="alert" className="no-print p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
          {exportError}
        </div>
      )}

      {viewMode === 'preview' ? (
        /* Document Preview Mode — Cover (tanpa no.) + Daftar Isi (tanpa no.) + Bagian I–IV & Pengesahan (Hal. 1–12) */
        <div className="space-y-8 print:space-y-0">
          <LpnCoverPagePreview cover={lpnCover} />
          <LpnFrontMatterPreview model={lpnFrontMatter} />
        </div>
      ) : !hasDraft ? (
        <div className="no-print bg-white border border-slate-200 rounded-lg p-10 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-slate-900">Draf Laporan Belum Dirakit</h2>
          <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
            Klik &ldquo;Rakit Draf Deterministik (Bab I–VI)&rdquo; untuk menggabungkan seluruh angka
            terverifikasi dari Tahap 1 hingga Tahap 5, atau buka pratinjau halaman sampul LPn.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleAssembleDeterministic}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
            >
              Rakit Draf Laporan Sekarang
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Lihat Pratinjau Sampul LPn
            </button>
          </div>
        </div>
      ) : (
        <div className="no-print space-y-4">
          {/* Executive Summary Editor */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Ringkasan Eksekutif
            </label>
            <textarea
              rows={4}
              value={project.stage6.executiveSummary}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  stage6: { ...prev.stage6, executiveSummary: e.target.value },
                }))
              }
              className="w-full p-3 text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Chapter Editors */}
          {project.stage6.sections.map((sec) => (
            <div key={sec.id} className="bg-white border border-slate-200 rounded-lg p-5">
              <label className="block text-sm font-semibold text-slate-900 mb-2">{sec.title}</label>
              <textarea
                rows={6}
                value={sec.content}
                onChange={(e) => updateSectionContent(sec.id, e.target.value)}
                className="w-full p-3 text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          ))}

          {/* Compliance Checklist */}
          {project.stage6.complianceNotes.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Daftar Periksa Kepatuhan &amp; Kelengkapan Kertas Kerja
              </h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {project.stage6.complianceNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};
