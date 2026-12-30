import { listGoogleCalendar, publishGoogleCalendar, mutateGoogleCalendar } from './google-calendar.js';
const VALID_ROLES = new Set(['admin', 'manager', 'operator', 'kasir']);
const ALLOWED_BRAND_IMAGE_KEYS = new Set([
  'logoCrest',
  'siBusurMascot',
  'heroIjenHarvest',
  'packPremium',
  'packHoreca',
  'horecaKilang',
]);
const DATA_URI_IMG_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 300;
const ATTEMPT_WINDOW_SECONDS = 900;

const textEncoder = new TextEncoder();

// ==========================================
// ENCODING, CRYPTO & PASSWORD HELPERS
// ==========================================
function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const clean = (hex || '').trim();
  if (clean.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(input) {
  const bytes = typeof input === 'string' ? textEncoder.encode(input) : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64u) {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function timingSafeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(a)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const iterations = 100000;
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$sha256$${iterations}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'sha256') return false;
  const iterations = parseInt(parts[2], 10);
  const salt = hexToBytes(parts[3]);
  const expectedHex = parts[4];
  if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 1000000 || salt.length === 0 || !expectedHex) {
    return false;
  }
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actualHex = bytesToHex(new Uint8Array(bits));
  return timingSafeStringEqual(actualHex, expectedHex);
}

async function getJwtHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signJwt(payload, secret, expiresHours = 8) {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + Math.max(1, expiresHours) * 3600,
  };
  const headerB64 = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = toBase64Url(JSON.stringify(fullPayload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await getJwtHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput));
  return `${signingInput}.${toBase64Url(sig)}`;
}

async function verifyJwt(token, secret) {
  if (!token || typeof token !== 'string') return { ok: false, error: 'Missing Authorization token' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, error: 'Invalid token structure' };
  const [headerB64, payloadB64, sigB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  try {
    const header = JSON.parse(new TextDecoder().decode(fromBase64Url(headerB64)));
    if (header.alg !== 'HS256') return { ok: false, error: 'Unsupported token algorithm' };
    const key = await getJwtHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput))
    );
    if (sigBytes.length !== expectedSig.length || !crypto.subtle.timingSafeEqual(sigBytes, expectedSig)) {
      return { ok: false, error: 'Invalid token signature' };
    }
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(claims.exp) || claims.exp <= nowSec) {
      return { ok: false, error: 'Token expired. Please log in again.' };
    }
    return { ok: true, claims };
  } catch {
    return { ok: false, error: 'Invalid or corrupted token' };
  }
}

// ==========================================
// RESPONSE, CORS & SECURITY HEADERS
// ==========================================
function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  const configured = String(env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  if (configured.includes(cleanOrigin)) return true;
  return false;
}

function buildSecurityHeaders(request, env, path, extra = {}) {
  const headers = new Headers(extra);
  const origin = request.headers.get('Origin');
  if (origin && isAllowedOrigin(origin, env)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-KEY, X-RiceFlow-Revision');
  headers.set('Access-Control-Expose-Headers', 'X-RiceFlow-Revision');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (path.startsWith('/api/')) {
    headers.set('Cache-Control', 'no-store');
  }
  return headers;
}

function jsonResponse(request, env, path, data, status = 200, extraHeaders = {}) {
  const headers = buildSecurityHeaders(request, env, path, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

// ==========================================
// VALIDATION & SANITIZATION HELPERS
// ==========================================
async function stateRevision(serialized) {
  if (typeof serialized !== 'string') return 'empty';
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(serialized))));
}

function safeNumber(val, { min = 0, max = 1e12, defaultValue = 0 } = {}) {
  if (val === undefined || val === null || val === '') {
    if (defaultValue === null) return null;
    return Number.isFinite(defaultValue) && defaultValue >= min && defaultValue <= max
      ? defaultValue
      : null;
  }
  if (typeof val !== 'number' && typeof val !== 'string') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function parseIsoDate(raw) {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, value: null };
  const cleaned = raw.trim();
  if (!cleaned) return { ok: true, value: null };
  const d = /^\d{4}-\d{2}-\d{2}$/.test(cleaned)
    ? new Date(`${cleaned}T00:00:00.000Z`)
    : new Date(cleaned);
  if (Number.isNaN(d.getTime())) return { ok: false, value: null };
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned) && d.toISOString().slice(0, 10) !== cleaned) return { ok: false, value: null };
  return { ok: true, value: d.toISOString() };
}

function isValidImageSource(val) {
  if (typeof val !== 'string') return false;
  const cleaned = val.trim();
  if (!cleaned || cleaned.length > 1_500_000) return false;
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) return true;
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const u = new URL(cleaned);
      return Boolean(u.hostname);
    } catch {
      return false;
    }
  }
  return DATA_URI_IMG_RE.test(cleaned);
}

async function readJsonBody(request) {
  const lenHeader = request.headers.get('Content-Length');
  if (lenHeader && parseInt(lenHeader, 10) > MAX_BODY_BYTES) {
    return { tooLarge: true, data: null };
  }
  // Enforce the limit while streaming, including requests without Content-Length.
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let raw = '', total = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BODY_BYTES) {
          await reader.cancel();
          return { tooLarge: true, data: null };
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    } finally {
      reader.releaseLock();
    }
  }
  if (!raw.trim()) return { tooLarge: false, data: {} };
  try {
    const parsed = JSON.parse(raw);
    return { tooLarge: false, data: parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null };
  } catch {
    return { tooLarge: false, data: null };
  }
}

// ==========================================
// MINIMAL VALID OOXML (.xlsx) GENERATOR
// ==========================================
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildXlsxBytes(rows) {
  const sheetRowsXml = rows
    .map((cols, rIdx) => {
      const rowNum = rIdx + 1;
      const cells = cols
        .map((val, cIdx) => {
          const colLetter = String.fromCharCode(65 + cIdx);
          const ref = `${colLetter}${rowNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" t="n"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val ?? '')}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cells}</row>`;
    })
    .join('');

  const files = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="Laba Rugi CoreTax" sheetId="1" r:id="rId1"/></sheets>' +
        '</workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetData>${sheetRowsXml}</sheetData>` +
        '</worksheet>',
    },
  ];

  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = textEncoder.encode(f.name);
    const dataBytes = textEncoder.encode(f.content);
    const fileCrc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, fileCrc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, fileCrc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localChunks.push(localHeader, dataBytes);
    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((sum, c) => sum + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of localChunks) {
    result.set(c, pos);
    pos += c.length;
  }
  for (const c of centralChunks) {
    result.set(c, pos);
    pos += c.length;
  }
  result.set(eocd, pos);
  return result;
}

// ==========================================
// D1 LOGIN RATE LIMITER & AUTH HELPERS
// ==========================================
async function getLockoutRemaining(db, keys, nowSec) {
  let maxRem = 0;
  for (const key of keys) {
    const row = await db
      .prepare('SELECT attempts, locked_until, updated_at FROM login_attempts WHERE tracker_key = ?')
      .bind(key)
      .first();
    if (!row) continue;
    if (row.locked_until > nowSec) {
      maxRem = Math.max(maxRem, row.locked_until - nowSec);
    } else if (nowSec - (row.updated_at || 0) > ATTEMPT_WINDOW_SECONDS) {
      await db.prepare('DELETE FROM login_attempts WHERE tracker_key = ?').bind(key).run();
    }
  }
  return maxRem;
}

async function recordLoginFailure(db, keys, nowSec) {
  let minRemaining = MAX_LOGIN_ATTEMPTS;
  let lockSeconds = 0;

  for (const key of keys) {
    const row = await db
      .prepare('SELECT attempts, locked_until, updated_at FROM login_attempts WHERE tracker_key = ?')
      .bind(key)
      .first();
    let count = 0;
    if (row) {
      const expired =
        (row.locked_until > 0 && nowSec >= row.locked_until) ||
        nowSec - (row.updated_at || 0) > ATTEMPT_WINDOW_SECONDS;
      if (!expired) count = row.attempts || 0;
    }
    count += 1;
    let lockedUntil = 0;
    if (count >= MAX_LOGIN_ATTEMPTS) {
      lockedUntil = nowSec + LOCKOUT_SECONDS;
      lockSeconds = Math.max(lockSeconds, LOCKOUT_SECONDS);
      minRemaining = 0;
    } else {
      minRemaining = Math.min(minRemaining, MAX_LOGIN_ATTEMPTS - count);
    }

    await db
      .prepare(
        'INSERT INTO login_attempts (tracker_key, attempts, locked_until, updated_at) VALUES (?, ?, ?, ?) ' +
          'ON CONFLICT(tracker_key) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until, updated_at = excluded.updated_at'
      )
      .bind(key, count, lockedUntil, nowSec)
      .run();
  }

  return { attemptsRemaining: minRemaining, lockSeconds };
}

async function requireAuth(request, env, path, allowedRoles = null) {
  if (!env.JWT_SECRET_KEY) {
    return {
      ok: false,
      response: jsonResponse(request, env, path, { error: 'Server JWT key not configured.' }, 500),
    };
  }
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return {
      ok: false,
      response: jsonResponse(request, env, path, { error: 'Missing Authorization header' }, 401),
    };
  }
  const verified = await verifyJwt(match[1].trim(), env.JWT_SECRET_KEY);
  if (!verified.ok) {
    return {
      ok: false,
      response: jsonResponse(request, env, path, { error: verified.error }, 401),
    };
  }
  const sub = verified.claims?.sub;
  const username = typeof sub === 'object' && sub ? sub.username : String(sub || '');
  // Resolve current permissions on every request so role changes take immediate effect.
  const currentUser = username && await env.DB.prepare(
    'SELECT username, role FROM users WHERE username = ? LIMIT 1'
  ).bind(username).first();
  const role = String(currentUser?.role || '').toLowerCase();
  if (!currentUser || !VALID_ROLES.has(role)) {
    return { ok: false, response: jsonResponse(request, env, path, { error: 'Sesi tidak berlaku.' }, 401) };
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      ok: false,
      response: jsonResponse(request, env, path, { error: 'Forbidden: insufficient role' }, 403),
    };
  }
  return { ok: true, user: { username: currentUser.username, role } };
}

// ==========================================
// REQUEST ROUTER
// ==========================================
async function handleApiRequest(request, env, path) {
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildSecurityHeaders(request, env, path) });
  }

  // Root & Health check
  if (method === 'GET' && (path === '/' || path === '/api/health')) {
    return jsonResponse(request, env, path, {
      status: 'ok',
      service: 'RiceFlow Enterprise Cloudflare API',
      runtime: 'Cloudflare Workers + D1',
    });
  }

  // ------------------------------------------
  // AUTHENTICATION
  // ------------------------------------------
  if (method === 'POST' && path === '/api/auth/login') {
    if (!env.JWT_SECRET_KEY) {
      return jsonResponse(request, env, path, { error: 'JWT_SECRET_KEY belum dikonfigurasi.' }, 500);
    }
    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const username = typeof data.username === 'string' ? data.username.trim() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    if (!username || !password) {
      return jsonResponse(request, env, path, { error: 'Username dan password wajib diisi.' }, 400);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const ipUserKey = `ip::${clientIp}::${username.toLowerCase()}`;
    const userOnlyKey = `user::${username.toLowerCase()}`;
    const keys = [ipUserKey, userOnlyKey];
    const nowSec = Math.floor(Date.now() / 1000);

    const retryAfter = await getLockoutRemaining(env.DB, keys, nowSec);
    if (retryAfter > 0) {
      return jsonResponse(
        request,
        env,
        path,
        { error: 'Terlalu banyak percobaan login. Akun dikunci sementara.', retry_after: retryAfter },
        429,
        { 'Retry-After': String(retryAfter) }
      );
    }

    const user = await env.DB.prepare(
      'SELECT id, username, password_hash, role FROM users WHERE username = ? LIMIT 1'
    )
      .bind(username)
      .first();

    if (user && (await verifyPassword(password, user.password_hash))) {
      await env.DB.batch(
        keys.map((k) => env.DB.prepare('DELETE FROM login_attempts WHERE tracker_key = ?').bind(k))
      );
      const role = String(user.role || 'operator').toLowerCase();
      const expiresHours = Math.max(1, parseInt(env.JWT_EXPIRES_HOURS || '8', 10) || 8);
      const token = await signJwt({ sub: user.username, role }, env.JWT_SECRET_KEY, expiresHours);
      return jsonResponse(request, env, path, {
        access_token: token,
        role,
        username: user.username,
      });
    }

    const { attemptsRemaining, lockSeconds } = await recordLoginFailure(env.DB, keys, nowSec);
    if (lockSeconds > 0) {
      return jsonResponse(
        request,
        env,
        path,
        { error: 'Terlalu banyak percobaan login. Coba lagi dalam 5 menit.', retry_after: lockSeconds },
        429,
        { 'Retry-After': String(lockSeconds) }
      );
    }
    return jsonResponse(
      request,
      env,
      path,
      { error: 'Username atau password tidak sesuai.', attempts_remaining: attemptsRemaining },
      401
    );
  }

  if (method === 'GET' && path === '/api/auth/me') {
    const auth = await requireAuth(request, env, path);
    if (!auth.ok) return auth.response;
    return jsonResponse(request, env, path, auth.user);
  }

  // ------------------------------------------
  // USER MANAGEMENT (Admin Only)
  // ------------------------------------------
  if (path === '/api/auth/users' && (method === 'GET' || method === 'POST')) {
    const auth = await requireAuth(request, env, path, ['admin']);
    if (!auth.ok) return auth.response;

    if (method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id, username, role FROM users ORDER BY id ASC'
      ).all();
      return jsonResponse(
        request,
        env,
        path,
        (results || []).map((u) => ({
          id: u.id,
          username: u.username,
          role: String(u.role || 'operator').toLowerCase(),
        }))
      );
    }

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const username = typeof data.username === 'string' ? data.username.trim() : '';
    const password = typeof data.password === 'string' ? data.password : '';
    const role = String(data.role || 'operator').toLowerCase();

    if (username.length < 3 || username.length > 50) {
      return jsonResponse(request, env, path, { error: 'Username harus 3–50 karakter.' }, 400);
    }
    if (password.length < 8 || password.length > 256) {
      return jsonResponse(request, env, path, { error: 'Password harus 8–256 karakter.' }, 400);
    }
    if (!VALID_ROLES.has(role)) {
      return jsonResponse(request, env, path, { error: 'Peran tidak valid.' }, 400);
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ? LIMIT 1')
      .bind(username)
      .first();
    if (existing) {
      return jsonResponse(request, env, path, { error: 'Username sudah terdaftar.' }, 409);
    }

    const passwordHash = await hashPassword(password);
    const inserted = await env.DB.prepare(
      'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?) RETURNING id, username, role'
    )
      .bind(username, passwordHash, role)
      .first();

    return jsonResponse(
      request,
      env,
      path,
      { success: true, id: inserted.id, username: inserted.username, role: inserted.role },
      201
    );
  }

  const userRoleMatch = path.match(/^\/api\/auth\/users\/(\d+)\/role$/);
  if (method === 'PUT' && userRoleMatch) {
    const auth = await requireAuth(request, env, path, ['admin']);
    if (!auth.ok) return auth.response;

    const userId = parseInt(userRoleMatch[1], 10);
    const targetUser = await env.DB.prepare(
      'SELECT id, username, role FROM users WHERE id = ? LIMIT 1'
    )
      .bind(userId)
      .first();
    if (!targetUser) {
      return jsonResponse(request, env, path, { error: 'Pengguna tidak ditemukan.' }, 404);
    }

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const newRole = String(data.role || '').toLowerCase();
    if (!VALID_ROLES.has(newRole)) {
      return jsonResponse(request, env, path, { error: 'Peran tidak valid.' }, 400);
    }

    if (String(targetUser.role || '').toLowerCase() === 'admin' && newRole !== 'admin') {
      const countRow = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM users WHERE LOWER(role) = 'admin'"
      ).first();
      if ((countRow?.cnt || 0) <= 1) {
        return jsonResponse(
          request,
          env,
          path,
          { error: 'Tidak dapat menurunkan peran satu-satunya Administrator tersisa.' },
          400
        );
      }
    }

    const update = await env.DB.prepare(
      "UPDATE users SET role = ? WHERE id = ? AND (LOWER(role) != 'admin' OR ? = 'admin' OR (SELECT COUNT(*) FROM users WHERE LOWER(role) = 'admin') > 1)"
    ).bind(newRole, userId, newRole).run();
    if (!update.meta?.changes) return jsonResponse(request, env, path, { error: 'Perubahan peran ditolak.' }, 409);
    return jsonResponse(request, env, path, {
      success: true,
      id: targetUser.id,
      username: targetUser.username,
      role: newRole,
    });
  }

  // ------------------------------------------
  // BRAND VISUAL SETTINGS
  // ------------------------------------------
  if (path === '/api/brand-images' && method === 'GET') {
    const record = await env.DB.prepare(
      'SELECT images_json FROM brand_settings ORDER BY id ASC LIMIT 1'
    ).first();
    if (!record || !record.images_json) {
      return jsonResponse(request, env, path, {});
    }
    try {
      const parsed = JSON.parse(record.images_json);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const sanitized = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (ALLOWED_BRAND_IMAGE_KEYS.has(k) && isValidImageSource(v)) {
            sanitized[k] = v.trim();
          }
        }
        return jsonResponse(request, env, path, sanitized);
      }
    } catch {
      // ignore corrupted JSON
    }
    return jsonResponse(request, env, path, {});
  }

  if (path === '/api/brand-images' && method === 'POST') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager']);
    if (!auth.ok) return auth.response;

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const rawImages =
      data.images && typeof data.images === 'object' && !Array.isArray(data.images)
        ? data.images
        : data;
    const sanitized = {};
    for (const [key, val] of Object.entries(rawImages)) {
      if (!ALLOWED_BRAND_IMAGE_KEYS.has(key)) continue;
      if (!isValidImageSource(val)) {
        return jsonResponse(
          request,
          env,
          path,
          { error: `Sumber gambar untuk ${key} tidak valid atau melebihi batas.` },
          400
        );
      }
      sanitized[key] = val.trim();
    }

    const serialized = JSON.stringify(sanitized);
    if (textEncoder.encode(serialized).length > 3_500_000) {
      return jsonResponse(
        request,
        env,
        path,
        { error: 'Total payload gambar melebihi batas maksimum 3.5 MB.' },
        413
      );
    }

    const existing = await env.DB.prepare('SELECT id FROM brand_settings ORDER BY id ASC LIMIT 1').first();
    const nowIso = new Date().toISOString();
    if (!existing) {
      await env.DB.prepare('INSERT INTO brand_settings (images_json, updated_at) VALUES (?, ?)')
        .bind(serialized, nowIso)
        .run();
    } else {
      await env.DB.prepare('UPDATE brand_settings SET images_json = ?, updated_at = ? WHERE id = ?')
        .bind(serialized, nowIso, existing.id)
        .run();
    }

    return jsonResponse(request, env, path, { success: true, images: sanitized });
  }

  // ------------------------------------------
  // ERP SYSTEM STATE SYNC
  // ------------------------------------------
  if (path === '/api/state' && method === 'GET') {
    const auth = await requireAuth(request, env, path);
    if (!auth.ok) return auth.response;

    const record = await env.DB.prepare(
      'SELECT state_json FROM system_state ORDER BY id ASC LIMIT 1'
    ).first();
    const revision = await stateRevision(record?.state_json);
    if (!record || !record.state_json) {
      return jsonResponse(request, env, path, null, 200, { 'X-RiceFlow-Revision': revision });
    }
    try {
      return jsonResponse(request, env, path, JSON.parse(record.state_json), 200, { 'X-RiceFlow-Revision': revision });
    } catch {
      return jsonResponse(request, env, path, { error: 'Data ERP tidak dapat dibaca.' }, 500);
    }
  }

  if (path === '/api/state' && method === 'POST') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'operator', 'kasir']);
    if (!auth.ok) return auth.response;

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) {
      return jsonResponse(request, env, path, { error: 'Payload state JSON tidak valid.' }, 400);
    }

    const requiredArrays = ['piles', 'inventory', 'productionBook', 'purchaseBook', 'salesBook', 'expenseBook', 'journal'];
    if (requiredArrays.some((key) => !Array.isArray(data[key]) || data[key].some((row) => !row || typeof row !== 'object' || Array.isArray(row)))) {
      return jsonResponse(request, env, path, { error: 'Struktur data ERP tidak lengkap.' }, 400);
    }
    const serialized = JSON.stringify(data);
    const nowIso = new Date().toISOString();
    const existing = await env.DB.prepare('SELECT id, state_json FROM system_state ORDER BY id ASC LIMIT 1').first();
    const revision = await stateRevision(existing?.state_json);
    const suppliedRevision = request.headers.get('X-RiceFlow-Revision');
    if (!suppliedRevision) return jsonResponse(request, env, path, { error: 'Muat ulang aplikasi sebelum menyimpan.' }, 428);
    if (suppliedRevision !== revision) return jsonResponse(request, env, path, { error: 'Data telah berubah. Muat ulang sebelum menyimpan.' }, 409);
    const guard = 'EXISTS (SELECT 1 FROM system_state WHERE updated_at = ? AND state_json = ? AND id = (SELECT MIN(id) FROM system_state))';
    const guarded = (sql, values = []) => env.DB.prepare(sql).bind(...values, nowIso, serialized);

    const stmts = [];
    if (!existing) {
      stmts.push(
        env.DB.prepare('INSERT INTO system_state (state_json, updated_at) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM system_state)').bind(
          serialized,
          nowIso
        )
      );
    } else {
      stmts.push(
        env.DB.prepare('UPDATE system_state SET state_json = ?, updated_at = ? WHERE id = ? AND state_json = ?').bind(
          serialized,
          nowIso,
          existing.id,
          existing.state_json
        )
      );
    }

    stmts.push(guarded('DELETE FROM inventory WHERE ' + guard));
    stmts.push(guarded('DELETE FROM production_book WHERE ' + guard));
    stmts.push(guarded('DELETE FROM journal WHERE ' + guard));

    const seenInv = new Set();
    if (Array.isArray(data.inventory)) {
      data.inventory.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        let id = String(item.id || `inv-${idx}`).slice(0, 100);
        if (seenInv.has(id)) id = `${id}-${idx}`.slice(0, 100);
        seenInv.add(id);
        const itemName = String(item.productName || item.name || 'Unknown').slice(0, 100);
        const qty = safeNumber(item.quantity, { min: 0, defaultValue: 0 }) ?? 0;
        const thresh = safeNumber(item.minimum_threshold, { min: 0, defaultValue: 1000 }) ?? 1000;
        stmts.push(
          guarded('INSERT INTO inventory (id, item_name, quantity, minimum_threshold) SELECT ?, ?, ?, ? WHERE ' + guard, [id, itemName, qty, thresh])
        );
      });
    }

    const seenProd = new Set();
    if (Array.isArray(data.productionBook)) {
      data.productionBook.forEach((prod, idx) => {
        if (!prod || typeof prod !== 'object') return;
        let id = String(prod.id || `prod-${idx}`).slice(0, 100);
        if (seenProd.has(id)) id = `${id}-${idx}`.slice(0, 100);
        seenProd.add(id);
        const dateStr = prod.date != null ? String(prod.date).slice(0, 50) : null;
        const inW =
          safeNumber(prod.totalInputWeight ?? prod.totalInput, { min: 0, defaultValue: 0 }) ?? 0;
        const outW =
          safeNumber(prod.totalOutputWeight ?? prod.totalOutput, { min: 0, defaultValue: 0 }) ?? 0;
        const yld = safeNumber(prod.yieldPercentage, { min: 0, max: 100, defaultValue: 0 }) ?? 0;
        stmts.push(
          guarded('INSERT INTO production_book (id, date, total_input_weight, total_output_weight, yield_percentage) SELECT ?, ?, ?, ?, ? WHERE ' + guard, [id, dateStr, inW, outW, yld])
        );
      });
    }

    const seenJrn = new Set();
    if (Array.isArray(data.journal)) {
      data.journal.forEach((jrn, idx) => {
        if (!jrn || typeof jrn !== 'object') return;
        let id = String(jrn.id || `jrn-${idx}`).slice(0, 100);
        if (seenJrn.has(id)) id = `${id}-${idx}`.slice(0, 100);
        seenJrn.add(id);
        const dateStr = jrn.date != null ? String(jrn.date).slice(0, 50) : null;
        const desc = jrn.description != null ? String(jrn.description).slice(0, 255) : null;
        stmts.push(
          guarded('INSERT INTO journal (id, date, description) SELECT ?, ?, ? WHERE ' + guard, [id, dateStr, desc])
        );
      });
    }

    const results = await env.DB.batch(stmts);
    if (!results[0]?.meta?.changes) return jsonResponse(request, env, path, { error: 'Perubahan bersamaan terdeteksi.' }, 409);
    return jsonResponse(request, env, path, { success: true }, 200, { 'X-RiceFlow-Revision': await stateRevision(serialized) });
  }

  // Shared Google calendar: only users with access to the logistics module.
  if (path === '/api/calendar/google/events' && method === 'GET') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;
    const params = new URL(request.url).searchParams;
    const result = await listGoogleCalendar(env, params.get('from'), params.get('to'));
    return jsonResponse(request, env, path, result.data, result.status);
  }
  if (path === '/api/calendar/google/sync' && method === 'POST') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;
    const {tooLarge,data} = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, {error:'Payload terlalu besar.'},413);
    if (!data) return jsonResponse(request, env, path, {error:'Format JSON tidak valid.'},400);
    const result = await publishGoogleCalendar(env, data.ids);
    return jsonResponse(request, env, path, result.data, result.status);
  }

  const googleEventMatch = path.match(/^\/api\/calendar\/google\/events\/([^/]+)$/);
  if ((path === '/api/calendar/google/events' && method === 'POST') ||
      (googleEventMatch && (method === 'PUT' || method === 'DELETE'))) {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;
    const {tooLarge,data} = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, {error:'Payload terlalu besar.'},413);
    if (!data) return jsonResponse(request, env, path, {error:'Format JSON tidak valid.'},400);
    let id = null;
    try { id = googleEventMatch ? decodeURIComponent(googleEventMatch[1]) : null; } catch {
      return jsonResponse(request, env, path, {error:'ID acara tidak valid.'},400);
    }
    const result = await mutateGoogleCalendar(env, method, id, data);
    return jsonResponse(request, env, path, result.data, result.status);
  }

  // ------------------------------------------
  // CORETAX FINANCE ENDPOINTS
  // ------------------------------------------
  if (path === '/api/finance/purchases') {
    if (method === 'GET') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
      if (!auth.ok) return auth.response;
      const { results } = await env.DB.prepare(
        'SELECT * FROM purchases ORDER BY date DESC, id DESC'
      ).all();
      return jsonResponse(request, env, path, results || []);
    }
    if (method === 'POST') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir', 'operator']);
      if (!auth.ok) return auth.response;
      const { tooLarge, data } = await readJsonBody(request);
      if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
      if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

      const supplierName = typeof data.supplier_name === 'string' ? data.supplier_name.trim() : '';
      if (!supplierName || supplierName.length > 100) {
        return jsonResponse(
          request,
          env,
          path,
          { error: 'supplier_name wajib diisi (maks 100 karakter).' },
          400
        );
      }

      const parsedDue = parseIsoDate(data.due_date);
      if (!parsedDue.ok) {
        return jsonResponse(request, env, path, { error: 'Format due_date tidak valid (YYYY-MM-DD).' }, 400);
      }

      const qtyKg = safeNumber(data.qty_kg, { min: 0.0001, defaultValue: null });
      const pricePerKg = safeNumber(data.price_per_kg, { min: 0, defaultValue: 0 });
      const dpp = safeNumber(data.dpp, { min: 0, defaultValue: 0 });
      const ppn = safeNumber(data.ppn, { min: 0, defaultValue: 0 });
      if (qtyKg === null || pricePerKg === null || dpp === null || ppn === null) {
        return jsonResponse(request, env, path, { error: 'Nilai qty_kg, harga, dpp, atau ppn tidak valid.' }, 400);
      }

      const computedTotal = Math.round(qtyKg * pricePerKg * 100) / 100;
      let totalAmount = safeNumber(data.total_amount, { min: 0, defaultValue: computedTotal });
      if (totalAmount === null) {
        return jsonResponse(request, env, path, { error: 'Nilai total_amount tidak valid.' }, 400);
      }
      if (computedTotal > 0 && totalAmount <= 0) totalAmount = computedTotal;

      const itemName = String(data.item_name || 'Gabah').slice(0, 100);
      const paymentStatus = String(data.payment_status || 'DP').slice(0, 50);
      const checkNumber = String(data.check_number || '').slice(0, 50);
      const nowIso = new Date().toISOString();

      const inserted = await env.DB.prepare(
        'INSERT INTO purchases (date, supplier_name, item_name, qty_kg, price_per_kg, dpp, ppn, total_amount, payment_status, check_number, due_date) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *'
      )
        .bind(
          nowIso,
          supplierName,
          itemName,
          qtyKg,
          pricePerKg,
          dpp,
          ppn,
          totalAmount,
          paymentStatus,
          checkNumber,
          parsedDue.value
        )
        .first();

      return jsonResponse(request, env, path, { success: true, purchase: inserted }, 201);
    }
  }

  if (path === '/api/finance/sales') {
    if (method === 'GET') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
      if (!auth.ok) return auth.response;
      const { results } = await env.DB.prepare(
        'SELECT * FROM sales ORDER BY date DESC, id DESC'
      ).all();
      return jsonResponse(request, env, path, results || []);
    }
    if (method === 'POST') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
      if (!auth.ok) return auth.response;
      const { tooLarge, data } = await readJsonBody(request);
      if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
      if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

      const customerName = typeof data.customer_name === 'string' ? data.customer_name.trim() : '';
      if (!customerName || customerName.length > 100) {
        return jsonResponse(
          request,
          env,
          path,
          { error: 'customer_name wajib diisi (maks 100 karakter).' },
          400
        );
      }

      const parsedDue = parseIsoDate(data.due_date);
      if (!parsedDue.ok) {
        return jsonResponse(request, env, path, { error: 'Format due_date tidak valid (YYYY-MM-DD).' }, 400);
      }

      const qtyZakNum = safeNumber(data.qty_zak, { min: 1, defaultValue: null });
      const kgPerZak = safeNumber(data.kg_per_zak, { min: 0.1, defaultValue: 25 });
      const pricePerKg = safeNumber(data.price_per_kg, { min: 0, defaultValue: 0 });
      const dpp = safeNumber(data.dpp, { min: 0, defaultValue: 0 });
      const ppn = safeNumber(data.ppn, { min: 0, defaultValue: 0 });
      if (qtyZakNum === null || kgPerZak === null || pricePerKg === null || dpp === null || ppn === null) {
        return jsonResponse(request, env, path, { error: 'Nilai qty_zak, kg_per_zak, atau harga tidak valid.' }, 400);
      }

      const qtyZak = Math.floor(qtyZakNum);
      const totalKg = safeNumber(data.total_kg, { min: 0.1, defaultValue: qtyZak * kgPerZak });
      if (totalKg === null) {
        return jsonResponse(request, env, path, { error: 'Nilai total_kg tidak valid.' }, 400);
      }
      const totalAmount = safeNumber(data.total_amount, {
        min: 0,
        defaultValue: Math.round(totalKg * pricePerKg * 100) / 100,
      });
      if (totalAmount === null) {
        return jsonResponse(request, env, path, { error: 'Nilai total_amount tidak valid.' }, 400);
      }

      const brandName = String(data.brand_name || 'Beras Busur').slice(0, 100);
      const paymentStatus = String(data.payment_status || 'Piutang').slice(0, 50);
      const checkNumber = String(data.check_number || '').slice(0, 50);
      const nowIso = new Date().toISOString();

      const inserted = await env.DB.prepare(
        'INSERT INTO sales (date, customer_name, brand_name, qty_zak, kg_per_zak, total_kg, price_per_kg, dpp, ppn, total_amount, payment_status, check_number, due_date) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *'
      )
        .bind(
          nowIso,
          customerName,
          brandName,
          qtyZak,
          kgPerZak,
          totalKg,
          pricePerKg,
          dpp,
          ppn,
          totalAmount,
          paymentStatus,
          checkNumber,
          parsedDue.value
        )
        .first();

      return jsonResponse(request, env, path, { success: true, sale: inserted }, 201);
    }
  }

  if (path === '/api/finance/expenses') {
    if (method === 'GET') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
      if (!auth.ok) return auth.response;
      const { results } = await env.DB.prepare(
        'SELECT * FROM expenses ORDER BY date DESC, id DESC'
      ).all();
      return jsonResponse(request, env, path, results || []);
    }
    if (method === 'POST') {
      const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir', 'operator']);
      if (!auth.ok) return auth.response;
      const { tooLarge, data } = await readJsonBody(request);
      if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
      if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

      const description = typeof data.description === 'string' ? data.description.trim() : '';
      if (!description || description.length > 255) {
        return jsonResponse(
          request,
          env,
          path,
          { error: 'description wajib diisi (maks 255 karakter).' },
          400
        );
      }

      const amount = safeNumber(data.amount, { min: 0.01, defaultValue: null });
      if (amount === null) {
        return jsonResponse(request, env, path, { error: 'Nominal pengeluaran harus lebih besar dari 0.' }, 400);
      }

      const category = String(data.category || 'Lain-lain').slice(0, 100);
      const paymentType = String(data.payment_type || 'Tunai').slice(0, 50);
      const nowIso = new Date().toISOString();

      const inserted = await env.DB.prepare(
        'INSERT INTO expenses (date, category, description, payment_type, amount) VALUES (?, ?, ?, ?, ?) RETURNING *'
      )
        .bind(nowIso, category, description, paymentType, amount)
        .first();

      return jsonResponse(request, env, path, { success: true, expense: inserted }, 201);
    }
  }

  // Excel CoreTax Export
  if (method === 'GET' && path === '/api/finance/export/laba-rugi') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;

    const [salesRes, purchasesRes, expensesRes] = await env.DB.batch([
      env.DB.prepare('SELECT total_amount FROM sales'),
      env.DB.prepare('SELECT item_name, total_amount FROM purchases'),
      env.DB.prepare('SELECT category, amount FROM expenses'),
    ]);

    const sales = salesRes.results || [];
    const purchases = purchasesRes.results || [];
    const expenses = expensesRes.results || [];

    const totalPendapatan = sales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);

    let pembelianBerasGabah = 0;
    let pembelianKemasan = 0;
    for (const p of purchases) {
      const name = String(p.item_name || '').toLowerCase();
      const amt = Number(p.total_amount) || 0;
      if (name.includes('gabah') || name.includes('beras') || name.includes('gkg') || name.includes('gkp')) {
        pembelianBerasGabah += amt;
      } else if (name.includes('kemasan') || name.includes('karung') || name.includes('zak')) {
        pembelianKemasan += amt;
      }
    }

    let ongkosKuli = 0;
    let ongkosTruk = 0;
    let biayaUtilitas = 0;
    let biayaOperasional = 0;
    for (const e of expenses) {
      const cat = String(e.category || '').toLowerCase();
      const amt = Number(e.amount) || 0;
      if (cat.includes('kuli')) {
        ongkosKuli += amt;
      } else if (cat.includes('truk')) {
        ongkosTruk += amt;
      } else if (cat.includes('pln') || cat.includes('pdam') || cat.includes('solar') || cat.includes('listrik')) {
        biayaUtilitas += amt;
      } else {
        biayaOperasional += amt;
      }
    }

    const totalHpp = pembelianBerasGabah + pembelianKemasan + ongkosKuli + ongkosTruk + biayaUtilitas;
    const labaBruto = totalPendapatan - totalHpp;
    const labaBersih = labaBruto - biayaOperasional;

    const sheetRows = [
      ['Kategori', 'Jumlah (Rp)'],
      ['PENDAPATAN', ''],
      ['Peredaran Bruto Usaha', totalPendapatan],
      ['', ''],
      ['HARGA POKOK PENJUALAN (HPP)', ''],
      ['Pembelian Gabah & Beras', pembelianBerasGabah],
      ['Pembelian Kemasan / Karung', pembelianKemasan],
      ['Ongkos Kuli', ongkosKuli],
      ['Ongkos Truk', ongkosTruk],
      ['Biaya Utilitas (PLN/PDAM/Solar)', biayaUtilitas],
      ['Total HPP', totalHpp],
      ['', ''],
      ['LABA BRUTO USAHA', labaBruto],
      ['', ''],
      ['BIAYA & ADMINISTRASI', ''],
      ['Biaya Operasional Lainnya', biayaOperasional],
      ['', ''],
      ['LABA BERSIH SEBELUM PAJAK', labaBersih],
    ];

    const xlsxBytes = buildXlsxBytes(sheetRows);
    const headers = buildSecurityHeaders(request, env, path, {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="Laporan_Laba_Rugi_CoreTax.xlsx"',
    });
    return new Response(xlsxBytes, { status: 200, headers });
  }

  // Payment Management & Reorder
  const payMatch = path.match(/^\/api\/finance\/purchases\/(\d+)\/pay$/);
  if (method === 'POST' && payMatch) {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;

    const id = parseInt(payMatch[1], 10);
    const existing = await env.DB.prepare('SELECT * FROM purchases WHERE id = ? LIMIT 1').bind(id).first();
    if (!existing) return jsonResponse(request, env, path, { error: 'Pembelian tidak ditemukan.' }, 404);

    const nowIso = new Date().toISOString();
    const updated = await env.DB.prepare(
      "UPDATE purchases SET payment_status = 'Lunas', paid_at = ? WHERE id = ? RETURNING *"
    )
      .bind(nowIso, id)
      .first();

    await env.DB.prepare('INSERT INTO ai_logs (timestamp, action, details) VALUES (?, ?, ?)')
      .bind(
        nowIso,
        'Payment Marked as Lunas',
        `Supplier: ${existing.supplier_name} | Amount: ${existing.total_amount} | Check: ${existing.check_number || ''}`
      )
      .run();

    return jsonResponse(request, env, path, { success: true, purchase: updated });
  }

  const dueMatch = path.match(/^\/api\/finance\/purchases\/(\d+)\/due-date$/);
  if (method === 'POST' && dueMatch) {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;

    const id = parseInt(dueMatch[1], 10);
    const existing = await env.DB.prepare('SELECT id FROM purchases WHERE id = ? LIMIT 1').bind(id).first();
    if (!existing) return jsonResponse(request, env, path, { error: 'Pembelian tidak ditemukan.' }, 404);

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data || !data.due_date) {
      return jsonResponse(request, env, path, { error: 'due_date wajib diisi.' }, 400);
    }

    const parsedDue = parseIsoDate(data.due_date);
    if (!parsedDue.ok || !parsedDue.value) {
      return jsonResponse(request, env, path, { error: 'Format due_date tidak valid.' }, 400);
    }

    const updated = await env.DB.prepare('UPDATE purchases SET due_date = ? WHERE id = ? RETURNING *')
      .bind(parsedDue.value, id)
      .first();

    return jsonResponse(request, env, path, { success: true, purchase: updated });
  }

  if (method === 'GET' && path === '/api/finance/payments/pending') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;

    const { results } = await env.DB.prepare(
      "SELECT * FROM purchases WHERE payment_status != 'Lunas' ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, id DESC"
    ).all();

    const nowDateStr = new Date().toISOString().slice(0, 10);
    const nowMidnight = Date.parse(`${nowDateStr}T00:00:00.000Z`);

    const out = (results || []).map((p) => {
      let daysUntilDue = null;
      let isOverdue = false;
      let isUrgent = false;
      if (p.due_date) {
        const dueDateStr = String(p.due_date).slice(0, 10);
        const dueMidnight = Date.parse(`${dueDateStr}T00:00:00.000Z`);
        if (Number.isFinite(dueMidnight)) {
          daysUntilDue = Math.round((dueMidnight - nowMidnight) / 86400000);
          isOverdue = daysUntilDue < 0;
          isUrgent = daysUntilDue >= 0 && daysUntilDue <= 1;
        }
      }
      return {
        ...p,
        days_until_due: daysUntilDue,
        is_overdue: isOverdue,
        is_urgent: isUrgent,
      };
    });

    return jsonResponse(request, env, path, out);
  }

  if (method === 'GET' && path === '/api/finance/reorder-suggestions') {
    const auth = await requireAuth(request, env, path, ['admin', 'manager', 'kasir']);
    if (!auth.ok) return auth.response;

    const { results: lowStock } = await env.DB.prepare(
      'SELECT id, item_name, quantity, minimum_threshold FROM inventory WHERE quantity < minimum_threshold'
    ).all();

    const suggestions = [];
    for (const item of lowStock || []) {
      const recentPurchase = await env.DB.prepare(
        'SELECT supplier_name, price_per_kg FROM purchases WHERE LOWER(item_name) LIKE ? ORDER BY date DESC LIMIT 1'
      )
        .bind(`%${String(item.item_name || '').toLowerCase()}%`)
        .first();

      suggestions.push({
        item_id: item.id,
        item_name: item.item_name,
        current_qty: item.quantity,
        minimum_threshold: item.minimum_threshold,
        shortage: (item.minimum_threshold || 0) - (item.quantity || 0),
        last_supplier: recentPurchase?.supplier_name || 'Tidak diketahui',
        last_price_per_kg: recentPurchase?.price_per_kg || 0,
      });
    }

    return jsonResponse(request, env, path, suggestions);
  }

  // ------------------------------------------
  // ASK RICEFLOW AI
  // ------------------------------------------
  if (method === 'POST' && path === '/api/ai/ask') {
    const auth = await requireAuth(request, env, path);
    if (!auth.ok) return auth.response;

    if (!env.GEMINI_API_KEY) {
      return jsonResponse(
        request,
        env,
        path,
        { error: 'GEMINI_API_KEY belum dikonfigurasi di Cloudflare Worker Secrets.' },
        500
      );
    }

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const userQuery = typeof data.query === 'string' ? data.query.trim() : '';
    if (!userQuery) {
      return jsonResponse(request, env, path, { error: 'Query wajib diisi.' }, 400);
    }
    if (userQuery.length > 2000) {
      return jsonResponse(request, env, path, { error: 'Pertanyaan terlalu panjang (maks 2000 karakter).' }, 400);
    }

    const { results: inventory } = await env.DB.prepare(
      'SELECT item_name, quantity, minimum_threshold FROM inventory'
    ).all();

    let context = `System Data for RiceFlow ERP:\nInventory Items: ${(inventory || []).length}\n`;
    for (const item of inventory || []) {
      context += `- ${item.item_name}: ${item.quantity} kg (Min: ${item.minimum_threshold})\n`;
    }

    if (auth.user.role === 'operator') {
      const { results: prodRows } = await env.DB.prepare(
        'SELECT id, date, total_input_weight, total_output_weight, yield_percentage FROM production_book ORDER BY date DESC LIMIT 5'
      ).all();
      context += `\nRecent Production Batches:\n`;
      for (const p of prodRows || []) {
        context += `- ${p.date || '-'}: Input ${p.total_input_weight} kg -> Output ${p.total_output_weight} kg (${p.yield_percentage}%)\n`;
      }
    } else {
      const [salesRes, purchasesRes, pendingRes] = await env.DB.batch([
        env.DB.prepare('SELECT total_amount FROM sales'),
        env.DB.prepare('SELECT total_amount FROM purchases'),
        env.DB.prepare("SELECT total_amount FROM purchases WHERE payment_status != 'Lunas'"),
      ]);
      const totalSales = (salesRes.results || []).reduce((a, s) => a + (Number(s.total_amount) || 0), 0);
      const totalPurchases = (purchasesRes.results || []).reduce(
        (a, p) => a + (Number(p.total_amount) || 0),
        0
      );
      const totalUnpaid = (pendingRes.results || []).reduce(
        (a, p) => a + (Number(p.total_amount) || 0),
        0
      );
      context +=
        `\nFinancials:\n` +
        `- Total Sales: Rp ${totalSales.toLocaleString('id-ID')}\n` +
        `- Total Purchases: Rp ${totalPurchases.toLocaleString('id-ID')}\n` +
        `- Total Unpaid Debt (Tagihan): Rp ${totalUnpaid.toLocaleString('id-ID')}\n`;
    }

    const prompt =
      `You are the RiceFlow ERP AI Assistant. Be concise, helpful, and use clear Indonesian. ` +
      `Use only the provided live data to answer.\n\n${context}\nUser Question: ${userQuery}`;

    const aiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!aiRes.ok) {
      return jsonResponse(request, env, path, { error: 'Layanan AI sedang tidak tersedia.' }, 502);
    }

    const aiPayload = await aiRes.json().catch(() => null);
    const answer = aiPayload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!answer) {
      return jsonResponse(request, env, path, { error: 'Respons AI kosong atau tidak valid.' }, 502);
    }

    await env.DB.prepare('INSERT INTO ai_logs (timestamp, action, details) VALUES (?, ?, ?)')
      .bind(new Date().toISOString(), 'Ask RiceFlow AI', `Q: ${userQuery.slice(0, 80)}`)
      .run();

    return jsonResponse(request, env, path, { success: true, answer });
  }

  // ------------------------------------------
  // WEIGHBRIDGE HARDWARE WEBHOOK
  // ------------------------------------------
  if (method === 'POST' && path === '/api/webhooks/weighbridge') {
    const expectedKey = env.WEIGHBRIDGE_API_KEY || '';
    if (!expectedKey) {
      return jsonResponse(
        request,
        env,
        path,
        { error: 'Weighbridge API key belum dikonfigurasi di server.' },
        500
      );
    }
    const providedKey = request.headers.get('X-API-KEY') || '';
    if (!providedKey || !(await timingSafeStringEqual(providedKey, expectedKey))) {
      return jsonResponse(request, env, path, { error: 'Unauthorized API Key' }, 401);
    }

    const { tooLarge, data } = await readJsonBody(request);
    if (tooLarge) return jsonResponse(request, env, path, { error: 'Payload terlalu besar.' }, 413);
    if (!data) return jsonResponse(request, env, path, { error: 'Format JSON tidak valid.' }, 400);

    const netWeight = safeNumber(data.net, { min: 0, max: 500_000, defaultValue: 0 });
    if (netWeight === null) {
      return jsonResponse(request, env, path, { error: 'Nilai berat bersih (net) tidak valid.' }, 400);
    }

    const nowIso = new Date().toISOString();
    if (netWeight <= 0) {
      const action = 'Weighbridge Plate Logged (Pending Weight)';
      const details = `Payload received with net_weight=${netWeight}kg: ${JSON.stringify(data).slice(0, 500)}`;
      await env.DB.prepare('INSERT INTO ai_logs (timestamp, action, details) VALUES (?, ?, ?)')
        .bind(nowIso, action, details)
        .run();
      return jsonResponse(
        request,
        env,
        path,
        { success: true, action_taken: action, details },
        202
      );
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse(
        request,
        env,
        path,
        { success: false, error: 'GEMINI_API_KEY belum dikonfigurasi.' },
        500
      );
    }

    const safePayloadSnippet = JSON.stringify(data).slice(0, 2000);
    const prompt =
      `You are the RiceFlow Automated Parsing AI.\n` +
      `A truck has just weighed in. Payload: ${safePayloadSnippet}\n\n` +
      `Determine if this is a Purchase of Gabah from a Supplier, or a Sale of Beras to a Customer.\n` +
      `Return ONLY valid JSON with: {"transaction_type":"Purchase"|"Sale","party_name":"string","item_name":"string","net_weight_kg":${netWeight},"estimated_price_per_kg":7000}`;

    const aiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!aiRes.ok) {
      return jsonResponse(request, env, path, { success: false, error: 'Gemini Failed' }, 502);
    }

    const aiJson = await aiRes.json().catch(() => null);
    const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return jsonResponse(
        request,
        env,
        path,
        { success: false, error: 'AI returned invalid JSON' },
        422
      );
    }

    const txType = parsed?.transaction_type;
    const qty = safeNumber(parsed?.net_weight_kg, { min: 0.0001, max: 500_000, defaultValue: netWeight });
    const price = safeNumber(parsed?.estimated_price_per_kg, { min: 0, max: 1_000_000, defaultValue: 0 });
    if (qty === null || price === null) {
      return jsonResponse(request, env, path, { success: false, error: 'Invalid parsed weight/price' }, 422);
    }
    const total = Math.round(qty * price * 100) / 100;
    const partyName = String(parsed?.party_name || 'Unknown').trim().slice(0, 100) || 'Unknown';

    if (txType === 'Purchase') {
      const itemName = String(parsed?.item_name || 'Gabah').trim().slice(0, 100) || 'Gabah';
      await env.DB.prepare(
        "INSERT INTO purchases (date, supplier_name, item_name, qty_kg, price_per_kg, total_amount, payment_status) VALUES (?, ?, ?, ?, ?, ?, 'DP')"
      )
        .bind(nowIso, partyName, itemName, qty, price, total)
        .run();
      const action = 'Automated Purchase Saved';
      const details = `Supplier: ${partyName}, Qty: ${qty}kg, Total: Rp${total.toLocaleString('id-ID')}`;
      await env.DB.prepare('INSERT INTO ai_logs (timestamp, action, details) VALUES (?, ?, ?)')
        .bind(nowIso, action, details)
        .run();
      return jsonResponse(request, env, path, { success: true, action_taken: action, details });
    }

    if (txType === 'Sale') {
      const brandName = String(parsed?.item_name || 'Beras Premium').trim().slice(0, 100) || 'Beras Premium';
      await env.DB.prepare(
        "INSERT INTO sales (date, customer_name, brand_name, total_kg, price_per_kg, total_amount, payment_status) VALUES (?, ?, ?, ?, ?, ?, 'Piutang')"
      )
        .bind(nowIso, partyName, brandName, qty, price, total)
        .run();
      const action = 'Automated Sale Saved';
      const details = `Customer: ${partyName}, Qty: ${qty}kg, Total: Rp${total.toLocaleString('id-ID')}`;
      await env.DB.prepare('INSERT INTO ai_logs (timestamp, action, details) VALUES (?, ?, ?)')
        .bind(nowIso, action, details)
        .run();
      return jsonResponse(request, env, path, { success: true, action_taken: action, details });
    }

    return jsonResponse(request, env, path, { success: false, error: 'Unclassified transaction_type' }, 422);
  }

  return jsonResponse(request, env, path, { error: 'Endpoint tidak ditemukan.' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    console.log(JSON.stringify({ event: 'api_request', method: request.method, path }));

    try {
      return await handleApiRequest(request, env, path);
    } catch (err) {
      const refId = `REF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      console.error(
        JSON.stringify({
          event: 'unhandled_error',
          reference: refId,
          path,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonResponse(
        request,
        env,
        path,
        { error: 'Terjadi kesalahan internal server.', reference: refId },
        500
      );
    }
  },
};
