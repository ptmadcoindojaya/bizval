import React, { useState } from 'react';
import {
  Users,
  History,
  LogOut,
  Plus,
  FolderOpen,
  Trash2,
  Building2,
  X,
} from 'lucide-react';
import { AgentStageId, STAGE_DEFINITIONS } from '../types/agent';
import { SessionMetadata } from '../types/auth';
import { ValuationProject } from '../types/valuation';
import { BizvalLogo } from './common/BizvalLogo';

export type WorkspaceSection = 'identity' | 'stage' | 'users' | 'logs';

interface SidebarProps {
  session: SessionMetadata;
  projects: ValuationProject[];
  activeProject: ValuationProject | null;
  activeSection: WorkspaceSection;
  activeStage: AgentStageId;
  workspaceTheme?: 'dark' | 'light';
  onSelectStage: (stage: AgentStageId) => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (companyName: string) => void;
  onDeleteProject: (projectId: string) => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  session,
  projects,
  activeProject,
  activeSection,
  activeStage,
  workspaceTheme = 'light',
  onSelectStage,
  onSelectSection,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onLogout,
  onCloseMobile,
}) => {
  const [creatingNew, setCreatingNew] = useState(false);
  const [newCaseName, setNewCaseName] = useState('');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaseName.trim()) return;
    onCreateProject(newCaseName.trim());
    setNewCaseName('');
    setCreatingNew(false);
  };

  const activeNavClass =
    workspaceTheme === 'dark' ? 'bg-blue-700 text-white' : 'bg-slate-900 text-white';

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col h-screen sticky top-0">
      {/* Brand Header */}
      <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <BizvalLogo size="sm" surface={workspaceTheme} />
          <span className="font-semibold text-slate-900 tracking-tight whitespace-nowrap">
            Bizval
          </span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup navigasi"
            className="md:hidden p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Local Case Switcher */}
      <div className="p-4 border-b border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" />
            Kasus Lokal ({projects.length})
          </span>
          <button
            type="button"
            onClick={() => setCreatingNew((v) => !v)}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-0.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Baru
          </button>
        </div>

        {creatingNew ? (
          <form onSubmit={handleCreateSubmit} className="space-y-2">
            <input
              type="text"
              autoFocus
              value={newCaseName}
              onChange={(e) => setNewCaseName(e.target.value)}
              placeholder="Nama Wajib Pajak..."
              className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded"
              >
                Buat Kasus
              </button>
              <button
                type="button"
                onClick={() => setCreatingNew(false)}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
              >
                Batal
              </button>
            </div>
          </form>
        ) : activeProject ? (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Pilih kasus penilaian lokal"
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="flex-1 min-w-0 h-8 px-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600 truncate"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.metadata.companyName || 'Kasus Tanpa Nama'}
                </option>
              ))}
            </select>
            <button
              type="button"
              title="Hapus kasus aktif"
              aria-label="Hapus kasus aktif"
              onClick={() => onDeleteProject(activeProject.id)}
              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="px-2.5 py-2 text-[11px] text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded">
            Belum ada kasus tersimpan untuk akun ini. Klik <strong className="text-slate-700">+ Baru</strong> atau <strong className="text-slate-700">Muat JSON</strong>.
          </div>
        )}
      </div>

      {/* Identity + 6-Stage Pipeline Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        <div>
          <div className="px-2 mb-2 text-xs font-medium text-slate-500">Registrasi Kasus</div>
          <button
            type="button"
            disabled={!activeProject}
            onClick={() => onSelectSection('identity')}
            className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed ${
              activeProject && activeSection === 'identity'
                ? activeNavClass
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <div className="min-w-0 flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="text-xs font-medium truncate">Identitas Wajib Pajak</span>
            </div>
            {activeProject && (
              <span
                className={`num text-[11px] shrink-0 ${
                  activeSection === 'identity' ? 'text-blue-300' : 'text-slate-500'
                }`}
              >
                T={activeProject.metadata.valuationYear}
              </span>
            )}
          </button>
        </div>

        <div className="pt-3 border-t border-slate-200">
          <div className="px-2 mb-2 text-xs font-medium text-slate-500">
            Alur Penilaian (6 Tahap)
          </div>
          <div className="space-y-0.5">
            {STAGE_DEFINITIONS.map((stage) => {
              const isSelected = Boolean(activeProject) && activeSection === 'stage' && activeStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!activeProject}
                  onClick={() => onSelectStage(stage.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed ${
                    isSelected
                      ? activeNavClass
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className={`num text-xs font-medium shrink-0 ${
                        isSelected ? 'text-blue-300' : 'text-slate-500'
                      }`}
                    >
                      0{stage.id}.
                    </span>
                    <span className="text-xs font-medium truncate">{stage.shortLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Governance & Local Admin */}
        <div className="pt-3 border-t border-slate-200">
          <div className="px-2 mb-2 text-xs font-medium text-slate-500">Tata Kelola Lokal</div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectSection('logs')}
              className={`w-full text-left px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-2 transition-colors ${
                activeSection === 'logs'
                  ? activeNavClass
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>Log Aktivitas &amp; Sesi</span>
            </button>

            {session.role === 'admin' && (
              <button
                type="button"
                onClick={() => onSelectSection('users')}
                className={`w-full text-left px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-2 transition-colors ${
                  activeSection === 'users'
                    ? activeNavClass
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Manajemen User Lokal</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Active User Footer */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">{session.fullName}</div>
            <div className="text-xs text-slate-500 truncate">
              <span className="num">{session.username}</span> &middot;{' '}
              {session.role === 'admin' ? 'Admin' : 'User'}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar dari sesi lokal"
            className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
