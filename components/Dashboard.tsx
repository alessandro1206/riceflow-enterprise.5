import React from 'react';
import * as Lucide from 'lucide-react';
import { fCurrency, UserRole } from '../config';

interface DashboardProps {
  state: any;
  onNavigate?: (tab: string) => void;
  userRole?: UserRole;
}

export default function Dashboard({ state, onNavigate, userRole }: DashboardProps) {
  const piles = Array.isArray(state?.piles) ? state.piles : [];
  const inventory = Array.isArray(state?.inventory) ? state.inventory : [];
  const journal = Array.isArray(state?.journal) ? state.journal : [];
  const productionBook = Array.isArray(state?.productionBook) ? state.productionBook : [];
  const purchaseBook = Array.isArray(state?.purchaseBook) ? state.purchaseBook : [];
  const salesBook = Array.isArray(state?.salesBook) ? state.salesBook : [];

  const totalGabah = piles.reduce((acc: number, p: any) => acc + (p.currentWeight || 0), 0);
  const totalBeras = inventory.reduce((acc: number, i: any) => acc + (i.quantity || 0), 0);

  const getBalance = (code: string) =>
    journal.reduce(
      (acc: number, j: any) =>
        acc +
        (j.lines || []).reduce((lacc: number, l: any) => {
          if (l.accountId === code) return lacc + (l.debit || 0) - (l.credit || 0);
          return lacc;
        }, 0),
      0
    );

  const kasBalance = getBalance('11001');
  const piutangBalance = getBalance('13001');
  const utangBalance = Math.max(0, -getBalance('21001'));

  const canProduction = !userRole || ['admin', 'manager', 'operator'].includes(userRole);
  const canCoreFinance = !userRole || ['admin', 'manager', 'kasir'].includes(userRole);
  const canPayments = !userRole || ['admin', 'manager', 'kasir'].includes(userRole);

  // Build recent operational activities from live state books
  const recentActivities: {
    id: string;
    date: string;
    desc: string;
    metric: string;
    badgeText: string;
    badgeTone: 'success' | 'brand' | 'warning' | 'neutral';
  }[] = [
    ...productionBook.slice(-3).map((p: any) => ({
      id: String(p.id || Math.random()),
      date: p.date || '-',
      desc: `Giling Mixing (${(p.inputs || []).length} Pile)`,
      metric: `${Number(p.totalOutputWeight || p.totalOutput || 0).toLocaleString('id-ID')} kg`,
      badgeText: `${Number(p.yieldPercentage || 0).toFixed(1)}%`,
      badgeTone: (Number(p.yieldPercentage || 0) >= 65 ? 'success' : 'warning') as
        | 'success'
        | 'warning',
    })),
    ...purchaseBook.slice(-3).map((b: any) => ({
      id: String(b.id || Math.random()),
      date: b.date || '-',
      desc: `Gabah Masuk • ${b.plate || '-'} (${b.sup || '-'})`,
      metric: `${Number(b.net || 0).toLocaleString('id-ID')} kg`,
      badgeText: `Pile ${b.pile || '-'}`,
      badgeTone: 'brand' as const,
    })),
    ...salesBook.slice(-2).map((s: any) => ({
      id: String(s.id || Math.random()),
      date: s.date || '-',
      desc: `Kirim ${s.customerName || '-'} • ${s.platNo || '-'}`,
      metric: (s.items || []).map((it: any) => `${it.qty || 0} ${it.unit || 'Sak'}`).join(', ') || '-',
      badgeText: String(s.id || 'SJ'),
      badgeTone: 'neutral' as const,
    })),
  ]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 5);

  const badgeStyles: Record<'success' | 'brand' | 'warning' | 'neutral', string> = {
    success:
      'bg-success-50 text-success-700 border-success-200 dark:bg-success-900/30 dark:text-success-300 dark:border-success-800',
    brand:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:border-brand-800',
    warning:
      'bg-warning-50 text-warning-800 border-warning-300 dark:bg-warning-900/30 dark:text-warning-300 dark:border-warning-800',
    neutral:
      'bg-neutral-100 text-slate-700 border-neutral-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  const stats = [
    {
      label: 'KAS & BANK (11001)',
      value: fCurrency(kasBalance),
      badge: 'Saldo Jurnal 11001',
      badgeTone: 'success' as const,
      iconBg: 'bg-brand-50 border-brand-200 text-brand-700 dark:bg-brand-900/40 dark:border-brand-800 dark:text-brand-300',
      icon: <Lucide.Wallet className="w-4 h-4" />,
    },
    {
      label: 'PIUTANG JUAL (13001)',
      value: fCurrency(piutangBalance),
      badge: `${salesBook.length} pengiriman tercatat`,
      badgeTone: 'neutral' as const,
      iconBg: 'bg-neutral-100 border-neutral-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300',
      icon: <Lucide.CreditCard className="w-4 h-4" />,
    },
    {
      label: 'TOTAL GABAH (PILE A-E)',
      value: `${(totalGabah / 1000).toFixed(1)} Ton`,
      badge: `${totalGabah.toLocaleString('id-ID')} kg GKG/GKP`,
      badgeTone: 'warning' as const,
      iconBg: 'bg-warning-50 border-warning-200 text-warning-700 dark:bg-warning-900/40 dark:border-warning-800 dark:text-warning-300',
      icon: <Lucide.Layers className="w-4 h-4" />,
    },
    {
      label: 'STOK BERAS JADI',
      value: `${(totalBeras / 1000).toFixed(1)} Ton`,
      badge: `${inventory.length} Varian Produk`,
      badgeTone: 'brand' as const,
      iconBg: 'bg-brand-50 border-brand-200 text-brand-700 dark:bg-brand-900/40 dark:border-brand-800 dark:text-brand-300',
      icon: <Lucide.Package className="w-4 h-4" />,
    },
  ];

  const maxPileCapacity = 20000;
  const totalCapPct = piles.length
    ? Math.min(100, Math.round((totalGabah / (piles.length * maxPileCapacity)) * 100))
    : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight">
            Manajemen RiceFlow
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Monitoring Multicompany Real-time • Bumi Mas Group
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-50 border border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300 text-caption-bold">
            <Lucide.CheckCircle2 className="w-3.5 h-3.5" />
            Live Sync • Terhubung
          </span>
          {onNavigate && canProduction && (
            <button
              type="button"
              onClick={() => onNavigate('production')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-brand-800 hover:bg-brand-900 text-white text-body-bold shadow-sm transition-colors click-squish"
            >
              <Lucide.Scale className="w-4 h-4" />
              Input Timbangan
            </button>
          )}
        </div>
      </header>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 p-5 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 hover-lift"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-subtext-color dark:text-slate-400 uppercase tracking-wider">
                {s.label}
              </span>
              <div className={`w-8 h-8 rounded-md border flex items-center justify-center ${s.iconBg}`}>
                {s.icon}
              </div>
            </div>
            <p className="text-heading-2 font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {s.value}
            </p>
            <div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                  badgeStyles[s.badgeTone]
                }`}
              >
                {s.badge}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Operational Split: Pile A-E & Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Pile A-E */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Ringkasan Tumpukan Gabah (Pile A–E)
            </h3>
            <span
              className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${badgeStyles.warning}`}
            >
              Kapasitas {totalCapPct}%
            </span>
          </div>

          <div className="space-y-3">
            {piles.map((p: any) => {
              const weight = Number(p.currentWeight || 0);
              const pct = Math.min(100, Math.max(4, Math.round((weight / maxPileCapacity) * 100)));
              const isGkp = String(p.type || '').toUpperCase() === 'GKP';
              const statusLabel = isGkp
                ? 'Pengeringan'
                : weight >= 8000
                ? 'Siap Giling'
                : 'Cadangan';
              const statusTone = isGkp ? 'warning' : weight >= 8000 ? 'success' : 'neutral';

              return (
                <div
                  key={p.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 rounded-md bg-neutral-50 dark:bg-slate-800/60 border border-neutral-100 dark:border-slate-800 px-4 py-3"
                >
                  <div className="min-w-[125px]">
                    <p className="text-body-bold text-slate-900 dark:text-white">
                      Pile {p.id} • {p.type || 'GKG'}
                    </p>
                    <p className="text-caption font-mono tabular-nums text-subtext-color dark:text-slate-400">
                      {weight.toLocaleString('id-ID')} kg
                    </p>
                  </div>

                  <div className="flex-1 min-w-[100px] max-w-[200px]">
                    <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isGkp ? 'bg-warning-500' : 'bg-brand-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
                      badgeStyles[statusTone]
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Stok Beras & Hasil Samping */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Stok Beras &amp; Hasil Samping
            </h3>
            <span
              className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${badgeStyles.brand}`}
            >
              Gudang Jadi
            </span>
          </div>

          <div className="divide-y divide-neutral-border dark:divide-slate-800">
            {inventory.map((item: any, idx: number) => {
              const qty = Number(item.quantity || 0);
              const name = item.name || item.productName || `Produk ${idx + 1}`;
              const isByProduct =
                name.toLowerCase().includes('katul') || name.toLowerCase().includes('dedak');
              const zakCount = Math.floor(qty / 25);

              return (
                <div key={item.id || idx} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-body-bold text-slate-900 dark:text-slate-100 truncate">
                    {name}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-monospace-body font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {qty.toLocaleString('id-ID')} kg
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                        isByProduct
                          ? badgeStyles.warning
                          : idx === 0
                          ? badgeStyles.success
                          : badgeStyles.neutral
                      }`}
                    >
                      {isByProduct ? 'Pakan' : `${zakCount.toLocaleString('id-ID')} Zak`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Strip: Recent Activity & CoreTax / Account Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4 overflow-x-auto">
          <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
            Aktivitas Produksi &amp; Penerimaan Terakhir
          </h3>
          <table className="w-full text-left text-body">
            <thead>
              <tr className="border-b border-neutral-border dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-subtext-color dark:text-slate-400">
                <th className="py-2.5 pr-3">Tanggal</th>
                <th className="py-2.5 px-3">Keterangan / Nopol</th>
                <th className="py-2.5 px-3 text-right">Output / Netto</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
              {recentActivities.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-body text-subtext-color dark:text-slate-400"
                  >
                    Belum ada aktivitas produksi atau penerimaan gabah tercatat.
                  </td>
                </tr>
              ) : (
                recentActivities.map((act) => (
                  <tr key={act.id} className="hover:bg-neutral-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-3 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                      {act.date}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">
                      {act.desc}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {act.metric}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                          badgeStyles[act.badgeTone]
                        }`}
                      >
                        {act.badgeText}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Ringkasan Keuangan &amp; CoreTax
            </h3>
            {onNavigate && canCoreFinance && (
              <button
                type="button"
                onClick={() => onNavigate('core_finance')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand-50 hover:bg-brand-100 text-brand-800 dark:bg-brand-900/40 dark:text-brand-300 border border-brand-200 dark:border-brand-800 text-caption-bold transition-colors"
              >
                <Lucide.Banknote className="w-3.5 h-3.5" />
                Buka CoreTax
              </button>
            )}
          </div>

          <div
            className={`rounded-md border p-4 flex items-start gap-3 ${
              utangBalance > 0
                ? 'bg-warning-50 border-warning-300 text-warning-900 dark:bg-warning-900/20 dark:border-warning-800 dark:text-warning-200'
                : 'bg-neutral-50 border-neutral-200 text-slate-800 dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <Lucide.AlarmClock
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                utangBalance > 0 ? 'text-warning-700 dark:text-warning-400' : 'text-slate-400'
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-body-bold">
                Utang Dagang Petani (21001):{' '}
                <span className="font-mono tabular-nums">{fCurrency(utangBalance)}</span>
              </p>
              <p className="text-caption text-subtext-color dark:text-slate-400 mt-0.5">
                {utangBalance > 0
                  ? 'Periksa jadwal jatuh tempo pembayaran supplier di modul Tagihan & Reorder.'
                  : 'Tidak ada saldo utang jurnal terbuka pada buku lokal.'}
              </p>
              {onNavigate && canPayments && (
                <button
                  type="button"
                  onClick={() => onNavigate('payments')}
                  className="mt-2 inline-flex items-center gap-1 text-caption-bold text-brand-700 dark:text-brand-400 hover:underline"
                >
                  Cek Tagihan &amp; Reorder <Lucide.ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-md border border-brand-200 bg-brand-50/70 dark:bg-brand-900/20 dark:border-brand-800 p-4 flex items-start gap-3">
            <Lucide.Factory className="w-5 h-5 text-brand-700 dark:text-brand-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-body-bold text-brand-900 dark:text-brand-200">
                Produksi &amp; Penerimaan Tercatat
              </p>
              <p className="text-caption text-brand-800/80 dark:text-brand-300/80 mt-0.5 font-mono tabular-nums">
                {productionBook.length} batch giling • {purchaseBook.length} penerimaan gabah •{' '}
                {journal.length} entri jurnal
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
