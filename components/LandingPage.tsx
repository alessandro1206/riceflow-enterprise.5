import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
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

type CatalogSegment = 'all' | 'ritel' | 'horeca';

interface BerasProductItem {
  skuValue: string;
  grade: string;
  badgeClass: string;
  packs: string;
  name: string;
  character: string;
  suitableFor: string;
  riceTrait: string;
  segments: Exclude<CatalogSegment, 'all'>[];
  primaryCta: boolean;
}

const BERAS_CATALOG: BerasProductItem[] = [
  {
    skuValue: 'Cap Putri Thailand (Super Premium)',
    grade: 'Super Premium',
    badgeClass: 'bg-warning-50 border-warning-300 text-warning-800',
    packs: '5kg / 10kg / 25kg',
    name: 'Cap Putri Thailand',
    character: 'Kristal Putih Alami • Pulen Elegan',
    suitableFor: 'Hotel buffet, signature dining & suguhan istimewa',
    riceTrait: 'Butir panjang seragam, empuk lembut & berkilau alami',
    segments: ['ritel', 'horeca'],
    primaryCta: true,
  },
  {
    skuValue: 'Pulau Pandan (Beras Punel)',
    grade: 'Beras Punel',
    badgeClass: 'bg-success-50 border-success-200 text-success-700',
    packs: '5kg / 10kg / 25kg',
    name: 'Pulau Pandan',
    character: 'Harum Pandan Alami • Empuk Hangat',
    suitableFor: 'Meja makan keluarga, kafe & sajian nusantara',
    riceTrait: 'Aroma wangi alami tanpa pewangi buatan, pulen pas di lidah',
    segments: ['ritel'],
    primaryCta: false,
  },
  {
    skuValue: 'Sri Arum (Premium Punel)',
    grade: 'Premium Punel',
    badgeClass: 'bg-brand-50 border-brand-200 text-brand-700',
    packs: '5kg / 10kg / 25kg',
    name: 'Sri Arum',
    character: 'Wangi Alami Banyuwangi • Bersih Alami',
    suitableFor: 'Supermarket, toko beras modern & katering harian',
    riceTrait: 'Dipetik dari varietas unggul lereng Ijen, putih bersih alami',
    segments: ['ritel', 'horeca'],
    primaryCta: false,
  },
  {
    skuValue: 'Cap Betet Super Kepala',
    grade: 'Super Kepala',
    badgeClass: 'bg-neutral-100 border-neutral-200 text-slate-700',
    packs: '10kg / 20kg / 25kg',
    name: 'Cap Betet Super Kepala',
    character: 'Mekar Pulen • Tahan Lama di Pemanas',
    suitableFor: 'Nasi Tempong, rumah makan Padang & katering volume tinggi',
    riceTrait: 'Tekstur mengembang baik, tidak mudah lembek atau basi',
    segments: ['horeca'],
    primaryCta: false,
  },
];

const BYPRODUCTS = [
  {
    name: 'Beras Broken',
    tag: 'Industri Pangan',
    desc: 'Patahan butir bersih hasil pemisahan alami, ideal untuk bahan baku tepung beras, bihun, bubur, dan aneka olahan pangan.',
  },
  {
    name: 'Menir Beras',
    tag: 'Olahan & Pakan',
    desc: 'Pecahan butir halus bermutu seragam untuk industri pengolahan pangan, fermentasi, maupun campuran pakan ternak.',
  },
  {
    name: 'Bekatul / Katul Halus',
    tag: 'Nutrisi Agribisnis',
    desc: 'Lapisan kulit ari padi segar kaya serat dan vitamin alami untuk kebutuhan pakan konsentrat peternakan dan perikanan.',
  },
] as const;

const QUALITY_PILLARS = [
  {
    title: 'Bebas 3P Alami',
    desc: '100% murni tanpa bahan pemutih, tanpa pewangi sintetis, dan tanpa pengawet kimia.',
    icon: Lucide.ShieldCheck,
  },
  {
    title: 'Gabah Pilihan Petani',
    desc: 'Dipetik langsung dari lahan sawah subur lereng Gunung Ijen dan sentra panen Banyuwangi.',
    icon: Lucide.Sprout,
  },
  {
    title: 'Pengolahan Higienis',
    desc: 'Melalui proses pembersihan dan pemolesan air murni berlapis demi butiran bersih seragam.',
    icon: Lucide.Sparkles,
  },
  {
    title: 'Pasokan Stabil',
    desc: 'Stok terjaga sepanjang musim dengan armada pengiriman langsung 1 hingga 25 ton.',
    icon: Lucide.Truck,
  },
] as const;

const MILL_JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Seleksi Gabah Petani',
    desc: 'Gabah pilihan dari petani Banyuwangi diperiksa tingkat kesegaran dan kadar airnya sebelum disimpan.',
    highlight: false,
  },
  {
    step: '02',
    title: 'Pengeringan Terjaga',
    desc: 'Pengeringan merata dengan suhu terkontrol agar bulir beras tetap utuh, tidak mudah patah, dan tahan simpan.',
    highlight: false,
  },
  {
    step: '03',
    title: 'Pembersihan Menyeluruh',
    desc: 'Memisahkan kulit sekam, pasir halus, serta butiran kusam hingga hanya butir bernas terbaik yang lolos.',
    highlight: false,
  },
  {
    step: '04',
    title: 'Pemolesan Air Murni',
    desc: 'Butiran beras dipoles halus menggunakan embun air bersih agar tampak bening berkilau alami tanpa pemutih.',
    highlight: false,
  },
  {
    step: '05',
    title: 'Pengemasan Segel Kilang',
    desc: 'Ditimbang akurat dan disegel rapat dalam kemasan 5kg hingga 25kg, siap dimuat menuju mitra Anda.',
    highlight: true,
  },
] as const;

const HORECA_SHOWCASE = [
  {
    badge: 'Cap Betet Super Kepala',
    skuValue: 'Cap Betet Super Kepala',
    badgeClass: 'bg-brand-50 border-brand-200 text-brand-700',
    dish: 'Sego Tempong Harian',
    desc: 'Butir pulen lembut dan tahan hangat sepanjang jam operasional, pas dipadukan dengan sambal tempong khas Banyuwangi.',
  },
  {
    badge: 'Pulau Pandan',
    skuValue: 'Pulau Pandan (Beras Punel)',
    badgeClass: 'bg-success-50 border-success-200 text-success-700',
    dish: 'Pecel Pitik Kenduri',
    desc: 'Wangi pandan alami mengangkat gurihnya parutan kelapa muda dan ayam kampung panggang untuk sajian adat maupun kafe.',
  },
  {
    badge: 'Cap Putri Thailand',
    skuValue: 'Cap Putri Thailand (Super Premium)',
    badgeClass: 'bg-warning-50 border-warning-300 text-warning-800',
    dish: 'Nasi Tumpeng Kuning',
    desc: 'Kadar patah rendah dan kilau alami menjaga bentuk kerucut tumpeng kokoh, pulen, dan rapi saat dipotong.',
  },
  {
    badge: 'Sri Arum',
    skuValue: 'Sri Arum (Premium Punel)',
    badgeClass: 'bg-neutral-100 border-neutral-200 text-slate-700',
    dish: 'Nasi Goreng & Katering',
    desc: 'Tekstur butir mantap dan tidak mudah lembek saat diolah di wajan suhu tinggi atau dikemas ke dalam boks katering.',
  },
] as const;

const PARTNER_SEGMENTS = [
  {
    title: 'Hotel, Restoran & Kafe (HORECA)',
    desc: 'Kualitas nasi konsisten dari pagi hingga malam untuk dapur buffet, rumah makan khas daerah, dan jasa katering harian.',
    icon: Lucide.UtensilsCrossed,
  },
  {
    title: 'Supermarket & Toko Beras',
    desc: 'Kemasan ritel 5kg dan 10kg bercetak rapi dan tersegel pabrik, siap langsung dipajang di rak ritel modern maupun toko sembako.',
    icon: Lucide.Store,
  },
  {
    title: 'Distributor & Agen Regional',
    desc: 'Dukungan kontrak muat rutin dengan armada 5 hingga 25 ton langsung dari pabrik Srono untuk pasar Jawa Timur hingga Bali.',
    icon: Lucide.Building2,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Apakah semua produk Beras Busur bebas pemutih, pewangi, dan pengawet?',
    a: 'Ya. Seluruh lini Beras Busur diproses 100% alami tanpa bahan pemutih, pewangi sintetis, maupun pengawet kimia (Bebas 3P). Kilau putih dan wangi nasi berasal murni dari kesegaran gabah pilihan Banyuwangi dan pemolesan air bersih.',
  },
  {
    q: 'Ukuran kemasan apa saja yang tersedia untuk pembelian grosir?',
    a: 'Varian Cap Putri Thailand, Pulau Pandan, dan Sri Arum tersedia dalam kemasan 5kg, 10kg, dan 25kg. Untuk varian Cap Betet Super Kepala tersedia kemasan 10kg, 20kg, dan 25kg yang banyak dipilih pelaku katering serta rumah makan.',
  },
  {
    q: 'Berapa minimal pemesanan untuk pengantaran armada pabrik?',
    a: 'Untuk mitra HORECA atau toko wilayah Banyuwangi dan sekitarnya, pemesanan mulai dilayani dengan armada Pickup 1 Ton. Untuk pengiriman antarkota Jawa Timur dan Bali tersedia truk Engkel 5 Ton, CDD Long 12 Ton, hingga Tronton 25 Ton.',
  },
  {
    q: 'Wilayah mana saja yang dijangkau oleh pengiriman langsung PP Bumi Mas?',
    a: 'Armada kami melayani pengiriman langsung dari Desa Wonosobo, Srono ke seluruh area Banyuwangi, Jember, Situbondo, Surabaya, Malang, dan berbagai kota di Jawa Timur hingga Denpasar dan seluruh wilayah Bali.',
  },
  {
    q: 'Bagaimana cara mengajukan sampel atau menjadi agen/distributor resmi?',
    a: 'Anda cukup mengisi formulir penawaran grosir di bawah atau menghubungi tim penjualan B2B kami melalui WhatsApp (+62 818-334-998) maupun telepon kantor (0333) 631858 dengan menyertakan nama usaha, kota tujuan, dan perkiraan kebutuhan tonase bulanan.',
  },
] as const;

const FLEET_TIERS = [
  { label: '1 Ton Pickup', desc: 'HORECA Lokal', highlight: false },
  { label: '5 Ton Engkel', desc: 'Antar Kota', highlight: false },
  { label: '12 Ton CDD Long', desc: 'Jatim & Bali', highlight: false },
  { label: '25 Ton Tronton', desc: 'Distributor Besar', highlight: true },
] as const;

export default function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const { images } = useBrandImages();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [catalogSegment, setCatalogSegment] = useState<CatalogSegment>('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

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

  const handleSelectByproductForRfq = (byproductName: string) => {
    setNotes(`Mohon informasi harga dan stok ${byproductName} serta perkiraan muat.`);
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
      'Halo Tim Penjualan PP Bumi Mas / Beras Busur,',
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
      text: 'Jendela WhatsApp (+62 818-334-998) disiapkan dengan rincian permintaan penawaran Anda.',
    });
  };

  const visibleCatalog =
    catalogSegment === 'all'
      ? BERAS_CATALOG
      : BERAS_CATALOG.filter((item) => item.segments.includes(catalogSegment));

  const navLinks = [
    { id: 'tentang-kami', label: 'Tentang Kami' },
    { id: 'koleksi-beras', label: 'Produk' },
    { id: 'kualitas-proses', label: 'Standar Mutu' },
    { id: 'inspirasi-dapur', label: 'Dapur HORECA' },
    { id: 'faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-default-font font-sans selection:bg-brand-200 selection:text-brand-900">
      {/* 1. Sticky Corporate Navbar (Customer-Only, Clean & Grounded) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 text-left shrink-0"
          >
            <img
              src={images.logoCrest}
              alt="Logo PP Bumi Mas Beras Busur"
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied) return;
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
              }}
              className="w-10 h-10 rounded-md object-contain bg-brand-900 p-0.5 shrink-0 shadow-sm"
            />
            <div>
              <span className="block text-heading-3 font-bold text-brand-900 tracking-tight">
                PP Bumi Mas
              </span>
              <span className="block text-[10px] font-bold text-warning-700 uppercase tracking-[0.16em]">
                BERAS BUSUR • BANYUWANGI
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-7" aria-label="Navigasi utama">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="text-body font-semibold text-slate-600 hover:text-brand-800 transition-colors"
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className="inline-flex px-4 py-2 rounded-lg bg-brand-800 hover:bg-brand-900 text-white text-caption-bold items-center gap-1.5 shadow-sm transition-colors click-squish"
            >
              <Lucide.MessageSquare className="w-3.5 h-3.5" />
              <span>Pesan Grosir</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-lg border border-neutral-border bg-white text-slate-700"
              aria-label="Toggle menu navigasi"
            >
              {mobileNavOpen ? <Lucide.X className="w-4 h-4" /> : <Lucide.Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-neutral-border bg-white px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="block w-full text-left px-3 py-2.5 rounded-lg text-body-bold text-slate-700 hover:bg-brand-50 hover:text-brand-800"
              >
                {link.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 2. Editorial Heritage Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-warning-50 border border-warning-300 text-warning-900 text-caption-bold">
              <Lucide.Award className="w-4 h-4 text-warning-600" />
              Warisan Kilang 40+ Tahun • Srono, Banyuwangi
            </span>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[50px] font-bold text-slate-900 tracking-tight leading-[1.12]">
              Beras Alami Lereng Ijen, Pulen di Setiap Sajian.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              PP Bumi Mas menghadirkan Beras Busur yang diproses higienis dari padi pilihan petani
              Banyuwangi. 100% alami bebas pemutih, bebas pewangi buatan, dan bebas pengawet —
              terpercaya untuk keluarga, ritel modern, hingga dapur HORECA.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('pesan-grosir')}
                className="h-12 px-6 rounded-lg bg-brand-800 hover:bg-brand-900 text-white font-bold text-body-bold shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
              >
                <Lucide.ShoppingBag className="w-4 h-4" />
                Minta Penawaran Grosir
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('koleksi-beras')}
                className="h-12 px-6 rounded-lg bg-white hover:bg-neutral-50 border border-neutral-border text-slate-800 font-bold text-body-bold transition-colors flex items-center justify-center gap-2"
              >
                <Lucide.Wheat className="w-4 h-4 text-brand-700" />
                Jelajahi Produk Beras
              </button>
            </div>

            {/* Clean 3-Stat Heritage Trust Strip */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-neutral-200/80">
              <div>
                <p className="text-xl sm:text-2xl font-bold text-brand-900 font-serif">40+ Tahun</p>
                <p className="text-caption text-subtext-color mt-0.5">Pengalaman Penggilingan</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold text-brand-900 font-serif">Bebas 3P</p>
                <p className="text-caption text-subtext-color mt-0.5">100% Alami Tanpa Kimia</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold text-brand-900 font-serif">1–25 Ton</p>
                <p className="text-caption text-subtext-color mt-0.5">Armada Jatim &amp; Bali</p>
              </div>
            </div>
          </div>

          {/* Right: Editorial Harvest Visual + Floating Si Busur Purity Seal */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-2xl overflow-hidden border border-brand-900/10 shadow-xl bg-brand-900">
              <img
                src={images.heroIjenHarvest}
                alt="Panen Padi Subur Lereng Gunung Ijen Banyuwangi"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.heroIjenHarvest;
                }}
                className="w-full h-[340px] sm:h-[430px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-900/85 via-brand-900/20 to-transparent" />

              {/* Floating Si Busur Natural Quality Seal */}
              <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 rounded-xl bg-white/95 backdrop-blur-sm border border-white/60 p-4 shadow-lg flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-warning-50 border border-warning-200 p-1 shrink-0 flex items-center justify-center">
                    <img
                      src={images.siBusurMascot}
                      alt="Si Busur Maskot Beras Busur"
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied) return;
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = DEFAULT_BRAND_IMAGES.siBusurMascot;
                      }}
                      className="w-12 h-12 object-contain rounded-lg"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-body-bold text-slate-900 truncate">
                      Si Busur • Jaminan Mutu Alami
                    </p>
                    <p className="text-caption text-slate-600 truncate">
                      Padi pilihan lereng Gunung Ijen, tersegel bersih langsung dari kilang Srono.
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-success-50 border border-success-200 text-success-700 text-[11px] font-bold shrink-0">
                  100% Murni
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Empat Pilar Kualitas + Tentang PP Bumi Mas */}
      <section id="tentang-kami" className="bg-white border-t border-b border-neutral-border py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-14">
          {/* 4 Quality Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {QUALITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-neutral-border bg-[#FAF9F5] p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-lg bg-brand-50 border border-brand-200 text-brand-800 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-heading-3 font-bold text-slate-900">{pillar.title}</h2>
                  <p className="text-body text-subtext-color leading-relaxed">{pillar.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Tentang Kami Split Story */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-border shadow-md bg-neutral-100">
              <img
                src={images.horecaKilang}
                alt="Sajian Nasi Pulen Alami Beras Busur PP Bumi Mas"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.horecaKilang;
                }}
                className="w-full h-72 sm:h-96 object-cover"
              />
            </div>

            <div className="lg:col-span-6 space-y-5">
              <span className="text-caption-bold uppercase tracking-[0.14em] text-brand-700">
                TENTANG PP BUMI MAS
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
                Dari Lahan Subur Banyuwangi Menuju Meja Makan Keluarga &amp; Dapur Usaha.
              </h2>
              <p className="text-body text-slate-600 leading-relaxed">
                Berbasis di Desa Wonosobo, Kecamatan Srono, Banyuwangi, PP Bumi Mas memadukan
                pengalaman penggilingan padi selama lebih dari empat dekade bersama kemitraan
                langsung dengan petani lokal di lereng Gunung Ijen.
              </p>
              <p className="text-body text-slate-600 leading-relaxed">
                Setiap karung Beras Busur yang meninggalkan gudang kami telah melalui pengawasan
                kebersihan menyeluruh dan penimbangan jujur agar mitra distributor, supermarket, dan
                dapur kuliner memperoleh kualitas rasa serta rendemen nasi yang konsisten sepanjang
                tahun.
              </p>

              <blockquote className="rounded-xl border-l-4 border-brand-700 bg-brand-50/70 px-5 py-4 text-body font-medium text-brand-950 italic">
                &ldquo;Tekstur nasi tetap pulen seragam dari pagi hingga malam, baik untuk sajian
                Sego Tempong harian maupun pesanan katering ratusan porsi.&rdquo;
                <span className="block not-italic text-caption-bold text-brand-800 mt-1.5">
                  — Mitra Dapur Harian &amp; Katering Banyuwangi–Denpasar
                </span>
              </blockquote>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Katalog Beras Busur + Filter + Hasil Samping */}
      <section id="koleksi-beras" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-caption-bold uppercase tracking-[0.14em] text-brand-700">
                KOLEKSI BERAS BUSUR
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
                Varian Pilihan untuk Keluarga, Ritel &amp; HORECA
              </h2>
            </div>

            {/* Segment Filter Pills */}
            <div className="inline-flex items-center p-1 rounded-xl bg-white border border-neutral-border shadow-sm w-fit">
              {(
                [
                  { id: 'all', label: 'Semua Varian' },
                  { id: 'ritel', label: 'Ritel & Keluarga' },
                  { id: 'horeca', label: 'Katering & HORECA' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatalogSegment(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-caption-bold transition-colors ${
                    catalogSegment === tab.id
                      ? 'bg-brand-800 text-white'
                      : 'text-subtext-color hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2-Column Packaging Visual Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-neutral-border bg-white p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-lg border border-neutral-100 bg-neutral-50">
                <img
                  src={images.packPremium}
                  alt="Kemasan Lini Ritel dan Super Premium Beras Busur"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packPremium;
                  }}
                  className="w-full h-52 sm:h-60 object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-body-bold text-brand-900">Lini Ritel &amp; Super Premium</p>
                <span className="text-caption-bold text-subtext-color">5kg • 10kg • 25kg</span>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-border bg-white p-4 space-y-3 shadow-sm">
              <div className="overflow-hidden rounded-lg border border-neutral-100 bg-neutral-50">
                <img
                  src={images.packHoreca}
                  alt="Kemasan Lini Katering dan HORECA Beras Busur"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packHoreca;
                  }}
                  className="w-full h-52 sm:h-60 object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-body-bold text-brand-900">Lini Katering, Restoran &amp; Agen</p>
                <span className="text-caption-bold text-subtext-color">10kg • 20kg • 25kg</span>
              </div>
            </div>
          </div>

          {/* Filterable Product Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleCatalog.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-neutral-border bg-white p-5 flex flex-col justify-between gap-5 hover:border-brand-400 transition-all shadow-sm"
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

                  <div>
                    <h3 className="text-heading-3 font-bold text-slate-900">{item.name}</h3>
                    <p className="text-caption-bold text-brand-700 mt-0.5">{item.character}</p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-neutral-100 text-caption text-slate-600">
                    <p>
                      <strong className="text-slate-800">Karakter:</strong> {item.riceTrait}
                    </p>
                    <p>
                      <strong className="text-slate-800">Ideal untuk:</strong> {item.suitableFor}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectSkuForRfq(item.skuValue)}
                  className={`w-full h-10 rounded-lg font-bold text-caption-bold transition-colors click-squish ${
                    item.primaryCta
                      ? 'bg-brand-800 hover:bg-brand-900 text-white shadow-sm'
                      : 'bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800'
                  }`}
                >
                  Tanya Harga Grosir
                </button>
              </div>
            ))}
          </div>

          {/* Produk Hasil Samping Penggilingan (Industrial & Agribusiness Buyers) */}
          <div className="rounded-2xl border border-neutral-border bg-white p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="text-caption-bold uppercase tracking-wider text-warning-700">
                  PRODUK HASIL SAMPING KILANG
                </span>
                <h3 className="text-heading-2 font-bold text-slate-900 mt-1">
                  Kebutuhan Industri Makanan, Pakan Ternak &amp; Agribisnis
                </h3>
              </div>
              <span className="text-caption text-subtext-color">Tersedia curah maupun karungan</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {BYPRODUCTS.map((bp) => (
                <div
                  key={bp.name}
                  className="rounded-xl border border-neutral-200 bg-[#FAF9F5] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full bg-white border border-neutral-200 text-[11px] font-bold text-slate-700">
                      {bp.tag}
                    </span>
                    <h4 className="text-heading-3 font-bold text-slate-900">{bp.name}</h4>
                    <p className="text-caption text-slate-600 leading-relaxed">{bp.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectByproductForRfq(bp.name)}
                    className="text-left text-caption-bold text-brand-800 hover:text-brand-950 inline-flex items-center gap-1"
                  >
                    <span>Tanya Ketersediaan</span>
                    <Lucide.ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Dari Panen ke Karung Segel (Human-Language Craftsmanship) */}
      <section
        id="kualitas-proses"
        className="bg-white border-t border-b border-neutral-border py-14 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-caption-bold uppercase tracking-[0.14em] text-brand-700">
                STANDAR MUTU KILANG SRONO
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
                Dari Panen Petani ke Karung Segel dalam 5 Tahap Alami
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-success-50 border border-success-200 text-success-700 text-caption-bold w-fit">
              <Lucide.CheckCircle2 className="w-4 h-4" />
              100% Tanpa Pemutih, Pewangi &amp; Pengawet
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {MILL_JOURNEY_STEPS.map((st) => (
              <div
                key={st.step}
                className={`rounded-xl border p-5 space-y-2.5 ${
                  st.highlight
                    ? 'border-brand-700 bg-brand-900 text-white shadow-sm'
                    : 'border-neutral-border bg-[#FAF9F5] text-slate-900'
                }`}
              >
                <span
                  className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    st.highlight
                      ? 'bg-warning-400 text-slate-950'
                      : 'bg-white border border-neutral-200 text-brand-800'
                  }`}
                >
                  Tahap {st.step}
                </span>
                <h3
                  className={`text-body-bold ${st.highlight ? 'text-white' : 'text-slate-900'}`}
                >
                  {st.title}
                </h3>
                <p
                  className={`text-caption leading-relaxed ${
                    st.highlight ? 'text-brand-100' : 'text-slate-600'
                  }`}
                >
                  {st.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Customer-Readable Quality Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              '0% Pemutih Kimia',
              '0% Pewangi Sintetis',
              '0% Pengawet',
              'Standar Mutu Pangan & SNI',
              'Timbangan Jujur & Akurat',
            ].map((badge) => (
              <div
                key={badge}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-brand-50/70 border border-brand-200/80 text-brand-900 text-caption-bold text-center"
              >
                <Lucide.Check className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                <span>{badge}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Inspirasi Dapur Nusantara & Segmen Mitra Kami */}
      <section id="inspirasi-dapur" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-caption-bold uppercase tracking-[0.14em] text-warning-700">
                  INSPIRASI DAPUR HORECA
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
                  Padanan Menu Nusantara &amp; Sajian Komersial
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-border text-caption-bold text-slate-700">
                <Lucide.Utensils className="w-3.5 h-3.5 text-warning-600" />
                Rekomendasi Dapur Profesional
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {HORECA_SHOWCASE.map((card) => (
                <div
                  key={card.dish}
                  className="rounded-xl border border-neutral-border bg-white p-5 flex flex-col justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-2.5">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${card.badgeClass}`}
                    >
                      {card.badge}
                    </span>
                    <h3 className="text-heading-3 font-bold text-slate-900">{card.dish}</h3>
                    <p className="text-caption text-slate-600 leading-relaxed">{card.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectSkuForRfq(card.skuValue)}
                    className="text-left text-caption-bold text-brand-800 hover:text-brand-950 inline-flex items-center gap-1"
                  >
                    <span>Pilih Varian Ini</span>
                    <Lucide.ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Partner Segments Strip */}
          <div className="space-y-5">
            <div>
              <span className="text-caption-bold uppercase tracking-[0.14em] text-brand-700">
                JARINGAN MITRA KAMI
              </span>
              <h3 className="text-heading-2 font-bold text-slate-900 mt-1">
                Melayani Berbagai Skala Bisnis Pangan di Jawa Timur &amp; Bali
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PARTNER_SEGMENTS.map((seg) => {
                const Icon = seg.icon;
                return (
                  <div
                    key={seg.title}
                    className="rounded-xl border border-neutral-border bg-white p-6 space-y-3 shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-lg bg-warning-50 border border-warning-200 text-warning-800 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h4 className="text-heading-3 font-bold text-slate-900">{seg.title}</h4>
                    <p className="text-body text-slate-600 leading-relaxed">{seg.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ Accordion */}
      <section id="faq" className="bg-white border-t border-b border-neutral-border py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <span className="text-caption-bold uppercase tracking-[0.14em] text-brand-700">
              PERTANYAAN UMUM (FAQ)
            </span>
            <h2 className="font-serif text-3xl font-bold text-slate-900">
              Informasi Produk, Kemasan &amp; Kemitraan
            </h2>
          </div>

          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden bg-[#FAF9F5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
                  >
                    <span className="text-body-bold text-slate-900">{item.q}</span>
                    {isOpen ? (
                      <Lucide.ChevronUp className="w-4 h-4 text-brand-700 shrink-0" />
                    ) : (
                      <Lucide.ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-body text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Hubungi Kami & Permintaan Penawaran Grosir B2B */}
      <section id="pesan-grosir" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Factory Contact, Operating Hours & Fleet Selector */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-border p-6 sm:p-7 shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-caption-bold">
                <Lucide.MapPin className="w-3.5 h-3.5" />
                Kilang Wonosobo • Srono, Banyuwangi
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                Hubungi Tim Penjualan PP Bumi Mas
              </h2>
              <p className="text-body text-slate-600 leading-relaxed">
                Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Kabupaten Banyuwangi, Jawa Timur
              </p>

              <div className="rounded-xl bg-[#FAF9F5] border border-neutral-200 p-4 space-y-2 text-body">
                <p className="font-bold text-brand-800 flex items-center gap-2">
                  <Lucide.MessageCircle className="w-4 h-4 shrink-0" />
                  WhatsApp B2B: +62 818-334-998
                </p>
                <p className="text-slate-800 flex items-center gap-2">
                  <Lucide.Phone className="w-4 h-4 text-slate-500 shrink-0" />
                  Telepon Kantor: (0333) 631858
                </p>
                <p className="text-caption text-slate-600 flex items-center gap-2">
                  <Lucide.Clock className="w-4 h-4 text-slate-500 shrink-0" />
                  Senin – Sabtu • 08:00 – 17:00 WIB
                </p>
                <p className="text-caption-bold text-warning-700 pt-1">
                  Instagram Resmi: @berasbusur.id
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-caption-bold text-subtext-color uppercase tracking-wider">
                PILIHAN ARMADA PENGIRIMAN
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {FLEET_TIERS.map((fleet) => {
                  const active = tonnage === fleet.label;
                  return (
                    <button
                      key={fleet.label}
                      type="button"
                      onClick={() => setTonnage(fleet.label)}
                      className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors ${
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
            className="lg:col-span-7 bg-white rounded-2xl border border-neutral-border p-6 sm:p-7 shadow-sm space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                Minta Penawaran Harga Grosir &amp; Kontrak Muat
              </h2>
              <p className="text-body text-slate-600 mt-1">
                Kirim rincian kebutuhan Anda untuk mendapatkan daftar harga terbaru dan jadwal
                pengiriman dari pabrik Srono.
              </p>
            </div>

            {rfqFeedback && (
              <div
                className={`p-3.5 rounded-lg border text-caption-bold flex items-center gap-2 ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Nama / Perusahaan / Restoran
                </label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Contoh: Resto Tempong / PT Distributor Makmur"
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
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
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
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
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-lg font-mono font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-caption-bold text-slate-700 block mb-1.5">
                  Pilihan Beras Busur
                </label>
                <select
                  value={selectedSku}
                  onChange={(e) => setSelectedSku(e.target.value)}
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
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
                  className="w-full h-11 px-3.5 bg-neutral-50 border border-neutral-border rounded-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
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
                placeholder="Sebutkan ukuran kemasan (5kg/10kg/20kg/25kg), kebutuhan sampel, atau hasil samping..."
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-border rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 bg-brand-800 hover:bg-brand-900 text-white font-bold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
            >
              <Lucide.Send className="w-4 h-4" />
              Kirim Permintaan via WhatsApp
            </button>
          </form>
        </div>
      </section>

      {/* Multi-Column Corporate Footer with Discreet Staff Portal Link */}
      <footer className="bg-brand-900 text-white border-t border-brand-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Brand Summary */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={images.logoCrest}
                  alt="Logo PP Bumi Mas"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                  }}
                  className="w-10 h-10 rounded-md object-contain bg-brand-800 p-0.5 border border-brand-700"
                />
                <div>
                  <p className="text-body-bold text-white">PP Bumi Mas</p>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-warning-300">
                    Beras Busur • Banyuwangi
                  </p>
                </div>
              </div>
              <p className="text-caption text-brand-200 leading-relaxed max-w-sm">
                Produsen dan distributor beras alami bebas 3P di Banyuwangi, Jawa Timur. Menjaga
                kemurnian rasa nasi Indonesia selama lebih dari 40 tahun.
              </p>
            </div>

            {/* Quick Links */}
            <div className="md:col-span-3 space-y-2.5">
              <p className="text-caption-bold uppercase tracking-wider text-warning-300">
                Navigasi
              </p>
              <ul className="space-y-2 text-caption text-brand-100">
                {navLinks.map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(link.id)}
                      className="hover:text-white transition-colors"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Factory & Sales Contact */}
            <div className="md:col-span-4 space-y-2.5">
              <p className="text-caption-bold uppercase tracking-wider text-warning-300">
                Kantor &amp; Pabrik Srono
              </p>
              <div className="space-y-1.5 text-caption text-brand-100">
                <p>Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Banyuwangi, Jawa Timur</p>
                <p>WhatsApp Penjualan: +62 818-334-998</p>
                <p>Telepon Kantor: (0333) 631858</p>
                <p>Jam Operasional: Senin – Sabtu, 08:00 – 17:00 WIB</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-brand-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-brand-300">
            <p>© {new Date().getFullYear()} PP Bumi Mas • Beras Busur Banyuwangi.</p>
            <button
              type="button"
              onClick={onGetStarted}
              className="text-brand-300/80 hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <span>Portal Staf</span>
              <Lucide.ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
