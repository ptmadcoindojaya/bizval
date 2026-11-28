import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Download,
  Upload,
  KeyRound,
  Power,
  CheckCircle2,
  AlertCircle,
  Search,
} from 'lucide-react';
import {
  createLocalUser,
  exportUsersPayload,
  getUsers,
  importUsersPayload,
  resetLocalUserPassword,
  toggleLocalUserStatus,
} from '../../storage/localAuthStore';
import { LocalUser, SessionMetadata, UserRole } from '../../types/auth';
import { formatDateTimeId } from '../../utils/formatters';

interface UserManagementViewProps {
  session: SessionMetadata;
  onUsersChanged: () => void;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  session,
  onUsersChanged,
}) => {
  const [users, setUsers] = useState<LocalUser[]>(() => getUsers());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Create user form
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [newPassword, setNewPassword] = useState('');

  // Reset password inline state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  // Import state
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (session.role !== 'admin') {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-xl">
        <h2 className="text-lg font-semibold text-slate-900">Akses Terbatas</h2>
        <p className="text-sm text-slate-600 mt-2">
          Modul Manajemen User Lokal hanya dapat diakses oleh akun dengan role Administrator.
        </p>
      </div>
    );
  }

  const refresh = () => {
    setUsers(getUsers());
    onUsersChanged();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await createLocalUser(session, {
        username: newUsername,
        fullName: newFullName,
        role: newRole,
        initialPassword: newPassword,
      });
      setNewUsername('');
      setNewFullName('');
      setNewRole('user');
      setNewPassword('');
      refresh();
      setFeedback({
        type: 'success',
        text: `User "${created.username}" (${created.role}) berhasil ditambahkan dengan hash SHA-256.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menambahkan user.',
      });
    }
  };

  const handleToggleActive = (userId: string) => {
    setFeedback(null);
    try {
      const updated = toggleLocalUserStatus(session, userId);
      refresh();
      setFeedback({
        type: 'success',
        text: `Status user "${updated.username}" diubah menjadi ${updated.isActive ? 'Aktif' : 'Nonaktif'}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengubah status user.',
      });
    }
  };

  const handleConfirmResetPassword = async (userId: string) => {
    setFeedback(null);
    try {
      const updated = await resetLocalUserPassword(session, userId, resetPasswordValue);
      setResetTargetId(null);
      setResetPasswordValue('');
      refresh();
      setFeedback({
        type: 'success',
        text: `Password untuk "${updated.username}" berhasil direset.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mereset password.',
      });
    }
  };

  const handleExportJson = () => {
    setFeedback(null);
    try {
      const payload = exportUsersPayload(session);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `valuasipajak-users-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onUsersChanged();
      setFeedback({
        type: 'success',
        text: `Berhasil mengekspor ${payload.users.length} user lokal ke file JSON.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengekspor daftar user.',
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const rawText = await file.text();
      const result = importUsersPayload(session, rawText, importMode);
      refresh();
      setFeedback({
        type: 'success',
        text: `Import JSON berhasil (${importMode === 'merge' ? 'Gabung' : 'Ganti Semua'}): ${result.importedCount} akun diproses, total ${result.totalUsers} akun tersimpan.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor file JSON.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      !search.trim() ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.fullName.toLowerCase().includes(search.toLowerCase());
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && u.isActive) ||
      (statusFilter === 'inactive' && !u.isActive);
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Manajemen User Lokal</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola akun penilai yang tersimpan di localStorage browser dengan enkripsi hash SHA-256.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-slate-200 bg-white rounded-md p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setImportMode('merge')}
              className={`px-2.5 py-1.5 rounded font-medium transition-colors whitespace-nowrap ${
                importMode === 'merge' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mode Gabung
            </button>
            <button
              type="button"
              onClick={() => setImportMode('replace')}
              className={`px-2.5 py-1.5 rounded font-medium transition-colors whitespace-nowrap ${
                importMode === 'replace' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mode Ganti
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-md border text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Add New User Panel */}
      <form onSubmit={handleCreateUser} className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-4 h-4 text-blue-700" />
          <h2 className="text-sm font-semibold text-slate-900">Tambah User Baru</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="mis. budi.penilai"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Budi Santoso, MAPPI"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="user">User (Penilai)</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password Awal</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 6 karakter"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
          >
            Simpan User
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari username atau nama..."
              className="w-full h-9 pl-9 pr-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            {(['all', 'active', 'inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? `Semua (${users.length})` : st === 'active' ? 'Aktif' : 'Nonaktif'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Username &amp; Nama</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Hash SHA-256</th>
                <th className="py-2.5 px-4">Login Terakhir</th>
                <th className="py-2.5 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredUsers.map((u) => {
                const isSelf = u.id === session.userId;
                return (
                  <React.Fragment key={u.id}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {u.fullName}
                          {isSelf && <span className="ml-2 text-xs font-normal text-blue-700">(Anda)</span>}
                        </div>
                        <div className="num text-xs text-slate-500">{u.username}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">
                        {u.role === 'admin' ? 'Administrator' : 'User Penilai'}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span className={u.isActive ? 'text-emerald-700' : 'text-red-700'}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 num text-xs text-slate-500">
                        {u.passwordHash.slice(0, 14)}&hellip;
                      </td>
                      <td className="py-3 px-4 num text-xs text-slate-600">
                        {formatDateTimeId(u.lastLoginAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(resetTargetId === u.id ? null : u.id);
                              setResetPasswordValue('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Power className="w-3.5 h-3.5" />
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {resetTargetId === u.id && (
                      <tr className="bg-slate-50">
                        <td colSpan={6} className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-xs font-medium text-slate-700">
                              Password baru untuk <strong className="num">{u.username}</strong>:
                            </span>
                            <input
                              type="password"
                              minLength={6}
                              value={resetPasswordValue}
                              onChange={(e) => setResetPasswordValue(e.target.value)}
                              placeholder="Min. 6 karakter"
                              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-md w-60 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmResetPassword(u.id)}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
                            >
                              Simpan Password Baru
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetTargetId(null)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                            >
                              Batal
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
