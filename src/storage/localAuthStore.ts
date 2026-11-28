import {
  ActivityCategory,
  ActivityLog,
  LocalUser,
  SessionMetadata,
  UserExportPayload,
  UserRole,
} from '../types/auth';
import { generateId, hashPassword, verifyPassword } from './crypto';

const USERS_KEY = 'valuasipajak_users_v1';
const SESSION_KEY = 'valuasipajak_session_v1';
const LOGS_KEY = 'valuasipajak_activity_logs_v1';

export const DEFAULT_ADMIN_USERNAME = 'admin';
export const DEFAULT_ADMIN_INITIAL_PASSWORD = 'Admin123!';
export const DEFAULT_PENILAI_INITIAL_PASSWORD = 'badakjawa';

const DEFAULT_PENILAI_SEEDS: ReadonlyArray<{
  username: string;
  fullName: string;
  role: UserRole;
}> = [
  { username: 'penilai1', fullName: 'Penilai 1', role: 'user' },
  { username: 'penilai2', fullName: 'Penilai 2', role: 'user' },
  { username: 'penilai3', fullName: 'Penilai 3', role: 'user' },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getUsers(): LocalUser[] {
  return readJson<LocalUser[]>(USERS_KEY, []);
}

function saveUsers(users: LocalUser[]): void {
  writeJson(USERS_KEY, users);
}

/**
 * Seeds default Admin account and 3 default User (Penilai) accounts (`penilai1`, `penilai2`, `penilai3`)
 * when missing in localStorage, without ever overwriting existing accounts, password resets, or status changes.
 */
export async function ensureDefaultAdminSeeded(): Promise<{ seededNow: boolean; users: LocalUser[] }> {
  const existing = getUsers();
  const existingUsernames = new Set(existing.map((u) => u.username.toLowerCase()));
  const now = new Date().toISOString();
  const newlySeeded: LocalUser[] = [];

  if (existing.length === 0) {
    const { hash, salt } = await hashPassword(DEFAULT_ADMIN_INITIAL_PASSWORD);
    newlySeeded.push({
      id: generateId('usr'),
      username: DEFAULT_ADMIN_USERNAME,
      fullName: 'Administrator Penilai Utama',
      role: 'admin',
      passwordHash: hash,
      passwordSalt: salt,
      isActive: true,
      isDefaultAdmin: true,
      createdAt: now,
      updatedAt: now,
    });
    existingUsernames.add(DEFAULT_ADMIN_USERNAME);
  }

  for (const seed of DEFAULT_PENILAI_SEEDS) {
    if (existingUsernames.has(seed.username)) continue;
    const { hash, salt } = await hashPassword(DEFAULT_PENILAI_INITIAL_PASSWORD);
    newlySeeded.push({
      id: generateId('usr'),
      username: seed.username,
      fullName: seed.fullName,
      role: seed.role,
      passwordHash: hash,
      passwordSalt: salt,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    existingUsernames.add(seed.username);
  }

  if (newlySeeded.length === 0) {
    return { seededNow: false, users: existing };
  }

  const merged = [...existing, ...newlySeeded];
  saveUsers(merged);
  return { seededNow: true, users: merged };
}

export function isOnlyDefaultAdminUnchanged(): boolean {
  const users = getUsers();
  return users.length === 1 && users[0].username === DEFAULT_ADMIN_USERNAME && Boolean(users[0].isDefaultAdmin);
}

export function getActiveSession(): SessionMetadata | null {
  return readJson<SessionMetadata | null>(SESSION_KEY, null);
}

export function updateSessionMetadata(
  patch: Partial<SessionMetadata>,
  expectedUserId?: string
): SessionMetadata | null {
  const current = getActiveSession();
  if (!current) return null;
  if (expectedUserId && current.userId !== expectedUserId) return null;
  const updated: SessionMetadata = {
    ...current,
    ...patch,
    lastActivityAt: new Date().toISOString(),
  };
  writeJson(SESSION_KEY, updated);
  return updated;
}

export function getActivityLogs(): ActivityLog[] {
  return readJson<ActivityLog[]>(LOGS_KEY, []);
}

export function appendActivityLog(params: {
  category: ActivityCategory;
  action: string;
  details: string;
  stageId?: number;
  sessionOverride?: SessionMetadata;
}): ActivityLog {
  const session = params.sessionOverride ?? getActiveSession();
  const entry: ActivityLog = {
    id: generateId('log'),
    timestamp: new Date().toISOString(),
    sessionId: session?.sessionId ?? 'system',
    userId: session?.userId ?? 'system',
    username: session?.username ?? 'system',
    fullName: session?.fullName ?? 'Sistem Lokal',
    role: session?.role ?? 'admin',
    category: params.category,
    stageId: params.stageId,
    action: params.action,
    details: params.details,
  };

  const existing = getActivityLogs();
  const next = [entry, ...existing].slice(0, 500);
  writeJson(LOGS_KEY, next);
  return entry;
}

export function clearActivityLogs(actor: SessionMetadata): void {
  if (actor.role !== 'admin') {
    throw new Error('Hanya Administrator yang dapat membersihkan log aktivitas lokal.');
  }
  writeJson(LOGS_KEY, []);
  appendActivityLog({
    category: 'user_management',
    action: 'Bersihkan Log Aktivitas',
    details: `Log aktivitas lokal dibersihkan oleh ${actor.fullName} (${actor.username}).`,
    sessionOverride: actor,
  });
}

export async function loginLocalUser(
  usernameInput: string,
  passwordInput: string
): Promise<{ ok: true; session: SessionMetadata; user: LocalUser } | { ok: false; error: string }> {
  await ensureDefaultAdminSeeded();
  const normalizedUsername = usernameInput.trim().toLowerCase();
  const users = getUsers();
  const found = users.find((u) => u.username.toLowerCase() === normalizedUsername);

  if (!found) {
    return { ok: false, error: 'Username atau password tidak sesuai.' };
  }
  if (!found.isActive) {
    return { ok: false, error: 'Akun ini sedang dinonaktifkan oleh Administrator.' };
  }

  const valid = await verifyPassword(passwordInput, found.passwordHash, found.passwordSalt);
  if (!valid) {
    return { ok: false, error: 'Username atau password tidak sesuai.' };
  }

  const now = new Date().toISOString();
  const updatedUsers = users.map((u) => (u.id === found.id ? { ...u, lastLoginAt: now } : u));
  saveUsers(updatedUsers);

  const session: SessionMetadata = {
    sessionId: generateId('sess'),
    userId: found.id,
    username: found.username,
    fullName: found.fullName,
    role: found.role,
    loggedInAt: now,
    lastActivityAt: now,
    browserInfo: navigator.userAgent.slice(0, 120),
  };

  writeJson(SESSION_KEY, session);
  appendActivityLog({
    category: 'auth',
    action: 'Login Sesi Kerja',
    details: `${found.fullName} (${found.username} · ${found.role}) masuk ke workspace lokal.`,
    sessionOverride: session,
  });

  return { ok: true, session, user: { ...found, lastLoginAt: now } };
}

export function logoutLocalUser(): void {
  const session = getActiveSession();
  if (session) {
    appendActivityLog({
      category: 'auth',
      action: 'Logout Sesi Kerja',
      details: `${session.fullName} (${session.username}) mengakhiri sesi kerja.`,
      sessionOverride: session,
    });
  }
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Menghapus penanda sesi aktif secara senyap saat aplikasi pertama kali dimuat atau di-refresh
 * agar pengguna selalu diarahkan ke halaman Login tanpa menghapus data akun maupun workspace lokal.
 */
export function clearActiveSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

function assertAdmin(actor: SessionMetadata): void {
  if (actor.role !== 'admin') {
    throw new Error('Akses ditolak: tindakan ini khusus untuk role Administrator.');
  }
}

export async function createLocalUser(
  actor: SessionMetadata,
  input: {
    username: string;
    fullName: string;
    role: UserRole;
    initialPassword: string;
  }
): Promise<LocalUser> {
  assertAdmin(actor);
  const cleanUsername = input.username.trim().toLowerCase();
  const cleanName = input.fullName.trim();

  if (!cleanUsername || cleanUsername.length < 3) {
    throw new Error('Username minimal 3 karakter.');
  }
  if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
    throw new Error('Username hanya boleh mengandung huruf kecil, angka, titik, underscore, atau tanda hubung.');
  }
  if (!cleanName) {
    throw new Error('Nama lengkap wajib diisi.');
  }
  if (input.initialPassword.length < 6) {
    throw new Error('Password awal minimal 6 karakter.');
  }

  const users = getUsers();
  if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    throw new Error(`Username "${cleanUsername}" sudah digunakan.`);
  }

  const now = new Date().toISOString();
  const { hash, salt } = await hashPassword(input.initialPassword);
  const newUser: LocalUser = {
    id: generateId('usr'),
    username: cleanUsername,
    fullName: cleanName,
    role: input.role,
    passwordHash: hash,
    passwordSalt: salt,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  saveUsers([...users, newUser]);
  appendActivityLog({
    category: 'user_management',
    action: 'Tambah User Baru',
    details: `Menambahkan user "${newUser.username}" (${newUser.fullName}) dengan role ${newUser.role}.`,
    sessionOverride: actor,
  });

  return newUser;
}

export function toggleLocalUserStatus(actor: SessionMetadata, targetUserId: string): LocalUser {
  assertAdmin(actor);
  const users = getUsers();
  const target = users.find((u) => u.id === targetUserId);
  if (!target) {
    throw new Error('User tidak ditemukan.');
  }
  if (target.id === actor.userId) {
    throw new Error('Administrator tidak dapat menonaktifkan akun yang sedang digunakan login.');
  }

  const activeAdmins = users.filter((u) => u.role === 'admin' && u.isActive);
  if (target.role === 'admin' && target.isActive && activeAdmins.length <= 1) {
    throw new Error('Minimal harus ada 1 akun Administrator yang aktif.');
  }

  const now = new Date().toISOString();
  const updated: LocalUser = {
    ...target,
    isActive: !target.isActive,
    updatedAt: now,
  };

  saveUsers(users.map((u) => (u.id === targetUserId ? updated : u)));
  appendActivityLog({
    category: 'user_management',
    action: updated.isActive ? 'Aktifkan User' : 'Nonaktifkan User',
    details: `Status user "${updated.username}" diubah menjadi ${updated.isActive ? 'Aktif' : 'Nonaktif'}.`,
    sessionOverride: actor,
  });

  return updated;
}

export async function resetLocalUserPassword(
  actor: SessionMetadata,
  targetUserId: string,
  newPassword: string
): Promise<LocalUser> {
  assertAdmin(actor);
  if (newPassword.length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }
  const users = getUsers();
  const target = users.find((u) => u.id === targetUserId);
  if (!target) {
    throw new Error('User tidak ditemukan.');
  }

  const now = new Date().toISOString();
  const { hash, salt } = await hashPassword(newPassword);
  const updated: LocalUser = {
    ...target,
    passwordHash: hash,
    passwordSalt: salt,
    isDefaultAdmin: false,
    updatedAt: now,
  };

  saveUsers(users.map((u) => (u.id === targetUserId ? updated : u)));
  appendActivityLog({
    category: 'user_management',
    action: 'Reset Password User',
    details: `Password user "${updated.username}" telah direset (hash SHA-256 diperbarui).`,
    sessionOverride: actor,
  });

  return updated;
}

export function exportUsersPayload(actor: SessionMetadata): UserExportPayload {
  assertAdmin(actor);
  const payload: UserExportPayload = {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    exportedBy: `${actor.fullName} (${actor.username})`,
    users: getUsers(),
  };

  appendActivityLog({
    category: 'export',
    action: 'Export Daftar User JSON',
    details: `Mengekspor ${payload.users.length} akun user lokal ke file JSON.`,
    sessionOverride: actor,
  });

  return payload;
}

export function importUsersPayload(
  actor: SessionMetadata,
  rawJson: string,
  mode: 'merge' | 'replace'
): { importedCount: number; totalUsers: number } {
  assertAdmin(actor);

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Format file JSON tidak valid.');
  }

  const candidateUsers = Array.isArray(parsed)
    ? parsed
    : (parsed as Partial<UserExportPayload>)?.users;

  if (!Array.isArray(candidateUsers) || candidateUsers.length === 0) {
    throw new Error('File JSON tidak mengandung array "users" yang valid.');
  }

  const validated: LocalUser[] = candidateUsers.map((item, idx) => {
    const u = item as Partial<LocalUser>;
    if (
      !u.id ||
      !u.username ||
      !u.fullName ||
      (u.role !== 'admin' && u.role !== 'user') ||
      !u.passwordHash ||
      !u.passwordSalt ||
      typeof u.isActive !== 'boolean'
    ) {
      throw new Error(`Struktur data user pada baris ke-${idx + 1} tidak lengkap atau tidak valid.`);
    }
    return {
      id: String(u.id),
      username: String(u.username).trim().toLowerCase(),
      fullName: String(u.fullName).trim(),
      role: u.role,
      passwordHash: String(u.passwordHash),
      passwordSalt: String(u.passwordSalt),
      isActive: u.isActive,
      isDefaultAdmin: Boolean(u.isDefaultAdmin),
      createdAt: u.createdAt ?? new Date().toISOString(),
      updatedAt: u.updatedAt ?? new Date().toISOString(),
      lastLoginAt: u.lastLoginAt,
    };
  });

  let nextUsers: LocalUser[];
  if (mode === 'replace') {
    nextUsers = validated;
  } else {
    const existing = getUsers();
    const mapByUsername = new Map<string, LocalUser>();
    existing.forEach((u) => mapByUsername.set(u.username.toLowerCase(), u));
    validated.forEach((u) => mapByUsername.set(u.username.toLowerCase(), u));
    nextUsers = Array.from(mapByUsername.values());
  }

  const hasActiveAdmin = nextUsers.some((u) => u.role === 'admin' && u.isActive);
  if (!hasActiveAdmin) {
    throw new Error('Import dibatalkan: daftar hasil import harus memiliki minimal 1 Administrator aktif.');
  }

  saveUsers(nextUsers);
  appendActivityLog({
    category: 'user_management',
    action: `Import Daftar User JSON (${mode === 'merge' ? 'Gabung' : 'Ganti Semua'})`,
    details: `Mengimpor ${validated.length} user; total user aktif tersimpan: ${nextUsers.length}.`,
    sessionOverride: actor,
  });

  return { importedCount: validated.length, totalUsers: nextUsers.length };
}
