import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { API_BASE, INITIAL_STATE, UserRole } from './config';
import Layout from './components/Layout';
import LandingPage from './components/LandingPage';
import LoginScreen from './components/LoginScreen';
const Dashboard = lazy(() => import('./components/Dashboard'));
const ProductionPanel = lazy(() => import('./components/ProductionPanel'));
const TradingPanel = lazy(() => import('./components/TradingPanel'));
const AccountingPanel = lazy(() => import('./components/AccountingPanel'));
const AskRiceFlowPanel = lazy(() => import('./components/AskRiceFlowPanel'));
const CoreFinancePanel = lazy(() => import('./components/CoreFinancePanel'));
const PaymentsPanel = lazy(() => import('./components/PaymentsPanel'));
const ReportPanel = lazy(() => import('./components/ReportPanel'));
const MediaSettingsPanel = lazy(() => import('./components/MediaSettingsPanel'));
const UserManagementPanel = lazy(() => import('./components/UserManagementPanel'));

const TAB_ROLES: Record<string, UserRole[]> = {
  dashboard: ['admin', 'manager', 'operator', 'kasir'],
  production: ['admin', 'manager', 'operator'],
  trading: ['admin', 'manager', 'kasir'],
  accounting: ['admin', 'manager'],
  core_finance: ['admin', 'manager', 'kasir'],
  'ask-riceflow': ['admin', 'manager', 'operator', 'kasir'],
  reports: ['admin', 'manager'],
  payments: ['admin', 'manager', 'kasir'],
  media_settings: ['admin', 'manager'],
  users: ['admin'],
};

function safeSetItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore QuotaExceededError or private-mode storage restrictions
  }
}

function safeRemoveItem(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}


type SyncStatus = 'loading' | 'saved' | 'pending' | 'saving' | 'error' | 'conflict' | 'unavailable';

const cleanInitial = () => ({
  ...INITIAL_STATE,
  piles: INITIAL_STATE.piles.map(p => ({...p, currentWeight: 0})),
});
const validRoles: UserRole[] = ['admin', 'manager', 'operator', 'kasir'];
function readStorage(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => readStorage('jwt_token'));
  const [view, setView] = useState<'landing' | 'login' | 'app'>(() => readStorage('jwt_token') ? 'app' : 'landing');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(() => {
    const saved = readStorage('rf_dark');
    return saved === null ? window.matchMedia('(prefers-color-scheme: dark)').matches : saved === 'true';
  });
  const [userRole, setUserRole] = useState<UserRole>('operator');
  const [username, setUsername] = useState('User');
  const [state, setState] = useState<any>(cleanInitial);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('loading');
  const [loadVersion, setLoadVersion] = useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const revision = useRef<string | null>(null);
  const saved = useRef<any>(null);
  const session = useRef(0);
  const inFlight = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const handleLogout = useCallback(() => {
    session.current++;
    controller.current?.abort();
    inFlight.current = false;
    ['jwt_token','rf_role','rf_username','riceflow_v10'].forEach(safeRemoveItem);
    setToken(null); setReady(false); setStatus('loading'); setPendingPaymentsCount(0);
    revision.current = null; saved.current = null;
    setState(cleanInitial()); setActiveTab('dashboard'); setView('landing');
  }, []);

  // Never render or edit an authenticated snapshot before identity and state both load.
  useEffect(() => {
    if (!token) return;
    const request = new AbortController();
    const current = ++session.current;
    setReady(false); setStatus('loading');
    safeRemoveItem('riceflow_v10');
    const headers = { Authorization: `Bearer ${token}` };
    const isCurrent = () => !request.signal.aborted && session.current === current;
    (async () => {
      try {
        const [meRes, stateRes] = await Promise.all([
          fetch(`${API_BASE}/api/auth/me`, { headers, signal: request.signal }),
          fetch(`${API_BASE}/api/state`, { headers, signal: request.signal }),
        ]);
        if (!isCurrent()) return;
        if (meRes.status === 401 || stateRes.status === 401) return handleLogout();
        if (!meRes.ok || !stateRes.ok) throw new Error('Cloud load failed');
        const me = await meRes.json();
        const cloudState = await stateRes.json();
        if (!isCurrent()) return;
        if (!validRoles.includes(me.role)) throw new Error('Invalid role');
        if (cloudState !== null && (typeof cloudState !== 'object' || Array.isArray(cloudState))) throw new Error('Invalid state');
        const next = cloudState === null ? cleanInitial() : {...cleanInitial(), ...cloudState};
        if (['piles','inventory','productionBook','purchaseBook','salesBook','expenseBook','journal'].some(k => !Array.isArray(next[k]))) throw new Error('Invalid state arrays');
        const rev = stateRes.headers.get('X-RiceFlow-Revision');
        revision.current = rev;
        saved.current = next; setState(next);
        setUserRole(me.role); setUsername(me.username);
        safeSetItem('rf_role', me.role); safeSetItem('rf_username', me.username);
        // Without revision support, refuse edits instead of allowing unsafe blind writes.
        setReady(Boolean(rev)); setStatus(rev ? 'saved' : 'unavailable');
        if (me.role !== 'operator') {
          fetch(`${API_BASE}/api/finance/payments/pending`, { headers, signal: request.signal })
            .then(res => res.ok ? res.json() : [])
            .then(rows => { if (isCurrent()) setPendingPaymentsCount(Array.isArray(rows) ? rows.length : 0); })
            .catch(() => {});
        }
      } catch { if (isCurrent()) setStatus('error'); }
    })();
    return () => request.abort();
  }, [token, loadVersion, handleLogout]);

  // Save only changed snapshots, serialize requests, and stop on conflicts.
  useEffect(() => {
    if (!ready || !token || state === saved.current || inFlight.current || status === 'error' || status === 'conflict' || status === 'unavailable') return;
    if (status !== 'pending') { setStatus('pending'); return; }
    const timeout = window.setTimeout(async () => {
      if (!revision.current || inFlight.current) return;
      const current = session.current;
      const snapshot = state;
      const request = new AbortController();
      controller.current = request;
      inFlight.current = true; setStatus('saving');
      try {
        const response = await fetch(`${API_BASE}/api/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-RiceFlow-Revision': revision.current },
          body: JSON.stringify(snapshot), signal: request.signal,
        });
        if (session.current !== current) return;
        if (response.status === 401) return handleLogout();
        if (response.status === 409 || response.status === 428) { setStatus('conflict'); return; }
        const nextRev = response.headers.get('X-RiceFlow-Revision');
        if (!response.ok || !nextRev) throw new Error('Save failed');
        revision.current = nextRev; saved.current = snapshot;
        setStatus(stateRef.current === snapshot ? 'saved' : 'pending');
      } catch { if (session.current === current) setStatus('error'); }
      finally { if (session.current === current) { inFlight.current = false; controller.current = null; } }
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [state, ready, token, status, handleLogout]);

  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (ready && stateRef.current !== saved.current) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [ready]);
  useEffect(() => {
    safeSetItem('rf_dark', String(darkMode));
    document.documentElement.classList.toggle('dark', view === 'app' && darkMode);
  }, [darkMode, view]);

  const refresh = useCallback(() => {
    if (inFlight.current) return;
    if (ready && stateRef.current !== saved.current && !window.confirm('Perubahan lokal belum tersimpan. Muat ulang dan buang perubahan ini?')) return;
    setLoadVersion(v => v + 1);
  }, [ready]);

  const navigate = useCallback((tab: string) => {
    setActiveTab((TAB_ROLES[tab] || []).includes(userRole) ? tab : 'dashboard');
  }, [userRole]);

  const handleLoginSuccess = (t: string, role: UserRole, user: string) => {
    setReady(false); setStatus('loading'); setState(cleanInitial());
    setActiveTab('dashboard'); setToken(t); setUserRole(role); setUsername(user); setView('app');
  };
  if (view === 'landing') return <LandingPage onGetStarted={() => setView('login')} />;
  if (view === 'login') return <LoginScreen onLogin={handleLoginSuccess} onBack={() => setView('landing')} />;

  if (!ready) return (
    <div className="rf-loading-shell" role="status">
      <div className="rf-card rf-loading-card">
        <h1>RiceFlow Enterprise</h1>
        <p>{status === 'loading' ? 'Memuat data perusahaan…' : status === 'unavailable' ? 'Versi server belum kompatibel. Hubungi administrator.' : 'Cloud tidak dapat diakses. Data belum dimuat.'}</p>
        {status !== 'loading' && <button className="rf-primary" onClick={refresh}>Coba lagi</button>}
        <button className="rf-secondary" onClick={handleLogout}>Keluar</button>
      </div>
    </div>
  );

  const canAccessTab = (tab: string) => (TAB_ROLES[tab] || []).includes(userRole);
  const effectiveTab = canAccessTab(activeTab) ? activeTab : 'dashboard';
  const totalGabahKg = Array.isArray(state?.piles) ? state.piles.reduce((acc: number, p: any) => acc + (Number(p?.currentWeight) || 0), 0) : 0;
  const locked = status === 'conflict';
  return (
    <Layout activeTab={effectiveTab} setActiveTab={navigate} darkMode={darkMode} setDarkMode={setDarkMode}
      userRole={userRole} username={username} totalGabahKg={totalGabahKg} maxCapacityKg={100000}
      pendingPaymentsCount={pendingPaymentsCount} syncStatus={status}
      onRefresh={refresh} onRetry={() => setStatus('pending')}
      onLogout={() => { if (stateRef.current === saved.current || window.confirm('Keluar sebelum perubahan tersimpan?')) handleLogout(); }}>
      {locked ? <div className="rf-card rf-conflict" role="alert"><h2>Data berubah di perangkat lain</h2><p>Perubahan lokal dipertahankan untuk mencegah penimpaan. Muat ulang data sebelum melanjutkan; tinjau transaksi yang sudah dibuat di modul keuangan.</p><button className="rf-primary" onClick={refresh}>Muat ulang data</button></div> :
      <Suspense fallback={<div className="rf-card rf-loading-card" role="status">Memuat modul…</div>}>
            {effectiveTab === 'dashboard' && (
        <Dashboard
          state={state}
          onNavigate={navigate}
          userRole={userRole}
          username={username}
        />
      )}
      {effectiveTab === 'production' && canAccessTab('production') && (
        <ProductionPanel state={state} setState={setState} />
      )}
      {effectiveTab === 'trading' && canAccessTab('trading') && (
        <TradingPanel state={state} setState={setState} syncReady={status === 'saved'} />
      )}
      {effectiveTab === 'accounting' && canAccessTab('accounting') && <AccountingPanel />}
      {effectiveTab === 'core_finance' && canAccessTab('core_finance') && <CoreFinancePanel />}
      {effectiveTab === 'ask-riceflow' && canAccessTab('ask-riceflow') && <AskRiceFlowPanel />}
      {effectiveTab === 'reports' && canAccessTab('reports') && <ReportPanel />}
      {effectiveTab === 'payments' && canAccessTab('payments') && <PaymentsPanel />}
      {effectiveTab === 'media_settings' && canAccessTab('media_settings') && (
        <MediaSettingsPanel mode="page" isAuthenticated={Boolean(token)} />
      )}
      {effectiveTab === 'users' && canAccessTab('users') && <UserManagementPanel />}

      </Suspense>}
    </Layout>
  );
}
