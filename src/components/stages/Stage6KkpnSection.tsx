import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Settings2,
} from 'lucide-react';
import { ComputedPipelineSnapshot } from '../../agent/toolRegistry';
import {
  buildDefaultAsumsiPembatasLines,
  buildDefaultSumberDataLines,
  buildKkpnDocumentModel,
  formatIdInt,
  formatIdPct,
  formatIdSignedInt,
  KEMENKEU_LOGO_PATH,
  KkpnDocumentModel,
} from '../../tools/kkpnDataBuilder';
import {
  exportKkpnToDocx,
  exportKkpnToPrintableHtml,
  exportKkpnToXlsx,
} from '../../tools/kkpnExporters';
import { formatKopAddressLine, printHtmlDocument } from '../../tools/printHelper';
import { getDefaultKkpnAdminConfig } from '../../storage/localWorkspaceStore';
import { KkpnAdminConfig, KkpnComparisonBasis, ValuationProject } from '../../types/valuation';
import { FormattedNumberInput } from '../common/FormattedNumberInput';

interface Stage6KkpnSectionProps {
  project: ValuationProject;
  snapshot: ComputedPipelineSnapshot;
  onUpdateProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
}

type KkpnPageFilter =
  | 'all'
  | 'sampul'
  | 'bagian1'
  | 'bagian2'
  | 'bagian3'
  | 'bagian4'
  | 'lampiran4'
  | 'bagian5';

const PAGE_NAV_ITEMS: Array<{ id: KkpnPageFilter; label: string }> = [
  { id: 'all', label: 'Semua Bagian' },
  { id: 'sampul', label: 'Sampul' },
  { id: 'bagian1', label: 'I. SPPn' },
  { id: 'bagian2', label: 'II. Pendekatan' },
  { id: 'bagian3', label: 'III. Data' },
  { id: 'bagian4', label: 'IV. Penghitungan' },
  { id: 'lampiran4', label: 'Lamp. WACC / DLOC / DLOM' },
  { id: 'bagian5', label: 'V. Perbandingan' },
];

const DOC_FONT_STYLE: React.CSSProperties = {
  fontFamily: 'Arial, Helvetica, sans-serif',
};

const KkpnKopSurat: React.FC<{ admin: KkpnAdminConfig }> = ({ admin }) => (
  <div className="mb-3" style={DOC_FONT_STYLE}>
    <div className="flex items-center gap-3.5 pb-2 border-b-[3px] border-double border-black">
      <div className="pl-1 shrink-0">
        <img
          src={KEMENKEU_LOGO_PATH}
          alt="Lambang Kementerian Keuangan RI"
          className="w-[76px] h-[72px] object-contain"
        />
      </div>
      <div className="flex-1 min-w-0 pr-2 text-center leading-[1.15] text-black">
        <div className="text-[13pt] font-bold tracking-wide">
          KEMENTERIAN KEUANGAN REPUBLIK INDONESIA
        </div>
        <div className="text-[11pt] font-bold">DIREKTORAT JENDERAL PAJAK</div>
        <div className="text-[11pt] font-bold uppercase">
          {admin.kanwilDjp || 'KANTOR WILAYAH DIREKTORAT JENDERAL PAJAK'}
        </div>
        <div className="text-[11pt] font-bold uppercase">
          {admin.namaUnitKerja || 'KANTOR PELAYANAN PAJAK'}
        </div>
        <div className="text-[7pt] tracking-[-0.01em] text-slate-900 mt-0.5 leading-[1.15] text-balance">
          {formatKopAddressLine(admin.alamatUnitKerja || '-')}
        </div>
      </div>
    </div>
  </div>
);

const KkpnSectionBar: React.FC<{ title: string }> = ({ title }) => (
  <div
    className="bg-[#d9d9d9] border-y border-black text-center font-bold text-[13pt] leading-[1.15] text-black py-1.5 px-2 mb-3"
    style={DOC_FONT_STYLE}
  >
    {title}
  </div>
);

export const KkpnSignatureBlock: React.FC<{
  admin: KkpnAdminConfig;
  includeBanner?: boolean;
  bannerText?: string;
  includePejabatMengetahui?: boolean;
}> = ({
  admin,
  includeBanner = true,
  bannerText = 'Dibuat oleh Tim Penilai',
  includePejabatMengetahui = false,
}) => {
  return (
    <div
      className="tte-signature-block mt-6 w-full text-black text-left leading-[1.15]"
      style={DOC_FONT_STYLE}
    >
      <table className="w-full border-collapse table-fixed">
        <tbody>
          {includeBanner && (
            <tr>
              <td
                colSpan={3}
                className="w-full bg-[#d9d9d9] border border-black text-center text-[11pt] leading-[1.15] py-1 px-2 font-semibold"
              >
                {bannerText}
              </td>
            </tr>
          )}
          <tr>
            <td className="w-1/3 align-top text-left pt-3 pr-3 pb-1 pl-0 text-[11pt] leading-[1.15]">
              <div className="min-h-[18px] leading-[1.15]">&nbsp;</div>
              <div className="leading-[1.15] pb-2">Anggota Tim</div>
              <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
              <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                Ditandatangani secara elektronik
              </div>
              <div className="font-semibold text-[11pt] leading-[1.15]">
                {admin.anggotaTimName || '........................'}
              </div>
            </td>
            <td className="w-1/3 align-top text-left pt-3 pr-3 pb-1 pl-0 text-[11pt] leading-[1.15]">
              <div className="min-h-[18px] leading-[1.15]">&nbsp;</div>
              <div className="leading-[1.15] pb-2">Ketua Tim</div>
              <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
              <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                Ditandatangani secara elektronik
              </div>
              <div className="font-semibold text-[11pt] leading-[1.15]">
                {admin.ketuaTimName || '........................'}
              </div>
            </td>
            <td className="w-1/3 align-top text-left pt-3 pr-0 pb-1 pl-0 text-[11pt] leading-[1.15]">
              <div className="min-h-[18px] leading-[1.15]">
                {admin.kotaKkpn || 'Jakarta'}, {admin.tanggalKkpn || '-'}
              </div>
              <div className="leading-[1.15] pb-2">Supervisor</div>
              <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
              <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                Ditandatangani secara elektronik
              </div>
              <div className="font-semibold text-[11pt] leading-[1.15]">
                {admin.supervisorName || '........................'}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {includePejabatMengetahui && (
        <table className="w-full border-collapse table-fixed mt-6">
          <tbody>
            <tr>
              <td className="w-1/2 align-top text-left pt-1 pr-4 pb-1 pl-0 text-[11pt] leading-[1.15]">
                <div className="leading-[1.15]">Mengetahui,</div>
                <div className="leading-[1.15] pb-2">
                  {admin.pejabatMengetahuiJabatan?.trim() || 'Kepala Kantor Pelayanan Pajak'}
                </div>
                <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
                <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                  Ditandatangani secara elektronik
                </div>
                <div className="font-semibold text-[11pt] leading-[1.15]">
                  {admin.pejabatMengetahuiName?.trim() || '........................'}
                </div>
              </td>
              <td className="w-1/2" />
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const Stage6KkpnSection: React.FC<Stage6KkpnSectionProps> = ({
  project,
  snapshot,
  onUpdateProject,
}) => {
  const [showAdminPanel, setShowAdminPanel] = useState(true);
  const [showNarrativeOverrides, setShowNarrativeOverrides] = useState(false);
  const [pageFilter, setPageFilter] = useState<KkpnPageFilter>('all');
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isPrintingPdf, setIsPrintingPdf] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const model: KkpnDocumentModel = useMemo(
    () => buildKkpnDocumentModel(project, snapshot),
    [project, snapshot]
  );

  const updateAdmin = (patch: Partial<KkpnAdminConfig>) => {
    const valYear = project.metadata.valuationYear || project.stage2.valuationYear;
    const base = {
      ...getDefaultKkpnAdminConfig(project.stage6.appraiserTeam || project.createdByName, valYear),
      ...(project.stage6.kkpnAdmin ?? {}),
    };
    onUpdateProject((prev) => ({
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

  const resetSumberAsumsiToDefault = () => {
    updateAdmin({
      sumberDataText: '',
      asumsiPembatasText: '',
    });
  };

  const safeFileSlug = (project.metadata.companyName || 'Objek_Penilaian')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  const handleExportDocx = async () => {
    setIsExportingDocx(true);
    setExportMessage(null);
    try {
      const blob = await exportKkpnToDocx(model);
      downloadBlob(blob, `KKPn_SE_2_PJ_2026_${safeFileSlug}.docx`);
      setExportMessage('File Word (.docx) KKPn SE-2/PJ/2026 berhasil diunduh secara lokal.');
    } catch (err) {
      setExportMessage(
        `Gagal mengekspor Word (.docx): ${err instanceof Error ? err.message : 'kesalahan tak terduga'}.`
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleExportXlsx = () => {
    setExportMessage(null);
    try {
      const blob = exportKkpnToXlsx(model);
      downloadBlob(blob, `KKPn_SE_2_PJ_2026_${safeFileSlug}.xlsx`);
      setExportMessage('File Excel (.xlsx) 7-sheet KKPn SE-2/PJ/2026 berhasil diunduh secara lokal.');
    } catch (err) {
      setExportMessage(
        `Gagal mengekspor Excel (.xlsx): ${err instanceof Error ? err.message : 'kesalahan tak terduga'}.`
      );
    }
  };

  const handlePrintPdf = async () => {
    setExportMessage(null);
    setIsPrintingPdf(true);
    try {
      const printableHtml = exportKkpnToPrintableHtml(model, pageFilter);
      await printHtmlDocument(printableHtml);
      setExportMessage(
        'Dialog cetak browser dibuka. Pilih tujuan "Save as PDF" untuk menyimpan KKPn sebagai PDF.'
      );
    } catch {
      window.focus();
      window.print();
    } finally {
      setIsPrintingPdf(false);
    }
  };

  const showPage = (id: Exclude<KkpnPageFilter, 'all'>) =>
    pageFilter === 'all' || pageFilter === id;

  const { admin } = model;
  const s5 = model.bagianV.stage5Summary;

  return (
    <div className="space-y-4">
      {/* Top Export & Summary Banner */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                KKPn SE-2/PJ/2026
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                100% Lokal di Browser
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 mt-1.5">
              Kertas Kerja Penilaian (KKPn) — Bisnis Kriteria II
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menarik otomatis Identitas WP &amp; Objek, Klasifikasi SE-2/PJ/2026 (Tahap 2), WACC/CAPM T-1, Proyeksi Pro-Forma (Tahap 3), DCF &amp; DLOC/DLOM (Tahap 4), dan Perbandingan Nilai / Capital Gain &amp; PPh (Tahap 5).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportDocx}
              disabled={isExportingDocx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition cursor-pointer shadow-xs"
            >
              <FileText className="w-3.5 h-3.5" />
              {isExportingDocx ? 'Menyusun Word...' : 'Export Word (.docx)'}
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={isPrintingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              {isPrintingPdf ? 'Menyiapkan Cetak...' : 'Cetak PDF'}
            </button>
          </div>
        </div>

        {exportMessage && (
          <div className="mt-3 flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{exportMessage}</span>
          </div>
        )}
      </div>

      {/* Collapsible Manual Administration Input Panel */}
      <div className="no-print bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdminPanel((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200 transition cursor-pointer text-left"
        >
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-slate-600" />
            <span className="text-xs font-bold text-slate-900">
              Input Administrasi SPPn, Unit Kerja (UPPn) &amp; Tim Penilai (Opsional — Tersimpan Lokal)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{showAdminPanel ? 'Sembunyikan' : 'Tampilkan Form'}</span>
            {showAdminPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showAdminPanel && (
          <div className="p-4 space-y-4">
            {/* Row 1: SPPn & Tanggal */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nomor SPPn
                </label>
                <input
                  type="text"
                  value={admin.nomorSppn}
                  onChange={(e) => updateAdmin({ nomorSppn: e.target.value })}
                  placeholder="PRIN-XXX/PJ.XX/2026"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tanggal SPPn
                </label>
                <input
                  type="text"
                  value={admin.tanggalSppn}
                  onChange={(e) => updateAdmin({ tanggalSppn: e.target.value })}
                  placeholder="19 April 2026"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tanggal KKPn / Laporan
                </label>
                <input
                  type="text"
                  value={admin.tanggalKkpn}
                  onChange={(e) => updateAdmin({ tanggalKkpn: e.target.value })}
                  placeholder="26 April 2026"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kota Penandatanganan
                </label>
                <input
                  type="text"
                  value={admin.kotaKkpn}
                  onChange={(e) => updateAdmin({ kotaKkpn: e.target.value })}
                  placeholder="Jakarta"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            {/* Row 2: Kop Surat / Unit Kerja */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kantor Wilayah DJP
                </label>
                <input
                  type="text"
                  value={admin.kanwilDjp}
                  onChange={(e) => updateAdmin({ kanwilDjp: e.target.value })}
                  placeholder="KANTOR WILAYAH DIREKTORAT JENDERAL PAJAK ..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nama Unit Kerja (UPPn / KPP)
                </label>
                <input
                  type="text"
                  value={admin.namaUnitKerja}
                  onChange={(e) => updateAdmin({ namaUnitKerja: e.target.value })}
                  placeholder="KANTOR PELAYANAN PAJAK PRATAMA ..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Alamat &amp; Telepon Unit Kerja
                </label>
                <input
                  type="text"
                  value={admin.alamatUnitKerja}
                  onChange={(e) => updateAdmin({ alamatUnitKerja: e.target.value })}
                  placeholder="Alamat lengkap kop surat..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            {/* Row 3: Tim Penilai */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
              <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-slate-700">Supervisor</div>
                <input
                  type="text"
                  value={admin.supervisorName}
                  onChange={(e) => updateAdmin({ supervisorName: e.target.value })}
                  placeholder="Nama Supervisor"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
              </div>

              <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-slate-700">Ketua Tim</div>
                <input
                  type="text"
                  value={admin.ketuaTimName}
                  onChange={(e) => updateAdmin({ ketuaTimName: e.target.value })}
                  placeholder="Nama Ketua Tim"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
              </div>

              <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-slate-700">Anggota Tim</div>
                <input
                  type="text"
                  value={admin.anggotaTimName}
                  onChange={(e) => updateAdmin({ anggotaTimName: e.target.value })}
                  placeholder="Nama Anggota Tim"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
              </div>
            </div>

            {/* Row 4: Basis Pembanding Bagian V & Optional Sumber Data / Asumsi */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-slate-100 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Basis Nilai Wajib Pajak di Bagian V
                </label>
                <select
                  value={admin.bagianVComparisonBasis}
                  onChange={(e) =>
                    updateAdmin({ bagianVComparisonBasis: e.target.value as KkpnComparisonBasis })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="book_value_stage5">
                    Total Nilai Buku / Dasar Perolehan Tahap 5 (Rp{' '}
                    {formatIdInt(snapshot.taxResult.totalAcquisitionCost)})
                  </option>
                  <option value="reported_tx_stage5">
                    Nilai Transaksi Dilaporkan Tahap 5 (Rp{' '}
                    {formatIdInt(snapshot.taxResult.reportedTransactionValue)})
                  </option>
                  <option value="custom">Input Nominal Manual Pembanding WP</option>
                </select>
              </div>

              {admin.bagianVComparisonBasis === 'custom' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Nilai Menurut Wajib Pajak Manual (Rp)
                  </label>
                  <FormattedNumberInput
                    value={admin.customWpComparisonValueRp ?? snapshot.taxResult.totalAcquisitionCost}
                    onChange={(val) => updateAdmin({ customWpComparisonValueRp: val })}
                    allowDecimal={false}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono text-right"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    NOP Objek (Bagian I.3.f — default "-")
                  </label>
                  <input
                    type="text"
                    value={admin.nopObjek}
                    onChange={(e) => updateAdmin({ nopObjek: e.target.value })}
                    placeholder="-"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNarrativeOverrides((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {showNarrativeOverrides
                    ? 'Tutup Editor Sumber & Asumsi'
                    : 'Sunting Sumber Data & Asumsi (Bag. IV)'}
                </button>
              </div>
            </div>

            {showNarrativeOverrides && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-600">
                      Sumber Data (Bagian IV — 1 baris per butir)
                    </label>
                    <button
                      type="button"
                      onClick={resetSumberAsumsiToDefault}
                      className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Otomatis
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    value={
                      admin.sumberDataText ||
                      buildDefaultSumberDataLines(project, snapshot).join('\n')
                    }
                    onChange={(e) => updateAdmin({ sumberDataText: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Asumsi dan Kondisi Pembatas (Bagian IV — 1 baris per butir)
                  </label>
                  <textarea
                    rows={5}
                    value={
                      admin.asumsiPembatasText ||
                      buildDefaultAsumsiPembatasLines(project, snapshot).join('\n')
                    }
                    onChange={(e) => updateAdmin({ asumsiPembatasText: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg leading-relaxed"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Page Navigation Bar */}
      <div className="no-print flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-2 shadow-xs">
        {PAGE_NAV_ITEMS.map((item) => {
          const active = pageFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPageFilter(item.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Official Print-Ready Multi-Page KKPn Preview (A4 Paper Canvas) */}
      <div className="print-canvas bg-slate-200/80 border border-slate-300 rounded-xl p-4 md:p-6 space-y-6 overflow-x-auto">
        {/* ================= SAMPUL KKPn (Tanpa Nomor Halaman, Tanpa Caption Atas, Tanpa Footer) ================= */}
        {showPage('sampul') && (
          <div
            className="kkpn-print-page kkpn-cover-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] min-h-[760px] p-10 md:p-14 flex flex-col items-center justify-center leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <div className="flex flex-col items-center text-center w-full">
              <div className="mb-8">
                <img
                  src={KEMENKEU_LOGO_PATH}
                  alt="Lambang Kementerian Keuangan RI"
                  className="w-[124px] h-[118px] object-contain"
                />
              </div>
              <div className="text-[15pt] font-bold tracking-wide leading-[1.15]">
                KEMENTERIAN KEUANGAN REPUBLIK INDONESIA
              </div>
              <div className="text-[13pt] font-bold mt-1 leading-[1.15]">
                DIREKTORAT JENDERAL PAJAK
              </div>

              <div className="text-[17pt] font-bold tracking-wide mt-10 mb-10 leading-[1.15]">
                KERTAS KERJA PENILAIAN
              </div>

              <div className="w-full max-w-[520px] border border-black py-8 px-6">
                <div className="text-[11pt] leading-[1.15]">Penilaian untuk menentukan nilai:</div>
                <div className="text-[13pt] font-bold mt-1 leading-[1.15]">Bisnis</div>
              </div>
            </div>
          </div>
        )}

        {/* ================= BAGIAN I. RINCIAN SPPn ================= */}
        {showPage('bagian1') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="I.  Rincian Surat Perintah Penilaian (SPPn)" />

            <div className="space-y-3.5 text-[11pt] leading-[1.15]">
              {/* Box 1 */}
              <div className="border border-black">
                <div className="bg-[#d9d9d9] border-b border-black px-2.5 py-1 font-semibold">
                  1. &nbsp; Surat Perintah Penilaian
                </div>
                <div className="px-4 py-1.5 space-y-1">
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>a.</span>
                    <span>Nomor</span>
                    <span>:</span>
                    <span className="font-medium">{model.bagianI.sppnNomor}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>b.</span>
                    <span>Tanggal</span>
                    <span>:</span>
                    <span>{model.bagianI.sppnTanggal}</span>
                  </div>
                </div>
              </div>

              {/* Box 2 */}
              <div className="border border-black">
                <div className="bg-[#d9d9d9] border-b border-black px-2.5 py-1 font-semibold">
                  2. &nbsp; Atas Wajib Pajak
                </div>
                <div className="px-4 py-1.5 space-y-1">
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>a.</span>
                    <span>Nama</span>
                    <span>:</span>
                    <span className="font-medium">{model.bagianI.wpNama}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>b.</span>
                    <span>NPWP</span>
                    <span>:</span>
                    <span className="tabular-nums">{model.bagianI.wpNpwp}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>c.</span>
                    <span>Alamat</span>
                    <span>:</span>
                    <span>{model.bagianI.wpAlamat}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>d.</span>
                    <span>Tahun Pajak</span>
                    <span>:</span>
                    <span>{model.bagianI.wpTahunPajak}</span>
                  </div>
                </div>
              </div>

              {/* Box 3 */}
              <div className="border border-black">
                <div className="bg-[#d9d9d9] border-b border-black px-2.5 py-1 font-semibold">
                  3. &nbsp; Atas Objek Penilaian
                </div>
                <div className="px-4 py-1.5 space-y-1">
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>a.</span>
                    <span>Jenis Penilaian</span>
                    <span>:</span>
                    <span className="font-medium">{model.bagianI.objJenisPenilaian}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>b.</span>
                    <span>Objek Penilaian</span>
                    <span>:</span>
                    <span className="font-medium">{model.bagianI.objPenilaian}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>c.</span>
                    <span>Nama Objek Penilaian</span>
                    <span>:</span>
                    <span className="font-medium">{model.bagianI.objNama}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>d.</span>
                    <span>NPWP Objek Penilaian</span>
                    <span>:</span>
                    <span className="tabular-nums">{model.bagianI.objNpwp}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>e.</span>
                    <span>Alamat Objek Penilaian</span>
                    <span>:</span>
                    <span>{model.bagianI.objAlamat}</span>
                  </div>
                  <div className="grid grid-cols-[24px_190px_14px_1fr]">
                    <span>f.</span>
                    <span>NOP</span>
                    <span>:</span>
                    <span>{model.bagianI.objNop}</span>
                  </div>
                </div>
              </div>
            </div>

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}

        {/* ================= BAGIAN II. PENENTUAN PENDEKATAN ================= */}
        {showPage('bagian2') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="II.  Penentuan Pendekatan Penilaian" />

            <p className="text-[11pt] mb-2.5 leading-[1.15]">{model.bagianII.leadText}</p>

            <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
              <thead>
                <tr className="bg-[#d9d9d9]">
                  <th className="border border-black py-1 px-1.5 text-center w-[7%]">No.</th>
                  <th className="border border-black py-1 px-2 text-center w-[22%]">
                    Kategori Objek Penilaian
                  </th>
                  <th className="border border-black py-1 px-2 text-center w-[19%]">
                    Kondisi terkait Objek
                  </th>
                  <th className="border border-black py-1 px-2 text-center w-[28%]">
                    Pendekatan Penilaian
                  </th>
                  <th className="border border-black py-1 px-2 text-center w-[24%]">
                    Beri tanda (x) pada baris yang sesuai*
                  </th>
                </tr>
              </thead>
              <tbody>
                {model.bagianII.groups.map((grp) => (
                  <React.Fragment key={grp.headingUnderline}>
                    <tr className="bg-[#d9d9d9]">
                      <td colSpan={5} className="border border-black py-1 px-2">
                        {grp.headingPrefix}
                        <strong className="underline">{grp.headingUnderline}</strong>
                      </td>
                    </tr>
                    {grp.rows.map((r) => (
                      <tr
                        key={`${grp.headingUnderline}_${r.no}`}
                        className={r.marked ? 'bg-blue-50/70 font-semibold' : ''}
                      >
                        <td className="border border-black py-0.5 px-1.5 text-center">{r.no}.</td>
                        <td className="border border-black py-0.5 px-2">{r.kategori}</td>
                        <td className="border border-black py-0.5 px-2">{r.kondisi}</td>
                        <td className="border border-black py-0.5 px-2">{r.pendekatan}</td>
                        <td className="border border-black py-0.5 px-2 text-center font-bold text-[11pt]">
                          {r.marked ? 'X' : ''}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>

            <p className="text-[9pt] italic mt-1 leading-[1.15]">
              *Pilih hanya salah satu baris yang sesuai.
            </p>

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}

        {/* ================= BAGIAN III. DATA YANG TERSEDIA ================= */}
        {showPage('bagian3') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="III.  Data yang Tersedia" />

            <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] mb-3.5">
              <tbody>
                <tr>
                  <td className="border border-black py-1 px-2 w-[6%]">1.</td>
                  <td className="border border-black py-1 px-2 w-[30%]">Objek Penilaian</td>
                  <td className="border border-black py-1 px-1.5 w-[4%] text-center">:</td>
                  <td className="border border-black py-1 px-2 font-semibold">
                    {model.bagianIII.objekPenilaian}
                  </td>
                </tr>
                <tr>
                  <td className="border border-black py-1 px-2">2.</td>
                  <td className="border border-black py-1 px-2">Kategori Objek Penilaian</td>
                  <td className="border border-black py-1 px-1.5 text-center">:</td>
                  <td className="border border-black py-1 px-2 font-semibold">
                    {model.bagianIII.kategoriLabel}
                  </td>
                </tr>
                <tr>
                  <td className="border border-black py-1 px-2">3.</td>
                  <td className="border border-black py-1 px-2">Kondisi terkait Objek</td>
                  <td className="border border-black py-1 px-1.5 text-center">:</td>
                  <td className="border border-black py-1 px-2 font-semibold">
                    {model.bagianIII.kondisiLabel}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="text-[11pt] leading-[1.15] mb-1.5">
              <div>Data yang Tersedia</div>
              <div>a. untuk objek Penilaian berupa bisnis</div>
            </div>

            <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
              <thead>
                <tr className="bg-[#d9d9d9]">
                  <th className="border border-black py-1.5 px-1.5 text-center w-[6%]">No.</th>
                  <th className="border border-black py-1.5 px-2 text-center w-[22%]">
                    Data Makro Ekonomi
                  </th>
                  <th className="border border-black py-1.5 px-2 text-center w-[21%]">
                    Data Sektor Industri
                  </th>
                  <th className="border border-black py-1.5 px-2 text-center w-[29%]">
                    Data Objek Penilaian
                  </th>
                  <th className="border border-black py-1.5 px-2 text-center w-[22%]">
                    Keterangan
                  </th>
                </tr>
              </thead>
              <tbody>
                {model.bagianIII.rows.map((r) => (
                  <tr key={r.no}>
                    <td className="border border-black py-1 px-1.5 text-center align-top">
                      {r.no}.
                    </td>
                    <td className="border border-black py-1 px-2 align-top">{r.macroLabel}</td>
                    <td className="border border-black py-1 px-2 align-top">{r.industryLabel}</td>
                    <td className="border border-black py-1 px-2 align-top">{r.objectLabel}</td>
                    <td className="border border-black py-1 px-2 align-top text-slate-800">
                      {r.keterangan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {model.bagianIII.analystNotes.trim() && (
              <div className="mt-2 text-[9pt] italic leading-[1.15] text-slate-700">
                Catatan Penilai: {model.bagianIII.analystNotes}
              </div>
            )}

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}

        {/* ================= BAGIAN IV. PENGHITUNGAN NILAI (Tanpa Baris DIBULATKAN) ================= */}
        {showPage('bagian4') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="IV.  Penghitungan Nilai" />

            <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] mb-3">
              <tbody>
                <tr>
                  <td className="border border-black py-1 px-2 w-[26%]">Tanggal Penilaian</td>
                  <td className="border border-black py-1 px-1.5 w-[4%] text-center">:</td>
                  <td className="border border-black py-1 px-2 font-semibold">
                    {model.bagianIV.tanggalPenilaian}
                  </td>
                </tr>
                <tr>
                  <td className="border border-black py-1 px-2">Pendekatan</td>
                  <td className="border border-black py-1 px-1.5 text-center">:</td>
                  <td className="border border-black py-1 px-2 font-semibold">
                    {model.bagianIV.pendekatan}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="space-y-2.5 text-[11pt] leading-[1.15]">
              <div>
                <div className="font-semibold mb-0.5">Sumber Data</div>
                <div className="border border-black px-2.5 py-1.5 space-y-0.5 leading-[1.15]">
                  {model.bagianIV.sumberDataLines.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold mb-0.5">Metode Penilaian</div>
                <div className="border border-black px-2.5 py-1.5 leading-[1.15]">
                  {model.bagianIV.metodePenilaianText}
                </div>
              </div>

              <div>
                <div className="font-semibold mb-0.5">Asumsi dan Kondisi Pembatas</div>
                <div className="border border-black px-2.5 py-1.5 space-y-0.5 leading-[1.15]">
                  {model.bagianIV.asumsiPembatasLines.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold mb-1">Perhitungan</div>
                <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15]">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1.5 px-2 text-center w-[42%]">
                        URAIAN
                      </th>
                      <th className="border border-black py-1.5 px-2 text-center w-[22%]">
                        NILAI (Rp)
                      </th>
                      <th className="border border-black py-1.5 px-2 text-center w-[14%]">
                        FAKTOR DISKONTO
                      </th>
                      <th className="border border-black py-1.5 px-2 text-center w-[22%]">
                        PRESENT VALUE (Rp)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.bagianIV.calculationRows.map((row) => (
                      <tr
                        key={row.id}
                        className={row.isHighlight ? 'bg-[#d9d9d9] font-bold' : ''}
                      >
                        <td
                          className={`border border-black py-1 px-2 ${
                            row.isBold ? 'font-bold' : ''
                          } ${row.isItalic ? 'italic' : ''}`}
                        >
                          {row.uraian}
                        </td>
                        <td
                          className={`border border-black py-1 px-2 text-right tabular-nums ${
                            row.isBold ? 'font-bold' : ''
                          }`}
                        >
                          {row.nilaiDisplay}
                        </td>
                        <td
                          className={`border border-black py-1 px-2 text-right tabular-nums ${
                            row.isBold ? 'font-bold' : ''
                          }`}
                        >
                          {row.faktorDiskontoDisplay}
                        </td>
                        <td
                          className={`border border-black py-1 px-2 text-right tabular-nums ${
                            row.isBold ? 'font-bold' : ''
                          }`}
                        >
                          {row.presentValueDisplay}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}

        {/* ================= LAMPIRAN PENDUKUNG BAGIAN IV: WACC, DLOC, DLOM ================= */}
        {showPage('lampiran4') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="Lampiran Bagian IV — Rincian Perhitungan WACC, DLOC, dan DLOM" />

            <div className="space-y-4 text-[11pt] leading-[1.15]">
              {/* IV.A WACC / CAPM */}
              <div>
                <div className="font-bold mb-1">
                  A. Rincian Tingkat Diskonto (WACC / CAPM &amp; Hamada — Basis T-1 Tahun{' '}
                  {model.bagianIV.waccBasisYear})
                </div>
                <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1 px-2 text-left w-[38%]">Parameter</th>
                      <th className="border border-black py-1 px-2 text-center w-[12%]">Simbol</th>
                      <th className="border border-black py-1 px-2 text-right w-[16%]">Nilai</th>
                      <th className="border border-black py-1 px-2 text-left w-[34%]">
                        Sumber / Formula
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.bagianIV.waccLines.map((line, i) => {
                      const isKey = line.simbol === 'WACC' || line.simbol === 'Ke';
                      return (
                        <tr key={i} className={line.simbol === 'WACC' ? 'bg-slate-100 font-bold' : ''}>
                          <td className={`border border-black py-1 px-2 ${isKey ? 'font-bold' : ''}`}>
                            {line.parameter}
                          </td>
                          <td className="border border-black py-1 px-2 text-center">
                            {line.simbol}
                          </td>
                          <td
                            className={`border border-black py-1 px-2 text-right tabular-nums ${
                              isKey ? 'font-bold' : ''
                            }`}
                          >
                            {line.nilaiDisplay}
                          </td>
                          <td className="border border-black py-1 px-2 text-slate-800">
                            {line.sumber}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* IV.B DLOC */}
              <div>
                <div className="font-bold mb-1">
                  B. Rincian Skoring DLOC ({model.bagianIV.dlocSummary.profil}) — Rentang{' '}
                  {model.bagianIV.dlocSummary.rangeDisplay} · Diterapkan:{' '}
                  {model.bagianIV.dlocSummary.applied
                    ? formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2)
                    : '0,00% (Tidak Diterapkan)'}
                </div>
                <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1 px-1.5 text-center w-[7%]">No.</th>
                      <th className="border border-black py-1 px-2 text-left w-[42%]">Faktor DLOC</th>
                      <th className="border border-black py-1 px-2 text-left w-[39%]">
                        Kondisi / Pilihan Penilai
                      </th>
                      <th className="border border-black py-1 px-2 text-center w-[12%]">Skor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.bagianIV.dlocSummary.factors.map((f) => (
                      <tr key={f.no}>
                        <td className="border border-black py-0.5 px-1.5 text-center">{f.no}.</td>
                        <td className="border border-black py-0.5 px-2">{f.faktor}</td>
                        <td className="border border-black py-0.5 px-2">{f.pilihan}</td>
                        <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                          {f.skor}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={3} className="border border-black py-1 px-2">
                        Total Skor &amp; Indikasi DLOC:{' '}
                        {formatIdPct(model.bagianIV.dlocSummary.computedPct, 2)} (Diterapkan:{' '}
                        {formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2)})
                      </td>
                      <td className="border border-black py-1 px-2 text-center tabular-nums">
                        {model.bagianIV.dlocSummary.totalScore} /{' '}
                        {model.bagianIV.dlocSummary.maxScore}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* IV.C DLOM */}
              <div>
                <div className="font-bold mb-1">
                  C. Rincian Skoring DLOM ({model.bagianIV.dlomSummary.kodeGrid} /{' '}
                  {model.bagianIV.dlomSummary.kodeMnemonic}) — Rentang{' '}
                  {model.bagianIV.dlomSummary.rangeDisplay} · Diterapkan:{' '}
                  {model.bagianIV.dlomSummary.applied
                    ? formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2)
                    : '0,00%'}
                </div>
                <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1 px-1.5 text-center w-[7%]">No.</th>
                      <th className="border border-black py-1 px-2 text-left w-[42%]">Faktor DLOM</th>
                      <th className="border border-black py-1 px-2 text-left w-[39%]">
                        Kondisi / Pilihan Penilai
                      </th>
                      <th className="border border-black py-1 px-2 text-center w-[12%]">Skor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.bagianIV.dlomSummary.factors.map((f) => (
                      <tr key={f.no}>
                        <td className="border border-black py-0.5 px-1.5 text-center">{f.no}.</td>
                        <td className="border border-black py-0.5 px-2">{f.faktor}</td>
                        <td className="border border-black py-0.5 px-2">{f.pilihan}</td>
                        <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                          {f.skor}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={3} className="border border-black py-1 px-2">
                        Total Skor &amp; Indikasi DLOM:{' '}
                        {formatIdPct(model.bagianIV.dlomSummary.computedPct, 2)} (Diterapkan:{' '}
                        {formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2)})
                      </td>
                      <td className="border border-black py-1 px-2 text-center tabular-nums">
                        {model.bagianIV.dlomSummary.totalScore} /{' '}
                        {model.bagianIV.dlomSummary.maxScore}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}

        {/* ================= BAGIAN V. PERBANDINGAN NILAI + RINCIAN TAHAP 5 ================= */}
        {showPage('bagian5') && (
          <div
            className="kkpn-print-page mx-auto bg-white text-black shadow-md border border-slate-300 w-full max-w-[820px] p-8 md:p-12 leading-[1.15]"
            style={DOC_FONT_STYLE}
          >
            <KkpnKopSurat admin={admin} />
            <KkpnSectionBar title="V.  Perbandingan Nilai" />

            <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15]">
              <thead>
                <tr className="bg-[#d9d9d9]">
                  <th
                    rowSpan={2}
                    className="border border-black py-2 px-2 text-center align-middle w-[38%]"
                  >
                    URAIAN
                  </th>
                  <th colSpan={2} className="border border-black py-1.5 px-2 text-center">
                    MENURUT
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-black py-2 px-2 text-center align-middle w-[20%]"
                  >
                    SELISIH (Rp.)
                  </th>
                </tr>
                <tr className="bg-[#d9d9d9]">
                  <th className="border border-black py-1.5 px-2 text-center w-[21%]">
                    WAJIB PAJAK
                    <br />
                    (Rp.)
                  </th>
                  <th className="border border-black py-1.5 px-2 text-center w-[21%]">
                    PENILAI PAJAK
                    <br />
                    (Rp.)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-black py-4 px-2.5 align-top">
                    <div className="font-bold">PENILAIAN BISNIS</div>
                    <div className="font-bold mt-0.5">{model.bagianV.uraianObjek}</div>
                  </td>
                  <td className="border border-black py-4 px-2.5 text-right align-middle tabular-nums">
                    {formatIdSignedInt(model.bagianV.nilaiWajibPajak)}
                  </td>
                  <td className="border border-black py-4 px-2.5 text-right align-middle tabular-nums">
                    {formatIdSignedInt(model.bagianV.nilaiPenilaiPajak)}
                  </td>
                  <td className="border border-black py-4 px-2.5 text-right align-middle font-bold tabular-nums">
                    {formatIdSignedInt(model.bagianV.selisihNilai)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-black py-1.5 px-2.5 font-bold">Selisih Nilai</td>
                  <td className="border border-black py-1.5 px-2.5" />
                  <td className="border border-black py-1.5 px-2.5" />
                  <td className="border border-black py-1.5 px-2.5 text-right font-bold tabular-nums">
                    {formatIdSignedInt(model.bagianV.selisihNilai)}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="text-[9pt] italic text-slate-700 mt-1.5 leading-[1.15]">
              Basis pembanding Wajib Pajak: {model.bagianV.wpBasisLabel}.
            </p>

            {/* Catatan Tambahan — Identik dengan Rincian Mekanisme PPh & Tabel Alokasi Lapisan Tarif Progresif Tahap 5 */}
            <div className="mt-4 space-y-3 text-[11pt] leading-[1.15]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[11pt]">
                  Catatan Tambahan — Rincian Mekanisme Pengenaan Pajak Penghasilan (PPh) (Tahap 5):
                </div>
                <div className="text-[9pt] text-slate-700">
                  Regim: <span className="font-bold text-black">{s5.regimeShortLabel}</span>
                </div>
              </div>

              {/* 3-Row Tax Mechanism Table (Identical to Stage 5 Bagian 3) */}
              <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="border border-black py-1.5 px-2.5 text-left w-[28%]">URAIAN</th>
                    <th className="border border-black py-1.5 px-2.5 text-left w-[52%]">
                      KETERANGAN
                    </th>
                    <th className="border border-black py-1.5 px-2.5 text-right w-[20%]">
                      NILAI (RP)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-black py-2 px-2.5 font-bold align-top">
                      1. Dasar Pengenaan Pajak (
                      {s5.isGrossRegime ? 'Nilai Bruto FMV' : 'Capital Gain'})
                    </td>
                    <td className="border border-black py-2 px-2.5 align-top leading-[1.15]">
                      {s5.dppDescription}
                    </td>
                    <td className="border border-black py-2 px-2.5 text-right font-bold tabular-nums align-top">
                      {formatIdSignedInt(s5.dppAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black py-2 px-2.5 font-bold align-top">
                      2. Tarif PPh
                    </td>
                    <td className="border border-black py-2 px-2.5 align-top space-y-1">
                      <div className="font-bold">
                        {s5.regimeShortLabel} (Tarif Efektif Rata-Rata:{' '}
                        {formatIdPct(s5.tarifEfektifPct, 2)}):
                      </div>
                      {s5.bracketsProgressionFmv.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-[9pt] leading-[1.15] tabular-nums">
                          {s5.bracketsProgressionFmv.map((b) => (
                            <li key={b.bracketNumber}>
                              {b.label} ({b.ratePct}% &times; {formatIdInt(b.taxableInBracket)}) ={' '}
                              <strong>{formatIdInt(b.taxAmountInBracket)}</strong>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="text-[9pt] leading-[1.15]">{s5.taxRegimeExplanation}</div>
                      )}
                    </td>
                    <td className="border border-black py-2 px-2.5 text-right font-bold text-amber-800 tabular-nums align-top">
                      {formatIdPct(s5.tarifEfektifPct, 2)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/50 font-bold">
                    <td className="border border-black py-2 px-2.5">3. PPh Terutang</td>
                    <td className="border border-black py-2 px-2.5">
                      Total Potensi PPh Terutang atas{' '}
                      {s5.isGrossRegime ? 'Nilai Bruto Pengalihan Saham' : 'Capital Gain'}
                    </td>
                    <td className="border border-black py-2 px-2.5 text-right text-rose-700 tabular-nums">
                      {formatIdSignedInt(s5.potensiPphTerutang)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021) — Identical to Stage 5 */}
              {s5.bracketsProgressionFmv.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-900 text-[11pt]">
                      Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021):
                    </span>
                    <span className="text-[9pt] text-slate-600 tabular-nums">
                      Total Lapisan Terpakai: {s5.bracketsProgressionFmv.length} dari 5
                    </span>
                  </div>

                  <table className="w-full border-collapse border border-black text-[9pt] leading-[1.15]">
                    <thead>
                      <tr className="bg-amber-50 text-amber-950">
                        <th className="border border-black py-1.5 px-2 text-left w-[22%]">
                          Lapisan Tarif
                        </th>
                        <th className="border border-black py-1.5 px-2 text-left w-[34%]">
                          Batas Bracket
                        </th>
                        <th className="border border-black py-1.5 px-2 text-center w-[10%]">
                          Tarif (%)
                        </th>
                        <th className="border border-black py-1.5 px-2 text-right w-[17%]">
                          Penghasilan Kena Pajak (Rp)
                        </th>
                        <th className="border border-black py-1.5 px-2 text-right w-[17%]">
                          Potensi PPh Terutang (Rp)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {s5.bracketsProgressionFmv.map((b) => (
                        <tr key={b.bracketNumber}>
                          <td className="border border-black py-1 px-2 font-semibold">
                            {b.label}
                          </td>
                          <td className="border border-black py-1 px-2 text-slate-700">
                            {b.description}
                          </td>
                          <td className="border border-black py-1 px-2 text-center font-semibold text-amber-800 tabular-nums">
                            {b.ratePct}%
                          </td>
                          <td className="border border-black py-1 px-2 text-right tabular-nums">
                            {formatIdSignedInt(b.taxableInBracket)}
                          </td>
                          <td className="border border-black py-1 px-2 text-right font-semibold tabular-nums">
                            {formatIdSignedInt(b.taxAmountInBracket)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-amber-50/70 font-bold">
                        <td colSpan={2} className="border border-black py-1.5 px-2">
                          Total PPh Progresif Terutang
                        </td>
                        <td className="border border-black py-1.5 px-2 text-center text-amber-900 tabular-nums">
                          {formatIdPct(s5.tarifEfektifPct, 2)}
                        </td>
                        <td className="border border-black py-1.5 px-2 text-right tabular-nums">
                          {formatIdSignedInt(Math.max(0, s5.capitalGainFmv))}
                        </td>
                        <td className="border border-black py-1.5 px-2 text-right text-rose-700 tabular-nums">
                          {formatIdSignedInt(s5.potensiPphTerutang)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <KkpnSignatureBlock admin={admin} />
          </div>
        )}
      </div>
    </div>
  );
};
