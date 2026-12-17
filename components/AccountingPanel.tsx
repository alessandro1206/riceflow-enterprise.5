import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, getAuthHeaders } from '../config';

export default function AccountingPanel() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [acctTab, setAcctTab] = useState<'jurnal' | 'neraca' | 'buku_besar'>('neraca');
  const [bbAccount, setBbAccount] = useState<'pembelian' | 'penjualan' | 'biaya'>('pembelian');

  useEffect(() => {
    const h = getAuthHeaders();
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
        setPurchases(Array.isArray(p) ? p : []);
        setSales(Array.isArray(s) ? s : []);
        setExpenses(Array.isArray(e) ? e : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const formatDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID') : '-');

  const sortChronological = (arr: any[]) =>
    [...arr].sort(
      (a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
    );

  const chronoPurchases = sortChronological(purchases);
  const chronoSales = sortChronological(sales);
  const chronoExpenses = sortChronological(expenses);

  const totalPendapatan = sales.reduce((a, s) => a + (Number(s.total_amount) || 0), 0);
  const penjualanLunas = sales
    .filter((s) => s.payment_status === 'Lunas')
    .reduce((a, s) => a + (Number(s.total_amount) || 0), 0);
  const piutangDagang = totalPendapatan - penjualanLunas;

  const totalPembelian = purchases.reduce((a, p) => a + (Number(p.total_amount) || 0), 0);
  const pembelianLunas = purchases
    .filter((p) => p.payment_status === 'Lunas')
    .reduce((a, p) => a + (Number(p.total_amount) || 0), 0);
  const utangDagang = totalPembelian - pembelianLunas;

  const totalBiaya = expenses.reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const kasNetto = penjualanLunas - pembelianLunas - totalBiaya;
  const totalAset = kasNetto + piutangDagang;
  const labaBersih = totalPendapatan - totalPembelian - totalBiaya;
  const totalLiabilitasModal = utangDagang + labaBersih;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <Lucide.BookOpen className="w-7 h-7 text-brand-700 dark:text-brand-400" />
            Pusat Akuntansi
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Terhubung langsung ke data CoreTax Finance (Neraca, Jurnal &amp; Buku Besar)
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-caption-bold w-fit">
          <Lucide.ShieldCheck className="w-3.5 h-3.5" />
          Sinkronisasi Otomatis COA
        </span>
      </header>

      <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-neutral-border dark:border-slate-800 w-fit max-w-full overflow-x-auto no-scrollbar shadow-sm gap-1">
        {(
          [
            { id: 'neraca', label: 'Neraca Saldo', icon: <Lucide.Scale className="w-4 h-4" /> },
            { id: 'jurnal', label: 'Jurnal Umum', icon: <Lucide.FileSpreadsheet className="w-4 h-4" /> },
            { id: 'buku_besar', label: 'Buku Besar', icon: <Lucide.Layers className="w-4 h-4" /> },
          ] as { id: 'jurnal' | 'neraca' | 'buku_besar'; label: string; icon: React.ReactNode }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAcctTab(t.id)}
            className={`px-4 py-2.5 rounded-md text-caption-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
              acctTab === t.id
                ? 'bg-brand-800 text-white shadow-sm'
                : 'text-subtext-color dark:text-slate-400 hover:bg-neutral-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {acctTab === 'neraca' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* ASET */}
            <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="px-6 py-4 bg-brand-800 text-white flex items-center justify-between">
                <h3 className="text-heading-3 font-bold">ASET</h3>
                <span className="text-[11px] font-semibold text-brand-200 uppercase tracking-wider">
                  Aktiva Lancar
                </span>
              </div>
              <div className="divide-y divide-neutral-100 dark:divide-slate-800">
                <div className="px-6 py-4 flex justify-between items-center gap-3">
                  <span className="text-body text-subtext-color dark:text-slate-300">
                    Kas &amp; Bank (Arus Kas Netto)
                  </span>
                  <span className="font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                    Rp {kasNetto.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="px-6 py-4 flex justify-between items-center gap-3">
                  <span className="text-body text-subtext-color dark:text-slate-300">
                    Piutang Dagang (Penjualan Tempo)
                  </span>
                  <span className="font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                    Rp {piutangDagang.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="px-6 py-4 flex justify-between items-center gap-3 bg-brand-50 dark:bg-brand-900/30">
                  <span className="text-body-bold text-brand-900 dark:text-brand-200">
                    Total Aset
                  </span>
                  <span className="font-mono font-bold tabular-nums text-brand-800 dark:text-brand-300 text-heading-3">
                    Rp {totalAset.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* LIABILITAS & MODAL */}
            <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="px-6 py-4 bg-brand-900 text-white flex items-center justify-between">
                <h3 className="text-heading-3 font-bold">LIABILITAS &amp; MODAL</h3>
                <span className="text-[11px] font-semibold text-warning-300 uppercase tracking-wider">
                  Pasiva
                </span>
              </div>
              <div className="divide-y divide-neutral-100 dark:divide-slate-800">
                <div className="px-6 py-4 flex justify-between items-center gap-3">
                  <span className="text-body text-subtext-color dark:text-slate-300">
                    Utang Dagang (Pembelian Belum Lunas)
                  </span>
                  <span className="font-mono font-bold tabular-nums text-warning-700 dark:text-warning-300">
                    Rp {utangDagang.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="px-6 py-4 flex justify-between items-center gap-3">
                  <span className="text-body text-subtext-color dark:text-slate-300">
                    Laba Ditahan (Periode Berjalan)
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      labaBersih >= 0
                        ? 'text-brand-700 dark:text-brand-400'
                        : 'text-error-600 dark:text-error-400'
                    }`}
                  >
                    Rp {labaBersih.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="px-6 py-4 flex justify-between items-center gap-3 bg-neutral-50 dark:bg-slate-800/70">
                  <span className="text-body-bold text-slate-900 dark:text-white">
                    Total Liabilitas + Modal
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white text-heading-3">
                    Rp {totalLiabilitasModal.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Total Penjualan',
                val: totalPendapatan,
                colorClass: 'text-brand-700 dark:text-brand-400',
                cardClass: 'bg-white dark:bg-slate-900 border-neutral-border dark:border-slate-800',
              },
              {
                label: 'Total Pembelian',
                val: totalPembelian,
                colorClass: 'text-warning-700 dark:text-warning-300',
                cardClass: 'bg-white dark:bg-slate-900 border-neutral-border dark:border-slate-800',
              },
              {
                label: 'Total Biaya',
                val: totalBiaya,
                colorClass: 'text-error-600 dark:text-error-400',
                cardClass: 'bg-white dark:bg-slate-900 border-neutral-border dark:border-slate-800',
              },
              {
                label: 'Laba Bersih',
                val: labaBersih,
                colorClass:
                  labaBersih >= 0
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-error-600 dark:text-error-400',
                cardClass: 'bg-brand-50/70 dark:bg-slate-900 border-brand-200 dark:border-brand-800',
              },
            ].map((s, i) => (
              <div key={i} className={`rounded-lg border p-5 shadow-sm ${s.cardClass}`}>
                <p className="text-[11px] font-bold text-subtext-color dark:text-slate-400 uppercase tracking-wider mb-2">
                  {s.label}
                </p>
                <p className={`text-heading-2 font-bold font-mono tabular-nums ${s.colorClass}`}>
                  Rp {s.val.toLocaleString('id-ID')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {acctTab === 'jurnal' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Jurnal Otomatis (dari CoreTax Data)
            </h3>
            <span className="text-caption-bold text-subtext-color dark:text-slate-400">
              {purchases.length + sales.length + expenses.length} entri
            </span>
          </div>
          <div className="divide-y divide-neutral-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto custom-scrollbar">
            {purchases.length === 0 && sales.length === 0 && expenses.length === 0 && (
              <div className="p-10 text-center text-body text-subtext-color dark:text-slate-400">
                Belum ada entri jurnal otomatis.
              </div>
            )}
            {purchases.map((p, i) => (
              <div key={`p-${i}`} className="p-4 hover:bg-neutral-50/70 dark:hover:bg-slate-800/40">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-bold text-warning-800 bg-warning-50 border border-warning-200 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300 px-2.5 py-0.5 rounded-full">
                    {formatDate(p.date)}
                  </span>
                  <span className="text-caption text-subtext-color dark:text-slate-400">
                    Pembelian: {p.supplier_name}
                  </span>
                </div>
                <div className="pl-3 space-y-1 text-caption">
                  <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100">
                    <span>Persediaan Bahan</span>
                    <span className="font-mono tabular-nums">
                      {p.total_amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex justify-between pl-5 text-subtext-color dark:text-slate-400">
                    <span>{p.payment_status === 'Lunas' ? 'Kas & Bank' : 'Utang Dagang'}</span>
                    <span className="font-mono tabular-nums">
                      {p.total_amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {sales.map((s, i) => (
              <div key={`s-${i}`} className="p-4 hover:bg-neutral-50/70 dark:hover:bg-slate-800/40">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-bold text-brand-800 bg-brand-50 border border-brand-200 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 px-2.5 py-0.5 rounded-full">
                    {formatDate(s.date)}
                  </span>
                  <span className="text-caption text-subtext-color dark:text-slate-400">
                    Penjualan: {s.customer_name}
                  </span>
                </div>
                <div className="pl-3 space-y-1 text-caption">
                  <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100">
                    <span>{s.payment_status === 'Lunas' ? 'Kas & Bank' : 'Piutang Dagang'}</span>
                    <span className="font-mono tabular-nums">
                      {s.total_amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex justify-between pl-5 text-subtext-color dark:text-slate-400">
                    <span>Pendapatan Penjualan</span>
                    <span className="font-mono tabular-nums">
                      {s.total_amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {expenses.map((e, i) => (
              <div key={`e-${i}`} className="p-4 hover:bg-neutral-50/70 dark:hover:bg-slate-800/40">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-bold text-error-700 bg-error-50 border border-error-200 dark:bg-error-900/30 dark:border-error-800 dark:text-error-300 px-2.5 py-0.5 rounded-full">
                    {formatDate(e.date)}
                  </span>
                  <span className="text-caption text-subtext-color dark:text-slate-400">
                    Biaya: {e.description}
                  </span>
                </div>
                <div className="pl-3 space-y-1 text-caption">
                  <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100">
                    <span>{e.category}</span>
                    <span className="font-mono tabular-nums">
                      {e.amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex justify-between pl-5 text-subtext-color dark:text-slate-400">
                    <span>Kas &amp; Bank</span>
                    <span className="font-mono tabular-nums">
                      {e.amount?.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {acctTab === 'buku_besar' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(
              [
                ['pembelian', 'Pembelian'],
                ['penjualan', 'Penjualan'],
                ['biaya', 'Biaya'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBbAccount(id)}
                className={`px-4 py-2 rounded-md text-caption-bold border transition-colors ${
                  bbAccount === id
                    ? 'bg-brand-800 border-brand-800 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-neutral-border dark:border-slate-800 text-subtext-color dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-x-auto">
            <table className="w-full text-body">
              <thead className="bg-neutral-50 dark:bg-slate-800/60 border-b border-neutral-border dark:border-slate-800">
                <tr className="text-subtext-color dark:text-slate-400 font-bold text-[11px] uppercase tracking-wider">
                  <th className="px-5 py-3 text-left">Tanggal</th>
                  <th className="px-5 py-3 text-left">Keterangan</th>
                  <th className="px-5 py-3 text-right">Debet</th>
                  <th className="px-5 py-3 text-right">Kredit</th>
                  <th className="px-5 py-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                {bbAccount === 'pembelian' &&
                  (chronoPurchases.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                      >
                        Belum ada data pembelian pada buku besar.
                      </td>
                    </tr>
                  ) : (
                    chronoPurchases.map((p, i) => {
                      const run = chronoPurchases
                        .slice(0, i + 1)
                        .reduce((a, x) => a + (Number(x.total_amount) || 0), 0);
                      return (
                        <tr key={p.id || i} className="hover:bg-neutral-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                            {formatDate(p.date)}
                          </td>
                          <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                            {p.supplier_name} — {p.item_name}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-warning-700 dark:text-warning-300">
                            {Number(p.total_amount || 0).toLocaleString('id-ID')}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-slate-400">-</td>
                          <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {run.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      );
                    })
                  ))}
                {bbAccount === 'penjualan' &&
                  (chronoSales.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                      >
                        Belum ada data penjualan pada buku besar.
                      </td>
                    </tr>
                  ) : (
                    chronoSales.map((s, i) => {
                      const run = chronoSales
                        .slice(0, i + 1)
                        .reduce((a, x) => a + (Number(x.total_amount) || 0), 0);
                      return (
                        <tr key={s.id || i} className="hover:bg-neutral-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                            {formatDate(s.date)}
                          </td>
                          <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                            {s.customer_name} — {s.brand_name}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-slate-400">-</td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-brand-700 dark:text-brand-400">
                            {Number(s.total_amount || 0).toLocaleString('id-ID')}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {run.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      );
                    })
                  ))}
                {bbAccount === 'biaya' &&
                  (chronoExpenses.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                      >
                        Belum ada data biaya pada buku besar.
                      </td>
                    </tr>
                  ) : (
                    chronoExpenses.map((e, i) => {
                      const run = chronoExpenses
                        .slice(0, i + 1)
                        .reduce((a, x) => a + (Number(x.amount) || 0), 0);
                      return (
                        <tr key={e.id || i} className="hover:bg-neutral-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                            {formatDate(e.date)}
                          </td>
                          <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                            {e.category} — {e.description}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-error-600 dark:text-error-400">
                            {Number(e.amount || 0).toLocaleString('id-ID')}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-slate-400">-</td>
                          <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {run.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      );
                    })
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
