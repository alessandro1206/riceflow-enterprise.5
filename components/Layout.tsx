import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as Lucide from 'lucide-react';
import { UserRole } from '../config';
import { DEFAULT_BRAND_IMAGES, useBrandImages } from '../BrandImageContext';

const roles: Record<UserRole, string> = { admin: 'Administrator', manager: 'Manajer', operator: 'Operator', kasir: 'Kasir' };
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
        label: 'Produksi & Gabah',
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
        label: 'Tagihan & Jatuh Tempo',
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


type SyncStatus = 'loading' | 'saved' | 'pending' | 'saving' | 'error' | 'conflict' | 'unavailable';
interface LayoutProps {
  children: React.ReactNode; activeTab: string; setActiveTab: (tab: string) => void;
  darkMode: boolean; setDarkMode: (dark: boolean) => void;
  userRole: UserRole; username: string; onLogout?: () => void;
  totalGabahKg?: number; maxCapacityKg?: number; pendingPaymentsCount?: number;
  syncStatus?: SyncStatus; onRefresh?: () => void; onRetry?: () => void;
}

export default function Layout({ children, activeTab, setActiveTab, darkMode, setDarkMode, userRole, username, onLogout,
  totalGabahKg = 0, maxCapacityKg = 100000, pendingPaymentsCount = 0, syncStatus = 'loading', onRefresh, onRetry }: LayoutProps) {
  const { images } = useBrandImages();
  const role = roles[userRole] ? userRole : 'operator';
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const allItems = NAV_ITEMS.flatMap(section => section.items).filter(item => item.roles.includes(role));
  const selected = allItems.find(item => item.id === activeTab);
  const mobileIds = role==='operator'?['dashboard','production','ask-riceflow']:role==='kasir'?['dashboard','trading','payments']:['dashboard','production','trading'];
  const mobileItems = mobileIds.map(id=>allItems.find(item=>item.id===id)).filter((item):item is NavItem=>Boolean(item));
  const openSearch = useCallback(() => {
    setQuery('');
    if (!modal.current?.open) modal.current?.showModal();
    requestAnimationFrame(() => search.current?.focus());
  }, []);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); openSearch();
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [openSearch]);
  const selectTab = (id: string) => { setActiveTab(id); modal.current?.close(); };
  const cap = Math.min(100, Math.max(0, (totalGabahKg / Math.max(1, maxCapacityKg)) * 100));
  const filtered = allItems.filter(item => (item.label + ' ' + item.shortLabel).toLowerCase().includes(query.trim().toLowerCase()));
  const syncLabel: Record<SyncStatus, string> = { loading:'Memuat', saved:'Tersimpan', pending:'Menunggu simpan', saving:'Menyimpan…', error:'Gagal menyimpan', conflict:'Konflik data', unavailable:'Cloud tidak tersedia' };

  const brand = <div className="rf-brand">
    <img src={images.logoCrest} alt="PP Bumi Mas" onError={e => { if(!e.currentTarget.dataset.fallbackApplied) { e.currentTarget.dataset.fallbackApplied = '1'; e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest; } }} />
    <div className="rf-brand-copy"><strong>RiceFlow<span>.</span></strong><small>PP Bumi Mas</small></div>
  </div>;

  const navButton = (item: NavItem) => <button key={item.id} type="button" onClick={() => selectTab(item.id)}
    aria-current={item.id === activeTab ? 'page' : undefined} aria-label={item.label}
    title={item.label} className={'rf-nav-link' + (activeTab === item.id ? ' is-active' : '')}>
      {item.icon}<span className="rf-nav-label">{item.label}</span>
      {item.id === 'payments' && pendingPaymentsCount > 0 && <span className="rf-nav-count">{pendingPaymentsCount}</span>}
    </button>;

  return (
    <div className={'rf-workspace' + (collapsed ? ' rf-collapsed' : '')}>
      <a href="#rf-main" className="rf-skip">Langsung ke konten</a>
      <aside className="rf-sidebar print:hidden">
        <div className="rf-sidebar-top">{brand}
          <button className="rf-icon-button rf-collapse" type="button" onClick={() => setCollapsed(v => !v)} aria-label={collapsed ? 'Perluas menu' : 'Ciutkan menu'}>
            {collapsed ? <Lucide.PanelLeftOpen size={18}/> : <Lucide.PanelLeftClose size={18}/>}
          </button>
        </div>
        <button onClick={openSearch} className="rf-search-trigger" type="button" title="Cari modul (Ctrl+K)"><Lucide.Search size={17}/><span>Cari modul</span><kbd>Ctrl K</kbd></button>
        <nav className="rf-side-nav" aria-label="Modul RiceFlow">
          {NAV_ITEMS.map((section, i) => {
            const visible = section.items.filter(item => item.roles.includes(role));
            return visible.length > 0 && <div className="rf-nav-section" key={i}>
              {section.section && <h2 className="rf-section-name">{section.section}</h2>}
              {visible.map(navButton)}
            </div>;
          })}
        </nav>
        <div className="rf-capacity">
          <div><span>Stok gabah</span><strong>{cap.toFixed(0)}%</strong></div>
          <div className="rf-progress" role="progressbar" aria-label="Kapasitas gabah" aria-valuenow={Math.round(cap)} aria-valuemin={0} aria-valuemax={100}><span style={{width: `${cap}%`}}/></div>
          <small>{(totalGabahKg / 1000).toLocaleString('id-ID', {maximumFractionDigits:1})} / {maxCapacityKg/1000} ton</small>
        </div>
        <div className="rf-account"><span className="rf-avatar">{username.trim().slice(0,2).toUpperCase() || 'RF'}</span>
          <div className="rf-account-text"><strong>{username}</strong><small>{roles[role]}</small></div>
          <button type="button" className="rf-icon-button" title="Keluar" aria-label="Keluar" onClick={onLogout}><Lucide.LogOut size={18}/></button>
        </div>
      </aside>
      <div className="rf-main-column">
        <header className="rf-toolbar print:hidden">
          <div className="rf-toolbar-title"><button className="rf-icon-button rf-mobile-menu" aria-label="Buka menu" onClick={openSearch}><Lucide.Menu size={21}/></button>
            <div><span>RiceFlow / Workspace</span><strong>{selected?.label || 'Dashboard'}</strong></div>
          </div>
          <div className="rf-toolbar-actions">
            <span className={'rf-sync rf-sync-'+syncStatus} role="status"><i/>{syncLabel[syncStatus]}</span>
            <button className="rf-icon-button" onClick={openSearch} title="Cari modul" aria-label="Cari modul"><Lucide.Search size={19}/></button>
            <button className="rf-icon-button" onClick={onRefresh} disabled={syncStatus === 'saving'} title="Muat ulang" aria-label="Muat ulang"><Lucide.RefreshCw size={18}/></button>
            <button className="rf-icon-button" onClick={() => setDarkMode(!darkMode)} aria-label={darkMode ? 'Tema terang' : 'Tema gelap'} title="Ubah tema">{darkMode ? <Lucide.Sun size={19}/> : <Lucide.Moon size={19}/>}</button>
            <button className="rf-icon-button rf-mobile-menu" onClick={onLogout} aria-label="Keluar"><Lucide.LogOut size={18}/></button>
          </div>
        </header>
        <main id="rf-main" tabIndex={-1} className="rf-main">
          {syncStatus === 'error' && <div className="rf-sync-alert print:hidden" role="alert"><Lucide.AlertCircle size={19}/><span>Perubahan belum tersimpan. Periksa koneksi lalu coba lagi.</span><button onClick={onRetry} className="rf-secondary">Coba lagi</button></div>}
          <div className="rf-content">{children}</div>
        </main>
      </div>
      <nav className="rf-phone-nav print:hidden" aria-label="Navigasi utama ponsel">
        {mobileItems.map(item=><button type="button" key={item.id} aria-current={activeTab===item.id?'page':undefined}
          aria-label={item.label} onClick={()=>selectTab(item.id)}>{item.icon}<span>{item.shortLabel}</span></button>)}
        <button type="button" onClick={openSearch} aria-label="Semua modul"><Lucide.LayoutGrid size={20}/><span>Modul</span></button>
      </nav>
      <dialog ref={modal} className="rf-command print:hidden" aria-label="Cari modul RiceFlow" onClick={e => { if (e.target === modal.current) modal.current?.close(); }}>
        <div className="rf-command-inner">
          <div className="rf-command-search"><Lucide.Search size={21}/><input ref={search} aria-label="Cari modul" value={query} placeholder="Cari produksi, tagihan, laporan…" onChange={e=>setQuery(e.target.value)}
            onKeyDown={e => { if(e.key === 'Enter' && filtered.length) { e.preventDefault(); selectTab(filtered[0].id); } }}/><button className="rf-icon-button" onClick={()=>modal.current?.close()} aria-label="Tutup pencarian"><Lucide.X size={20}/></button></div>
          <div className="rf-command-results">{filtered.length ? filtered.map(navButton) : <p>Tidak ada modul yang sesuai.</p>}</div>
        </div>
      </dialog>
    </div>
  );
}
