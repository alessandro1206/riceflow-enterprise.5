const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

// Load local .env file without extra dependencies
function loadLocalEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eqIdx = trimmed.indexOf('=');
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadLocalEnv();

let mainWindow = null;
let cameraCredentials = {
  user: process.env.CAMERA_USER || 'admin',
  pass: process.env.CAMERA_PASS || '',
};
let configuredCameraHost = null;
let ffmpegProcess = null;
let mjpegServer = null;
const mjpegClients = new Set();
let scalePort = null;
let scaleInitInFlight = false;
let scaleBootstrapped = false;
let ipcRegistered = false;
let latestScaleReading = { weight: 0, stable: false, unit: 'KG', updatedAt: 0 };

const MJPEG_PORT = 9876;
const MAX_SNAPSHOT_BYTES = 10 * 1024 * 1024;
const SCALE_FRESHNESS_MS = 10_000;
const FETCH_TIMEOUT_MS = 15_000;

function resetScaleReading() {
  latestScaleReading = { weight: 0, stable: false, unit: 'KG', updatedAt: 0 };
}

function sendLog(msg) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('diagnostic-log', msg);
  }
  console.log(`[MAIN] ${msg}`);
}

function isPrivateIPv4(host) {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127 && parts[1] === 0 && parts[2] === 0 && parts[3] === 1) return true;
  return false;
}

function validateCameraHost(rawHost) {
  if (typeof rawHost !== 'string') {
    throw new Error('IP/Host kamera wajib diisi.');
  }
  const host = rawHost.trim();
  if (!host || host.length > 253) {
    throw new Error('IP/Host kamera tidak valid.');
  }
  if (/[\x00-\x1f\x7f\s@/\\?#:;'"<>|]/.test(host)) {
    throw new Error('IP/Host kamera mengandung karakter yang tidak diizinkan.');
  }

  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
  const allowPublic = String(process.env.ALLOW_PUBLIC_CAMERA_HOST || '').toLowerCase() === 'true';

  if (ipv4Regex.test(host)) {
    if (host === '169.254.169.254') {
      throw new Error('Alamat metadata cloud tidak diizinkan.');
    }
    if (!allowPublic && !isPrivateIPv4(host)) {
      throw new Error(
        'Hanya IP kamera LAN privat (192.168.x.x / 10.x.x.x / 172.16-31.x.x) yang diizinkan.'
      );
    }
    return host;
  }

  const localHostRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.(?:local|lan))?$/;
  const generalHostRegex =
    /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  if (localHostRegex.test(host) || (allowPublic && generalHostRegex.test(host))) {
    return host;
  }

  throw new Error('Format IP/Host kamera tidak valid. Gunakan IPv4 LAN atau hostname lokal.');
}

function validateCameraPort(rawPort, defaultPort = 80) {
  if (rawPort === undefined || rawPort === null || rawPort === '') {
    return defaultPort;
  }
  const str = String(rawPort).trim();
  if (!/^\d{1,5}$/.test(str)) {
    throw new Error('Port kamera harus berupa angka 1–65535.');
  }
  const port = Number(str);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Port kamera harus berada pada rentang 1–65535.');
  }
  return port;
}

if (process.env.CAMERA_HOST) {
  try {
    configuredCameraHost = validateCameraHost(process.env.CAMERA_HOST);
  } catch (err) {
    console.warn(`[MAIN] Ignoring invalid CAMERA_HOST env value: ${err.message}`);
  }
}

function resolveFfmpegBinary() {
  const candidates = [
    path.join(__dirname, 'ffmpeg.exe'),
    process.resourcesPath ? path.join(process.resourcesPath, 'ffmpeg.exe') : null,
    path.join(path.dirname(process.execPath), 'ffmpeg.exe'),
    path.join(__dirname, 'ffmpeg'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch (_err) {
      // ignore filesystem probe error
    }
  }
  return 'ffmpeg';
}

function stopLiveFeed() {
  if (ffmpegProcess) {
    try {
      ffmpegProcess.kill('SIGTERM');
    } catch (_err) {
      // ignore kill errors
    }
    ffmpegProcess = null;
  }

  for (const client of mjpegClients) {
    try {
      client.end();
      client.destroy();
    } catch (_err) {
      // ignore socket teardown errors
    }
  }
  mjpegClients.clear();

  if (!mjpegServer) {
    return Promise.resolve();
  }

  const serverToClose = mjpegServer;
  mjpegServer = null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = setTimeout(finish, 1500);
    try {
      if (typeof serverToClose.closeAllConnections === 'function') {
        serverToClose.closeAllConnections();
      }
      serverToClose.close(() => {
        clearTimeout(timer);
        finish();
      });
    } catch (_err) {
      clearTimeout(timer);
      finish();
    }
  });
}

function closeScalePort() {
  if (!scalePort) {
    return Promise.resolve();
  }
  const portToClose = scalePort;
  scalePort = null;
  resetScaleReading();

  return new Promise((resolve) => {
    if (!portToClose.isOpen) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = setTimeout(finish, 1500);
    try {
      portToClose.close(() => {
        clearTimeout(timer);
        finish();
      });
    } catch (_err) {
      clearTimeout(timer);
      finish();
    }
  });
}

const parseDigestChallenge = (header) => {
  const result = {};
  const digestString = header.replace(/^Digest\s+/i, '');
  const regex = /([a-z]+)=("[^"]*"|[^,]*)/gi;
  let match;
  while ((match = regex.exec(digestString)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2].replace(/^"|"$/g, '');
    result[key] = value;
  }
  return result;
};

const generateDigestAuthHeader = (method, uri, challenge, user, pass) => {
  const ha1 = crypto.createHash('md5').update(`${user}:${challenge.realm}:${pass}`).digest('hex');
  const ha2 = crypto.createHash('md5').update(`${method}:${uri}`).digest('hex');
  const cnonce = crypto.randomBytes(8).toString('hex');
  const nc = '00000001';
  let response = '';
  let authHeader = `Digest username="${user}", realm="${challenge.realm}", nonce="${challenge.nonce}", uri="${uri}"`;

  if (challenge.qop) {
    const qopList = challenge.qop.split(',').map((q) => q.trim().replace(/^"|"$/g, ''));
    if (qopList.includes('auth')) {
      response = crypto
        .createHash('md5')
        .update(`${ha1}:${challenge.nonce}:${nc}:${cnonce}:auth:${ha2}`)
        .digest('hex');
      authHeader += `, qop=auth, nc=${nc}, cnonce="${cnonce}"`;
    } else {
      response = crypto.createHash('md5').update(`${ha1}:${challenge.nonce}:${ha2}`).digest('hex');
    }
  } else {
    response = crypto.createHash('md5').update(`${ha1}:${challenge.nonce}:${ha2}`).digest('hex');
  }

  authHeader += `, response="${response}"`;
  if (challenge.opaque) authHeader += `, opaque="${challenge.opaque}"`;
  if (challenge.algorithm) authHeader += `, algorithm=${challenge.algorithm}`;
  return authHeader;
};

async function initScalePort() {
  if (scaleInitInFlight) {
    sendLog('Koneksi timbangan sedang dalam proses inisialisasi...');
    return;
  }
  scaleInitInFlight = true;

  try {
    await closeScalePort();

    const PORT_NAME = process.env.SCALE_PORT || 'COM4';
    const BAUD_RATE = parseInt(process.env.SCALE_BAUD || '9600', 10) || 9600;
    console.log(`[SCALE] Attempting to connect to ${PORT_NAME} @ ${BAUD_RATE}...`);

    const portInstance = new SerialPort({
      path: PORT_NAME,
      baudRate: BAUD_RATE,
      dataBits: 8,
      stopBits: 1,
      parity: 'none',
      autoOpen: false,
    });
    scalePort = portInstance;

    const parser = portInstance.pipe(new ReadlineParser({ delimiter: '\r\n' }));

    portInstance.open((err) => {
      if (err) {
        resetScaleReading();
        console.log(`[SCALE] Failed to open ${PORT_NAME}:`, err.message);
        SerialPort.list()
          .then((ports) => {
            const portList = ports.map((p) => p.path).join(', ');
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('scale-status', {
                connected: false,
                error: `Gagal membuka ${PORT_NAME}: ${err.message}. Port tersedia: ${
                  portList || 'None'
                }`,
              });
            }
          })
          .catch((listErr) => {
            console.log('[SCALE] Failed to enumerate serial ports:', listErr.message);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('scale-status', {
                connected: false,
                error: `Gagal membuka ${PORT_NAME}: ${err.message}`,
              });
            }
          });
        return;
      }

      console.log(`[SCALE] CAS 200i connected on ${PORT_NAME} @ ${BAUD_RATE} baud`);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scale-status', { connected: true, port: PORT_NAME });
      }
    });

    parser.on('data', (rawData) => {
      const trimmed = String(rawData || '').trim();
      if (!trimmed) return;

      const match = trimmed.match(/([+-]?\d+(?:\.\d+)?)/);
      if (!match) return;

      const weight = parseFloat(match[1]);
      if (!Number.isFinite(weight) || weight < 0) return;

      const hasExplicitStable = /\b(?:ST|GS)\b/i.test(trimmed);
      const hasUnstableOrOverload = /\b(?:US|OL)\b/i.test(trimmed);
      const isStable = hasExplicitStable && !hasUnstableOrOverload;

      latestScaleReading = {
        weight,
        stable: isStable,
        unit: 'KG',
        updatedAt: Date.now(),
      };

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scale-data', {
          weight,
          raw: trimmed,
          stable: isStable,
          unit: 'KG',
        });
      }
    });

    portInstance.on('error', (err) => {
      resetScaleReading();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scale-status', { connected: false, error: err.message });
      }
    });

    portInstance.on('close', () => {
      resetScaleReading();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scale-status', { connected: false });
      }
    });
  } catch (err) {
    resetScaleReading();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('scale-status', { connected: false, error: err.message });
    }
  } finally {
    scaleInitInFlight = false;
  }
}

function registerIpcHandlers() {
  if (ipcRegistered) return;
  ipcRegistered = true;

  ipcMain.on('set-camera-auth', (_event, creds) => {
    if (!creds || typeof creds !== 'object') return;
    if (typeof creds.user === 'string' && typeof creds.pass === 'string') {
      const trimmedUser = creds.user.trim();
      if (trimmedUser) {
        cameraCredentials = { user: trimmedUser, pass: creds.pass };
        sendLog(`Kredensial kamera diperbarui untuk user: ${trimmedUser}`);
      }
    }
    if (typeof creds.host === 'string' && creds.host.trim()) {
      try {
        configuredCameraHost = validateCameraHost(creds.host);
      } catch (err) {
        sendLog(`Host kamera diabaikan: ${err.message}`);
      }
    }
  });

  ipcMain.on('retry-scale', () => {
    sendLog('Mencoba menghubungkan ulang timbangan RS-232...');
    initScalePort();
  });

  ipcMain.handle('get-snapshot', async (_event, ip, port = 80) => {
    const validHost = validateCameraHost(ip);
    const httpPort = validateCameraPort(port, 80);
    configuredCameraHost = validHost;
    sendLog(`Mulai ambil snapshot dari ${validHost}:${httpPort}...`);

    return new Promise((resolve, reject) => {
      const snapshotPath = '/cgi-bin/snapshot.cgi?channel=1';
      const options = {
        host: validHost,
        port: httpPort,
        path: snapshotPath,
        method: 'GET',
        timeout: 10000,
      };

      const makeRequest = (authHeader = null, isRetry = false) => {
        const reqOptions = { ...options };
        if (authHeader) reqOptions.headers = { Authorization: authHeader };

        const req = http.request(reqOptions, (res) => {
          res.on('error', (streamErr) => {
            sendLog(`Error stream snapshot: ${streamErr.message}`);
            reject(new Error(`Error membaca snapshot: ${streamErr.message}`));
          });

          if (res.statusCode === 401) {
            res.resume();
            if (isRetry) {
              sendLog('Error: Autentikasi tetap gagal setelah retry (401).');
              reject(new Error('Gagal Login (401). Periksa username/password kamera.'));
              return;
            }

            const challengeHeader =
              res.headers['www-authenticate'] || res.headers['WWW-Authenticate'];
            if (!challengeHeader) {
              const basic =
                'Basic ' +
                Buffer.from(`${cameraCredentials.user}:${cameraCredentials.pass}`).toString('base64');
              makeRequest(basic, true);
              return;
            }

            if (challengeHeader.toLowerCase().startsWith('digest')) {
              const challenge = parseDigestChallenge(challengeHeader);
              const newAuthHeader = generateDigestAuthHeader(
                'GET',
                snapshotPath,
                challenge,
                cameraCredentials.user,
                cameraCredentials.pass
              );
              makeRequest(newAuthHeader, true);
            } else if (challengeHeader.toLowerCase().startsWith('basic')) {
              const basic =
                'Basic ' +
                Buffer.from(`${cameraCredentials.user}:${cameraCredentials.pass}`).toString('base64');
              makeRequest(basic, true);
            } else {
              reject(new Error(`Metode Auth tidak didukung: ${challengeHeader}`));
            }
            return;
          }

          if (res.statusCode !== 200) {
            res.resume();
            sendLog(`Error Kamera: HTTP ${res.statusCode}`);
            reject(new Error(`Kamera mengembalikan error HTTP ${res.statusCode}`));
            return;
          }

          const data = [];
          let totalBytes = 0;
          let aborted = false;

          res.on('data', (chunk) => {
            totalBytes += chunk.length;
            if (totalBytes > MAX_SNAPSHOT_BYTES) {
              aborted = true;
              req.destroy();
              reject(new Error('Ukuran snapshot melebihi batas maksimum 10 MB.'));
              return;
            }
            data.push(chunk);
          });

          res.on('end', () => {
            if (aborted) return;
            const buffer = Buffer.concat(data);
            sendLog(`Snapshot Berhasil! (${(buffer.length / 1024).toFixed(1)} KB)`);
            resolve(`data:image/jpeg;base64,${buffer.toString('base64')}`);
          });
        });

        req.on('error', (err) => {
          let friendlyMsg = `Koneksi Gagal: ${err.message}`;
          if (err.message.includes('ECONNREFUSED')) friendlyMsg = 'Koneksi Ditolak (IP/Port salah?)';
          else if (err.message.includes('ETIMEDOUT')) friendlyMsg = 'Waktu tunggu habis (Timeout)';
          sendLog(`Network Error: ${friendlyMsg}`);
          reject(new Error(friendlyMsg));
        });

        req.on('timeout', () => {
          req.destroy();
          sendLog('Error: Timeout saat mengambil snapshot.');
          reject(new Error('Waktu tunggu habis (Timeout)'));
        });

        req.end();
      };

      makeRequest();
    });
  });

  ipcMain.handle('start-live-feed', async (_event, ip) => {
    let validHost;
    try {
      validHost = validateCameraHost(ip);
    } catch (err) {
      sendLog(`Live feed ditolak: ${err.message}`);
      return { success: false, error: err.message };
    }

    configuredCameraHost = validHost;
    sendLog(`Memulai RTSP live feed untuk ${validHost}...`);
    await stopLiveFeed();

    return new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };

      const encodedUser = encodeURIComponent(cameraCredentials.user);
      const encodedPass = encodeURIComponent(cameraCredentials.pass);
      const rtspUrl = `rtsp://${encodedUser}:${encodedPass}@${validHost}:554/cam/realmonitor?channel=1&subtype=1`;

      const server = http.createServer((req, res) => {
        const origin = req.headers.origin;
        if (origin && origin !== 'null' && !origin.startsWith('file://')) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('Forbidden');
          return;
        }

        const headers = {
          'Cache-Control':
            'no-store, no-cache, must-revalidate, pre-check=0, post-check=0, max-age=0',
          Pragma: 'no-cache',
          Connection: 'close',
          'Content-Type': 'multipart/x-mixed-replace; boundary=--myboundary',
        };
        if (origin) {
          headers['Access-Control-Allow-Origin'] = origin === 'null' ? 'null' : origin;
        }

        res.writeHead(200, headers);
        mjpegClients.add(res);
        req.on('close', () => {
          mjpegClients.delete(res);
        });
      });

      mjpegServer = server;

      server.on('error', (err) => {
        sendLog(`MJPEG Server Error: ${err.message}`);
        stopLiveFeed();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('live-feed-error', `MJPEG Server Error: ${err.message}`);
        }
        finish({ success: false, error: err.message });
      });

      server.listen(MJPEG_PORT, '127.0.0.1', () => {
        const ffmpegBin = resolveFfmpegBinary();
        sendLog(`MJPEG server aktif di http://127.0.0.1:${MJPEG_PORT} (ffmpeg: ${ffmpegBin})`);

        try {
          ffmpegProcess = spawn(
            ffmpegBin,
            [
              '-rtsp_transport',
              'tcp',
              '-i',
              rtspUrl,
              '-f',
              'mjpeg',
              '-q:v',
              '5',
              '-r',
              '10',
              '-s',
              '640x480',
              '-an',
              'pipe:1',
            ],
            { stdio: ['ignore', 'pipe', 'pipe'] }
          );

          let buffer = Buffer.alloc(0);
          const JPEG_START = Buffer.from([0xff, 0xd8]);
          const JPEG_END = Buffer.from([0xff, 0xd9]);

          ffmpegProcess.stdout.on('data', (chunk) => {
            buffer = Buffer.concat([buffer, chunk]);
            let startIdx = 0;

            while (true) {
              const start = buffer.indexOf(JPEG_START, startIdx);
              if (start === -1) break;
              const end = buffer.indexOf(JPEG_END, start + 2);
              if (end === -1) break;

              const frame = buffer.slice(start, end + 2);
              for (const client of mjpegClients) {
                try {
                  client.write(
                    `--myboundary\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
                  );
                  client.write(frame);
                  client.write('\r\n');
                } catch (_err) {
                  mjpegClients.delete(client);
                }
              }

              startIdx = end + 2;
            }

            if (startIdx > 0) buffer = buffer.slice(startIdx);
            if (buffer.length > 5 * 1024 * 1024) buffer = Buffer.alloc(0);
          });

          ffmpegProcess.stderr.on('data', (data) => {
            const msg = data.toString();
            if (msg.includes('Error') || msg.includes('error')) {
              console.log('[FFMPEG ERROR]', msg.trim());
            }
          });

          ffmpegProcess.on('close', (code) => {
            console.log(`[MAIN] ffmpeg exited with code ${code}`);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('live-feed-stopped');
            }
          });

          ffmpegProcess.on('error', (err) => {
            console.log('[MAIN] ffmpeg spawn error:', err.message);
            stopLiveFeed();
            const message = 'ffmpeg tidak ditemukan. Jalankan unduh_ffmpeg.ps1 terlebih dahulu.';
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('live-feed-error', message);
            }
            finish({ success: false, error: message });
          });

          finish({ success: true, url: `http://127.0.0.1:${MJPEG_PORT}` });
        } catch (err) {
          stopLiveFeed();
          finish({ success: false, error: err.message });
        }
      });
    });
  });

  ipcMain.handle('stop-live-feed', async () => {
    await stopLiveFeed();
    return { success: true };
  });

  ipcMain.handle('run-local-ai', async (_event, input) => {
    sendLog('Memulai Gemini AI ALPR...');
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        sendLog('Error: GEMINI_API_KEY belum diset di environment/.env');
        return { success: false, error: 'GEMINI_API_KEY not configured' };
      }

      const rawImage = typeof input === 'string' ? input : input?.imageBase64 || '';
      const mimeMatch = rawImage.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,/i);
      const mimeType = mimeMatch
        ? mimeMatch[1].toLowerCase().replace('image/jpg', 'image/jpeg')
        : 'image/jpeg';
      const base64Data = rawImage.includes('base64,') ? rawImage.split('base64,')[1] : rawImage;
      if (!base64Data) {
        return { success: false, error: 'No image data provided' };
      }

      const url =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
      const requestBody = {
        contents: [
          {
            parts: [
              {
                text: 'Anda adalah sistem ALPR (Automated License Plate Recognition) untuk plat nomor Indonesia. Ekstrak nomor plat dari gambar ini. HANYA kembalikan teks nomor plat (contoh: B 1234 ABC). Jangan tambahkan teks lain.',
              },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!response.ok) {
        const errorText = await response.text();
        sendLog(`Gemini API Error: ${response.status} - ${errorText.slice(0, 300)}`);
        return { success: false, error: `Gemini API Error: ${response.status}` };
      }

      const data = await response.json();
      const plateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!plateText) {
        sendLog('Gemini AI: Tidak ada plat yang ditemukan.');
        return { success: false, error: 'No plate recognized in image.', engine: 'Gemini-2.5-Flash' };
      }

      const plate = plateText.replace(/\r?\n/g, ' ').trim();
      sendLog(`Gemini AI Berhasil: ${plate}`);

      const webhookUrl = process.env.WEIGHBRIDGE_API_URL;
      const webhookKey = process.env.WEIGHBRIDGE_API_KEY;
      const rawGross = typeof input === 'object' && input !== null ? Number(input.gross || 0) : 0;
      const rawTare = typeof input === 'object' && input !== null ? Number(input.tare || 0) : 0;
      const gross = Number.isFinite(rawGross) && rawGross >= 0 ? rawGross : 0;
      const tare = Number.isFinite(rawTare) && rawTare >= 0 ? rawTare : 0;

      const readingAgeMs = Date.now() - latestScaleReading.updatedAt;
      const hasFreshStableScale =
        latestScaleReading.updatedAt > 0 &&
        readingAgeMs < SCALE_FRESHNESS_MS &&
        latestScaleReading.stable &&
        latestScaleReading.weight > 0;

      let net = 0;
      if (typeof input === 'object' && input !== null && input.net !== undefined && input.net !== '') {
        const parsedNet = Number(input.net);
        net = Number.isFinite(parsedNet) && parsedNet >= 0 ? parsedNet : 0;
      } else if (gross > 0 && tare >= 0 && gross >= tare) {
        net = gross - tare;
      } else if (hasFreshStableScale) {
        net = latestScaleReading.weight;
      } else if (latestScaleReading.weight > 0) {
        sendLog(
          'Peringatan: Pembacaan timbangan tidak stabil atau sudah kedaluwarsa (>10 detik); berat netto dikirim sebagai 0 (pending_weight).'
        );
      }

      let webhookSent = false;
      let webhookStatus = null;
      let webhookError = null;

      if (webhookUrl && webhookKey) {
        const payload = {
          plate,
          gross,
          tare,
          net,
          scale_stable: hasFreshStableScale,
          status: net > 0 ? 'completed' : 'pending_weight',
        };

        try {
          const webhookRes = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-API-KEY': webhookKey,
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          });
          webhookStatus = webhookRes.status;
          const rawBody = await webhookRes.text();
          let parsedBody = rawBody;
          try {
            parsedBody = JSON.parse(rawBody);
          } catch (_err) {
            // keep text preview
          }

          if (!webhookRes.ok) {
            webhookError = `HTTP ${webhookRes.status}`;
            sendLog(
              `Error Webhook Cloud (HTTP ${webhookRes.status}): ${
                typeof parsedBody === 'string'
                  ? parsedBody.slice(0, 200)
                  : JSON.stringify(parsedBody)
              }`
            );
          } else {
            webhookSent = true;
            sendLog(`Webhook Terkirim ke Cloud (HTTP ${webhookRes.status}): ${JSON.stringify(parsedBody)}`);
          }
        } catch (err) {
          webhookError = err.message;
          sendLog(`Error Webhook Cloud: ${err.message}`);
        }
      } else {
        sendLog('Webhook dilewati (WEIGHBRIDGE_API_URL / WEIGHBRIDGE_API_KEY belum diset).');
      }

      return {
        success: true,
        plate,
        weight: net,
        score: 0.99,
        method: 'Gemini-2.5-Flash',
        model: 'gemini-2.5-flash',
        webhookSent,
        webhookStatus,
        webhookError,
      };
    } catch (err) {
      sendLog(`Gemini AI Error: ${err.message}`);
      return { success: false, error: err.message };
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 680,
    title: 'PP BUMI MAS - Weighbridge System',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('file://')) {
      event.preventDefault();
      sendLog(`Navigasi eksternal diblokir: ${targetUrl}`);
    }
  });

  mainWindow.webContents.on('login', (event, _details, authInfo, callback) => {
    event.preventDefault();
    const challengeHost = String(authInfo.host || '')
      .split(':')[0]
      .toLowerCase();
    if (
      configuredCameraHost &&
      challengeHost === configuredCameraHost.toLowerCase() &&
      cameraCredentials.pass
    ) {
      console.log(`[MAIN] Authorized camera challenge for ${challengeHost} (${authInfo.scheme})`);
      callback(cameraCredentials.user, cameraCredentials.pass);
    } else {
      console.warn(`[MAIN] Blocked auth challenge for unauthorized host: ${challengeHost}`);
      callback();
    }
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.executeJavaScript(`
      window.__ELECTRON__ = true;
      window.dispatchEvent(new Event('electron-ready'));
    `);
  });

  const indexPath = path.join(__dirname, 'web', 'index.html');
  mainWindow.loadFile(indexPath);

  if (!scaleBootstrapped) {
    scaleBootstrapped = true;
    setTimeout(() => initScalePort(), 2000);
  }
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();
});

app.on('window-all-closed', async () => {
  await stopLiveFeed();
  await closeScalePort();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
