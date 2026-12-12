/**
 * Loads the right env file depending on NODE_ENV:
 *   development (default) -> dev.env
 *   production            -> prod.env
 */
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const NODE_ENV = process.env.NODE_ENV || 'development';
const FILES = { development: 'dev.env', production: 'prod.env' };
const envFile = FILES[NODE_ENV] || 'dev.env';
const envPath = path.resolve(__dirname, '..', '..', envFile);

if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  console.warn(`[env] ${envFile} not found. Copy example.env to ${envFile} first.`);
}

const bool = (v, d = false) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');
const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));

const config = {
  env: NODE_ENV,
  envFile,
  port: num(process.env.PORT, 5000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: num(process.env.DB_PORT, 1433),
    instance: process.env.DB_INSTANCE || '', // e.g. SQLEXPRESS (leave empty to use DB_PORT)
    name: process.env.DB_NAME || 'community_services',
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || '',
    encrypt: bool(process.env.DB_ENCRYPT, false),
    trustServerCertificate: bool(process.env.DB_TRUST_SERVER_CERT, true),
    sync: bool(process.env.DB_SYNC, true),
    syncAlter: bool(process.env.DB_SYNC_ALTER, false),
    logging: bool(process.env.DB_LOGGING, false),
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  bcryptRounds: num(process.env.BCRYPT_ROUNDS, 10),
  ai: {
    enabled: bool(process.env.AI_ENABLED, true),
    baseUrl: (process.env.AI_SERVICE_URL || 'http://localhost:8000/api/ai').replace(/\/$/, ''),
    timeoutMs: num(process.env.AI_TIMEOUT_MS, 5000),
  },
  matchTopN: num(process.env.MATCH_TOP_N, 10),
  admin: {
    name: process.env.ADMIN_NAME || 'System Admin',
    email: (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || 'Admin12345!',
  },
};

if (!config.jwt.secret) {
  console.error('[env] JWT_SECRET is missing. Check your env file.');
  process.exit(1);
}
if (!/^\w+$/.test(config.db.name)) {
  console.error('[env] DB_NAME may contain only letters, numbers and underscore.');
  process.exit(1);
}

module.exports = config;
