import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, fCurrency, getAuthHeaders } from '../config';

export default function ProductionPanel({ state, setState }: { state: any; setState: any }) {
  const [tab, setTab] = useState<'timbangan' | 'giling' | 'biaya' | 'stok'>('timbangan');
  const [showTechSpecs, setShowTechSpecs] = useState(false);
  const [millInputs, setMillInputs] = useState([{ pileId: 'A', weight: 0 }]);
  const [millOutputs, setMillOutputs] = useState([{ productId: 'p1', weight: 0 }]);
  const [wb, setWb] = useState({ plate: '', sup: '', gross: 0, tare: 0, price: 6000, pile: 'A' });
  const [exp, setExp] = useState({ desc: '', amount: 0, cat: '61001' });

  const piles = Array.isArray(state?.piles) ? state.piles : [];
  const inventory = Array.isArray(state?.inventory) ? state.inventory : [];
  const totalGabah = piles.reduce((acc: number, p: any) => acc + (p.currentWeight || 0), 0);

  const addJournal = (desc: string, lines: any[]) => {
    const entry = {
      id: `JRN-${crypto.randomUUID()}`,
      date: new Date().toISOString().split('T')[0],
      description: desc,
      lines,
    };
    setState((prev: any) => ({ ...prev, journal: [...(prev.journal || []), entry] }));
  };

  const handleTimbangan = () => {
    const net = wb.gross - wb.tare;
    if (!Number.isFinite(net) || !Number.isFinite(wb.price) || wb.price < 0 || wb.tare < 0 || !piles.some((p: any) => p.id === wb.pile)) return alert('Periksa berat, harga, dan lokasi stok.');
    if (net <= 0) return alert('Netto tidak valid!');
    if (!wb.sup.trim()) return alert('Nama petani/supplier wajib diisi!');
    const total = net * wb.price;

    setState((prev: any) => ({
      ...prev,
      piles: (Array.isArray(prev?.piles) ? prev.piles : []).map((p: any) =>
        p.id === wb.pile ? { ...p, currentWeight: (Number(p.currentWeight) || 0) + net } : p
      ),
      purchaseBook: [
        ...(prev?.purchaseBook || []),
        { ...wb, id: Date.now(), net, total, date: new Date().toISOString().split('T')[0] },
      ],
    }));

    addJournal(`Buku Beli: Gabah ${wb.plate} - ${wb.sup}`, [
      { accountId: '12001', debit: total, credit: 0 },
      { accountId: '21001', debit: 0, credit: total },
    ]);

    // Non-blocking sync to CoreTax Finance Purchases table when authenticated
    if (localStorage.getItem('jwt_token')) {
      fetch(`${API_BASE}/api/finance/purchases`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          supplier_name: wb.sup.trim(),
          item_name: `Gabah Pile ${wb.pile}${wb.plate ? ` (${wb.plate})` : ''}`,
          qty_kg: net,
          price_per_kg: wb.price,
          total_amount: total,
          payment_status: 'DP',
        }),
      }).catch(() => {
        // Ignore offline or operator-only 403 silently; operational state is already saved
      });
    }

    setWb({ plate: '', sup: '', gross: 0, tare: 0, price: 6000, pile: 'A' });
    alert('Gabah Masuk Tercatat!');
  };

  const handleGilingMixing = () => {
    const totalInput = millInputs.reduce((acc, cur) => acc + (cur.weight || 0), 0);
    const totalOutput = millOutputs.reduce((acc, cur) => acc + (cur.weight || 0), 0);

    if (totalInput <= 0) return alert('Input giling tidak boleh kosong!');
    if (totalOutput <= 0) return alert('Output giling tidak boleh kosong!');
    if (millInputs.some((i) => i.weight <= 0) || millOutputs.some((o) => o.weight <= 0)) {
      return alert('Semua berat input dan output harus lebih dari 0 kg!');
    }

    const pileUsage: Record<string, number> = {};
    for (const input of millInputs) {
      pileUsage[input.pileId] = (pileUsage[input.pileId] || 0) + input.weight;
    }
    for (const [pileId, needed] of Object.entries(pileUsage)) {
      const pile = piles.find((p: any) => p.id === pileId);
      if (!pile || (Number(pile.currentWeight) || 0) < needed) {
        return alert(`Stok Tumpukan ${pileId} tidak cukup!`);
      }
    }

    if (totalOutput > totalInput || millInputs.some(i => !Number.isFinite(i.weight)) || millOutputs.some(o => !Number.isFinite(o.weight) || !inventory.some((item: any) => item.id === o.productId))) return alert('Periksa input dan output produksi. Output tidak boleh melebihi input.');
    const yieldPercentage = totalInput > 0 ? (totalOutput / totalInput) * 100 : 0;

    setState((prev: any) => {
      const newPiles = [...(Array.isArray(prev?.piles) ? prev.piles : [])];
      const newInventory = [...(Array.isArray(prev?.inventory) ? prev.inventory : [])];

      millInputs.forEach((inp) => {
        const idx = newPiles.findIndex((p) => p.id === inp.pileId);
        if (idx !== -1) {
          newPiles[idx] = {
            ...newPiles[idx],
            currentWeight: (Number(newPiles[idx].currentWeight) || 0) - inp.weight,
          };
        }
      });

      millOutputs.forEach((out) => {
        const idx = newInventory.findIndex((p) => p.id === out.productId);
        if (idx !== -1) {
          newInventory[idx] = {
            ...newInventory[idx],
            quantity: (Number(newInventory[idx].quantity) || 0) + out.weight,
          };
        }
      });

      return {
        ...prev,
        piles: newPiles,
        inventory: newInventory,
        productionBook: [
          ...(prev?.productionBook || []),
          {
            id: `PROD-${crypto.randomUUID()}`,
            inputs: millInputs.map((i) => ({ ...i })),
            outputs: millOutputs.map((o) => ({ ...o })),
            totalInput,
            totalOutput,
            totalInputWeight: totalInput,
            totalOutputWeight: totalOutput,
            yieldPercentage,
            date: new Date().toISOString().split('T')[0],
          },
        ],
      };
    });

    const totalValue = totalInput * 6000;
    addJournal(`Buku Produksi: Giling Mixing (${millInputs.length} Pile)`, [
      { accountId: '12002', debit: totalValue, credit: 0 },
      { accountId: '12001', debit: 0, credit: totalValue },
    ]);

    alert('Proses Giling Mixing Berhasil!');
    setMillInputs([{ pileId: 'A', weight: 0 }]);
    setMillOutputs([{ productId: 'p1', weight: 0 }]);
  };

  const handleExpense = () => {
    if (!exp.amount || exp.amount <= 0 || !exp.desc.trim()) {
      return alert('Data biaya tidak lengkap!');
    }
    setState((prev: any) => ({
      ...prev,
      expenseBook: [
        ...(prev.expenseBook || []),
        { ...exp, id: Date.now(), date: new Date().toISOString().split('T')[0] },
      ],
    }));
    addJournal(`Buku Biaya: ${exp.desc}`, [
      { accountId: exp.cat, debit: exp.amount, credit: 0 },
      { accountId: '11001', debit: 0, credit: exp.amount },
    ]);

    // Non-blocking sync to CoreTax Finance Expenses table when authenticated
    if (localStorage.getItem('jwt_token')) {
      const categoryMap: Record<string, string> = {
        '61001': 'PLN/Solar Kilang',
        '61002': 'Ongkos Kuli / Gaji Borongan',
        '61003': 'Maintenance Mesin',
      };
      fetch(`${API_BASE}/api/finance/expenses`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          category: categoryMap[exp.cat] || 'Operasional Pabrik',
          description: exp.desc.trim(),
          payment_type: 'Tunai',
          amount: exp.amount,
        }),
      }).catch(() => {
        // Ignore offline or operator-only 403 silently
      });
    }

    setExp({ desc: '', amount: 0, cat: '61001' });
    alert('Biaya Operasional Tercatat!');
  };

  const totalMillInput = millInputs.reduce((a, b) => a + (b.weight || 0), 0);
  const totalMillOutput = millOutputs.reduce((a, b) => a + (b.weight || 0), 0);
  const liveYield = totalMillInput > 0 ? (totalMillOutput / totalMillInput) * 100 : 0;
  const computedNetto = Math.max(0, (wb.gross || 0) - (wb.tare || 0));
  const computedTotalPrice = computedNetto * (wb.price || 0);

  const tabsMeta = [
    { id: 'timbangan' as const, label: 'TIMBANGAN', icon: <Lucide.Scale className="w-4 h-4" /> },
    {
      id: 'giling' as const,
      label: 'PROSES GILING (MIXING)',
      icon: <Lucide.Factory className="w-4 h-4" />,
    },
    { id: 'biaya' as const, label: 'BIAYA', icon: <Lucide.Wallet className="w-4 h-4" /> },
    { id: 'stok' as const, label: 'STOK', icon: <Lucide.Package className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight">
            Operasional Pabrik — PP BUMI MAS
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Timbangan Gabah, Giling Mixing &amp; Stok Gudang
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-50 border border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300 text-caption-bold">
            <Lucide.Scale className="w-3.5 h-3.5" />
            USB Timbangan RS-232 • COM4 9600 bps
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-50 border border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300 text-caption-bold font-mono tabular-nums">
            <Lucide.Layers className="w-3.5 h-3.5" />
            Gabah Siap Giling: {totalGabah.toLocaleString('id-ID')} kg
          </span>
        </div>
      </header>

      {/* Internal Staff Technical & Telemetry Spec Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTechSpecs(!showTechSpecs)}
          className="w-full px-4 py-2.5 bg-neutral-50/80 dark:bg-slate-800/50 flex items-center justify-between gap-3 text-left hover:bg-neutral-100/70 dark:hover:bg-slate-800 transition-colors"
        >
          <span className="inline-flex items-center gap-2 text-caption-bold text-slate-800 dark:text-slate-200">
            <Lucide.Cpu className="w-4 h-4 text-brand-700 dark:text-brand-400" />
            Spesifikasi Teknis &amp; Telemetri Kilang Srono (Internal Staf)
          </span>
          {showTechSpecs ? (
            <Lucide.ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <Lucide.ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showTechSpecs && (
          <div className="px-4 py-3 border-t border-neutral-border dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {[
              {
                label: 'Jembatan Timbang RS-232 • COM4 9600 bps',
                icon: Lucide.Scale,
                tone: 'bg-brand-50 border-brand-200 text-brand-800 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300',
              },
              {
                label: 'De-Stoner & Magnet Separator',
                icon: Lucide.Filter,
                tone: 'bg-neutral-50 border-neutral-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300',
              },
              {
                label: 'Optical Color Sorter CCD 95%',
                icon: Lucide.ScanEye,
                tone: 'bg-brand-50 border-brand-200 text-brand-800 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300',
              },
              {
                label: 'Mist Polishing Air Murni • Refaksi Auto',
                icon: Lucide.Droplets,
                tone: 'bg-success-50 border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300',
              },
              {
                label: 'Output Cor Stapel A–E • Sinkron CoreTax SAK',
                icon: Lucide.Database,
                tone: 'bg-warning-50 border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-800 dark:text-warning-300',
              },
            ].map((spec) => {
              const Icon = spec.icon;
              return (
                <div
                  key={spec.label}
                  className={`px-3 py-2 rounded-md border text-xs font-bold flex items-center gap-2 ${spec.tone}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-snug">{spec.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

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

      {/* TIMBANGAN TAB */}
      {tab === 'timbangan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 p-6 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Lucide.Scale className="w-5 h-5 text-brand-600" />
                Timbangan Manual &amp; ALPR
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 dark:bg-brand-900/30 dark:border-brand-800 dark:text-brand-300 text-xs font-bold">
                <Lucide.Truck className="w-3.5 h-3.5" />
                {wb.plate ? `${wb.plate} • Siap` : 'Siap Timbang'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Nama Petani / Supplier
                </label>
                <input
                  placeholder="H. Slamet / Gapoktan Tani"
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.sup}
                  onChange={(e) => setWb({ ...wb, sup: e.target.value })}
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Nopol Truk
                </label>
                <input
                  placeholder="G 8412 AB"
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-bold uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.plate}
                  onChange={(e) => setWb({ ...wb, plate: e.target.value.toUpperCase() })}
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tumpukan Tujuan
                </label>
                <select
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.pile}
                  onChange={(e) => setWb({ ...wb, pile: e.target.value })}
                >
                  {piles.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      Pile {p.id} ({p.type || 'GKG'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Gross (kg)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold text-lg tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.gross || ''}
                  onChange={(e) => setWb({ ...wb, gross: Number(e.target.value) })}
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tare (kg)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold text-lg tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.tare || ''}
                  onChange={(e) => setWb({ ...wb, tare: Number(e.target.value) })}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Harga Beli / kg (Rp)
                </label>
                <input
                  type="number"
                  placeholder="6000"
                  className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  value={wb.price || ''}
                  onChange={(e) => setWb({ ...wb, price: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Live Calculated Netto Highlight */}
            <div className="flex items-center justify-between rounded-md border border-brand-200 bg-brand-50 dark:bg-brand-900/30 dark:border-brand-800 px-4 py-3.5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-800 dark:text-brand-300">
                  NETTO TERHITUNG ({fCurrency(wb.price || 0)}/kg)
                </p>
                <p className="text-heading-2 font-bold font-mono tabular-nums text-brand-900 dark:text-white mt-0.5">
                  {computedNetto.toLocaleString('id-ID')} kg
                </p>
              </div>
              <span className="text-body-bold font-mono tabular-nums text-brand-700 dark:text-brand-300">
                {fCurrency(computedTotalPrice)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleTimbangan}
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white rounded-md font-bold text-body-bold shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
            >
              <Lucide.CheckCircle2 className="w-5 h-5" />
              SIMPAN PENERIMAAN
            </button>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 p-6 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                Log Penerimaan Terakhir
              </h3>
              <span className="text-caption-bold text-subtext-color dark:text-slate-400">
                {(state.purchaseBook || []).length} transaksi
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[460px] pr-1 custom-scrollbar">
              {(state.purchaseBook || []).length === 0 ? (
                <div className="py-16 text-center text-body text-subtext-color dark:text-slate-400">
                  Belum ada penerimaan gabah tercatat.
                </div>
              ) : (
                (state.purchaseBook || [])
                  .slice()
                  .reverse()
                  .map((b: any) => (
                    <div
                      key={b.id}
                      className="px-4 py-3 bg-neutral-50 dark:bg-slate-800/60 border border-neutral-100 dark:border-slate-800 rounded-md flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-body-bold text-slate-900 dark:text-white truncate">
                          {b.sup}
                        </p>
                        <p className="text-caption text-subtext-color dark:text-slate-400 uppercase">
                          {b.date} • {b.plate || '-'} • Pile {b.pile || '-'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                          {Number(b.net || 0).toLocaleString('id-ID')} kg
                        </p>
                        {b.total ? (
                          <p className="text-caption font-mono tabular-nums text-subtext-color dark:text-slate-400">
                            {fCurrency(b.total)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROSES GILING (MIXING) TAB */}
      {tab === 'giling' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm space-y-6 animate-fade-in">
          <div className="flex flex-wrap justify-between items-center border-b border-neutral-border dark:border-slate-800 pb-5 gap-4">
            <div>
              <h3 className="text-heading-2 font-bold text-slate-900 dark:text-white">
                Form Giling (Mixing &amp; Blending)
              </h3>
              <p className="text-body text-subtext-color dark:text-slate-400 mt-0.5">
                Input tumpukan gabah dan hasil beras secara variatif.
              </p>
            </div>
            <div className="rounded-md border border-warning-300 bg-warning-50 dark:bg-warning-900/30 dark:border-warning-800 px-4 py-2.5 text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-warning-700 dark:text-warning-300">
                TOTAL INPUT PRODUKSI
              </p>
              <p className="text-heading-2 font-bold font-mono tabular-nums text-warning-800 dark:text-warning-200">
                {totalMillInput.toLocaleString('id-ID')} kg
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left: Inputs */}
            <div className="space-y-4">
              <div className="flex justify-between items-center gap-2">
                <h4 className="text-caption-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Lucide.Combine className="w-4 h-4 text-brand-600" />
                  INPUT TUMPUKAN (MAX 15)
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    if (millInputs.length < 15) {
                      setMillInputs([...millInputs, { pileId: 'A', weight: 0 }]);
                    }
                  }}
                  className="text-caption-bold bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 dark:bg-brand-900/40 dark:border-brand-800 dark:text-brand-300 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors"
                >
                  <Lucide.Plus className="w-3.5 h-3.5" /> TAMBAH TUMPUKAN
                </button>
              </div>

              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                {millInputs.map((inp, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 bg-neutral-50 dark:bg-slate-800/60 p-3 rounded-md border border-neutral-border dark:border-slate-800"
                  >
                    <select
                      className="flex-1 h-11 px-3 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-sm text-slate-900 dark:text-white"
                      value={inp.pileId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMillInputs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, pileId: val } : row))
                        );
                      }}
                    >
                      {piles.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          Pile {p.id} (Sisa: {Number(p.currentWeight || 0).toLocaleString('id-ID')} kg)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Qty kg"
                      className="w-28 h-11 px-3 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white"
                      value={inp.weight || ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setMillInputs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, weight: val } : row))
                        );
                      }}
                    />
                    <button
                      type="button"
                      disabled={millInputs.length <= 1}
                      onClick={() => {
                        if (millInputs.length > 1) {
                          setMillInputs((prev) => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className="p-2.5 rounded-md text-slate-400 hover:text-error-600 hover:bg-error-50 dark:hover:bg-error-900/30 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      aria-label="Hapus baris input"
                    >
                      <Lucide.Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Outputs + Rendemen Dark Hero */}
            <div className="space-y-4 lg:border-l lg:border-neutral-border dark:lg:border-slate-800 lg:pl-8">
              <div className="flex justify-between items-center gap-2">
                <h4 className="text-caption-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Lucide.PackageOpen className="w-4 h-4 text-warning-600" />
                  HASIL PRODUKSI (BARANG JADI)
                </h4>
                <button
                  type="button"
                  onClick={() => setMillOutputs([...millOutputs, { productId: 'p1', weight: 0 }])}
                  className="text-caption-bold bg-neutral-100 hover:bg-neutral-200 text-slate-800 border border-neutral-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors"
                >
                  <Lucide.Plus className="w-3.5 h-3.5" /> TAMBAH PRODUK
                </button>
              </div>

              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
                {millOutputs.map((out, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 bg-neutral-50 dark:bg-slate-800/60 p-3 rounded-md border border-neutral-border dark:border-slate-800"
                  >
                    <select
                      className="flex-1 h-11 px-3 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-sm text-slate-900 dark:text-white"
                      value={out.productId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMillOutputs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, productId: val } : row))
                        );
                      }}
                    >
                      {inventory.map((inv: any) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.name || inv.productName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Qty kg"
                      className="w-28 h-11 px-3 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-700 rounded-md font-mono font-bold tabular-nums text-center text-brand-700 dark:text-brand-400"
                      value={out.weight || ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setMillOutputs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, weight: val } : row))
                        );
                      }}
                    />
                    <button
                      type="button"
                      disabled={millOutputs.length <= 1}
                      onClick={() => {
                        if (millOutputs.length > 1) {
                          setMillOutputs((prev) => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className="p-2.5 rounded-md text-slate-400 hover:text-error-600 hover:bg-error-50 dark:hover:bg-error-900/30 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      aria-label="Hapus baris output"
                    >
                      <Lucide.Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Deep Forest Dark Yield Summary Card */}
              <div className="rounded-lg bg-brand-900 text-white px-5 py-4 flex items-center justify-between gap-4 shadow-sm">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-200">
                    TOTAL OUTPUT HASIL
                  </p>
                  <p className="text-heading-2 font-bold font-mono tabular-nums text-white mt-0.5">
                    {totalMillOutput.toLocaleString('id-ID')} kg
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-200">
                    RENDEMEN GILING
                  </p>
                  <div className="flex items-baseline justify-end gap-2 mt-0.5">
                    <span className="text-heading-1 font-bold font-mono tabular-nums text-brand-300">
                      {liveYield.toFixed(1)}%
                    </span>
                    <span className="text-xs font-semibold text-warning-300">
                      Target ≥65%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-border dark:border-slate-800">
            <button
              type="button"
              onClick={handleGilingMixing}
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white rounded-md font-bold text-body-bold shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
            >
              <Lucide.CheckCircle className="w-5 h-5" />
              POSTING PRODUKSI (TUTUP HARI)
            </button>
          </div>
        </div>
      )}

      {/* BIAYA TAB */}
      {tab === 'biaya' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm space-y-4 h-fit">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.Wallet className="w-5 h-5 text-error-600" />
              Input Pengeluaran Operasional
            </h3>

            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Akun Biaya (COA)
              </label>
              <select
                className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md font-semibold text-slate-900 dark:text-white"
                value={exp.cat}
                onChange={(e) => setExp({ ...exp, cat: e.target.value })}
              >
                <option value="61001">61001 — Listrik &amp; Solar</option>
                <option value="61002">61002 — Gaji Borongan</option>
                <option value="61003">61003 — Perawatan Mesin</option>
              </select>
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Keterangan
              </label>
              <input
                placeholder="Contoh: Solar Genset / Upah Borongan"
                className="w-full h-12 px-4 bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                value={exp.desc}
                onChange={(e) => setExp({ ...exp, desc: e.target.value })}
              />
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Nominal (Rp)
              </label>
              <input
                type="number"
                placeholder="0"
                className="w-full h-12 px-4 bg-error-50/50 dark:bg-error-900/20 border border-error-200 dark:border-error-800 rounded-md font-mono font-bold text-lg tabular-nums text-error-700 dark:text-error-300"
                value={exp.amount || ''}
                onChange={(e) => setExp({ ...exp, amount: Number(e.target.value) })}
              />
            </div>

            <button
              type="button"
              onClick={handleExpense}
              className="w-full h-12 bg-error-600 hover:bg-error-700 text-white rounded-md font-bold text-body-bold shadow-sm transition-colors click-squish"
            >
              POSTING BIAYA
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm flex flex-col">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white mb-4">
              Log Buku Biaya
            </h3>
            <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[420px] pr-1 custom-scrollbar">
              {(state.expenseBook || []).length === 0 ? (
                <div className="py-12 text-center text-body text-subtext-color dark:text-slate-400">
                  Belum ada biaya operasional tercatat.
                </div>
              ) : (
                (state.expenseBook || [])
                  .slice()
                  .reverse()
                  .map((e: any) => (
                    <div
                      key={e.id}
                      className="px-4 py-3 bg-neutral-50 dark:bg-slate-800/60 border border-neutral-100 dark:border-slate-800 rounded-md flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-body-bold text-slate-900 dark:text-white truncate">
                          {e.desc}
                        </p>
                        <p className="text-caption text-subtext-color dark:text-slate-400 uppercase">
                          {e.date} • Akun {e.cat}
                        </p>
                      </div>
                      <p className="font-mono font-bold tabular-nums text-error-600 dark:text-error-400 shrink-0">
                        -{fCurrency(e.amount)}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* STOK TAB */}
      {tab === 'stok' && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white mb-3">
              Tumpukan Gabah (Pile A–E)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {piles.map((p: any) => {
                const w = Number(p.currentWeight || 0);
                const pct = Math.min(100, Math.round((w / 20000) * 100));
                const isGkp = String(p.type || '').toUpperCase() === 'GKP';
                return (
                  <div
                    key={p.id}
                    className="bg-white dark:bg-slate-900 p-5 rounded-lg border border-neutral-border dark:border-slate-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-caption-bold uppercase tracking-wider text-subtext-color dark:text-slate-400">
                        Pile {p.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                          isGkp
                            ? 'bg-warning-50 text-warning-800 border-warning-300 dark:bg-warning-900/30 dark:text-warning-300 dark:border-warning-800'
                            : 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:border-brand-800'
                        }`}
                      >
                        {p.type || 'GKG'}
                      </span>
                    </div>
                    <p className="text-heading-2 font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {w.toLocaleString('id-ID')}{' '}
                      <span className="text-caption font-sans text-subtext-color">kg</span>
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isGkp ? 'bg-warning-500' : 'bg-brand-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white mb-3">
              Stok Beras &amp; Hasil Samping (Gudang Jadi)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {inventory.map((item: any, idx: number) => {
                const qty = Number(item.quantity || 0);
                return (
                  <div
                    key={item.id || idx}
                    className="bg-brand-50/50 dark:bg-slate-900 p-5 rounded-lg border border-brand-200 dark:border-slate-800 shadow-sm space-y-2"
                  >
                    <p className="text-caption-bold text-brand-800 dark:text-brand-300 truncate">
                      {item.name || item.productName}
                    </p>
                    <p className="text-heading-2 font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {qty.toLocaleString('id-ID')}{' '}
                      <span className="text-caption font-sans text-subtext-color">kg</span>
                    </p>
                    <p className="text-caption text-subtext-color dark:text-slate-400">
                      ≈ {Math.floor(qty / 25).toLocaleString('id-ID')} Zak (25kg)
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
