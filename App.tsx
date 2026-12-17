import React, { useState, useEffect, useRef } from 'react';
import { API_BASE, INITIAL_STATE, UserRole } from './config';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import ProductionPanel from './components/ProductionPanel';
import TradingPanel from './components/TradingPanel';
import AccountingPanel from './components/AccountingPanel';
import AskRiceFlowPanel from './components/AskRiceFlowPanel';
import CoreFinancePanel from './components/CoreFinancePanel';
import PaymentsPanel from './components/PaymentsPanel';
import ReportPanel from './components/ReportPanel';
import MediaSettingsPanel from './components/MediaSettingsPanel';
import UserManagementPanel from './components/UserManagementPanel';
import LandingPage from './components/LandingPage';
import LoginScreen from './components/LoginScreen';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('jwt_token'));
  const [view, setView] = useState<'landing' | 'login' | 'app'>(() =>
    localStorage.getItem('jwt_token') ? 'app' : 'landing'
  );
  const [activeTab, setActiveTab] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('rf_dark') === 'true');
  const [userRole, setUserRole] = useState<UserRole>(
    () => (localStorage.getItem('rf_role') as UserRole) || 'operator'
  );
  const [username, setUsername] = useState(() => localStorage.getItem('rf_username') || 'User');
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem('riceflow_v10');
      return saved ? JSON.parse(saved) : INITIAL_STATE;
    } catch {
      return INITIAL_STATE;
    }
  });
  const [hasLoadedCloud, setHasLoadedCloud] = useState(false);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const syncTimeoutRef = useRef<number | null>(null);

  const handleLogout = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('rf_role');
    localStorage.removeItem('rf_username');
    setToken(null);
    setHasLoadedCloud(false);
    setView('landing');
  };

  // Fetch authoritative user identity & cloud state when authenticated
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${API_BASE}/api/auth/me`, { headers }).then(async (res) => {
        if (res.status === 401) throw new Error('Unauthorized');
        return res.ok ? res.json() : null;
      }),
      fetch(`${API_BASE}/api/state`, { headers }).then(async (res) => {
        if (res.status === 401) throw new Error('Unauthorized');
        return res.ok ? res.json() : null;
      }),
      fetch(`${API_BASE}/api/finance/payments/pending`, { headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ])
      .then(([me, cloudState, pending]) => {
        if (cancelled) return;
        if (Array.isArray(pending)) {
          setPendingPaymentsCount(pending.length);
        }
        if (me?.role) {
          const normalized = String(me.role).toLowerCase() as UserRole;
          setUserRole(normalized);
          localStorage.setItem('rf_role', normalized);
        }
        if (me?.username) {
          setUsername(me.username);
          localStorage.setItem('rf_username', me.username);
        }
        if (cloudState && typeof cloudState === 'object') {
          setState(cloudState);
        }
        setHasLoadedCloud(true);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.message === 'Unauthorized') {
          handleLogout();
        } else {
          setHasLoadedCloud(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Persist local cache & debounce cloud sync
  useEffect(() => {
    localStorage.setItem('riceflow_v10', JSON.stringify(state));
    if (!token || !hasLoadedCloud) return;

    if (syncTimeoutRef.current) {
      window.clearTimeout(syncTimeoutRef.current);
    }
    syncTimeoutRef.current = window.setTimeout(() => {
      fetch(`${API_BASE}/api/state`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(state),
      }).catch((err) => console.error('Failed to sync state:', err));
    }, 500);

    return () => {
      if (syncTimeoutRef.current) {
        window.clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [state, token, hasLoadedCloud]);

  useEffect(() => {
    localStorage.setItem('rf_dark', String(darkMode));
    document.documentElement.classList.toggle('dark', view === 'app' && darkMode);
  }, [darkMode, view]);

  const handleLoginSuccess = (t: string, role: UserRole, user: string) => {
    setToken(t);
    setUserRole(role);
    setUsername(user);
    setView('app');
  };

  if (view === 'landing') return <LandingPage onGetStarted={() => setView('login')} />;
  if (view === 'login')
    return <LoginScreen onLogin={handleLoginSuccess} onBack={() => setView('landing')} />;

  const totalGabahKg = Array.isArray(state?.piles)
    ? state.piles.reduce((acc: number, p: any) => acc + (Number(p?.currentWeight) || 0), 0)
    : 0;

  return (
    <Layout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      userRole={userRole}
      username={username}
      onLogout={handleLogout}
      totalGabahKg={totalGabahKg}
      maxCapacityKg={100000}
      pendingPaymentsCount={pendingPaymentsCount}
    >
      {activeTab === 'dashboard' && (
        <Dashboard
          state={state}
          onNavigate={setActiveTab}
          userRole={userRole}
          username={username}
        />
      )}
      {activeTab === 'production' && <ProductionPanel state={state} setState={setState} />}
      {activeTab === 'trading' && <TradingPanel state={state} setState={setState} />}
      {activeTab === 'accounting' && <AccountingPanel />}
      {activeTab === 'core_finance' && <CoreFinancePanel />}
      {activeTab === 'ask-riceflow' && <AskRiceFlowPanel />}
      {activeTab === 'reports' && <ReportPanel />}
      {activeTab === 'payments' && <PaymentsPanel />}
      {activeTab === 'media_settings' && (
        <MediaSettingsPanel mode="page" isAuthenticated={Boolean(token)} />
      )}
      {activeTab === 'users' && userRole === 'admin' && <UserManagementPanel />}
    </Layout>
  );
}
