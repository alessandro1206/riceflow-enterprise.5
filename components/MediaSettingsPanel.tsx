import React, { useState, useEffect, useRef } from 'react';
import * as Lucide from 'lucide-react';
import {
  BRAND_IMAGE_SLOTS,
  BrandImageAssets,
  BrandImageSlotMeta,
  DEFAULT_BRAND_IMAGES,
  compressImageFile,
  isValidImageSource,
  useBrandImages,
} from '../BrandImageContext';

interface MediaSettingsPanelProps {
  mode?: 'page' | 'modal';
  onClose?: () => void;
  isAuthenticated?: boolean;
}

interface FeedbackState {
  type: 'success' | 'error' | 'info';
  text: string;
}

export default function MediaSettingsPanel({
  mode = 'page',
  onClose,
  isAuthenticated = false,
}: MediaSettingsPanelProps) {
  const {
    images,
    storageError,
    syncStatus,
    syncMessage,
    updateImage,
    resetImage,
    resetAllImages,
    importImagesJson,
    syncToServer,
  } = useBrandImages();

  const [urlDrafts, setUrlDrafts] = useState<Record<keyof BrandImageAssets, string>>(() => ({
    logoCrest: images.logoCrest.startsWith('data:') ? '' : images.logoCrest,
    siBusurMascot: images.siBusurMascot.startsWith('data:') ? '' : images.siBusurMascot,
    heroIjenHarvest: images.heroIjenHarvest.startsWith('data:') ? '' : images.heroIjenHarvest,
    packPremium: images.packPremium.startsWith('data:') ? '' : images.packPremium,
    packHoreca: images.packHoreca.startsWith('data:') ? '' : images.packHoreca,
    horecaKilang: images.horecaKilang.startsWith('data:') ? '' : images.horecaKilang,
  }));

  const [processingKey, setProcessingKey] = useState<keyof BrandImageAssets | null>(null);
  const [dragOverKey, setDragOverKey] = useState<keyof BrandImageAssets | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  // Sync URL draft inputs whenever context images change externally (e.g., reset or JSON import)
  useEffect(() => {
    setUrlDrafts({
      logoCrest: images.logoCrest.startsWith('data:') ? '' : images.logoCrest,
      siBusurMascot: images.siBusurMascot.startsWith('data:') ? '' : images.siBusurMascot,
      heroIjenHarvest: images.heroIjenHarvest.startsWith('data:') ? '' : images.heroIjenHarvest,
      packPremium: images.packPremium.startsWith('data:') ? '' : images.packPremium,
      packHoreca: images.packHoreca.startsWith('data:') ? '' : images.packHoreca,
      horecaKilang: images.horecaKilang.startsWith('data:') ? '' : images.horecaKilang,
    });
  }, [images]);

  const storageKb = Math.max(1, Math.round(JSON.stringify(images).length / 1024));
  const customizedCount = BRAND_IMAGE_SLOTS.filter(
    (slot) => images[slot.key] !== DEFAULT_BRAND_IMAGES[slot.key]
  ).length;

  const handleFileUpload = async (slot: BrandImageSlotMeta, file: File | undefined | null) => {
    if (!file) return;
    setProcessingKey(slot.key);
    setFeedback(null);
    try {
      const compressedDataUrl = await compressImageFile(file, slot.preserveTransparency);
      const ok = updateImage(slot.key, compressedDataUrl);
      if (ok) {
        setFeedback({
          type: 'success',
          text: `Gambar "${slot.label}" berhasil diperbarui dan dikompresi otomatis.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: `Gambar "${slot.label}" gagal disimpan (URL tidak valid atau kapasitas penyimpanan browser penuh).`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memproses file gambar.',
      });
    } finally {
      setProcessingKey(null);
    }
  };

  const handleApplyUrl = (slot: BrandImageSlotMeta) => {
    const raw = (urlDrafts[slot.key] || '').trim();
    if (!raw || !isValidImageSource(raw)) {
      setFeedback({
        type: 'error',
        text: `URL untuk "${slot.label}" harus diawali "/", "http://", atau "https://".`,
      });
      return;
    }
    updateImage(slot.key, raw);
    setFeedback({
      type: 'success',
      text: `URL gambar "${slot.label}" berhasil diterapkan.`,
    });
  };

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(images, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'pp-bumi-mas-images.json';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setFeedback({
        type: 'success',
        text: 'Konfigurasi gambar diekspor ke pp-bumi-mas-images.json.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal mengekspor file JSON.',
      });
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importImagesJson(text);
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal membaca file JSON yang dipilih.',
      });
    }
  };

  const handleServerSync = async () => {
    const res = await syncToServer();
    setFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleResetAllConfirmed = () => {
    resetAllImages();
    setConfirmResetAll(false);
    setFeedback({
      type: 'info',
      text: 'Seluruh 6 slot gambar telah dikembalikan ke bawaan PP Bumi Mas.',
    });
  };

  return (
    <div
      className={
        mode === 'modal'
          ? 'p-5 sm:p-6 space-y-5 bg-white text-slate-900'
          : 'space-y-6'
      }
    >
      {/* Header */}
      <div
        className={`rounded-lg border p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          mode === 'page'
            ? 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-slate-800'
            : 'bg-neutral-50 border-neutral-200'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 dark:bg-brand-900/40 dark:border-brand-700 dark:text-brand-300 text-[11px] font-bold">
              <Lucide.Image className="w-3.5 h-3.5" />
              Kustomisasi Mandiri
            </span>
            <span className="text-caption font-medium text-subtext-color dark:text-slate-400">
              {customizedCount} / {BRAND_IMAGE_SLOTS.length} slot dikustomisasi
            </span>
          </div>
          <h2 className="text-heading-2 font-bold text-slate-900 dark:text-white tracking-tight">
            Pengaturan Gambar &amp; Identitas Visual
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 max-w-2xl">
            Unggah foto kilang, logo, atau maskot sendiri (atau tempel URL). Perubahan langsung
            tampil di beranda website, halaman login, dan sidebar ERP serta tersimpan otomatis di
            browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleServerSync}
              disabled={syncStatus === 'syncing'}
              className="px-3.5 py-2 rounded-md bg-brand-800 hover:bg-brand-900 disabled:opacity-60 text-white text-caption-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              {syncStatus === 'syncing' ? (
                <Lucide.Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Lucide.CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>Simpan ke Server</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 rounded-md border border-neutral-border dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-caption-bold flex items-center gap-1.5 transition-colors"
          >
            <Lucide.Download className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
            <span>Ekspor JSON</span>
          </button>

          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="px-3 py-2 rounded-md border border-neutral-border dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-caption-bold flex items-center gap-1.5 transition-colors"
          >
            <Lucide.Upload className="w-3.5 h-3.5 text-brand-700 dark:text-brand-400" />
            <span>Impor JSON</span>
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonFile}
            className="hidden"
          />

          {!confirmResetAll ? (
            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="px-3 py-2 rounded-md border border-error-200 dark:border-error-800 bg-error-50 dark:bg-error-900/20 hover:bg-error-100 dark:hover:bg-error-900/40 text-error-700 dark:text-error-300 text-caption-bold flex items-center gap-1.5 transition-colors"
            >
              <Lucide.RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Semua</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-error-300 bg-error-50 dark:bg-error-900/30 px-2 py-1">
              <button
                type="button"
                onClick={handleResetAllConfirmed}
                className="px-2.5 py-1 rounded bg-error-600 hover:bg-error-700 text-white text-caption-bold"
              >
                Yakin Reset?
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-white/70 text-caption-bold"
              >
                Batal
              </button>
            </div>
          )}

          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengaturan gambar"
              className="p-2 rounded-md border border-neutral-border bg-white hover:bg-neutral-100 text-slate-600 transition-colors"
            >
              <Lucide.X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Storage & Status Banner */}
      <div className="space-y-2.5">
        <div
          className={`rounded-md border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-caption ${
            mode === 'page'
              ? 'bg-neutral-50 dark:bg-slate-900/70 border-neutral-200 dark:border-slate-800 text-subtext-color dark:text-slate-300'
              : 'bg-neutral-50 border-neutral-200 text-subtext-color'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lucide.HardDrive className="w-4 h-4 text-brand-700 dark:text-brand-400 shrink-0" />
            <span>
              Penggunaan penyimpanan lokal: <strong className="font-mono">{storageKb} KB</strong>{' '}
              (gambar dikompresi otomatis agar ringan).
            </span>
          </div>
          {!isAuthenticated && (
            <span className="text-[11px] font-medium text-slate-500">
              Tips: Masuk sebagai Admin/Manajer untuk sinkronisasi ke server pabrik.
            </span>
          )}
        </div>

        {storageError && (
          <div className="rounded-md border border-error-200 bg-error-50 dark:bg-error-900/30 dark:border-error-800 px-4 py-3 text-caption-bold text-error-700 dark:text-error-300 flex items-center gap-2">
            <Lucide.AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{storageError}</span>
          </div>
        )}

        {(feedback || syncMessage) && (
          <div
            className={`rounded-md border px-4 py-3 text-caption-bold flex items-center justify-between gap-2 ${
              (feedback?.type === 'error' || (!feedback && syncStatus === 'error'))
                ? 'border-error-200 bg-error-50 text-error-700 dark:bg-error-900/30 dark:border-error-800 dark:text-error-300'
                : feedback?.type === 'info'
                ? 'border-brand-200 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:border-brand-700 dark:text-brand-300'
                : 'border-success-200 bg-success-50 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Lucide.CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback ? feedback.text : syncMessage}</span>
            </div>
            {feedback && (
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-0.5 rounded hover:bg-black/5"
                aria-label="Tutup notifikasi"
              >
                <Lucide.X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 6 Editable Image Slot Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {BRAND_IMAGE_SLOTS.map((slot) => {
          const currentSrc = images[slot.key];
          const isCustom = currentSrc !== DEFAULT_BRAND_IMAGES[slot.key];
          const isBusy = processingKey === slot.key;
          const isDragActive = dragOverKey === slot.key;

          return (
            <div
              key={slot.key}
              className={`rounded-lg border p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm transition-colors ${
                mode === 'page'
                  ? 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-slate-800'
                  : 'bg-white border-neutral-200'
              }`}
            >
              <div className="space-y-3">
                {/* Slot Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
                      {slot.label}
                    </h3>
                    <p className="text-caption text-subtext-color dark:text-slate-400 mt-0.5">
                      {slot.locations}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${
                      isCustom
                        ? 'bg-warning-50 border-warning-300 text-warning-800 dark:bg-warning-900/30 dark:border-warning-700 dark:text-warning-300'
                        : 'bg-neutral-100 border-neutral-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isCustom ? 'Custom' : 'Default'}
                  </span>
                </div>

                {/* Interactive Preview Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverKey(slot.key);
                  }}
                  onDragLeave={() => setDragOverKey(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverKey(null);
                    const file = e.dataTransfer.files?.[0];
                    handleFileUpload(slot, file);
                  }}
                  className={`relative overflow-hidden rounded-md border-2 border-dashed transition-all ${
                    isDragActive
                      ? 'border-brand-600 bg-brand-50/70 ring-2 ring-brand-500/20'
                      : 'border-neutral-200 dark:border-slate-700'
                  } ${
                    slot.preserveTransparency
                      ? 'bg-brand-900/95 h-44 flex items-center justify-center p-4'
                      : 'bg-neutral-100 dark:bg-slate-800 h-44'
                  }`}
                >
                  <img
                    src={currentSrc}
                    alt={slot.label}
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = DEFAULT_BRAND_IMAGES[slot.key];
                    }}
                    className={
                      slot.preserveTransparency
                        ? 'max-h-36 max-w-full object-contain rounded'
                        : 'w-full h-full object-cover'
                    }
                  />
                  {isBusy && (
                    <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white gap-2 text-caption-bold">
                      <Lucide.Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengompresi...</span>
                    </div>
                  )}
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-medium backdrop-blur-sm">
                    {slot.recommended} • Tarik &amp; lepas file di sini
                  </span>
                </div>
              </div>

              {/* Controls: Upload + URL + Reset */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex-1 min-w-[170px] cursor-pointer px-3 py-2 rounded-md bg-brand-800 hover:bg-brand-900 text-white text-caption-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors">
                    <Lucide.Upload className="w-3.5 h-3.5" />
                    <span>{isBusy ? 'Memproses...' : 'Unggah dari Perangkat'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={isBusy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        handleFileUpload(slot, f);
                      }}
                      className="hidden"
                    />
                  </label>

                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        resetImage(slot.key);
                        setFeedback({
                          type: 'info',
                          text: `Gambar "${slot.label}" dikembalikan ke bawaan.`,
                        });
                      }}
                      className="px-3 py-2 rounded-md border border-neutral-border dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-caption-bold flex items-center gap-1.5 transition-colors"
                    >
                      <Lucide.RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Default</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={urlDrafts[slot.key] ?? ''}
                    onChange={(e) =>
                      setUrlDrafts((prev) => ({ ...prev, [slot.key]: e.target.value }))
                    }
                    placeholder={
                      currentSrc.startsWith('data:')
                        ? 'Data gambar terunggah (klik Unggah untuk ganti)'
                        : 'https://... atau /images/...'
                    }
                    className={`flex-1 min-w-0 h-9 px-3 rounded-md border text-caption focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 ${
                      mode === 'page'
                        ? 'bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                        : 'bg-neutral-50 border-neutral-200 text-slate-800'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyUrl(slot)}
                    className="h-9 px-3 rounded-md bg-brand-50 dark:bg-brand-900/40 hover:bg-brand-100 dark:hover:bg-brand-900/60 border border-brand-200 dark:border-brand-700 text-brand-800 dark:text-brand-300 text-caption-bold shrink-0 transition-colors"
                  >
                    Terapkan
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
