import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { basename, dirname, join } from 'node:path';

export interface StateFileStat {
  name: string;
  bytes: number;
  updatedAt: string;
}

export interface StorageHealthSummary {
  cloudBackupConfigured: boolean;
  lastCloudSyncAt: string | null;
  lastCloudSyncStatus: 'idle' | 'ok' | 'skipped' | 'error';
  lastCloudSyncMessage: string;
  stateFiles: StateFileStat[];
  uploads: {
    fileCount: number;
    totalBytes: number;
  };
  totalBytes: number;
}

const pendingDebounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const latestSnapshots = new Map<string, { fileName: string; snapshot: unknown; queuedAt: string }>();

let lastCloudSyncAt: string | null = null;
let lastCloudSyncStatus: 'idle' | 'ok' | 'skipped' | 'error' = 'idle';
let lastCloudSyncMessage = 'Local atomic disk persistence active.';

export function getDataDirectory(): string {
  return join(process.cwd(), '.data');
}

export function atomicWriteJsonFile(filePath: string, data: unknown, mode = 0o600): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${randomBytes(3).toString('hex')}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode });
  renameSync(tmpPath, filePath);
}

function isDisallowedHostOrIp(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  const ipKind = isIP(host);
  if (ipKind === 4) {
    const parts = host.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  } else if (ipKind === 6) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80')
    ) {
      return true;
    }
  }
  return false;
}

export function validateBackupEndpointUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (isDisallowedHostOrIp(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function pushSnapshotToRemote(engineKey: string, fileName: string, snapshot: unknown): Promise<boolean> {
  const endpoint = validateBackupEndpointUrl(process.env['STATE_BACKUP_URL'] || '');
  if (!endpoint) {
    lastCloudSyncStatus = 'skipped';
    lastCloudSyncMessage = 'Cloud backup webhook not configured; local disk snapshots healthy.';
    return false;
  }
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = process.env['STATE_BACKUP_TOKEN']?.trim();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const resp = await fetch(endpoint.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        engineKey,
        fileName,
        updatedAt: new Date().toISOString(),
        snapshot,
      }),
      signal: AbortSignal.timeout(5000),
    });
    lastCloudSyncAt = new Date().toISOString();
    if (resp.ok) {
      lastCloudSyncStatus = 'ok';
      lastCloudSyncMessage = `Synced ${fileName} to remote backup endpoint.`;
      return true;
    }
    lastCloudSyncStatus = 'error';
    lastCloudSyncMessage = `Remote backup returned status ${resp.status}.`;
    return false;
  } catch {
    lastCloudSyncAt = new Date().toISOString();
    lastCloudSyncStatus = 'error';
    lastCloudSyncMessage = 'Remote backup endpoint temporarily unreachable.';
    return false;
  }
}

export function enqueueCloudStateBackup(engineKey: string, filePath: string, snapshot: unknown): void {
  const fileName = basename(filePath);
  latestSnapshots.set(engineKey, {
    fileName,
    snapshot,
    queuedAt: new Date().toISOString(),
  });

  if (!validateBackupEndpointUrl(process.env['STATE_BACKUP_URL'] || '')) {
    return;
  }

  const prevTimer = pendingDebounceTimers.get(engineKey);
  if (prevTimer) {
    clearTimeout(prevTimer);
  }
  const timer = setTimeout(() => {
    pendingDebounceTimers.delete(engineKey);
    const entry = latestSnapshots.get(engineKey);
    if (!entry) return;
    void pushSnapshotToRemote(engineKey, entry.fileName, entry.snapshot);
  }, 1500);
  timer.unref?.();
  pendingDebounceTimers.set(engineKey, timer);
}

export async function flushAllCloudBackupsNow(): Promise<{
  synced: number;
  skipped: boolean;
  status: 'ok' | 'skipped' | 'error';
  message: string;
  timestamp: string;
}> {
  const nowIso = new Date().toISOString();
  const endpoint = validateBackupEndpointUrl(process.env['STATE_BACKUP_URL'] || '');
  if (!endpoint) {
    lastCloudSyncAt = nowIso;
    lastCloudSyncStatus = 'skipped';
    lastCloudSyncMessage = 'Local snapshots verified. Remote webhook (STATE_BACKUP_URL) is optional and unset.';
    return {
      synced: 0,
      skipped: true,
      status: 'skipped',
      message: lastCloudSyncMessage,
      timestamp: nowIso,
    };
  }

  let synced = 0;
  const dataDir = getDataDirectory();
  if (existsSync(dataDir)) {
    const entries = readdirSync(dataDir);
    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const fullPath = join(dataDir, entry);
      try {
        const raw = JSON.parse(readFileSync(fullPath, 'utf8'));
        const ok = await pushSnapshotToRemote(entry.replace(/\.json$/, ''), entry, raw);
        if (ok) synced += 1;
      } catch {
        // Skip unreadable JSON
      }
    }
  }
  return {
    synced,
    skipped: false,
    status: lastCloudSyncStatus === 'idle' ? 'ok' : lastCloudSyncStatus,
    message: lastCloudSyncMessage,
    timestamp: nowIso,
  };
}

function walkUploadsStats(dirPath: string): { fileCount: number; totalBytes: number } {
  if (!existsSync(dirPath)) return { fileCount: 0, totalBytes: 0 };
  let fileCount = 0;
  let totalBytes = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        try {
          totalBytes += statSync(full).size;
          fileCount += 1;
        } catch {
          // Ignore deleted temp
        }
      }
    }
  }
  return { fileCount, totalBytes };
}

export function getStorageHealthSummary(): StorageHealthSummary {
  const dataDir = getDataDirectory();
  const stateFiles: StateFileStat[] = [];
  let stateBytes = 0;
  if (existsSync(dataDir)) {
    for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      try {
        const st = statSync(join(dataDir, entry.name));
        stateFiles.push({
          name: entry.name,
          bytes: st.size,
          updatedAt: st.mtime.toISOString(),
        });
        stateBytes += st.size;
      } catch {
        // Ignore transient tmp
      }
    }
  }
  stateFiles.sort((a, b) => a.name.localeCompare(b.name));
  const uploads = walkUploadsStats(join(dataDir, 'uploads'));
  return {
    cloudBackupConfigured: Boolean(validateBackupEndpointUrl(process.env['STATE_BACKUP_URL'] || '')),
    lastCloudSyncAt,
    lastCloudSyncStatus,
    lastCloudSyncMessage,
    stateFiles,
    uploads,
    totalBytes: stateBytes + uploads.totalBytes,
  };
}

function redactSensitiveFields(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveFields(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (
        lower === 'sessions' ||
        lower.includes('passwordhash') ||
        lower.includes('passwordsalt') ||
        lower.includes('tokenhash') ||
        lower.includes('secret') ||
        lower.includes('encrypted') ||
        lower.includes('apikey')
      ) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveFields(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function buildSanitizedStateExportBundle(): {
  exportedAt: string;
  version: number;
  files: Record<string, unknown>;
} {
  const dataDir = getDataDirectory();
  const files: Record<string, unknown> = {};
  if (existsSync(dataDir)) {
    for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      try {
        const raw = JSON.parse(readFileSync(join(dataDir, entry.name), 'utf8'));
        files[entry.name] = redactSensitiveFields(raw);
      } catch {
        // Skip corrupt file
      }
    }
  }
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    files,
  };
}
