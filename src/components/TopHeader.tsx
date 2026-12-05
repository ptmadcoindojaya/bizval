import React, { useRef } from 'react';
import {
  Save,
  Check,
  Download,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
} from 'lucide-react';
import { AgentStageId, STAGE_DEFINITIONS } from '../types/agent';
import { WorkspaceSection } from './Sidebar';

interface TopHeaderProps {
  companyName: string;
  hasActiveProject: boolean;
  activeSection: WorkspaceSection;
  activeStage: AgentStageId;
  savedJustNow: boolean;
  isSidebarVisible: boolean;
  workspaceTheme: 'dark' | 'light';
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onSaveNow: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  companyName,
  hasActiveProject,
  activeSection,
  activeStage,
  savedJustNow,
  isSidebarVisible,
  workspaceTheme,
  onToggleSidebar,
  onToggleTheme,
  onSaveNow,
  onExportJson,
  onImportJsonFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageDef = STAGE_DEFINITIONS.find((s) => s.id === activeStage)!;
  const currentCrumb =
    activeSection === 'users'
      ? 'Manajemen User Lokal'
      : activeSection === 'logs'
        ? 'Log Aktivitas & Sesi'
        : !hasActiveProject
          ? 'Workspace Kosong'
          : activeSection === 'identity'
            ? 'Identitas Wajib Pajak'
            : `Tahap ${stageDef.id}: ${stageDef.shortLabel}`;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset value immediately so the user can re-import the same filename consecutively
    e.target.value = '';
    if (file) {
      onImportJsonFile(file);
    }
  };

  return (
    <header className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 z-20">
      <div className="flex items-center gap-2.5 text-xs text-slate-500 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarVisible ? 'Sembunyikan Navigasi' : 'Tampilkan Navigasi'}
          aria-expanded={isSidebarVisible}
          title={isSidebarVisible ? 'Sembunyikan Navigasi' : 'Tampilkan Navigasi'}
          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors shrink-0 cursor-pointer inline-flex items-center justify-center"
        >
          {isSidebarVisible ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4 text-blue-700" />
          )}
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-slate-800 truncate max-w-[180px] sm:max-w-[220px]">
            {hasActiveProject ? companyName || 'Kasus Penilaian' : 'Belum Ada Kasus Aktif'}
          </span>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-medium truncate">{currentCrumb}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Pilih file cadangan JSON untuk dimuat"
        />

        <button
          type="button"
          onClick={onExportJson}
          disabled={!hasActiveProject}
          title={
            hasActiveProject
              ? 'Unduh seluruh state kasus penilaian (Identitas WP & Tahap 1–6) ke file .json lokal'
              : 'Buat kasus baru atau muat file JSON terlebih dahulu'
          }
          className="px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-blue-700" />
          <span>Simpan JSON</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Muat ulang seluruh state kasus penilaian dari file cadangan .json lokal"
          className="px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-emerald-700" />
          <span>Muat JSON</span>
        </button>

        <button
          type="button"
          onClick={onSaveNow}
          disabled={!hasActiveProject}
          className="px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {savedJustNow ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              <span>Tersimpan Lokal</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Lokal</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={workspaceTheme === 'dark' ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap'}
          aria-pressed={workspaceTheme === 'dark'}
          title={workspaceTheme === 'dark' ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap'}
          className="p-1.5 text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          {workspaceTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-700" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
};
