import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { API_BASE } from './config';

export interface BrandImageAssets {
  logoCrest: string;
  siBusurMascot: string;
  heroIjenHarvest: string;
  packPremium: string;
  packHoreca: string;
  horecaKilang: string;
}

export const DEFAULT_BRAND_IMAGES: BrandImageAssets = {
  logoCrest: '/images/logo-crest.png',
  siBusurMascot: '/images/si-busur-mascot.png',
  heroIjenHarvest: '/images/hero-ijen-harvest.jpg',
  packPremium: '/images/pack-premium.jpg',
  packHoreca: '/images/pack-horeca.jpg',
  horecaKilang: '/images/horeca-kilang.jpg',
};

export interface BrandImageSlotMeta {
  key: keyof BrandImageAssets;
  label: string;
  locations: string;
  recommended: string;
  preserveTransparency: boolean;
}

export const BRAND_IMAGE_SLOTS: BrandImageSlotMeta[] = [
  {
    key: 'logoCrest',
    label: 'Logo Utama (Crest)',
    locations: 'Navbar, Login Staf, Sidebar ERP & Favicon',
    recommended: '1:1 PNG transparan (maks 512px)',
    preserveTransparency: true,
  },
  {
    key: 'siBusurMascot',
    label: 'Maskot "Si Busur"',
    locations: 'Kartu Hero Beranda & Blok Jaminan Mutu Kilang',
    recommended: '1:1 PNG transparan (maks 512px)',
    preserveTransparency: true,
  },
  {
    key: 'heroIjenHarvest',
    label: 'Foto Hero Panen Ijen',
    locations: 'Kartu Showcase Beranda Bagian Atas',
    recommended: '16:9 Foto Lanskap (maks 1280px)',
    preserveTransparency: false,
  },
  {
    key: 'packPremium',
    label: 'Kemasan Ritel & Super Premium',
    locations: 'Katalog Beras (Cap Putri Thailand & Pulau Pandan)',
    recommended: '16:9 Foto Produk (maks 1280px)',
    preserveTransparency: false,
  },
  {
    key: 'packHoreca',
    label: 'Kemasan Katering & HORECA',
    locations: 'Katalog Beras (Sri Arum & Cap Betet Super Kepala)',
    recommended: '16:9 Foto Produk (maks 1280px)',
    preserveTransparency: false,
  },
  {
    key: 'horecaKilang',
    label: 'Foto Kilang & Dapur HORECA',
    locations: 'Banner Fitur Standar Kilang & Dapur Nusantara',
    recommended: '16:9 Foto Lanskap (maks 1280px)',
    preserveTransparency: false,
  },
];

const STORAGE_KEY = 'riceflow_custom_images';

export function isValidImageSource(src: string): boolean {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//') && !/\s/.test(trimmed);
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export async function compressImageFile(
  file: File,
  preserveTransparency: boolean
): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('File yang dipilih bukan gambar raster yang valid (PNG/JPG/WebP/GIF).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file gambar terlalu besar (maksimal 5 MB).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak dapat dimuat oleh browser.'));
    image.src = dataUrl;
  });

  const maxDimension = preserveTransparency ? 512 : 1280;
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (!targetWidth || !targetHeight || targetWidth <= 0 || targetHeight <= 0) {
    throw new Error('Dimensi gambar tidak valid (0x0). Gunakan file PNG/JPG/WebP yang valid.');
  }

  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.max(1, Math.round((targetHeight * maxDimension) / targetWidth));
      targetWidth = maxDimension;
    } else {
      targetWidth = Math.max(1, Math.round((targetWidth * maxDimension) / targetHeight));
      targetHeight = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia untuk memproses gambar.');
  }

  if (!preserveTransparency) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpResult = canvas.toDataURL('image/webp', 0.85);
  if (webpResult.startsWith('data:image/webp')) {
    return webpResult;
  }

  return preserveTransparency
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', 0.82);
}

export type BrandSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface BrandImageContextType {
  images: BrandImageAssets;
  storageError: string | null;
  syncStatus: BrandSyncStatus;
  syncMessage: string | null;
  updateImage: (key: keyof BrandImageAssets, urlOrBase64: string) => boolean;
  resetImage: (key: keyof BrandImageAssets) => void;
  resetAllImages: () => void;
  importImagesJson: (rawJson: string) => { ok: boolean; message: string };
  syncToServer: (
    overrideImages?: BrandImageAssets
  ) => Promise<{ ok: boolean; message: string }>;
}

const BrandImageContext = createContext<BrandImageContextType>({
  images: DEFAULT_BRAND_IMAGES,
  storageError: null,
  syncStatus: 'idle',
  syncMessage: null,
  updateImage: () => false,
  resetImage: () => {},
  resetAllImages: () => {},
  importImagesJson: () => ({ ok: false, message: 'Provider belum siap.' }),
  syncToServer: async () => ({ ok: false, message: 'Provider belum siap.' }),
});

function sanitizeImagePartial(raw: unknown): Partial<BrandImageAssets> {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const result: Partial<BrandImageAssets> = {};
  (Object.keys(DEFAULT_BRAND_IMAGES) as Array<keyof BrandImageAssets>).forEach((key) => {
    const val = record[key];
    if (typeof val === 'string' && isValidImageSource(val)) {
      result[key] = val.trim();
    }
  });
  return result;
}

export const BrandImageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [images, setImages] = useState<BrandImageAssets>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_BRAND_IMAGES, ...sanitizeImagePartial(parsed) };
      }
    } catch (e) {
      console.error('Failed to load custom images from localStorage:', e);
    }
    return DEFAULT_BRAND_IMAGES;
  });

  const [storageError, setStorageError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<BrandSyncStatus>('idle');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const imagesRef = useRef<BrandImageAssets>(images);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Non-blocking sync from backend if server has saved brand images (preserving unsynced local custom overrides)
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/brand-images`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data !== 'object') return;
        const validServer = sanitizeImagePartial(data);
        if (Object.keys(validServer).length > 0) {
          setImages((prev) => {
            const merged = { ...prev };
            (Object.keys(validServer) as Array<keyof BrandImageAssets>).forEach((key) => {
              if (prev[key] === DEFAULT_BRAND_IMAGES[key] && validServer[key]) {
                merged[key] = validServer[key]!;
              }
            });
            return merged;
          });
        }
      })
      .catch(() => {
        // Offline or backend unavailable — keep local images silently
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
      setStorageError(null);
    } catch (e) {
      console.error('Failed to save images to localStorage:', e);
      setStorageError(
        'Kapasitas penyimpanan browser (localStorage) penuh. Gunakan gambar lebih kecil, URL eksternal, atau reset beberapa slot.'
      );
    }
  }, [images]);

  // Keep browser favicon synchronized with logoCrest
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.removeAttribute('type');
    link.href = isValidImageSource(images.logoCrest)
      ? images.logoCrest
      : DEFAULT_BRAND_IMAGES.logoCrest;
  }, [images.logoCrest]);

  const updateImage = useCallback(
    (key: keyof BrandImageAssets, urlOrBase64: string): boolean => {
      const cleaned = (urlOrBase64 || '').trim();
      if (!isValidImageSource(cleaned)) {
        return false;
      }
      const next = { ...imagesRef.current, [key]: cleaned };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error('Failed to save images to localStorage:', e);
        setStorageError(
          'Kapasitas penyimpanan browser (localStorage) penuh. Gunakan gambar lebih kecil, URL eksternal, atau reset beberapa slot.'
        );
        return false;
      }
      imagesRef.current = next;
      setImages(next);
      setStorageError(null);
      return true;
    },
    []
  );

  const resetImage = useCallback((key: keyof BrandImageAssets) => {
    setImages((prev) => ({ ...prev, [key]: DEFAULT_BRAND_IMAGES[key] }));
    setStorageError(null);
  }, []);

  const resetAllImages = useCallback(() => {
    setImages(DEFAULT_BRAND_IMAGES);
    setStorageError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }, []);

  const importImagesJson = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(rawJson);
        const sanitized = sanitizeImagePartial(parsed);
        const count = Object.keys(sanitized).length;
        if (count === 0) {
          return {
            ok: false,
            message: 'File JSON tidak memuat URL/data gambar yang valid untuk slot mana pun.',
          };
        }
        setImages((prev) => ({ ...prev, ...sanitized }));
        setStorageError(null);
        return {
          ok: true,
          message: `${count} konfigurasi gambar berhasil diimpor.`,
        };
      } catch {
        return {
          ok: false,
          message: 'Format JSON tidak valid. Pastikan file berasal dari ekspor Pengaturan Gambar.',
        };
      }
    },
    []
  );

  const syncToServer = useCallback(
    async (
      overrideImages?: BrandImageAssets
    ): Promise<{ ok: boolean; message: string }> => {
      const token = localStorage.getItem('jwt_token');
      if (!token) {
        const msg = 'Login sebagai Admin atau Manajer terlebih dahulu untuk menyinkronkan ke server.';
        setSyncStatus('error');
        setSyncMessage(msg);
        return { ok: false, message: msg };
      }

      setSyncStatus('syncing');
      setSyncMessage('Menyimpan konfigurasi gambar ke server...');

      try {
        const payloadImages = overrideImages || images;
        const res = await fetch(`${API_BASE}/api/brand-images`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ images: payloadImages }),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data?.success) {
          const msg = 'Pengaturan gambar berhasil disinkronkan ke server.';
          setSyncStatus('synced');
          setSyncMessage(msg);
          return { ok: true, message: msg };
        }

        const errMsg =
          res.status === 401 || res.status === 403
            ? 'Akses ditolak: hanya Admin atau Manajer yang dapat menyimpan ke server.'
            : data?.error || `Gagal menyimpan ke server (HTTP ${res.status}).`;
        setSyncStatus('error');
        setSyncMessage(errMsg);
        return { ok: false, message: errMsg };
      } catch {
        const msg = 'Server backend tidak terjangkau. Perubahan tetap tersimpan lokal di browser ini.';
        setSyncStatus('error');
        setSyncMessage(msg);
        return { ok: false, message: msg };
      }
    },
    [images]
  );

  return (
    <BrandImageContext.Provider
      value={{
        images,
        storageError,
        syncStatus,
        syncMessage,
        updateImage,
        resetImage,
        resetAllImages,
        importImagesJson,
        syncToServer,
      }}
    >
      {children}
    </BrandImageContext.Provider>
  );
};

export const useBrandImages = () => useContext(BrandImageContext);
