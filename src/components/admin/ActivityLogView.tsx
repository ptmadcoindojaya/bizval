import React, { useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import {
  clearActivityLogs,
  getActivityLogs,
} from '../../storage/localAuthStore';
import { ActivityCategory, ActivityLog, SessionMetadata } from '../../types/auth';
import { formatDateTimeId } from '../../utils/formatters';

interface ActivityLogViewProps {
  session: SessionMetadata;
  logVersion: number;
  onLogsCleared: () => void;
}

const CATEGORY_LABELS: Record<ActivityCategory | 'all', string> = {
  all: 'Semua',
  auth: 'Autentikasi',
  user_management: 'Manajemen User',
  project: 'Kasus',
  stage_tool: 'Kalkulasi Deterministik',
  agent_run: 'Analisis Sistem',
  checkpoint: 'Persetujuan',
  export: 'Export',
};

const VISIBLE_FILTER_CATEGORIES: Array<ActivityCategory | 'all'> = [
  'all',
  'auth',
  'user_management',
  'project',
  'stage_tool',
  'export',
];

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({
  session,
  logVersion,
  onLogsCleared,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ActivityCategory | 'all'>('all');

  // Re-read on render/version bump
  void logVersion;
  const logs: ActivityLog[] = getActivityLogs();

  const filtered = logs.filter((entry) => {
    const matchCat = categoryFilter === 'all' || entry.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      entry.username.toLowerCase().includes(q) ||
      entry.fullName.toLowerCase().includes(q) ||
      entry.action.toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const handleExportLogs = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      activeSession: session,
      logs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valuasipajak-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    clearActivityLogs(session);
    onLogsCleared();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Log Aktivitas &amp; Metadata Sesi Lokal</h1>
          <p className="text-sm text-slate-600 mt-1">
            Rekam jejak lokal seluruh aksi pengguna, kalkulasi deterministik, manajemen kasus, dan ekspor dokumen penilaian.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportLogs}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Log JSON
          </button>
          {session.role === 'admin' && (
            <button
              type="button"
              onClick={handleClear}
              className="px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan Log
            </button>
          )}
        </div>
      </div>

      {/* Active Session Metadata Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="text-xs font-semibold text-slate-900 mb-3">Metadata Sesi Kerja Aktif</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-slate-500">User Aktif</div>
            <div className="font-medium text-slate-900 mt-0.5">
              {session.fullName} <span className="num text-slate-500">({session.username})</span>
            </div>
          </div>
          <div>
            <div className="text-slate-500">Role &amp; ID Sesi</div>
            <div className="font-medium text-slate-900 mt-0.5">
              {session.role === 'admin' ? 'Administrator' : 'User Penilai'} &middot;{' '}
              <span className="num text-slate-600">{session.sessionId}</span>
            </div>
          </div>
          <div>
            <div className="text-slate-500">Waktu Login</div>
            <div className="num font-medium text-slate-900 mt-0.5">{formatDateTimeId(session.loggedInAt)}</div>
          </div>
          <div>
            <div className="text-slate-500">Aktivitas Terakhir</div>
            <div className="num font-medium text-slate-900 mt-0.5">{formatDateTimeId(session.lastActivityAt)}</div>
          </div>
        </div>
      </div>

      {/* Filter & Log Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter aksi, user, atau detail..."
              className="w-full h-9 pl-9 pr-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            {VISIBLE_FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Aksi</th>
                <th className="py-2.5 px-4">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Tidak ada catatan aktivitas yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 num text-slate-600 whitespace-nowrap">
                      {formatDateTimeId(item.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{item.fullName}</span>
                      <span className="text-slate-400 mx-1">&middot;</span>
                      <span className="num text-slate-500">{item.username}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {CATEGORY_LABELS[item.category]}
                      {item.stageId ? ` / Tahap ${item.stageId}` : ''}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {item.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-md">{item.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
