import React, { useState } from 'react';
import { Lock, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { loginLocalUser } from '../storage/localAuthStore';
import { SessionMetadata } from '../types/auth';
import { STAGE_DEFINITIONS } from '../types/agent';

interface LoginViewProps {
  onLoginSuccess: (session: SessionMetadata) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await loginLocalUser(username, password);
      if (!result.ok) {
        setError(result.error);
      } else {
        onLoginSuccess(result.session);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memproses login lokal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Left Institutional Overview Panel */}
      <div className="lg:col-span-7 bg-slate-900 text-slate-100 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3 mb-12">
            <div className="w-9 h-9 rounded-md bg-blue-600 flex items-center justify-center text-white font-semibold text-sm tracking-tight">
              VP
            </div>
            <span className="text-lg font-semibold tracking-tight text-white">ValuasiPajak</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight max-w-xl mb-5">
            Workspace Penilaian Saham &amp; Bisnis untuk Tujuan Perpajakan
          </h1>
          <p className="text-slate-300 text-base leading-relaxed max-w-xl mb-10">
            Aplikasi penilaian saham dan bisnis untuk tujuan perpajakan berbasis kalkulasi finansial
            deterministik sesuai ketentuan PMK Nomor 79 Tahun 2023 dan SE-2/PJ/2026. Seluruh data akun,
            kertas kerja penilaian (KKPn), draf laporan (LPn), dan log aktivitas tersimpan 100% lokal di
            perangkat ini tanpa database eksternal.
          </p>

          <div className="border-t border-slate-800 pt-8">
            <h2 className="text-xs font-medium text-slate-400 tracking-wide mb-5">
              Alur Kerja Terstruktur 6 Tahap
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              {STAGE_DEFINITIONS.map((stage) => (
                <div key={stage.id} className="space-y-1">
                  <div className="text-sm font-medium text-white">
                    <span className="num text-blue-400 mr-2">0{stage.id}.</span>
                    {stage.shortLabel}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{stage.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            Penyimpanan 100% Lokal (localStorage)
          </span>
          <span aria-hidden="true">&middot;</span>
          <span>Hashing Password SHA-256 (Web Crypto API)</span>
          <span aria-hidden="true">&middot;</span>
          <span>Tanpa Cloud Database</span>
        </div>
      </div>

      {/* Right Local Login Form */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8">
          <div className="mb-7">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 mb-2">
              <Lock className="w-3.5 h-3.5 text-blue-700" />
              Autentikasi Lokal Terenkripsi
            </div>
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              Masuk ke Workspace
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Masukkan username dan password Anda untuk mengakses ruang kerja penilaian.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full h-11 px-3.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full h-11 pl-3.5 pr-11 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>{submitting ? 'Memverifikasi SHA-256...' : 'Masuk Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            Pengelolaan akun dan hak akses dilakukan oleh Administrator. Seluruh sesi login dan aktivitas kerja dicatat secara lokal di perangkat ini.
          </div>
        </div>
      </div>
    </div>
  );
};
