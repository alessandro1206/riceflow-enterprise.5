import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import TradingCalendar from './TradingCalendar';
import { API_BASE, getAuthHeaders } from '../config';

const generateNoSj = () =>
  `SJ-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

export default function TradingPanel({ state, setState, syncReady = true }: { state: any; setState: any; syncReady?: boolean }) {
  const [syncToCoreTax, setSyncToCoreTax] = useState(true);
  const [syncBanner, setSyncBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    noSj: generateNoSj(),
    customer: '',
    address: '',
    expedition: '',
    handler: '',
    driver: '',
    platNo: '',
    pricePerKg: 0,
    items: [{ id: 1, name: 'Beras Premium', qty: 0, unit: 'Sak', weight: 25 }],
  });

  const computeItemKg = (it: { qty: number; unit: string; weight: number }) => {
    const q = Number(it.qty) || 0;
    if (q <= 0) return 0;
    if (it.unit === 'Ton') return q * 1000;
    if (it.unit === 'Kg') return q;
    return q * (Number(it.weight) || 25);
  };

  const handleSaveAndPrint = async () => {
    if (saving) return;
    if (!formData.customer.trim() || !formData.items.some(it => computeItemKg(it) > 0) || formData.items.some(it => !Number.isFinite(Number(it.qty)) || Number(it.qty) <= 0 || !it.name.trim())) {
      setSyncBanner({ type: 'error', text: 'Isi pelanggan dan jumlah barang yang valid sebelum menyimpan.' });
      return;
    }
    setSaving(true);
    try {
      const currentNoSj = formData.noSj;
      if (formData.customer.trim()) {
        setState((prev: any) => ({
          ...prev,
          salesBook: [
            ...(prev.salesBook || []),
            {
              id: currentNoSj,
              customerName: formData.customer.trim(),
              address: formData.address,
              expedition: formData.expedition,
              handler: formData.handler,
              driver: formData.driver,
              platNo: formData.platNo,
              items: formData.items.map((it) => ({ ...it })),
              date: new Date().toISOString().split('T')[0],
            },
          ],
        }));

        // Non-blocking sync to CoreTax Finance sales table when enabled and authenticated
        const token = localStorage.getItem('jwt_token');
        const totalKg = formData.items.reduce((a, it) => a + computeItemKg(it), 0);
        const primaryItem = formData.items[0];
        const kgPerZak = Number(primaryItem?.weight) || 25;
        const totalSak = totalKg > 0 ? Math.max(1, Math.floor(totalKg / kgPerZak) || 1) : 0;
        const unitPrice = Math.max(0, Number(formData.pricePerKg) || 0);
        const totalAmount = Math.round(totalKg * unitPrice);

        if (syncToCoreTax && token && totalKg > 0) {
          try {
            const res = await fetch(`${API_BASE}/api/finance/sales`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({
                customer_name: formData.customer.trim(),
                brand_name: primaryItem?.name || 'Beras Busur',
                qty_zak: totalSak,
                kg_per_zak: kgPerZak,
                total_kg: totalKg,
                price_per_kg: unitPrice,
                total_amount: totalAmount,
                payment_status: 'Piutang',
                check_number: currentNoSj,
              }),
            });
            if (res.ok) {
              setSyncBanner({
                type: 'success',
                text: `Surat Jalan ${currentNoSj} (${totalKg.toLocaleString('id-ID')} kg) tersinkron ke CoreTax Finance${
                  unitPrice === 0 ? ' (Draft Rp 0 — lengkapi harga di CoreTax)' : ''
                }.`,
              });
            } else {
              const err = await res.json().catch(() => ({}));
              setSyncBanner({
                type: 'error',
                text: err.error || err.msg || `Sinkronisasi CoreTax gagal (HTTP ${res.status}).`,
              });
            }
          } catch {
            setSyncBanner({ type: 'error', text: 'CoreTax tidak dapat dihubungi. Tinjau transaksi sebelum mencoba lagi.' });
          }
        }
      }
      window.print();
      if (formData.customer.trim()) {
        setFormData((prev) => ({ ...prev, noSj: generateNoSj() }));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight">
            Trading &amp; Logistik
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Jadwal armada dan pembuatan Surat Jalan pengiriman barang
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-caption-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={syncToCoreTax}
              onChange={(e) => setSyncToCoreTax(e.target.checked)}
              className="rounded border-neutral-300 text-brand-700 focus:ring-brand-600"
            />
            <span>Sinkron ke CoreTax</span>
          </label>
          <button
            type="button"
            onClick={handleSaveAndPrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-800 hover:bg-brand-900 text-white rounded-md font-bold text-body-bold shadow-sm transition-colors click-squish w-fit"
          >
            <Lucide.Printer className="w-4 h-4" /> CETAK PDF / SURAT JALAN
          </button>
        </div>
      </header>

      {syncBanner && (
        <div
          className={`print:hidden rounded-lg border px-4 py-2.5 text-caption-bold flex items-center justify-between gap-2 ${
            syncBanner.type === 'error'
              ? 'border-error-200 bg-error-50 dark:bg-error-900/30 dark:border-error-800 text-error-700 dark:text-error-300'
              : 'border-success-200 bg-success-50 dark:bg-success-900/30 dark:border-success-800 text-success-700 dark:text-success-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {syncBanner.type === 'error' ? (
              <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Lucide.CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            {syncBanner.text}
          </span>
          <button
            type="button"
            onClick={() => setSyncBanner(null)}
            className="p-0.5 hover:bg-black/5 rounded"
          >
            <Lucide.X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 print:block">
        {/* Calendar */}
        <div className="xl:col-span-12 print:hidden">
          <TradingCalendar state={state} setState={setState} syncReady={syncReady} />
        </div>

        {/* Left: Form Input */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-lg shadow-sm border border-neutral-border dark:border-slate-800 space-y-5 h-fit print:hidden">
          <div className="flex items-center justify-between border-b border-neutral-border dark:border-slate-800 pb-4">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.Truck className="w-5 h-5 text-brand-600" />
              Data Pengiriman
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-xs font-mono font-bold">
              {formData.noSj}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                No. Surat Jalan
              </label>
              <input
                value={formData.noSj}
                onChange={(e) => setFormData({ ...formData, noSj: e.target.value })}
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Tanggal
              </label>
              <input
                value={new Date().toLocaleDateString('id-ID')}
                disabled
                className="w-full h-11 px-3.5 bg-neutral-100 dark:bg-slate-800/60 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-subtext-color dark:text-slate-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Tujuan / Pelanggan Akhir
              </label>
              <input
                value={formData.customer}
                onChange={(e) => setFormData({ ...formData, customer: e.target.value })}
                placeholder="PT. Distributor Makmur"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Alamat Pengiriman
              </label>
              <input
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Jl. Raya Perdagangan No. 123"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Nama Ekspedisi
              </label>
              <input
                value={formData.expedition}
                onChange={(e) => setFormData({ ...formData, expedition: e.target.value })}
                placeholder="Karya Indah Cargo"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Pengurus Ekspedisi
              </label>
              <input
                value={formData.handler}
                onChange={(e) => setFormData({ ...formData, handler: e.target.value })}
                placeholder="Pak Budi Ekspedisi"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Nama Supir
              </label>
              <input
                value={formData.driver}
                onChange={(e) => setFormData({ ...formData, driver: e.target.value })}
                placeholder="Budi"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Plat Nomor
              </label>
              <input
                value={formData.platNo}
                onChange={(e) => setFormData({ ...formData, platNo: e.target.value })}
                placeholder="P 8412 UQ"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-bold uppercase text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Harga / kg untuk Sinkron CoreTax (Opsional — 0 = Draft Piutang)
              </label>
              <input
                type="number"
                min={0}
                value={formData.pricePerKg || ''}
                onChange={(e) =>
                  setFormData({ ...formData, pricePerKg: Math.max(0, Number(e.target.value) || 0) })
                }
                placeholder="Contoh: 14500 (kosongkan untuk draft Rp 0)"
                className="w-full h-11 px-3.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-semibold text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-neutral-border dark:border-slate-800 pt-4">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Rincian Barang
            </h3>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  items: [
                    ...formData.items,
                    { id: Date.now(), name: 'Beras Premium 25kg', qty: 0, unit: 'Sak', weight: 25 },
                  ],
                })
              }
              className="px-2.5 py-1 rounded-md bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-caption-bold flex items-center gap-1"
            >
              <Lucide.Plus className="w-3.5 h-3.5" /> Tambah Baris
            </button>
          </div>

          <div className="space-y-2.5">
            {formData.items.map((item, index) => (
              <div key={item.id} className="flex gap-2.5 items-center">
                <div className="flex-1">
                  <input
                    value={item.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        items: prev.items.map((it, idx) => (idx === index ? { ...it, name: val } : it)),
                      }));
                    }}
                    className="w-full h-11 px-3 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div className="w-24">
                  <input
                    type="number"
                    placeholder="Qty"
                    value={item.qty || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFormData((prev) => ({
                        ...prev,
                        items: prev.items.map((it, idx) => (idx === index ? { ...it, qty: val } : it)),
                      }));
                    }}
                    className="w-full h-11 px-2.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white"
                  />
                </div>
                <div className="w-24">
                  <select
                    value={item.unit}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        items: prev.items.map((it, idx) => (idx === index ? { ...it, unit: val } : it)),
                      }));
                    }}
                    className="w-full h-11 px-2.5 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="Sak">Sak</option>
                    <option value="Ton">Ton</option>
                    <option value="Kg">Kg</option>
                  </select>
                </div>
                {formData.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        items: formData.items.filter((_, idx) => idx !== index),
                      })
                    }
                    className="p-2 text-slate-400 hover:text-error-600"
                    aria-label="Hapus barang"
                  >
                    <Lucide.Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Printable A4 Surat Jalan Sheet */}
        <div className="xl:col-span-7 bg-white text-slate-900 p-8 sm:p-10 rounded-lg shadow-md border border-neutral-border flex flex-col aspect-[1/1.414] mx-auto w-full max-w-3xl print:shadow-none print:border-none print:p-0 print:rounded-none">
          <div className="flex justify-between items-center border-b-4 border-brand-900 pb-5 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-brand-900 rounded-md flex items-center justify-center">
                <Lucide.Wheat className="w-7 h-7 text-warning-300" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-brand-900 tracking-tight">
                  BUMI MAS GROUP
                </h1>
                <p className="text-xs font-bold text-slate-600">
                  Pabrik Penggilingan Padi &amp; Perdagangan Beras
                </p>
                <p className="text-xs text-slate-400">
                  Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Banyuwangi | Telp: (0333) 631858
                </p>
              </div>
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-extrabold text-brand-800 tracking-tight border-2 border-brand-800 bg-brand-50 px-4 py-1.5 rounded-md inline-block">
                SURAT JALAN
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-6">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                Tujuan / Pelanggan:
              </p>
              <p className="text-lg font-bold text-slate-900">
                {formData.customer || '_______________________'}
              </p>
              <p className="text-sm font-medium text-slate-600 mt-1">
                {formData.address || '_______________________'}
              </p>
            </div>
            <div className="bg-neutral-50 p-4 rounded-md border border-neutral-200 space-y-1.5 text-xs">
              <div className="flex justify-between border-b border-neutral-200 pb-1.5">
                <span className="font-bold text-slate-500 uppercase">No. Dokumen</span>
                <span className="font-mono font-bold text-slate-900">{formData.noSj}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500 uppercase">Tanggal</span>
                <span className="font-semibold text-slate-900">
                  {new Date().toLocaleDateString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500 uppercase">Ekspedisi</span>
                <span className="font-semibold text-slate-900">{formData.expedition || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500 uppercase">Pengurus</span>
                <span className="font-semibold text-slate-900">{formData.handler || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500 uppercase">Supir</span>
                <span className="font-semibold text-slate-900">{formData.driver || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500 uppercase">Kendaraan</span>
                <span className="font-mono font-bold text-slate-900">{formData.platNo || '-'}</span>
              </div>
            </div>
          </div>

          <table className="w-full mb-8">
            <thead>
              <tr className="bg-brand-900 text-white text-xs uppercase tracking-wider">
                <th className="py-3 px-4 text-left font-bold w-14">NO</th>
                <th className="py-3 px-4 text-left font-bold">NAMA BARANG</th>
                <th className="py-3 px-4 text-center font-bold w-28">QUANTITY</th>
                <th className="py-3 px-4 text-center font-bold w-28">SATUAN</th>
              </tr>
            </thead>
            <tbody>
              {formData.items.map((item, idx) => (
                <tr key={idx} className="border-b border-neutral-200">
                  <td className="py-3.5 px-4 font-bold text-slate-500">{idx + 1}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-900 text-base">{item.name}</td>
                  <td className="py-3.5 px-4 font-mono font-bold text-center text-lg tabular-nums text-brand-800">
                    {item.qty || 0}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-center text-slate-600">
                    {item.unit}
                  </td>
                </tr>
              ))}
              <tr className="bg-neutral-50">
                <td
                  colSpan={2}
                  className="py-3 px-4 font-bold text-right text-slate-600 text-xs uppercase tracking-wider"
                >
                  Total Muatan
                </td>
                <td colSpan={2} className="py-3 px-4 font-mono font-bold text-center text-base">
                  {formData.items.map((i) => `${i.qty || 0} ${i.unit}`).join(' + ')}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-4 gap-4 mt-auto pt-12 text-center text-xs">
            <div>
              <p className="font-semibold text-slate-500 mb-16">Pelanggan,</p>
              <p className="font-bold text-slate-900 border-b border-slate-800 pb-1">
                ( {formData.customer || '          '} )
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500 mb-16">Pengurus Expedisi,</p>
              <p className="font-bold text-slate-900 border-b border-slate-800 pb-1">
                ( {formData.handler || '          '} )
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500 mb-16">Supir Expedisi,</p>
              <p className="font-bold text-slate-900 border-b border-slate-800 pb-1">
                ( {formData.driver || '          '} )
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500 mb-16">Gudang / Muat,</p>
              <p className="font-bold text-slate-900 border-b border-slate-800 pb-1">
                ( Bag. Pengiriman )
              </p>
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-neutral-200 text-center">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-widest">
              Barang yang sudah dibeli tidak dapat ditukar atau dikembalikan tanpa perjanjian.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
