import React, { useState, useEffect, useMemo } from 'react';
import * as Lucide from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { API_BASE, fCurrency, getAuthHeaders, UserRole } from '../config';

interface DashboardProps {
  state: any;
  onNavigate?: (tab: string) => void;
  userRole?: UserRole;
  username?: string;
}

type Timeframe = 'week' | 'month' | 'quarter';

export default function Dashboard({
  state,
  onNavigate,
  userRole,
  username,
}: DashboardProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('month');
  const [financeSales, setFinanceSales] = useState<any[]>([]);
  const [financePurchases, setFinancePurchases] = useState<any[]>([]);
  const [financeExpenses, setFinanceExpenses] = useState<any[]>([]);
  const [pendingBills, setPendingBills] = useState<any[]>([]);
  const [cloudFinanceLoaded, setCloudFinanceLoaded] = useState(false);

  const piles = Array.isArray(state?.piles) ? state.piles : [];
  const inventory = Array.isArray(state?.inventory) ? state.inventory : [];
  const journal = Array.isArray(state?.journal) ? state.journal : [];
  const productionBook = Array.isArray(state?.productionBook) ? state.productionBook : [];
  const purchaseBook = Array.isArray(state?.purchaseBook) ? state.purchaseBook : [];
  const salesBook = Array.isArray(state?.salesBook) ? state.salesBook : [];

  const canProduction = !userRole || ['admin', 'manager', 'operator'].includes(userRole);
  const canCoreFinance = !userRole || ['admin', 'manager', 'kasir'].includes(userRole);
  const canPayments = !userRole || ['admin', 'manager', 'kasir'].includes(userRole);

  // Pull live CoreTax Finance & Upcoming Bills when authenticated (gracefully skips in LandingPage preview)
  useEffect(() => {
    if (!onNavigate) return; // Skip live fetch in static LandingPage preview
    const token = typeof window !== 'undefined' ? localStorage.getItem('jwt_token') : null;
    if (!token || !canCoreFinance) return;

    let cancelled = false;
    const h = getAuthHeaders();
    Promise.all([
      fetch(`${API_BASE}/api/finance/sales`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch(`${API_BASE}/api/finance/purchases`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch(`${API_BASE}/api/finance/expenses`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch(`${API_BASE}/api/finance/payments/pending`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ])
      .then(([s, p, e, pend]) => {
        if (cancelled) return;
        setFinanceSales(Array.isArray(s) ? s : []);
        setFinancePurchases(Array.isArray(p) ? p : []);
        setFinanceExpenses(Array.isArray(e) ? e : []);
        setPendingBills(Array.isArray(pend) ? pend : []);
        setCloudFinanceLoaded(true);
      })
      .catch(() => {
        // Offline or unauthorized: stay on operational state gracefully
      });

    return () => {
      cancelled = true;
    };
  }, [onNavigate, canCoreFinance]);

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

  const journalKas = getBalance('11001');
  const totalSalesAmount = financeSales.reduce((a, s) => a + (Number(s.total_amount) || 0), 0);
  const totalPurchasesAmount = financePurchases.reduce(
    (a, p) => a + (Number(p.total_amount) || 0),
    0
  );
  const totalExpensesAmount = financeExpenses.reduce((a, e) => a + (Number(e.amount) || 0), 0);

  const paidSales = financeSales
    .filter((s) => s.payment_status === 'Lunas')
    .reduce((a, s) => a + (Number(s.total_amount) || 0), 0);
  const paidPurchases = financePurchases
    .filter((p) => p.payment_status === 'Lunas')
    .reduce((a, p) => a + (Number(p.total_amount) || 0), 0);

  const activeCashBalance =
    cloudFinanceLoaded && (financeSales.length > 0 || financePurchases.length > 0)
      ? paidSales - paidPurchases - totalExpensesAmount
      : journalKas;

  // Completion ring: paid purchases vs total purchases
  const paidCount = financePurchases.filter((p) => p.payment_status === 'Lunas').length;
  const totalPurchaseCount = financePurchases.length;
  const settlementPct =
    totalPurchaseCount > 0 ? Math.round((paidCount / totalPurchaseCount) * 100) : 100;
  const ringR = 22;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - settlementPct / 100);

  // Stapel capacity + 12-segment vertical bar gauge (Orbit Runway style)
  const maxPileCapacity = 20000;
  const totalMaxCapacity = Math.max(1, piles.length * maxPileCapacity);
  const totalCapPct = Math.min(100, Math.round((totalGabah / totalMaxCapacity) * 100));
  const filledSegments = Math.max(1, Math.round((totalCapPct / 100) * 12));

  // Build Cash Flow chart data by timeframe (real finance rows when present, or clean baseline series)
  const cashFlowSeries = useMemo(() => {
    const now = new Date();
    const labels: { key: string; label: string; inflow: number; outflow: number }[] = [];

    if (timeframe === 'week') {
      const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        labels.push({
          key,
          label: dayNames[d.getDay()],
          inflow: 0,
          outflow: 0,
        });
      }
      financeSales.forEach((s) => {
        const k = String(s.date || '').slice(0, 10);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.inflow += Number(s.total_amount) || 0;
      });
      financePurchases.forEach((p) => {
        const k = String(p.date || '').slice(0, 10);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.outflow += Number(p.total_amount) || 0;
      });
      financeExpenses.forEach((e) => {
        const k = String(e.date || '').slice(0, 10);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.outflow += Number(e.amount) || 0;
      });
    } else if (timeframe === 'quarter') {
      const currentQ = Math.floor(now.getMonth() / 3);
      for (let i = 3; i >= 0; i--) {
        const totalQ = now.getFullYear() * 4 + currentQ - i;
        const year = Math.floor(totalQ / 4);
        const qNum = (totalQ % 4) + 1;
        const key = `${year}-Q${qNum}`;
        labels.push({
          key,
          label: `Q${qNum} '${String(year).slice(-2)}`,
          inflow: 0,
          outflow: 0,
        });
      }
      const toQuarterKey = (rawDate: any) => {
        if (!rawDate) return '';
        const d = new Date(rawDate);
        if (Number.isNaN(d.getTime())) return '';
        return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
      };
      financeSales.forEach((s) => {
        const slot = labels.find((l) => l.key === toQuarterKey(s.date));
        if (slot) slot.inflow += Number(s.total_amount) || 0;
      });
      financePurchases.forEach((p) => {
        const slot = labels.find((l) => l.key === toQuarterKey(p.date));
        if (slot) slot.outflow += Number(p.total_amount) || 0;
      });
      financeExpenses.forEach((e) => {
        const slot = labels.find((l) => l.key === toQuarterKey(e.date));
        if (slot) slot.outflow += Number(e.amount) || 0;
      });
    } else {
      const monthNames = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'Mei',
        'Jun',
        'Jul',
        'Agu',
        'Sep',
        'Okt',
        'Nov',
        'Des',
      ];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        labels.push({
          key,
          label: monthNames[d.getMonth()],
          inflow: 0,
          outflow: 0,
        });
      }
      financeSales.forEach((s) => {
        const k = String(s.date || '').slice(0, 7);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.inflow += Number(s.total_amount) || 0;
      });
      financePurchases.forEach((p) => {
        const k = String(p.date || '').slice(0, 7);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.outflow += Number(p.total_amount) || 0;
      });
      financeExpenses.forEach((e) => {
        const k = String(e.date || '').slice(0, 7);
        const slot = labels.find((l) => l.key === k);
        if (slot) slot.outflow += Number(e.amount) || 0;
      });
    }

    const hasAnyRealValues = labels.some((l) => l.inflow > 0 || l.outflow > 0);
    if (hasAnyRealValues) return labels;

    // Clean baseline illustration when DB has no finance entries yet (or in LandingPage preview)
    const sampleIn = [38, 42, 54, 49, 66, 74, 82];
    const sampleOut = [28, 33, 39, 36, 45, 48, 52];
    return labels.map((l, idx) => ({
      ...l,
      inflow: sampleIn[idx % sampleIn.length] * 1_000_000,
      outflow: sampleOut[idx % sampleOut.length] * 1_000_000,
    }));
  }, [timeframe, financeSales, financePurchases, financeExpenses]);

  const isSampleChart =
    financeSales.length === 0 && financePurchases.length === 0 && financeExpenses.length === 0;

  // Merge recent CoreTax + operational transactions into one crisp activity table
  const recentTransactions = useMemo(() => {
    const rows: {
      id: string;
      title: string;
      category: string;
      date: string;
      status: string;
      statusTone: 'success' | 'warning' | 'brand' | 'neutral';
      amountLabel: string;
    }[] = [
      ...financeSales.slice(0, 3).map((s) => ({
        id: `sale-${s.id}`,
        title: s.customer_name || 'Penjualan Beras',
        category: s.brand_name || 'Penjualan CoreTax',
        date: String(s.date || '').slice(0, 10) || '-',
        status: s.payment_status || 'Piutang',
        statusTone: (s.payment_status === 'Lunas' ? 'success' : 'warning') as
          | 'success'
          | 'warning',
        amountLabel: `+${fCurrency(Number(s.total_amount) || 0)}`,
      })),
      ...financePurchases.slice(0, 3).map((p) => ({
        id: `pur-${p.id}`,
        title: p.supplier_name || 'Pembelian Gabah',
        category: p.item_name || 'Gabah Masuk',
        date: String(p.date || '').slice(0, 10) || '-',
        status: p.payment_status || 'DP',
        statusTone: (p.payment_status === 'Lunas' ? 'success' : 'warning') as
          | 'success'
          | 'warning',
        amountLabel: `-${fCurrency(Number(p.total_amount) || 0)}`,
      })),
      ...productionBook.slice(-3).map((p: any) => ({
        id: String(p.id || Math.random()),
        title: `Giling Mixing (${(p.inputs || []).length} Pile)`,
        category: 'Produksi Kilang',
        date: p.date || '-',
        status: `Rendemen ${Number(p.yieldPercentage || 0).toFixed(1)}%`,
        statusTone: (Number(p.yieldPercentage || 0) >= 65 ? 'success' : 'warning') as
          | 'success'
          | 'warning',
        amountLabel: `${Number(p.totalOutputWeight || p.totalOutput || 0).toLocaleString('id-ID')} kg`,
      })),
      ...purchaseBook.slice(-2).map((b: any) => ({
        id: String(b.id || Math.random()),
        title: `${b.sup || 'Petani'} • ${b.plate || '-'}`,
        category: `Timbangan Pile ${b.pile || '-'}`,
        date: b.date || '-',
        status: 'Tercatat',
        statusTone: 'brand' as const,
        amountLabel: `${Number(b.net || 0).toLocaleString('id-ID')} kg`,
      })),
      ...salesBook.slice(-2).map((s: any) => ({
        id: String(s.id || Math.random()),
        title: s.customerName || 'Pengiriman',
        category: `Surat Jalan ${s.id || ''}`,
        date: s.date || '-',
        status: s.platNo || 'Terkirim',
        statusTone: 'neutral' as const,
        amountLabel:
          (s.items || []).map((it: any) => `${it.qty || 0} ${it.unit || 'Sak'}`).join(', ') || '-',
      })),
    ];

    return rows.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
  }, [financeSales, financePurchases, productionBook, purchaseBook, salesBook]);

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

  const hour = new Date().getHours();
  const greeting =
    hour < 11 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 18 ? 'Selamat Sore' : 'Selamat Malam';
  const displayUser = username ? `, ${username}` : '';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Orbit-Style Greeting Header + Glassy Timeframe Segmented Switch */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight">
            {greeting}
            {displayUser}
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Ringkasan operasional kilang Srono &amp; arus kas PP Bumi Mas hari ini.
          </p>
        </div>

        {/* Glassy Segmented Timeframe Pill Switch */}
        <div className="inline-flex items-center p-1 rounded-xl bg-neutral-100/90 dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 backdrop-blur-sm w-fit">
          {(
            [
              { id: 'week', label: 'Minggu' },
              { id: 'month', label: 'Bulan' },
              { id: 'quarter', label: 'Kuartal' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeframe(opt.id)}
              className={`px-3.5 py-1.5 rounded-lg text-caption-bold transition-all ${
                timeframe === opt.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-subtext-color dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      {/* Top 3-Card Orbit Hero Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Dark Forest Emerald Hero Balance Card */}
        <div className="lg:col-span-5 rounded-2xl bg-brand-900 text-white p-6 shadow-md border border-brand-800 flex flex-col justify-between gap-5 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-medium text-brand-200">
              Saldo Kas &amp; Arus Bersih • {cloudFinanceLoaded ? 'CoreTax Live' : 'Jurnal 11001'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-brand-800 border border-brand-700 text-[10px] font-bold text-brand-200">
              PP Bumi Mas
            </span>
          </div>

          <p className="text-3xl sm:text-[32px] font-bold font-mono tabular-nums tracking-tight text-white">
            {fCurrency(activeCashBalance)}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onNavigate && canProduction && (
              <button
                type="button"
                onClick={() => onNavigate('production')}
                className="px-3.5 py-2 rounded-lg bg-warning-400 hover:bg-warning-300 text-slate-950 font-bold text-caption-bold inline-flex items-center gap-1.5 transition-colors click-squish"
              >
                <Lucide.Scale className="w-3.5 h-3.5" />
                Timbang
              </button>
            )}
            {onNavigate && canCoreFinance && (
              <button
                type="button"
                onClick={() => onNavigate('core_finance')}
                className="px-3.5 py-2 rounded-lg bg-brand-800 hover:bg-brand-700 border border-brand-700 text-white font-bold text-caption-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Lucide.Banknote className="w-3.5 h-3.5" />
                CoreTax
              </button>
            )}
            {onNavigate && canPayments && (
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="px-3.5 py-2 rounded-lg bg-brand-800 hover:bg-brand-700 border border-brand-700 text-white font-bold text-caption-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Lucide.AlarmClock className="w-3.5 h-3.5" />
                Tagihan
              </button>
            )}
          </div>
        </div>

        {/* 2. Penjualan & Sparkline Card */}
        <div className="lg:col-span-4 min-w-0 rounded-2xl bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-caption font-semibold text-subtext-color dark:text-slate-400">
                Total Penjualan Beras
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {fCurrency(totalSalesAmount)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-50 border border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300 text-[11px] font-bold">
              <Lucide.TrendingUp className="w-3 h-3" />
              {financeSales.length || salesBook.length} Tx
            </span>
          </div>

          <div className="h-16 w-full">
            {totalSalesAmount > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashFlowSeries} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rfSparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="inflow"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#rfSparkFill)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full rounded-lg border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-800/40 flex items-center justify-center px-3 text-center text-[11px] text-subtext-color dark:text-slate-400">
                Grafik tren otomatis aktif setelah penjualan CoreTax dicatat
              </div>
            )}
          </div>
        </div>

        {/* 3. Orbit-Style 12-Segment Capacity Gauge Card (Pile A-E) */}
        <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-caption font-semibold text-subtext-color dark:text-slate-400">
                Stok Gabah Stapel
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {(totalGabah / 1000).toFixed(1)}{' '}
                <span className="text-sm font-semibold text-subtext-color">Ton</span>
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-warning-50 border border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-700 dark:text-warning-300 text-[11px] font-bold font-mono">
              {totalCapPct}%
            </span>
          </div>

          {/* 12 Vertical Segmented Capacity Bars */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-12 gap-1.5 items-end h-12">
              {Array.from({ length: 12 }).map((_, idx) => {
                const active = idx < filledSegments;
                return (
                  <div
                    key={idx}
                    className={`rounded-sm transition-all ${
                      active
                        ? idx >= 9
                          ? 'bg-warning-500 h-full'
                          : 'bg-brand-600 dark:bg-brand-500 h-full'
                        : 'bg-neutral-100 dark:bg-slate-800 h-3/4'
                    }`}
                  />
                );
              })}
            </div>
            <p className="text-[11px] text-subtext-color dark:text-slate-400">
              Beras Jadi: <strong className="font-mono">{(totalBeras / 1000).toFixed(1)} Ton</strong>{' '}
              • {inventory.length} Varian
            </p>
          </div>
        </div>
      </div>

      {/* Middle Split: Cash Flow Dual-Line Chart (7) + Upcoming Bills & Circular Ring (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cash Flow Chart */}
        <section className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Arus Kas Kilang &amp; Penjualan
              </h3>
              <p className="text-caption text-subtext-color dark:text-slate-400">
                {isSampleChart
                  ? 'Contoh proyeksi — otomatis terisi saat transaksi CoreTax dicatat'
                  : 'Perbandingan uang masuk (penjualan) vs keluar (gabah & biaya)'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-caption font-semibold">
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
                Uang Masuk
              </span>
              <span className="inline-flex items-center gap-1.5 text-subtext-color dark:text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                Uang Keluar
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashFlowSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="rfInflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.25)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => {
                    const n = Number(v) || 0;
                    if (Math.abs(n) >= 1_000_000) {
                      const jt = n / 1_000_000;
                      return `${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`;
                    }
                    if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}rb`;
                    return `${n}`;
                  }}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [
                    fCurrency(Number(value) || 0),
                    name === 'inflow' ? 'Uang Masuk' : 'Uang Keluar',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="inflow"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#rfInflowGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="outflow"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Upcoming Bills + Circular Settlement Ring (APPBRAINY + Orbit style) */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-neutral-border dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Tagihan Jatuh Tempo
              </h3>
              {onNavigate && canPayments && (
                <button
                  type="button"
                  onClick={() => onNavigate('payments')}
                  className="text-caption-bold text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>Kelola</span>
                  <Lucide.ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Clean Circular Settlement Ring Card */}
            <div className="rounded-xl bg-neutral-50 dark:bg-slate-800/70 border border-neutral-100 dark:border-slate-800 p-3.5 flex items-center gap-3.5">
              <div className="relative w-14 h-14 shrink-0">
                <svg className="w-14 h-14 -rotate-90" viewBox="0 0 54 54">
                  <circle
                    cx="27"
                    cy="27"
                    r={ringR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-neutral-200 dark:text-slate-700"
                  />
                  <circle
                    cx="27"
                    cy="27"
                    r={ringR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    className="text-brand-600 dark:text-brand-400 transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {settlementPct}%
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-body-bold text-slate-900 dark:text-white">
                  {paidCount} dari {totalPurchaseCount} transaksi lunas
                </p>
                <p className="text-caption text-subtext-color dark:text-slate-400">
                  {pendingBills.length} tagihan supplier menunggu pelunasan
                </p>
              </div>
            </div>

            {/* Grouped Single-Card Hairline List */}
            {pendingBills.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 dark:border-slate-700 p-6 text-center text-caption text-subtext-color dark:text-slate-400">
                Tidak ada tagihan supplier tertunggak saat ini.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-slate-800 border border-neutral-100 dark:border-slate-800 rounded-xl overflow-hidden">
                {pendingBills.slice(0, 4).map((bill) => (
                  <div
                    key={bill.id}
                    className="px-3.5 py-3 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          bill.is_overdue
                            ? 'bg-error-50 text-error-700 dark:bg-error-900/40 dark:text-error-300'
                            : 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-300'
                        }`}
                      >
                        {String(bill.supplier_name || 'S').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-caption-bold text-slate-900 dark:text-white truncate">
                          {bill.supplier_name}
                        </p>
                        <p className="text-[11px] text-subtext-color dark:text-slate-400 truncate">
                          {bill.due_date
                            ? `Jatuh tempo ${String(bill.due_date).slice(0, 10)}`
                            : bill.item_name || 'Pembelian Gabah'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <span className="font-mono text-caption-bold tabular-nums text-slate-900 dark:text-white">
                        {fCurrency(Number(bill.total_amount) || 0)}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          bill.is_overdue
                            ? 'bg-error-500'
                            : bill.is_urgent
                            ? 'bg-warning-500'
                            : 'bg-brand-500'
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onNavigate && canCoreFinance && (
            <button
              type="button"
              onClick={() => onNavigate('core_finance')}
              className="w-full py-2.5 px-3 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/60 hover:bg-brand-50 dark:hover:bg-slate-800 text-caption-bold text-brand-800 dark:text-brand-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Lucide.Plus className="w-3.5 h-3.5" />
              <span>Catat Pembelian / Penjualan Baru</span>
            </button>
          )}
        </section>
      </div>

      {/* Bottom Split: Pile A-E Summary (5) + Recent Transactions Grouped Table (7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Tumpukan Gabah (Pile A–E)
            </h3>
            <span className="text-caption font-mono text-subtext-color dark:text-slate-400">
              {totalGabah.toLocaleString('id-ID')} kg
            </span>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-slate-800 border border-neutral-100 dark:border-slate-800 rounded-xl overflow-hidden">
            {piles.map((p: any) => {
              const weight = Number(p.currentWeight || 0);
              const pct = Math.min(100, Math.max(4, Math.round((weight / maxPileCapacity) * 100)));
              const isGkp = String(p.type || '').toUpperCase() === 'GKP';
              return (
                <div
                  key={p.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-slate-900"
                >
                  <div className="min-w-[96px]">
                    <p className="text-caption-bold text-slate-900 dark:text-white">
                      Pile {p.id} • {p.type || 'GKG'}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-subtext-color dark:text-slate-400">
                      {weight.toLocaleString('id-ID')} kg
                    </p>
                  </div>
                  <div className="flex-1 max-w-[140px]">
                    <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isGkp ? 'bg-warning-500' : 'bg-brand-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isGkp ? 'bg-warning-500' : weight >= 8000 ? 'bg-success-500' : 'bg-slate-400'
                    }`}
                    title={isGkp ? 'Pengeringan' : weight >= 8000 ? 'Siap Giling' : 'Cadangan'}
                  />
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Aktivitas &amp; Transaksi Terakhir
            </h3>
            {onNavigate && canCoreFinance && (
              <button
                type="button"
                onClick={() => onNavigate('core_finance')}
                className="text-caption-bold text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Lihat semua</span>
                <Lucide.ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 dark:border-slate-700 p-8 text-center text-caption text-subtext-color dark:text-slate-400">
              Belum ada aktivitas terbaru. Mulai dari Timbangan Gabah atau CoreTax Finance.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-neutral-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-subtext-color dark:text-slate-400">
                    <th className="py-2.5 pr-3">Pihak / Aktivitas</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Nilai / Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-slate-800 text-caption">
                  {recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-neutral-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">
                        {tx.title}
                      </td>
                      <td className="py-3 px-3 text-subtext-color dark:text-slate-400">
                        {tx.category}
                      </td>
                      <td className="py-3 px-3 font-mono text-subtext-color dark:text-slate-400">
                        {tx.date}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            badgeStyles[tx.statusTone]
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {tx.amountLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
