import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, getAuthHeaders } from '../config';

export default function CoreFinancePanel() {
  const [tab, setTab] = useState<'laba_rugi' | 'pembelian' | 'penjualan' | 'biaya' | 'timbangan'>('laba_rugi');
  const [purchases, setPurchases] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [savingPurchase, setSavingPurchase] = useState(false);
  const [savingSale, setSavingSale] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [expenseForm, setExpenseForm] = useState({
    category: 'Maintenance Mesin',
    description: '',
    payment_type: 'Tunai',
    amount: '',
  });
  const [purchaseForm, setPurchaseForm] = useState({
    supplier: '',
    item: 'Beras Gabah',
    qty: '',
    price: '',
    payment_status: 'DP',
    transfer_date: new Date().toISOString().split('T')[0],
    due_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
  });
  const [saleForm, setSaleForm] = useState({
    customer: '',
    brand: 'Beras Premium 25kg',
    qty: '',
    kgPerZak: '25',
    price: '',
    payment_status: 'Piutang',
    transfer_date: new Date().toISOString().split('T')[0],
    due_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const h = getAuthHeaders();
      const [pR, sR, eR] = await Promise.all([
        fetch(`${API_BASE}/api/finance/purchases`, { headers: h }),
        fetch(`${API_BASE}/api/finance/sales`, { headers: h }),
        fetch(`${API_BASE}/api/finance/expenses`, { headers: h }),
      ]);
      const errors: string[] = [];
      if (pR.ok) {
        const d = await pR.json();
        setPurchases(Array.isArray(d) ? d : []);
      } else {
        const err = await pR.json().catch(() => ({}));
        errors.push(err.error || err.msg || `Pembelian (HTTP ${pR.status})`);
      }
      if (sR.ok) {
        const d = await sR.json();
        setSales(Array.isArray(d) ? d : []);
      } else {
        const err = await sR.json().catch(() => ({}));
        errors.push(err.error || err.msg || `Penjualan (HTTP ${sR.status})`);
      }
      if (eR.ok) {
        const d = await eR.json();
        setExpenses(Array.isArray(d) ? d : []);
      } else {
        const err = await eR.json().catch(() => ({}));
        errors.push(err.error || err.msg || `Biaya (HTTP ${eR.status})`);
      }
      if (errors.length > 0) {
        setErrorMsg(`Gagal memuat sebagian data keuangan: ${errors.join('; ')}`);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Gagal memuat data keuangan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleExportCoreTax = async () => {
    setExporting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/export/laba-rugi`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('jwt_token') || ''}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal mengunduh laporan CoreTax.');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Laporan_Laba_Rugi_CoreTax.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      setErrorMsg(e.message || 'Gagal export Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleAddExpense = async () => {
    if (!expenseForm.description || !expenseForm.amount) {
      return alert('Mohon isi keterangan dan nominal.');
    }
    setSavingExpense(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/expenses`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...expenseForm, amount: parseFloat(expenseForm.amount) }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setErrorMsg(err.error || 'Gagal menyimpan pengeluaran.');
      }
      setExpenseForm({
        category: 'Maintenance Mesin',
        description: '',
        payment_type: 'Tunai',
        amount: '',
      });
      fetchData();
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setSavingExpense(false);
    }
  };

  const handleAddPurchase = async () => {
    if (savingPurchase) return;
    if (!purchaseForm.supplier || !purchaseForm.qty || !purchaseForm.price) {
      return alert('Mohon isi supplier, qty, dan harga.');
    }
    setSavingPurchase(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/purchases`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          supplier_name: purchaseForm.supplier,
          item_name: purchaseForm.item,
          qty_kg: parseFloat(purchaseForm.qty),
          price_per_kg: parseFloat(purchaseForm.price),
          total_amount: parseFloat(purchaseForm.qty) * parseFloat(purchaseForm.price),
          payment_status: purchaseForm.payment_status,
          check_number:
            purchaseForm.payment_status === 'Lunas' ? `Trf: ${purchaseForm.transfer_date}` : '',
          due_date: purchaseForm.payment_status === 'DP' ? purchaseForm.due_date : '',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setErrorMsg(err.error || err.msg || 'Gagal menyimpan pembelian.');
      }
      setPurchaseForm({
        supplier: '',
        item: 'Beras Gabah',
        qty: '',
        price: '',
        payment_status: 'DP',
        transfer_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
      });
      fetchData();
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleAddSale = async () => {
    if (savingSale) return;
    if (!saleForm.customer || !saleForm.qty || !saleForm.price) {
      return alert('Mohon isi customer, qty, dan harga.');
    }
    setSavingSale(true);
    setErrorMsg('');
    const qtyZak = parseFloat(saleForm.qty);
    const kgPerZak = parseFloat(saleForm.kgPerZak) || 25;
    const totalKg = qtyZak * kgPerZak;
    const pricePerZak = parseFloat(saleForm.price);
    const totalAmount = qtyZak * pricePerZak;

    try {
      const res = await fetch(`${API_BASE}/api/finance/sales`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          customer_name: saleForm.customer,
          brand_name: saleForm.brand,
          qty_zak: qtyZak,
          kg_per_zak: kgPerZak,
          total_kg: totalKg,
          price_per_kg: totalKg > 0 ? totalAmount / totalKg : 0,
          total_amount: totalAmount,
          payment_status: saleForm.payment_status,
          check_number:
            saleForm.payment_status === 'Lunas' ? `Trf: ${saleForm.transfer_date}` : '',
          due_date: saleForm.payment_status === 'Piutang' ? saleForm.due_date : '',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setErrorMsg(err.error || err.msg || 'Gagal menyimpan penjualan.');
      }
      setSaleForm({
        customer: '',
        brand: 'Beras Premium 25kg',
        qty: '',
        kgPerZak: '25',
        price: '',
        payment_status: 'Piutang',
        transfer_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
      });
      fetchData();
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setSavingSale(false);
    }
  };

  const totalPendapatan = sales.reduce((a, s) => a + (Number(s.total_amount) || 0), 0);

  // Mutually-exclusive HPP buckets matching backend export_laba_rugi (includes Gabah & Beras, zero double-counting)
  let pembelianBeras = 0;
  let pembelianKemasan = 0;
  purchases.forEach((p) => {
    const amt = Number(p.total_amount) || 0;
    const name = String(p.item_name || '').toLowerCase();
    if (
      name.includes('kemasan') ||
      name.includes('karung') ||
      (name.includes('zak') && !name.includes('beras') && !name.includes('gabah'))
    ) {
      pembelianKemasan += amt;
    } else if (
      name.includes('beras') ||
      name.includes('gabah') ||
      name.includes('gkg') ||
      name.includes('gkp')
    ) {
      pembelianBeras += amt;
    } else {
      pembelianBeras += amt;
    }
  });

  let ongkosKuli = 0;
  let ongkosTruk = 0;
  let biayaUtilitas = 0;
  let biayaOps = 0;
  expenses.forEach((e) => {
    const amt = Number(e.amount) || 0;
    const cat = String(e.category || '').toLowerCase();
    if (cat.includes('kuli')) {
      ongkosKuli += amt;
    } else if (cat.includes('truk')) {
      ongkosTruk += amt;
    } else if (cat.includes('pln') || cat.includes('pdam')) {
      biayaUtilitas += amt;
    } else {
      biayaOps += amt;
    }
  });

  const totalHPP = pembelianBeras + pembelianKemasan + ongkosKuli + ongkosTruk + biayaUtilitas;
  const labaBruto = totalPendapatan - totalHPP;
  const labaBersih = labaBruto - biayaOps;
  const marginPct = totalPendapatan > 0 ? ((labaBersih / totalPendapatan) * 100).toFixed(1) : '0.0';
  const pendingPurchasesCount = purchases.filter((p) => p.payment_status !== 'Lunas').length;
  const pendingSalesCount = sales.filter((s) => s.payment_status !== 'Lunas').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const tabsMeta = [
    { id: 'laba_rugi' as const, label: 'Laba Rugi (Live)', icon: <Lucide.BarChart3 className="w-4 h-4" /> },
    { id: 'pembelian' as const, label: 'Buku Pembelian', icon: <Lucide.ShoppingCart className="w-4 h-4" /> },
    { id: 'penjualan' as const, label: 'Buku Penjualan', icon: <Lucide.TrendingUp className="w-4 h-4" /> },
    { id: 'timbangan' as const, label: 'Timbangan', icon: <Lucide.Scale className="w-4 h-4" /> },
    { id: 'biaya' as const, label: 'Buku Biaya', icon: <Lucide.Wallet className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight">
            CoreTax Finance ERP
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Sistem Keuangan SAK &amp; Pelaporan Pajak CoreTax
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-caption-bold ${
              errorMsg
                ? 'bg-warning-50 border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300'
                : 'bg-success-50 border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300'
            }`}
          >
            <Lucide.CheckCircle2 className="w-3.5 h-3.5" />
            {errorMsg ? 'Periksa Data' : 'Siap Export CoreTax'}
          </span>
          <button
            type="button"
            onClick={handleExportCoreTax}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-brand-800 hover:bg-brand-900 text-white text-body-bold shadow-sm transition-colors disabled:opacity-50 click-squish"
          >
            <Lucide.Download className="w-4 h-4" />
            {exporting ? 'Mengunduh...' : 'Export CoreTax (.xlsx)'}
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="bg-error-50 dark:bg-error-900/30 border border-error-200 dark:border-error-800 text-error-700 dark:text-error-300 px-4 py-3 rounded-md text-body-bold flex items-center gap-2">
          <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4-Tab Segment Bar */}
      <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-neutral-border dark:border-slate-800 w-fit max-w-full overflow-x-auto no-scrollbar shadow-sm gap-1">
        {tabsMeta.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 rounded-md text-caption-bold flex items-center gap-2 transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-brand-800 text-white shadow-sm'
                : 'text-subtext-color dark:text-slate-400 hover:bg-neutral-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* LABA RUGI TAB */}
      {tab === 'timbangan' && <WeightReceipts />}
      {tab === 'laba_rugi' && (
        <div className="space-y-6">
          {/* 3-Card KPI Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-lg border border-brand-200 dark:border-brand-800 bg-brand-50 dark:bg-brand-900/30 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-800 dark:text-brand-300">
                TOTAL PENDAPATAN
              </p>
              <p className="text-heading-1 font-bold font-mono tabular-nums text-brand-700 dark:text-brand-300">
                Rp {totalPendapatan.toLocaleString('id-ID')}
              </p>
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-brand-900/60 border border-brand-200 dark:border-brand-700 text-xs font-semibold text-brand-700 dark:text-brand-300">
                {sales.length} Transaksi Penjualan
              </span>
            </div>

            <div className="rounded-lg border border-warning-300 dark:border-warning-800 bg-warning-50 dark:bg-warning-900/30 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-warning-800 dark:text-warning-300">
                HARGA POKOK PENJUALAN (HPP)
              </p>
              <p className="text-heading-1 font-bold font-mono tabular-nums text-warning-700 dark:text-warning-300">
                Rp {totalHPP.toLocaleString('id-ID')}
              </p>
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-warning-900/60 border border-warning-300 dark:border-warning-700 text-xs font-semibold text-warning-800 dark:text-warning-300">
                Pembelian + Kuli/Truk/Utilitas
              </span>
            </div>

            <div className="rounded-lg bg-brand-900 text-white p-5 space-y-2 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-200">
                LABA BERSIH SEBELUM PAJAK
              </p>
              <p className="text-heading-1 font-bold font-mono tabular-nums text-white">
                Rp {labaBersih.toLocaleString('id-ID')}
              </p>
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-brand-800 border border-brand-700 text-xs font-semibold text-brand-200">
                Margin Bersih {marginPct}%
              </span>
            </div>
          </div>

          {/* SAK P&L Table + Readiness Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between gap-2">
                <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lucide.Calculator className="w-5 h-5 text-brand-600" />
                  Rincian Laba Rugi (Format SAK / CoreTax)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-slate-800 text-xs font-semibold text-subtext-color dark:text-slate-300">
                  Periode Berjalan
                </span>
              </div>

              <div className="p-6 overflow-x-auto">
                <table className="w-full text-body">
                  <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                    <tr>
                      <td className="py-2.5 font-bold text-slate-900 dark:text-white">
                        PENDAPATAN
                      </td>
                      <td />
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Peredaran Bruto Usaha
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        Rp {totalPendapatan.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pt-5 font-bold text-slate-900 dark:text-white">
                        HARGA POKOK PENJUALAN (HPP)
                      </td>
                      <td />
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Pembelian Beras &amp; Gabah
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {pembelianBeras.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Pembelian Kemasan
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {pembelianKemasan.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Ongkos Kuli
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {ongkosKuli.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Ongkos Truk
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {ongkosTruk.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Biaya Utilitas (PLN/PDAM)
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {biayaUtilitas.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr className="bg-neutral-50 dark:bg-slate-800/60">
                      <td className="py-3 pl-4 font-bold text-slate-900 dark:text-white">
                        Total HPP
                      </td>
                      <td className="py-3 text-right font-mono font-bold tabular-nums text-warning-700 dark:text-warning-300">
                        (Rp {totalHPP.toLocaleString('id-ID')})
                      </td>
                    </tr>
                    <tr className="bg-brand-50 dark:bg-brand-900/30">
                      <td className="py-3.5 px-3 font-bold text-brand-900 dark:text-brand-200">
                        LABA BRUTO USAHA
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-bold tabular-nums text-brand-700 dark:text-brand-300">
                        Rp {labaBruto.toLocaleString('id-ID')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pt-5 font-bold text-slate-900 dark:text-white">
                        BIAYA &amp; ADMINISTRASI
                      </td>
                      <td />
                    </tr>
                    <tr>
                      <td className="py-2.5 pl-4 text-subtext-color dark:text-slate-300">
                        Biaya Operasional Lainnya
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-error-600 dark:text-error-400">
                        (Rp {biayaOps.toLocaleString('id-ID')})
                      </td>
                    </tr>
                    <tr className="bg-slate-900 text-white">
                      <td className="py-4 px-4 font-bold text-body-bold rounded-l-md">
                        LABA BERSIH SEBELUM PAJAK
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-bold tabular-nums text-brand-300 text-heading-3 rounded-r-md">
                        Rp {labaBersih.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4">
                <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                  Audit &amp; Kesiapan Ledger
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-3 rounded-md bg-neutral-50 dark:bg-slate-800/60">
                    <span className="text-caption-bold text-slate-700 dark:text-slate-300">
                      Pembelian Belum Lunas (DP)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-warning-50 border border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300 text-xs font-bold font-mono tabular-nums">
                      {pendingPurchasesCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-neutral-50 dark:bg-slate-800/60">
                    <span className="text-caption-bold text-slate-700 dark:text-slate-300">
                      Piutang Penjualan Aktif
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-xs font-bold font-mono tabular-nums">
                      {pendingSalesCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-neutral-50 dark:bg-slate-800/60">
                    <span className="text-caption-bold text-slate-700 dark:text-slate-300">
                      Entri Biaya Operasional
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-neutral-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold font-mono tabular-nums">
                      {expenses.length}
                    </span>
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => setTab('penjualan')}
                    className="w-full h-10 px-4 rounded-md bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-caption-bold flex items-center justify-between transition-colors"
                  >
                    <span>Catat Penjualan Baru</span>
                    <Lucide.ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('pembelian')}
                    className="w-full h-10 px-4 rounded-md bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 text-caption-bold flex items-center justify-between transition-colors"
                  >
                    <span>Catat Pembelian Gabah/Beras</span>
                    <Lucide.ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BUKU PEMBELIAN TAB */}
      {tab === 'pembelian' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-neutral-border dark:border-slate-800 p-6 space-y-4 h-fit">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.PlusCircle className="w-5 h-5 text-brand-600" />
              Input Pembelian
            </h3>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Supplier / Petani
              </label>
              <input
                value={purchaseForm.supplier}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier: e.target.value })}
                placeholder="Nama Supplier"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Barang
              </label>
              <input
                value={purchaseForm.item}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, item: e.target.value })}
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Qty (KG)
                </label>
                <input
                  type="number"
                  value={purchaseForm.qty}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, qty: e.target.value })}
                  placeholder="0"
                  className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Harga / KG
                </label>
                <input
                  type="number"
                  value={purchaseForm.price}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, price: e.target.value })}
                  placeholder="Rp"
                  className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Status Pembayaran
              </label>
              <select
                value={purchaseForm.payment_status}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, payment_status: e.target.value })
                }
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              >
                <option value="Lunas">Lunas</option>
                <option value="DP">DP / Hutang</option>
              </select>
            </div>
            {purchaseForm.payment_status === 'Lunas' && (
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tgl Transfer Lunas
                </label>
                <input
                  type="date"
                  value={purchaseForm.transfer_date}
                  onChange={(e) =>
                    setPurchaseForm({ ...purchaseForm, transfer_date: e.target.value })
                  }
                  className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                />
              </div>
            )}
            {purchaseForm.payment_status === 'DP' && (
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tgl Jatuh Tempo (Schedule)
                </label>
                <input
                  type="date"
                  value={purchaseForm.due_date}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, due_date: e.target.value })}
                  className="w-full h-11 px-3.5 bg-warning-50 dark:bg-warning-900/20 border border-warning-300 dark:border-warning-800 rounded-md font-semibold text-slate-900 dark:text-white"
                />
              </div>
            )}
            <button
              type="button"
              onClick={handleAddPurchase}
              disabled={savingPurchase}
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md transition-colors shadow-sm click-squish flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {savingPurchase && <Lucide.Loader2 className="w-4 h-4 animate-spin" />}
              <span>{savingPurchase ? 'MENYIMPAN...' : 'SIMPAN PEMBELIAN'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-x-auto">
            <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Riwayat Pembelian
              </h3>
              <span className="text-caption-bold text-subtext-color dark:text-slate-400">
                {purchases.length} transaksi
              </span>
            </div>
            <table className="w-full text-body text-left">
              <thead className="bg-neutral-50 dark:bg-slate-800/60 text-subtext-color dark:text-slate-400 font-bold text-xs uppercase tracking-wider border-b border-neutral-border dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Barang</th>
                  <th className="px-5 py-3 text-right">Qty KG</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                {purchases.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                    >
                      Belum ada transaksi pembelian tercatat.
                    </td>
                  </tr>
                ) : (
                  purchases.map((p, i) => (
                    <tr
                      key={p.id || i}
                      className="hover:bg-neutral-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                        {p.date ? new Date(p.date).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {p.supplier_name || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {p.item_name || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {Number(p.qty_kg || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                            p.payment_status === 'Lunas'
                              ? 'bg-success-50 border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300'
                              : 'bg-warning-50 border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300'
                          }`}
                        >
                          {p.payment_status || 'DP'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {Number(p.total_amount || 0).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BUKU PENJUALAN TAB */}
      {tab === 'penjualan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-neutral-border dark:border-slate-800 p-6 space-y-4 h-fit">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.PlusCircle className="w-5 h-5 text-brand-600" />
              Input Penjualan Beras
            </h3>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Customer
              </label>
              <input
                value={saleForm.customer}
                onChange={(e) => setSaleForm({ ...saleForm, customer: e.target.value })}
                placeholder="PT. Distributor Makmur"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Brand / Barang
              </label>
              <input
                value={saleForm.brand}
                onChange={(e) => setSaleForm({ ...saleForm, brand: e.target.value })}
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Qty (Zak)
                </label>
                <input
                  type="number"
                  value={saleForm.qty}
                  onChange={(e) => setSaleForm({ ...saleForm, qty: e.target.value })}
                  placeholder="0"
                  className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Kg/Zak
                </label>
                <input
                  type="number"
                  value={saleForm.kgPerZak}
                  onChange={(e) => setSaleForm({ ...saleForm, kgPerZak: e.target.value })}
                  className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Harga/Zak
                </label>
                <input
                  type="number"
                  value={saleForm.price}
                  onChange={(e) => setSaleForm({ ...saleForm, price: e.target.value })}
                  placeholder="Rp"
                  className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Status Pembayaran
              </label>
              <select
                value={saleForm.payment_status}
                onChange={(e) => setSaleForm({ ...saleForm, payment_status: e.target.value })}
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              >
                <option value="Lunas">Lunas</option>
                <option value="Piutang">Piutang</option>
              </select>
            </div>
            {saleForm.payment_status === 'Lunas' && (
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tgl Terima Transfer
                </label>
                <input
                  type="date"
                  value={saleForm.transfer_date}
                  onChange={(e) => setSaleForm({ ...saleForm, transfer_date: e.target.value })}
                  className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                />
              </div>
            )}
            {saleForm.payment_status === 'Piutang' && (
              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tgl Jatuh Tempo (Schedule)
                </label>
                <input
                  type="date"
                  value={saleForm.due_date}
                  onChange={(e) => setSaleForm({ ...saleForm, due_date: e.target.value })}
                  className="w-full h-11 px-3.5 bg-warning-50 dark:bg-warning-900/20 border border-warning-300 dark:border-warning-800 rounded-md font-semibold text-slate-900 dark:text-white"
                />
              </div>
            )}
            <button
              type="button"
              onClick={handleAddSale}
              disabled={savingSale}
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md transition-colors shadow-sm click-squish flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {savingSale && <Lucide.Loader2 className="w-4 h-4 animate-spin" />}
              <span>{savingSale ? 'MENYIMPAN...' : 'SIMPAN PENJUALAN'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-x-auto">
            <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Riwayat Penjualan
              </h3>
              <span className="text-caption-bold text-subtext-color dark:text-slate-400">
                {sales.length} transaksi
              </span>
            </div>
            <table className="w-full text-body text-left">
              <thead className="bg-neutral-50 dark:bg-slate-800/60 text-subtext-color dark:text-slate-400 font-bold text-xs uppercase tracking-wider border-b border-neutral-border dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Brand</th>
                  <th className="px-5 py-3 text-right">Qty Zak</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                {sales.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                    >
                      Belum ada transaksi penjualan tercatat.
                    </td>
                  </tr>
                ) : (
                  sales.map((s, i) => (
                    <tr
                      key={s.id || i}
                      className="hover:bg-neutral-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-subtext-color dark:text-slate-400 whitespace-nowrap">
                        {s.date ? new Date(s.date).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {s.customer_name || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {s.brand_name || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {s.qty_zak || 0}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                            s.payment_status === 'Lunas'
                              ? 'bg-success-50 border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300'
                              : 'bg-warning-50 border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300'
                          }`}
                        >
                          {s.payment_status || 'Piutang'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {Number(s.total_amount || 0).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BUKU BIAYA TAB */}
      {tab === 'biaya' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-neutral-border dark:border-slate-800 p-6 space-y-4 h-fit">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.PlusCircle className="w-5 h-5 text-error-600" />
              Tambah Pengeluaran
            </h3>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Kategori
              </label>
              <select
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              >
                <option>Maintenance Mesin</option>
                <option>Pembelian Kebutuhan Maintenance</option>
                <option>Ongkos Kuli</option>
                <option>Ongkos Truk</option>
                <option>PLN</option>
                <option>PDAM</option>
                <option>Gaji Karyawan</option>
                <option>Perlengkapan Kantor</option>
                <option>Lain-lain</option>
              </select>
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Keterangan
              </label>
              <input
                value={expenseForm.description}
                onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                placeholder="Contoh: Beli oli mesin, Ganti belt..."
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Tipe Pembayaran
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['Tunai', 'Cek', 'Transfer'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setExpenseForm({ ...expenseForm, payment_type: t })}
                    className={`h-10 rounded-md text-caption-bold border transition-colors ${
                      expenseForm.payment_type === t
                        ? 'bg-brand-800 border-brand-800 text-white'
                        : 'bg-neutral-50 dark:bg-slate-800 border-neutral-border dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Nominal (Rp)
              </label>
              <input
                type="number"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                placeholder="0"
                className="w-full h-12 px-3.5 bg-error-50/50 dark:bg-error-900/20 border border-error-200 dark:border-error-800 rounded-md font-mono font-bold text-lg tabular-nums text-error-700 dark:text-error-300"
              />
            </div>
            <button
              type="button"
              onClick={handleAddExpense}
              disabled={savingExpense}
              className="w-full h-12 bg-error-600 hover:bg-error-700 text-white font-bold rounded-md transition-colors shadow-sm click-squish flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {savingExpense ? (
                <Lucide.Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Lucide.Save className="w-5 h-5" />
              )}
              Simpan Pengeluaran
            </button>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-x-auto">
            <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex justify-between items-center gap-3">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Riwayat Pengeluaran
              </h3>
              <span className="px-3 py-1 bg-error-50 border border-error-200 text-error-700 dark:bg-error-900/30 dark:border-error-800 dark:text-error-300 rounded-full font-mono font-bold tabular-nums text-caption-bold">
                Total: Rp {expenses.reduce((a, e) => a + (e.amount || 0), 0).toLocaleString('id-ID')}
              </span>
            </div>
            <table className="w-full text-body text-left">
              <thead className="bg-neutral-50 dark:bg-slate-800/60 text-subtext-color dark:text-slate-400 font-bold text-xs uppercase tracking-wider border-b border-neutral-border dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Keterangan</th>
                  <th className="px-5 py-3">Bayar</th>
                  <th className="px-5 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                {expenses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-subtext-color dark:text-slate-400"
                    >
                      Belum ada pengeluaran tercatat.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e, i) => (
                    <tr
                      key={e.id || i}
                      className="hover:bg-neutral-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-subtext-color dark:text-slate-400 text-caption whitespace-nowrap">
                        {e.date ? new Date(e.date).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="bg-neutral-100 dark:bg-slate-800 px-2.5 py-1 rounded-md text-caption-bold text-slate-700 dark:text-slate-300">
                          {e.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-200 font-medium">
                        {e.description}
                      </td>
                      <td className="px-5 py-3.5 text-subtext-color dark:text-slate-400 font-semibold">
                        {e.payment_type}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-error-600 dark:text-error-400">
                        Rp {e.amount?.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

type Receipt={id:string,plate:string,gross:number,tare:number,net:number,received_at:string};
function WeightReceipts(){
  const [rows,setRows]=useState<Receipt[]|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(API_BASE+'/api/finance/weighbridge',{headers:getAuthHeaders(),signal:controller.signal})
      .then(async response=>{
        if(!response.ok)throw Error();
        const items=await response.json();
        if(!Array.isArray(items))throw Error();
        setRows(items);
      }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[]);
  return <section className="rounded-2xl border border-slate-200 p-5 space-y-4 dark:border-slate-700">
    <h3 className="text-lg font-semibold">Bukti timbang terakhir</h3>
    <p className="text-sm">Maksimal 100 bukti. Periksa berat dan dokumen sebelum mencatat pembelian atau penjualan secara manual.</p>
    {failed?<p role="alert">Bukti gagal dimuat. Periksa koneksi dan migrasi database.</p>:!rows?<p>Memuat…</p>:rows.length===0?<p>Belum ada bukti timbang.</p>:rows.map(r=>
      <article key={r.id} className="grid gap-3 sm:grid-cols-3 border-t border-slate-200 py-3 items-center">
        <div><strong className="text-lg tracking-wide">{r.plate}</strong><p className="text-sm">{new Date(r.received_at.replace(' ','T')+'Z').toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</p></div>
        <p className="text-sm">Bruto {r.gross} kg · Tara {r.tare} kg</p>
        <strong>{r.net>0?'Netto '+r.net.toLocaleString('id-ID')+' kg':'Menunggu berat'}</strong>
      </article>)}
  </section>
}
