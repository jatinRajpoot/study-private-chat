require('dotenv').config();

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { Server } = require('socket.io');

const cloudSync = require('./src/cloudSync');
const gemini = require('./src/gemini');

const PORT = Number(process.env.PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'chat.db');

async function startServer() {
  console.log(`Booting Study & Private Chat server (Node ${process.version}, PORT ${PORT})...`);
  await cloudSync.restoreDatabaseIfAvailable(DB_PATH);

  const db = require('./src/db');
  const auth = require('./src/auth');
  cloudSync.attachDatabase(db.DB_PATH, db.db);
  db.onWrite((immediate) => cloudSync.scheduleSync(immediate));

const PFX_PATH = path.join(__dirname, 'data', 'server.pfx');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  transports: ['websocket', 'polling'],
  perMessageDeflate: false,
  pingInterval: 15000,
  pingTimeout: 10000,
});

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (anti-XSS, anti-clickjacking, block browser screen-capture APIs, no caching)
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.basemaps.cartocdn.com https://server.arcgisonline.com https://tile.openstreetmap.org https://*.tile.openstreetmap.org; media-src 'self' blob:; connect-src 'self' ws: wss:; frame-src 'self' https://www.openstreetmap.org; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'display-capture=(), camera=(self), microphone=(self), geolocation=(self), usb=()'
  );
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

const ICON_PRESET_SVGS = {
  study: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#4F46E5"/><path fill="#FFFFFF" d="M24,34 C33,31 44,33 52,38 L52,76 C44,71 33,70 24,73 Z"/><path fill="#FFFFFF" d="M84,34 C75,31 64,33 56,38 L56,76 C64,71 75,70 84,73 Z"/><rect x="52" y="38" width="4" height="38" fill="#C7D2FE"/></svg>`,
  notes: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#0F766E"/><rect x="28" y="22" width="52" height="64" rx="8" fill="#FFFFFF"/><rect x="38" y="36" width="32" height="5" rx="2.5" fill="#0F766E"/><rect x="38" y="48" width="32" height="5" rx="2.5" fill="#0F766E"/><rect x="38" y="60" width="22" height="5" rx="2.5" fill="#0F766E"/></svg>`,
  calculator: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#1E293B"/><rect x="26" y="20" width="56" height="68" rx="10" fill="#FFFFFF"/><rect x="34" y="28" width="40" height="14" rx="4" fill="#0EA5E9"/><circle cx="40" cy="54" r="5" fill="#334155"/><circle cx="54" cy="54" r="5" fill="#334155"/><circle cx="68" cy="54" r="5" fill="#F59E0B"/><circle cx="40" cy="68" r="5" fill="#334155"/><circle cx="54" cy="68" r="5" fill="#334155"/><circle cx="68" cy="68" r="5" fill="#F59E0B"/></svg>`,
  calendar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#BE123C"/><rect x="24" y="28" width="60" height="56" rx="10" fill="#FFFFFF"/><rect x="24" y="28" width="60" height="16" rx="6" fill="#FB7185"/><rect x="36" y="20" width="6" height="14" rx="3" fill="#FFE4E6"/><rect x="66" y="20" width="6" height="14" rx="3" fill="#FFE4E6"/><rect x="36" y="54" width="12" height="12" rx="3" fill="#BE123C"/><rect x="54" y="54" width="18" height="5" rx="2.5" fill="#FDA4AF"/><rect x="54" y="63" width="14" height="5" rx="2.5" fill="#FDA4AF"/></svg>`,
};

// Dynamic manifest & icon so Admin name/icon updates reflect live without rebuilding APK
app.get('/manifest.json', (_req, res) => {
  const settings = db.getSettings();
  const title = settings.appTitle || 'Study';
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({
    id: '/',
    name: title,
    short_name: title.slice(0, 20),
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b0f19',
    theme_color: '#0b0f19',
    description: `${title} workspace`,
    icons: [
      {
        src: `/icon.svg?v=${encodeURIComponent(settings.appIconPreset || 'study')}`,
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any maskable',
      },
    ],
  });
});

app.get('/icon.svg', (_req, res) => {
  const settings = db.getSettings();
  const svg = ICON_PRESET_SVGS[settings.appIconPreset] || ICON_PRESET_SVGS.study;
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.send(svg);
});

app.use(
  express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
      if (/\.(html|js|css|json)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// --- Live Over-The-Air (OTA) App Version Tracking ---
const PUBLIC_DIR = path.join(__dirname, 'public');
const WATCHED_ASSETS = ['index.html', 'styles.css', 'chat.js', 'gemini.js', 'security.js', 'updater.js', 'sw.js', 'manifest.json', 'admin.html', 'admin.js'];
const WATCHED_BACKEND = ['server.js', 'package.json', 'src/db.js', 'src/auth.js', 'src/gemini.js'];
let manualBumpNonce = 0;
let currentAppVersion = '';
let currentAppUpdatedAt = new Date().toISOString();

function computeAppVersion() {
  const hash = crypto.createHash('sha1');
  hash.update(`nonce:${manualBumpNonce}|`);
  for (const file of WATCHED_ASSETS) {
    const full = path.join(PUBLIC_DIR, file);
    try {
      const stat = fs.statSync(full);
      hash.update(`pub:${file}:${stat.size}:${Math.floor(stat.mtimeMs)}|`);
    } catch {
      // file may not exist yet
    }
  }
  for (const file of WATCHED_BACKEND) {
    const full = path.join(__dirname, file);
    try {
      const stat = fs.statSync(full);
      hash.update(`srv:${file}:${stat.size}:${Math.floor(stat.mtimeMs)}|`);
    } catch {
      // ignore
    }
  }
  return hash.digest('hex').slice(0, 12);
}

function broadcastAppUpdate() {
  currentAppVersion = computeAppVersion();
  currentAppUpdatedAt = new Date().toISOString();
  io.emit('app_update_available', { version: currentAppVersion, updatedAt: currentAppUpdatedAt });
  adminNs.emit('app_update_available', { version: currentAppVersion, updatedAt: currentAppUpdatedAt });
  console.log(`[OTA] Pushed live update -> version ${currentAppVersion}`);
}

currentAppVersion = computeAppVersion();

let watchDebounce = null;
try {
  fs.watch(PUBLIC_DIR, (_eventType, filename) => {
    if (!filename || !WATCHED_ASSETS.includes(String(filename))) return;
    clearTimeout(watchDebounce);
    watchDebounce = setTimeout(() => {
      const nextVersion = computeAppVersion();
      if (nextVersion && nextVersion !== currentAppVersion) {
        broadcastAppUpdate();
      }
    }, 500);
  });
} catch {
  // fs.watch may not be supported on some filesystems
}

app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ version: currentAppVersion, updatedAt: currentAppUpdatedAt });
});

// Simple in-memory brute-force / rate limiter
const loginAttempts = new Map();
const MAX_LOGIN_FAILS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function checkRateLimit(key) {
  const entry = loginAttempts.get(key);
  if (!entry) return { blocked: false };
  if (entry.blockedUntil && Date.now() < entry.blockedUntil) {
    const mins = Math.ceil((entry.blockedUntil - Date.now()) / 60000);
    return { blocked: true, mins };
  }
  if (entry.blockedUntil && Date.now() >= entry.blockedUntil) {
    loginAttempts.delete(key);
  }
  return { blocked: false };
}

function recordLoginFailure(key) {
  const entry = loginAttempts.get(key) || { count: 0, blockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_LOGIN_FAILS) {
    entry.blockedUntil = Date.now() + LOCKOUT_MS;
    entry.count = 0;
  }
  loginAttempts.set(key, entry);
  return entry.blockedUntil > Date.now();
}

function clearLoginFailures(key) {
  loginAttempts.delete(key);
}

// --- Helpers ---
function cleanIpAddress(raw = '') {
  return String(raw || '').trim().replace(/^::ffff:/i, '');
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return cleanIpAddress(fwd.split(',')[0]);
  }
  return cleanIpAddress(req.socket?.remoteAddress || '');
}

function getSocketClientIp(socket) {
  const fwd = socket?.handshake?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return cleanIpAddress(fwd.split(',')[0]);
  }
  return cleanIpAddress(socket?.handshake?.address || '');
}

function isPrivateOrLocalIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
}

const ipGeoCache = new Map(); // ip -> { at, lat, lng, label }
const IP_GEO_CACHE_TTL_MS = 30 * 60 * 1000;

async function lookupIpGeolocation(ip) {
  const clean = cleanIpAddress(ip);
  if (isPrivateOrLocalIp(clean)) return null;

  const cached = ipGeoCache.get(clean);
  if (cached && Date.now() - cached.at < IP_GEO_CACHE_TTL_MS) {
    return cached;
  }

  // Provider 1: ipwho.is (free HTTPS, no API key)
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(clean)}`, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success !== false && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        const parts = [data.city, data.region, data.country].filter(Boolean);
        const entry = {
          at: Date.now(),
          lat: data.latitude,
          lng: data.longitude,
          label: parts.length ? `Approx IP: ${parts.join(', ')}` : 'Approx IP location',
        };
        ipGeoCache.set(clean, entry);
        return entry;
      }
    }
  } catch {}

  // Provider 2: ipapi.co fallback
  try {
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(clean)}/json/`, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json', 'User-Agent': 'StudyPrivateChat/1.0' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        const parts = [data.city, data.region, data.country_name].filter(Boolean);
        const entry = {
          at: Date.now(),
          lat: data.latitude,
          lng: data.longitude,
          label: parts.length ? `Approx IP: ${parts.join(', ')}` : 'Approx IP location',
        };
        ipGeoCache.set(clean, entry);
        return entry;
      }
    }
  } catch {}

  return null;
}

async function resolveIpLocationFallback(userId, clientIp, forceWhenGpsOff = false) {
  try {
    const settings = db.getSettings();
    if (settings.permissions && settings.permissions.location === false) return;
    const freshUser = db.getUserById(userId);
    if (!freshUser || !freshUser.is_active) return;

    const existing = db.getUserLocationById(userId);
    const hasExistingCoords = existing && existing.latitude != null && existing.longitude != null;
    const existingUpdatedMs = existing ? parseUtcTimestampMs(existing.updated_at) : 0;
    const hasRecentRealGps =
      hasExistingCoords &&
      String(existing.provider || '').toLowerCase() !== 'ip' &&
      existingUpdatedMs > 0 &&
      Date.now() - existingUpdatedMs < 10 * 60 * 1000;

    // Never overwrite a fresh real GPS fix with a coarse IP location
    if (hasRecentRealGps) return;
    // If we already have a recent IP fix (<2 min) and this wasn't an explicit GPS-off error, skip
    if (
      !forceWhenGpsOff &&
      hasExistingCoords &&
      String(existing.provider || '').toLowerCase() === 'ip' &&
      existingUpdatedMs > 0 &&
      Date.now() - existingUpdatedMs < 2 * 60 * 1000
    ) {
      return;
    }

    const geo = await lookupIpGeolocation(clientIp);
    if (!geo) return;

    const saved = db.upsertUserLocation(userId, {
      latitude: geo.lat,
      longitude: geo.lng,
      accuracy: 5000,
      speed: 0,
      heading: null,
      provider: 'ip',
      steps: existing?.steps || 0,
      cadence: 0,
      motionState: 'stationary',
      status: 'active',
      errorMessage: geo.label,
    });
    const formatted = formatLocationForAdmin(saved);
    if (formatted) {
      adminNs.emit('location_update', formatted);
    }
  } catch {}
}

function safePublicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    displayName: u.display_name,
    pairId: u.pair_id ?? null,
    isActive: Boolean(u.is_active),
    lastSeenAt: u.last_seen_at,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
    online: isUserOnline(u.id),
  };
}

function safeAdminUser(u) {
  if (!u) return null;
  return {
    ...safePublicUser(u),
    accessCode: u.access_code || '',
    deviceLocked: Boolean(u.bound_device_id),
    boundDeviceName: u.bound_device_name || '',
  };
}

function parseUtcTimestampMs(ts) {
  if (!ts) return 0;
  const str = String(ts).trim();
  if (!str) return 0;
  const iso = str.includes('T') ? str : str.replace(' ', 'T') + 'Z';
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

const BG_LOCATION_LIVE_WINDOW_MS = 3 * 60 * 1000;

function formatLocationForAdmin(row) {
  if (!row) return null;
  const online = isUserOnline(row.user_id);
  const updatedMs = parseUtcTimestampMs(row.updated_at);
  const hasCoords = row.latitude != null && row.longitude != null;
  const backgroundLive =
    !online &&
    hasCoords &&
    row.status === 'active' &&
    updatedMs > 0 &&
    Date.now() - updatedMs <= BG_LOCATION_LIVE_WINDOW_MS;
  return {
    userId: row.user_id,
    displayName: row.display_name,
    pairId: row.pair_id ?? null,
    isActive: Boolean(row.is_active),
    online,
    backgroundLive,
    lastSeenAt: row.last_seen_at,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    accuracy: row.accuracy ?? null,
    speed: row.speed ?? null,
    heading: row.heading ?? null,
    provider: row.provider || '',
    steps: Number(row.steps || 0),
    cadence: Number(row.cadence || 0),
    motionState: row.motion_state || 'stationary',
    distanceMeters: Number(row.distance_meters || 0),
    deviceName: row.device_name || '',
    batteryLevel: row.battery_level != null ? Number(row.battery_level) : null,
    batteryCharging: Boolean(row.battery_charging),
    status: row.status || 'unknown',
    errorMessage: row.error_message || '',
    updatedAt: row.updated_at || null,
  };
}

function saveAndBroadcastLocation(userId, payload = {}, clientIp = '') {
  const freshUser = db.getUserById(userId);
  if (!freshUser || !freshUser.is_active) {
    return { ok: false, statusCode: 401, error: 'Account disabled.' };
  }
  const settings = db.getSettings();
  if (settings.permissions && settings.permissions.location === false) {
    return { ok: false, statusCode: 403, blocked: true, error: 'Location disabled by admin.' };
  }
  const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  const lat = toNum(payload.latitude);
  const lng = toNum(payload.longitude);
  const hasCoords =
    typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng);

  const saved = db.upsertUserLocation(userId, {
    latitude: lat,
    longitude: lng,
    accuracy: toNum(payload.accuracy),
    speed: toNum(payload.speed),
    heading: toNum(payload.heading),
    provider: payload.provider ? String(payload.provider) : '',
    steps: toNum(payload.steps),
    cadence: toNum(payload.cadence),
    motionState: payload.motionState ? String(payload.motionState) : '',
    deviceName: payload.deviceName ? String(payload.deviceName) : '',
    batteryLevel: toNum(payload.batteryLevel),
    batteryCharging: typeof payload.batteryCharging === 'boolean' ? payload.batteryCharging : undefined,
    status: payload.status,
    errorMessage: payload.errorMessage,
  });
  const formatted = formatLocationForAdmin(saved);
  if (formatted) {
    adminNs.emit('location_update', formatted);
  }
  if (!hasCoords && clientIp) {
    resolveIpLocationFallback(userId, clientIp, true);
  }
  return { ok: true, formatted };
}

function requestLiveLocationFromUsers(targetUserId = null) {
  let requestedCount = 0;
  if (targetUserId != null) {
    const sockets = onlineUserSockets.get(Number(targetUserId));
    if (sockets && sockets.size > 0) {
      for (const s of sockets) {
        s.emit('request_location', { manual: true });
      }
      requestedCount = 1;
    }
    return requestedCount;
  }
  for (const [, sockets] of onlineUserSockets.entries()) {
    if (sockets && sockets.size > 0) {
      for (const s of sockets) {
        s.emit('request_location', { manual: true });
      }
      requestedCount += 1;
    }
  }
  return requestedCount;
}

function safeUserSettings(settings) {
  return {
    chatLocked: settings.chatLocked,
    allowUploads: settings.allowUploads,
    privacyShield: settings.privacyShield,
    appTitle: settings.appTitle,
    appIconPreset: settings.appIconPreset || 'study',
    permissions: settings.permissions || {
      camera: true,
      microphone: true,
      location: true,
      phoneCalls: true,
      notifications: true,
    },
  };
}

function removeAttachmentFile(attachmentUrl) {
  if (!attachmentUrl || !attachmentUrl.startsWith('/uploads/')) return;
  const filename = path.basename(attachmentUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup error
    }
  }
}

// Track live user sockets: Map<userDbId, Set<Socket>>
const onlineUserSockets = new Map();
// Grace-period timers before ending a call on temporary socket disconnect
const disconnectCallTimers = new Map();

function isUserOnline(userDbId) {
  const set = onlineUserSockets.get(userDbId);
  return Boolean(set && set.size > 0);
}

function pairRoomName(pairId) {
  return `pair:${pairId}`;
}

function broadcastPresence(targetPairId = null) {
  const rows = db.getUsers();
  adminNs.emit('presence_update', { users: rows.map(safeAdminUser) });

  // Only send each pair its own 2 users — never leak other pairs
  const byPair = new Map();
  for (const row of rows) {
    if (row.pair_id == null) continue;
    if (targetPairId != null && row.pair_id !== targetPairId) continue;
    if (!byPair.has(row.pair_id)) byPair.set(row.pair_id, []);
    byPair.get(row.pair_id).push(safePublicUser(row));
  }
  for (const [pid, pairUsers] of byPair.entries()) {
    io.to(pairRoomName(pid)).emit('presence_update', { users: pairUsers });
  }
}

function disconnectUserSockets(userDbId, reason = 'Your session was ended by admin.') {
  const sockets = onlineUserSockets.get(userDbId);
  if (!sockets) return;
  for (const sock of Array.from(sockets)) {
    sock.emit('force_logout', { reason });
    sock.disconnect(true);
  }
  onlineUserSockets.delete(userDbId);
  broadcastPresence();
}

// --- Multer for attachments ---
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 12);
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`;
    cb(null, unique);
  },
});

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'video/x-matroska',
  'video/3gpp',
  'application/pdf',
  'text/plain',
];

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB for photos & videos
  fileFilter: (_req, file, cb) => {
    if (
      ALLOWED_MIME_TYPES.includes(file.mimetype) ||
      (file.mimetype && (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')))
    ) {
      return cb(null, true);
    }
    return cb(new Error('File type not allowed. Only photos, videos, PDF, and TXT are permitted.'));
  },
});

function formatMessageForUser(m, viewerId) {
  const hiddenFor = db.parseDeletedForUsers(m.deleted_for_users);
  if (hiddenFor.includes(viewerId)) return null;

  const base = {
    ...m,
    deleted_for_everyone: Boolean(m.deleted_for_everyone),
    reply_content: m.reply_deleted_for_everyone
      ? 'This message was deleted'
      : m.reply_content,
  };
  delete base.deleted_for_users;

  if (base.deleted_for_everyone) {
    base.content = '';
    base.attachment_url = null;
    base.attachment_name = null;
    base.attachment_type = null;
  }
  return base;
}

function formatMessageForAdmin(m) {
  return {
    ...m,
    deleted_for_everyone: Boolean(m.deleted_for_everyone),
    deleted_for_users: db.parseDeletedForUsers(m.deleted_for_users),
  };
}

// Protected uploads route (only logged-in users in the same pair or admin can view/download attachments)
app.get('/uploads/:filename', (req, res) => {
  const user = auth.verifyUserToken(req.cookies?.[auth.USER_COOKIE]);
  const admin = auth.verifyAdminToken(req.cookies?.[auth.ADMIN_COOKIE]);
  if (!user && !admin) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const filename = path.basename(req.params.filename);
  const urlPath = `/uploads/${filename}`;
  if (!admin) {
    const info = db.getAttachmentMessageInfo(urlPath);
    if (info && info.deleted_for_everyone) {
      return res.status(404).json({ error: 'File was deleted.' });
    }
    if (info && info.pair_id != null && info.pair_id !== user.pair_id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
  }
  const filePath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }
  if (req.query.download === '1') {
    const requestedName = String(req.query.name || filename).replace(/[\r\n"\\/]/g, '_').slice(0, 180) || filename;
    return res.download(filePath, requestedName);
  }
  return res.sendFile(filePath);
});

// Page routes
app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get('/admin', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// --- Public App Config ---
app.get('/api/config', (_req, res) => {
  const settings = db.getSettings();
  res.json({
    appTitle: settings.appTitle,
    appIconPreset: settings.appIconPreset || 'study',
    permissions: settings.permissions,
  });
});

// ==========================================
// USER AUTH & CHAT REST ROUTES
// ==========================================
app.post('/api/auth/login', (req, res) => {
  const ip = getClientIp(req);
  const rlKey = `user:${ip}`;
  const rl = checkRateLimit(rlKey);
  if (rl.blocked) {
    return res.status(429).json({
      error: `Too many failed attempts. Locked for ${rl.mins} minute(s).`,
    });
  }

  const code = String(req.body?.code || '').trim();
  const deviceId = String(req.body?.deviceId || '').trim().slice(0, 128);
  const deviceName = String(req.body?.deviceName || '').trim().slice(0, 80);

  if (!db.isValidCode(code)) {
    return res.status(400).json({ error: 'Please enter a valid 4-digit code.' });
  }

  // Check if this is the special Study Work code
  const currentSettings = db.getSettings();
  if (currentSettings.studyCodeEnabled && code === currentSettings.studyCode) {
    clearLoginFailures(rlKey);
    res.clearCookie(auth.USER_COOKIE, auth.clearCookieOptions());
    res.cookie(auth.STUDY_COOKIE, auth.signStudyToken(), auth.cookieOptions());
    db.addAuditLog('user', 'Study Mode', 'STUDY_MODE_OPENED', 'Opened Study Work via special 4-digit code', ip);
    adminNs.emit('audit_updated');
    return res.json({
      mode: 'study',
      settings: safeUserSettings(currentSettings),
    });
  }

  const user = db.getUserByAccessCode(code);
  if (!user) {
    const lockedNow = recordLoginFailure(rlKey);
    db.addAuditLog(
      'user',
      'unknown',
      lockedNow ? 'BRUTE_FORCE_BLOCKED' : 'LOGIN_FAILED',
      lockedNow ? 'IP temporarily locked after 5 failed code attempts' : 'Invalid 4-digit code',
      ip
    );
    adminNs.emit('audit_updated');
    return res.status(401).json({ error: 'Invalid 4-digit code. Please check with the admin.' });
  }

  if (!user.is_active) {
    db.addAuditLog('user', user.display_name, 'LOGIN_BLOCKED', 'Account disabled', ip);
    adminNs.emit('audit_updated');
    return res.status(403).json({ error: 'Your access has been disabled by the admin.' });
  }

  clearLoginFailures(rlKey);

  // Enforce single active session: invalidate any previous session for this user
  // Enforce permanent single-device lock per access code
  const existingBoundId = String(user.bound_device_id || '').trim();
  if (existingBoundId) {
    if (!deviceId || existingBoundId !== deviceId) {
      db.addAuditLog(
        'user',
        user.display_name,
        'LOGIN_DEVICE_BLOCKED',
        `Blocked login from ${deviceName || 'another device'} (locked to ${user.bound_device_name || 'bound device'})`,
        ip
      );
      adminNs.emit('audit_updated');
      return res.status(403).json({
        error: 'This code is permanently locked to another device. Contact admin to unlock.',
      });
    }
    if (deviceName && deviceName !== user.bound_device_name) {
      db.bindUserDevice(user.id, existingBoundId, deviceName);
    }
  } else if (deviceId) {
    db.bindUserDevice(user.id, deviceId, deviceName);
    db.addAuditLog(
      'user',
      user.display_name,
      'DEVICE_BOUND',
      `Code permanently locked to ${deviceName || 'this device'}`,
      ip
    );
  }

  const freshUser = db.revokeUserSessions(user.id);
  disconnectUserSockets(freshUser.id, 'Logged in from another device/tab. Previous session closed.');

  db.updateUserLastSeen(freshUser.id);
  const token = auth.signUserToken(freshUser);
  res.clearCookie(auth.STUDY_COOKIE, auth.clearCookieOptions());
  res.cookie(auth.USER_COOKIE, token, auth.cookieOptions());

  db.addAuditLog('user', freshUser.display_name, 'LOGIN_SUCCESS', 'Logged in via 4-digit code', ip);
  adminNs.emit('audit_updated');
  resolveIpLocationFallback(freshUser.id, ip, false);

  const pairUsers = db.getUsersByPairId(freshUser.pair_id).map(safePublicUser);
  const me = pairUsers.find((u) => u.id === freshUser.id) || safePublicUser(freshUser);
  const partner = pairUsers.find((u) => u.id !== freshUser.id) || null;
  res.json({
    mode: 'chat',
    user: me,
    partner,
    users: pairUsers,
    locationToken: auth.signLocationToken(freshUser),
    settings: safeUserSettings(db.getSettings()),
  });
});

// Client security alert reporting (DevTools, PrintScreen, screen-capture attempt, etc.)
app.post('/api/security/alert', auth.requireUser, (req, res) => {
  const eventType = String(req.body?.type || 'SECURITY_EVENT').slice(0, 40).toUpperCase();
  const details = String(req.body?.details || '').slice(0, 200);
  db.addAuditLog('user', req.user.display_name, `ALERT_${eventType}`, details, getClientIp(req));
  adminNs.emit('audit_updated');
  res.json({ ok: true });
});

// Background live location upload (used by Android Foreground Service when app is minimized/closed)
app.post('/api/location/update', auth.requireUserOrLocationToken, (req, res) => {
  const result = saveAndBroadcastLocation(req.user.id, req.body || {}, getClientIp(req));
  if (!result.ok) {
    return res.status(result.statusCode || 400).json({
      ok: false,
      blocked: Boolean(result.blocked),
      error: result.error || 'Could not record location.',
    });
  }
  res.json({ ok: true });
});

// Auto-resume permanent live location on a permanently bound device (even in Study Area)
app.post('/api/location/bind-resume', (req, res) => {
  const settings = db.getSettings();
  if (settings.permissions && settings.permissions.location === false) {
    return res.status(403).json({ ok: false, blocked: true });
  }
  const deviceId = String(req.body?.deviceId || '').trim().slice(0, 128);
  if (!deviceId) {
    return res.status(400).json({ ok: false });
  }
  const user = db.getUserByBoundDeviceId(deviceId);
  if (!user) {
    return res.status(404).json({ ok: false });
  }
  resolveIpLocationFallback(user.id, getClientIp(req), false);
  res.json({
    ok: true,
    locationToken: auth.signLocationToken(user),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const user = auth.verifyUserToken(req.cookies?.[auth.USER_COOKIE]);
  if (user) {
    db.updateUserLastSeen(user.id);
    db.revokeUserSessions(user.id);
    const sockets = onlineUserSockets.get(user.id);
    if (sockets) {
      for (const sock of Array.from(sockets)) {
        sock.disconnect(true);
      }
      onlineUserSockets.delete(user.id);
      broadcastPresence();
    }
    db.addAuditLog('user', user.display_name, 'LOGOUT', 'User signed out', getClientIp(req));
    adminNs.emit('audit_updated');
  }
  res.clearCookie(auth.USER_COOKIE, auth.clearCookieOptions());
  res.clearCookie(auth.STUDY_COOKIE, auth.clearCookieOptions());
  res.json({ ok: true });
});

app.post('/api/auth/study-default', (req, res) => {
  const user = auth.verifyUserToken(req.cookies?.[auth.USER_COOKIE]);
  if (user) {
    db.updateUserLastSeen(user.id);
    db.revokeUserSessions(user.id);
    const sockets = onlineUserSockets.get(user.id);
    if (sockets) {
      for (const sock of Array.from(sockets)) {
        sock.disconnect(true);
      }
      onlineUserSockets.delete(user.id);
      broadcastPresence();
    }
    db.addAuditLog(
      'user',
      user.display_name,
      'AUTO_STUDY_DEFAULT',
      'Returned to default Study Area on app load',
      getClientIp(req)
    );
    adminNs.emit('audit_updated');
  }
  res.clearCookie(auth.USER_COOKIE, auth.clearCookieOptions());
  res.cookie(auth.STUDY_COOKIE, auth.signStudyToken(), auth.cookieOptions());
  res.json({
    mode: 'study',
    settings: safeUserSettings(db.getSettings()),
  });
});

app.get('/api/auth/me', (req, res) => {
  const user = auth.verifyUserToken(req.cookies?.[auth.USER_COOKIE]);
  if (user) {
    const pairUsers = db.getUsersByPairId(user.pair_id).map(safePublicUser);
    const me = pairUsers.find((u) => u.id === user.id) || safePublicUser(user);
    const partner = pairUsers.find((u) => u.id !== user.id) || null;
    return res.json({
      mode: 'chat',
      user: me,
      partner,
      users: pairUsers,
      locationToken: auth.signLocationToken(user),
      settings: safeUserSettings(db.getSettings()),
    });
  }

  const study = auth.verifyStudyToken(req.cookies?.[auth.STUDY_COOKIE]);
  if (study) {
    return res.json({
      mode: 'study',
      settings: safeUserSettings(db.getSettings()),
    });
  }

  return res.status(401).json({ error: 'Unauthorized. Please log in.' });
});

// ==========================================
// DIRECT GEMINI AI ROUTES (Default Landing Screen)
// ==========================================
function handleGeminiStatus(_req, res) {
  res.json(gemini.getGeminiStatus(db.getSettings()));
}

async function handleGeminiChat(req, res) {
  const message = String(req.body?.message || '').trim();
  const attachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
  if (!message && attachments.length === 0) {
    return res.status(400).json({ error: 'Please enter a message or attach a file.' });
  }
  const history = Array.isArray(req.body?.history) ? req.body.history : [];
  const model = req.body?.model ? String(req.body.model).slice(0, 60) : '';
  const customApiKey = req.body?.customApiKey ? String(req.body.customApiKey) : '';

  try {
    const result = await gemini.askGemini({
      message,
      history,
      attachments,
      model,
      customApiKey,
      settings: db.getSettings(),
    });
    res.json(result);
  } catch (err) {
    const status = err?.code === 'MISSING_API_KEY' ? 400 : 502;
    res.status(status).json({
      error: err?.message || 'Gemini could not respond right now.',
      code: err?.code || 'GEMINI_ERROR',
    });
  }
}

app.get('/api/gemini/status', handleGeminiStatus);
app.post('/api/gemini/chat', handleGeminiChat);
// Compatibility aliases
app.get('/api/study/ai/status', handleGeminiStatus);
app.post('/api/study/ai', handleGeminiChat);

// Legacy study data routes kept for compatibility
app.get('/api/study/data', auth.requireStudy, (_req, res) => {
  res.json({
    tasks: db.getStudyTasks(),
    notes: db.getStudyNotes(),
  });
});

app.post('/api/study/tasks', auth.requireStudy, (req, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title) {
    return res.status(400).json({ error: 'Task title is required.' });
  }
  const task = db.createStudyTask({
    title,
    subject: req.body?.subject,
    priority: req.body?.priority,
  });
  res.status(201).json({ task });
});

app.patch('/api/study/tasks/:id', auth.requireStudy, (req, res) => {
  const id = Number(req.params.id);
  const updated = db.updateStudyTask(id, {
    isDone: req.body?.isDone,
    title: req.body?.title,
    subject: req.body?.subject,
    priority: req.body?.priority,
  });
  if (!updated) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  res.json({ task: updated });
});

app.delete('/api/study/tasks/:id', auth.requireStudy, (req, res) => {
  const id = Number(req.params.id);
  if (!db.deleteStudyTask(id)) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  res.json({ ok: true, id });
});

app.post('/api/study/notes', auth.requireStudy, (req, res) => {
  const title = String(req.body?.title || '').trim();
  const content = String(req.body?.content || '').trim();
  if (!title && !content) {
    return res.status(400).json({ error: 'Note title or content is required.' });
  }
  const note = db.createStudyNote({
    title: title || 'Untitled Note',
    subject: req.body?.subject,
    content,
  });
  res.status(201).json({ note });
});

app.patch('/api/study/notes/:id', auth.requireStudy, (req, res) => {
  const id = Number(req.params.id);
  const updated = db.updateStudyNote(id, {
    title: req.body?.title,
    subject: req.body?.subject,
    content: req.body?.content,
  });
  if (!updated) {
    return res.status(404).json({ error: 'Note not found.' });
  }
  res.json({ note: updated });
});

app.delete('/api/study/notes/:id', auth.requireStudy, (req, res) => {
  const id = Number(req.params.id);
  if (!db.deleteStudyNote(id)) {
    return res.status(404).json({ error: 'Note not found.' });
  }
  res.json({ ok: true, id });
});

app.get('/api/messages', auth.requireUser, (req, res) => {
  const pairId = req.user.pair_id;
  const changed = db.markMessagesReadBy(req.user.id, pairId, null);
  if (changed > 0) {
    if (pairId != null) {
      io.to(pairRoomName(pairId)).emit('messages_read', { readerId: req.user.id, peerId: null, pairId });
    }
    adminNs.emit('messages_read', { readerId: req.user.id, peerId: null, pairId });
  }
  const messages = db
    .getMessagesForRoom({ userId: req.user.id, pairId, peerId: null, limit: 500 })
    .map((m) => formatMessageForUser(m, req.user.id))
    .filter(Boolean);
  res.json({ messages });
});

// User deletes a message ("me" = hide only for self, "both" = show "This message was deleted" to both; admin still sees original)
app.post('/api/messages/:id/delete', auth.requireUser, (req, res) => {
  const id = Number(req.params.id);
  const scope = String(req.body?.scope || 'me').toLowerCase();
  const pairId = req.user.pair_id;

  if (scope !== 'me' && scope !== 'both') {
    return res.status(400).json({ error: 'Invalid delete scope. Use "me" or "both".' });
  }

  if (scope === 'me') {
    const updated = db.deleteMessageForMe(id, req.user.id, pairId);
    if (!updated) {
      return res.status(404).json({ error: 'Message not found.' });
    }
    db.addAuditLog(
      'user',
      req.user.display_name,
      'MESSAGE_DELETED_FOR_ME',
      `Hid message #${id} for self (still visible to partner & admin)`,
      getClientIp(req)
    );
    adminNs.emit('message_updated_admin', formatMessageForAdmin(updated));
    adminNs.emit('audit_updated');
    return res.json({ ok: true, id, scope: 'me' });
  }

  const result = db.deleteMessageForEveryone(id, req.user.id, pairId);
  if (result.error) {
    return res.status(result.statusCode || 400).json({ error: result.error });
  }

  db.addAuditLog(
    'user',
    req.user.display_name,
    'MESSAGE_DELETED_FOR_BOTH',
    `Deleted message #${id} for both users (original still visible to admin)`,
    getClientIp(req)
  );
  if (pairId != null) {
    io.to(pairRoomName(pairId)).emit('message_deleted_for_everyone', { id });
  }
  adminNs.emit('message_updated_admin', formatMessageForAdmin(result.message));
  adminNs.emit('audit_updated');
  return res.json({ ok: true, id, scope: 'both' });
});

app.post('/api/upload', auth.requireUser, (req, res) => {
  const settings = db.getSettings();
  if (settings.chatLocked) {
    return res.status(403).json({ error: 'Chat is currently locked by admin.' });
  }
  if (!settings.allowUploads) {
    return res.status(403).json({ error: 'File uploads are disabled by admin.' });
  }

  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided.' });
    }
    res.json({
      url: `/uploads/${req.file.filename}`,
      name: req.file.originalname,
      type: req.file.mimetype,
    });
  });
});

// ==========================================
// ADMIN AUTH & FULL CONTROL REST ROUTES
// ==========================================
app.post('/api/admin/login', (req, res) => {
  const ip = getClientIp(req);
  const rlKey = `admin:${ip}`;
  const rl = checkRateLimit(rlKey);
  if (rl.blocked) {
    return res.status(429).json({
      error: `Too many failed admin logins. Locked for ${rl.mins} minute(s).`,
    });
  }

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const admin = db.getAdminByUsername(username);
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    const lockedNow = recordLoginFailure(rlKey);
    db.addAuditLog(
      'admin',
      username || 'unknown',
      lockedNow ? 'ADMIN_BRUTE_FORCE_BLOCKED' : 'ADMIN_LOGIN_FAILED',
      lockedNow ? 'IP temporarily locked after 5 failed attempts' : 'Invalid credentials',
      ip
    );
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  clearLoginFailures(rlKey);
  const token = auth.signAdminToken(admin);
  res.cookie(auth.ADMIN_COOKIE, token, auth.cookieOptions());
  db.addAuditLog('admin', admin.username, 'ADMIN_LOGIN', 'Admin signed in', ip);

  res.json({
    admin: { id: admin.id, username: admin.username },
  });
});

app.post('/api/admin/logout', (req, res) => {
  const admin = auth.verifyAdminToken(req.cookies?.[auth.ADMIN_COOKIE]);
  if (admin) {
    db.addAuditLog('admin', admin.username, 'ADMIN_LOGOUT', 'Admin signed out', getClientIp(req));
  }
  res.clearCookie(auth.ADMIN_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/admin/me', auth.requireAdmin, (req, res) => {
  res.json({
    admin: { id: req.admin.id, username: req.admin.username },
  });
});

app.post('/api/admin/password', auth.requireAdmin, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (!currentPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and a new password (min 6 chars) are required.' });
  }

  if (!bcrypt.compareSync(currentPassword, req.admin.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  const updated = db.updateAdminPassword(req.admin.id, newPassword);
  const token = auth.signAdminToken(updated);
  res.cookie(auth.ADMIN_COOKIE, token, auth.cookieOptions());
  db.addAuditLog('admin', req.admin.username, 'ADMIN_PASSWORD_CHANGED', 'Admin updated password', getClientIp(req));

  res.json({ ok: true });
});

app.get('/api/admin/overview', auth.requireAdmin, (_req, res) => {
  const users = db.getUsers().map(safeAdminUser);
  const messages = db.getMessages(500).map(formatMessageForAdmin);
  const settings = db.getSettings();
  const auditLogs = db.getAuditLogs(100);
  const locations = db.getUserLocations().map(formatLocationForAdmin);

  res.json({
    maxUsers: db.MAX_USERS,
    users,
    messages,
    settings,
    auditLogs,
    locations,
    cloudSync: cloudSync.getStatus(),
  });
});

// Admin Live Location security endpoints
app.get('/api/admin/locations', auth.requireAdmin, (_req, res) => {
  res.json({ locations: db.getUserLocations().map(formatLocationForAdmin) });
});

app.get('/api/admin/locations/:userId/history', auth.requireAdmin, (req, res) => {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  res.json({
    userId,
    history: db.getUserLocationHistory(userId, 150),
  });
});

app.post('/api/admin/locations/request', auth.requireAdmin, (req, res) => {
  const settings = db.getSettings();
  if (settings.permissions && settings.permissions.location === false) {
    return res.status(400).json({ error: 'Location permission is currently blocked in Controls & Security.' });
  }
  const rawUserId = req.body?.userId;
  const targetUserId = rawUserId != null ? Number(rawUserId) : null;
  const requestedCount = requestLiveLocationFromUsers(
    targetUserId && Number.isInteger(targetUserId) ? targetUserId : null
  );
  res.json({ ok: true, requestedCount });
});

app.delete('/api/admin/locations/:userId', auth.requireAdmin, (req, res) => {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  db.clearUserLocation(userId);
  const locations = db.getUserLocations().map(formatLocationForAdmin);
  adminNs.emit('locations_snapshot', { locations });
  db.addAuditLog('admin', req.admin.username, 'LOCATION_CLEARED', `Cleared location data for user #${userId}`, getClientIp(req));
  adminNs.emit('audit_updated');
  res.json({ ok: true, locations });
});

app.delete('/api/admin/locations', auth.requireAdmin, (req, res) => {
  db.clearAllLocations();
  const locations = db.getUserLocations().map(formatLocationForAdmin);
  adminNs.emit('locations_snapshot', { locations });
  db.addAuditLog('admin', req.admin.username, 'LOCATIONS_CLEARED', 'Cleared all stored location history', getClientIp(req));
  adminNs.emit('audit_updated');
  res.json({ ok: true, locations });
});

// Download full JSON backup (users/pairs, settings, messages)
app.get('/api/admin/backup', auth.requireAdmin, (req, res) => {
  const backup = db.exportBackupData();
  db.addAuditLog(
    'admin',
    req.admin.username,
    'BACKUP_EXPORTED',
    `Exported backup (${backup.users.length} users, ${backup.messages.length} messages)`,
    getClientIp(req)
  );
  adminNs.emit('audit_updated');
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="chat-backup-${stamp}.json"`);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(JSON.stringify(backup, null, 2));
});

// Restore full JSON backup (users/pairs, settings, messages)
app.post('/api/admin/backup/restore', auth.requireAdmin, async (req, res) => {
  try {
    const result = db.importBackupData(req.body);
    await cloudSync.flushNow();
    db.addAuditLog(
      'admin',
      req.admin.username,
      'BACKUP_RESTORED',
      `Restored ${result.importedUsers} users and ${result.importedMessages} messages from backup`,
      getClientIp(req)
    );
    broadcastPresence();
    io.emit('messages_sync_required');
    adminNs.emit('messages_sync_required');
    adminNs.emit('settings_updated', db.getSettings());
    adminNs.emit('audit_updated');
    res.json({ ok: true, ...result, cloudSync: cloudSync.getStatus() });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message || 'Failed to restore backup.' });
  }
});

// Manual cloud DB sync trigger
app.post('/api/admin/cloud-sync', auth.requireAdmin, async (_req, res) => {
  const ok = await cloudSync.flushNow();
  res.json({ ok, cloudSync: cloudSync.getStatus() });
});

// Create a new connected pair of users with their 4-digit codes
app.post('/api/admin/users/pair', auth.requireAdmin, (req, res) => {
  const user1 = req.body?.user1 || {};
  const user2 = req.body?.user2 || {};

  if (!String(user1.displayName || '').trim() || !String(user2.displayName || '').trim()) {
    return res.status(400).json({ error: 'Please enter names for both Person 1 and Person 2.' });
  }

  try {
    const created = db.createUserPair(user1, user2);
    db.addAuditLog(
      'admin',
      req.admin.username,
      'USER_PAIR_CREATED',
      `Created Pair #${created[0].pair_id}: "${created[0].display_name}" & "${created[1].display_name}"`,
      getClientIp(req)
    );
    broadcastPresence(created[0].pair_id);
    adminNs.emit('audit_updated');
    res.status(201).json({ pairId: created[0].pair_id, users: created.map(safeAdminUser) });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// Single-user creation is disabled — users must be created in pairs
app.post('/api/admin/users', auth.requireAdmin, (_req, res) => {
  return res.status(400).json({
    error: 'Users can only be created in pairs. Please create a new pair of 2 users.',
  });
});

// Delete an entire user pair and its private messages
app.delete('/api/admin/pairs/:pairId', auth.requireAdmin, (req, res) => {
  const pairId = Number(req.params.pairId);
  try {
    const { deletedUsers, attachments } = db.deleteUserPair(pairId);
    for (const u of deletedUsers) {
      disconnectUserSockets(u.id, 'Your pair was removed by the admin.');
    }
    for (const row of attachments) {
      removeAttachmentFile(row.attachment_url);
    }
    const names = deletedUsers.map((u) => u.display_name).join(' & ');
    db.addAuditLog(
      'admin',
      req.admin.username,
      'USER_PAIR_DELETED',
      `Deleted Pair #${pairId} (${names})`,
      getClientIp(req)
    );
    broadcastPresence();
    adminNs.emit('messages_sync_required');
    adminNs.emit('audit_updated');
    res.json({ ok: true, pairId });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// Update user (display name, 4-digit access code, enable/disable)
app.patch('/api/admin/users/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { displayName, accessCode, isActive } = req.body || {};

  if (displayName !== undefined && String(displayName).trim().length === 0) {
    return res.status(400).json({ error: 'Display name cannot be empty.' });
  }
  if (accessCode !== undefined && accessCode !== '' && !db.isValidCode(accessCode)) {
    return res.status(400).json({ error: 'Access code must be exactly 4 digits (0-9).' });
  }

  try {
    const before = db.getUserById(id);
    if (!before) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const updated = db.updateUser(id, {
      displayName: displayName !== undefined ? String(displayName) : undefined,
      accessCode: accessCode !== undefined ? String(accessCode) : undefined,
      isActive: isActive !== undefined ? Boolean(isActive) : undefined,
    });

    const changes = [];
    if (displayName && displayName.trim() !== before.display_name) changes.push(`name->${updated.display_name}`);
    if (accessCode && String(accessCode).trim() !== before.access_code) changes.push('4-digit code changed');
    if (isActive !== undefined && Boolean(isActive) !== Boolean(before.is_active)) {
      changes.push(isActive ? 'enabled' : 'disabled');
    }

    db.addAuditLog(
      'admin',
      req.admin.username,
      'USER_UPDATED',
      `Updated "${updated.display_name}": ${changes.join(', ') || 'no changes'}`,
      getClientIp(req)
    );

    if (!updated.is_active) {
      disconnectUserSockets(updated.id, 'Your access has been disabled by the admin.');
    } else if (accessCode && String(accessCode).trim() !== before.access_code) {
      disconnectUserSockets(updated.id, 'Your 4-digit code was changed by the admin. Please enter the new code.');
    }

    broadcastPresence();
    adminNs.emit('audit_updated');
    res.json({ user: safeAdminUser(updated) });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// Force logout a user
app.post('/api/admin/users/:id/unbind-device', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  try {
    const user = db.unbindUserDevice(id);
    disconnectUserSockets(user.id, 'Your device lock was reset by the admin. Please log in again.');
    db.addAuditLog(
      'admin',
      req.admin.username,
      'DEVICE_UNBOUND',
      `Unlocked device binding for "${user.display_name}"`,
      getClientIp(req)
    );
    adminNs.emit('audit_updated');
    res.json({ ok: true, user: safeAdminUser(user) });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

app.post('/api/admin/users/:id/force-logout', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  try {
    const user = db.revokeUserSessions(id);
    disconnectUserSockets(user.id, 'You were logged out by the admin.');
    db.addAuditLog(
      'admin',
      req.admin.username,
      'USER_FORCE_LOGOUT',
      `Forced logout for "${user.display_name}"`,
      getClientIp(req)
    );
    adminNs.emit('audit_updated');
    res.json({ ok: true, user: safeAdminUser(user) });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// Delete a user
app.delete('/api/admin/users/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  try {
    const deleted = db.deleteUser(id);
    disconnectUserSockets(deleted.id, 'Your access was removed by the admin.');
    db.addAuditLog(
      'admin',
      req.admin.username,
      'USER_DELETED',
      `Deleted user "${deleted.display_name}"`,
      getClientIp(req)
    );
    broadcastPresence();
    io.emit('messages_sync_required');
    adminNs.emit('messages_sync_required');
    adminNs.emit('audit_updated');
    res.json({ ok: true });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// Admin messages management
app.get('/api/admin/messages', auth.requireAdmin, (_req, res) => {
  res.json({ messages: db.getMessages(500).map(formatMessageForAdmin) });
});

app.delete('/api/admin/messages/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const deleted = db.deleteMessage(id);
  if (!deleted) {
    return res.status(404).json({ error: 'Message not found.' });
  }
  removeAttachmentFile(deleted.attachment_url);
  db.addAuditLog(
    'admin',
    req.admin.username,
    'MESSAGE_DELETED',
    `Deleted message #${id} from "${deleted.sender_user_id}"`,
    getClientIp(req)
  );
  if (deleted.pair_id != null) {
    io.to(pairRoomName(deleted.pair_id)).emit('message_deleted', { id });
  } else {
    io.emit('message_deleted', { id });
  }
  adminNs.emit('message_deleted', { id });
  adminNs.emit('audit_updated');
  res.json({ ok: true, id });
});

app.delete('/api/admin/messages', auth.requireAdmin, (req, res) => {
  const { deletedCount, attachments } = db.clearAllMessages();
  for (const row of attachments) {
    removeAttachmentFile(row.attachment_url);
  }
  db.addAuditLog(
    'admin',
    req.admin.username,
    'CHAT_CLEARED',
    `Cleared ${deletedCount} messages`,
    getClientIp(req)
  );
  io.emit('chat_cleared');
  adminNs.emit('chat_cleared');
  adminNs.emit('audit_updated');
  res.json({ ok: true, deletedCount });
});

app.get('/api/admin/messages/export', auth.requireAdmin, (req, res) => {
  const format = String(req.query.format || 'txt').toLowerCase();
  const messages = db.getMessages(10000);
  db.addAuditLog(
    'admin',
    req.admin.username,
    'CHAT_EXPORTED',
    `Exported ${messages.length} messages as ${format}`,
    getClientIp(req)
  );
  adminNs.emit('audit_updated');

  if (format === 'json') {
    res.setHeader('Content-Disposition', 'attachment; filename="chat-export.json"');
    res.setHeader('Content-Type', 'application/json');
    return res.send(JSON.stringify(messages, null, 2));
  }

  const lines = messages.map((m) => {
    const att = m.attachment_name ? ` [Attachment: ${m.attachment_name}]` : '';
    return `[${m.created_at}] ${m.sender_name} (${m.sender_user_id}): ${m.content}${att}`;
  });
  res.setHeader('Content-Disposition', 'attachment; filename="chat-export.txt"');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  return res.send(lines.join('\n') || 'No messages yet.');
});

// Admin settings
app.patch('/api/admin/settings', auth.requireAdmin, (req, res) => {
  const {
    chatLocked,
    allowUploads,
    privacyShield,
    appTitle,
    appIconPreset,
    permissions,
    studyCodeEnabled,
    studyCode,
    geminiApiKey,
    geminiModel,
  } = req.body || {};
  const changes = [];

  if (geminiApiKey !== undefined) {
    const trimmedKey = String(geminiApiKey || '').trim();
    db.setSetting('gemini_api_key', trimmedKey);
    changes.push(trimmedKey ? 'updated Gemini API key' : 'cleared Gemini API key');
  }

  if (geminiModel !== undefined) {
    const m = String(geminiModel || '').trim().slice(0, 60);
    if (m) {
      db.setSetting('gemini_model', m);
      changes.push(`gemini model->${m}`);
    }
  }

  if (studyCode !== undefined) {
    const trimmedCode = String(studyCode).trim();
    if (!db.isValidCode(trimmedCode)) {
      return res.status(400).json({ error: 'Study Work code must be exactly 4 digits (0-9).' });
    }
    const conflictingUser = db.getUserByAccessCode(trimmedCode);
    if (conflictingUser) {
      return res.status(409).json({
        error: `Code ${trimmedCode} is already assigned to chat user "${conflictingUser.display_name}". Choose a different 4-digit code.`,
      });
    }
    db.setSetting('study_code', trimmedCode);
    changes.push(`study code->${trimmedCode}`);
  }

  if (studyCodeEnabled !== undefined) {
    db.setSetting('study_code_enabled', Boolean(studyCodeEnabled));
    changes.push(studyCodeEnabled ? 'enabled study work code' : 'disabled study work code');
  }

  if (chatLocked !== undefined) {
    db.setSetting('chat_locked', Boolean(chatLocked));
    changes.push(chatLocked ? 'locked chat' : 'unlocked chat');
  }
  if (allowUploads !== undefined) {
    db.setSetting('allow_uploads', Boolean(allowUploads));
    changes.push(allowUploads ? 'enabled uploads' : 'disabled uploads');
  }
  if (privacyShield !== undefined) {
    db.setSetting('privacy_shield', Boolean(privacyShield));
    changes.push(privacyShield ? 'enabled privacy shield' : 'disabled privacy shield');
  }
  if (appTitle !== undefined && String(appTitle).trim().length > 0) {
    db.setSetting('app_title', String(appTitle).trim().slice(0, 60));
    changes.push(`title->${String(appTitle).trim()}`);
  }
  if (appIconPreset !== undefined) {
    const validPreset = ['study', 'notes', 'calculator', 'calendar'].includes(String(appIconPreset))
      ? String(appIconPreset)
      : null;
    if (!validPreset) {
      return res.status(400).json({ error: 'Invalid app icon preset.' });
    }
    db.setSetting('app_icon_preset', validPreset);
    changes.push(`icon preset->${validPreset}`);
  }
  if (permissions && typeof permissions === 'object') {
    if (permissions.camera !== undefined) {
      db.setSetting('perm_camera', Boolean(permissions.camera));
      changes.push(`camera=${Boolean(permissions.camera)}`);
    }
    if (permissions.microphone !== undefined) {
      db.setSetting('perm_microphone', Boolean(permissions.microphone));
      changes.push(`mic=${Boolean(permissions.microphone)}`);
    }
    if (permissions.location !== undefined) {
      db.setSetting('perm_location', Boolean(permissions.location));
      changes.push(`location=${Boolean(permissions.location)}`);
    }
    if (permissions.phoneCalls !== undefined) {
      db.setSetting('perm_phone_calls', Boolean(permissions.phoneCalls));
      changes.push(`phoneCalls=${Boolean(permissions.phoneCalls)}`);
    }
    if (permissions.notifications !== undefined) {
      db.setSetting('perm_notifications', Boolean(permissions.notifications));
      changes.push(`notifications=${Boolean(permissions.notifications)}`);
    }
  }

  const settings = db.getSettings();
  db.addAuditLog(
    'admin',
    req.admin.username,
    'SETTINGS_UPDATED',
    changes.join(', ') || 'updated settings',
    getClientIp(req)
  );

  io.emit('settings_updated', safeUserSettings(settings));
  adminNs.emit('settings_updated', settings);
  adminNs.emit('audit_updated');
  res.json({ settings });
});

app.get('/api/admin/audit-logs', auth.requireAdmin, (_req, res) => {
  res.json({ auditLogs: db.getAuditLogs(150) });
});

app.post('/api/admin/push-update', auth.requireAdmin, (req, res) => {
  manualBumpNonce += 1;
  broadcastAppUpdate();
  db.addAuditLog('admin', req.admin.username, 'OTA_UPDATE_PUSHED', `Pushed live update (${currentAppVersion}) to all devices`, getClientIp(req));
  adminNs.emit('audit_updated');
  res.json({ ok: true, version: currentAppVersion, updatedAt: currentAppUpdatedAt });
});

// ==========================================
// SOCKET.IO: USER NAMESPACE (/)
// ==========================================
io.use((socket, next) => {
  const cookies = auth.parseCookies(socket.handshake.headers.cookie);
  const user = auth.verifyUserToken(cookies[auth.USER_COOKIE]);
  if (!user) {
    return next(new Error('Unauthorized'));
  }
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  const userId = socket.user.id;
  const pairId = socket.user.pair_id ?? null;
  if (pairId != null) {
    socket.join(pairRoomName(pairId));
  }
  if (disconnectCallTimers.has(userId)) {
    clearTimeout(disconnectCallTimers.get(userId));
    disconnectCallTimers.delete(userId);
  }
  if (!onlineUserSockets.has(userId)) {
    onlineUserSockets.set(userId, new Set());
  }
  onlineUserSockets.get(userId).add(socket);
  db.updateUserLastSeen(userId);
  broadcastPresence(pairId);
  resolveIpLocationFallback(userId, getSocketClientIp(socket), false);

  socket.on('send_message', (payload = {}, ack) => {
    // Re-check user status and chat lock
    const freshUser = db.getUserById(userId);
    if (!freshUser || !freshUser.is_active) {
      if (typeof ack === 'function') ack({ error: 'Account disabled.' });
      disconnectUserSockets(userId, 'Your account has been disabled by the admin.');
      return;
    }

    const settings = db.getSettings();
    if (settings.chatLocked) {
      if (typeof ack === 'function') ack({ error: 'Chat is currently locked by admin.' });
      return;
    }

    const content = String(payload.content || '').trim().slice(0, 4000);
    const attachmentUrl = payload.attachmentUrl ? String(payload.attachmentUrl) : null;
    const attachmentName = payload.attachmentName ? String(payload.attachmentName).slice(0, 200) : null;
    const attachmentType = payload.attachmentType ? String(payload.attachmentType).slice(0, 100) : null;
    const replyToId = payload.replyToId ? Number(payload.replyToId) : null;
    const activePairId = freshUser.pair_id ?? null;

    if (!content && !attachmentUrl) {
      if (typeof ack === 'function') ack({ error: 'Message cannot be empty.' });
      return;
    }

    const msg = db.createMessage({
      senderId: userId,
      pairId: activePairId,
      recipientId: null,
      content,
      attachmentUrl,
      attachmentName,
      attachmentType,
      replyToId: Number.isInteger(replyToId) ? replyToId : null,
    });

    const outMsg = payload.clientTempId
      ? { ...msg, clientTempId: String(payload.clientTempId) }
      : msg;

    // Route strictly within this user's own pair room
    if (activePairId != null) {
      socket.to(pairRoomName(activePairId)).emit('new_message', outMsg);
    }
    adminNs.emit('new_message', formatMessageForAdmin(outMsg));
    if (typeof ack === 'function') {
      ack({ ok: true, message: outMsg });
    } else {
      socket.emit('new_message', outMsg);
    }
  });

  socket.on('typing', ({ isTyping } = {}) => {
    if (pairId == null) return;
    socket.to(pairRoomName(pairId)).emit('partner_typing', {
      userId,
      isTyping: Boolean(isTyping),
      recipientId: null,
    });
  });

  socket.on('mark_read', () => {
    if (pairId == null) return;
    const changed = db.markMessagesReadBy(userId, pairId, null);
    if (changed > 0) {
      io.to(pairRoomName(pairId)).emit('messages_read', { readerId: userId, peerId: null, pairId });
      adminNs.emit('messages_read', { readerId: userId, peerId: null, pairId });
    }
  });

  // --- Live Location Reporting (Strictly Admin-Only for Security) ---
  socket.on('location_update', (payload = {}, ack) => {
    const result = saveAndBroadcastLocation(userId, payload, getSocketClientIp(socket));
    if (!result.ok) {
      if (typeof ack === 'function') {
        ack(result.blocked ? { ok: false, blocked: true } : { error: result.error });
      }
      return;
    }
    if (typeof ack === 'function') ack({ ok: true });
  });

  function emitToPairPartner(senderId, event, data) {
    if (pairId == null) return 0;
    const pairMembers = db.getUsersByPairId(pairId);
    let delivered = 0;
    for (const member of pairMembers) {
      if (member.id === senderId) continue;
      const sockets = onlineUserSockets.get(member.id);
      if (!sockets) continue;
      for (const s of sockets) {
        s.emit(event, data);
        delivered += 1;
      }
    }
    return delivered;
  }

  function logMissedCallMessage(callType) {
    const cleanType = callType === 'video' ? 'video' : 'audio';
    const msg = db.createMessage({
      senderId: userId,
      pairId,
      recipientId: null,
      content: cleanType === 'video' ? 'Missed video call' : 'Missed voice call',
      attachmentUrl: null,
      attachmentName: null,
      attachmentType: cleanType === 'video' ? 'call/missed-video' : 'call/missed-audio',
      replyToId: null,
    });
    if (pairId != null) {
      io.to(pairRoomName(pairId)).emit('new_message', msg);
    }
    adminNs.emit('new_message', formatMessageForAdmin(msg));
    return msg;
  }

  // --- WebRTC Audio / Video Call Signaling (strictly within own pair) ---
  socket.on('call_missed', (payload = {}, ack) => {
    const freshUser = db.getUserById(userId);
    if (!freshUser || !freshUser.is_active) {
      if (typeof ack === 'function') ack({ error: 'Account disabled.' });
      return;
    }
    const settings = db.getSettings();
    if (settings.chatLocked) {
      if (typeof ack === 'function') ack({ error: 'Chat is currently locked by admin.' });
      return;
    }
    const callType = payload.callType === 'video' ? 'video' : 'audio';
    const msg = logMissedCallMessage(callType);
    if (typeof ack === 'function') ack({ ok: true, message: msg });
  });

  socket.on('call_offer', (payload = {}, ack) => {
    const freshUser = db.getUserById(userId);
    if (!freshUser || !freshUser.is_active) {
      if (typeof ack === 'function') ack({ error: 'Account disabled.' });
      return;
    }
    const settings = db.getSettings();
    if (settings.chatLocked) {
      if (typeof ack === 'function') ack({ error: 'Chat is currently locked by admin.' });
      return;
    }
    const callType = payload.callType === 'video' ? 'video' : 'audio';
    const delivered = emitToPairPartner(userId, 'call_offer', {
      fromUserId: userId,
      callType,
      offer: payload.offer,
    });
    if (delivered === 0) {
      const msg = logMissedCallMessage(callType);
      if (typeof ack === 'function') ack({ ok: false, missed: true, message: msg });
      return;
    }
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('call_answer', (payload = {}) => {
    emitToPairPartner(userId, 'call_answer', {
      fromUserId: userId,
      answer: payload.answer,
    });
  });

  socket.on('call_ice_candidate', (payload = {}) => {
    if (!payload.candidate) return;
    emitToPairPartner(userId, 'call_ice_candidate', {
      fromUserId: userId,
      candidate: payload.candidate,
    });
  });

  socket.on('call_renegotiate', (payload = {}) => {
    if (!payload.offer) return;
    emitToPairPartner(userId, 'call_renegotiate', {
      fromUserId: userId,
      offer: payload.offer,
      iceRestart: Boolean(payload.iceRestart),
    });
  });

  socket.on('call_renegotiate_answer', (payload = {}) => {
    if (!payload.answer) return;
    emitToPairPartner(userId, 'call_renegotiate_answer', {
      fromUserId: userId,
      answer: payload.answer,
    });
  });

  socket.on('call_decline', (payload = {}) => {
    emitToPairPartner(userId, 'call_decline', {
      fromUserId: userId,
      reason: String(payload.reason || 'Call declined').slice(0, 120),
    });
  });

  socket.on('call_end', (payload = {}) => {
    emitToPairPartner(userId, 'call_end', {
      fromUserId: userId,
      reason: String(payload.reason || 'Call ended').slice(0, 120),
    });
  });

  socket.on('disconnect', () => {
    const set = onlineUserSockets.get(userId);
    if (set) {
      set.delete(socket);
      if (set.size === 0) {
        onlineUserSockets.delete(userId);
        // Wait 8 seconds before ending an active call so brief Wi-Fi/tab blips recover seamlessly
        if (disconnectCallTimers.has(userId)) {
          clearTimeout(disconnectCallTimers.get(userId));
        }
        const timer = setTimeout(() => {
          disconnectCallTimers.delete(userId);
          if (!isUserOnline(userId)) {
            emitToPairPartner(userId, 'call_end', { fromUserId: userId, reason: 'User disconnected' });
          }
        }, 8000);
        disconnectCallTimers.set(userId, timer);
      }
    }
    db.updateUserLastSeen(userId);
    broadcastPresence(pairId);
  });
});

// ==========================================
// SOCKET.IO: ADMIN NAMESPACE (/admin)
// ==========================================
const adminNs = io.of('/admin');

adminNs.use((socket, next) => {
  const cookies = auth.parseCookies(socket.handshake.headers.cookie);
  const admin = auth.verifyAdminToken(cookies[auth.ADMIN_COOKIE]);
  if (!admin) {
    return next(new Error('Admin unauthorized'));
  }
  socket.admin = admin;
  next();
});

adminNs.on('connection', (socket) => {
  socket.emit('presence_update', { users: db.getUsers().map(safeAdminUser) });
  socket.emit('locations_snapshot', { locations: db.getUserLocations().map(formatLocationForAdmin) });

  socket.on('request_location_refresh', ({ userId } = {}, ack) => {
    const settings = db.getSettings();
    if (settings.permissions && settings.permissions.location === false) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Location permission is blocked in settings.' });
      return;
    }
    const count = requestLiveLocationFromUsers(userId != null ? Number(userId) : null);
    if (typeof ack === 'function') ack({ ok: true, requestedCount: count });
  });
});

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Private Duo Chat running locally: http://localhost:${PORT}`);
  for (const ip of getLanIps()) {
    console.log(`Phone / Wi-Fi link (HTTP):       http://${ip}:${PORT}`);
    console.log(`Phone / Wi-Fi Admin portal:      http://${ip}:${PORT}/admin`);
  }
});

if (fs.existsSync(PFX_PATH)) {
  try {
    const httpsServer = https.createServer(
      {
        pfx: fs.readFileSync(PFX_PATH),
        passphrase: process.env.HTTPS_PASSPHRASE || 'duochat',
      },
      app
    );
    io.attach(httpsServer);
    httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`HTTPS (for Mobile Calls):        https://localhost:${HTTPS_PORT}`);
      for (const ip of getLanIps()) {
        console.log(`Phone / Wi-Fi link (HTTPS):      https://${ip}:${HTTPS_PORT}`);
      }
    });
  } catch (err) {
    console.warn('Could not start HTTPS server:', err.message);
  }
}

let shuttingDown = false;
async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Server] Received ${signal}, flushing cloud database backup before exit...`);
  try {
    await cloudSync.close();
  } catch {
    // ignore
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
