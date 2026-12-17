import React, { useState, useRef } from 'react';
import * as Lucide from 'lucide-react';
import { UserRole } from '../config';
import { DEFAULT_BRAND_IMAGES, useBrandImages } from '../BrandImageContext';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  manager: 'Manajer',
  operator: 'Operator',
  kasir: 'Kasir',
};

const ROLE_BADGES: Record<UserRole, string> = {
  admin: 'bg-error-50 text-error-700 border-error-200 dark:bg-error-900/30 dark:text-error-300 dark:border-error-800',
  manager: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800',
  operator: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:border-brand-800',
  kasir: 'bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-900/30 dark:text-warning-300 dark:border-warning-800',
};

interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  roles: UserRole[];
  special?: boolean;
}

const NAV_ITEMS: { section: string; items: NavItem[] }[] = [
  {
    section: '',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        shortLabel: 'Beranda',
        icon: <Lucide.LayoutDashboard className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'operator', 'kasir'],
      },
    ],
  },
  {
    section: 'OPERASIONAL',
    items: [
      {
        id: 'production',
        label: 'PP BUMI MAS',
        shortLabel: 'Kilang',
        icon: <Lucide.Factory className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'operator'],
      },
      {
        id: 'trading',
        label: 'Trading & Logistik',
        shortLabel: 'Logistik',
        icon: <Lucide.ShoppingCart className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'kasir'],
      },
      {
        id: 'accounting',
        label: 'Pusat Akuntansi',
        shortLabel: 'Akuntansi',
        icon: <Lucide.BookOpen className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager'],
      },
    ],
  },
  {
    section: 'KEUANGAN & AI',
    items: [
      {
        id: 'core_finance',
        label: 'CoreTax Finance',
        shortLabel: 'Finance',
        icon: <Lucide.Banknote className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'kasir'],
      },
      {
        id: 'ask-riceflow',
        label: 'Ask RiceFlow AI',
        shortLabel: 'AI',
        icon: <Lucide.Bot className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'operator', 'kasir'],
        special: true,
      },
      {
        id: 'reports',
        label: 'Laporan Keuangan',
        shortLabel: 'Laporan',
        icon: <Lucide.FileText className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager'],
      },
      {
        id: 'payments',
        label: 'Tagihan & Reorder',
        shortLabel: 'Tagihan',
        icon: <Lucide.AlarmClock className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'kasir'],
      },
    ],
  },
  {
    section: 'PENGATURAN',
    items: [
      {
        id: 'media_settings',
        label: 'Pengaturan Gambar',
        shortLabel: 'Gambar',
        icon: <Lucide.Image className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager'],
      },
      {
        id: 'users',
        label: 'Manajemen Pengguna',
        shortLabel: 'Staf',
        icon: <Lucide.Users className="w-[18px] h-[18px]" />,
        roles: ['admin'],
      },
    ],
  },
];

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  userRole: UserRole;
  username: string;
  onLogout?: () => void;
  totalGabahKg?: number;
  maxCapacityKg?: number;
  pendingPaymentsCount?: number;
}

export default function Layout({
  children,
  activeTab,
  setActiveTab,
  darkMode,
  setDarkMode,
  userRole,
  username,
  onLogout,
  totalGabahKg = 50000,
  maxCapacityKg = 100000,
  pendingPaymentsCount = 0,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem('rf_sidebar_collapsed') === 'true'
  );
  const [navSearch, setNavSearch] = useState('');
  const [showCapacityCard, setShowCapacityCard] = useState(true);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { images } = useBrandImages();

  const role: UserRole = userRole && userRole in ROLE_LABELS ? userRole : 'operator';
  const initials = (username || 'RF').trim().slice(0, 2).toUpperCase();

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('rf_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const allRoleItems = NAV_ITEMS.flatMap((s) => s.items).filter((i) => i.roles.includes(role));
  const activeNavLabel = allRoleItems.find((i) => i.id === activeTab)?.label || 'Dashboard';

  // Build up to 4 quick bottom tabs tailored to the user's role
  const preferredBottomIds =
    role === 'operator'
      ? ['dashboard', 'production', 'ask-riceflow']
      : role === 'kasir'
      ? ['dashboard', 'core_finance', 'payments', 'trading']
      : ['dashboard', 'production', 'core_finance', 'payments'];

  const bottomNavItems = preferredBottomIds
    .map((id) => allRoleItems.find((i) => i.id === id))
    .filter((item): item is NavItem => Boolean(item));

  const capacityPct = Math.min(
    100,
    Math.max(0, Math.round((totalGabahKg / Math.max(1, maxCapacityKg)) * 100))
  );
  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - capacityPct / 100);

  const renderSidebarContent = (isCompact: boolean) => {
    const query = navSearch.trim().toLowerCase();

    return (
      <div className="flex flex-col h-full justify-between">
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div
            className={`px-4 py-4 flex items-center ${
              isCompact ? 'justify-center' : 'justify-between'
            } border-b ${darkMode ? 'border-slate-800' : 'border-neutral-200'}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={images.logoCrest}
                alt="Logo PP Bumi Mas"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                }}
                className="w-9 h-9 rounded-md object-contain bg-brand-900 p-0.5 shadow-sm shrink-0"
              />
              {!isCompact && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1
                      className={`text-heading-3 font-bold tracking-tight ${
                        darkMode ? 'text-white' : 'text-brand-900'
                      }`}
                    >
                      RiceFlow
                    </h1>
                    <span className="px-1.5 py-0.5 rounded bg-warning-100 text-warning-800 dark:bg-warning-900/40 dark:text-warning-300 text-[10px] font-bold tracking-wide">
                      ERP
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-brand-600 dark:text-brand-400 uppercase tracking-[0.14em] truncate">
                    BUMI MAS GROUP
                  </p>
                </div>
              )}
            </div>

            {!isCompact && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="md:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-neutral-100 dark:hover:bg-slate-800"
                aria-label="Tutup menu"
              >
                <Lucide.X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Inline Sidebar Search */}
          <div className={`px-3 pt-3 ${isCompact ? 'flex justify-center' : ''}`}>
            {isCompact ? (
              <button
                type="button"
                onClick={() => {
                  setSidebarCollapsed(false);
                  try {
                    localStorage.setItem('rf_sidebar_collapsed', 'false');
                  } catch {
                    // Ignore storage write errors
                  }
                  window.setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                title="Cari modul"
                className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors ${
                  darkMode
                    ? 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
                    : 'bg-neutral-50 border-neutral-200 text-slate-500 hover:text-slate-800'
                }`}
              >
                <Lucide.Search className="w-4 h-4" />
              </button>
            ) : (
              <div className="relative">
                <Lucide.Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  placeholder="Cari menu modul..."
                  className={`w-full h-9 pl-8 pr-7 rounded-lg border text-caption font-medium outline-none transition-colors ${
                    darkMode
                      ? 'bg-slate-800/70 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-brand-500'
                      : 'bg-neutral-50 border-neutral-200 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-brand-600'
                  }`}
                />
                {navSearch && (
                  <button
                    type="button"
                    onClick={() => setNavSearch('')}
                    aria-label="Bersihkan pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <Lucide.X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Navigation Sections */}
          <nav
            className={`p-3 space-y-4 flex-1 ${
              isCompact ? 'overflow-visible' : 'overflow-y-auto custom-scrollbar'
            }`}
          >
            {NAV_ITEMS.map((section, si) => {
              const visibleItems = section.items.filter(
                (item) =>
                  item.roles.includes(role) &&
                  (!query ||
                    item.label.toLowerCase().includes(query) ||
                    item.shortLabel.toLowerCase().includes(query))
              );
              if (visibleItems.length === 0) return null;

              return (
                <div key={si} className="space-y-1">
                  {section.section && !isCompact && (
                    <div
                      className={`px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-[0.09em] ${
                        darkMode ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {section.section}
                    </div>
                  )}
                  {section.section && isCompact && (
                    <div
                      className={`mx-2 my-1.5 border-t ${
                        darkMode ? 'border-slate-800' : 'border-neutral-200'
                      }`}
                    />
                  )}
                  {visibleItems.map((item) => {
                    const isActive = activeTab === item.id;
                    const showPendingBadge = item.id === 'payments' && pendingPaymentsCount > 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        title={isCompact ? item.label : undefined}
                        className={`group relative w-full flex items-center ${
                          isCompact ? 'justify-center px-2' : 'justify-between px-3'
                        } h-10 rounded-lg text-body-bold transition-all ${
                          isActive
                            ? item.special
                              ? 'bg-brand-800 text-white shadow-sm'
                              : darkMode
                              ? 'bg-brand-900/60 text-brand-300 border border-brand-700/60'
                              : 'bg-brand-50 text-brand-800 border border-brand-200'
                            : darkMode
                            ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100 border border-transparent'
                            : 'text-slate-600 hover:bg-neutral-50 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`relative shrink-0 ${
                              isActive
                                ? item.special
                                  ? 'text-warning-300'
                                  : 'text-brand-600 dark:text-brand-400'
                                : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                            }`}
                          >
                            {item.icon}
                            {isCompact && showPendingBadge && (
                              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-error-500 ring-2 ring-white dark:ring-slate-900" />
                            )}
                          </span>
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>

                        {!isCompact && showPendingBadge && (
                          <span className="px-1.5 py-0.5 rounded-full bg-error-100 text-error-700 dark:bg-error-900/50 dark:text-error-300 text-[10px] font-bold tabular-nums">
                            {pendingPaymentsCount > 9 ? '9+' : pendingPaymentsCount}
                          </span>
                        )}

                        {!isCompact && item.special && !isActive && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                            AI
                          </span>
                        )}

                        {/* Hover Tooltip Pill in Collapsed Rail Mode */}
                        {isCompact && (
                          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold whitespace-nowrap shadow-lg z-50">
                            {item.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* Circular Stapel Capacity Ring Widget (Expanded Sidebar Only) */}
          {!isCompact && showCapacityCard && (
            <div className="px-3 pb-3">
              <div
                className={`relative rounded-xl border p-3.5 ${
                  darkMode
                    ? 'bg-slate-800/70 border-slate-700/80'
                    : 'bg-neutral-50 border-neutral-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setShowCapacityCard(false)}
                  aria-label="Sembunyikan info kapasitas"
                  className="absolute top-2.5 right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <Lucide.X className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-3">
                  <div className="relative w-11 h-11 shrink-0">
                    <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42">
                      <circle
                        cx="21"
                        cy="21"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        className={darkMode ? 'text-slate-700' : 'text-neutral-200'}
                      />
                      <circle
                        cx="21"
                        cy="21"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="text-brand-600 dark:text-brand-400 transition-all duration-500"
                      />
                    </svg>
                    <span
                      className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold font-mono tabular-nums ${
                        darkMode ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {capacityPct}%
                    </span>
                  </div>
                  <div className="min-w-0 pr-3">
                    <p
                      className={`text-caption-bold truncate ${
                        darkMode ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      Kapasitas Stapel
                    </p>
                    <p className="text-[11px] text-subtext-color dark:text-slate-400 leading-snug mt-0.5">
                      {(totalGabahKg / 1000).toFixed(1)} / {(maxCapacityKg / 1000).toFixed(0)} Ton
                      terisi (Pile A–E)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div
          className={`p-3 border-t space-y-2.5 ${
            darkMode ? 'border-slate-800 bg-slate-900' : 'border-neutral-200 bg-neutral-50/70'
          }`}
        >
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            title={darkMode ? 'Mode Gelap' : 'Mode Terang'}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-lg border transition-colors ${
              darkMode
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                : 'bg-white border-neutral-200 hover:bg-neutral-100 text-slate-700'
            }`}
          >
            <span className="flex items-center gap-2.5 text-caption-bold">
              {darkMode ? (
                <Lucide.Moon className="w-4 h-4 text-warning-400" />
              ) : (
                <Lucide.Sun className="w-4 h-4 text-warning-600" />
              )}
              {!isCompact && <span>{darkMode ? 'Mode Gelap' : 'Mode Terang'}</span>}
            </span>
            {!isCompact && (
              <div
                className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                  darkMode ? 'bg-brand-600' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    darkMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </div>
            )}
          </button>

          <div
            className={`flex items-center ${
              isCompact ? 'flex-col gap-2 py-2' : 'justify-between gap-2 p-2.5'
            } rounded-lg border ${
              darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-neutral-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                title={`${username} (${ROLE_LABELS[role]})`}
                className="w-8 h-8 rounded-full bg-brand-800 text-white text-xs font-bold flex items-center justify-center shrink-0"
              >
                {initials}
              </div>
              {!isCompact && (
                <div className="min-w-0">
                  <p
                    className={`text-caption-bold truncate ${
                      darkMode ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {username || 'Admin'}
                  </p>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${
                      ROLE_BADGES[role]
                    }`}
                  >
                    {ROLE_LABELS[role]}
                  </span>
                </div>
              )}
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Keluar dari aplikasi"
                className={`${
                  isCompact ? 'p-1.5' : 'px-2.5 py-1.5'
                } rounded-md text-xs font-semibold flex items-center gap-1.5 border transition-colors shrink-0 ${
                  darkMode
                    ? 'border-slate-700 text-slate-300 hover:bg-error-900/40 hover:text-error-300 hover:border-error-800'
                    : 'border-neutral-200 text-slate-600 hover:bg-error-50 hover:text-error-700 hover:border-error-200'
                }`}
              >
                <Lucide.LogOut className="w-3.5 h-3.5" />
                {!isCompact && <span>Keluar</span>}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row font-sans selection:bg-brand-200 selection:text-brand-900 transition-colors duration-200 ${
        darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-default-background text-default-font'
      }`}
    >
      {/* Mobile Top Bar */}
      <header
        className={`md:hidden sticky top-0 z-40 h-16 px-4 py-2.5 flex items-center justify-between border-b backdrop-blur-md print:hidden ${
          darkMode
            ? 'bg-slate-900/90 border-slate-800'
            : 'bg-white/90 border-neutral-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <img
            src={images.logoCrest}
            alt="Logo PP Bumi Mas"
            onError={(e) => {
              if (e.currentTarget.dataset.fallbackApplied) return;
              e.currentTarget.dataset.fallbackApplied = '1';
              e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
            }}
            className="w-9 h-9 rounded-md object-contain bg-brand-900 p-0.5 shrink-0"
          />
          <div>
            <p className={`text-sm font-bold leading-tight ${darkMode ? 'text-white' : 'text-brand-900'}`}>
              RiceFlow
            </p>
            <p className="text-[11px] font-semibold text-subtext-color dark:text-slate-400">
              {activeNavLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-lg border ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-warning-400'
                : 'bg-neutral-50 border-neutral-200 text-warning-600'
            }`}
            aria-label="Ubah tema"
          >
            {darkMode ? <Lucide.Moon className="w-4 h-4" /> : <Lucide.Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`p-2 rounded-lg border ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-200'
                : 'bg-white border-neutral-200 text-slate-700'
            }`}
            aria-label="Buka navigasi"
          >
            <Lucide.Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className={`relative w-[276px] max-w-[85vw] h-full border-r shadow-xl z-10 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-neutral-200'
            }`}
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex relative shrink-0 h-screen sticky top-0 border-r flex-col z-30 transition-all duration-200 print:hidden ${
          sidebarCollapsed ? 'md:w-[76px]' : 'md:w-[260px]'
        } ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-neutral-200'}`}
      >
        {/* Edge Collapse Toggle Button */}
        <button
          type="button"
          onClick={toggleSidebarCollapse}
          aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className={`absolute -right-3 top-6 z-40 w-6 h-6 rounded-full border shadow-sm flex items-center justify-center transition-colors ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
              : 'bg-white border-neutral-200 text-slate-500 hover:text-slate-900 hover:bg-neutral-50'
          }`}
        >
          {sidebarCollapsed ? (
            <Lucide.ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <Lucide.ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Main Content Frame */}
      <main
        className={`flex-1 min-w-0 min-h-screen md:h-screen md:overflow-y-auto p-4 sm:p-6 md:p-8 pb-24 md:pb-8 print:p-0 print:h-auto print:overflow-visible print:bg-white ${
          darkMode ? 'bg-slate-950' : 'bg-default-background'
        }`}
      >
        <div className="max-w-[1360px] mx-auto">{children}</div>
      </main>

      {/* Mobile Floating Glassmorphism Bottom Navigation Bar with Thin Top Tab Indicator */}
      <nav
        aria-label="Navigasi cepat mobile"
        className={`md:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl border backdrop-blur-md shadow-lg px-1.5 py-1 print:hidden ${
          darkMode
            ? 'bg-slate-900/85 border-slate-700/80'
            : 'bg-white/85 border-neutral-200/90'
        }`}
      >
        <div className="grid grid-flow-col auto-cols-fr items-center">
          {bottomNavItems.map((item) => {
            const isActive = activeTab === item.id;
            const showDot = item.id === 'payments' && pendingPaymentsCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
                  isActive
                    ? darkMode
                      ? 'text-brand-300'
                      : 'text-brand-800'
                    : darkMode
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {/* Thin Top Active Tab Indicator Bar */}
                <span
                  className={`absolute top-0 h-0.5 w-8 rounded-full transition-all ${
                    isActive
                      ? darkMode
                        ? 'bg-brand-400 opacity-100'
                        : 'bg-brand-700 opacity-100'
                      : 'opacity-0'
                  }`}
                />
                <span className="relative">
                  {item.icon}
                  {showDot && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-error-500" />
                  )}
                </span>
                <span className="text-[10px] font-bold mt-1 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors ${
              darkMode
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Lucide.LayoutGrid className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-bold mt-1">Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
