import React, { useState, useEffect, useRef, useCallback } from 'react';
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

  const handleLogout = useCallback(() => {
    if (syncTimeoutRef.current) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    safeRemoveItem('jwt_token');
    safeRemoveItem('rf_role');
    safeRemoveItem('rf_username');
    safeRemoveItem('riceflow_v10');
    setToken(null);
    setHasLoadedCloud(false);
    setPendingPaymentsCount(0);
    setState(INITIAL_STATE);
    setActiveTab('dashboard');
    setView('landing');
  }, []);

  // Fetch authoritative user identity & cloud state when authenticated
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const headers = { Authorization: `Bearer ${token}` };

    (async () => {
      try {
        const [meRes, stateRes] = await Promise.all([
          fetch(`${API_BASE}/api/auth/me`, { headers }),
          fetch(`${API_BASE}/api/state`, { headers }),
        ]);

        if (cancelled) return;
        if (meRes.status === 401 || stateRes.status === 401) {
          handleLogout();
          return;
        }

        const me = meRes.ok ? await meRes.json().catch(() => null) : null;
        let resolvedRole: UserRole = (localStorage.getItem('rf_role') as UserRole) || 'operator';
        if (me?.role) {
          resolvedRole = String(me.role).toLowerCase() as UserRole;
          setUserRole(resolvedRole);
          safeSetItem('rf_role', resolvedRole);
        }
        if (me?.username) {
          setUsername(me.username);
          safeSetItem('rf_username', me.username);
        }

        // Only unlock cloud POST sync when GET /api/state genuinely succeeded
        if (stateRes.ok) {
          const cloudState = await stateRes.json().catch(() => null);
          if (!cancelled && cloudState && typeof cloudState === 'object') {
            setState(cloudState);
          }
          if (!cancelled) {
            setHasLoadedCloud(true);
          }
        }

        // Skip pending payments query for operator role (restricted to admin/manager/kasir)
        if (!cancelled && resolvedRole !== 'operator') {
          fetch(`${API_BASE}/api/finance/payments/pending`, { headers })
            .then((res) => (res.ok ? res.json() : []))
            .then((pending) => {
              if (!cancelled && Array.isArray(pending)) {
                setPendingPaymentsCount(pending.length);
              }
            })
            .catch(() => {});
        } else if (!cancelled) {
          setPendingPaymentsCount(0);
        }
      } catch {
        // Transient network error: keep hasLoadedCloud=false so stale local state cannot overwrite cloud
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, handleLogout]);

  // Persist local cache & debounce cloud sync
  useEffect(() => {
    safeSetItem('riceflow_v10', JSON.stringify(state));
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
      })
        .then((res) => {
          if (res.status === 401) {
            handleLogout();
          }
        })
        .catch((err) => console.error('Failed to sync state:', err));
    }, 500);

    return () => {
      if (syncTimeoutRef.current) {
        window.clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [state, token, hasLoadedCloud, handleLogout]);

  useEffect(() => {
    safeSetItem('rf_dark', String(darkMode));
    document.documentElement.classList.toggle('dark', view === 'app' && darkMode);
  }, [darkMode, view]);

  const handleLoginSuccess = (t: string, role: UserRole, user: string) => {
    safeRemoveItem('riceflow_v10');
    setHasLoadedCloud(false);
    setPendingPaymentsCount(0);
    setState(INITIAL_STATE);
    setActiveTab('dashboard');
    setToken(t);
    setUserRole(role);
    setUsername(user);
    setView('app');
  };

  if (view === 'landing') return <LandingPage onGetStarted={() => setView('login')} />;
  if (view === 'login')
    return <LoginScreen onLogin={handleLoginSuccess} onBack={() => setView('landing')} />;

  const canAccessTab = (tabId: string) => (TAB_ROLES[tabId] || []).includes(userRole);
  const effectiveTab = canAccessTab(activeTab) ? activeTab : 'dashboard';

  const totalGabahKg = Array.isArray(state?.piles)
    ? state.piles.reduce((acc: number, p: any) => acc + (Number(p?.currentWeight) || 0), 0)
    : 0;

  return (
    <Layout
      activeTab={effectiveTab}
      setActiveTab={(tab) => setActiveTab(canAccessTab(tab) ? tab : 'dashboard')}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      userRole={userRole}
      username={username}
      onLogout={handleLogout}
      totalGabahKg={totalGabahKg}
      maxCapacityKg={100000}
      pendingPaymentsCount={pendingPaymentsCount}
    >
      {effectiveTab === 'dashboard' && (
        <Dashboard
          state={state}
          onNavigate={(tab) => setActiveTab(canAccessTab(tab) ? tab : 'dashboard')}
          userRole={userRole}
          username={username}
        />
      )}
      {effectiveTab === 'production' && canAccessTab('production') && (
        <ProductionPanel state={state} setState={setState} />
      )}
      {effectiveTab === 'trading' && canAccessTab('trading') && (
        <TradingPanel state={state} setState={setState} />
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
    </Layout>
  );
}
