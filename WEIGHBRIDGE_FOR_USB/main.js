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

let mainWindow;
let cameraCredentials = {
  user: process.env.CAMERA_USER || 'admin',
  pass: process.env.CAMERA_PASS || '',
};
let ffmpegProcess = null;
let mjpegServer = null;
let scalePort = null;
let latestScaleReading = { weight: 0, stable: false, unit: 'KG', updatedAt: 0 };
const MJPEG_PORT = 9876;

function sendLog(msg) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('diagnostic-log', msg);
  }
  console.log(`[MAIN] ${msg}`);
}

function stopLiveFeed() {
  if (ffmpegProcess) {
    try {
      ffmpegProcess.kill('SIGTERM');
    } catch (e) {
      // ignore kill errors
    }
    ffmpegProcess = null;
  }
  if (mjpegServer) {
    try {
      mjpegServer.close();
    } catch (e) {
      // ignore close errors
    }
    mjpegServer = null;
  }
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
  if (challenge.algorithm) authHeader += `, algorithm="${challenge.algorithm}"`;
  return authHeader;
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'BUMI MAS GROUP - Weighbridge System',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  ipcMain.on('set-camera-auth', (_event, creds) => {
    if (creds && typeof creds.user === 'string' && typeof creds.pass === 'string') {
      console.log('[MAIN] Updating camera credentials via IPC:', creds.user);
      cameraCredentials = { user: creds.user, pass: creds.pass };
    }
  });

  ipcMain.handle('get-snapshot', async (_event, ip, port = 80) => {
    const httpPort = parseInt(port, 10) || 80;
    sendLog(`Mulai ambil snapshot dari ${ip}:${httpPort}...`);

    return new Promise((resolve, reject) => {
      const snapshotPath = '/cgi-bin/snapshot.cgi?channel=1';
      const options = {
        host: ip,
        port: httpPort,
        path: snapshotPath,
        method: 'GET',
        timeout: 10000,
      };

      const makeRequest = (authHeader = null, isRetry = false) => {
        const reqOptions = { ...options };
        if (authHeader) reqOptions.headers = { Authorization: authHeader };

        const req = http.request(reqOptions, (res) => {
          if (res.statusCode === 401) {
            if (isRetry) {
              sendLog('Error: Autentikasi tetap gagal setelah retry (401).');
              reject(new Error('Gagal Login (401). Periksa username/password.'));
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
            sendLog(`Error Kamera: HTTP ${res.statusCode}`);
            reject(new Error(`Kamera mengembalikan error HTTP ${res.statusCode}`));
            return;
          }

          const data = [];
          res.on('data', (chunk) => data.push(chunk));
          res.on('end', () => {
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
    console.log(`[MAIN] Starting RTSP live feed for: ${ip}`);
    stopLiveFeed();

    return new Promise((resolve) => {
      const encodedUser = encodeURIComponent(cameraCredentials.user);
      const encodedPass = encodeURIComponent(cameraCredentials.pass);
      const rtspUrl = `rtsp://${encodedUser}:${encodedPass}@${ip}:554/cam/realmonitor?channel=1&subtype=1`;
      let mjpegClients = [];

      mjpegServer = http.createServer((req, res) => {
        res.writeHead(200, {
          'Cache-Control':
            'no-store, no-cache, must-revalidate, pre-check=0, post-check=0, max-age=0',
          Pragma: 'no-cache',
          Connection: 'close',
          'Content-Type': 'multipart/x-mixed-replace; boundary=--myboundary',
          'Access-Control-Allow-Origin': '*',
        });
        mjpegClients.push(res);
        req.on('close', () => {
          mjpegClients = mjpegClients.filter((c) => c !== res);
        });
      });

      mjpegServer.listen(MJPEG_PORT, '127.0.0.1', () => {
        console.log(`[MAIN] MJPEG server running on http://127.0.0.1:${MJPEG_PORT}`);
      });

      try {
        ffmpegProcess = spawn(
          'ffmpeg',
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
            mjpegClients.forEach((client) => {
              try {
                client.write(
                  `--myboundary\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
                );
                client.write(frame);
                client.write('\r\n');
              } catch (e) {
                // client disconnected
              }
            });

            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send(
                'live-frame',
                `data:image/jpeg;base64,${frame.toString('base64')}`
              );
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
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(
              'live-feed-error',
              'ffmpeg tidak ditemukan. Jalankan unduh_ffmpeg.ps1 terlebih dahulu.'
            );
          }
        });

        resolve({ success: true, url: `http://127.0.0.1:${MJPEG_PORT}` });
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    });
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
                  mime_type: 'image/jpeg',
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
      });

      if (!response.ok) {
        const errorText = await response.text();
        sendLog(`Gemini API Error: ${response.status} - ${errorText}`);
        return { success: false, error: `Gemini API Error: ${response.status}` };
      }

      const data = await response.json();
      const plateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!plateText) {
        sendLog('Gemini AI: Tidak ada plat yang ditemukan.');
        return { success: false, error: 'No plate recognized in image.', engine: 'Gemini-2.5-Flash' };
      }

      const plate = plateText.replace(/\n/g, '').trim();
      sendLog(`Gemini AI Berhasil: ${plate}`);

      const webhookUrl = process.env.WEIGHBRIDGE_API_URL;
      const webhookKey = process.env.WEIGHBRIDGE_API_KEY;
      const gross = typeof input === 'object' ? Number(input.gross || 0) : 0;
      const tare = typeof input === 'object' ? Number(input.tare || 0) : 0;
      const net =
        typeof input === 'object' && input.net !== undefined
          ? Number(input.net)
          : gross > 0 && tare > 0
          ? gross - tare
          : latestScaleReading.weight;

      if (webhookUrl && webhookKey) {
        const payload = {
          plate,
          gross,
          tare,
          net,
          scale_stable: latestScaleReading.stable,
          status: net > 0 ? 'completed' : 'pending_weight',
        };

        fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-KEY': webhookKey,
          },
          body: JSON.stringify(payload),
        })
          .then((r) => r.json())
          .then((resData) => sendLog(`Webhook Terkirim ke Cloud: ${JSON.stringify(resData)}`))
          .catch((err) => sendLog(`Error Webhook Cloud: ${err.message}`));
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
      };
    } catch (err) {
      sendLog(`Gemini AI Error: ${err.message}`);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('stop-live-feed', async () => {
    stopLiveFeed();
    return { success: true };
  });

  mainWindow.webContents.on('login', (event, _details, authInfo, callback) => {
    event.preventDefault();
    console.log(`[MAIN] Auth Challenge from: ${authInfo.host} (${authInfo.scheme})`);
    callback(cameraCredentials.user, cameraCredentials.pass);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.executeJavaScript(`
      window.__ELECTRON__ = true;
      window.dispatchEvent(new Event('electron-ready'));
    `);
  });

  const indexPath = path.join(__dirname, 'web', 'index.html');
  mainWindow.loadFile(indexPath);

  function initScalePort() {
    if (scalePort && scalePort.isOpen) {
      scalePort.close();
    }

    const PORT_NAME = process.env.SCALE_PORT || 'COM4';
    const BAUD_RATE = parseInt(process.env.SCALE_BAUD || '9600', 10);
    console.log(`[SCALE] Attempting to connect to ${PORT_NAME} @ ${BAUD_RATE}...`);

    try {
      scalePort = new SerialPort({
        path: PORT_NAME,
        baudRate: BAUD_RATE,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        autoOpen: false,
      });

      const parser = scalePort.pipe(new ReadlineParser({ delimiter: '\r\n' }));

      scalePort.open((err) => {
        if (err) {
          console.log(`[SCALE] Failed to open ${PORT_NAME}:`, err.message);
          SerialPort.list().then((ports) => {
            const portList = ports.map((p) => p.path).join(', ');
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('scale-status', {
                connected: false,
                error: `Gagal membuka ${PORT_NAME}: ${err.message}. Port tersedia: ${
                  portList || 'None'
                }`,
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
        const trimmed = rawData.trim();
        const match = trimmed.match(/([+-]?\d+\.?\d*)/);
        if (match) {
          const weight = parseFloat(match[1]);
          if (!isNaN(weight)) {
            const isStable = trimmed.includes('ST') || !trimmed.includes('US');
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
          }
        }
      });

      scalePort.on('error', (err) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('scale-status', { connected: false, error: err.message });
        }
      });

      scalePort.on('close', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('scale-status', { connected: false });
        }
      });
    } catch (err) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scale-status', { connected: false, error: err.message });
      }
    }
  }

  setTimeout(() => initScalePort(), 2000);

  ipcMain.on('retry-scale', () => {
    console.log('[MAIN] Manual scale retry requested');
    initScalePort();
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  stopLiveFeed();
  if (scalePort && scalePort.isOpen) {
    scalePort.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
