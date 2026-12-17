import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, fCurrency, getAuthHeaders } from '../config';

interface ReportData {
  purchases: any[];
  sales: any[];
  expenses: any[];
}

export default function ReportPanel() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('monthly');
  const [data, setData] = useState<ReportData>({ purchases: [], sales: [], expenses: [] });
  const [loading, setLoading] = useState(true);
  const currentYearMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };
  const [selectedMonth, setSelectedMonth] = useState(currentYearMonth);

  useEffect(() => {
    let cancelled = false;
    const h = getAuthHeaders();
    setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/api/finance/purchases`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch(`${API_BASE}/api/finance/sales`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch(`${API_BASE}/api/finance/expenses`, { headers: h })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ])
      .then(([p, s, e]) => {
        if (cancelled) return;
        setData({
          purchases: Array.isArray(p) ? p : [],
          sales: Array.isArray(s) ? s : [],
          expenses: Array.isArray(e) ? e : [],
        });
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const safeSelectedMonth = /^\d{4}-\d{2}$/.test(selectedMonth)
    ? selectedMonth
    : currentYearMonth();

  const filterByPeriod = (items: any[], dateField: string = 'date') => {
    if (!Array.isArray(items)) return [];
    const now = new Date();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 0, 0, 0, 0);
    const [year, month] = safeSelectedMonth.split('-').map(Number);

    return items.filter((item) => {
      const rawDate = item?.[dateField] || item?.date || item?.created_at;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return false;
      const localDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      if (period === 'weekly') {
        return localDay >= weekStart && localDay <= todayEnd;
      }
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
  };

  const filteredPurchases = filterByPeriod(data.purchases);
  const filteredSales = filterByPeriod(data.sales);
  const filteredExpenses = filterByPeriod(data.expenses);

  const totalPendapatan = filteredSales.reduce((a: number, s: any) => a + (s.total_amount || 0), 0);
  const totalHPP = filteredPurchases.reduce((a: number, p: any) => a + (p.total_amount || 0), 0);
  const totalBiaya = filteredExpenses.reduce((a: number, e: any) => a + (e.amount || 0), 0);
  const labaKotor = totalPendapatan - totalHPP;
  const labaBersih = labaKotor - totalBiaya;

  const expensesByCategory: Record<string, number> = {};
  filteredExpenses.forEach((e: any) => {
    const cat = e.category || e.description || 'Lain-lain';
    expensesByCategory[cat] = (expensesByCategory[cat] || 0) + (e.amount || 0);
  });

  const handlePrint = () => window.print();

  const periodLabel =
    period === 'weekly'
      ? `Minggu Ini (${new Date(Date.now() - 7 * 86400000).toLocaleDateString(
          'id-ID'
        )} - ${new Date().toLocaleDateString('id-ID')})`
      : new Date(`${safeSelectedMonth}-01T00:00:00`).toLocaleDateString('id-ID', {
          month: 'long',
          year: 'numeric',
        });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <Lucide.FileText className="w-7 h-7 text-brand-700 dark:text-brand-400" />
            Laporan Keuangan
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Laporan Laba Rugi (Income Statement) Siap Cetak
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-white dark:bg-slate-900 p-1 rounded-md border border-neutral-border dark:border-slate-800 shadow-sm gap-1">
            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`px-3.5 py-2 rounded text-caption-bold transition-colors ${
                period === 'weekly'
                  ? 'bg-brand-800 text-white shadow-sm'
                  : 'text-subtext-color dark:text-slate-400 hover:bg-neutral-50 dark:hover:bg-slate-800'
              }`}
            >
              Mingguan
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`px-3.5 py-2 rounded text-caption-bold transition-colors ${
                period === 'monthly'
                  ? 'bg-brand-800 text-white shadow-sm'
                  : 'text-subtext-color dark:text-slate-400 hover:bg-neutral-50 dark:hover:bg-slate-800'
              }`}
            >
              Bulanan
            </button>
          </div>

          {period === 'monthly' && (
            <input
              type="month"
              value={safeSelectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || currentYearMonth())}
              className="h-10 px-3 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 rounded-md font-semibold text-caption text-slate-800 dark:text-slate-200"
            />
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="h-10 bg-brand-800 hover:bg-brand-900 text-white px-4 rounded-md font-bold text-caption-bold flex items-center gap-2 shadow-sm transition-colors"
          >
            <Lucide.Printer className="w-4 h-4" /> Cetak PDF
          </button>
        </div>
      </header>

      {/* Printable Report Sheet */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden print:shadow-none print:border-none print:rounded-none print:bg-white print:text-slate-900">
        {/* Letterhead */}
        <div className="p-6 sm:p-8 border-b border-neutral-border dark:border-slate-800 print:border-b-4 print:border-brand-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-brand-900 rounded-md flex items-center justify-center shrink-0">
                <Lucide.Wheat className="w-6 h-6 text-warning-300" />
              </div>
              <div>
                <h1 className="text-heading-2 font-bold text-slate-900 dark:text-white tracking-tight print:text-slate-900">
                  BUMI MAS GROUP
                </h1>
                <p className="text-caption text-subtext-color dark:text-slate-400 font-medium">
                  Pabrik Penggilingan Padi &amp; Perdagangan Beras
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <h2 className="text-heading-3 font-bold text-brand-800 dark:text-brand-400 uppercase tracking-wider print:text-brand-900">
                Laporan Laba Rugi
              </h2>
              <p className="text-caption font-semibold text-subtext-color dark:text-slate-400 mt-1">
                Periode: {periodLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-6 print:hidden">
          {[
            {
              label: 'Pendapatan',
              value: totalPendapatan,
              color: 'text-brand-700 dark:text-brand-300',
              bg: 'bg-brand-50 border-brand-200 dark:bg-brand-900/30 dark:border-brand-800',
              icon: <Lucide.TrendingUp className="w-4 h-4" />,
            },
            {
              label: 'HPP (Pembelian)',
              value: totalHPP,
              color: 'text-warning-800 dark:text-warning-300',
              bg: 'bg-warning-50 border-warning-300 dark:bg-warning-900/30 dark:border-warning-800',
              icon: <Lucide.Package className="w-4 h-4" />,
            },
            {
              label: 'Biaya Operasional',
              value: totalBiaya,
              color: 'text-error-600 dark:text-error-300',
              bg: 'bg-error-50 border-error-200 dark:bg-error-900/30 dark:border-error-800',
              icon: <Lucide.Receipt className="w-4 h-4" />,
            },
            {
              label: 'Laba Bersih',
              value: labaBersih,
              color:
                labaBersih >= 0
                  ? 'text-white'
                  : 'text-error-200',
              bg: 'bg-brand-900 border-brand-900 text-white',
              icon: <Lucide.Banknote className="w-4 h-4 text-warning-300" />,
            },
          ].map((s, i) => (
            <div key={i} className={`${s.bg} p-4 rounded-lg border space-y-1.5`}>
              <div className={`flex items-center justify-between ${s.color}`}>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-90">
                  {s.label}
                </span>
                {s.icon}
              </div>
              <p className={`text-heading-3 font-bold font-mono tabular-nums ${s.color}`}>
                {fCurrency(s.value)}
              </p>
            </div>
          ))}
        </div>

        {/* Income Statement Table */}
        <div className="p-6 sm:p-8 pt-2">
          <table className="w-full text-body">
            <thead>
              <tr className="border-b-2 border-neutral-border dark:border-slate-700">
                <th className="text-left py-3 text-[11px] font-bold text-subtext-color dark:text-slate-400 uppercase tracking-wider">
                  Keterangan
                </th>
                <th className="text-right py-3 text-[11px] font-bold text-subtext-color dark:text-slate-400 uppercase tracking-wider">
                  Jumlah (Rp)
                </th>
              </tr>
            </thead>
            <tbody className="text-slate-800 dark:text-slate-200 print:text-slate-900 divide-y divide-neutral-100 dark:divide-slate-800">
              <tr>
                <td className="py-3 font-bold text-brand-800 dark:text-brand-400">PENDAPATAN</td>
                <td />
              </tr>
              <tr>
                <td className="py-2.5 pl-5">Penjualan Beras</td>
                <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                  {fCurrency(totalPendapatan)}
                </td>
              </tr>
              <tr className="bg-brand-50/70 dark:bg-brand-900/20">
                <td className="py-3 font-bold pl-5">Total Pendapatan</td>
                <td className="py-3 text-right font-mono font-bold tabular-nums text-brand-700 dark:text-brand-300">
                  {fCurrency(totalPendapatan)}
                </td>
              </tr>

              <tr>
                <td className="py-3 pt-5 font-bold text-warning-800 dark:text-warning-300">
                  HARGA POKOK PENJUALAN
                </td>
                <td />
              </tr>
              <tr>
                <td className="py-2.5 pl-5">Pembelian Gabah / Beras</td>
                <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                  {fCurrency(totalHPP)}
                </td>
              </tr>
              <tr className="bg-warning-50/70 dark:bg-warning-900/20">
                <td className="py-3 font-bold pl-5">Total HPP</td>
                <td className="py-3 text-right font-mono font-bold tabular-nums text-warning-800 dark:text-warning-300">
                  ({fCurrency(totalHPP)})
                </td>
              </tr>

              <tr className="bg-neutral-50 dark:bg-slate-800/60">
                <td className="py-3.5 font-bold text-heading-3">LABA KOTOR</td>
                <td
                  className={`py-3.5 text-right font-mono font-bold tabular-nums text-heading-3 ${
                    labaKotor >= 0
                      ? 'text-brand-700 dark:text-brand-400'
                      : 'text-error-600 dark:text-error-400'
                  }`}
                >
                  {fCurrency(labaKotor)}
                </td>
              </tr>

              <tr>
                <td className="py-3 pt-5 font-bold text-error-700 dark:text-error-400">
                  BIAYA OPERASIONAL
                </td>
                <td />
              </tr>
              {Object.entries(expensesByCategory).map(([cat, amount], i) => (
                <tr key={i}>
                  <td className="py-2.5 pl-5">{cat}</td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                    {fCurrency(amount)}
                  </td>
                </tr>
              ))}
              {Object.keys(expensesByCategory).length === 0 && (
                <tr>
                  <td className="py-2.5 pl-5 text-subtext-color italic">
                    Belum ada biaya tercatat
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                    {fCurrency(0)}
                  </td>
                </tr>
              )}
              <tr className="bg-error-50/60 dark:bg-error-900/20">
                <td className="py-3 font-bold pl-5">Total Biaya Operasional</td>
                <td className="py-3 text-right font-mono font-bold tabular-nums text-error-700 dark:text-error-300">
                  ({fCurrency(totalBiaya)})
                </td>
              </tr>

              <tr className="bg-brand-900 text-white">
                <td className="py-4 px-4 font-bold text-heading-3">LABA BERSIH</td>
                <td className="py-4 px-4 text-right font-mono font-bold tabular-nums text-heading-2 text-brand-300">
                  {fCurrency(labaBersih)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Transaction Details */}
        <div className="p-6 sm:p-8 pt-2 print:pt-6">
          <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white print:text-slate-900 mb-4 flex items-center gap-2">
            <Lucide.List className="w-4 h-4 text-subtext-color" />
            Detail Transaksi Periode Ini
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:grid-cols-3">
            <div className="bg-neutral-50 dark:bg-slate-800/50 print:bg-white rounded-md p-4 border border-neutral-border dark:border-slate-700 print:border-neutral-200">
              <p className="text-[11px] font-bold text-brand-700 dark:text-brand-400 print:text-brand-800 uppercase tracking-wider mb-3">
                Penjualan ({filteredSales.length})
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto print:max-h-none print:overflow-visible custom-scrollbar">
                {filteredSales.length === 0 && (
                  <p className="text-caption text-subtext-color italic">Tidak ada data</p>
                )}
                {filteredSales.map((s: any, i: number) => (
                  <div key={i} className="flex justify-between text-caption gap-2">
                    <span className="text-slate-700 dark:text-slate-300 print:text-slate-800 truncate">
                      {s.customer_name || s.item_name || 'Penjualan'}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 print:text-slate-900 whitespace-nowrap">
                      {fCurrency(s.total_amount || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-slate-800/50 print:bg-white rounded-md p-4 border border-neutral-border dark:border-slate-700 print:border-neutral-200">
              <p className="text-[11px] font-bold text-warning-700 dark:text-warning-300 print:text-warning-800 uppercase tracking-wider mb-3">
                Pembelian ({filteredPurchases.length})
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto print:max-h-none print:overflow-visible custom-scrollbar">
                {filteredPurchases.length === 0 && (
                  <p className="text-caption text-subtext-color italic">Tidak ada data</p>
                )}
                {filteredPurchases.map((p: any, i: number) => (
                  <div key={i} className="flex justify-between text-caption gap-2">
                    <span className="text-slate-700 dark:text-slate-300 print:text-slate-800 truncate">
                      {p.supplier_name || p.item_name || 'Pembelian'}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 print:text-slate-900 whitespace-nowrap">
                      {fCurrency(p.total_amount || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-slate-800/50 print:bg-white rounded-md p-4 border border-neutral-border dark:border-slate-700 print:border-neutral-200">
              <p className="text-[11px] font-bold text-error-600 dark:text-error-400 print:text-error-700 uppercase tracking-wider mb-3">
                Biaya ({filteredExpenses.length})
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto print:max-h-none print:overflow-visible custom-scrollbar">
                {filteredExpenses.length === 0 && (
                  <p className="text-caption text-subtext-color italic">Tidak ada data</p>
                )}
                {filteredExpenses.map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-caption gap-2">
                    <span className="text-slate-700 dark:text-slate-300 print:text-slate-800 truncate">
                      {e.description || 'Biaya'}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 print:text-slate-900 whitespace-nowrap">
                      {fCurrency(e.amount || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-5 border-t border-neutral-border dark:border-slate-800 bg-neutral-50 dark:bg-slate-800/30 print:bg-white">
          <div className="flex justify-between items-center">
            <p className="text-caption text-subtext-color font-semibold">
              Dicetak oleh RiceFlow Enterprise pada{' '}
              {new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            <div className="text-center print:block hidden">
              <p className="text-caption text-subtext-color mb-12">Diketahui oleh,</p>
              <p className="font-bold text-slate-900 border-b border-slate-800 px-8">
                ( Direktur )
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
