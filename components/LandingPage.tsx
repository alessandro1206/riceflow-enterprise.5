import React, { useState, useEffect } from 'react';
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
  code: string;
  skuValue: string;
  grade: string;
  packs: string;
  name: string;
  tagline: string;
  description: string;
  fluffiness: number; // 1-5 Kepulenan
  aroma: number; // 1-5 Aroma Alami
  wholeGrain: number; // 1-5 Butir Utuh
  segments: Exclude<CatalogSegment, 'all'>[];
  featured: boolean;
}

const BERAS_CATALOG: BerasProductItem[] = [
  {
    code: '01',
    skuValue: 'Cap Putri Thailand (Super Premium)',
    grade: 'Super Premium',
    packs: '5kg · 10kg · 25kg',
    name: 'Cap Putri Thailand',
    tagline: 'Kristal Putih Alami • Pulen Elegan',
    description:
      'Butir panjang seragam dan berkilau alami. Menghasilkan nasi empuk lembut untuk sajian hotel buffet maupun jamuan keluarga istimewa.',
    fluffiness: 5,
    aroma: 4,
    wholeGrain: 5,
    segments: ['ritel', 'horeca'],
    featured: true,
  },
  {
    code: '02',
    skuValue: 'Pulau Pandan (Beras Punel)',
    grade: 'Beras Punel',
    packs: '5kg · 10kg · 25kg',
    name: 'Pulau Pandan',
    tagline: 'Harum Pandan Alami • Empuk Hangat',
    description:
      'Wangi pandan alami dari varietas padi pilihan tanpa pewangi buatan. Tekstur pulen pas untuk santapan harian rumah tangga dan kafe.',
    fluffiness: 5,
    aroma: 5,
    wholeGrain: 4,
    segments: ['ritel'],
    featured: false,
  },
  {
    code: '03',
    skuValue: 'Sri Arum (Premium Punel)',
    grade: 'Premium Punel',
    packs: '5kg · 10kg · 25kg',
    name: 'Sri Arum',
    tagline: 'Wangi Alami Banyuwangi • Bersih Alami',
    description:
      'Beras putih bersih hasil panen lereng Ijen yang dikemas higienis. Konsisten untuk rak supermarket, toko beras modern, serta katering harian.',
    fluffiness: 4,
    aroma: 5,
    wholeGrain: 4,
    segments: ['ritel', 'horeca'],
    featured: false,
  },
  {
    code: '04',
    skuValue: 'Cap Betet Super Kepala',
    grade: 'Super Kepala',
    packs: '10kg · 20kg · 25kg',
    name: 'Cap Betet Super Kepala',
    tagline: 'Mekar Pulen • Tahan Lama di Pemanas',
    description:
      'Andalan dapur Nasi Tempong, rumah makan Padang, dan katering volume besar. Nasi mengembang baik, tidak mudah lembek maupun cepat basi.',
    fluffiness: 4,
    aroma: 3,
    wholeGrain: 5,
    segments: ['horeca'],
    featured: false,
  },
];

const MANIFESTO_POINTS = [
  {
    num: '01',
    title: 'Bebas 3P Murni',
    desc: '100% alami tanpa pemutih kimia, pewangi sintetis, maupun bahan pengawet dalam bentuk apa pun.',
  },
  {
    num: '02',
    title: 'Kemitraan Petani Ijen',
    desc: 'Gabah diserap langsung dari lahan sawah subur Banyuwangi dengan seleksi kesegaran ketat.',
  },
  {
    num: '03',
    title: 'Pengolahan Higienis',
    desc: 'Pembersihan bertingkat dan pemolesan air murni demi butiran beras bersih seragam.',
  },
  {
    num: '04',
    title: 'Pasokan Sepanjang Tahun',
    desc: 'Ketersediaan stok terjaga dengan armada pabrik berkapasitas 1 hingga 25 ton per pengiriman.',
  },
] as const;

const BYPRODUCTS = [
  {
    name: 'Beras Broken',
    tag: 'Industri Pangan',
    desc: 'Patahan butir bersih hasil pemisahan alami untuk bahan baku tepung beras, bihun, bubur, dan aneka olahan makanan.',
  },
  {
    name: 'Menir Beras',
    tag: 'Olahan & Pakan',
    desc: 'Pecahan butir halus bermutu seragam untuk industri pengolahan pangan, fermentasi, maupun campuran pakan ternak.',
  },
  {
    name: 'Bekatul / Katul Halus',
    tag: 'Nutrisi Agribisnis',
    desc: 'Lapisan kulit ari padi segar kaya serat dan vitamin alami bagi usaha peternakan konsentrat serta budidaya perikanan.',
  },
] as const;

const MILL_JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Seleksi Gabah Petani',
    desc: 'Gabah pilihan dari petani Banyuwangi diperiksa kesegaran dan kadar airnya sebelum disimpan.',
  },
  {
    step: '02',
    title: 'Pengeringan Terjaga',
    desc: 'Pengeringan merata dengan suhu terkontrol agar bulir tetap utuh, padat, dan tahan simpan.',
  },
  {
    step: '03',
    title: 'Pembersihan Menyeluruh',
    desc: 'Memisahkan sekam, pasir halus, serta butir kusam hingga hanya butir bernas terbaik yang lolos.',
  },
  {
    step: '04',
    title: 'Pemolesan Air Murni',
    desc: 'Butiran dipoles lembut dengan embun air bersih agar bening berkilau alami tanpa pemutih.',
  },
  {
    step: '05',
    title: 'Pengemasan Segel Kilang',
    desc: 'Ditimbang akurat dan disegel rapat dalam kemasan 5kg hingga 25kg, siap dikirim ke mitra.',
  },
] as const;

const HORECA_SHOWCASE = [
  {
    badge: 'Cap Betet Super Kepala',
    skuValue: 'Cap Betet Super Kepala',
    dish: 'Sego Tempong Harian',
    desc: 'Butir pulen lembut dan tahan hangat sepanjang jam buka, berpadu serasi dengan sambal tempong khas Banyuwangi.',
  },
  {
    badge: 'Pulau Pandan',
    skuValue: 'Pulau Pandan (Beras Punel)',
    dish: 'Pecel Pitik Kenduri',
    desc: 'Wangi pandan alami mengangkat gurihnya parutan kelapa muda dan ayam kampung panggang untuk sajian adat maupun kafe.',
  },
  {
    badge: 'Cap Putri Thailand',
    skuValue: 'Cap Putri Thailand (Super Premium)',
    dish: 'Nasi Tumpeng Kuning',
    desc: 'Kadar patah rendah dan kilau alami menjaga bentuk kerucut tumpeng kokoh, pulen, dan rapi saat dipotong.',
  },
  {
    badge: 'Sri Arum',
    skuValue: 'Sri Arum (Premium Punel)',
    dish: 'Nasi Goreng & Katering',
    desc: 'Tekstur butir mantap dan tidak mudah lembek saat diolah di wajan suhu tinggi atau dikemas dalam boks katering.',
  },
] as const;

const PARTNER_SEGMENTS = [
  {
    tag: 'SEGMEN 01',
    title: 'Hotel, Restoran & Kafe',
    desc: 'Kualitas nasi konsisten dari pagi hingga malam untuk dapur buffet, rumah makan khas daerah, dan jasa katering harian.',
  },
  {
    tag: 'SEGMEN 02',
    title: 'Supermarket & Toko Beras',
    desc: 'Kemasan ritel 5kg dan 10kg bercetak rapi dan tersegel pabrik, siap langsung dipajang di rak ritel modern maupun toko sembako.',
  },
  {
    tag: 'SEGMEN 03',
    title: 'Distributor & Agen Regional',
    desc: 'Dukungan kontrak muat rutin dengan armada 5 hingga 25 ton langsung dari pabrik Srono untuk pasar Jawa Timur hingga Bali.',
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
    a: 'Armada kami melayani pengiriman langsung dari Desa Wonosobo, Srono ke seluruh area Banyuwangi, Jember, Situbondo, Surabaya, Malang, dan berbagai kota di Jawa Timur hingga Denpasar serta seluruh wilayah Bali.',
  },
  {
    q: 'Bagaimana cara mengajukan sampel atau menjadi agen resmi?',
    a: 'Anda cukup mengisi formulir penawaran grosir di bawah atau menghubungi tim penjualan B2B kami melalui WhatsApp (+62 818-334-998) maupun telepon kantor (0333) 631858 dengan menyertakan nama usaha, kota tujuan, dan perkiraan kebutuhan tonase bulanan.',
  },
] as const;

const FLEET_TIERS = [
  { label: '1 Ton Pickup', desc: 'HORECA Lokal' },
  { label: '5 Ton Engkel', desc: 'Antar Kota' },
  { label: '12 Ton CDD Long', desc: 'Jatim & Bali' },
  { label: '25 Ton Tronton', desc: 'Distributor Besar' },
] as const;

function TasteMeter({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-[#535A53] font-medium">{label}</span>
      <div className="flex items-center gap-1" aria-label={`${label}: ${score} dari 5`}>
        {[1, 2, 3, 4, 5].map((dot) => (
          <span
            key={dot}
            className={`w-2 h-2 rounded-full ${
              dot <= score ? 'bg-[#0E2F24]' : 'bg-[#D6CFC2]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const { images } = useBrandImages();
  const [scrolled, setScrolled] = useState(false);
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    setNotes(`Mohon informasi harga dan stok ${byproductName} serta jadwal muat.`);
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
    { id: 'tentang-kami', label: 'Tentang' },
    { id: 'koleksi-beras', label: 'Koleksi' },
    { id: 'kualitas-proses', label: 'Proses' },
    { id: 'inspirasi-dapur', label: 'Kuliner' },
    { id: 'faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#171C19] font-sans antialiased selection:bg-[#0E2F24] selection:text-[#FAF8F3]">
      {/* 1. Scroll-Reactive Floating Corporate Navigation */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#F6F3EC]/95 backdrop-blur-md text-[#171C19] border-b border-[#171C19]/10 shadow-sm'
            : 'bg-gradient-to-b from-[#091F18]/80 via-[#091F18]/40 to-transparent text-white border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 text-left shrink-0"
          >
            {/* Seamless Cream Botanical Medallion (Zero Harsh White Cutout) */}
            <div
              className={`w-10 h-10 rounded-full p-1 flex items-center justify-center overflow-hidden transition-colors shrink-0 ${
                scrolled
                  ? 'bg-[#FAF7F0] ring-1 ring-[#B8862E]/30'
                  : 'bg-[#F6F3EC] ring-1 ring-[#D4A24C]/50'
              }`}
            >
              <img
                src={images.logoCrest}
                alt="Logo PP Bumi Mas Beras Busur"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                }}
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>
            <div>
              <span
                className={`block font-serif text-lg font-semibold tracking-tight leading-none ${
                  scrolled ? 'text-[#0E2F24]' : 'text-[#FAF8F3]'
                }`}
              >
                PP Bumi Mas
              </span>
              <span
                className={`block text-[10px] font-bold uppercase tracking-[0.2em] mt-1 ${
                  scrolled ? 'text-[#B8862E]' : 'text-[#E4BC6E]'
                }`}
              >
                Beras Busur · Banyuwangi
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-8" aria-label="Navigasi utama">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className={`text-sm font-medium tracking-wide transition-colors ${
                  scrolled
                    ? 'text-[#535A53] hover:text-[#0E2F24]'
                    : 'text-[#FAF8F3]/90 hover:text-[#E4BC6E]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className={`px-5 py-2.5 rounded-full text-xs font-bold tracking-wide transition-all click-squish shadow-sm ${
                scrolled
                  ? 'bg-[#0E2F24] hover:bg-[#164234] text-[#FAF8F3]'
                  : 'bg-[#D4A24C] hover:bg-[#E0B15D] text-[#091F18]'
              }`}
            >
              Pesan Grosir
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className={`lg:hidden p-2 rounded-full border transition-colors ${
                scrolled
                  ? 'border-[#171C19]/15 bg-white/80 text-[#171C19]'
                  : 'border-white/25 bg-[#091F18]/40 text-white'
              }`}
              aria-label="Toggle menu navigasi"
            >
              {mobileNavOpen ? <Lucide.X className="w-4 h-4" /> : <Lucide.Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-[#FAF8F3] text-[#171C19] border-b border-[#171C19]/10 px-4 py-4 space-y-1 shadow-lg">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="block w-full text-left px-4 py-2.5 rounded-lg text-sm font-semibold text-[#171C19] hover:bg-[#EFEAE0]"
              >
                {link.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 2. Full-Bleed Cinematic Editorial Hero */}
      <section className="relative min-h-[88vh] flex items-end pt-28 pb-12 sm:pb-16 overflow-hidden bg-[#091F18]">
        <img
          src={images.heroIjenHarvest}
          alt="Hamparan Sawah Subur Lereng Gunung Ijen Banyuwangi"
          onError={(e) => {
            if (e.currentTarget.dataset.fallbackApplied) return;
            e.currentTarget.dataset.fallbackApplied = '1';
            e.currentTarget.src = DEFAULT_BRAND_IMAGES.heroIjenHarvest;
          }}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Multi-stop Warm Gradient Scrims so right-hand rice bowl & mountains stay vivid */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#091F18]/90 via-[#091F18]/55 to-[#091F18]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091F18]/90 via-[#091F18]/25 to-transparent" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#E4BC6E]">
              Warisan Kilang Banyuwangi • Sejak 40+ Tahun
            </p>

            <h1 className="font-serif text-4xl sm:text-6xl lg:text-[64px] font-medium text-[#FAF8F3] leading-[1.06] tracking-tight">
              Kemurnian Panen{' '}
              <span className="italic text-[#E4BC6E] font-normal">Lereng Ijen,</span> Pulen di
              Setiap Meja.
            </h1>

            <p className="text-base sm:text-lg text-[#E6E2D8] leading-relaxed max-w-xl">
              Beras Busur dari PP Bumi Mas — 100% alami bebas pemutih, pewangi, dan pengawet,
              dipercaya keluarga, ritel modern, serta dapur HORECA di Jawa Timur hingga Bali.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('pesan-grosir')}
                className="h-12 px-7 rounded-full bg-[#D4A24C] hover:bg-[#E0B15D] text-[#091F18] font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-md click-squish"
              >
                <span>Minta Penawaran Grosir</span>
                <Lucide.ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('koleksi-beras')}
                className="h-12 px-7 rounded-full border border-white/40 bg-[#091F18]/30 hover:bg-white/15 backdrop-blur-sm text-[#FAF8F3] font-semibold text-sm transition-colors flex items-center justify-center"
              >
                Jelajahi Koleksi
              </button>
            </div>
          </div>

          {/* Architectural Bottom Hairline Heritage Strip */}
          <div className="mt-14 pt-6 border-t border-white/20 grid grid-cols-2 lg:grid-cols-4 gap-6 text-[#FAF8F3]">
            <div>
              <p className="font-serif text-xl sm:text-2xl font-medium text-[#E4BC6E]">40+ Tahun</p>
              <p className="text-xs text-[#D5D1C5] mt-0.5">Pengalaman Penggilingan</p>
            </div>
            <div>
              <p className="font-serif text-xl sm:text-2xl font-medium text-[#E4BC6E]">
                100% Bebas 3P
              </p>
              <p className="text-xs text-[#D5D1C5] mt-0.5">Tanpa Pemutih &amp; Pengawet</p>
            </div>
            <div>
              <p className="font-serif text-xl sm:text-2xl font-medium text-[#E4BC6E]">
                Srono, Banyuwangi
              </p>
              <p className="text-xs text-[#D5D1C5] mt-0.5">Pengiriman Langsung Pabrik</p>
            </div>
            <div>
              <p className="font-serif text-xl sm:text-2xl font-medium text-[#E4BC6E]">1 – 25 Ton</p>
              <p className="text-xs text-[#D5D1C5] mt-0.5">Armada Jawa Timur &amp; Bali</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Editorial Manifesto & Heritage Story */}
      <section id="tentang-kami" className="bg-[#F6F3EC] py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-20">
          {/* Top 12-Col Asymmetric Manifesto (Zero Card Clutter) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
                FILOSOFI KAMI
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#171C19] leading-[1.15] tracking-tight">
                Kejujuran Rasa Dimulai dari Gabah Terbaik.
              </h2>
              <p className="text-base text-[#535A53] leading-relaxed">
                Lebih dari empat dekade menjaga mutu padi Banyuwangi. Tanpa bahan tambahan kimia,
                hanya pengawasan cermat di setiap tahap pengolahan.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
              {MANIFESTO_POINTS.map((pt) => (
                <div key={pt.num} className="border-t border-[#171C19]/15 pt-5 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold tracking-widest text-[#B8862E]">
                      {pt.num}
                    </span>
                    <h3 className="font-serif text-xl font-medium text-[#171C19]">{pt.title}</h3>
                  </div>
                  <p className="text-sm text-[#535A53] leading-relaxed">{pt.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom 12-Col Visual Heritage Spread (Uncropped Photo + Seamless Mascot Illustration Card) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 relative overflow-hidden rounded-2xl shadow-lg bg-[#EFEAE0]">
              <img
                src={images.horecaKilang}
                alt="Sajian Sego Tempong Pulen Alami Beras Busur PP Bumi Mas"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_BRAND_IMAGES.horecaKilang;
                }}
                className="w-full h-full min-h-[290px] sm:min-h-[380px] object-cover"
              />
              <span className="absolute bottom-4 left-4 px-3.5 py-1.5 rounded-full bg-[#091F18]/80 backdrop-blur-sm text-[#FAF8F3] text-xs font-medium tracking-wide">
                Sajian Sego Tempong • Banyuwangi
              </span>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#EFEAE0] border border-[#171C19]/10 p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#FAF8F3] p-2 shrink-0 flex items-center justify-center border border-[#B8862E]/20">
                  <img
                    src={images.siBusurMascot}
                    alt="Maskot Si Busur PP Bumi Mas"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = DEFAULT_BRAND_IMAGES.siBusurMascot;
                    }}
                    className="w-full h-full object-contain mix-blend-multiply"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#B8862E]">
                    EMBLEM KEASLIAN
                  </p>
                  <h3 className="font-serif text-2xl font-medium text-[#171C19] mt-1">
                    Si Busur dari Srono
                  </h3>
                  <p className="text-xs text-[#535A53] mt-1">
                    Simbol ketepatan timbangan &amp; kemurnian hasil bumi Banyuwangi.
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#535A53] leading-relaxed">
                Berbasis di Desa Wonosobo, Kecamatan Srono, PP Bumi Mas mengelola seluruh rantai
                penggilingan secara mandiri tanpa gudang perantara yang panjang—menjaga kesegaran
                aroma dan kepulenan beras hingga tiba di dapur Anda.
              </p>

              <blockquote className="border-t border-[#171C19]/15 pt-5">
                <p className="font-serif italic text-base text-[#171C19] leading-relaxed">
                  &ldquo;Tekstur nasi tetap pulen seragam dari pagi hingga malam, baik untuk Sego
                  Tempong harian maupun pesanan katering ratusan porsi.&rdquo;
                </p>
                <footer className="text-xs font-semibold text-[#0E2F24] mt-2">
                  — Mitra Dapur Kuliner Banyuwangi–Denpasar
                </footer>
              </blockquote>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Signature Product Gallery & Taste Profiles */}
      <section
        id="koleksi-beras"
        className="bg-[#FAF8F3] border-t border-b border-[#171C19]/10 py-20 sm:py-24 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
                KOLEKSI BERAS BUSUR
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#171C19] leading-tight">
                Empat Karakter Beras Pilihan Kilang
              </h2>
            </div>

            {/* Segment Filter Pills */}
            <div className="inline-flex items-center p-1 rounded-full bg-[#EFEAE0] border border-[#171C19]/10 w-fit">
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
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                    catalogSegment === tab.id
                      ? 'bg-[#0E2F24] text-[#FAF8F3] shadow-sm'
                      : 'text-[#535A53] hover:text-[#171C19]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Uncropped 4:3 Studio Packaging Diptych */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <figure className="space-y-3 group">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#EFEAE0] border border-[#171C19]/10">
                <img
                  src={images.packPremium}
                  alt="Kemasan Karung Woven Lini Ritel dan Super Premium PP Bumi Mas"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packPremium;
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <figcaption className="flex items-center justify-between gap-3 px-1">
                <span className="font-serif text-lg font-medium text-[#171C19]">
                  Lini Ritel &amp; Super Premium
                </span>
                <span className="text-xs font-semibold tracking-wider text-[#535A53] uppercase">
                  5kg · 10kg · 25kg
                </span>
              </figcaption>
            </figure>

            <figure className="space-y-3 group">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#EFEAE0] border border-[#171C19]/10">
                <img
                  src={images.packHoreca}
                  alt="Kemasan Beras Premium dan Beras HORECA Spesial Catering & Restoran"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_BRAND_IMAGES.packHoreca;
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <figcaption className="flex items-center justify-between gap-3 px-1">
                <span className="font-serif text-lg font-medium text-[#171C19]">
                  Lini Katering, Restoran &amp; Agen
                </span>
                <span className="text-xs font-semibold tracking-wider text-[#535A53] uppercase">
                  10kg · 20kg · 25kg
                </span>
              </figcaption>
            </figure>
          </div>

          {/* 4-SKU Architectural Catalog Grid with Taste Profile Meters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleCatalog.map((item) => (
              <article
                key={item.name}
                className="rounded-2xl bg-[#F6F3EC] border border-[#171C19]/10 p-6 flex flex-col justify-between gap-6 hover:border-[#B8862E]/60 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#B8862E]">
                      {item.code} · {item.grade}
                    </span>
                    <span className="text-[11px] font-semibold text-[#535A53]">{item.packs}</span>
                  </div>

                  <div>
                    <h3 className="font-serif text-2xl font-medium text-[#171C19] leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#0E2F24] mt-1">{item.tagline}</p>
                  </div>

                  <p className="text-sm text-[#535A53] leading-relaxed">{item.description}</p>

                  {/* 5-Dot Visual Taste Profile Meters */}
                  <div className="pt-4 border-t border-[#171C19]/10 space-y-2">
                    <TasteMeter label="Kepulenan" score={item.fluffiness} />
                    <TasteMeter label="Aroma Alami" score={item.aroma} />
                    <TasteMeter label="Butir Utuh" score={item.wholeGrain} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectSkuForRfq(item.skuValue)}
                  className={`w-full h-11 rounded-full font-semibold text-xs tracking-wide transition-colors flex items-center justify-center gap-2 click-squish ${
                    item.featured
                      ? 'bg-[#0E2F24] hover:bg-[#164234] text-[#FAF8F3]'
                      : 'bg-white hover:bg-[#EFEAE0] border border-[#171C19]/15 text-[#171C19]'
                  }`}
                >
                  <span>Minta Harga Grosir</span>
                  <Lucide.ArrowRight className="w-3.5 h-3.5" />
                </button>
              </article>
            ))}
          </div>

          {/* Architectural Hasil Samping Ledger (No Bulky Cards) */}
          <div className="pt-4 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
                  HASIL SAMPING PENGOLAHAN
                </p>
                <h3 className="font-serif text-2xl font-medium text-[#171C19] mt-1">
                  Pasokan Bahan Baku Industri Pangan &amp; Agribisnis
                </h3>
              </div>
              <span className="text-xs text-[#535A53]">Tersedia curah maupun karungan</span>
            </div>

            <div className="divide-y divide-[#171C19]/10 border-t border-b border-[#171C19]/15">
              {BYPRODUCTS.map((bp) => (
                <div
                  key={bp.name}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center"
                >
                  <div className="md:col-span-3 flex items-center justify-between md:block">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8862E] block">
                      {bp.tag}
                    </span>
                    <h4 className="font-serif text-lg font-medium text-[#171C19] mt-0.5">
                      {bp.name}
                    </h4>
                  </div>
                  <p className="md:col-span-7 text-sm text-[#535A53] leading-relaxed">{bp.desc}</p>
                  <div className="md:col-span-2 md:text-right">
                    <button
                      type="button"
                      onClick={() => handleSelectByproductForRfq(bp.name)}
                      className="text-xs font-bold text-[#0E2F24] hover:text-[#B8862E] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Tanya Stok</span>
                      <Lucide.ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Dark Botanical Forest Process Chapter */}
      <section
        id="kualitas-proses"
        className="bg-[#0E2F24] text-[#FAF8F3] py-20 sm:py-24 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E4BC6E]">
                STANDAR MUTU KILANG SRONO
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#FAF8F3] leading-tight">
                Dari Panen Petani ke Karung Segel dalam 5 Tahap Alami
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E4BC6E]/40 bg-[#091F18]/50 text-[#E4BC6E] text-xs font-semibold w-fit">
              <Lucide.CheckCircle2 className="w-4 h-4" />
              100% Tanpa Pemutih, Pewangi &amp; Pengawet
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border-t border-white/15">
            {MILL_JOURNEY_STEPS.map((st, idx) => (
              <div
                key={st.step}
                className={`py-7 lg:py-8 ${
                  idx > 0 ? 'lg:pl-6 lg:border-l lg:border-white/15' : ''
                } ${idx < MILL_JOURNEY_STEPS.length - 1 ? 'lg:pr-6 border-b sm:border-b-0 border-white/15' : ''} space-y-3`}
              >
                <span className="font-serif text-2xl font-medium text-[#D4A24C] block">
                  {st.step}
                </span>
                <h3 className="font-serif text-xl font-medium text-[#FAF8F3]">{st.title}</h3>
                <p className="text-sm text-[#C7D3CC] leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>

          {/* Minimalist Gold-Check Guarantee Bar */}
          <div className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-[#E6E2D8]">
            {[
              '0% Pemutih Kimia',
              '0% Pewangi Sintetis',
              '0% Pengawet',
              'Standar Mutu Pangan & SNI',
              'Timbangan Jujur & Akurat',
            ].map((badge) => (
              <span key={badge} className="inline-flex items-center gap-2 font-medium">
                <Lucide.Check className="w-4 h-4 text-[#D4A24C] shrink-0" />
                <span>{badge}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Inspirasi Kuliner Nusantara & Segmen Mitra */}
      <section id="inspirasi-dapur" className="bg-[#F6F3EC] py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-16">
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
                  INSPIRASI KULINER NUSANTARA
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#171C19]">
                  Padanan Menu &amp; Sajian Dapur Profesional
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#535A53] uppercase tracking-wider">
                Rekomendasi Restoran &amp; Katering
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {HORECA_SHOWCASE.map((card) => (
                <div
                  key={card.dish}
                  className="bg-[#FAF8F3] border border-[#171C19]/10 border-t-2 border-t-[#D4A24C] rounded-b-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0E2F24] block">
                      {card.badge}
                    </span>
                    <h3 className="font-serif text-xl font-medium text-[#171C19]">{card.dish}</h3>
                    <p className="text-sm text-[#535A53] leading-relaxed">{card.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectSkuForRfq(card.skuValue)}
                    className="text-left text-xs font-bold text-[#0E2F24] hover:text-[#B8862E] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Pilih Varian Ini</span>
                    <Lucide.ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Typographic Partner Segments Strip (Zero Box Clutter) */}
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
                JARINGAN MITRA KAMI
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#171C19] mt-1">
                Melayani Berbagai Skala Usaha di Jawa Timur &amp; Bali
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {PARTNER_SEGMENTS.map((seg) => (
                <div key={seg.title} className="border-t-2 border-[#0E2F24] pt-5 space-y-2">
                  <span className="text-[11px] font-bold tracking-[0.16em] text-[#B8862E]">
                    {seg.tag}
                  </span>
                  <h4 className="font-serif text-xl font-medium text-[#171C19]">{seg.title}</h4>
                  <p className="text-sm text-[#535A53] leading-relaxed">{seg.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Split Editorial FAQ */}
      <section
        id="faq"
        className="bg-[#EFEAE0] border-t border-b border-[#171C19]/10 py-20 sm:py-24 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8862E]">
              PERTANYAAN UMUM
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#171C19] leading-tight">
              Informasi Produk, Kemasan &amp; Kemitraan
            </h2>
            <p className="text-sm text-[#535A53] leading-relaxed">
              Masih memiliki pertanyaan mengenai kontrak suplai, ukuran karung, atau pengantaran?
            </p>
            <button
              type="button"
              onClick={() => scrollToSection('pesan-grosir')}
              className="text-xs font-bold text-[#0E2F24] hover:text-[#B8862E] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Tanya langsung ke tim kami</span>
              <Lucide.ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#171C19]/15 border-t border-b border-[#171C19]/15">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full py-5 text-left flex items-center justify-between gap-4 group"
                  >
                    <span className="font-serif text-lg sm:text-xl font-medium text-[#171C19] group-hover:text-[#0E2F24] transition-colors">
                      {item.q}
                    </span>
                    <span className="w-7 h-7 rounded-full border border-[#171C19]/20 flex items-center justify-center text-[#171C19] shrink-0">
                      {isOpen ? (
                        <Lucide.Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Lucide.Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-sm text-[#535A53] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Unified Architectural B2B Inquiry Split */}
      <section id="pesan-grosir" className="bg-[#F6F3EC] py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-2xl overflow-hidden shadow-xl border border-[#171C19]/10 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Deep Forest Contact & Clickable Armada Selector */}
          <div className="lg:col-span-5 bg-[#0E2F24] text-[#FAF8F3] p-7 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E4BC6E]">
                KILANG WONOSOBO • SRONO
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#FAF8F3] leading-tight">
                Hubungi Tim Penjualan PP Bumi Mas
              </h2>
              <p className="text-sm text-[#C7D3CC] leading-relaxed">
                Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Kabupaten Banyuwangi, Jawa Timur
              </p>

              <div className="pt-4 border-t border-white/15 space-y-2.5 text-sm">
                <p className="font-semibold text-[#E4BC6E] flex items-center gap-2.5">
                  <Lucide.MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp B2B: +62 818-334-998</span>
                </p>
                <p className="text-[#E6E2D8] flex items-center gap-2.5">
                  <Lucide.Phone className="w-4 h-4 text-[#D4A24C] shrink-0" />
                  <span>Telepon Kantor: (0333) 631858</span>
                </p>
                <p className="text-[#C7D3CC] flex items-center gap-2.5">
                  <Lucide.Clock className="w-4 h-4 text-[#D4A24C] shrink-0" />
                  <span>Senin – Sabtu • 08:00 – 17:00 WIB</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E4BC6E]">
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
                      className={`text-left rounded-xl border px-3.5 py-3 transition-all ${
                        active
                          ? 'bg-[#D4A24C] border-[#D4A24C] text-[#091F18] shadow-sm'
                          : 'bg-[#091F18]/40 border-white/15 text-[#FAF8F3] hover:border-[#D4A24C]/50'
                      }`}
                    >
                      <span className="block text-sm font-bold">{fleet.label}</span>
                      <span
                        className={`block text-xs mt-0.5 ${
                          active ? 'text-[#091F18]/80 font-medium' : 'text-[#C7D3CC]'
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

          {/* Right: Elevated WhatsApp B2B Quotation Form */}
          <form
            onSubmit={handleSubmitWhatsAppRfq}
            className="lg:col-span-7 bg-white p-7 sm:p-10 space-y-5"
          >
            <div>
              <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#171C19]">
                Minta Penawaran Harga Grosir &amp; Kontrak Muat
              </h3>
              <p className="text-sm text-[#535A53] mt-1">
                Lengkapi rincian berikut untuk terhubung langsung dengan tim penjualan kami melalui
                WhatsApp.
              </p>
            </div>

            {rfqFeedback && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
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
                <label className="text-xs font-bold text-[#171C19] block mb-1.5">
                  Nama / Perusahaan / Restoran
                </label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Contoh: Resto Tempong / PT Distributor Makmur"
                  className="w-full h-11 px-3.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg text-sm font-medium text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#171C19] block mb-1.5">Kota Tujuan</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Banyuwangi / Denpasar / Surabaya"
                  className="w-full h-11 px-3.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg text-sm font-medium text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#171C19] block mb-1.5">
                  No. WhatsApp Pemohon
                </label>
                <input
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full h-11 px-3.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg font-mono text-sm font-medium text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#171C19] block mb-1.5">
                  Pilihan Beras Busur
                </label>
                <select
                  value={selectedSku}
                  onChange={(e) => setSelectedSku(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg text-sm font-semibold text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24]"
                >
                  {SKU_OPTIONS.map((sku) => (
                    <option key={sku} value={sku}>
                      {sku}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#171C19] block mb-1.5">
                  Estimasi Tonase
                </label>
                <select
                  value={tonnage}
                  onChange={(e) => setTonnage(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg text-sm font-semibold text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24]"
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
              <label className="text-xs font-bold text-[#171C19] block mb-1.5">
                Catatan Kemasan &amp; Jadwal Pengiriman
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Sebutkan ukuran kemasan (5kg/10kg/20kg/25kg), kebutuhan sampel, atau hasil samping..."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#171C19]/15 rounded-lg text-sm font-medium text-[#171C19] focus:outline-none focus:ring-2 focus:ring-[#0E2F24]/15 focus:border-[#0E2F24] focus:bg-white transition-colors"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-full bg-[#0E2F24] hover:bg-[#164234] text-[#FAF8F3] font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 click-squish"
            >
              <Lucide.Send className="w-4 h-4" />
              <span>Kirim Permintaan via WhatsApp</span>
            </button>
          </form>
        </div>
      </section>

      {/* 9. Obsidian-Forest Corporate Footer with Discreet Staff Portal Link */}
      <footer className="bg-[#091F18] text-[#FAF8F3] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#F6F3EC] p-1 ring-1 ring-[#D4A24C]/40 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={images.logoCrest}
                    alt="Logo PP Bumi Mas"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = DEFAULT_BRAND_IMAGES.logoCrest;
                    }}
                    className="w-full h-full object-contain mix-blend-multiply"
                  />
                </div>
                <div>
                  <p className="font-serif text-xl font-medium text-[#FAF8F3]">PP Bumi Mas</p>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E4BC6E]">
                    Beras Busur • Banyuwangi
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#C7D3CC] leading-relaxed max-w-sm">
                Produsen dan distributor beras alami bebas 3P di Banyuwangi, Jawa Timur. Menjaga
                kemurnian rasa nasi Indonesia selama lebih dari 40 tahun.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E4BC6E]">
                Navigasi
              </p>
              <ul className="space-y-2 text-sm text-[#D5D1C5]">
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

            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E4BC6E]">
                Kantor &amp; Pabrik Srono
              </p>
              <div className="space-y-1.5 text-sm text-[#C7D3CC]">
                <p>Komis RT 01/RW 03, Desa Wonosobo, Kec. Srono, Banyuwangi, Jawa Timur</p>
                <p>WhatsApp Penjualan: +62 818-334-998</p>
                <p>Telepon Kantor: (0333) 631858</p>
                <p>Instagram: @berasbusur.id</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9AA8A0]">
            <p>© {new Date().getFullYear()} PP Bumi Mas • Beras Busur Banyuwangi.</p>
            <button
              type="button"
              onClick={onGetStarted}
              className="text-[#9AA8A0] hover:text-[#FAF8F3] transition-colors inline-flex items-center gap-1"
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
