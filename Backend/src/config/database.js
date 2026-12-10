import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { env } from './env.js';

const execFileAsync = promisify(execFile);

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log('[DB] MongoDB connection established.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[DB] MongoDB reconnected.');
  });

  mongoose.connection.on('error', (err) => {
    // Log error message only; never log connection URI or credentials.
    console.error(`[DB ERROR] MongoDB connection error: ${err.message}`);
  });
}

function getDbNameFromUri(uri) {
  try {
    const parsed = new URL(uri);
    const dbPath = parsed.pathname.replace(/^\/+/, '').trim();
    return dbPath || env.MONGODB_DB_NAME;
  } catch {
    return env.MONGODB_DB_NAME;
  }
}

function isSrvDnsError(err) {
  const msg = err?.message || '';
  return (
    env.MONGODB_URI.startsWith('mongodb+srv://') &&
    (msg.includes('querySrv ECONNREFUSED') ||
      msg.includes('querySrv ETIMEOUT') ||
      msg.includes('queryTxt ECONNREFUSED') ||
      msg.includes('queryTxt ETIMEOUT'))
  );
}

/**
 * Resolves mongodb+srv:// SRV/TXT records via the Windows OS DNS resolver when Node's
 * c-ares resolver encounters ECONNREFUSED/ETIMEOUT on Windows.
 */
async function buildStandardUriViaOsDns(srvUri) {
  if (process.platform !== 'win32') {
    throw new Error('OS DNS SRV fallback is only implemented on Windows.');
  }

  const parsed = new URL(srvUri);
  const host = parsed.hostname;
  if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
    throw new Error('Invalid MongoDB SRV hostname.');
  }

  const psScript = `
    $srv = Resolve-DnsName -Name "_mongodb._tcp.${host}" -Type SRV -ErrorAction Stop |
      Where-Object { $_.Type -eq 'SRV' } |
      Select-Object NameTarget, Port;
    $txt = Resolve-DnsName -Name "${host}" -Type TXT -ErrorAction SilentlyContinue |
      Where-Object { $_.Type -eq 'TXT' } |
      Select-Object -ExpandProperty Strings;
    @{ srv = @($srv); txt = @($txt) } | ConvertTo-Json -Compress
  `;

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', psScript],
    { timeout: 15000 }
  );

  const dnsResult = JSON.parse(stdout.trim());
  const srvRecords = Array.isArray(dnsResult.srv) ? dnsResult.srv : [];
  if (srvRecords.length === 0) {
    throw new Error('No SRV records resolved for MongoDB Atlas cluster.');
  }

  const hosts = srvRecords.map((r) => `${r.NameTarget}:${r.Port || 27017}`).join(',');
  const authPart = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ''}@`
    : '';
  const dbPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : `/${env.MONGODB_DB_NAME}`;

  const params = new URLSearchParams();
  for (const txtEntry of dnsResult.txt || []) {
    const txtParams = new URLSearchParams(txtEntry);
    for (const [k, v] of txtParams.entries()) {
      params.set(k, v);
    }
  }
  for (const [k, v] of parsed.searchParams.entries()) {
    params.set(k, v);
  }
  if (!params.has('tls') && !params.has('ssl')) {
    params.set('tls', 'true');
  }

  return `mongodb://${authPart}${hosts}${dbPath}?${params.toString()}`;
}

/**
 * Establishes a Mongoose connection using the validated MONGODB_URI.
 */
export async function connectDatabase() {
  registerConnectionListeners();

  const dbName = getDbNameFromUri(env.MONGODB_URI);
  // Connect outbound to Atlas/MongoDB via MONGODB_URI (Atlas 0.0.0.0/0 IP Access List permits client connections)
  const connectOptions = {
    dbName,
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
    socketTimeoutMS: 45000,
    maxIdleTimeMS: 60000,
    heartbeatFrequencyMS: 15000,
    maxPoolSize: 25,
    minPoolSize: 2,
    family: 4,
  };

  let targetUri = env.MONGODB_URI;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await mongoose.connect(targetUri, connectOptions);
      return mongoose.connection;
    } catch (err) {
      if (targetUri.startsWith('mongodb+srv://') && isSrvDnsError(err)) {
        console.warn('[DB] Node SRV DNS lookup failed; falling back to Windows OS DNS resolver...');
        try {
          targetUri = await buildStandardUriViaOsDns(env.MONGODB_URI);
          await mongoose.connect(targetUri, connectOptions);
          return mongoose.connection;
        } catch (fallbackErr) {
          if (attempt < maxAttempts) {
            console.warn(`[DB] Attempt ${attempt} via OS DNS fallback timed out (${fallbackErr.message}). Retrying in 2s...`);
            await new Promise((resolve) => setTimeout(resolve, 2000));
            continue;
          }
          console.error(`[DB ERROR] Failed to connect to MongoDB via OS DNS fallback: ${fallbackErr.message}`);
          throw fallbackErr;
        }
      }

      if (attempt < maxAttempts) {
        console.warn(`[DB] Connection attempt ${attempt} failed (${err.message}). Retrying in 2s...`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
        continue;
      }

      console.error(`[DB ERROR] Failed to connect to MongoDB: ${err.message}`);
      throw err;
    }
  }
}

/**
 * Gracefully closes the Mongoose connection.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

/**
 * Verifies MongoDB connection readiness via ping and checks whether the connected
 * MongoDB topology supports multi-document ACID transactions (replica set / mongos).
 */
export async function checkDatabaseReadiness() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { ready: false, database: 'disconnected', transactionsSupported: false };
  }

  try {
    const admin = mongoose.connection.db.admin();
    await admin.ping();
    const hello = await admin.command({ hello: 1 }).catch(() => ({}));
    const transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return {
      ready: true,
      database: 'connected',
      transactionsSupported,
    };
  } catch (err) {
    return {
      ready: false,
      database: 'error',
      transactionsSupported: false,
      error: err.message,
    };
  }
}
