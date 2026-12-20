const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'chat.db');
const MAX_USERS = 100;

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

let writeListener = null;
function onWrite(fn) {
  writeListener = typeof fn === 'function' ? fn : null;
}
function notifyWrite(immediate = false) {
  if (writeListener) {
    try {
      writeListener(Boolean(immediate));
    } catch {
      // ignore listener errors
    }
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    access_code TEXT UNIQUE,
    pair_id INTEGER,
    password_hash TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    token_version INTEGER NOT NULL DEFAULT 1,
    last_seen_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    pair_id INTEGER,
    content TEXT NOT NULL DEFAULT '',
    attachment_url TEXT,
    attachment_name TEXT,
    attachment_type TEXT,
    reply_to_id INTEGER,
    is_read INTEGER NOT NULL DEFAULT 0,
    read_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_type TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT DEFAULT '',
    ip_address TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS study_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    priority TEXT NOT NULL DEFAULT 'medium',
    is_done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS study_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    content TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_locations (
    user_id INTEGER PRIMARY KEY,
    latitude REAL,
    longitude REAL,
    accuracy REAL,
    speed REAL,
    heading REAL,
    status TEXT NOT NULL DEFAULT 'unknown',
    error_message TEXT DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS location_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL,
    speed REAL,
    heading REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_location_history_user_time ON location_history(user_id, id DESC);
`);

// Migrate existing tables if newer columns are missing
function ensureMigrations() {
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'access_code')) {
    db.exec('ALTER TABLE users ADD COLUMN access_code TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_access_code ON users(access_code)');
  }
  if (!userCols.some((c) => c.name === 'pair_id')) {
    db.exec('ALTER TABLE users ADD COLUMN pair_id INTEGER');
  }
  if (!userCols.some((c) => c.name === 'bound_device_id')) {
    db.exec("ALTER TABLE users ADD COLUMN bound_device_id TEXT DEFAULT ''");
  }
  if (!userCols.some((c) => c.name === 'bound_device_name')) {
    db.exec("ALTER TABLE users ADD COLUMN bound_device_name TEXT DEFAULT ''");
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_pair_id ON users(pair_id)');

  const msgCols = db.prepare('PRAGMA table_info(messages)').all();
  if (!msgCols.some((c) => c.name === 'deleted_for_everyone')) {
    db.exec('ALTER TABLE messages ADD COLUMN deleted_for_everyone INTEGER NOT NULL DEFAULT 0');
  }
  if (!msgCols.some((c) => c.name === 'deleted_for_everyone_at')) {
    db.exec('ALTER TABLE messages ADD COLUMN deleted_for_everyone_at TEXT');
  }
  if (!msgCols.some((c) => c.name === 'deleted_for_users')) {
    db.exec("ALTER TABLE messages ADD COLUMN deleted_for_users TEXT NOT NULL DEFAULT '[]'");
  }
  if (!msgCols.some((c) => c.name === 'recipient_id')) {
    db.exec('ALTER TABLE messages ADD COLUMN recipient_id INTEGER');
    db.exec('CREATE INDEX IF NOT EXISTS idx_messages_recipient_id ON messages(recipient_id)');
  }
  if (!msgCols.some((c) => c.name === 'pair_id')) {
    db.exec('ALTER TABLE messages ADD COLUMN pair_id INTEGER');
  }

  const locCols = db.prepare('PRAGMA table_info(user_locations)').all();
  if (!locCols.some((c) => c.name === 'provider')) {
    db.exec("ALTER TABLE user_locations ADD COLUMN provider TEXT DEFAULT ''");
  }
  if (!locCols.some((c) => c.name === 'steps')) {
    db.exec('ALTER TABLE user_locations ADD COLUMN steps INTEGER NOT NULL DEFAULT 0');
  }
  if (!locCols.some((c) => c.name === 'cadence')) {
    db.exec('ALTER TABLE user_locations ADD COLUMN cadence REAL NOT NULL DEFAULT 0');
  }
  if (!locCols.some((c) => c.name === 'motion_state')) {
    db.exec("ALTER TABLE user_locations ADD COLUMN motion_state TEXT NOT NULL DEFAULT 'stationary'");
  }
  if (!locCols.some((c) => c.name === 'distance_meters')) {
    db.exec('ALTER TABLE user_locations ADD COLUMN distance_meters REAL NOT NULL DEFAULT 0');
  }
  if (!locCols.some((c) => c.name === 'device_name')) {
    db.exec("ALTER TABLE user_locations ADD COLUMN device_name TEXT DEFAULT ''");
  }
  if (!locCols.some((c) => c.name === 'battery_level')) {
    db.exec('ALTER TABLE user_locations ADD COLUMN battery_level INTEGER');
  }
  if (!locCols.some((c) => c.name === 'battery_charging')) {
    db.exec('ALTER TABLE user_locations ADD COLUMN battery_charging INTEGER NOT NULL DEFAULT 0');
  }

  const locHistCols = db.prepare('PRAGMA table_info(location_history)').all();
  if (!locHistCols.some((c) => c.name === 'motion_state')) {
    db.exec("ALTER TABLE location_history ADD COLUMN motion_state TEXT NOT NULL DEFAULT 'stationary'");
  }
  if (!locHistCols.some((c) => c.name === 'steps')) {
    db.exec('ALTER TABLE location_history ADD COLUMN steps INTEGER NOT NULL DEFAULT 0');
  }
  if (!locHistCols.some((c) => c.name === 'provider')) {
    db.exec("ALTER TABLE location_history ADD COLUMN provider TEXT DEFAULT ''");
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_messages_pair_id ON messages(pair_id)');

  // Backfill existing users without pair_id into consecutive pairs (e.g., Priya & Dd -> Pair 1)
  const unpairedUsers = db
    .prepare('SELECT id FROM users WHERE pair_id IS NULL ORDER BY id ASC')
    .all();
  if (unpairedUsers.length > 0) {
    const maxUserPair = db.prepare('SELECT COALESCE(MAX(pair_id), 0) AS m FROM users').get().m;
    const maxMsgPair = db.prepare('SELECT COALESCE(MAX(pair_id), 0) AS m FROM messages').get().m;
    let nextPair = Math.max(maxUserPair, maxMsgPair) + 1;
    const setPairStmt = db.prepare('UPDATE users SET pair_id = ? WHERE id = ?');
    for (let i = 0; i < unpairedUsers.length; i += 2) {
      setPairStmt.run(nextPair, unpairedUsers[i].id);
      if (unpairedUsers[i + 1]) {
        setPairStmt.run(nextPair, unpairedUsers[i + 1].id);
      }
      nextPair += 1;
    }
  }

  // Backfill existing messages without pair_id from their sender's pair_id
  db.exec(`
    UPDATE messages
    SET pair_id = (SELECT users.pair_id FROM users WHERE users.id = messages.sender_id)
    WHERE pair_id IS NULL
  `);
}

ensureMigrations();

function initDefaults() {
  let defaultStudyCode = '0000';
  if (getUserByAccessCode(defaultStudyCode)) {
    defaultStudyCode = generateUniqueCode();
  }

  const defaultSettings = {
    chat_locked: 'false',
    allow_uploads: 'true',
    privacy_shield: 'true',
    app_title: 'Study',
    app_icon_preset: 'study',
    perm_camera: 'true',
    perm_microphone: 'true',
    perm_location: 'true',
    perm_phone_calls: 'true',
    perm_notifications: 'true',
    study_code_enabled: 'true',
    study_code: defaultStudyCode,
    gemini_api_key: '',
    gemini_model: 'gemini-3.5-flash-lite',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  const adminCount = db.prepare('SELECT COUNT(*) AS count FROM admins').get().count;
  if (adminCount === 0) {
    const defaultUsername = (process.env.DEFAULT_ADMIN_USERNAME || 'admin').trim();
    const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
    const hash = bcrypt.hashSync(defaultPassword, 10);
    db.prepare(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)'
    ).run(defaultUsername, hash);
  }

  // Optional auto-seed pairs from DEFAULT_USER_PAIRS env var when DB has 0 users
  // Format: "Name1:1234+Name2:5678,Name3:2222+Name4:3333"
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const seedRaw = String(process.env.DEFAULT_USER_PAIRS || '').trim();
  if (userCount === 0 && seedRaw) {
    const pairEntries = seedRaw.split(',').map((s) => s.trim()).filter(Boolean);
    for (const entry of pairEntries) {
      const parts = entry.split('+').map((s) => s.trim());
      if (parts.length !== 2) continue;
      const [n1, c1] = parts[0].split(':').map((s) => s.trim());
      const [n2, c2] = parts[1].split(':').map((s) => s.trim());
      if (n1 && n2 && isValidCode(c1) && isValidCode(c2)) {
        try {
          createUserPair(
            { displayName: n1, accessCode: c1 },
            { displayName: n2, accessCode: c2 }
          );
        } catch (err) {
          console.warn('[DB] Skipping DEFAULT_USER_PAIRS entry:', err.message);
        }
      }
    }
  }
}

initDefaults();

function isValidCode(code) {
  return /^\d{4}$/.test(String(code || ''));
}

function generateUniqueCode() {
  const studyCodeRow = db.prepare("SELECT value FROM settings WHERE key = 'study_code'").get();
  const studyCode = studyCodeRow ? String(studyCodeRow.value).trim() : '';
  for (let i = 0; i < 100; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (code !== studyCode && !getUserByAccessCode(code)) return code;
  }
  throw new Error('Could not generate a unique 4-digit code.');
}

// --- Settings ---
function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return {
    chatLocked: map.chat_locked === 'true',
    allowUploads: map.allow_uploads !== 'false',
    privacyShield: map.privacy_shield !== 'false',
    appTitle: map.app_title || 'Study',
    appIconPreset: ['study', 'notes', 'calculator', 'calendar'].includes(map.app_icon_preset)
      ? map.app_icon_preset
      : 'study',
    permissions: {
      camera: map.perm_camera !== 'false',
      microphone: map.perm_microphone !== 'false',
      location: map.perm_location !== 'false',
      phoneCalls: map.perm_phone_calls !== 'false',
      notifications: map.perm_notifications !== 'false',
    },
    studyCodeEnabled: map.study_code_enabled !== 'false',
    studyCode: map.study_code || '0000',
    geminiApiKey: map.gemini_api_key || '',
    geminiModel: map.gemini_model || 'gemini-3.5-flash-lite',
  };
}

function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
  notifyWrite(true);
}

// --- Audit Logs ---
function addAuditLog(actorType, actorName, action, details = '', ipAddress = '') {
  db.prepare(
    'INSERT INTO audit_logs (actor_type, actor_name, action, details, ip_address) VALUES (?, ?, ?, ?, ?)'
  ).run(actorType, actorName, action, details, ipAddress);
}

function getAuditLogs(limit = 100) {
  return db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit);
}

// --- Admin ---
function getAdminByUsername(username) {
  return db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
}

function getAdminById(id) {
  return db.prepare('SELECT * FROM admins WHERE id = ?').get(id);
}

function updateAdminPassword(adminId, newPassword) {
  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare(
    "UPDATE admins SET password_hash = ?, token_version = token_version + 1, updated_at = datetime('now') WHERE id = ?"
  ).run(hash, adminId);
  notifyWrite(true);
  return getAdminById(adminId);
}

// --- Users (Pair-based, 4-digit access code) ---
function getNextPairId() {
  const maxUserPair = db.prepare('SELECT COALESCE(MAX(pair_id), 0) AS m FROM users').get().m;
  const maxMsgPair = db.prepare('SELECT COALESCE(MAX(pair_id), 0) AS m FROM messages').get().m;
  return Math.max(maxUserPair, maxMsgPair) + 1;
}

function getUsers() {
  return db
    .prepare(
      'SELECT id, user_id, display_name, access_code, pair_id, bound_device_id, bound_device_name, is_active, token_version, last_seen_at, created_at, updated_at FROM users ORDER BY pair_id ASC, id ASC'
    )
    .all();
}

function getUsersByPairId(pairId) {
  if (pairId == null) return [];
  return db
    .prepare(
      'SELECT id, user_id, display_name, access_code, pair_id, bound_device_id, bound_device_name, is_active, token_version, last_seen_at, created_at, updated_at FROM users WHERE pair_id = ? ORDER BY id ASC'
    )
    .all(pairId);
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function getUserByAccessCode(code) {
  return db.prepare('SELECT * FROM users WHERE access_code = ?').get(String(code || '').trim());
}

function getUserByBoundDeviceId(deviceId) {
  const clean = String(deviceId || '').trim();
  if (!clean) return null;
  return db.prepare('SELECT * FROM users WHERE bound_device_id = ? AND is_active = 1 LIMIT 1').get(clean);
}

function bindUserDevice(userId, deviceId, deviceName = '') {
  const cleanId = String(deviceId || '').trim().slice(0, 128);
  const cleanName = String(deviceName || '').trim().slice(0, 80);
  if (!cleanId) return getUserById(userId);
  db.prepare(
    `UPDATE users
     SET bound_device_id = ?,
         bound_device_name = CASE WHEN ? != '' THEN ? ELSE bound_device_name END,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(cleanId, cleanName, cleanName, userId);
  notifyWrite(true);
  return getUserById(userId);
}

function unbindUserDevice(userId) {
  const user = getUserById(userId);
  if (!user) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }
  db.prepare(
    `UPDATE users
     SET bound_device_id = '',
         bound_device_name = '',
         token_version = token_version + 1,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(userId);
  notifyWrite(true);
  return getUserById(userId);
}

function createUser({ displayName, accessCode }) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count >= MAX_USERS) {
    const err = new Error(`Maximum limit reached: only ${MAX_USERS} users are allowed.`);
    err.statusCode = 400;
    throw err;
  }

  const code = accessCode ? String(accessCode).trim() : generateUniqueCode();
  if (!isValidCode(code)) {
    const err = new Error('Access code must be exactly 4 digits (0-9).');
    err.statusCode = 400;
    throw err;
  }

  const existing = getUserByAccessCode(code);
  if (existing) {
    const err = new Error('This 4-digit code is already assigned to another user.');
    err.statusCode = 409;
    throw err;
  }

  const currentSettings = getSettings();
  if (currentSettings.studyCode && code === currentSettings.studyCode) {
    const err = new Error('This 4-digit code is reserved for Study Work mode. Choose a different code.');
    err.statusCode = 409;
    throw err;
  }

  const cleanName = String(displayName || '').trim() || `User ${count + 1}`;
  const slugBase = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user';
  const internalUserId = `${slugBase}_${code}`;

  const result = db
    .prepare(
      'INSERT INTO users (user_id, display_name, access_code, password_hash) VALUES (?, ?, ?, ?)'
    )
    .run(internalUserId, cleanName, code, '');

  return getUserById(result.lastInsertRowid);
}

function createUserPair(user1, user2) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count + 2 > MAX_USERS) {
    const err = new Error(`Maximum limit reached: only ${MAX_USERS} users (${MAX_USERS / 2} pairs) are allowed.`);
    err.statusCode = 400;
    throw err;
  }

  const code1 = user1.accessCode ? String(user1.accessCode).trim() : generateUniqueCode();
  let code2 = user2.accessCode ? String(user2.accessCode).trim() : generateUniqueCode();
  while (!user2.accessCode && code2 === code1) {
    code2 = generateUniqueCode();
  }

  if (!isValidCode(code1) || !isValidCode(code2)) {
    const err = new Error('Both access codes must be exactly 4 digits (0-9).');
    err.statusCode = 400;
    throw err;
  }

  if (code1 === code2) {
    const err = new Error('Person 1 and Person 2 must have different 4-digit codes.');
    err.statusCode = 400;
    throw err;
  }

  const conflict1 = getUserByAccessCode(code1);
  if (conflict1) {
    const err = new Error(`Code ${code1} is already assigned to "${conflict1.display_name}". Choose a different code.`);
    err.statusCode = 409;
    throw err;
  }
  const conflict2 = getUserByAccessCode(code2);
  if (conflict2) {
    const err = new Error(`Code ${code2} is already assigned to "${conflict2.display_name}". Choose a different code.`);
    err.statusCode = 409;
    throw err;
  }

  const currentSettings = getSettings();
  if (currentSettings.studyCode && (code1 === currentSettings.studyCode || code2 === currentSettings.studyCode)) {
    const err = new Error(`Code ${currentSettings.studyCode} is reserved for Study Work mode. Choose a different code.`);
    err.statusCode = 409;
    throw err;
  }

  const name1 = String(user1.displayName || '').trim() || 'Person 1';
  const name2 = String(user2.displayName || '').trim() || 'Person 2';
  const slug1 = (name1.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user1') + '_' + code1;
  const slug2 = (name2.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user2') + '_' + code2;
  const pairId = getNextPairId();

  db.exec('BEGIN');
  try {
    const stmt = db.prepare(
      'INSERT INTO users (user_id, display_name, access_code, pair_id, password_hash) VALUES (?, ?, ?, ?, ?)'
    );
    const r1 = stmt.run(slug1, name1, code1, pairId, '');
    const r2 = stmt.run(slug2, name2, code2, pairId, '');
    db.exec('COMMIT');
    notifyWrite(true);
    return [getUserById(r1.lastInsertRowid), getUserById(r2.lastInsertRowid)];
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function deleteUserPair(pairId) {
  const numericPairId = Number(pairId);
  if (!Number.isInteger(numericPairId) || numericPairId <= 0) {
    const err = new Error('Invalid pair ID.');
    err.statusCode = 400;
    throw err;
  }
  const usersInPair = getUsersByPairId(numericPairId);
  if (usersInPair.length === 0) {
    const err = new Error('Pair not found.');
    err.statusCode = 404;
    throw err;
  }
  const attachments = db
    .prepare('SELECT attachment_url FROM messages WHERE pair_id = ? AND attachment_url IS NOT NULL')
    .all(numericPairId);

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM messages WHERE pair_id = ?').run(numericPairId);
    db.prepare('DELETE FROM users WHERE pair_id = ?').run(numericPairId);
    db.exec('COMMIT');
    notifyWrite(true);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { deletedUsers: usersInPair, attachments };
}

function updateUser(id, { displayName, accessCode, isActive }) {
  const existing = getUserById(id);
  if (!existing) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  let nextCode = existing.access_code;
  let bumpToken = false;

  if (accessCode !== undefined && String(accessCode).trim() !== '') {
    const trimmed = String(accessCode).trim();
    if (!isValidCode(trimmed)) {
      const err = new Error('Access code must be exactly 4 digits (0-9).');
      err.statusCode = 400;
      throw err;
    }
    if (trimmed !== existing.access_code) {
      const conflict = getUserByAccessCode(trimmed);
      if (conflict && conflict.id !== existing.id) {
        const err = new Error('This 4-digit code is already assigned to the other user.');
        err.statusCode = 409;
        throw err;
      }
      const currentSettings = getSettings();
      if (currentSettings.studyCode && trimmed === currentSettings.studyCode) {
        const err = new Error('This 4-digit code is reserved for Study Work mode. Choose a different code.');
        err.statusCode = 409;
        throw err;
      }
      nextCode = trimmed;
      bumpToken = true;
    }
  }

  const nextDisplayName =
    displayName !== undefined ? String(displayName).trim() : existing.display_name;
  const nextActive =
    isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active;

  if (nextActive === 0 && existing.is_active === 1) {
    bumpToken = true;
  }

  const nextTokenVersion = bumpToken
    ? existing.token_version + 1
    : existing.token_version;

  db.prepare(
    `UPDATE users
     SET display_name = ?, access_code = ?, is_active = ?, token_version = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextDisplayName, nextCode, nextActive, nextTokenVersion, id);

  notifyWrite(true);
  return getUserById(id);
}

function revokeUserSessions(id) {
  const existing = getUserById(id);
  if (!existing) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }
  db.prepare(
    "UPDATE users SET token_version = token_version + 1, updated_at = datetime('now') WHERE id = ?"
  ).run(id);
  notifyWrite(false);
  return getUserById(id);
}

function deleteUser(id) {
  const existing = getUserById(id);
  if (!existing) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  notifyWrite(true);
  return existing;
}

function updateUserLastSeen(id) {
  db.prepare("UPDATE users SET last_seen_at = datetime('now') WHERE id = ?").run(id);
}

// --- Messages ---
function createMessage({
  senderId,
  pairId = null,
  recipientId = null,
  content = '',
  attachmentUrl = null,
  attachmentName = null,
  attachmentType = null,
  replyToId = null,
}) {
  let resolvedPairId = pairId;
  if (resolvedPairId == null) {
    const sender = getUserById(senderId);
    resolvedPairId = sender ? sender.pair_id : null;
  }
  const result = db
    .prepare(
      `INSERT INTO messages (sender_id, pair_id, recipient_id, content, attachment_url, attachment_name, attachment_type, reply_to_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(senderId, resolvedPairId ?? null, recipientId ?? null, content, attachmentUrl, attachmentName, attachmentType, replyToId);

  notifyWrite(false);
  return getMessageById(result.lastInsertRowid);
}

function getMessageById(id) {
  return db
    .prepare(
      `SELECT m.*,
              u.user_id AS sender_user_id,
              u.display_name AS sender_name,
              rec.display_name AS recipient_name,
              r.content AS reply_content,
              r.deleted_for_everyone AS reply_deleted_for_everyone,
              ru.display_name AS reply_sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN users rec ON rec.id = m.recipient_id
       LEFT JOIN messages r ON r.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = r.sender_id
       WHERE m.id = ?`
    )
    .get(id);
}

function getMessages(limit = 500) {
  return db
    .prepare(
      `SELECT m.*,
              u.user_id AS sender_user_id,
              u.display_name AS sender_name,
              rec.display_name AS recipient_name,
              r.content AS reply_content,
              r.deleted_for_everyone AS reply_deleted_for_everyone,
              ru.display_name AS reply_sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN users rec ON rec.id = m.recipient_id
       LEFT JOIN messages r ON r.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = r.sender_id
       ORDER BY m.id ASC
       LIMIT ?`
    )
    .all(limit);
}

function getMessagesForRoom({ userId, pairId = null, peerId = null, limit = 500 }) {
  let resolvedPairId = pairId;
  if (resolvedPairId == null && userId != null) {
    const u = getUserById(userId);
    resolvedPairId = u ? u.pair_id : null;
  }
  if (resolvedPairId == null) {
    return [];
  }
  if (peerId) {
    return db
      .prepare(
        `SELECT m.*,
                u.user_id AS sender_user_id,
                u.display_name AS sender_name,
                rec.display_name AS recipient_name,
                r.content AS reply_content,
                r.deleted_for_everyone AS reply_deleted_for_everyone,
                ru.display_name AS reply_sender_name
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         LEFT JOIN users rec ON rec.id = m.recipient_id
         LEFT JOIN messages r ON r.id = m.reply_to_id
         LEFT JOIN users ru ON ru.id = r.sender_id
         WHERE m.pair_id = ?
           AND ((m.sender_id = ? AND m.recipient_id = ?)
             OR (m.sender_id = ? AND m.recipient_id = ?))
         ORDER BY m.id ASC
         LIMIT ?`
      )
      .all(resolvedPairId, userId, peerId, peerId, userId, limit);
  }
  // Private Pair Chat (scoped strictly to resolvedPairId)
  return db
    .prepare(
      `SELECT m.*,
              u.user_id AS sender_user_id,
              u.display_name AS sender_name,
              rec.display_name AS recipient_name,
              r.content AS reply_content,
              r.deleted_for_everyone AS reply_deleted_for_everyone,
              ru.display_name AS reply_sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN users rec ON rec.id = m.recipient_id
       LEFT JOIN messages r ON r.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = r.sender_id
       WHERE m.pair_id = ?
       ORDER BY m.id ASC
       LIMIT ?`
    )
    .all(resolvedPairId, limit);
}

function parseDeletedForUsers(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function deleteMessageForMe(messageId, userId, pairId = null) {
  const msg = getMessageById(messageId);
  if (!msg) return null;
  if (pairId != null && msg.pair_id !== pairId) return null;
  const list = parseDeletedForUsers(msg.deleted_for_users);
  if (!list.includes(userId)) {
    list.push(userId);
    db.prepare('UPDATE messages SET deleted_for_users = ? WHERE id = ?').run(
      JSON.stringify(list),
      messageId
    );
  }
  return getMessageById(messageId);
}

function deleteMessageForEveryone(messageId, userId, pairId = null) {
  const msg = getMessageById(messageId);
  if (!msg) return { error: 'Message not found.', statusCode: 404 };
  if (pairId != null && msg.pair_id !== pairId) {
    return { error: 'Message not found.', statusCode: 404 };
  }
  if (msg.sender_id !== userId) {
    return { error: 'You can only delete your own messages for both.', statusCode: 403 };
  }
  db.prepare(
    "UPDATE messages SET deleted_for_everyone = 1, deleted_for_everyone_at = datetime('now') WHERE id = ?"
  ).run(messageId);
  return { message: getMessageById(messageId) };
}

function getAttachmentMessageInfo(attachmentUrl) {
  return db
    .prepare('SELECT pair_id, deleted_for_everyone FROM messages WHERE attachment_url = ? LIMIT 1')
    .get(attachmentUrl);
}

function isAttachmentDeletedForEveryone(attachmentUrl) {
  const row = getAttachmentMessageInfo(attachmentUrl);
  return Boolean(row && row.deleted_for_everyone);
}

function markMessagesReadBy(readerUserId, pairId = null, peerId = null) {
  let resolvedPairId = pairId;
  if (resolvedPairId == null && readerUserId != null) {
    const u = getUserById(readerUserId);
    resolvedPairId = u ? u.pair_id : null;
  }
  if (resolvedPairId == null) return 0;
  if (peerId) {
    const result = db
      .prepare(
        `UPDATE messages
         SET is_read = 1, read_at = datetime('now')
         WHERE pair_id = ? AND sender_id = ? AND recipient_id = ? AND is_read = 0`
      )
      .run(resolvedPairId, peerId, readerUserId);
    return result.changes;
  }
  const result = db
    .prepare(
      `UPDATE messages
       SET is_read = 1, read_at = datetime('now')
       WHERE pair_id = ? AND sender_id != ? AND is_read = 0`
    )
    .run(resolvedPairId, readerUserId);
  return result.changes;
}

function deleteMessage(id) {
  const msg = getMessageById(id);
  if (!msg) return null;
  db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  notifyWrite(false);
  return msg;
}

function clearAllMessages() {
  const attachments = db
    .prepare('SELECT attachment_url FROM messages WHERE attachment_url IS NOT NULL')
    .all();
  const result = db.prepare('DELETE FROM messages').run();
  notifyWrite(true);
  return { deletedCount: result.changes, attachments };
}

// --- Full JSON Backup & Restore (Pairs, Settings, Messages) ---
function exportBackupData() {
  const users = db
    .prepare(
      'SELECT id, user_id, display_name, access_code, pair_id, is_active, last_seen_at, created_at, updated_at FROM users ORDER BY pair_id ASC, id ASC'
    )
    .all();
  const settingsRows = db.prepare('SELECT key, value FROM settings ORDER BY key ASC').all();
  const messages = db
    .prepare(
      'SELECT id, sender_id, pair_id, recipient_id, content, attachment_url, attachment_name, attachment_type, reply_to_id, is_read, read_at, deleted_for_everyone, deleted_for_everyone_at, deleted_for_users, created_at FROM messages ORDER BY id ASC'
    )
    .all();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    users,
    settings: settingsRows,
    messages,
  };
}

function importBackupData(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.users)) {
    const err = new Error('Invalid backup file format.');
    err.statusCode = 400;
    throw err;
  }

  db.exec('BEGIN');
  try {
    let importedUsers = 0;
    let importedMessages = 0;
    const oldToNewUserId = new Map();

    // Clear existing users & messages before clean restore
    db.prepare('DELETE FROM messages').run();
    db.prepare('DELETE FROM users').run();

    const insertUser = db.prepare(
      `INSERT INTO users (user_id, display_name, access_code, pair_id, password_hash, is_active, last_seen_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', ?, ?, COALESCE(?, datetime('now')), COALESCE(?, datetime('now')))`
    );

    for (const u of payload.users) {
      const code = String(u.access_code || u.accessCode || '').trim();
      const displayName = String(u.display_name || u.displayName || '').trim();
      if (!isValidCode(code) || !displayName) continue;
      const slug =
        String(u.user_id || '').trim() ||
        `${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user'}_${code}`;
      const pairId = Number.isInteger(Number(u.pair_id ?? u.pairId)) ? Number(u.pair_id ?? u.pairId) : 1;
      const isActive = u.is_active === 0 || u.isActive === false ? 0 : 1;
      const res = insertUser.run(
        slug,
        displayName,
        code,
        pairId,
        isActive,
        u.last_seen_at || null,
        u.created_at || null,
        u.updated_at || null
      );
      if (u.id != null) {
        oldToNewUserId.set(Number(u.id), Number(res.lastInsertRowid));
      }
      importedUsers += 1;
    }

    if (Array.isArray(payload.settings)) {
      const upsertSetting = db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );
      for (const s of payload.settings) {
        if (s && s.key) {
          upsertSetting.run(String(s.key), String(s.value ?? ''));
        }
      }
    }

    if (Array.isArray(payload.messages)) {
      const insertMsg = db.prepare(
        `INSERT INTO messages (sender_id, pair_id, recipient_id, content, attachment_url, attachment_name, attachment_type, reply_to_id, is_read, read_at, deleted_for_everyone, deleted_for_everyone_at, deleted_for_users, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`
      );
      for (const m of payload.messages) {
        const mappedSender = oldToNewUserId.get(Number(m.sender_id));
        if (!mappedSender) continue;
        const mappedRecipient =
          m.recipient_id != null ? oldToNewUserId.get(Number(m.recipient_id)) || null : null;
        insertMsg.run(
          mappedSender,
          m.pair_id ?? null,
          mappedRecipient,
          String(m.content || ''),
          m.attachment_url || null,
          m.attachment_name || null,
          m.attachment_type || null,
          null,
          m.is_read ? 1 : 0,
          m.read_at || null,
          m.deleted_for_everyone ? 1 : 0,
          m.deleted_for_everyone_at || null,
          typeof m.deleted_for_users === 'string' ? m.deleted_for_users : '[]',
          m.created_at || null
        );
        importedMessages += 1;
      }
    }

    db.exec('COMMIT');
    notifyWrite(true);
    return { importedUsers, importedMessages };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// --- Study Work (Tasks & Notes) ---
function getStudyTasks() {
  return db
    .prepare('SELECT * FROM study_tasks ORDER BY is_done ASC, id DESC')
    .all()
    .map((t) => ({ ...t, is_done: Boolean(t.is_done) }));
}

function createStudyTask({ title, subject = 'General', priority = 'medium' }) {
  const cleanTitle = String(title || '').trim().slice(0, 200);
  const cleanSubject = String(subject || 'General').trim().slice(0, 50) || 'General';
  const cleanPriority = ['low', 'medium', 'high'].includes(String(priority)) ? String(priority) : 'medium';
  const result = db
    .prepare('INSERT INTO study_tasks (title, subject, priority) VALUES (?, ?, ?)')
    .run(cleanTitle, cleanSubject, cleanPriority);
  const row = db.prepare('SELECT * FROM study_tasks WHERE id = ?').get(result.lastInsertRowid);
  return { ...row, is_done: Boolean(row.is_done) };
}

function updateStudyTask(id, { isDone, title, subject, priority }) {
  const existing = db.prepare('SELECT * FROM study_tasks WHERE id = ?').get(id);
  if (!existing) return null;
  const nextDone = isDone !== undefined ? (isDone ? 1 : 0) : existing.is_done;
  const nextTitle = title !== undefined ? String(title).trim().slice(0, 200) || existing.title : existing.title;
  const nextSubject = subject !== undefined ? String(subject).trim().slice(0, 50) || 'General' : existing.subject;
  const nextPriority = priority !== undefined && ['low', 'medium', 'high'].includes(String(priority))
    ? String(priority)
    : existing.priority;
  db.prepare('UPDATE study_tasks SET title = ?, subject = ?, priority = ?, is_done = ? WHERE id = ?').run(
    nextTitle,
    nextSubject,
    nextPriority,
    nextDone,
    id
  );
  const row = db.prepare('SELECT * FROM study_tasks WHERE id = ?').get(id);
  return { ...row, is_done: Boolean(row.is_done) };
}

function deleteStudyTask(id) {
  const result = db.prepare('DELETE FROM study_tasks WHERE id = ?').run(id);
  return result.changes > 0;
}

function getStudyNotes() {
  return db.prepare('SELECT * FROM study_notes ORDER BY updated_at DESC, id DESC').all();
}

function createStudyNote({ title, subject = 'General', content = '' }) {
  const cleanTitle = String(title || '').trim().slice(0, 150) || 'Untitled Note';
  const cleanSubject = String(subject || 'General').trim().slice(0, 50) || 'General';
  const cleanContent = String(content || '').slice(0, 20000);
  const result = db
    .prepare('INSERT INTO study_notes (title, subject, content) VALUES (?, ?, ?)')
    .run(cleanTitle, cleanSubject, cleanContent);
  return db.prepare('SELECT * FROM study_notes WHERE id = ?').get(result.lastInsertRowid);
}

function updateStudyNote(id, { title, subject, content }) {
  const existing = db.prepare('SELECT * FROM study_notes WHERE id = ?').get(id);
  if (!existing) return null;
  const nextTitle = title !== undefined ? String(title).trim().slice(0, 150) || existing.title : existing.title;
  const nextSubject = subject !== undefined ? String(subject).trim().slice(0, 50) || 'General' : existing.subject;
  const nextContent = content !== undefined ? String(content).slice(0, 20000) : existing.content;
  db.prepare(
    "UPDATE study_notes SET title = ?, subject = ?, content = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextTitle, nextSubject, nextContent, id);
  return db.prepare('SELECT * FROM study_notes WHERE id = ?').get(id);
}

function deleteStudyNote(id) {
  const result = db.prepare('DELETE FROM study_notes WHERE id = ?').run(id);
  return result.changes > 0;
}

// --- Live Locations (Security / Admin Only) ---
function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function upsertUserLocation(userId, payload = {}) {
  const existing = db.prepare('SELECT * FROM user_locations WHERE user_id = ?').get(userId);
  const hasCoords =
    typeof payload.latitude === 'number' &&
    Number.isFinite(payload.latitude) &&
    payload.latitude >= -90 &&
    payload.latitude <= 90 &&
    typeof payload.longitude === 'number' &&
    Number.isFinite(payload.longitude) &&
    payload.longitude >= -180 &&
    payload.longitude <= 180;

  const lat = hasCoords ? payload.latitude : (existing?.latitude ?? null);
  const lng = hasCoords ? payload.longitude : (existing?.longitude ?? null);
  const accuracy =
    hasCoords && typeof payload.accuracy === 'number' && Number.isFinite(payload.accuracy) && payload.accuracy >= 0
      ? payload.accuracy
      : hasCoords
        ? null
        : (existing?.accuracy ?? null);
  const speed =
    hasCoords && typeof payload.speed === 'number' && Number.isFinite(payload.speed) && payload.speed >= 0
      ? payload.speed
      : hasCoords
        ? null
        : (existing?.speed ?? null);
  const heading =
    hasCoords && typeof payload.heading === 'number' && Number.isFinite(payload.heading) && payload.heading >= 0
      ? payload.heading
      : hasCoords
        ? null
        : (existing?.heading ?? null);

  const allowedStatuses = ['active', 'denied', 'unavailable', 'timeout', 'unsupported', 'insecure_context', 'blocked', 'unknown'];
  const rawStatus = String(payload.status || (hasCoords ? 'active' : 'unknown')).toLowerCase();
  const status = allowedStatuses.includes(rawStatus) ? rawStatus : (hasCoords ? 'active' : 'unknown');
  const errorMessage = String(payload.errorMessage || '').slice(0, 200);

  const provider = payload.provider
    ? String(payload.provider).trim().slice(0, 32)
    : (existing?.provider || '');

  const rawSteps = typeof payload.steps === 'number' && Number.isFinite(payload.steps) && payload.steps >= 0
    ? Math.floor(payload.steps)
    : null;
  const steps = rawSteps !== null ? Math.max(rawSteps, existing?.steps || 0) : (existing?.steps || 0);

  const cadence = typeof payload.cadence === 'number' && Number.isFinite(payload.cadence) && payload.cadence >= 0
    ? Math.round(payload.cadence * 10) / 10
    : (existing?.cadence || 0);

  const allowedMotions = ['stationary', 'walking', 'running', 'driving'];
  const rawMotion = String(payload.motionState || '').toLowerCase();
  const motionState = allowedMotions.includes(rawMotion)
    ? rawMotion
    : (existing?.motion_state || 'stationary');

  let distanceMeters = Number(existing?.distance_meters || 0);
  if (
    hasCoords &&
    existing &&
    typeof existing.latitude === 'number' &&
    typeof existing.longitude === 'number'
  ) {
    const seg = haversineMeters(existing.latitude, existing.longitude, lat, lng);
    // Ignore tiny GPS jitter (<2m) and impossible teleport spikes (>500m in <3s)
    const elapsedSec = existing.updated_at
      ? Math.max(1, (Date.now() - Date.parse(existing.updated_at.replace(' ', 'T') + 'Z')) / 1000)
      : 10;
    const maxReasonable = Math.max(150, elapsedSec * 50); // up to 180 km/h
    const accGate = accuracy != null && accuracy > 60 ? 8 : 2;
    if (seg >= accGate && seg <= maxReasonable) {
      distanceMeters = Math.round((distanceMeters + seg) * 10) / 10;
    }
  }

  const deviceName =
    payload.deviceName && String(payload.deviceName).trim()
      ? String(payload.deviceName).trim().slice(0, 80)
      : (existing?.device_name || '');

  const rawBattery =
    typeof payload.batteryLevel === 'number' &&
    Number.isFinite(payload.batteryLevel) &&
    payload.batteryLevel >= 0 &&
    payload.batteryLevel <= 100
      ? Math.round(payload.batteryLevel)
      : null;
  const batteryLevel = rawBattery !== null ? rawBattery : (existing?.battery_level ?? null);
  const batteryCharging =
    typeof payload.batteryCharging === 'boolean'
      ? (payload.batteryCharging ? 1 : 0)
      : (existing?.battery_charging ?? 0);

  db.prepare(
    `INSERT INTO user_locations (user_id, latitude, longitude, accuracy, speed, heading, provider, steps, cadence, motion_state, distance_meters, device_name, battery_level, battery_charging, status, error_message, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       latitude = excluded.latitude,
       longitude = excluded.longitude,
       accuracy = excluded.accuracy,
       speed = excluded.speed,
       heading = excluded.heading,
       provider = excluded.provider,
       steps = excluded.steps,
       cadence = excluded.cadence,
       motion_state = excluded.motion_state,
       distance_meters = excluded.distance_meters,
       device_name = excluded.device_name,
       battery_level = excluded.battery_level,
       battery_charging = excluded.battery_charging,
       status = excluded.status,
       error_message = excluded.error_message,
       updated_at = datetime('now')`
  ).run(userId, lat, lng, accuracy, speed, heading, provider, steps, cadence, motionState, distanceMeters, deviceName, batteryLevel, batteryCharging, status, errorMessage);

  if (hasCoords) {
    const lastHist = db
      .prepare('SELECT id, latitude, longitude, created_at FROM location_history WHERE user_id = ? ORDER BY id DESC LIMIT 1')
      .get(userId);
    const distFromLast = lastHist
      ? haversineMeters(lastHist.latitude, lastHist.longitude, lat, lng)
      : Infinity;
    const elapsedMs = lastHist
      ? Date.now() - Date.parse(lastHist.created_at.replace(' ', 'T') + 'Z')
      : Infinity;
    const shouldAppend = !lastHist || distFromLast >= 2 || elapsedMs > 15000;

    if (shouldAppend) {
      db.prepare(
        'INSERT INTO location_history (user_id, latitude, longitude, accuracy, speed, heading, motion_state, steps, provider) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(userId, lat, lng, accuracy, speed, heading, motionState, steps, provider);

      // Keep the latest 200 trail points per user for detailed movement/footsteps path
      db.prepare(
        `DELETE FROM location_history
         WHERE user_id = ? AND id NOT IN (
           SELECT id FROM location_history WHERE user_id = ? ORDER BY id DESC LIMIT 200
         )`
      ).run(userId, userId);
    }
  }

  return getUserLocationById(userId);
}

function getUserLocationById(userId) {
  return db
    .prepare(
      `SELECT u.id AS user_id,
              u.display_name,
              u.pair_id,
              u.is_active,
              u.last_seen_at,
              l.latitude,
              l.longitude,
              l.accuracy,
              l.speed,
              l.heading,
              COALESCE(l.provider, '') AS provider,
              COALESCE(l.steps, 0) AS steps,
              COALESCE(l.cadence, 0) AS cadence,
              COALESCE(l.motion_state, 'stationary') AS motion_state,
              COALESCE(l.distance_meters, 0) AS distance_meters,
              COALESCE(l.device_name, '') AS device_name,
              l.battery_level,
              COALESCE(l.battery_charging, 0) AS battery_charging,
              COALESCE(l.status, 'unknown') AS status,
              COALESCE(l.error_message, '') AS error_message,
              l.updated_at
       FROM users u
       LEFT JOIN user_locations l ON l.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId);
}

function getUserLocations() {
  return db
    .prepare(
      `SELECT u.id AS user_id,
              u.display_name,
              u.pair_id,
              u.is_active,
              u.last_seen_at,
              l.latitude,
              l.longitude,
              l.accuracy,
              l.speed,
              l.heading,
              COALESCE(l.provider, '') AS provider,
              COALESCE(l.steps, 0) AS steps,
              COALESCE(l.cadence, 0) AS cadence,
              COALESCE(l.motion_state, 'stationary') AS motion_state,
              COALESCE(l.distance_meters, 0) AS distance_meters,
              COALESCE(l.device_name, '') AS device_name,
              l.battery_level,
              COALESCE(l.battery_charging, 0) AS battery_charging,
              COALESCE(l.status, 'unknown') AS status,
              COALESCE(l.error_message, '') AS error_message,
              l.updated_at
       FROM users u
       LEFT JOIN user_locations l ON l.user_id = u.id
       ORDER BY u.pair_id ASC, u.id ASC`
    )
    .all();
}

function getUserLocationHistory(userId, limit = 150) {
  return db
    .prepare(
      'SELECT id, user_id, latitude, longitude, accuracy, speed, heading, motion_state, steps, provider, created_at FROM location_history WHERE user_id = ? ORDER BY id DESC LIMIT ?'
    )
    .all(userId, limit);
}

function clearUserLocation(userId) {
  db.prepare('DELETE FROM user_locations WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM location_history WHERE user_id = ?').run(userId);
  notifyWrite(false);
}

function clearAllLocations() {
  db.prepare('DELETE FROM user_locations').run();
  db.prepare('DELETE FROM location_history').run();
  notifyWrite(true);
}

module.exports = {
  MAX_USERS,
  DB_PATH,
  db,
  onWrite,
  exportBackupData,
  importBackupData,
  isValidCode,
  generateUniqueCode,
  getSettings,
  setSetting,
  addAuditLog,
  getAuditLogs,
  getAdminByUsername,
  getAdminById,
  updateAdminPassword,
  getUsers,
  getUsersByPairId,
  getUserById,
  getUserByAccessCode,
  getUserByBoundDeviceId,
  bindUserDevice,
  unbindUserDevice,
  createUser,
  createUserPair,
  deleteUserPair,
  updateUser,
  revokeUserSessions,
  deleteUser,
  updateUserLastSeen,
  createMessage,
  getMessageById,
  getMessages,
  getMessagesForRoom,
  markMessagesReadBy,
  parseDeletedForUsers,
  deleteMessageForMe,
  deleteMessageForEveryone,
  getAttachmentMessageInfo,
  isAttachmentDeletedForEveryone,
  deleteMessage,
  clearAllMessages,
  getStudyTasks,
  createStudyTask,
  updateStudyTask,
  deleteStudyTask,
  getStudyNotes,
  createStudyNote,
  updateStudyNote,
  deleteStudyNote,
  upsertUserLocation,
  getUserLocationById,
  getUserLocations,
  getUserLocationHistory,
  clearUserLocation,
  clearAllLocations,
};
