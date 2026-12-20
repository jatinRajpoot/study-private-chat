const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const SNAPSHOT_ID = 'main';
const DEBOUNCE_MS = 800;

let pool = null;
let enabled = false;
let connected = false;
let restoredOnBoot = false;
let lastSyncedAt = null;
let lastSyncError = null;

let syncTimer = null;
let syncInFlight = null;
let syncPending = false;
let boundDbPath = null;
let boundDbInstance = null;

function getDatabaseUrl() {
  return String(process.env.DATABASE_URL || '').trim();
}

function createPool(connectionString) {
  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');
  return new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 12000,
  });
}

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sqlite_snapshots (
      id TEXT PRIMARY KEY,
      data BYTEA NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

/**
 * Restores chat.db from PostgreSQL (DATABASE_URL) BEFORE node:sqlite opens it.
 */
async function restoreDatabaseIfAvailable(dbPath) {
  boundDbPath = dbPath;
  const url = getDatabaseUrl();
  if (!url) {
    enabled = false;
    connected = false;
    console.log('[CloudSync] DATABASE_URL not set — running with local SQLite only.');
    return { enabled: false, restored: false };
  }

  enabled = true;
  try {
    pool = createPool(url);
    pool.on('error', (err) => {
      lastSyncError = err.message;
      console.error('[CloudSync] Pool error:', err.message);
    });

    await ensureSchema();
    connected = true;
    lastSyncError = null;

    const res = await pool.query(
      'SELECT data, updated_at FROM sqlite_snapshots WHERE id = $1 LIMIT 1',
      [SNAPSHOT_ID]
    );

    if (res.rows.length > 0 && Buffer.isBuffer(res.rows[0].data) && res.rows[0].data.length > 0) {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
      // Remove any stale WAL/SHM files before replacing chat.db
      for (const suffix of ['-wal', '-shm']) {
        const walFile = dbPath + suffix;
        if (fs.existsSync(walFile)) {
          try {
            fs.unlinkSync(walFile);
          } catch {
            // ignore
          }
        }
      }
      const tmpPath = `${dbPath}.restore.tmp`;
      fs.writeFileSync(tmpPath, res.rows[0].data);
      fs.renameSync(tmpPath, dbPath);

      restoredOnBoot = true;
      lastSyncedAt = res.rows[0].updated_at
        ? new Date(res.rows[0].updated_at).toISOString()
        : new Date().toISOString();
      console.log(
        `[CloudSync] Restored chat.db from cloud database (${res.rows[0].data.length} bytes, last saved ${lastSyncedAt}).`
      );
      return { enabled: true, restored: true, updatedAt: lastSyncedAt };
    }

    console.log('[CloudSync] Connected to cloud database. No prior snapshot found yet; will save on first write.');
    return { enabled: true, restored: false };
  } catch (err) {
    connected = false;
    lastSyncError = err.message;
    console.error('[CloudSync] Failed to connect/restore on boot:', err.message);
    return { enabled: true, restored: false, error: err.message };
  }
}

async function runSnapshotUpload() {
  if (!enabled || !pool || !boundDbPath || !boundDbInstance) return false;
  if (syncInFlight) {
    syncPending = true;
    return syncInFlight;
  }

  syncInFlight = (async () => {
    try {
      // Flush WAL into main chat.db file for a clean, consistent snapshot
      boundDbInstance.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      if (!fs.existsSync(boundDbPath)) return false;
      const bytes = fs.readFileSync(boundDbPath);
      if (bytes.length === 0) return false;

      await ensureSchema();
      const res = await pool.query(
        `INSERT INTO sqlite_snapshots (id, data, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (id) DO UPDATE
         SET data = EXCLUDED.data, updated_at = NOW()
         RETURNING updated_at`,
        [SNAPSHOT_ID, bytes]
      );
      connected = true;
      lastSyncError = null;
      lastSyncedAt = res.rows[0]?.updated_at
        ? new Date(res.rows[0].updated_at).toISOString()
        : new Date().toISOString();
      return true;
    } catch (err) {
      connected = false;
      lastSyncError = err.message;
      console.error('[CloudSync] Snapshot upload failed:', err.message);
      return false;
    } finally {
      syncInFlight = null;
      if (syncPending) {
        syncPending = false;
        runSnapshotUpload();
      }
    }
  })();

  return syncInFlight;
}

function attachDatabase(dbPath, dbInstance) {
  boundDbPath = dbPath;
  boundDbInstance = dbInstance;
  // If connected to cloud DB and no snapshot existed yet, save initial DB once
  if (enabled && connected && !restoredOnBoot) {
    scheduleSync(true);
  }
}

function scheduleSync(immediate = false) {
  if (!enabled || !pool || !boundDbPath || !boundDbInstance) return;
  if (immediate) {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    runSnapshotUpload();
    return;
  }
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    runSnapshotUpload();
  }, DEBOUNCE_MS);
}

async function flushNow() {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (!enabled || !pool || !boundDbPath || !boundDbInstance) return false;
  return runSnapshotUpload();
}

async function close() {
  await flushNow();
  if (pool) {
    try {
      await pool.end();
    } catch {
      // ignore
    }
    pool = null;
  }
}

function getStatus() {
  return {
    enabled,
    connected,
    restoredOnBoot,
    lastSyncedAt,
    lastSyncError,
  };
}

module.exports = {
  restoreDatabaseIfAvailable,
  attachDatabase,
  scheduleSync,
  flushNow,
  close,
  getStatus,
};
