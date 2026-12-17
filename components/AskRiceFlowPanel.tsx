import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, getAuthHeaders } from '../config';

const QUICK_PROMPTS = [
  'Ringkas kondisi stok beras dan item di bawah minimum hari ini',
  'Berapa total penjualan, pembelian, dan tagihan belum lunas?',
  'Saran prioritas pembayaran supplier minggu ini',
];

export default function AskRiceFlowPanel() {
  const [query, setQuery] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    {
      role: 'ai',
      text: 'Halo! Saya adalah Asisten AI RiceFlow. Ada yang bisa saya bantu terkait data stok, penjualan, atau keuangan hari ini?',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAsk = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim() || loading) return;

    const userQ = query;
    setQuery('');
    setChatHistory((prev) => [...prev, { role: 'user', text: userQ }]);
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${API_BASE}/api/ai/ask`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ query: userQ }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.answer === 'string') {
        setChatHistory((prev) => [...prev, { role: 'ai', text: data.answer }]);
      } else {
        setError(data.error || data.msg || `Gagal menghubungi AI (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal menghubungi AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in flex flex-col h-[calc(100vh-11.5rem)] md:h-[calc(100vh-8rem)] min-h-[420px] md:min-h-[540px]">
      {/* Header Banner */}
      <div className="bg-brand-900 text-white px-6 py-5 rounded-lg flex flex-wrap justify-between items-center gap-4 shadow-sm flex-shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-brand-800 border border-brand-700 rounded-md flex items-center justify-center shrink-0">
            <Lucide.Bot className="w-6 h-6 text-warning-300" />
          </div>
          <div>
            <h2 className="text-heading-2 font-bold text-white tracking-tight">
              Ask RiceFlow <span className="text-warning-300">AI</span>
            </h2>
            <p className="text-caption text-brand-200">
              Asisten cerdas dengan akses langsung ke data inventori &amp; CoreTax ERP
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-800 border border-brand-700 text-[11px] font-bold text-brand-100">
          <Lucide.Sparkles className="w-3.5 h-3.5 text-warning-300" />
          Live ERP Context
        </span>
      </div>

      {error && (
        <div className="bg-error-50 dark:bg-error-900/30 border border-error-200 dark:border-error-800 px-4 py-3 rounded-md text-error-700 dark:text-error-300 text-body-bold flex items-center gap-2">
          <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2 flex-shrink-0">
        {QUICK_PROMPTS.map((preset, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setQuery(preset)}
            className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 hover:bg-brand-50 dark:hover:bg-slate-800 border border-neutral-border dark:border-slate-700 text-caption font-semibold text-slate-700 dark:text-slate-300 transition-colors"
          >
            {preset}
          </button>
        ))}
      </div>

      {/* Chat Surface */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-800 shadow-sm rounded-lg overflow-hidden flex flex-col min-h-0">
        <div className="flex-1 p-5 overflow-y-auto space-y-4 custom-scrollbar">
          {chatHistory.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] p-4 rounded-lg border ${
                  msg.role === 'user'
                    ? 'bg-brand-800 border-brand-800 text-white'
                    : 'bg-neutral-50 dark:bg-slate-800 border-neutral-border dark:border-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  {msg.role === 'ai' ? (
                    <Lucide.Bot className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  ) : (
                    <Lucide.User className="w-4 h-4 text-warning-300" />
                  )}
                  <span className="font-bold text-[11px] uppercase tracking-wider opacity-80">
                    {msg.role === 'ai' ? 'RiceFlow AI' : 'Anda'}
                  </span>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed text-body">{msg.text}</div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 text-subtext-color dark:text-slate-300 px-4 py-3 rounded-lg flex items-center gap-2.5 text-body-bold">
                <Lucide.Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                <span>AI sedang menganalisa data ERP...</span>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleAsk}
          className="p-4 bg-neutral-50 dark:bg-slate-800/50 border-t border-neutral-border dark:border-slate-800 flex gap-3"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tanyakan sesuatu tentang stok, hutang, atau penjualan..."
            className="flex-1 h-12 px-4 rounded-md bg-white dark:bg-slate-900 border border-neutral-border dark:border-slate-700 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 outline-none transition-all font-medium text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-12 px-6 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md transition-colors disabled:opacity-50 click-squish shadow-sm flex items-center gap-2"
          >
            <Lucide.Send className="w-4 h-4" />
            <span>Kirim</span>
          </button>
        </form>
      </div>
    </div>
  );
}
