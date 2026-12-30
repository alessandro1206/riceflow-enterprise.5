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
    els.inputNet.value='';
    if (els.inputTare.value!=='' && Number.isFinite(gross) && Number.isFinite(tare) && gross > 0 && tare >= 0 && gross >= tare) {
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
    controls();
  }

  function initElectronBridge() {
    if (!api) {
      setPill(els.electronBadge, 'Mode Browser (IPC Nonaktif)', 'warn');
      appendLog('Peringatan: window.electronAPI tidak tersedia. Jalankan melalui Electron.');
      syncAiButtonState();
      return;
    }

    setPill(els.electronBadge, 'Desktop', 'ok');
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
          source.textContent='Video berhenti';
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

  const $=id=>document.getElementById(id);
  const canvas=$('crop'),ctx=canvas.getContext('2d'),source=$('source'),status=els.alprStatus,plate=els.alprPlate;
  let photo=null,box=null,origin=null,local=false,sent=false;
  function controls(){
    const busy=state.aiBusy;
    $('new-record').disabled=busy;
    for(const el of [els.btnSnapshot,els.btnLiveToggle,els.inputLocalPhoto,plate,els.inputGross,els.inputTare,els.inputNet,els.btnUseGross,els.btnUseTare])el.disabled=busy;
    $('reset').disabled=busy||!box||sent;
    if(sent)plate.disabled=true;
    els.btnRunAi.disabled=!api||busy||!photo||sent;
    $('confirm').disabled=!api||busy||!plate.value.trim()||local||sent||state.liveFeedActive;
  }
  let receiptId=crypto.randomUUID();
  function resetFrame(){
    if(sent){
      receiptId=crypto.randomUUID();
      els.inputGross.value=els.inputTare.value=els.inputNet.value='';
    }
    photo=null;box=null;origin=null;local=false;sent=false;plate.value='';
    state.currentSnapshotDataUrl='';canvas.classList.add('hidden');canvas.width=1;
    clearPreviewImage();source.textContent='Belum ada foto';status.textContent='Ambil foto atau ketik plat.';controls();
  }
  function draw(){
    if(!photo)return;
    const w=photo.naturalWidth,h=photo.naturalHeight;
    ctx.drawImage(photo,0,0);
    if(box){
      const {x,y,width,height}=box;
      ctx.fillStyle='rgba(4,20,16,.65)';ctx.fillRect(0,0,w,h);
      ctx.drawImage(photo,x,y,width,height,x,y,width,height);
      ctx.strokeStyle='#64ffc2';ctx.lineWidth=Math.max(2,w/380);ctx.strokeRect(x,y,width,height);
    }
    source.textContent=(local?'Uji lokal':'Foto kamera')+' · '+(box?box.width+' × '+box.height:w+' × '+h)+' px';
    controls();
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    return [Math.max(0,Math.min(canvas.width,Math.round((e.clientX-r.left)*canvas.width/r.width))),Math.max(0,Math.min(canvas.height,Math.round((e.clientY-r.top)*canvas.height/r.height)))];
  }
  canvas.onpointerdown=e=>{if(!photo||state.aiBusy||sent)return;origin=point(e);canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!origin)return;
    const [x,y]=point(e),[a,b]=origin;
    if(Math.abs(x-a)<16||Math.abs(y-b)<8)return;
    box={x:Math.min(x,a),y:Math.min(y,b),width:Math.abs(x-a),height:Math.abs(y-b)};
    plate.value='';status.textContent='Periksa area plat lalu pindai.';draw();
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{origin=null};
  $('reset').onclick=()=>{box=null;plate.value='';draw()};
  async function task(fn){
    if(state.aiBusy)return;
    state.aiBusy=true;controls();
    try{await fn()}catch(e){status.textContent=e.message;appendLog(e.message)}
    finally{state.aiBusy=false;controls()}
  }
  async function stop(){
    if(state.liveFeedActive){await api.stopLiveFeed();setLiveFeedUi(false)}
  }
  async function loadFrame(url,isLocal){
    const img=new Image();img.src=url;
    try{await img.decode()}catch{throw Error('Foto tidak dapat dibaca. Periksa format dan ambil ulang.')}
    if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>16000000)throw Error('Resolusi tidak didukung. Gunakan foto hingga 16 MP.');
    photo=img;local=isLocal;state.currentSnapshotDataUrl=url;
    canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    $('camera-placeholder').classList.add('hidden');canvas.classList.remove('hidden');draw();
    status.textContent=local?'Mode uji foto. Pengiriman ERP dinonaktifkan.':'Foto siap. Pilih area plat atau pindai foto penuh.';
  }
  els.btnSnapshot.onclick=()=>task(async()=>{
    if(!api)throw Error('Kamera memerlukan aplikasi desktop.');
    const ip=els.inputCamIp.value.trim();if(!ip)throw Error('Masukkan alamat kamera.');
    await stop();resetFrame();status.textContent='Mengambil foto Dahua…';
    await loadFrame(await api.getSnapshot(ip,Number(els.inputCamPort.value||80)),false);
  });
  els.btnLiveToggle.onclick=()=>task(async()=>{
    if(!api)throw Error('Gunakan aplikasi desktop.');
    if(state.liveFeedActive){await stop();resetFrame();return}
    const ip=els.inputCamIp.value.trim();if(!ip)throw Error('Masukkan alamat kamera.');
    resetFrame();const r=await api.startLiveFeed(ip);
    if(!r?.success||!r.url)throw Error(r?.error||'Video tidak tersedia.');
    setLiveFeedUi(true);showPreviewImage(r.url+'?t='+Date.now());source.textContent='Video langsung';
    status.textContent='Ambil foto untuk memindai kendaraan yang terlihat.';
  });
  els.inputLocalPhoto.onchange=()=>task(async()=>{
    const file=els.inputLocalPhoto.files[0];if(!file)return;
    els.inputLocalPhoto.value='';await stop();resetFrame();
    if(file.size>10485760||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Gunakan JPEG, PNG atau WebP hingga 10 MB.');
    const url=URL.createObjectURL(file);
    try{await loadFrame(url,true)}finally{URL.revokeObjectURL(url)}
  });
  plate.oninput=controls;
  els.btnRunAi.onclick=()=>task(async()=>{
    if(!photo||!api)return;
    plate.value='';status.textContent='Memeriksa dua versi foto dengan Gemini…';
    const {x,y,width,height}=box||{x:0,y:0,width:canvas.width,height:canvas.height};
    const out=document.createElement('canvas'),scale=Math.min(1,2560/Math.max(width,height));
    out.width=Math.round(width*scale);out.height=Math.round(height*scale);
    out.getContext('2d').drawImage(photo,x,y,width,height,0,0,out.width,out.height);
    const imageBase64=out.toDataURL('image/jpeg',0.96);
    const contrast=document.createElement('canvas');
    const zoom=Math.max(1,Math.min(3,960/out.width,720/out.height));
    contrast.width=Math.round(out.width*zoom);
    contrast.height=Math.round(out.height*zoom);
    const mono=contrast.getContext('2d');
    mono.imageSmoothingQuality='high';
    mono.filter='grayscale(100%) contrast(125%)';
    mono.drawImage(out,0,0,contrast.width,contrast.height);
    const r=await api.runLocalAI({imageBase64,contrastBase64:contrast.toDataURL('image/jpeg',0.96)});
    if(!r?.success)throw Error(r?.error||'Plat tidak terbaca.');
    plate.value=r.plate;status.textContent=local?'Uji selesai. Foto lokal tidak dikirim ke ERP.':'Cocokkan plat dengan foto. Koreksi jika perlu sebelum mengirim.';
  });
  $('confirm').onclick=()=>task(async()=>{
    if(!api||local||sent||state.liveFeedActive)return;
    const input={id:receiptId,plate:plate.value.trim().toUpperCase(),gross:Number(els.inputGross.value),tare:Number(els.inputTare.value),net:els.inputNet.value.trim()};
    if(input.gross>0 && (!els.inputTare.value.trim()||!input.net))throw Error('Lengkapi tara dan netto terlebih dahulu.');
    if(!window.confirm('Kirim '+input.plate+' · '+(Number(input.net)>0?input.net+' kg':'berat tertunda')+' ke ERP untuk ditinjau?'))return;
    const r=await api.confirmPlate(input);
    if(!r?.webhookSent)throw Error(r?.error||r?.webhookError||'ERP belum dikonfigurasi.');
    sent=true;status.textContent=r.webhookStatus===202?'Plat diterima. Berat masih tertunda.':'Tersimpan di Finance → Timbangan. Belum dibukukan.';
  });
  $('new-record').onclick=()=>task(async()=>{
    await stop();resetFrame();receiptId=crypto.randomUUID();els.inputGross.value=els.inputTare.value=els.inputNet.value='';
  });
  controls();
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
