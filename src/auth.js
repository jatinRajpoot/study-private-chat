const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const db = require('./db');

function resolveJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  const secretPath = path.join(dataDir, '.jwt_secret');
  if (fs.existsSync(secretPath)) {
    return fs.readFileSync(secretPath, 'utf8').trim();
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(path.dirname(secretPath), { recursive: true });
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = resolveJwtSecret();

const USER_COOKIE = 'duo_user_token';
const ADMIN_COOKIE = 'duo_admin_token';
const STUDY_COOKIE = 'duo_study_token';

function signUserToken(user) {
  return jwt.sign(
    {
      role: 'user',
      id: user.id,
      userId: user.user_id,
      tv: user.token_version,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function signAdminToken(admin) {
  return jwt.sign(
    {
      role: 'admin',
      id: admin.id,
      username: admin.username,
      tv: admin.token_version,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function signStudyToken() {
  const settings = db.getSettings();
  return jwt.sign(
    {
      role: 'study',
      code: settings.studyCode,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function signLocationToken(user) {
  return jwt.sign(
    {
      role: 'location_sync',
      id: user.id,
    },
    JWT_SECRET,
    { expiresIn: '365d' }
  );
}

function verifyUserToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'user') return null;
    const user = db.getUserById(payload.id);
    if (!user || !user.is_active) return null;
    if (user.token_version !== payload.tv) return null;
    return user;
  } catch {
    return null;
  }
}

function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'admin') return null;
    const admin = db.getAdminById(payload.id);
    if (!admin) return null;
    if (admin.token_version !== payload.tv) return null;
    return admin;
  } catch {
    return null;
  }
}

function verifyStudyToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'study') return null;
    const settings = db.getSettings();
    if (!settings.studyCodeEnabled) return null;
    if (payload.code !== settings.studyCode) return null;
    return { mode: 'study' };
  } catch {
    return null;
  }
}

function verifyLocationToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'location_sync') return null;
    const user = db.getUserById(payload.id);
    if (!user || !user.is_active) return null;
    return user;
  } catch {
    return null;
  }
}

function requireUserOrLocationToken(req, res, next) {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    const user = verifyLocationToken(bearer);
    if (user) {
      req.user = user;
      return next();
    }
  }
  const cookieToken = req.cookies?.[USER_COOKIE];
  const user = verifyUserToken(cookieToken);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }
  req.user = user;
  next();
}

function requireUser(req, res, next) {
  const token = req.cookies?.[USER_COOKIE];
  const user = verifyUserToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const token = req.cookies?.[ADMIN_COOKIE];
  const admin = verifyAdminToken(token);
  if (!admin) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  req.admin = admin;
  next();
}

function requireStudy(req, res, next) {
  const token = req.cookies?.[STUDY_COOKIE];
  const study = verifyStudyToken(token);
  if (!study) {
    return res.status(401).json({ error: 'Study session required.' });
  }
  req.study = study;
  next();
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function clearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

module.exports = {
  USER_COOKIE,
  ADMIN_COOKIE,
  STUDY_COOKIE,
  signUserToken,
  signAdminToken,
  signStudyToken,
  signLocationToken,
  verifyUserToken,
  verifyAdminToken,
  verifyStudyToken,
  verifyLocationToken,
  requireUser,
  requireUserOrLocationToken,
  requireAdmin,
  requireStudy,
  parseCookies,
  cookieOptions,
  clearCookieOptions,
};
