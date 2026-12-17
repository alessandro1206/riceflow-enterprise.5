import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import Dashboard from './Dashboard';
import MediaSettingsPanel from './MediaSettingsPanel';
import { INITIAL_STATE } from '../config';
import { DEFAULT_BRAND_IMAGES, useBrandImages } from '../BrandImageContext';

const SKU_OPTIONS = [
  'Cap Putri Thailand (Super Premium)',
  'Pulau Pandan (Beras Punel)',
  'Sri Arum (Premium Punel)',
  'Cap Betet Super Kepala',
] as const;

const TONNAGE_OPTIONS = [
  '1 Ton Pickup',
  '5 Ton Engkel',
  '12 Ton CDD Long',
  '25 Ton Tronton',
] as const;

const BERAS_CATALOG = [
  {
    skuValue: 'Cap Putri Thailand (Super Premium)',
    grade: 'Super Premium',
    badgeClass: 'bg-warning-50 border-warning-300 text-warning-800',
    packs: '5kg / 10kg / 25kg',
    name: 'Cap Putri Thailand',
    spec: '95% Sosoh • Broken Maks 5%',
    desc: 'Butir panjang berkilau, pulen elegan. Ideal untuk hotel buffet & signature dining.',
    primaryCta: true,
  },
  {
    skuValue: 'Pulau Pandan (Beras Punel)',
    grade: 'Beras Punel',
    badgeClass: 'bg-success-50 border-success-200 text-success-700',
    packs: '5kg / 10kg / 25kg',
    name: 'Pulau Pandan',
    spec: 'Aroma Pandan Alami',
    desc: 'Harum alami tanpa esens kimia, tekstur empuk untuk menu keluarga & kafe.',
    primaryCta: false,
  },
  {
    skuValue: 'Sri Arum (Premium Punel)',
    grade: 'Premium Punel',
    badgeClass: 'bg-brand-50 border-brand-200 text-brand-700',
    packs: '5kg / 10kg / 25kg',
    name: 'Sri Arum',
    spec: 'Wangi Alami Banyuwangi',
    desc: 'Beras wangi alami Banyuwangi untuk rak supermarket & katering harian.',
    primaryCta: false,
  },
  {
    skuValue: 'Cap Betet Super Kepala',
    grade: 'Super Kepala',
    badgeClass: 'bg-neutral-100 border-neutral-200 text-slate-700',
    packs: '10kg / 20kg / 25kg',
    name: 'Cap Betet Super Kepala',
    spec: 'Mekar • Tidak Mudah Basi',
    desc: 'Nasi mekar pulen & tahan lama untuk Nasi Tempong, Padang & resto volume tinggi.',
    primaryCta: false,
  },
];

const KILANG_STAGES = [
  {
    step: '01',
    title: 'Tera & Timbang Digital',
    desc: 'RS-232 COM4 9600 bps, cek kadar air & refaksi transparan.',
    highlight: false,
  },
  {
    step: '02',
    title: 'Pemisahan De-Stoner',
    desc: 'Magnet & ayakan getar pisahkan batu, kerikil & logam.',
    highlight: false,
  },
  {
    step: '03',
    title: 'Sortir Optik CCD',
    desc: 'Sortir optik 95% tolak butir kuning, kapur & sisa gabah.',
    highlight: false,
  },
  {
    step: '04',
    title: 'Mist Polishing Air Murni',
    desc: 'Poles kabut air murni untuk kilau kristal tanpa pemutih.',
    highlight: false,
  },
  {
    step: '05',
    title: 'Karung Segel Kilang',
    desc: 'Netto terverifikasi, bayar petani H-Day & siap muat B2B.',
    highlight: true,
  },
];

const HORECA_SHOWCASE = [
  {
    badge: 'Beras Pulen / Cap Betet',
    skuValue: 'Cap Betet Super Kepala',
    badgeClass: 'bg-brand-50 border-brand-200 text-brand-700',
    dish: 'Sego Tempong Harian',
    desc: 'Butir pulen lembut & tahan lama untuk porsi sambal tempong khas Banyuwangi.',
  },
  {
    badge: 'Pulau Pandan / Sri Arum',
    skuValue: 'Pulau Pandan (Beras Punel)',
    badgeClass: 'bg-success-50 border-success-200 text-success-700',
    dish: 'Pecel Pitik Kenduri',
    desc: 'Wangi pandan alami membalut gurihnya parutan kelapa muda & ayam panggang.',
  },
  {
    badge: 'Cap Putri Thailand',
    skuValue: 'Cap Putri Thailand (Super Premium)',
    badgeClass: 'bg-warning-50 border-warning-300 text-warning-800',
    dish: 'Nasi Tumpeng Kuning',
    desc: 'Sosoh 95% & broken maks 5% menjaga struktur kerucut tumpeng kokoh berkilau.',
  },
  {
    badge: 'Cap Betet Super Kepala',
    skuValue: 'Cap Betet Super Kepala',
    badgeClass: 'bg-neutral-100 border-neutral-200 text-slate-700',
    dish: 'Nasi Goreng Dapur Api',
    desc: 'Tekstur mekar anti-lembek saat dimasak di wok suhu tinggi & tidak mudah basi.',
  },
];

const FLEET_TIERS = [
  { label: '1 Ton Pickup', desc: 'HORECA Lokal', highlight: false },
  { label: '5 Ton Engkel', desc: 'Antar Kota', highlight: false },
  { label: '12 Ton CDD Long', desc: 'Jatim & Bali', highlight: false },
  { label: '25 Ton Tronton', desc: 'Distributor Besar', highlight: true },
] as const;

export default function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const { images } = useBrandImages();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showMediaSettings, setShowMediaSettings] = useState(false);
  const [showErpPreview, setShowErpPreview] = useState(true);

  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [selectedSku, setSelectedSku] = useState<string>(SKU_OPTIONS[0]);
  const [tonnage, setTonnage] = useState<string>('5 Ton Engkel');
  const [notes, setNotes] = useState('');
  const [rfqFeedback, setRfqFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const scrollToSection = (sectionId: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectSkuForRfq = (skuValue: string) => {
    setSelectedSku(skuValue);
    setRfqFeedback(null);
    scrollToSection('pesan-grosir');
  };

  const handleSubmitWhatsAppRfq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !city.trim()) {
      setRfqFeedback({
        type: 'error',
        text: 'Mohon isi Nama / Perusahaan / Resto dan Kota Tujuan sebelum mengirim ke WhatsApp.',
      });
      return;
    }

    const messageLines = [
      'Halo Tim B2B PP Bumi Mas / Beras Busur,',
      'Saya ingin meminta penawaran harga grosir:',
      `- Nama / Usaha: ${companyName.trim()}`,
      `- Kota Tujuan: ${city.trim()}`,
      `- No. WhatsApp Pemohon: ${buyerPhone.trim() || '-'}`,
      `- Pilihan Beras Busur: ${selectedSku}`,
      `- Estimasi Tonase: ${tonnage}`,
      `- Catatan Kemasan & Jadwal: ${notes.trim() || '-'}`,
    ];

    const waUrl = `https://wa.me/62818334998?text=${encodeURIComponent(messageLines.join('\n'))}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setRfqFeedback({
      type: 'success',
      text: 'Jendela WhatsApp B2B (+62 818-334-998) disiapkan dengan rincian penawaran Anda.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-default-font font-sans selection:bg-brand-200 selection:text-brand-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 text-left"
          >
            <img
              src={images.logoCrest}
              alt="Logo PP Bumi Mas Beras Busur"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
              }}
              className="w-10 h-10 rounded-md object-contain bg-brand-900 p-0.5 shrink-0 shadow-sm"
            />
            <div>
              <span className="block text-heading-3 font-bold text-brand-900 tracking-tight">
                PP Bumi Mas
              </span>
              <span className="block text-[11px] font-bold text-warning-700 uppercase tracking-[0.14em]">
                BERAS BUSUR • BANYUWANGI
              </span>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => scrollToSection('koleksi-beras')}
              className="text-body-bold text-brand-800 hover:text-brand-600 transition-colors"
            >
              Koleksi Beras
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('kilang-proses')}
              className="text-body font-medium text-subtext-color hover:text-slate-900 transition-colors"
            >
              Alur Kilang
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('inspirasi-dapur')}
              className="text-body font-medium text-subtext-color hover:text-slate-900 transition-colors"
            >
              Dapur HORECA
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className="text-body font-medium text-subtext-color hover:text-slate-900 transition-colors"
            >
              Penawaran B2B
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMediaSettings(true)}
              className="hidden sm:inline-flex px-3 py-2 rounded-md border border-neutral-border bg-white hover:bg-neutral-50 text-slate-800 text-caption-bold items-center gap-1.5 transition-colors"
              title="Pengaturan Gambar & Identitas Visual"
            >
              <Lucide.Image className="w-3.5 h-3.5 text-brand-700" />
              <span>Atur Gambar</span>
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-3.5 py-2 rounded-md border border-neutral-border bg-white hover:bg-neutral-50 text-slate-800 text-caption-bold flex items-center gap-1.5 transition-colors"
            >
              <Lucide.LogIn className="w-3.5 h-3.5 text-brand-700" />
              <span>Login Staf ERP</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-md bg-brand-800 hover:bg-brand-900 text-white text-caption-bold items-center gap-1.5 shadow-sm transition-colors"
            >
              <Lucide.MessageSquare className="w-3.5 h-3.5" />
              <span>Minta Penawaran</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="md:hidden p-2 rounded-md border border-neutral-border bg-white text-slate-700"
              aria-label="Toggle menu"
            >
              {mobileNavOpen ? <Lucide.X className="w-4 h-4" /> : <Lucide.Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-neutral-border bg-white px-4 py-3 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('koleksi-beras')}
              className="block w-full text-left px-3 py-2 rounded-md text-body-bold text-brand-800 hover:bg-brand-50"
            >
              Koleksi Beras
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('kilang-proses')}
              className="block w-full text-left px-3 py-2 rounded-md text-body font-medium text-slate-700 hover:bg-neutral-50"
            >
              Alur Kilang
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('inspirasi-dapur')}
              className="block w-full text-left px-3 py-2 rounded-md text-body font-medium text-slate-700 hover:bg-neutral-50"
            >
              Dapur HORECA
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className="block w-full text-left px-3 py-2 rounded-md text-body font-medium text-slate-700 hover:bg-neutral-50"
            >
              Penawaran B2B
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setShowMediaSettings(true);
              }}
              className="w-full text-left px-3 py-2 rounded-md text-body-bold text-brand-800 bg-brand-50 hover:bg-brand-100 flex items-center gap-2"
            >
              <Lucide.Image className="w-4 h-4 text-brand-700" />
              <span>Atur Gambar Sendiri</span>
            </button>
          </div>
        )}
      </header>

      {/* Split Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-warning-50 border border-warning-300 text-warning-800 text-caption-bold">
              <Lucide.Award className="w-4 h-4 text-warning-600" />
              Sejak 40+ Tahun • Kilang Srono, Banyuwangi
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-[1.14]">
              Lumbung Beras Alami, Dari Panen ke Karung.
            </h1>

            <p className="text-base sm:text-lg text-subtext-color leading-relaxed max-w-2xl">
              Beras Busur dari PP Bumi Mas: 100% alami dari petani lereng Gunung Ijen dan Banyuwangi
              untuk distributor, ritel modern, dan dapur HORECA — butir utuh seragam tanpa pemutih
              atau pewangi buatan.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('pesan-grosir')}
                className="h-12 px-6 rounded-md bg-brand-800 hover:bg-brand-900 text-white font-bold text-body-bold shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
              >
                <Lucide.ShoppingCart className="w-4 h-4" />
                Minta Penawaran B2B
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('koleksi-beras')}
                className="h-12 px-6 rounded-md bg-white hover:bg-neutral-50 border border-neutral-border text-slate-800 font-bold text-body-bold transition-colors flex items-center justify-center gap-2"
              >
                <Lucide.Layers className="w-4 h-4 text-brand-700" />
                Lihat Koleksi Beras
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-50 border border-success-200 text-success-700 text-caption-bold">
                <Lucide.ShieldCheck className="w-3.5 h-3.5" />
                0% Pemutih Kimia
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.Scale className="w-3.5 h-3.5" />
                100% Timbangan RS-232
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.ScanEye className="w-3.5 h-3.5" />
                Sortir Optik CCD 95%
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-50 border border-warning-300 text-warning-800 text-caption-bold">
                <Lucide.Truck className="w-3.5 h-3.5" />
                Ready 1T–25T Tronton
              </span>
            </div>
          </div>

          {/* Right Forest Emerald Mascot + Ijen Harvest + Telemetry Showcase */}
          <div className="lg:col-span-5 rounded-lg border border-brand-800 bg-brand-900 p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-md border border-brand-700 bg-brand-800 p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-md border border-warning-400 bg-white p-1 shrink-0">
                  <img
                    src={images.siBusurMascot}
                    alt="Maskot Si Busur"
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_BRAND_IMAGES.siBusurMascot;
                    }}
                    className="w-12 h-12 rounded object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-body-bold text-white truncate">Maskot &quot;Si Busur&quot;</p>
                  <p className="text-caption text-brand-200 truncate">
                    Identitas Resmi PP Bumi Mas • Beras Busur
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-warning-100 text-warning-900 text-[11px] font-bold shrink-0">
                40+ Thn
              </span>
            </div>

            <div className="overflow-hidden rounded-md border border-brand-700">
              <img
                src={images.heroIjenHarvest}
                alt="Panen Padi Lereng Gunung Ijen Banyuwangi"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.heroIjenHarvest;
                }}
                className="w-full h-36 sm:h-40 object-cover"
              />
            </div>

            <div className="rounded-md bg-white p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  TIMBANGAN RS-232 • KILANG SRONO
                </span>
                <span className="px-2 py-0.5 rounded-full bg-success-50 border border-success-200 text-success-700 text-[10px] font-bold">
                  Contoh Log Operasional Kilang
                </span>
              </div>
              <p className="text-body-bold text-slate-900">
                P 8412 UQ • UD Sumber Tani · GKG Ijen
              </p>
              <div className="flex items-center justify-between gap-2 border-t border-neutral-border pt-2">
                <span className="text-caption text-subtext-color">
                  Moisture 15.0% (-120 kg refaksi)
                </span>
                <span className="font-mono font-bold tabular-nums text-brand-700">12.360 kg</span>
              </div>
              <p className="text-caption-bold font-mono tabular-nums text-slate-800">
                Transfer H-Day BCA: Rp 158.208.000
              </p>
            </div>

            <div className="rounded-md bg-brand-800 border border-brand-700 px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-200">
                  OUTPUT COR HARIAN KILANG • CONTOH LOG
                </p>
                <p className="text-body-bold text-white mt-0.5">
                  Stapel Utara 36.500 kg • 980 Sak
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-caption text-brand-200">Rendemen</p>
                <p className="text-heading-2 font-bold font-mono tabular-nums text-warning-300">
                  67%
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Koleksi Beras Busur (4 SKUs) */}
      <section
        id="koleksi-beras"
        className="bg-white border-t border-b border-neutral-border py-12 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-caption-bold uppercase tracking-wider text-brand-700">
                KOLEKSI BERAS BUSUR
              </span>
              <h2 className="text-heading-1 font-bold text-slate-900 mt-1">
                4 Varian Murni untuk HORECA, Ritel &amp; Distributor
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100 border border-neutral-200 text-caption-bold text-slate-700">
              <Lucide.Package className="w-3.5 h-3.5 text-brand-700" />
              Kemasan 5kg • 10kg • 20kg • 25kg
            </span>
          </div>

          {/* Packaging Visual Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-lg border border-neutral-border bg-neutral-50 p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-md border border-neutral-border bg-white">
                <img
                  src={images.packPremium}
                  alt="Kemasan Lini Ritel dan Super Premium Beras Busur"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packPremium;
                  }}
                  className="w-full h-48 sm:h-52 object-cover"
                />
              </div>
              <p className="text-caption-bold text-brand-800">
                Lini Ritel &amp; Super Premium • Cap Putri Thailand &amp; Pulau Pandan (5–25 kg)
              </p>
            </div>
            <div className="rounded-lg border border-neutral-border bg-neutral-50 p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-md border border-neutral-border bg-white">
                <img
                  src={images.packHoreca}
                  alt="Kemasan Lini Katering dan HORECA Beras Busur"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packHoreca;
                  }}
                  className="w-full h-48 sm:h-52 object-cover"
                />
              </div>
              <p className="text-caption-bold text-brand-800">
                Lini Katering &amp; HORECA • Sri Arum &amp; Cap Betet Super Kepala (10–25 kg)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BERAS_CATALOG.map((item) => (
              <div
                key={item.name}
                className="rounded-lg border border-neutral-border bg-neutral-50 p-5 flex flex-col justify-between gap-5 hover:border-brand-300 hover:bg-white transition-all shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${item.badgeClass}`}
                    >
                      {item.grade}
                    </span>
                    <span className="text-caption-bold text-subtext-color">{item.packs}</span>
                  </div>
                  <h3 className="text-heading-3 font-bold text-slate-900">{item.name}</h3>
                  <p className="text-caption-bold text-brand-700">{item.spec}</p>
                  <p className="text-body text-subtext-color leading-relaxed">{item.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectSkuForRfq(item.skuValue)}
                  className={`w-full h-10 rounded-md font-bold text-caption-bold transition-colors click-squish ${
                    item.primaryCta
                      ? 'bg-brand-800 hover:bg-brand-900 text-white shadow-sm'
                      : 'bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800'
                  }`}
                >
                  Pesan Grosir
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Standar Kilang Srono (5 Stages + 6 Hygiene Badges + Proof Split) */}
      <section id="kilang-proses" className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="bg-white rounded-lg border border-neutral-border p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-caption-bold uppercase tracking-wider text-brand-700">
                  STANDAR KILANG SRONO
                </span>
                <h2 className="text-heading-1 font-bold text-slate-900 mt-1">
                  5 Tahap Kendali Mutu Industri
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-50 border border-success-200 text-success-700 text-caption-bold">
                <Lucide.CheckCircle2 className="w-4 h-4" />
                100% Bebas Pemutih &amp; Pengawet
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {KILANG_STAGES.map((st) => (
                <div
                  key={st.step}
                  className={`rounded-lg border p-4 space-y-2 ${
                    st.highlight
                      ? 'border-brand-200 bg-brand-50'
                      : 'border-neutral-border bg-neutral-50'
                  }`}
                >
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                      st.highlight
                        ? 'bg-success-100 border-success-200 text-success-800'
                        : 'bg-brand-50 border-brand-200 text-brand-800'
                    }`}
                  >
                    {st.step}
                  </span>
                  <h3
                    className={`text-body-bold ${
                      st.highlight ? 'text-brand-900' : 'text-slate-900'
                    }`}
                  >
                    {st.title}
                  </h3>
                  <p
                    className={`text-caption leading-relaxed ${
                      st.highlight ? 'text-brand-800' : 'text-subtext-color'
                    }`}
                  >
                    {st.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-success-50 border border-success-200 text-success-700 text-caption-bold">
                <Lucide.CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                0% Pemutih Kimia
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-success-50 border border-success-200 text-success-700 text-caption-bold">
                <Lucide.CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                0% Pewangi Sintetis
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-success-50 border border-success-200 text-success-700 text-caption-bold">
                <Lucide.CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                0% Pengawet
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.FileText className="w-3.5 h-3.5 shrink-0" />
                Standar PSAT &amp; SNI
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.Scale className="w-3.5 h-3.5 shrink-0" />
                Timbangan Tera Sah
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-warning-50 border border-warning-300 text-warning-800 text-caption-bold">
                <Lucide.Layers className="w-3.5 h-3.5 shrink-0" />
                Jejak Lot Stapel A–E
              </span>
            </div>
          </div>

          {/* Kilang & HORECA Visual Feature Bridge */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 overflow-hidden rounded-lg border border-neutral-border bg-white shadow-sm">
              <img
                src={images.horecaKilang}
                alt="Sajian Nasi Pulen Beras Busur untuk Dapur HORECA Banyuwangi"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.horecaKilang;
                }}
                className="w-full h-56 sm:h-64 object-cover"
              />
            </div>
            <div className="lg:col-span-4 rounded-lg border border-brand-800 bg-brand-900 p-6 shadow-sm flex flex-col justify-center gap-4 text-white">
              <div className="flex items-center gap-3">
                <div className="rounded-md border border-warning-400 bg-white p-1 shrink-0">
                  <img
                    src={images.siBusurMascot}
                    alt="Si Busur Jaminan Mutu"
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_BRAND_IMAGES.siBusurMascot;
                    }}
                    className="w-12 h-12 rounded object-contain"
                  />
                </div>
                <div>
                  <p className="text-body-bold text-white">Si Busur • Jaminan Mutu</p>
                  <p className="text-caption font-semibold text-warning-300">
                    Lereng Ijen → Dapur HORECA
                  </p>
                </div>
              </div>
              <p className="text-body text-brand-100 leading-relaxed">
                Dari gabah pilihan Banyuwangi hingga nasi pulen Nasi Tempong, hotel &amp; katering
                Nusantara tanpa bahan pemutih.
              </p>
            </div>
          </div>

          {/* Dual Proof Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg border border-neutral-border p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-heading-3 font-bold text-slate-900">
                    Telemetri Timbangan RS-232
                  </h3>
                  <p className="text-caption text-subtext-color">
                    Plat P 8412 UQ • UD Sumber Tani • GKG Ijen (Contoh Log Operasional Kilang)
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-50 border border-success-200 text-success-700 text-caption-bold font-mono">
                  <Lucide.Scale className="w-3.5 h-3.5" />
                  COM4 9600 bps
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="border-b border-neutral-border text-[11px] font-bold uppercase tracking-wider text-subtext-color">
                      <th className="py-2.5 text-left">Parameter Kilang</th>
                      <th className="py-2.5 text-right">Nilai Tercatat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    <tr>
                      <td className="py-3 text-subtext-color">Kadar Air &amp; Refaksi</td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-900">
                        Moisture 15.0% (-120 kg)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 text-subtext-color">Netto Bersih Timbang</td>
                      <td className="py-3 text-right font-mono font-bold tabular-nums text-brand-700">
                        12.360 kg
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 text-subtext-color">Settlement Petani</td>
                      <td className="py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        Transfer H-Day BCA Rp 158.208.000
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-brand-800 bg-brand-900 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-heading-3 font-bold text-white">Output Cor Harian Kilang</h3>
                  <p className="text-caption text-brand-200">
                    Sinkronisasi Langsung RiceFlow Enterprise ERP (Contoh Log)
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-warning-100 text-warning-900 text-caption-bold font-mono">
                  Rendemen 67%
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-md bg-brand-800 px-4 py-3">
                  <span className="text-body text-brand-200">GKG Stapel Utara</span>
                  <span className="font-mono font-bold tabular-nums text-white">36.500 kg</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-brand-800 px-4 py-3">
                  <span className="text-body text-brand-200">Optical Sorter CCD 95%</span>
                  <span className="font-mono font-bold tabular-nums text-white">24.500 kg</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-brand-800 px-4 py-3">
                  <span className="text-body text-brand-200">Putri Thailand @25kg</span>
                  <span className="font-mono font-bold tabular-nums text-warning-300">980 Sak</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-brand-800 px-4 py-3">
                  <span className="text-body text-brand-200">DO Muat Truk</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-success-100 text-success-800 text-[11px] font-bold">
                    Siap Muat
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Expandable Live RiceFlow Enterprise ERP Preview */}
          <div className="rounded-lg border border-neutral-border bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-neutral-50 border-b border-neutral-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
                <span className="text-body-bold text-slate-900">
                  Pratinjau Live RiceFlow Enterprise ERP
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-[11px] font-bold">
                  <Lucide.ShieldCheck className="w-3.5 h-3.5" />
                  SAK &amp; CoreTax Ready
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowErpPreview(!showErpPreview)}
                className="px-3 py-1.5 rounded-md border border-neutral-border bg-white hover:bg-neutral-100 text-caption-bold text-slate-700 flex items-center gap-1.5 transition-colors"
              >
                {showErpPreview ? (
                  <>
                    <Lucide.ChevronUp className="w-4 h-4" /> Sembunyikan Pratinjau
                  </>
                ) : (
                  <>
                    <Lucide.ChevronDown className="w-4 h-4" /> Tampilkan Pratinjau ERP
                  </>
                )}
              </button>
            </div>

            {showErpPreview && (
              <div className="max-h-[430px] overflow-hidden bg-default-background pointer-events-none select-none mask-image-bottom-fade p-4 sm:p-6">
                <div className="transform scale-[0.88] origin-top">
                  <Dashboard state={INITIAL_STATE} />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dapur Harian HORECA Banyuwangi */}
      <section
        id="inspirasi-dapur"
        className="bg-white border-t border-b border-neutral-border py-12 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-caption-bold uppercase tracking-wider text-warning-700">
                DAPUR HARIAN HORECA BANYUWANGI
              </span>
              <h2 className="text-heading-1 font-bold text-slate-900 mt-1">
                Padanan Menu Nusantara &amp; Sajian Komersial
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-50 border border-warning-300 text-warning-800 text-caption-bold">
              <Lucide.Utensils className="w-3.5 h-3.5" />
              Rekomendasi Chef &amp; Katering
            </span>
          </div>

          {/* Packaging Visual Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-lg border border-neutral-border bg-neutral-50 p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-md border border-neutral-border bg-white">
                <img
                  src={images.packPremium}
                  alt="Kemasan Lini Ritel dan Super Premium Beras Busur"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packPremium;
                  }}
                  className="w-full h-48 sm:h-52 object-cover"
                />
              </div>
              <p className="text-caption-bold text-brand-800">
                Lini Ritel &amp; Super Premium • Cap Putri Thailand &amp; Pulau Pandan (5–25 kg)
              </p>
            </div>
            <div className="rounded-lg border border-neutral-border bg-neutral-50 p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-md border border-neutral-border bg-white">
                <img
                  src={images.packHoreca}
                  alt="Kemasan Lini Katering dan HORECA Beras Busur"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packHoreca;
                  }}
                  className="w-full h-48 sm:h-52 object-cover"
                />
              </div>
              <p className="text-caption-bold text-brand-800">
                Lini Katering &amp; HORECA • Sri Arum &amp; Cap Betet Super Kepala (10–25 kg)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HORECA_SHOWCASE.map((card) => (
              <div
                key={card.dish}
                className="rounded-lg border border-neutral-border bg-neutral-50 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${card.badgeClass}`}
                  >
                    {card.badge}
                  </span>
                  <h3 className="text-heading-3 font-bold text-slate-900">{card.dish}</h3>
                  <p className="text-body text-subtext-color leading-relaxed">{card.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectSkuForRfq(card.skuValue)}
                  className="text-left text-caption-bold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1"
                >
                  <span>Minta Penawaran SKU Ini</span>
                  <Lucide.ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Penawaran Grosir B2B */}
      <section id="pesan-grosir" className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Verified Factory Card + Clickable Fleet Selector */}
          <div className="lg:col-span-5 bg-white rounded-lg border border-neutral-border p-6 shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.Factory className="w-3.5 h-3.5" />
                Kilang Wonosobo / Srono
              </span>
              <h2 className="text-heading-2 font-bold text-slate-900">
                PP Bumi Mas • Beras Busur
              </h2>
              <p className="text-body text-subtext-color leading-relaxed">
                Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Banyuwangi, Jawa Timur
              </p>

              <div className="rounded-md bg-neutral-50 border border-neutral-border p-4 space-y-1.5">
                <p className="text-body-bold text-brand-800">WhatsApp B2B: +62 818-334-998</p>
                <p className="text-body text-slate-800">Telepon Kantor: (0333) 631858</p>
                <p className="text-caption-bold text-subtext-color">
                  @berasbusur.id • 40+ Tahun Warisan Kilang
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-caption-bold text-subtext-color uppercase tracking-wider">
                PILIHAN ARMADA PENGIRIMAN B2B
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {FLEET_TIERS.map((fleet) => {
                  const active = tonnage === fleet.label;
                  return (
                    <button
                      key={fleet.label}
                      type="button"
                      onClick={() => setTonnage(fleet.label)}
                      className={`text-left rounded-md border px-3.5 py-2.5 transition-colors ${
                        active
                          ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-600'
                          : fleet.highlight
                          ? 'border-warning-300 bg-warning-50 hover:bg-warning-100'
                          : 'border-neutral-border bg-neutral-50 hover:bg-neutral-100'
                      }`}
                    >
                      <span
                        className={`block text-body-bold ${
                          active
                            ? 'text-brand-900'
                            : fleet.highlight
                            ? 'text-warning-800'
                            : 'text-slate-900'
                        }`}
                      >
                        {fleet.label}
                      </span>
                      <span
                        className={`block text-caption ${
                          active
                            ? 'text-brand-700'
                            : fleet.highlight
                            ? 'text-warning-700'
                            : 'text-subtext-color'
                        }`}
                      >
                        {fleet.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Interactive WhatsApp B2B Quotation Form */}
          <form
            onSubmit={handleSubmitWhatsAppRfq}
            className="lg:col-span-7 bg-white rounded-lg border border-neutral-border p-6 shadow-sm space-y-4"
          >
            <div>
              <h2 className="text-heading-2 font-bold text-slate-900">
                Minta Penawaran Harga Grosir B2B
              </h2>
              <p className="text-caption text-subtext-color mt-1">
                Data penawaran dikirim langsung ke WhatsApp resmi tim B2B PP Bumi Mas.
              </p>
            </div>

            {rfqFeedback && (
              <div
                className={`p-3 rounded-md border text-caption-bold flex items-center gap-2 ${
                  rfqFeedback.type === 'error'
                    ? 'bg-error-50 border-error-200 text-error-700'
                    : 'bg-success-50 border-success-200 text-success-700'
                }`}
              >
                {rfqFeedback.type === 'error' ? (
                  <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <Lucide.CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{rfqFeedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Nama / Perusahaan / Resto
                </label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Contoh: Resto Tempong / PT Distributor Makmur"
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-md font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Kota Tujuan
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Banyuwangi / Denpasar / Surabaya"
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-md font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  No. WhatsApp Pemohon
                </label>
                <input
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-md font-mono font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Pilihan Beras Busur
                </label>
                <select
                  value={selectedSku}
                  onChange={(e) => setSelectedSku(e.target.value)}
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-md font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                >
                  {SKU_OPTIONS.map((sku) => (
                    <option key={sku} value={sku}>
                      {sku}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Estimasi Tonase
                </label>
                <select
                  value={tonnage}
                  onChange={(e) => setTonnage(e.target.value)}
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-md font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                >
                  {TONNAGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 block mb-1.5">
                Catatan Kemasan &amp; Jadwal Pengiriman
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Sebutkan ukuran zak (5kg/10kg/20kg/25kg) dan jadwal kirim..."
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-border rounded-md font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-md shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
            >
              <Lucide.ShoppingCart className="w-4 h-4" />
              Kirim Penawaran WhatsApp B2B
            </button>
          </form>
        </div>
      </section>

      {/* Corporate Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="rounded-lg bg-brand-900 px-6 py-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-body-bold text-white">
              PP Bumi Mas • Beras Busur &amp; RiceFlow Enterprise
            </p>
            <p className="text-caption text-brand-200">
              Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Banyuwangi, Jawa Timur
            </p>
            <p className="text-caption-bold text-warning-300">
              WA B2B: +62 818-334-998 • Telp: (0333) 631858 • @berasbusur.id
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowMediaSettings(true)}
              className="w-fit px-4 py-2.5 rounded-md bg-brand-800 hover:bg-brand-700 border border-brand-700 text-white font-bold text-caption-bold transition-colors flex items-center gap-2 shrink-0"
            >
              <Lucide.Image className="w-4 h-4 text-warning-300" />
              Atur Gambar
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="w-fit px-5 py-2.5 rounded-md bg-warning-500 hover:bg-warning-400 text-slate-950 font-bold text-caption-bold transition-colors flex items-center gap-2 shrink-0"
            >
              <Lucide.LogIn className="w-4 h-4" />
              Login Staf ERP
            </button>
          </div>
        </div>
      </footer>

      {/* Self-Service Media Settings Modal */}
      {showMediaSettings && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setShowMediaSettings(false)}
        >
          <div
            className="max-w-5xl w-full max-h-[90vh] overflow-y-auto rounded-lg bg-white shadow-2xl border border-neutral-border"
            onClick={(e) => e.stopPropagation()}
          >
            <MediaSettingsPanel
              mode="modal"
              onClose={() => setShowMediaSettings(false)}
              isAuthenticated={Boolean(
                typeof window !== 'undefined' && localStorage.getItem('jwt_token')
              )}
            />
          </div>
        </div>
      )}
    </div>
  );
}
