import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, UserRole } from '../config';
import { DEFAULT_BRAND_IMAGES, useBrandImages } from '../BrandImageContext';

interface LoginScreenProps {
  onLogin: (token: string, role: UserRole, username: string) => void;
  onBack: () => void;
}

export default function LoginScreen({ onLogin, onBack }: LoginScreenProps) {
  const { images } = useBrandImages();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!username || !password) return setError('Masukkan username dan password.');
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.access_token) {
        const normalizedRole = ((data.role || 'operator') as string).toLowerCase() as UserRole;
        const resolvedUser = data.username || username;
        localStorage.setItem('jwt_token', data.access_token);
        localStorage.setItem('rf_role', normalizedRole);
        localStorage.setItem('rf_username', resolvedUser);
        onLogin(data.access_token, normalizedRole, resolvedUser);
      } else {
        setError(data.error || data.message || 'Username atau password salah.');
      }
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans selection:bg-brand-200 selection:text-brand-900">
      <div className="w-full max-w-4xl bg-white rounded-lg shadow-lg border border-neutral-200 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Deep Forest Brand Panel */}
        <div className="md:col-span-5 bg-brand-900 p-8 md:p-10 flex flex-col justify-between text-white">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-brand-800 hover:bg-brand-700 border border-brand-700 text-xs font-semibold text-brand-100 transition-colors"
            >
              <Lucide.ArrowLeft className="w-4 h-4" />
              Kembali ke Beranda
            </button>
          </div>

          <div className="my-10 md:my-0">
            <div className="mb-5">
              <img
                src={images.logoCrest}
                alt="Logo PP Bumi Mas Beras Busur"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                }}
                className="w-14 h-14 rounded-md object-contain bg-brand-800/60 border border-brand-700 p-1 shadow-sm"
              />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-warning-300 mb-1">
              PP Bumi Mas • Beras Busur • Srono, Banyuwangi
            </p>
            <h1 className="text-heading-1 font-bold tracking-tight text-white">
              RiceFlow Enterprise
            </h1>
            <p className="text-body text-brand-200 mt-2">
              Portal Internal PP Bumi Mas — Timbangan RS-232, Produksi Giling &amp; CoreTax SAK.
            </p>
            <span className="inline-flex items-center gap-1.5 mt-4 px-2.5 py-1 rounded-full bg-warning-100 text-warning-900 text-[11px] font-bold">
              <Lucide.Lock className="w-3.5 h-3.5" />
              JWT Role-Based Access
            </span>
          </div>

          <div className="space-y-2.5 pt-6 border-t border-brand-800 text-xs text-brand-100">
            <div className="flex items-center gap-2">
              <Lucide.CheckCircle2 className="w-4 h-4 text-warning-300 shrink-0" />
              <span>Timbangan Digital &amp; Kontrol Stapel GKG/GKP</span>
            </div>
            <div className="flex items-center gap-2">
              <Lucide.CheckCircle2 className="w-4 h-4 text-warning-300 shrink-0" />
              <span>Giling Mixing, Rendemen &amp; Surat Jalan A4</span>
            </div>
            <div className="flex items-center gap-2">
              <Lucide.CheckCircle2 className="w-4 h-4 text-warning-300 shrink-0" />
              <span>Laporan Keuangan SAK &amp; Ekspor CoreTax</span>
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <form onSubmit={handleLogin} className="md:col-span-7 p-8 md:p-12 flex flex-col justify-center">
          <div className="mb-8">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-brand-50 border border-brand-200 text-brand-700 text-[11px] font-bold uppercase tracking-wider mb-3">
              <Lucide.Lock className="w-3.5 h-3.5" /> Login Staf ERP
            </span>
            <h2 className="text-heading-1 font-bold text-slate-900 tracking-tight">
              Selamat Datang Kembali
            </h2>
            <p className="text-body text-subtext-color mt-1">
              Masuk sebagai Administrator, Manajer, Operator, atau Kasir untuk mengelola operasional
              pabrik.
            </p>
          </div>

          {error && (
            <div className="bg-error-50 border border-error-200 text-error-700 text-body-bold p-3.5 rounded-md mb-6 flex items-center gap-2.5">
              <Lucide.AlertCircle className="w-5 h-5 shrink-0 text-error-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label className="text-caption-bold text-slate-700 uppercase tracking-wider block mb-2">
                Username
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                className="w-full h-12 px-4 bg-neutral-50 border border-neutral-200 rounded-md font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 uppercase tracking-wider block mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full h-12 pl-4 pr-11 bg-neutral-50 border border-neutral-200 rounded-md font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? (
                    <Lucide.EyeOff className="w-4 h-4" />
                  ) : (
                    <Lucide.Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 click-squish"
            >
              {loading ? (
                <Lucide.Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Lucide.LogIn className="w-5 h-5" />
              )}
              <span>{loading ? 'Memverifikasi...' : 'MASUK KE SISTEM'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
