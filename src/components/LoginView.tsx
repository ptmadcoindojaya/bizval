import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { loginLocalUser } from '../storage/localAuthStore';
import { SessionMetadata } from '../types/auth';
import { BizvalLogo } from './common/BizvalLogo';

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
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_rgba(30,58,138,0.22),_transparent_65%)] text-slate-100 flex flex-col justify-between px-6 py-10 sm:py-12">
      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-md mx-auto">
        <div className="flex items-center gap-3">
          <BizvalLogo size="md" surface="dark" />
          <span className="text-xl font-semibold tracking-tight text-white">Bizval</span>
        </div>

        <h1 className="mt-6 text-2xl sm:text-3xl font-semibold tracking-tight text-white text-center">
          Workspace Penilaian Saham
        </h1>

        <div className="mt-8 w-full max-w-sm rounded-xl border border-slate-800 bg-slate-900/75 p-6 sm:p-7 shadow-lg shadow-slate-950/50">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="login-username" className="sr-only">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full h-11 px-3.5 text-sm bg-slate-950/75 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="sr-only">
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
                  placeholder="Password"
                  className="w-full h-11 pl-3.5 pr-11 text-sm bg-slate-950/75 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-300 hover:text-white rounded"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-red-200 bg-red-950/70 border border-red-800/80 rounded-lg"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-1 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-600 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center whitespace-nowrap"
            >
              {submitting ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-400 leading-relaxed">
            Akun dan hak akses dikelola Administrator. Sesi login dan aktivitas dicatat secara
            lokal di perangkat ini.
          </p>
        </div>
      </main>

      <footer className="mt-10 text-center text-xs text-slate-400 space-y-1">
        <p>Acuan Regulasi: PMK Nomor 79 Tahun 2023 &amp; SE-2/PJ/2026</p>
        <p>Penyimpanan Data 100% lokal di perangkat (localStorage), tanpa database eksternal</p>
      </footer>
    </div>
  );
};
