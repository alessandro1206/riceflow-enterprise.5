import React, { useState } from 'react';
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
        icon: <Lucide.Factory className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'operator'],
      },
      {
        id: 'trading',
        label: 'Trading & Logistik',
        icon: <Lucide.ShoppingCart className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'kasir'],
      },
      {
        id: 'accounting',
        label: 'Pusat Akuntansi',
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
        icon: <Lucide.Banknote className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'kasir'],
      },
      {
        id: 'ask-riceflow',
        label: 'Ask RiceFlow AI',
        icon: <Lucide.Bot className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager', 'operator', 'kasir'],
        special: true,
      },
      {
        id: 'reports',
        label: 'Laporan Keuangan',
        icon: <Lucide.FileText className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager'],
      },
      {
        id: 'payments',
        label: 'Tagihan & Reorder',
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
        icon: <Lucide.Image className="w-[18px] h-[18px]" />,
        roles: ['admin', 'manager'],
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
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { images } = useBrandImages();
  const role: UserRole =
    userRole && userRole in ROLE_LABELS ? userRole : 'operator';
  const initials = (username || 'RF').trim().slice(0, 2).toUpperCase();

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const activeNavLabel =
    NAV_ITEMS.flatMap((s) => s.items).find((i) => i.id === activeTab)?.label || 'Dashboard';

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand Header */}
        <div
          className={`px-5 py-5 flex items-center justify-between border-b ${
            darkMode ? 'border-slate-800' : 'border-neutral-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <img
              src={images.logoCrest}
              alt="Logo PP Bumi Mas"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
              }}
              className="w-10 h-10 rounded-md object-contain bg-brand-900 p-0.5 shadow-sm shrink-0"
            />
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
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-neutral-100 dark:hover:bg-slate-800"
            aria-label="Tutup menu"
          >
            <Lucide.X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="p-3 space-y-4 overflow-y-auto custom-scrollbar">
          {NAV_ITEMS.map((section, si) => {
            const visibleItems = section.items.filter((item) => item.roles.includes(role));
            if (visibleItems.length === 0) return null;
            return (
              <div key={si} className="space-y-1">
                {section.section && (
                  <div
                    className={`px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] ${
                      darkMode ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {section.section}
                  </div>
                )}
                {visibleItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-body-bold transition-colors ${
                        isActive
                          ? item.special
                            ? 'bg-brand-800 text-white shadow-sm'
                            : darkMode
                            ? 'bg-brand-900/50 text-brand-300 border border-brand-700/60'
                            : 'bg-brand-50 text-brand-800 border border-brand-200'
                          : darkMode
                          ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100 border border-transparent'
                          : 'text-slate-600 hover:bg-neutral-50 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={
                            isActive
                              ? item.special
                                ? 'text-warning-300'
                                : 'text-brand-600 dark:text-brand-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.special && !isActive && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                          AI
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer Controls */}
      <div
        className={`p-3 border-t space-y-3 ${
          darkMode ? 'border-slate-800 bg-slate-900' : 'border-neutral-200 bg-neutral-50/70'
        }`}
      >
        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md border transition-colors ${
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
            <span>{darkMode ? 'Mode Gelap' : 'Mode Terang'}</span>
          </span>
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
        </button>

        <div
          className={`flex items-center justify-between gap-2 p-2.5 rounded-md border ${
            darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-neutral-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-brand-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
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
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari aplikasi"
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 border transition-colors shrink-0 ${
                darkMode
                  ? 'border-slate-700 text-slate-300 hover:bg-error-900/40 hover:text-error-300 hover:border-error-800'
                  : 'border-neutral-200 text-slate-600 hover:bg-error-50 hover:text-error-700 hover:border-error-200'
              }`}
            >
              <Lucide.LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row font-sans selection:bg-brand-200 selection:text-brand-900 transition-colors duration-200 ${
        darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-default-background text-default-font'
      }`}
    >
      {/* Mobile Top Bar */}
      <header
        className={`md:hidden sticky top-0 z-40 h-16 px-4 flex items-center justify-between border-b print:hidden ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-neutral-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <img
            src={images.logoCrest}
            alt="Logo PP Bumi Mas"
            onError={(e) => {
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
            className={`p-2 rounded-md border ${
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
            className={`p-2 rounded-md border ${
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
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className={`relative w-[272px] max-w-[85vw] h-full border-r shadow-lg z-10 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-neutral-200'
            }`}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Desktop Flat 260px Sidebar */}
      <aside
        className={`hidden md:flex md:w-[260px] shrink-0 h-screen sticky top-0 border-r flex-col z-30 print:hidden ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-neutral-200'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Main Content Frame */}
      <main
        className={`flex-1 min-w-0 min-h-screen md:h-screen md:overflow-y-auto p-4 sm:p-6 md:p-8 print:p-0 print:h-auto print:overflow-visible print:bg-white ${
          darkMode ? 'bg-slate-950' : 'bg-default-background'
        }`}
      >
        <div className="max-w-[1360px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
