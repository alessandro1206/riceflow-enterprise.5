import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, UserRole } from '../config';
import { DEFAULT_BRAND_IMAGES, useBrandImages } from '../BrandImageContext';

interface LoginScreenProps {
  onLogin: (token: string, role: UserRole, username: string) => void;
  onBack: () => void;
}

type ErrorKind = 'credentials' | 'locked' | 'network' | 'validation' | null;

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function LoginScreen({ onLogin, onBack }: LoginScreenProps) {
  const { images } = useBrandImages();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState<ErrorKind>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const isLocked = lockoutSeconds > 0;

  useEffect(() => {
    if (!isLocked) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLocked]);

  useEffect(() => {
    if (lockoutSeconds === 0 && errorKind === 'locked') {
      setError('');
      setErrorKind(null);
    }
  }, [lockoutSeconds, errorKind]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (lockoutSeconds > 0) return;

    if (!username.trim() || !password) {
      setErrorKind('validation');
      setError('Masukkan username dan password Anda.');
      return;
    }

    setLoading(true);
    setError('');
    setErrorKind(null);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.access_token) {
        const normalizedRole = ((data.role || 'operator') as string).toLowerCase() as UserRole;
        const resolvedUser = data.username || username.trim();
        try {
          localStorage.setItem('jwt_token', data.access_token);
          localStorage.setItem('rf_role', normalizedRole);
          localStorage.setItem('rf_username', resolvedUser);
        } catch {
          // Ignore storage quota errors
        }
        onLogin(data.access_token, normalizedRole, resolvedUser);
      } else if (res.status === 429) {
        const retryAfter = Number(data.retry_after) || 300;
        setLockoutSeconds(retryAfter);
        setErrorKind('locked');
        setError(
          data.error ||
            data.msg ||
            'Terlalu banyak percobaan login. Coba lagi setelah hitung mundur.'
        );
      } else {
        setErrorKind('credentials');
        const remainingNote =
          typeof data.attempts_remaining === 'number' && data.attempts_remaining <= 2
            ? ` (${data.attempts_remaining} percobaan tersisa)`
            : '';
        setError(
          `${data.error || data.msg || 'Username atau password tidak sesuai.'}${remainingNote}`
        );
      }
    } catch {
      setErrorKind('network');
      setError('Server ERP tidak terjangkau. Periksa koneksi jaringan atau status backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans selection:bg-brand-200 selection:text-brand-900">
      <div className="w-full max-w-5xl bg-white rounded-xl border border-neutral-200 shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Grounded Form Column (Form is the hero) */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between bg-white">
          {/* Compact 28px Top-Left Brand + Back Link */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src={images.logoCrest}
                alt="Logo PP Bumi Mas"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                }}
                className="w-7 h-7 rounded object-contain bg-brand-900 p-0.5 shrink-0"
              />
              <span className="text-body-bold font-bold text-slate-900 tracking-tight">
                RiceFlow ERP
              </span>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-caption-bold text-subtext-color hover:text-slate-900 transition-colors"
            >
              <Lucide.ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
          </div>

          {/* Core Login Form */}
          <form onSubmit={handleLogin} className="my-10 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Masuk ke RiceFlow ERP
              </h1>
              <p className="text-body text-subtext-color mt-1">
                PP Bumi Mas Srono — timbangan RS-232, produksi giling, dan pembukuan CoreTax.
              </p>
            </div>

            {/* Distinct Real Error States */}
            {error && (
              <div
                role="alert"
                className={`rounded-md border p-3.5 text-caption-bold flex items-start gap-2.5 ${
                  errorKind === 'locked'
                    ? 'bg-warning-50 border-warning-300 text-warning-900'
                    : 'bg-error-50 border-error-200 text-error-700'
                }`}
              >
                {errorKind === 'locked' ? (
                  <Lucide.Clock className="w-4 h-4 shrink-0 mt-0.5 text-warning-700" />
                ) : errorKind === 'network' ? (
                  <Lucide.WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-error-600" />
                ) : (
                  <Lucide.AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-error-600" />
                )}
                <div className="space-y-0.5">
                  <p>{error}</p>
                  {isLocked && (
                    <p className="font-mono text-xs text-warning-800">
                      Buka kunci otomatis dalam {formatCountdown(lockoutSeconds)}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="text-caption-bold text-slate-700 block mb-1.5"
                >
                  Username Staf
                </label>
                <input
                  id="login-username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (errorKind === 'credentials' || errorKind === 'validation') {
                      setError('');
                      setErrorKind(null);
                    }
                  }}
                  disabled={isLocked}
                  placeholder="admin"
                  autoComplete="username"
                  className={`w-full h-11 px-3.5 bg-neutral-50 border rounded-md font-medium text-slate-900 focus:outline-none focus:ring-2 focus:bg-white transition-all disabled:opacity-60 ${
                    errorKind === 'credentials'
                      ? 'border-error-300 focus:border-error-500 focus:ring-error-500/20'
                      : 'border-neutral-200 focus:border-brand-600 focus:ring-brand-500/20'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="text-caption-bold text-slate-700 block mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorKind === 'credentials' || errorKind === 'validation') {
                        setError('');
                        setErrorKind(null);
                      }
                    }}
                    disabled={isLocked}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    className={`w-full h-11 pl-3.5 pr-10 bg-neutral-50 border rounded-md font-medium text-slate-900 focus:outline-none focus:ring-2 focus:bg-white transition-all disabled:opacity-60 ${
                      errorKind === 'credentials'
                        ? 'border-error-300 focus:border-error-500 focus:ring-error-500/20'
                        : 'border-neutral-200 focus:border-brand-600 focus:ring-brand-500/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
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
                disabled={loading || isLocked}
                className="w-full h-11 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-55 click-squish"
              >
                {loading ? (
                  <Lucide.Loader2 className="w-4 h-4 animate-spin" />
                ) : isLocked ? (
                  <Lucide.Lock className="w-4 h-4" />
                ) : (
                  <Lucide.LogIn className="w-4 h-4" />
                )}
                <span>
                  {loading
                    ? 'Memverifikasi...'
                    : isLocked
                    ? `Terkunci (${formatCountdown(lockoutSeconds)})`
                    : 'Masuk ke Sistem'}
                </span>
              </button>
            </div>
          </form>

          {/* Compact Footer Security Note */}
          <div className="pt-4 border-t border-neutral-100 flex items-center justify-between gap-2 text-[11px] text-subtext-color">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Lucide.ShieldCheck className="w-3.5 h-3.5 text-brand-700" />
              JWT Role-Based Access • Rate-Limited
            </span>
            <span className="font-mono">Kilang Srono</span>
          </div>
        </div>

        {/* Right: Grounded Product Preview Panel (Solid Surface, Zero Blobs) */}
        <div className="lg:col-span-6 bg-brand-900 p-6 sm:p-10 flex flex-col justify-between text-white border-t lg:border-t-0 lg:border-l border-brand-800">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-warning-300">
              PP Bumi Mas • Beras Busur
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-800 border border-brand-700 text-[11px] font-semibold text-brand-100">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-400" />
              ERP Operasional
            </span>
          </div>

          {/* Crisp Product Snapshot Card */}
          <div className="my-8 bg-white text-slate-900 rounded-lg border border-brand-800/40 shadow-md overflow-hidden">
            <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-caption-bold text-slate-900">Ringkasan Kilang Hari Ini</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-subtext-color">
                <span className="px-2 py-0.5 rounded bg-brand-50 text-brand-800">Dashboard</span>
                <span className="px-2 py-0.5 rounded">Timbangan</span>
                <span className="px-2 py-0.5 rounded">CoreTax</span>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md bg-neutral-50 border border-neutral-200 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-subtext-color">
                    Stok Gabah Stapel A–E
                  </p>
                  <p className="text-heading-3 font-bold font-mono tabular-nums text-slate-900 mt-1">
                    50,0 Ton
                  </p>
                  <p className="text-[11px] text-brand-700 font-semibold mt-0.5">
                    Refaksi Kadar Air Otomatis
                  </p>
                </div>
                <div className="rounded-md bg-neutral-50 border border-neutral-200 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-subtext-color">
                    Output Cor &amp; Rendemen
                  </p>
                  <p className="text-heading-3 font-bold font-mono tabular-nums text-brand-800 mt-1">
                    67,0%
                  </p>
                  <p className="text-[11px] text-subtext-color mt-0.5">Optical Sorter CCD 95%</p>
                </div>
              </div>

              <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                <div className="px-3 py-2.5 flex items-center justify-between text-caption">
                  <div>
                    <p className="font-bold text-slate-900">P 8412 UQ • UD Sumber Tani</p>
                    <p className="text-[11px] text-subtext-color">RS-232 COM4 · 9600 bps • Transfer H-Day BCA</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold tabular-nums text-slate-900">12.360 kg</p>
                    <span className="inline-block px-1.5 py-0.5 rounded bg-success-50 text-success-700 text-[10px] font-bold">
                      Lunas
                    </span>
                  </div>
                </div>
                <div className="px-3 py-2.5 flex items-center justify-between text-caption">
                  <div>
                    <p className="font-bold text-slate-900">Pembukuan SAK &amp; CoreTax</p>
                    <p className="text-[11px] text-subtext-color">Output Cor, Laba Rugi Excel, Gambar &amp; Staf</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2 py-0.5 rounded bg-brand-50 text-brand-800 text-[10px] font-bold">
                      RiceFlow ERP
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'RS-232 COM4 · 9600 bps',
                  'Optical Sorter CCD 95%',
                  'Pembukuan SAK & CoreTax',
                  'Pengaturan Gambar & Staf',
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="text-caption text-brand-200 leading-relaxed">
            Akses modul disesuaikan otomatis dengan peran akun Anda: Administrator, Manajer,
            Operator Kilang, atau Kasir.
          </p>
        </div>
      </div>
    </div>
  );
}
