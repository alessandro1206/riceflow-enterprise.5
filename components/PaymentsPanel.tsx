import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, getAuthHeaders } from '../config';

export default function PaymentsPanel() {
  const [payments, setPayments] = useState<any[]>([]);
  const [reorders, setReorders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [paying, setPaying] = useState<number | null>(null);
  const [savingDueDate, setSavingDueDate] = useState(false);
  const [dueDateModal, setDueDateModal] = useState<any>(null);
  const [dueDateInput, setDueDateInput] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setLoadFailed(false);
    setErrorMsg('');
    try {
      const h = getAuthHeaders();
      const [pRes, rRes] = await Promise.all([
        fetch(`${API_BASE}/api/finance/payments/pending`, { headers: h }),
        fetch(`${API_BASE}/api/finance/reorder-suggestions`, { headers: h }),
      ]);
      const errors: string[] = [];
      if (pRes.ok) {
        const d = await pRes.json();
        setPayments(Array.isArray(d) ? d : []);
      } else {
        const err = await pRes.json().catch(() => ({}));
        errors.push(err.error || err.msg || `Tagihan (HTTP ${pRes.status})`);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setReorders(Array.isArray(d) ? d : []);
      } else {
        const err = await rRes.json().catch(() => ({}));
        errors.push(err.error || err.msg || `Reorder (HTTP ${rRes.status})`);
      }
      if (errors.length > 0) {
        setLoadFailed(true);
        setErrorMsg(`Gagal memuat data tagihan/reorder: ${errors.join('; ')}`);
      }
    } catch {
      setLoadFailed(true);
      setErrorMsg('Server ERP tidak terjangkau. Periksa koneksi jaringan lalu klik Refresh Data.');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleMarkPaid = async (id: number) => {
    setPaying(id);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/purchases/${id}/pay`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setPayments((prev) => prev.filter((p) => p.id !== id));
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || err.msg || `Gagal menandai lunas (HTTP ${res.status}).`);
      }
    } catch {
      setErrorMsg('Gagal menghubungi server saat menandai tagihan lunas.');
    }
    setPaying(null);
  };

  const handleSetDueDate = async () => {
    if (!dueDateModal || !dueDateInput || savingDueDate) return;
    setSavingDueDate(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/purchases/${dueDateModal.id}/due-date`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ due_date: dueDateInput }),
      });
      if (res.ok) {
        setDueDateModal(null);
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || err.msg || `Gagal menyimpan jatuh tempo (HTTP ${res.status}).`);
      }
    } catch {
      setErrorMsg('Gagal menghubungi server saat menyimpan tanggal jatuh tempo.');
    } finally {
      setSavingDueDate(false);
    }
  };

  const totalTagihan = payments.reduce((a, p) => a + (p.total_amount || 0), 0);
  const overdueCount = payments.filter((p) => p.is_overdue).length;
  const urgentCount = payments.filter((p) => p.is_urgent && !p.is_overdue).length;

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
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <Lucide.AlarmClock className="w-7 h-7 text-warning-600 dark:text-warning-400" />
            Tagihan &amp; Reorder
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Kelola pembayaran ke supplier &amp; saran restok barang minimum
          </p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-neutral-border dark:border-slate-700 font-semibold text-caption-bold rounded-md shadow-sm transition-colors w-fit"
        >
          <Lucide.RefreshCw className="w-4 h-4" /> Refresh Data
        </button>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="bg-error-50 dark:bg-error-900/30 border border-error-200 dark:border-error-800 text-error-700 dark:text-error-300 px-4 py-3 rounded-md text-body-bold flex items-center gap-2"
        >
          <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3-Card KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 p-5 shadow-sm space-y-1.5">
          <p className="text-[11px] font-bold text-subtext-color dark:text-slate-400 uppercase tracking-wider">
            Total Tagihan Belum Bayar
          </p>
          <p className="text-heading-1 font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            Rp {totalTagihan.toLocaleString('id-ID')}
          </p>
          <p className="text-caption text-subtext-color dark:text-slate-400">
            {payments.length} transaksi belum lunas
          </p>
        </div>

        <div
          className={`rounded-lg border p-5 shadow-sm space-y-1.5 ${
            overdueCount > 0
              ? 'bg-error-50 border-error-200 dark:bg-error-900/20 dark:border-error-800'
              : 'bg-white border-neutral-border dark:bg-slate-900 dark:border-slate-800'
          }`}
        >
          <p className="text-[11px] font-bold text-error-700 dark:text-error-400 uppercase tracking-wider">
            Sudah Lewat Jatuh Tempo
          </p>
          <p className="text-heading-1 font-bold font-mono tabular-nums text-error-600 dark:text-error-400">
            {overdueCount} Tagihan
          </p>
          <p className="text-caption text-error-600/80 dark:text-error-300">
            {overdueCount > 0 ? 'Segera selesaikan pembayaran!' : 'Tidak ada tagihan lewat tempo'}
          </p>
        </div>

        <div
          className={`rounded-lg border p-5 shadow-sm space-y-1.5 ${
            urgentCount > 0
              ? 'bg-warning-50 border-warning-300 dark:bg-warning-900/20 dark:border-warning-800'
              : 'bg-white border-neutral-border dark:bg-slate-900 dark:border-slate-800'
          }`}
        >
          <p className="text-[11px] font-bold text-warning-800 dark:text-warning-300 uppercase tracking-wider">
            Jatuh Tempo H-1
          </p>
          <p className="text-heading-1 font-bold font-mono tabular-nums text-warning-700 dark:text-warning-300">
            {urgentCount} Tagihan
          </p>
          <p className="text-caption text-warning-800/80 dark:text-warning-300">
            {urgentCount > 0 ? 'Bayar hari ini atau besok' : 'Tidak ada tagihan mendesak H-1'}
          </p>
        </div>
      </div>

      {/* Pending Payments List */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lucide.CreditCard className="w-5 h-5 text-brand-700 dark:text-brand-400" />
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Daftar Tagihan Belum Lunas
            </h3>
          </div>
          <span className="text-caption-bold text-subtext-color dark:text-slate-400">
            {payments.length} tagihan
          </span>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-slate-800">
          {payments.length === 0 && (
            <div className="p-12 text-center text-body text-subtext-color dark:text-slate-400">
              {loadFailed
                ? 'Data tagihan tidak dapat dimuat dari server. Klik Refresh Data untuk mencoba lagi.'
                : 'Semua tagihan sudah lunas!'}
            </div>
          )}
          {payments.map((p) => (
            <div
              key={p.id}
              className={`px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                p.is_overdue
                  ? 'bg-error-50/40 dark:bg-error-900/10 hover:bg-error-50/70'
                  : p.is_urgent
                  ? 'bg-warning-50/40 dark:bg-warning-900/10 hover:bg-warning-50/70'
                  : 'hover:bg-neutral-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-heading-3 font-bold text-slate-900 dark:text-white">
                    {p.supplier_name}
                  </span>
                  {p.is_overdue && (
                    <span className="px-2 py-0.5 bg-error-50 border border-error-200 text-error-700 dark:bg-error-900/40 dark:border-error-800 dark:text-error-300 text-[11px] font-bold rounded-full">
                      LEWAT TEMPO
                    </span>
                  )}
                  {p.is_urgent && !p.is_overdue && (
                    <span className="px-2 py-0.5 bg-warning-50 border border-warning-300 text-warning-800 dark:bg-warning-900/40 dark:border-warning-800 dark:text-warning-300 text-[11px] font-bold rounded-full">
                      H-1
                    </span>
                  )}
                </div>
                <p className="text-body text-subtext-color dark:text-slate-300">
                  {p.item_name} •{' '}
                  <span className="font-mono tabular-nums">
                    {p.qty_kg?.toLocaleString('id-ID')} kg
                  </span>{' '}
                  • Cek: {p.check_number || '-'}
                </p>
                <p className="text-caption text-subtext-color dark:text-slate-400 mt-1">
                  Jatuh Tempo:{' '}
                  {p.due_date ? (
                    new Date(p.due_date).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  ) : (
                    <span className="italic">Belum diset</span>
                  )}
                  {p.days_until_due !== null && p.days_until_due !== undefined && (
                    <span
                      className={`ml-2 font-bold ${
                        p.is_overdue
                          ? 'text-error-600 dark:text-error-400'
                          : p.is_urgent
                          ? 'text-warning-700 dark:text-warning-300'
                          : 'text-subtext-color dark:text-slate-400'
                      }`}
                    >
                      (
                      {p.is_overdue
                        ? `${Math.abs(p.days_until_due)} hari lewat`
                        : `${p.days_until_due} hari lagi`}
                      )
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <span className="text-heading-3 font-bold font-mono tabular-nums text-slate-900 dark:text-white mr-2">
                  Rp {p.total_amount?.toLocaleString('id-ID')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDueDateModal(p);
                    setDueDateInput(p.due_date ? String(p.due_date).slice(0, 10) : '');
                  }}
                  className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-caption-bold rounded-md transition-colors"
                >
                  Set Jatuh Tempo
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkPaid(p.id)}
                  disabled={paying === p.id}
                  className="px-4 py-2 bg-brand-800 hover:bg-brand-900 text-white font-bold text-caption-bold rounded-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {paying === p.id ? (
                    <Lucide.Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Lucide.CheckCircle2 className="w-4 h-4" />
                  )}
                  Tandai Lunas
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reorder Suggestions */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-border dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lucide.PackageSearch className="w-5 h-5 text-warning-600 dark:text-warning-400" />
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Saran Reorder Barang
            </h3>
          </div>
          <span className="text-caption-bold text-subtext-color dark:text-slate-400">
            {reorders.length} item di bawah batas
          </span>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-slate-800">
          {reorders.length === 0 && (
            <div className="p-12 text-center text-body text-subtext-color dark:text-slate-400">
              {loadFailed
                ? 'Data saran reorder tidak dapat dimuat dari server.'
                : 'Semua stok masih aman!'}
            </div>
          )}
          {reorders.map((r, i) => (
            <div
              key={i}
              className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-warning-50/30 dark:bg-warning-900/10 hover:bg-warning-50/60 dark:hover:bg-warning-900/20 transition-colors"
            >
              <div>
                <p className="text-heading-3 font-bold text-slate-900 dark:text-white">
                  {r.item_name}
                </p>
                <p className="text-body text-subtext-color dark:text-slate-300 mt-0.5">
                  Stok saat ini:{' '}
                  <strong className="font-mono tabular-nums text-error-600 dark:text-error-400">
                    {r.current_qty?.toLocaleString('id-ID')} kg
                  </strong>{' '}
                  • Min threshold:{' '}
                  <span className="font-mono tabular-nums">
                    {r.minimum_threshold?.toLocaleString('id-ID')} kg
                  </span>
                </p>
                <p className="text-caption text-brand-700 dark:text-brand-400 mt-1 font-semibold">
                  Supplier terakhir: {r.last_supplier} — Harga: Rp{' '}
                  {r.last_price_per_kg?.toLocaleString('id-ID')}/kg
                </p>
              </div>
              <div className="shrink-0 text-left md:text-right">
                <p className="text-[11px] text-subtext-color dark:text-slate-400 uppercase font-bold tracking-wider">
                  Kekurangan
                </p>
                <p className="text-heading-2 font-bold font-mono tabular-nums text-warning-700 dark:text-warning-300">
                  {r.shortage?.toLocaleString('id-ID')} kg
                </p>
                <p className="text-caption font-mono tabular-nums text-subtext-color dark:text-slate-400 mt-0.5">
                  Est. biaya: Rp{' '}
                  {(
                    Number(r.shortage || 0) * Number(r.last_price_per_kg || 0)
                  ).toLocaleString('id-ID')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Due Date Modal */}
      {dueDateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 rounded-lg p-6 w-full max-w-md shadow-lg animate-fade-up">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white mb-1">
              Set Jatuh Tempo
            </h3>
            <p className="text-body text-subtext-color dark:text-slate-400 mb-5">
              {dueDateModal.supplier_name} — Rp{' '}
              {dueDateModal.total_amount?.toLocaleString('id-ID')}
            </p>
            <input
              type="date"
              value={dueDateInput}
              onChange={(e) => setDueDateInput(e.target.value)}
              className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white mb-5"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDueDateModal(null)}
                className="flex-1 h-11 bg-neutral-100 hover:bg-neutral-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSetDueDate}
                disabled={!dueDateInput || savingDueDate}
                className="flex-1 h-11 bg-brand-800 hover:bg-brand-900 disabled:opacity-50 text-white font-bold rounded-md"
              >
                {savingDueDate ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
