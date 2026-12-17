(() => {
  'use strict';

  const api = window.electronAPI || null;

  const state = {
    scaleWeight: 0,
    scaleStable: false,
    scaleConnected: false,
    liveFeedActive: false,
    currentSnapshotDataUrl: '',
    aiBusy: false,
  };

  const els = {
    electronBadge: document.getElementById('electron-badge'),
    scaleConnBadge: document.getElementById('scale-conn-badge'),
    scaleWeight: document.getElementById('scale-weight'),
    scaleUnit: document.getElementById('scale-unit'),
    scaleStability: document.getElementById('scale-stability'),
    scalePortInfo: document.getElementById('scale-port-info'),
    btnRetryScale: document.getElementById('btn-retry-scale'),
    inputGross: document.getElementById('input-gross'),
    inputTare: document.getElementById('input-tare'),
    inputNet: document.getElementById('input-net'),
    btnUseGross: document.getElementById('btn-use-gross'),
    btnUseTare: document.getElementById('btn-use-tare'),
    alprPlate: document.getElementById('alpr-plate'),
    alprStatus: document.getElementById('alpr-status'),
    btnRunAi: document.getElementById('btn-run-ai'),
    inputCamIp: document.getElementById('input-cam-ip'),
    inputCamPort: document.getElementById('input-cam-port'),
    inputLocalPhoto: document.getElementById('input-local-photo'),
    btnSnapshot: document.getElementById('btn-snapshot'),
    btnLiveToggle: document.getElementById('btn-live-toggle'),
    cameraPreview: document.getElementById('camera-preview'),
    cameraPlaceholder: document.getElementById('camera-placeholder'),
    inputCamUser: document.getElementById('input-cam-user'),
    inputCamPass: document.getElementById('input-cam-pass'),
    btnSaveCamAuth: document.getElementById('btn-save-cam-auth'),
    logList: document.getElementById('diagnostic-log-list'),
    btnClearLogs: document.getElementById('btn-clear-logs'),
  };

  const unsubscribers = [];

  function appendLog(message) {
    const li = document.createElement('li');
    const ts = new Date().toLocaleTimeString('id-ID', { hour12: false });
    li.textContent = `[${ts}] ${message}`;
    els.logList.prepend(li);
    while (els.logList.children.length > 80) {
      els.logList.removeChild(els.logList.lastChild);
    }
  }

  function setPill(el, text, variant) {
    el.textContent = text;
    el.className = `pill pill-${variant}`;
  }

  function updateAutoNet() {
    const gross = Number(els.inputGross.value);
    const tare = Number(els.inputTare.value);
    if (Number.isFinite(gross) && Number.isFinite(tare) && gross > 0 && tare >= 0 && gross >= tare) {
      els.inputNet.value = String(Number((gross - tare).toFixed(2)));
    }
  }

  function showPreviewImage(src) {
    els.cameraPreview.src = src;
    els.cameraPreview.classList.remove('hidden');
    els.cameraPlaceholder.classList.add('hidden');
  }

  function clearPreviewImage() {
    els.cameraPreview.removeAttribute('src');
    els.cameraPreview.classList.add('hidden');
    els.cameraPlaceholder.classList.remove('hidden');
  }

  function setLiveFeedUi(active) {
    state.liveFeedActive = active;
    els.btnLiveToggle.textContent = active ? 'Hentikan Live Feed' : 'Mulai Live Feed';
    els.btnLiveToggle.className = active ? 'btn btn-danger' : 'btn btn-outline';
  }

  function syncAiButtonState() {
    els.btnRunAi.disabled = !api || state.aiBusy || !state.currentSnapshotDataUrl;
  }

  function initElectronBridge() {
    if (!api) {
      setPill(els.electronBadge, 'Mode Browser (IPC Nonaktif)', 'warn');
      appendLog('Peringatan: window.electronAPI tidak tersedia. Jalankan melalui Electron.');
      syncAiButtonState();
      return;
    }

    setPill(els.electronBadge, 'Electron IPC Aktif', 'ok');
    appendLog('Aplikasi Weighbridge siap. Kredensial kamera default diambil dari .env.');

    unsubscribers.push(
      api.on('diagnostic-log', (msg) => {
        appendLog(String(msg || ''));
      }),
      api.on('scale-status', (payload) => {
        const connected = Boolean(payload && payload.connected);
        state.scaleConnected = connected;
        if (connected) {
          setPill(els.scaleConnBadge, `Timbangan: ${payload.port || 'Terhubung'}`, 'ok');
          els.scalePortInfo.textContent = `Port: ${payload.port || 'COM'} (Aktif)`;
          appendLog(`Timbangan CAS 200i terhubung di ${payload.port || 'serial port'}.`);
        } else {
          state.scaleStable = false;
          setPill(els.scaleConnBadge, 'Timbangan: Terputus', 'error');
          setPill(els.scaleStability, 'Terputus', 'error');
          const reason = (payload && payload.error) || 'Port belum terhubung';
          els.scalePortInfo.textContent = reason;
          appendLog(`Status timbangan: ${reason}`);
        }
      }),
      api.on('scale-data', (payload) => {
        if (!payload || typeof payload.weight !== 'number') return;
        state.scaleWeight = payload.weight;
        state.scaleStable = Boolean(payload.stable);
        state.scaleConnected = true;

        els.scaleWeight.textContent = payload.weight.toLocaleString('id-ID', {
          maximumFractionDigits: 2,
        });
        els.scaleUnit.textContent = payload.unit || 'KG';
        setPill(
          els.scaleStability,
          state.scaleStable ? 'STABIL' : 'TIDAK STABIL',
          state.scaleStable ? 'ok' : 'warn'
        );
        setPill(els.scaleConnBadge, 'Timbangan: Aktif', 'ok');
      }),
      api.on('live-feed-stopped', () => {
        setLiveFeedUi(false);
        if (!state.currentSnapshotDataUrl) {
          clearPreviewImage();
        }
        appendLog('RTSP live feed dihentikan.');
      }),
      api.on('live-feed-error', (errMsg) => {
        setLiveFeedUi(false);
        appendLog(`Error Live Feed: ${errMsg}`);
      })
    );

    syncAiButtonState();
  }

  els.btnRetryScale.addEventListener('click', () => {
    if (!api) return;
    setPill(els.scaleConnBadge, 'Timbangan: Menghubungkan...', 'warn');
    api.retryScale();
  });

  els.btnUseGross.addEventListener('click', () => {
    if (state.scaleWeight <= 0) {
      appendLog('Berat timbangan saat ini 0 KG; tidak dapat mengisi Bruto.');
      return;
    }
    els.inputGross.value = String(state.scaleWeight);
    updateAutoNet();
    appendLog(`Bruto diisi dari timbangan: ${state.scaleWeight} KG`);
  });

  els.btnUseTare.addEventListener('click', () => {
    if (state.scaleWeight <= 0) {
      appendLog('Berat timbangan saat ini 0 KG; tidak dapat mengisi Tarra.');
      return;
    }
    els.inputTare.value = String(state.scaleWeight);
    updateAutoNet();
    appendLog(`Tarra diisi dari timbangan: ${state.scaleWeight} KG`);
  });

  els.inputGross.addEventListener('input', updateAutoNet);
  els.inputTare.addEventListener('input', updateAutoNet);

  els.btnSaveCamAuth.addEventListener('click', () => {
    if (!api) return;
    const user = els.inputCamUser.value.trim();
    const pass = els.inputCamPass.value;
    const host = els.inputCamIp.value.trim();
    if (!user || !pass) {
      appendLog('Username dan password kamera wajib diisi untuk menimpa kredensial .env.');
      return;
    }
    api.setCameraAuth({ user, pass, host });
    els.inputCamPass.value = '';
    appendLog(`Kredensial sesi kamera dikirim untuk user "${user}".`);
  });

  els.btnSnapshot.addEventListener('click', async () => {
    if (!api) return;
    const ip = els.inputCamIp.value.trim();
    const port = Number(els.inputCamPort.value || 80);
    if (!ip) {
      appendLog('Masukkan IP/Host kamera LAN terlebih dahulu.');
      els.inputCamIp.focus();
      return;
    }

    els.btnSnapshot.disabled = true;
    try {
      const dataUrl = await api.getSnapshot(ip, port);
      if (dataUrl) {
        state.currentSnapshotDataUrl = dataUrl;
        if (state.liveFeedActive) {
          await api.stopLiveFeed();
          setLiveFeedUi(false);
        }
        showPreviewImage(dataUrl);
        els.alprStatus.textContent = 'Snapshot siap dipindai dengan Gemini AI ALPR.';
        syncAiButtonState();
      }
    } catch (err) {
      appendLog(`Gagal mengambil snapshot: ${err.message}`);
      els.alprStatus.textContent = `Gagal snapshot: ${err.message}`;
    } finally {
      els.btnSnapshot.disabled = false;
    }
  });

  els.btnLiveToggle.addEventListener('click', async () => {
    if (!api) return;
    if (state.liveFeedActive) {
      await api.stopLiveFeed();
      setLiveFeedUi(false);
      if (state.currentSnapshotDataUrl) {
        showPreviewImage(state.currentSnapshotDataUrl);
      } else {
        clearPreviewImage();
      }
      return;
    }

    const ip = els.inputCamIp.value.trim();
    if (!ip) {
      appendLog('Masukkan IP/Host kamera LAN terlebih dahulu untuk memulai live feed.');
      els.inputCamIp.focus();
      return;
    }

    els.btnLiveToggle.disabled = true;
    try {
      const res = await api.startLiveFeed(ip);
      if (res && res.success && res.url) {
        setLiveFeedUi(true);
        showPreviewImage(`${res.url}?t=${Date.now()}`);
      } else {
        appendLog(`Gagal memulai live feed: ${(res && res.error) || 'Unknown error'}`);
      }
    } catch (err) {
      appendLog(`Error start live feed: ${err.message}`);
    } finally {
      els.btnLiveToggle.disabled = false;
    }
  });

  els.inputLocalPhoto.addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        state.currentSnapshotDataUrl = reader.result;
        showPreviewImage(reader.result);
        els.alprStatus.textContent = `Foto lokal dimuat (${file.name}). Siap untuk scan ALPR.`;
        appendLog(`Foto lokal dimuat: ${file.name}`);
        syncAiButtonState();
      }
    };
    reader.readAsDataURL(file);
  });

  els.btnRunAi.addEventListener('click', async () => {
    if (!api || !state.currentSnapshotDataUrl || state.aiBusy) return;

    const gross = Number(els.inputGross.value || 0);
    const tare = Number(els.inputTare.value || 0);
    const netRaw = els.inputNet.value.trim();
    const payload = {
      imageBase64: state.currentSnapshotDataUrl,
      gross: Number.isFinite(gross) && gross >= 0 ? gross : 0,
      tare: Number.isFinite(tare) && tare >= 0 ? tare : 0,
    };
    if (netRaw !== '') {
      const netNum = Number(netRaw);
      if (Number.isFinite(netNum) && netNum >= 0) {
        payload.net = netNum;
      }
    }

    state.aiBusy = true;
    syncAiButtonState();
    els.alprStatus.textContent = 'Memindai plat nomor melalui Gemini AI & menyinkronkan ke cloud...';

    try {
      const result = await api.runLocalAI(payload);
      if (result && result.success) {
        els.alprPlate.textContent = result.plate || '—';
        const syncNote = result.webhookSent
          ? `Webhook cloud OK (HTTP ${result.webhookStatus}).`
          : result.webhookError
          ? `Webhook gagal (${result.webhookError}).`
          : 'Webhook tidak dikonfigurasi.';
        els.alprStatus.textContent = `Plat: ${result.plate} | Netto: ${result.weight} KG | ${syncNote}`;
      } else {
        els.alprStatus.textContent = `ALPR gagal: ${(result && result.error) || 'Tidak dikenali'}`;
      }
    } catch (err) {
      els.alprStatus.textContent = `Error ALPR: ${err.message}`;
      appendLog(`Error ALPR: ${err.message}`);
    } finally {
      state.aiBusy = false;
      syncAiButtonState();
    }
  });

  els.btnClearLogs.addEventListener('click', () => {
    els.logList.innerHTML = '';
  });

  window.addEventListener('beforeunload', () => {
    for (const unsub of unsubscribers) {
      try {
        unsub();
      } catch (_err) {
        // ignore cleanup errors
      }
    }
  });

  initElectronBridge();
})();
