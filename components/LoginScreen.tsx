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
    <div className="rf-login-page">
      <div className="rf-login-hero" style={{backgroundImage: `linear-gradient(180deg,rgba(17,46,31,.2),rgba(17,46,31,.92)),url("${images.heroIjenHarvest}")`}}>
        <div className="rf-login-hero-copy">
          <p>PP Bumi Mas · Beras Busur</p>
          <h1>Dari gabah ke<br/>genggaman Anda.</h1>
          <span>Produksi, logistik, dan pembukuan dalam satu ruang kerja.</span>
        </div>
      </div>
      <section className="rf-login-form">
        <button type="button" className="rf-back-button" onClick={onBack}><Lucide.ArrowLeft size={17}/> Beranda</button>
        <div className="rf-login-signin">
          <div className="rf-brand"><img src={images.logoCrest} alt="Logo PP Bumi Mas" onError={e=>{if(!e.currentTarget.dataset.fallbackApplied){e.currentTarget.dataset.fallbackApplied='1';e.currentTarget.src=DEFAULT_BRAND_IMAGES.logoCrest;}}}/><div className="rf-brand-copy"><strong>RiceFlow<span>.</span></strong><small>Enterprise</small></div></div>
          <h2>Masuk ke workspace</h2>
          <p>Gunakan akun staf untuk mengakses RiceFlow.</p>
          <form onSubmit={handleLogin} className="rf-login-fields">
            {error && <div className="rf-login-error" role="alert"><Lucide.AlertCircle size={20}/><div>{error}{isLocked && <p>Coba lagi dalam {formatCountdown(lockoutSeconds)}</p>}</div></div>}
            <label htmlFor="login-username">Username</label>
            <input id="login-username" value={username} onChange={e=>setUsername(e.target.value)} disabled={isLocked || loading} autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="Username staf"/>
            <label htmlFor="login-password">Password</label>
            <div className="rf-login-password"><input id="login-password" type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} disabled={isLocked || loading} autoComplete="current-password" required placeholder="Password"/>
              <button type="button" className="rf-icon-button" aria-label={showPassword?'Sembunyikan password':'Tampilkan password'} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<Lucide.EyeOff size={20}/>:<Lucide.Eye size={20}/>}</button></div>
            <button type="submit" className="rf-primary" disabled={loading || isLocked}>{loading?<Lucide.Loader2 className="animate-spin" size={18}/>:null}{loading?'Memverifikasi…':isLocked?`Terkunci (${formatCountdown(lockoutSeconds)})`:'Masuk'}<Lucide.ArrowRight size={17}/></button>
          </form>
          <p className="rf-login-help"><Lucide.ShieldCheck size={18}/> Akses sesuai peran akun Anda.</p>
        </div>
        <small>PP Bumi Mas · Sistem internal</small>
      </section>
    </div>
  );
}
