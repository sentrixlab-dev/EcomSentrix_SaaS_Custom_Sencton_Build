import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { WebSocketServer } from 'ws';
import { computeFraudTokenHash } from './app/core/models/saas.models';
import { registerFraudBlockListener, runFraudCheckEngine } from './server/fraud/fraud-engine';
import {
  createFraudApiRouter,
  extractClientIpHash,
  extractRawClientIp,
  type ResolvedFraudActor,
} from './server/fraud/routes';
import { sendTenantTelegramAlert } from './server/fraud/telegram';
import { getPublicTenantChannelsAndPolicy, verifyProofToken } from './server/fraud/verification-channels';
import {
  dispatchPixelEventById,
  handleOrderLifecycleMilestone,
  recordOrderPixelEvent,
  upsertTenantPixelSettings,
} from './server/pixel/engine';
import { createPixelApiRouter } from './server/pixel/routes';
import { createPaymentsApiRouter } from './server/payments/routes';
import { findCourierParcelForTracking } from './server/courier/engine';
import { createCourierApiRouter } from './server/courier/routes';
import { getAzureSpeechServerConfig } from './server/ai-call/engine';
import { createAiCallApiRouter } from './server/ai-call/routes';
import { createMediaApiRouter, registerUploadsStaticRoute } from './server/media/routes';
import {
  buildSanitizedStateExportBundle,
  enqueueCloudStateBackup,
  flushAllCloudBackupsNow,
  getStorageHealthSummary,
} from './server/storage/cloud-state-sync';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
app.set('trust proxy', 1);

const mediaUploadJsonParser = express.json({ limit: '6mb' });
app.post('/api/v1/merchant/stores/:storeId/media/upload', mediaUploadJsonParser);
app.post('/v1/merchant/stores/:storeId/media/upload', mediaUploadJsonParser);
app.post('/api/v1/ai-calls/stores/:storeId/dedicated-numbers/order', mediaUploadJsonParser);

const defaultJsonParser = express.json({
  limit: '1mb',
  verify: (req, _res, buf) => {
    (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
  },
});
app.use((req, res, next) => {
  if (req.path.endsWith('/media/upload') || req.path.endsWith('/dedicated-numbers/order')) {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

const angularApp = new AngularNodeAppEngine();

function normalizeBdPhoneServer(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Mobile & PWA API Readiness: Health Endpoint
 */
app.get('/api/v1/health', (_req, res) => {
  const azureCfg = getAzureSpeechServerConfig();
  res.json({
    ok: true,
    service: 'bd-commerce-saas-api',
    version: '1.1.0',
    geminiConfigured: Boolean(
      process.env['GEMINI_API_KEY']?.trim() ||
        process.env['GOOGLE_API_KEY']?.trim() ||
        process.env['API_KEY']?.trim(),
    ),
    azureSpeechConfigured: azureCfg.configured,
    azureKeyFound: azureCfg.keyFound,
    azureRegionFound: azureCfg.regionFound,
    azureSpeechRegion: azureCfg.region || null,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Storefront Visitor IP & Device Shield Fingerprint (Zero-PII Hash Matching)
 */
app.post('/api/v1/storefront/client-fingerprint', (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : Array.isArray(forwarded)
        ? String(forwarded[0] || '').trim()
        : req.ip || '127.0.0.1';
  const cleanIp = rawIp.replace(/^::ffff:/, '').trim() || '127.0.0.1';
  const phone = typeof req.body?.phone === 'string' ? normalizeBdPhoneServer(req.body.phone) : '';
  const deviceToken = typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : '';

  res.json({
    ipHash: computeFraudTokenHash('IP', cleanIp),
    phoneHash: phone ? computeFraudTokenHash('PHONE', phone) : null,
    deviceHash: deviceToken ? computeFraudTokenHash('DEVICE', deviceToken) : null,
    checkedAt: new Date().toISOString(),
  });
});

/**
 * Live BD Courier Fraud Check Proxy
 * Routes through the real multi-provider Fraud Intelligence Engine (BD Courier API + Pixahunt +
 * fraudchecker.pro.bd + onecodesoft.com + optional Packzy key) with zero synthetic heuristics.
 */
app.post('/api/v1/storefront/fraud-check', async (req, res) => {
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
  const tenantId =
    typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
      ? req.body.tenantId.trim().replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 80)
      : 'platform_public';
  const phone = normalizeBdPhoneServer(rawPhone);

  if (!/^01[3-9]\d{8}$/.test(phone)) {
    res.status(400).json({
      error: 'Invalid Bangladesh mobile number. Expected 11 digits starting with 01.',
    });
    return;
  }

  const rawIp = extractRawClientIp(req);
  const ipHash = extractClientIpHash(req);
  const engineRes = await runFraudCheckEngine({
    rawPhone: phone,
    tenantId,
    actorUid: null,
    mode: 'admin',
    checkType: 'manual',
    rawIp,
    ipHash,
    forceRefresh: req.body?.forceRefresh === true,
  });

  if (!engineRes.ok) {
    res.status(engineRes.statusCode).json({
      error: engineRes.error,
      quotaExceeded: Boolean(engineRes.quotaExceeded),
    });
    return;
  }

  const r = engineRes.result;
  const riskLevel =
    r.dataStatus === 'unverified' && r.totalOrders === 0
      ? 'UNKNOWN'
      : r.riskLevel;

  res.json({
    phone: r.canonicalPhone,
    successRate: r.successRate,
    totalParcels: r.totalOrders,
    delivered: r.totalDelivery,
    cancelled: r.totalCancel,
    riskLevel,
    riskScore: r.riskScore,
    decision: r.decision,
    dataStatus: r.dataStatus,
    fraudReportsCount: r.fraudReportsCount,
    providerRiskVerdict: r.providerRiskVerdict,
    reasons: r.reasons,
    source: r.dataStatus === 'unverified' ? 'UNAVAILABLE' : 'LIVE_API',
    couriers: r.courierSummary.map((c) => ({
      name: c.courier,
      total: c.orders,
      delivered: c.delivery,
      cancelled: c.cancel,
      successRate: c.successRate,
      source: c.source,
    })),
    checkedAt: new Date().toISOString(),
  });
});

/**
 * Legacy Pixel Isolate endpoint replaced by authenticated server-vaulted createPixelApiRouter below.
 */

function csvEscape(val: string | number | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Dynamic Facebook / Meta Advantage+ Product Catalog CSV Feed
 * Publicly fetches active products for an active store slug for Meta Commerce Manager sync.
 */
app.get('/api/v1/catalog/:slug/feed.csv', async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!slug) {
    res.status(400).send('Invalid store slug');
    return;
  }

  let fbCfg: { projectId?: string; firestoreDatabaseId?: string } = {};
  try {
    fbCfg = JSON.parse(readFileSync(join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  } catch {
    res.status(500).send('Missing firebase config');
    return;
  }

  const projectId = fbCfg.projectId;
  const dbId = fbCfg.firestoreDatabaseId || '(default)';
  if (!projectId) {
    res.status(500).send('Invalid firebase config');
    return;
  }

  try {
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(dbId)}/documents`;
    const runQueryUrl = `${baseUrl}:runQuery`;

    const tenantRes = await fetch(runQueryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'tenants' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: slug } } },
                { fieldFilter: { field: { fieldPath: 'active' }, op: 'EQUAL', value: { booleanValue: true } } },
              ],
            },
          },
          limit: 1,
        },
      }),
    });

    const tenantRows = (await tenantRes.json()) as { document?: { name: string; fields?: Record<string, { stringValue?: string }> } }[];
    const tenantDoc = tenantRows.find((r) => r.document)?.document;
    if (!tenantDoc) {
      res.status(404).send('Store not found');
      return;
    }

    const tenantId = tenantDoc.name.split('/').pop() || '';
    const brandName = tenantDoc.fields?.['name']?.stringValue || slug;
    const origin = `${req.protocol}://${req.get('host')}`;

    const prodRes = await fetch(`${baseUrl}/tenants/${encodeURIComponent(tenantId)}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'products' }],
          where: {
            fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'ACTIVE' } },
          },
          limit: 250,
        },
      }),
    });

    interface FsProdDoc {
      document?: {
        name: string;
        fields?: Record<string, { stringValue?: string; integerValue?: string; doubleValue?: number }>;
      };
    }

    const prodRows = (await prodRes.json()) as FsProdDoc[];
    const lines = ['id,title,description,availability,condition,price,link,image_link,brand'];

    for (const row of prodRows) {
      const f = row.document?.fields;
      if (!f) continue;
      const id = f['id']?.stringValue || row.document?.name.split('/').pop() || '';
      const title = f['name']?.stringValue || 'Product';
      const desc = f['description']?.stringValue || title;
      const stockQty = Number(f['stockQty']?.integerValue ?? f['stockQty']?.doubleValue ?? 0);
      const salePrice = Number(f['salePrice']?.integerValue ?? f['salePrice']?.doubleValue ?? 0);
      const image = f['desktopImage']?.stringValue || '';
      const fullImage = image.startsWith('http') ? image : `${origin}${image.startsWith('/') ? image : `/${image}`}`;

      lines.push(
        [
          csvEscape(id),
          csvEscape(title),
          csvEscape(desc),
          csvEscape(stockQty > 0 ? 'in stock' : 'out of stock'),
          csvEscape('new'),
          csvEscape(`${salePrice} BDT`),
          csvEscape(`${origin}/store/${slug}`),
          csvEscape(fullImage),
          csvEscape(brandName),
        ].join(','),
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="${slug}-facebook-catalog.csv"`);
    res.send(lines.join('\n'));
  } catch (err) {
    res.status(500).send(err instanceof Error ? err.message : 'Failed to generate catalog CSV');
  }
});

/**
 * Dynamic Storefront XML Sitemap & Robots.txt per Store Slug
 */
app.get('/api/v1/seo/:slug/sitemap.xml', (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!slug) {
    res.status(400).send('Invalid store slug');
    return;
  }
  const origin = `${req.protocol}://${req.get('host')}`;
  const today = new Date().toISOString().slice(0, 10);
  const paths = [
    `/store/${slug}`,
    `/store/${slug}/about`,
    `/store/${slug}/return-policy`,
    `/store/${slug}/terms`,
    `/store/${slug}/privacy-policy`,
    `/store/${slug}/blog`,
  ];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map(
      (p, idx) =>
        `  <url><loc>${origin}${p}</loc><lastmod>${today}</lastmod><changefreq>${idx === 0 ? 'daily' : 'weekly'}</changefreq><priority>${idx === 0 ? '1.0' : '0.7'}</priority></url>`,
    ),
    '</urlset>',
  ].join('\n');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

app.get('/api/v1/seo/:slug/robots.txt', (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!slug) {
    res.status(400).send('Invalid store slug');
    return;
  }
  const origin = `${req.protocol}://${req.get('host')}`;
  const txt = [
    'User-agent: *',
    `Allow: /store/${slug}`,
    'Disallow: /admin/',
    'Disallow: /super-admin/',
    `Sitemap: ${origin}/api/v1/seo/${slug}/sitemap.xml`,
    '',
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(txt);
});

// =============================================================================
// MERCHANT EMAIL/PASSWORD AUTH & EMAIL OTP VERIFICATION API
// =============================================================================

interface ServerMerchantAccount {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  mobile: string;
  passwordSalt: string;
  passwordHash: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

interface PendingEmailOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

interface ServerMerchantCatalog {
  categories: Record<string, unknown>[];
  products: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  incompleteOrders?: Record<string, unknown>[];
  reviews: Record<string, unknown>[];
  offers: Record<string, unknown>[];
  blogs: Record<string, unknown>[];
  campaigns?: Record<string, unknown>[];
  notifications?: Record<string, unknown>[];
  activityLogs?: Record<string, unknown>[];
}

interface ServerSessionRecord {
  tokenHash: string;
  uid: string;
  email: string;
  expiresAt: number;
}

interface PersistedMerchantDatabase {
  version: 1;
  accounts: ServerMerchantAccount[];
  sessions: ServerSessionRecord[];
  stores: Record<string, unknown>[];
  catalogs: Record<string, ServerMerchantCatalog>;
  subscriptionRequests: Record<string, unknown>[];
  supportTickets?: Record<string, unknown>[];
  superAdminNotifications?: Record<string, unknown>[];
}

const SESSION_SIGNING_KEY = process.env['SESSION_SECRET']?.trim() || randomBytes(32).toString('hex');
const MERCHANT_SESSION_COOKIE = 'es_merchant_sid';
const MERCHANT_DATA_FILE = join(process.cwd(), '.data', 'merchant-store.json');
const SUPER_ADMIN_EMAILS_SERVER = new Set([
  'shopnohinbalokbd@gmail.com',
  'ahmedbijoybd@gmail.com',
]);
let cachedFirebaseApiKey: string | null = null;
let lastLoadedMtimeMs = -1;

function getFirebaseWebApiKey(): string | null {
  if (cachedFirebaseApiKey !== null) return cachedFirebaseApiKey || null;
  const candidates = [
    join(process.cwd(), 'firebase-applet-config.json'),
    join(import.meta.dirname, '../../../firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (!existsSync(cfgPath)) continue;
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
        cachedFirebaseApiKey = cfg.apiKey.trim();
        return cachedFirebaseApiKey;
      }
    } catch {
      // Try next path candidate
    }
  }
  cachedFirebaseApiKey = '';
  return null;
}

async function verifyFirebaseAnyUserToken(
  req: express.Request,
): Promise<{ uid: string; email: string; idToken: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupRes.ok) return null;
    const data = (await lookupRes.json()) as {
      users?: { localId?: string; email?: string; emailVerified?: boolean }[];
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email || user.emailVerified !== true) return null;
    return {
      uid: user.localId,
      email: user.email.trim().toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

async function verifySuperAdminFirebaseToken(
  req: express.Request,
): Promise<{ uid: string; email: string } | null> {
  const verified = await verifyFirebaseAnyUserToken(req);
  if (!verified || !SUPER_ADMIN_EMAILS_SERVER.has(verified.email)) return null;
  return { uid: verified.uid, email: verified.email };
}

async function checkFirebaseUserOwnsTenant(
  tenantId: string,
  uid: string,
  idToken: string,
): Promise<boolean> {
  const serverStore = merchantStoresById.get(tenantId);
  if (serverStore) {
    if (serverStore['ownerUid'] === uid) return true;
    const staff = serverStore['staffUids'];
    return Array.isArray(staff) && staff.includes(uid);
  }
  try {
    const cfg = JSON.parse(readFileSync(join(process.cwd(), 'firebase-applet-config.json'), 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!cfg.projectId) return false;
    const dbId = cfg.firestoreDatabaseId || '(default)';
    const docUrl = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${encodeURIComponent(dbId)}/documents/tenants/${encodeURIComponent(tenantId)}`;
    const resp = await fetch(docUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return false;
    const docData = (await resp.json()) as {
      fields?: {
        ownerUid?: { stringValue?: string };
        staffUids?: { arrayValue?: { values?: { stringValue?: string }[] } };
      };
    };
    if (docData.fields?.ownerUid?.stringValue === uid) return true;
    const staffList = docData.fields?.staffUids?.arrayValue?.values ?? [];
    return staffList.some((v) => v.stringValue === uid);
  } catch {
    return false;
  }
}

const merchantAccountsByEmail = new Map<string, ServerMerchantAccount>();
const merchantAccountsByUid = new Map<string, ServerMerchantAccount>();
const activeSessionsByHash = new Map<string, ServerSessionRecord>();
const pendingEmailOtps = new Map<string, PendingEmailOtp>();
const pendingPasswordResetOtps = new Map<string, PendingEmailOtp>();
const merchantStoresByUid = new Map<string, Record<string, unknown>[]>();
const merchantStoresById = new Map<string, Record<string, unknown>>();
const merchantStoresBySlug = new Map<string, Record<string, unknown>>();
const merchantCatalogByTenantId = new Map<string, ServerMerchantCatalog>();
let serverSubscriptionRequests: Record<string, unknown>[] = [];
let serverSupportTickets: Record<string, unknown>[] = [];
let serverSuperAdminNotifications: Record<string, unknown>[] = [];

type ServerSuperAdminNotificationType =
  | 'NEW_STORE'
  | 'BILLING_REQUEST'
  | 'SUPPORT_TICKET'
  | 'FRAUD_EVENT'
  | 'DOMAIN_UPDATE';
type ServerSuperAdminTargetTab = 'tenants' | 'billing' | 'support' | 'fraud_hub';

function appendServerSuperAdminNotification(params: {
  type: ServerSuperAdminNotificationType;
  title: string;
  body: string;
  tenantId: string;
  tenantName: string;
  actorUid: string;
  targetTab: ServerSuperAdminTargetTab;
}): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const id = `san_${Date.now()}_${randomBytes(3).toString('hex')}`;
  const rec: Record<string, unknown> = {
    id,
    type: params.type,
    title: params.title.trim().slice(0, 140),
    body: params.body.trim().slice(0, 320),
    tenantId: params.tenantId.trim().slice(0, 128),
    tenantName: params.tenantName.trim().slice(0, 100),
    actorUid: params.actorUid.trim().slice(0, 128),
    targetTab: params.targetTab,
    isRead: false,
    storageSource: 'SERVER',
    createdAt: nowIso,
  };
  serverSuperAdminNotifications = [rec, ...serverSuperAdminNotifications].slice(0, 200);
  return rec;
}

registerFraudBlockListener((evt) => {
  const store = merchantStoresById.get(evt.tenantId);
  const tenantName = String(store?.['name'] || evt.tenantId);
  appendServerSuperAdminNotification({
    type: 'FRAUD_EVENT',
    title: `Fraud Shield Blocked Order (${evt.maskedPhone})`,
    body: `${tenantName}: Risk ${evt.riskScore}% (${evt.riskLevel}). ${evt.reasons.slice(0, 2).join('; ')}`,
    tenantId: evt.tenantId,
    tenantName,
    actorUid: String(store?.['ownerUid'] || 'system_fraud_shield'),
    targetTab: 'fraud_hub',
  });
  persistStoreToDisk();
});

function syncServerStoreRecord(updatedStore: Record<string, unknown>): void {
  const storeId = String(updatedStore['id'] || '');
  const slugKey = String(updatedStore['slug'] || '').toLowerCase();
  const ownerUid = String(updatedStore['ownerUid'] || '');
  if (!storeId) return;
  merchantStoresById.set(storeId, updatedStore);
  if (slugKey) {
    merchantStoresBySlug.set(slugKey, updatedStore);
  }
  if (ownerUid) {
    const list = merchantStoresByUid.get(ownerUid) ?? [];
    const exists = list.some((s) => s['id'] === storeId);
    merchantStoresByUid.set(
      ownerUid,
      exists ? list.map((s) => (s['id'] === storeId ? updatedStore : s)) : [updatedStore, ...list],
    );
  }
}

function loadStoreFromDiskIfChanged(): void {
  try {
    if (!existsSync(MERCHANT_DATA_FILE)) return;
    const st = statSync(MERCHANT_DATA_FILE);
    if (st.mtimeMs === lastLoadedMtimeMs) return;

    const raw = readFileSync(MERCHANT_DATA_FILE, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as Partial<PersistedMerchantDatabase>;
    const now = Date.now();

    merchantAccountsByEmail.clear();
    merchantAccountsByUid.clear();
    if (Array.isArray(parsed.accounts)) {
      for (const acc of parsed.accounts) {
        if (acc && typeof acc.uid === 'string' && typeof acc.email === 'string') {
          const emailKey = acc.email.trim().toLowerCase();
          merchantAccountsByEmail.set(emailKey, acc);
          merchantAccountsByUid.set(acc.uid, acc);
        }
      }
    }

    activeSessionsByHash.clear();
    if (Array.isArray(parsed.sessions)) {
      for (const sess of parsed.sessions) {
        if (
          sess &&
          typeof sess.tokenHash === 'string' &&
          typeof sess.uid === 'string' &&
          typeof sess.expiresAt === 'number' &&
          sess.expiresAt > now
        ) {
          activeSessionsByHash.set(sess.tokenHash, sess);
        }
      }
    }

    merchantStoresById.clear();
    merchantStoresBySlug.clear();
    merchantStoresByUid.clear();
    if (Array.isArray(parsed.stores)) {
      for (const store of parsed.stores) {
        if (store && typeof store === 'object') {
          syncServerStoreRecord(store);
        }
      }
    }

    merchantCatalogByTenantId.clear();
    if (parsed.catalogs && typeof parsed.catalogs === 'object') {
      for (const [tenantId, cat] of Object.entries(parsed.catalogs)) {
        if (cat && typeof cat === 'object') {
          merchantCatalogByTenantId.set(tenantId, cat);
        }
      }
    }

    serverSubscriptionRequests = Array.isArray(parsed.subscriptionRequests)
      ? parsed.subscriptionRequests.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      : [];

    serverSupportTickets = Array.isArray(parsed.supportTickets)
      ? parsed.supportTickets.filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      : [];

    serverSuperAdminNotifications = Array.isArray(parsed.superAdminNotifications)
      ? parsed.superAdminNotifications.filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
      : [];

    lastLoadedMtimeMs = st.mtimeMs;
  } catch (err) {
    console.error('Failed to load persisted merchant store:', err);
  }
}

function persistStoreToDisk(): void {
  try {
    const dir = dirname(MERCHANT_DATA_FILE);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    const now = Date.now();
    for (const [hash, sess] of activeSessionsByHash.entries()) {
      if (sess.expiresAt <= now) {
        activeSessionsByHash.delete(hash);
      }
    }
    const snapshot: PersistedMerchantDatabase = {
      version: 1,
      accounts: Array.from(merchantAccountsByUid.values()),
      sessions: Array.from(activeSessionsByHash.values()),
      stores: Array.from(merchantStoresById.values()),
      catalogs: Object.fromEntries(merchantCatalogByTenantId.entries()),
      subscriptionRequests: serverSubscriptionRequests,
      supportTickets: serverSupportTickets,
      superAdminNotifications: serverSuperAdminNotifications,
    };
    const tmpPath = `${MERCHANT_DATA_FILE}.${process.pid}.${Date.now()}.${randomBytes(3).toString('hex')}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), { encoding: 'utf8', mode: 0o600 });
    renameSync(tmpPath, MERCHANT_DATA_FILE);
    lastLoadedMtimeMs = statSync(MERCHANT_DATA_FILE).mtimeMs;
    enqueueCloudStateBackup('merchant-store', MERCHANT_DATA_FILE, snapshot);
  } catch (err) {
    console.error('Failed to persist merchant store to disk:', err);
  }
}

async function authorizeServerMerchantStore(
  req: express.Request,
  res: express.Response,
  storeId: string,
): Promise<{ actor: ResolvedFraudActor; store: Record<string, unknown> } | null> {
  const actor = await resolveAuthenticatedActor(req);
  if (!actor) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  const existing = merchantStoresById.get(storeId);
  if (!existing) {
    res.status(404).json({ error: 'Store not found.' });
    return null;
  }
  const allowed = await actor.authorizeTenant(storeId);
  if (!allowed) {
    res.status(403).json({ error: 'Access denied for this store.' });
    return null;
  }
  return { actor, store: existing };
}

// Initial hydration + keep synchronized across Vite SSR module reloads
loadStoreFromDiskIfChanged();
app.use('/api/v1', (_req, _res, next) => {
  loadStoreFromDiskIfChanged();
  next();
});

const ALLOWED_MERCHANT_PATCH_KEYS = new Set([
  'name',
  'customDomain',
  'themeConfig',
  'storeFontEn',
  'storeFontBn',
  'currencySymbol',
  'deliveryConfig',
  'paymentMethodsPublic',
  'orderSettings',
  'productSettings',
  'invoiceSettings',
  'chatWidgetConfig',
  'pixelPublicConfig',
  'fraudPublicConfig',
  'marketingConfig',
  'policyPages',
]);

function sanitizeSafeAssetUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function buildStarterServerCatalog(tenantId: string, ownerUid: string): ServerMerchantCatalog {
  const nowIso = new Date().toISOString();
  return {
    categories: [
      {
        id: 'cat_menswear',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Artisan Menswear',
        slug: 'artisan-menswear',
        imageUrl: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
        priority: 1,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'cat_watches',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Timepieces',
        slug: 'timepieces',
        imageUrl: '/src/assets/images/product_watch_chronograph_1795042506793.jpg',
        priority: 2,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'cat_leather',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Leather Goods',
        slug: 'leather-goods',
        imageUrl: '/src/assets/images/product_leather_bag_1795042507765.jpg',
        priority: 3,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    products: [
      {
        id: 'prod_panjabi_navy',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Dhakai Combed Cotton Panjabi — Midnight Navy',
        slug: 'dhakai-cotton-panjabi-navy',
        categoryId: 'cat_menswear',
        categoryName: 'Artisan Menswear',
        sku: 'PNJ-NVY-01',
        regularPrice: 2650,
        salePrice: 2150,
        purchaseCost: 1180,
        stockQty: 42,
        openingStock: 42,
        lowStockThreshold: 6,
        desktopImage: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
        description: '100% long-staple Egyptian cotton Panjabi with subtle tonal collar embroidery.',
        tags: ['Eid Collection', 'Cotton'],
        variants: [
          { sku: 'PNJ-NVY-M', size: 'M (40)', color: 'Navy', price: 2150, stock: 16 },
          { sku: 'PNJ-NVY-L', size: 'L (42)', color: 'Navy', price: 2150, stock: 18 },
          { sku: 'PNJ-NVY-XL', size: 'XL (44)', color: 'Navy', price: 2150, stock: 8 },
        ],
        status: 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'prod_watch_steel',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Kotha Minimalist Brushed-Steel Watch',
        slug: 'kotha-steel-watch',
        categoryId: 'cat_watches',
        categoryName: 'Timepieces',
        sku: 'WTC-STL-04',
        regularPrice: 4200,
        salePrice: 3490,
        purchaseCost: 2050,
        stockQty: 18,
        openingStock: 18,
        lowStockThreshold: 4,
        desktopImage: '/src/assets/images/product_watch_chronograph_1795042506793.jpg',
        description: '316L brushed stainless steel 40mm case with calfskin strap.',
        tags: ['Bestseller', 'Gift'],
        variants: [{ sku: 'WTC-STL-BRN', size: '40mm', color: 'Espresso', price: 3490, stock: 18 }],
        status: 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'prod_leather_bag',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        name: 'Savar Full-Grain Crossbody Messenger',
        slug: 'savar-leather-crossbody',
        categoryId: 'cat_leather',
        categoryName: 'Leather Goods',
        sku: 'LTH-MSG-09',
        regularPrice: 3800,
        salePrice: 3250,
        purchaseCost: 1750,
        stockQty: 14,
        openingStock: 14,
        lowStockThreshold: 5,
        desktopImage: '/src/assets/images/product_leather_bag_1795042507765.jpg',
        description: 'Vegetable-tanned Bangladeshi full-grain leather crossbody messenger fitted with solid brass buckles.',
        tags: ['Handcrafted', 'Leather'],
        variants: [{ sku: 'LTH-MSG-ESP', size: '11-inch', color: 'Espresso', price: 3250, stock: 14 }],
        status: 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    orders: [
      {
        id: 'ord_1001',
        tenantId,
        ownerUid,
        staffUids: [ownerUid],
        orderNumber: 'ORD-1001',
        customerName: 'Tanvir Ahmed',
        customerPhone: '01711223344',
        customerAddress: 'House 14, Road 6, Dhanmondi, Dhaka',
        deliveryZone: 'INSIDE_DHAKA',
        isRepeatCustomer: false,
        previousOrderCount: 0,
        fraudSuccessRate: 94,
        fraudRiskLevel: 'LOW',
        items: [
          {
            productId: 'prod_panjabi_navy',
            name: 'Dhakai Combed Cotton Panjabi — Midnight Navy',
            sku: 'PNJ-NVY-L',
            variantLabel: 'L (42) / Navy',
            qty: 1,
            unitCostSnapshot: 1180,
            unitSaleSnapshot: 2150,
            imageUrl: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
          },
        ],
        subtotalCostSnapshot: 1180,
        subtotalSaleSnapshot: 2150,
        deliveryCharge: 60,
        discount: 0,
        grandTotal: 2210,
        paymentMethod: 'COD',
        paymentStatus: 'UNPAID',
        orderStatus: 'PENDING',
        isRead: false,
        isPreOrder: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    reviews: [],
    offers: [],
    blogs: [],
    campaigns: [],
    notifications: [],
  };
}

let cachedDemoShowcase: { store: Record<string, unknown>; catalog: ServerMerchantCatalog } | null = null;

function getDemoShowcaseStoreAndCatalog(): { store: Record<string, unknown>; catalog: ServerMerchantCatalog } {
  if (cachedDemoShowcase) return cachedDemoShowcase;
  const nowIso = new Date().toISOString();
  const storeId = 'store_demo';
  const ownerUid = 'demo_showcase';
  const baseCatalog = buildStarterServerCatalog(storeId, ownerUid);

  const demoConfirmedOrder: Record<string, unknown> = {
    id: 'ord_demo01',
    tenantId: storeId,
    ownerUid,
    staffUids: [ownerUid],
    orderNumber: 'ORD-DEMO01',
    customerName: 'Tanvir Ahmed',
    customerPhone: '01711223344',
    customerAddress: 'House 14, Road 6, Dhanmondi, Dhaka',
    deliveryZone: 'INSIDE_DHAKA',
    isRepeatCustomer: true,
    previousOrderCount: 2,
    fraudSuccessRate: 96,
    fraudRiskLevel: 'LOW',
    items: [
      {
        productId: 'prod_panjabi_navy',
        name: 'Dhakai Combed Cotton Panjabi — Midnight Navy',
        sku: 'PNJ-NVY-L',
        variantLabel: 'L (42) / Navy',
        qty: 1,
        unitCostSnapshot: 1180,
        unitSaleSnapshot: 2150,
        imageUrl: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
      },
    ],
    subtotalCostSnapshot: 1180,
    subtotalSaleSnapshot: 2150,
    deliveryCharge: 60,
    discount: 0,
    advancePaid: 0,
    grandTotal: 2210,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    orderStatus: 'SENT_TO_COURIER',
    courierName: 'Steadfast',
    trackingCode: 'SF-784512',
    isRead: true,
    isPreOrder: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    updatedAt: nowIso,
  };

  const demoBlog: Record<string, unknown> = {
    id: 'blog_dhakai_cotton',
    tenantId: storeId,
    ownerUid,
    staffUids: [ownerUid],
    title: 'How to Care for Fine Combed Dhakai Cotton Panjabis',
    slug: 'dhakai-cotton-care-guide',
    category: 'Craft & Care',
    excerpt: 'Simple cold-wash, shade-dry, and steam-press habits to preserve long-staple cotton sheen for years.',
    content:
      'Long-staple Egyptian and Dhakai combed cotton fibers stay crispest when washed inside-out in cool water using mild liquid detergent.\n\nAvoid harsh wringing or direct midday sunlight drying. Lightly steam-press while slightly damp along tonal collar embroidery for a tailored finish.',
    coverImageUrl: '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg',
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const catalog: ServerMerchantCatalog = {
    ...baseCatalog,
    orders: [demoConfirmedOrder, ...baseCatalog.orders],
    blogs: [demoBlog],
    reviews: [
      {
        id: 'rev_demo_1',
        tenantId: storeId,
        ownerUid,
        staffUids: [ownerUid],
        productId: 'prod_panjabi_navy',
        productName: 'Dhakai Combed Cotton Panjabi — Midnight Navy',
        reviewerName: 'Nafis Chowdhury',
        reviewerCity: 'Dhaka',
        rating: 5,
        comment: 'Fabric feel is super breathable and stitching around the collar looks tailored.',
        merchantReply: 'Thank you Nafis! Glad you loved the Midnight Navy weave.',
        status: 'APPROVED',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
  };

  const store: Record<string, unknown> = {
    id: storeId,
    name: 'Dhaka Heritage Studio',
    slug: 'demo',
    customDomain: '',
    domainVerified: false,
    ownerUid,
    staffUids: [ownerUid],
    packageId: 'pkg_enterprise',
    packageName: 'Enterprise Showcase',
    subscriptionStatus: 'ACTIVE',
    grantedFeatures: [
      'fraud_shield',
      'pixel_isolate',
      'courier_automation',
      'theme_builder',
      'landing_pages',
      'blog_cms',
      'reviews',
      'accounts_erp',
    ],
    revokedFeatures: [],
    unlockedThemeIds: ['theme_dhaka_minimal'],
    unlockedBlockIds: [],
    themeConfig: {
      activeThemeId: 'theme_dhaka_minimal',
      headerBlockId: 'header_minimal',
      sliderBlockId: 'slider_split',
      categoryBlockId: 'cat_grid_4',
      productCardBlockId: 'card_studio',
      footerBlockId: 'footer_clean',
      accentColor: '#032679',
      heroTitle: 'Artisan Heritage Menswear & Everyday Carry',
      heroSubtitle:
        'Tailored cotton Panjabis, brushed steel timepieces, and full-grain leather essentials crafted for Dhaka & beyond.',
      heroCtaText: 'Shop Collection',
      heroImageUrl: '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg',
      announcementText: 'Cash on Delivery across Bangladesh · Inside Dhaka 24h Express Dispatch',
      checkoutLanguage: 'EN',
      searchHint: 'Search Panjabi, Leather Bag, Watch...',
    },
    storeFontEn: 'Plus Jakarta Sans',
    storeFontBn: 'Hind Siliguri',
    currencySymbol: '৳',
    deliveryConfig: {
      enabled: true,
      insideDhakaCharge: 60,
      outsideDhakaCharge: 120,
      freeDeliveryAbove: 3000,
      estimatedDaysInside: '24-48 Hours',
      estimatedDaysOutside: '2-4 Days',
    },
    paymentMethodsPublic: {
      codEnabled: true,
      bkashEnabled: true,
      nagadEnabled: true,
    },
    orderSettings: {
      shopProfile: {
        storeEmail: 'support@dhakaheritage.demo',
        contactPhone: '01700000000',
        address: 'Banani Road 11, Dhaka 1213',
      },
    },
    invoiceSettings: {
      prefix: 'ORD',
      footerNote: 'Curated Heritage Craft · 7-Day Easy Size Exchange across Bangladesh.',
    },
    chatWidgetConfig: {
      whatsappNumber: '01700000000',
    },
    policyPages: {
      aboutText:
        'Dhaka Heritage Studio is a live showcase storefront demonstrating multi-tenant Bangladesh e-commerce powered by EcomSentrix: tailored Panjabis, timepieces, and full-grain leather goods with instant BD Cash-on-Delivery and live parcel tracking.',
      returnPolicyText:
        'Unworn items with original tags intact are eligible for a 7-day size exchange or return across Dhaka and all 64 districts.',
      termsText:
        'Orders placed on EcomSentrix demo & merchant storefronts are confirmed via phone/SMS verification prior to courier dispatch. Merchants manage independent pricing, fulfillment, and return SLAs.',
      privacyPolicyText:
        'Customer contact details are used strictly for order confirmation, courier dispatch, and live delivery status tracking. Personal addresses are masked on public order lookup unless verified with your phone number.',
    },
    active: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  cachedDemoShowcase = { store, catalog };
  return cachedDemoShowcase;
}

function resolveServerOrDemoStoreBySlug(
  slugRaw: string,
): { store: Record<string, unknown>; catalog: ServerMerchantCatalog; isDemo: boolean } | null {
  const slug = slugRaw.trim().toLowerCase();
  if (!slug) return null;
  const registered = merchantStoresBySlug.get(slug);
  if (registered) {
    if (registered['active'] === false) return null;
    const storeId = String(registered['id']);
    const catalog =
      merchantCatalogByTenantId.get(storeId) ??
      buildStarterServerCatalog(storeId, String(registered['ownerUid'] || ''));
    return { store: registered, catalog, isDemo: false };
  }
  if (slug === 'demo') {
    const demo = getDemoShowcaseStoreAndCatalog();
    return { store: demo.store, catalog: demo.catalog, isDemo: true };
  }
  return null;
}

function toPublicStorefrontTenant(store: Record<string, unknown>): Record<string, unknown> {
  return {
    id: store['id'],
    name: store['name'],
    slug: store['slug'],
    customDomain: store['customDomain'] ?? '',
    domainVerified: Boolean(store['domainVerified']),
    ownerUid: store['ownerUid'],
    staffUids: [],
    packageId: store['packageId'],
    packageName: store['packageName'],
    subscriptionStatus: store['subscriptionStatus'],
    grantedFeatures: store['grantedFeatures'] ?? [],
    revokedFeatures: store['revokedFeatures'] ?? [],
    unlockedThemeIds: store['unlockedThemeIds'] ?? [],
    unlockedBlockIds: store['unlockedBlockIds'] ?? [],
    themeConfig: store['themeConfig'],
    storeFontEn: store['storeFontEn'],
    storeFontBn: store['storeFontBn'],
    currencySymbol: store['currencySymbol'] ?? '৳',
    deliveryConfig: store['deliveryConfig'],
    paymentMethodsPublic: store['paymentMethodsPublic'],
    orderSettings: store['orderSettings'],
    productSettings: store['productSettings'],
    invoiceSettings: store['invoiceSettings'],
    chatWidgetConfig: store['chatWidgetConfig'],
    pixelPublicConfig: store['pixelPublicConfig'],
    fraudPublicConfig: store['fraudPublicConfig'],
    marketingConfig: store['marketingConfig'],
    policyPages: store['policyPages'],
    active: Boolean(store['active'] ?? true),
    createdAt: store['createdAt'],
    updatedAt: store['updatedAt'],
  };
}

function hashPasswordScrypt(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordScrypt(password: string, salt: string, storedHex: string): boolean {
  const derived = Buffer.from(hashPasswordScrypt(password, salt), 'hex');
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return timingSafeEqual(derived, stored);
}

function hashOtpCode(uid: string, code: string): string {
  return createHmac('sha256', SESSION_SIGNING_KEY).update(`${uid}:${code}`).digest('hex');
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function extractCookie(req: express.Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

function isHttpsRequest(req: express.Request): boolean {
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return req.secure || fwdProto === 'https';
}

function setSessionCookie(req: express.Request, res: express.Response, token: string, maxAgeSec: number): void {
  const parts = [
    `${MERCHANT_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const parts = [
    `${MERCHANT_SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginMutationSafe(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (!origin || !expectedHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function createOpaqueSession(
  account: ServerMerchantAccount,
  rememberMe: boolean,
): { token: string; maxAgeSec: number } {
  const maxAgeSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  activeSessionsByHash.set(tokenHash, {
    tokenHash,
    uid: account.uid,
    email: account.email,
    expiresAt: Date.now() + maxAgeSec * 1000,
  });
  persistStoreToDisk();
  return { token, maxAgeSec };
}

function resolveSessionToken(req: express.Request): { token: string; viaCookie: boolean } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer.length <= 256) {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookieToken = extractCookie(req, MERCHANT_SESSION_COOKIE);
  if (cookieToken && cookieToken.length <= 256) {
    return { token: cookieToken, viaCookie: true };
  }
  return null;
}

function verifyBearerRequest(req: express.Request): ServerMerchantAccount | null {
  const resolved = resolveSessionToken(req);
  if (!resolved) return null;
  if (resolved.viaCookie && req.method !== 'GET' && req.method !== 'HEAD' && !isSameOriginMutationSafe(req)) {
    return null;
  }
  const tokenHash = hashSessionToken(resolved.token);
  const sess = activeSessionsByHash.get(tokenHash);
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) {
      activeSessionsByHash.delete(tokenHash);
      persistStoreToDisk();
    }
    return null;
  }
  return merchantAccountsByUid.get(sess.uid) ?? null;
}

function toPublicMerchantUser(acc: ServerMerchantAccount) {
  return {
    uid: acc.uid,
    email: acc.email,
    displayName: acc.displayName,
    phoneNumber: acc.mobile,
    emailVerified: acc.emailVerified,
    phoneVerified: acc.phoneVerified,
  };
}

async function issueEmailVerificationOtp(
  acc: ServerMerchantAccount,
): Promise<{ deliveryMode: 'EMAIL' | 'PREVIEW'; previewOtp?: string }> {
  const code = String(randomInt(100000, 999999));
  pendingEmailOtps.set(acc.uid, {
    codeHash: hashOtpCode(acc.uid, code),
    expiresAt: Date.now() + 10 * 60 * 1000,
    attempts: 0,
  });

  const resendApiKey = process.env['RESEND_API_KEY']?.trim();
  const emailFrom = process.env['EMAIL_FROM']?.trim() || 'EcomSentrix <onboarding@resend.dev>';
  if (resendApiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [acc.email],
          subject: 'Verify your EcomSentrix email address',
          text: `Your EcomSentrix verification code is ${code}. It expires in 10 minutes.`,
        }),
      });
      if (resp.ok) {
        return { deliveryMode: 'EMAIL' };
      }
    } catch {
      // Fallback to preview code if external SMTP/Resend provider is unreachable
    }
  }
  return { deliveryMode: 'PREVIEW', previewOtp: code };
}

function isStrongPassword(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw);
}

app.post('/api/v1/auth/signup', async (req, res) => {
  const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim().slice(0, 40) : '';
  const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim().slice(0, 40) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!firstName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid name and email address.' });
    return;
  }
  if (!isStrongPassword(password)) {
    res.status(400).json({
      error: 'Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 special symbol.',
    });
    return;
  }
  if (merchantAccountsByEmail.has(email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    return;
  }

  const normalizedPhone = normalizeBdPhoneServer(rawMobile);
  const mobile = normalizedPhone.startsWith('01')
    ? normalizedPhone
    : normalizedPhone.startsWith('1') && normalizedPhone.length === 10
      ? `0${normalizedPhone}`
      : rawMobile.slice(0, 20);

  const salt = randomBytes(16).toString('hex');
  const account: ServerMerchantAccount = {
    uid: `merch_${randomBytes(10).toString('hex')}`,
    email,
    firstName,
    lastName,
    displayName: `${firstName} ${lastName}`.trim(),
    mobile,
    passwordSalt: salt,
    passwordHash: hashPasswordScrypt(password, salt),
    emailVerified: false,
    phoneVerified: false,
    createdAt: new Date().toISOString(),
  };

  merchantAccountsByEmail.set(email, account);
  merchantAccountsByUid.set(account.uid, account);

  const session = createOpaqueSession(account, true);
  setSessionCookie(req, res, session.token, session.maxAgeSec);
  const otpInfo = await issueEmailVerificationOtp(account);

  res.status(201).json({
    token: session.token,
    user: toPublicMerchantUser(account),
    verification: {
      emailVerified: false,
      phoneVerified: false,
      phoneVerificationEnabled: false,
      deliveryMode: otpInfo.deliveryMode,
      ...(otpInfo.previewOtp ? { previewOtp: otpInfo.previewOtp } : {}),
    },
  });
});

app.post('/api/v1/auth/signin', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rememberMe = req.body?.rememberMe !== false;

  if (!email || !password) {
    res.status(400).json({ error: 'Please enter both email and password.' });
    return;
  }

  const account = merchantAccountsByEmail.get(email);
  if (!account || !verifyPasswordScrypt(password, account.passwordSalt, account.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password. Please check your credentials and try again.' });
    return;
  }

  const session = createOpaqueSession(account, rememberMe);
  setSessionCookie(req, res, session.token, session.maxAgeSec);
  let otpInfo: { deliveryMode: 'EMAIL' | 'PREVIEW'; previewOtp?: string } | null = null;
  if (!account.emailVerified) {
    otpInfo = await issueEmailVerificationOtp(account);
  }

  res.json({
    token: session.token,
    user: toPublicMerchantUser(account),
    verification: {
      emailVerified: account.emailVerified,
      phoneVerified: account.phoneVerified,
      phoneVerificationEnabled: false,
      deliveryMode: otpInfo?.deliveryMode ?? 'PREVIEW',
      ...(otpInfo?.previewOtp ? { previewOtp: otpInfo.previewOtp } : {}),
    },
  });
});

app.get('/api/v1/auth/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const resolved = resolveSessionToken(req);
  if (!resolved) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const tokenHash = hashSessionToken(resolved.token);
  const sess = activeSessionsByHash.get(tokenHash);
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) {
      activeSessionsByHash.delete(tokenHash);
      persistStoreToDisk();
    }
    clearSessionCookie(req, res);
    res.json({ authenticated: false, user: null });
    return;
  }
  const account = merchantAccountsByUid.get(sess.uid);
  if (!account) {
    activeSessionsByHash.delete(tokenHash);
    persistStoreToDisk();
    clearSessionCookie(req, res);
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({
    authenticated: true,
    token: resolved.token,
    user: toPublicMerchantUser(account),
  });
});

app.post('/api/v1/auth/signout', (req, res) => {
  const resolved = resolveSessionToken(req);
  if (resolved) {
    if (resolved.viaCookie && !isSameOriginMutationSafe(req)) {
      res.status(403).json({ error: 'Cross-origin signout blocked.' });
      return;
    }
    const tokenHash = hashSessionToken(resolved.token);
    if (activeSessionsByHash.delete(tokenHash)) {
      persistStoreToDisk();
    }
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/v1/auth/send-email-otp', async (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const otpInfo = await issueEmailVerificationOtp(account);
  res.json({
    ok: true,
    deliveryMode: otpInfo.deliveryMode,
    ...(otpInfo.previewOtp ? { previewOtp: otpInfo.previewOtp } : {}),
  });
});

app.post('/api/v1/auth/verify-email-otp', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const code = typeof req.body?.code === 'string' ? req.body.code.replace(/\D/g, '').slice(0, 6) : '';
  if (code.length !== 6) {
    res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
    return;
  }

  const pending = pendingEmailOtps.get(account.uid);
  if (!pending || pending.expiresAt < Date.now()) {
    pendingEmailOtps.delete(account.uid);
    res.status(400).json({ error: 'Verification code expired. Please resend a new code.' });
    return;
  }
  if (pending.attempts >= 5) {
    pendingEmailOtps.delete(account.uid);
    res.status(429).json({ error: 'Too many invalid attempts. Please request a new verification code.' });
    return;
  }

  pending.attempts += 1;
  const candidateBuf = Buffer.from(hashOtpCode(account.uid, code), 'hex');
  const storedBuf = Buffer.from(pending.codeHash, 'hex');
  if (candidateBuf.length !== storedBuf.length || !timingSafeEqual(candidateBuf, storedBuf)) {
    res.status(400).json({ error: 'Incorrect verification code. Please try again.' });
    return;
  }

  pendingEmailOtps.delete(account.uid);
  account.emailVerified = true;
  persistStoreToDisk();
  res.json({
    verified: true,
    user: toPublicMerchantUser(account),
  });
});

app.post('/api/v1/auth/reset-password', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const account = merchantAccountsByEmail.get(email);
  if (!account) {
    // Generic non-enumerating response for unknown accounts
    res.json({
      ok: true,
      mode: 'generic',
      message: `If an account exists for ${email}, password reset instructions have been sent.`,
    });
    return;
  }

  const code = String(randomInt(100000, 999999));
  pendingPasswordResetOtps.set(account.uid, {
    codeHash: hashOtpCode(`pwreset:${account.uid}`, code),
    expiresAt: Date.now() + 15 * 60 * 1000,
    attempts: 0,
  });

  const resendApiKey = process.env['RESEND_API_KEY']?.trim();
  const emailFrom = process.env['EMAIL_FROM']?.trim() || 'EcomSentrix <onboarding@resend.dev>';
  if (resendApiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [account.email],
          subject: 'Reset your EcomSentrix password',
          text: `Your EcomSentrix password reset code is ${code}. It expires in 15 minutes.`,
        }),
      });
      if (resp.ok) {
        res.json({
          ok: true,
          mode: 'email_sent',
          message: `A 6-digit password reset code has been sent to ${email}.`,
        });
        return;
      }
    } catch {
      // Fallback to preview code if email provider is unreachable
    }
  }

  res.json({
    ok: true,
    mode: 'server_otp',
    message: `Enter the 6-digit reset code below to set a new password for ${email}.`,
    previewResetCode: code,
  });
});

app.post('/api/v1/auth/confirm-reset-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter the 6-digit reset code.' });
    return;
  }
  if (!isStrongPassword(newPassword)) {
    res.status(400).json({
      error: 'Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 special symbol.',
    });
    return;
  }

  const account = merchantAccountsByEmail.get(email);
  const pending = account ? pendingPasswordResetOtps.get(account.uid) : undefined;
  if (!account || !pending) {
    res.status(400).json({ error: 'Invalid or expired password reset code.' });
    return;
  }
  if (pending.expiresAt < Date.now()) {
    pendingPasswordResetOtps.delete(account.uid);
    res.status(400).json({ error: 'Reset code expired. Please request a new reset code.' });
    return;
  }
  if (pending.attempts >= 5) {
    pendingPasswordResetOtps.delete(account.uid);
    res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
    return;
  }

  pending.attempts += 1;
  const candidateBuf = Buffer.from(hashOtpCode(`pwreset:${account.uid}`, code), 'hex');
  const storedBuf = Buffer.from(pending.codeHash, 'hex');
  if (candidateBuf.length !== storedBuf.length || !timingSafeEqual(candidateBuf, storedBuf)) {
    res.status(400).json({ error: 'Incorrect reset code. Please check and try again.' });
    return;
  }

  pendingPasswordResetOtps.delete(account.uid);
  const nextSalt = randomBytes(16).toString('hex');
  account.passwordSalt = nextSalt;
  account.passwordHash = hashPasswordScrypt(newPassword, nextSalt);
  persistStoreToDisk();

  res.json({
    ok: true,
    message: 'Your password has been updated. Sign in with your new password.',
  });
});

app.get('/api/v1/merchant/stores', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!account.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address first.' });
    return;
  }
  res.json({ stores: merchantStoresByUid.get(account.uid) ?? [] });
});

app.post('/api/v1/merchant/stores', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!account.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address before creating a store.' });
    return;
  }

  const tenant = req.body?.tenant;
  if (
    !tenant ||
    typeof tenant !== 'object' ||
    typeof tenant.id !== 'string' ||
    typeof tenant.name !== 'string' ||
    typeof tenant.slug !== 'string'
  ) {
    res.status(400).json({ error: 'Invalid store payload.' });
    return;
  }

  let cleanSlug = tenant.slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  if (cleanSlug.length < 2) {
    res.status(400).json({ error: 'Invalid store URL slug.' });
    return;
  }
  const existingSlugStore = merchantStoresBySlug.get(cleanSlug);
  if (existingSlugStore && existingSlugStore['ownerUid'] !== account.uid) {
    cleanSlug = `${cleanSlug}-${Date.now().toString().slice(-4)}`;
  }

  const storeId = `store_${cleanSlug}`;
  const rawTheme =
    tenant.themeConfig && typeof tenant.themeConfig === 'object'
      ? { ...(tenant.themeConfig as Record<string, unknown>) }
      : undefined;
  if (rawTheme && 'heroImageUrl' in rawTheme) {
    rawTheme['heroImageUrl'] = sanitizeSafeAssetUrl(rawTheme['heroImageUrl']);
  }

  const subscriptionMode =
    req.body?.subscriptionMode === 'PAID_PENDING' ? 'PAID_PENDING' : 'TRIAL';
  const requestedTrialDays = Math.min(
    90,
    Math.max(1, Math.floor(Number(tenant.subscriptionDaysLeft) || 14)),
  );
  const isPaidPending = subscriptionMode === 'PAID_PENDING';

  const nowIso = new Date().toISOString();
  const sanitizedTenant: Record<string, unknown> = {
    ...(tenant as Record<string, unknown>),
    id: storeId,
    slug: cleanSlug,
    name: tenant.name.trim().slice(0, 80),
    ownerUid: account.uid,
    staffUids: [account.uid],
    domainVerified: false,
    grantedFeatures: [],
    revokedFeatures: [],
    unlockedThemeIds: [],
    unlockedBlockIds: [],
    subscriptionStatus: isPaidPending ? 'EXPIRED' : 'TRIAL',
    subscriptionDaysLeft: isPaidPending ? 0 : requestedTrialDays,
    active: !isPaidPending,
    storageSource: 'SERVER',
    ...(rawTheme ? { themeConfig: rawTheme } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  syncServerStoreRecord(sanitizedTenant);
  if (!merchantCatalogByTenantId.has(storeId)) {
    merchantCatalogByTenantId.set(storeId, buildStarterServerCatalog(storeId, account.uid));
  }
  appendServerSuperAdminNotification({
    type: 'NEW_STORE',
    title: `New Store Registered: ${sanitizedTenant['name']}`,
    body: `/${cleanSlug} registered (${isPaidPending ? 'Paid Pending Review' : `${requestedTrialDays}-Day Free Trial`}) by ${account.email}.`,
    tenantId: storeId,
    tenantName: String(sanitizedTenant['name']),
    actorUid: account.uid,
    targetTab: 'tenants',
  });
  persistStoreToDisk();
  res.status(201).json({ store: sanitizedTenant });
});

app.patch('/api/v1/merchant/stores/:storeId', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const { actor, store: existing } = authCtx;
  const ownerUid = String(existing['ownerUid'] || actor.uid);

  const patch = req.body?.patch;
  if (!patch || typeof patch !== 'object') {
    res.status(400).json({ error: 'Invalid update payload.' });
    return;
  }

  const filteredPatch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    if (!ALLOWED_MERCHANT_PATCH_KEYS.has(key)) continue;
    if (key === 'name' && typeof value === 'string') {
      const trimmed = value.trim().slice(0, 80);
      if (trimmed.length >= 2) filteredPatch['name'] = trimmed;
    } else if (key === 'themeConfig' && value && typeof value === 'object') {
      const themeCopy = { ...(value as Record<string, unknown>) };
      if ('heroImageUrl' in themeCopy) {
        themeCopy['heroImageUrl'] = sanitizeSafeAssetUrl(themeCopy['heroImageUrl']);
      }
      filteredPatch['themeConfig'] = themeCopy;
    } else {
      filteredPatch[key] = value;
    }
  }

  const updatedStore: Record<string, unknown> = {
    ...existing,
    ...filteredPatch,
    id: existing['id'],
    slug: existing['slug'],
    ownerUid,
    subscriptionStatus: existing['subscriptionStatus'],
    active: Boolean(existing['active']),
    storageSource: 'SERVER',
    updatedAt: new Date().toISOString(),
  };

  syncServerStoreRecord(updatedStore);
  const pxCfg = updatedStore['pixelPublicConfig'] as Record<string, unknown> | undefined;
  if (pxCfg && typeof pxCfg === 'object') {
    upsertTenantPixelSettings({
      tenantId: storeId,
      ...(typeof pxCfg['pixelId'] === 'string' ? { pixelId: pxCfg['pixelId'] } : {}),
      ...(typeof pxCfg['isolateModeEnabled'] === 'boolean'
        ? { isolationEnabled: pxCfg['isolateModeEnabled'] }
        : {}),
      ...(pxCfg['delayCapiUntil'] === 'order_confirm' ||
      pxCfg['delayCapiUntil'] === 'delivery_confirm'
        ? { delayCapiUntil: pxCfg['delayCapiUntil'] }
        : {}),
    });
  }
  if (
    typeof filteredPatch['customDomain'] === 'string' &&
    filteredPatch['customDomain'].trim() !== String(existing['customDomain'] || '').trim()
  ) {
    const nextDomain = filteredPatch['customDomain'].trim();
    const storeName = String(updatedStore['name'] || storeId);
    appendServerSuperAdminNotification({
      type: 'DOMAIN_UPDATE',
      title: nextDomain
        ? `Custom Domain Requested: ${nextDomain}`
        : `Custom Domain Removed: ${storeName}`,
      body: nextDomain
        ? `${storeName} (/${updatedStore['slug']}) connected custom domain ${nextDomain} for DNS verification.`
        : `${storeName} (/${updatedStore['slug']}) cleared its custom domain mapping.`,
      tenantId: storeId,
      tenantName: storeName,
      actorUid: actor.uid,
      targetTab: 'tenants',
    });
  }
  persistStoreToDisk();
  res.json({ store: updatedStore });
});

app.get('/api/v1/merchant/subscription-requests', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account || !account.emailVerified) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const mine = serverSubscriptionRequests.filter((r) => r['requesterUid'] === account.uid);
  res.json({ subscriptionRequests: mine });
});

app.post('/api/v1/merchant/subscription-requests', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account || !account.emailVerified) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  const tenantId = typeof body?.['tenantId'] === 'string' ? body['tenantId'].trim().slice(0, 128) : '';
  const store = merchantStoresById.get(tenantId);
  if (!store || store['ownerUid'] !== account.uid) {
    res.status(404).json({ error: 'Store not found or access denied.' });
    return;
  }

  const allowedTypes = new Set(['PACKAGE_UPGRADE', 'FEATURE_UNLOCK', 'THEME_UNLOCK', 'BLOCK_UNLOCK']);
  const requestType =
    typeof body?.['requestType'] === 'string' && allowedTypes.has(body['requestType'])
      ? body['requestType']
      : 'PACKAGE_UPGRADE';
  const targetKey =
    typeof body?.['targetKey'] === 'string'
      ? body['targetKey'].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';
  const targetLabel =
    typeof body?.['targetLabel'] === 'string' ? body['targetLabel'].trim().slice(0, 100) : targetKey;
  const amountBdt = Math.min(1000000, Math.max(0, Number(body?.['amountBdt']) || 0));
  const allowedPay = new Set(['BKASH_MANUAL', 'NAGAD_MANUAL', 'BANK_TRANSFER', 'AUTO_GATEWAY']);
  const paymentMethod =
    typeof body?.['paymentMethod'] === 'string' && allowedPay.has(body['paymentMethod'])
      ? body['paymentMethod']
      : 'BKASH_MANUAL';
  const trxId = typeof body?.['trxId'] === 'string' ? body['trxId'].trim().slice(0, 64) : '';
  const senderPhone =
    typeof body?.['senderPhone'] === 'string' ? body['senderPhone'].trim().slice(0, 24) : '';
  const rawCycleMonths = Number(body?.['billingCycleMonths']);
  const billingCycleMonths =
    Number.isFinite(rawCycleMonths) && rawCycleMonths >= 1 && rawCycleMonths <= 36
      ? Math.floor(rawCycleMonths)
      : undefined;

  if (!targetKey || trxId.length < 4) {
    res.status(400).json({ error: 'Please provide a valid package/target and payment Transaction ID (min 4 chars).' });
    return;
  }

  const nowIso = new Date().toISOString();
  const reqRecord: Record<string, unknown> = {
    id: `sub_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId,
    tenantName: String(store['name'] || tenantId),
    requesterUid: account.uid,
    requestType,
    targetKey,
    targetLabel,
    amountBdt,
    paymentMethod,
    trxId,
    senderPhone,
    ...(billingCycleMonths ? { billingCycleMonths } : {}),
    status: 'PENDING_REVIEW',
    storageSource: 'SERVER',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  serverSubscriptionRequests.unshift(reqRecord);
  appendServerSuperAdminNotification({
    type: 'BILLING_REQUEST',
    title: `Billing Request: ${reqRecord['tenantName']} (৳${amountBdt})`,
    body: `${targetLabel || targetKey} via ${paymentMethod} · TrxID: ${trxId}`,
    tenantId,
    tenantName: String(store['name'] || tenantId),
    actorUid: account.uid,
    targetTab: 'billing',
  });
  persistStoreToDisk();
  res.status(201).json({ request: reqRecord });
});

app.get('/api/v1/merchant/support-tickets', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account || !account.emailVerified) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const mine = serverSupportTickets.filter((t) => t['authorUid'] === account.uid);
  res.json({ supportTickets: mine });
});

app.post('/api/v1/merchant/support-tickets', (req, res) => {
  const account = verifyBearerRequest(req);
  if (!account || !account.emailVerified) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  const tenantId = typeof body?.['tenantId'] === 'string' ? body['tenantId'].trim().slice(0, 128) : '';
  const store = merchantStoresById.get(tenantId);
  if (!store || store['ownerUid'] !== account.uid) {
    res.status(404).json({ error: 'Store not found or access denied.' });
    return;
  }
  const subject = typeof body?.['subject'] === 'string' ? body['subject'].trim().slice(0, 140) : '';
  const message = typeof body?.['message'] === 'string' ? body['message'].trim().slice(0, 1500) : '';
  const rawPriority = typeof body?.['priority'] === 'string' ? body['priority'].toUpperCase() : 'NORMAL';
  const priority = rawPriority === 'LOW' || rawPriority === 'URGENT' ? rawPriority : 'NORMAL';
  if (subject.length < 3 || message.length < 5) {
    res.status(400).json({ error: 'Subject and detailed message are required.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const ticket: Record<string, unknown> = {
    id: `tkt_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId,
    tenantName: String(store['name'] || tenantId),
    authorUid: account.uid,
    subject,
    message,
    priority,
    status: 'OPEN',
    adminReply: '',
    storageSource: 'SERVER',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  serverSupportTickets.unshift(ticket);
  appendServerSuperAdminNotification({
    type: 'SUPPORT_TICKET',
    title: `[${priority}] Support Ticket: ${subject}`,
    body: `${ticket['tenantName']}: ${message.slice(0, 180)}`,
    tenantId,
    tenantName: String(ticket['tenantName']),
    actorUid: account.uid,
    targetTab: 'support',
  });
  persistStoreToDisk();
  res.status(201).json({ ticket });
});

// =============================================================================
// SUPER ADMIN SERVER-BACKED TENANT & BILLING MANAGEMENT API
// =============================================================================

app.get('/api/v1/super-admin/tenants', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const stores = Array.from(merchantStoresById.values()).map((s) => ({
    ...s,
    storageSource: 'SERVER',
  }));
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    stores,
    subscriptionRequests: serverSubscriptionRequests,
    supportTickets: serverSupportTickets,
    notifications: serverSuperAdminNotifications,
  });
});

app.get('/api/v1/super-admin/notifications', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({ notifications: serverSuperAdminNotifications });
});

app.patch('/api/v1/super-admin/notifications/read-all', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  serverSuperAdminNotifications = serverSuperAdminNotifications.map((n) => ({ ...n, isRead: true }));
  persistStoreToDisk();
  res.json({ ok: true });
});

app.patch('/api/v1/super-admin/notifications/:notifId/read', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const notifId = String(req.params['notifId'] || '').trim();
  serverSuperAdminNotifications = serverSuperAdminNotifications.map((n) =>
    n['id'] === notifId ? { ...n, isRead: true } : n,
  );
  persistStoreToDisk();
  res.json({ ok: true });
});

app.delete('/api/v1/super-admin/notifications/:notifId', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const notifId = String(req.params['notifId'] || '').trim();
  serverSuperAdminNotifications = serverSuperAdminNotifications.filter((n) => n['id'] !== notifId);
  persistStoreToDisk();
  res.json({ ok: true });
});

app.post('/api/v1/super-admin/notifications/bulk-action', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const action = req.body?.action === 'mark_read' ? 'mark_read' : req.body?.action === 'delete' ? 'delete' : null;
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0).slice(0, 500)
    : [];
  if (!action || ids.length === 0) {
    res.status(400).json({ error: 'Valid action (mark_read | delete) and non-empty ids are required.' });
    return;
  }
  const idSet = new Set(ids);
  if (action === 'mark_read') {
    serverSuperAdminNotifications = serverSuperAdminNotifications.map((n) =>
      idSet.has(String(n['id'] || '')) ? { ...n, isRead: true } : n,
    );
  } else {
    serverSuperAdminNotifications = serverSuperAdminNotifications.filter(
      (n) => !idSet.has(String(n['id'] || '')),
    );
  }
  persistStoreToDisk();
  res.json({ ok: true, count: ids.length });
});

app.post('/api/v1/super-admin/support-tickets/:ticketId/resolve', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const ticketId = String(req.params['ticketId'] || '').trim();
  const idx = serverSupportTickets.findIndex((t) => t['id'] === ticketId);
  if (idx < 0) {
    res.status(404).json({ error: 'Support ticket not found.' });
    return;
  }
  const adminReply = typeof req.body?.adminReply === 'string' ? req.body.adminReply.trim().slice(0, 1000) : '';
  const updated: Record<string, unknown> = {
    ...serverSupportTickets[idx],
    status: 'RESOLVED',
    adminReply,
    updatedAt: new Date().toISOString(),
  };
  serverSupportTickets[idx] = updated;
  persistStoreToDisk();
  res.json({ ticket: updated });
});

app.patch('/api/v1/super-admin/tenants/:storeId', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const storeId = String(req.params['storeId'] || '').trim();
  const existing = merchantStoresById.get(storeId);
  if (!existing) {
    res.status(404).json({ error: 'Server store not found.' });
    return;
  }
  const patch = req.body?.patch as Record<string, unknown> | undefined;
  if (!patch || typeof patch !== 'object') {
    res.status(400).json({ error: 'Invalid update payload.' });
    return;
  }

  const allowedStatuses = new Set(['ACTIVE', 'TRIAL', 'SUSPENDED', 'EXPIRED']);
  const next: Record<string, unknown> = { ...existing };

  if (typeof patch['packageId'] === 'string' && patch['packageId'].trim()) {
    next['packageId'] = patch['packageId'].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  }
  if (typeof patch['packageName'] === 'string' && patch['packageName'].trim()) {
    next['packageName'] = patch['packageName'].trim().slice(0, 80);
  }
  if (typeof patch['subscriptionStatus'] === 'string' && allowedStatuses.has(patch['subscriptionStatus'])) {
    next['subscriptionStatus'] = patch['subscriptionStatus'];
    next['active'] = patch['subscriptionStatus'] === 'ACTIVE' || patch['subscriptionStatus'] === 'TRIAL';
    if (patch['subscriptionStatus'] === 'ACTIVE' && Number(next['subscriptionDaysLeft'] ?? 0) <= 0) {
      next['subscriptionDaysLeft'] = 30;
      next['subscriptionExpiresAt'] = new Date(Date.now() + 30 * 86_400_000).toISOString();
    }
  }
  if (typeof patch['subscriptionDaysLeft'] === 'number' && Number.isFinite(patch['subscriptionDaysLeft'])) {
    const clampedDays = Math.max(0, Math.min(3650, Math.floor(patch['subscriptionDaysLeft'])));
    next['subscriptionDaysLeft'] = clampedDays;
    next['subscriptionExpiresAt'] = new Date(Date.now() + clampedDays * 86_400_000).toISOString();
  }
  if (typeof patch['subscriptionExpiresAt'] === 'string' && patch['subscriptionExpiresAt'].trim()) {
    next['subscriptionExpiresAt'] = patch['subscriptionExpiresAt'].trim().slice(0, 40);
  }
  if (typeof patch['billingCycleMonths'] === 'number' && Number.isFinite(patch['billingCycleMonths'])) {
    next['billingCycleMonths'] = Math.max(1, Math.min(36, Math.floor(patch['billingCycleMonths'])));
  }
  if (typeof patch['domainVerified'] === 'boolean') {
    next['domainVerified'] = patch['domainVerified'];
  }
  if (Array.isArray(patch['grantedFeatures'])) {
    next['grantedFeatures'] = patch['grantedFeatures']
      .filter((k): k is string => typeof k === 'string')
      .slice(0, 64);
  }
  if (Array.isArray(patch['revokedFeatures'])) {
    next['revokedFeatures'] = patch['revokedFeatures']
      .filter((k): k is string => typeof k === 'string')
      .slice(0, 64);
  }
  if (Array.isArray(patch['unlockedThemeIds'])) {
    next['unlockedThemeIds'] = patch['unlockedThemeIds']
      .filter((k): k is string => typeof k === 'string')
      .slice(0, 32);
  }
  if (Array.isArray(patch['unlockedBlockIds'])) {
    next['unlockedBlockIds'] = patch['unlockedBlockIds']
      .filter((k): k is string => typeof k === 'string')
      .slice(0, 64);
  }
  if (typeof patch['active'] === 'boolean') {
    next['active'] = patch['active'];
  }

  next['storageSource'] = 'SERVER';
  next['updatedAt'] = new Date().toISOString();
  syncServerStoreRecord(next);
  persistStoreToDisk();
  res.json({ store: next });
});

app.post('/api/v1/super-admin/subscription-requests/:reqId/review', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const reqId = String(req.params['reqId'] || '').trim();
  const idx = serverSubscriptionRequests.findIndex((r) => r['id'] === reqId);
  if (idx < 0) {
    res.status(404).json({ error: 'Subscription request not found.' });
    return;
  }
  const current = serverSubscriptionRequests[idx];
  if (current['status'] !== 'PENDING_REVIEW') {
    res.status(409).json({ error: 'This subscription request has already been processed.' });
    return;
  }

  const decision = req.body?.decision === 'APPROVED' ? 'APPROVED' : req.body?.decision === 'REJECTED' ? 'REJECTED' : null;
  if (!decision) {
    res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    return;
  }

  const reviewNote =
    typeof req.body?.reviewNote === 'string'
      ? req.body.reviewNote.trim().slice(0, 240)
      : decision === 'APPROVED'
        ? 'Verified & unlocked by Super Admin'
        : 'TrxID could not be verified. Contact billing support.';
  const nowIso = new Date().toISOString();

  const updatedReq: Record<string, unknown> = {
    ...current,
    status: decision,
    reviewNote,
    updatedAt: nowIso,
  };
  serverSubscriptionRequests[idx] = updatedReq;

  let updatedStore: Record<string, unknown> | null = null;
  if (decision === 'APPROVED') {
    const storeId = String(current['tenantId'] || '');
    const store = merchantStoresById.get(storeId);
    if (store) {
      const targetKey = String(current['targetKey'] || '');
      const nextStore: Record<string, unknown> = { ...store, storageSource: 'SERVER', updatedAt: nowIso };
      if (current['requestType'] === 'PACKAGE_UPGRADE') {
        const cycleMonths = Number(current['billingCycleMonths']) || 1;
        const addDays = cycleMonths === 12 ? 365 : cycleMonths === 6 ? 180 : cycleMonths === 3 ? 90 : 30;
        const nowMs = Date.now();
        const existingExpMs =
          typeof store['subscriptionExpiresAt'] === 'string' ? Date.parse(store['subscriptionExpiresAt']) : NaN;
        const isRenewalOfActive =
          store['subscriptionStatus'] === 'ACTIVE' &&
          Number.isFinite(existingExpMs) &&
          existingExpMs > nowMs &&
          String(store['packageId'] || '') === targetKey;
        const baseMs = isRenewalOfActive ? existingExpMs : nowMs;
        const nextExpiresMs = baseMs + addDays * 86_400_000;
        const totalDaysLeft = Math.max(1, Math.ceil((nextExpiresMs - nowMs) / 86_400_000));

        nextStore['packageId'] = targetKey;
        nextStore['packageName'] =
          typeof req.body?.packageName === 'string' && req.body.packageName.trim()
            ? req.body.packageName.trim().slice(0, 80)
            : String(current['targetLabel'] || targetKey);
        nextStore['subscriptionStatus'] = 'ACTIVE';
        nextStore['subscriptionDaysLeft'] = totalDaysLeft;
        nextStore['subscriptionExpiresAt'] = new Date(nextExpiresMs).toISOString();
        nextStore['billingCycleMonths'] = cycleMonths;
        nextStore['active'] = true;
      } else if (current['requestType'] === 'FEATURE_UNLOCK') {
        const grants = Array.isArray(store['grantedFeatures'])
          ? (store['grantedFeatures'] as string[])
          : [];
        const revokes = Array.isArray(store['revokedFeatures'])
          ? (store['revokedFeatures'] as string[])
          : [];
        nextStore['grantedFeatures'] = Array.from(new Set([...grants, targetKey]));
        nextStore['revokedFeatures'] = revokes.filter((k) => k !== targetKey);
      } else if (current['requestType'] === 'THEME_UNLOCK') {
        const themes = Array.isArray(store['unlockedThemeIds'])
          ? (store['unlockedThemeIds'] as string[])
          : [];
        nextStore['unlockedThemeIds'] = Array.from(new Set([...themes, targetKey]));
      } else if (current['requestType'] === 'BLOCK_UNLOCK') {
        const blocks = Array.isArray(store['unlockedBlockIds'])
          ? (store['unlockedBlockIds'] as string[])
          : [];
        nextStore['unlockedBlockIds'] = Array.from(new Set([...blocks, targetKey]));
      }
      syncServerStoreRecord(nextStore);
      updatedStore = nextStore;
    }
  }

  persistStoreToDisk();
  res.json({ request: updatedReq, store: updatedStore });
});

app.post('/api/v1/super-admin/notifications/dispatch', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const storeIds = Array.isArray(req.body?.storeIds)
    ? req.body.storeIds
        .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
        .slice(0, 500)
    : [];
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 300) : '';
  if (!title || !body || storeIds.length === 0) {
    res.status(400).json({ error: 'Valid storeIds, title, and body are required.' });
    return;
  }

  const nowStamp = Date.now();
  const nowIso = new Date(nowStamp).toISOString();
  let dispatched = 0;
  for (let i = 0; i < storeIds.length; i++) {
    const storeId = storeIds[i].trim();
    const store = merchantStoresById.get(storeId);
    if (!store) continue;
    const orderSettings = (store['orderSettings'] ?? {}) as Record<string, unknown>;
    const prefs = (orderSettings['notificationPrefs'] ?? {}) as Record<string, unknown>;
    if (prefs['notifyOnPlatformBroadcast'] === false) continue;

    let catalog = merchantCatalogByTenantId.get(storeId);
    if (!catalog) {
      catalog = buildStarterServerCatalog(storeId, String(store['ownerUid'] || ''));
      merchantCatalogByTenantId.set(storeId, catalog);
    }
    if (!Array.isArray(catalog.notifications)) catalog.notifications = [];
    const ownerUid = String(store['ownerUid'] || '');
    const nid = `pb_${nowStamp}_${i}`.replace(/[^a-zA-Z0-9_-]/g, '');
    catalog.notifications = [
      {
        id: nid,
        tenantId: storeId,
        ownerUid,
        staffUids: [ownerUid],
        type: 'PLATFORM_BROADCAST',
        title,
        body,
        isRead: false,
        createdAt: nowIso,
      },
      ...catalog.notifications,
    ].slice(0, 200);
    dispatched++;
  }
  if (dispatched > 0) {
    persistStoreToDisk();
  }
  res.json({ dispatched });
});

app.get('/api/v1/super-admin/storage/health', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(401).json({ error: 'Super Admin authentication required.' });
    return;
  }
  res.json(getStorageHealthSummary());
});

app.post('/api/v1/super-admin/storage/sync', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(401).json({ error: 'Super Admin authentication required.' });
    return;
  }
  const syncResult = await flushAllCloudBackupsNow();
  res.json({
    ...syncResult,
    health: getStorageHealthSummary(),
  });
});

app.get('/api/v1/super-admin/storage/export', async (req, res) => {
  const admin = await verifySuperAdminFirebaseToken(req);
  if (!admin) {
    res.status(401).json({ error: 'Super Admin authentication required.' });
    return;
  }
  res.json(buildSanitizedStateExportBundle());
});

app.get('/api/v1/merchant/stores/:storeId/catalog', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  res.json({
    categories: catalog.categories,
    products: catalog.products,
    orders: catalog.orders,
    incompleteOrders: catalog.incompleteOrders ?? [],
    reviews: catalog.reviews,
    notifications: catalog.notifications ?? [],
    activityLogs: catalog.activityLogs ?? [],
  });
});

app.patch('/api/v1/merchant/stores/:storeId/notifications/read-all', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (catalog && Array.isArray(catalog.notifications)) {
    catalog.notifications = catalog.notifications.map((n) => ({ ...n, isRead: true }));
    persistStoreToDisk();
  }
  res.json({ ok: true });
});

app.patch('/api/v1/merchant/stores/:storeId/notifications/:notifId/read', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const notifId = String(req.params['notifId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (catalog && Array.isArray(catalog.notifications)) {
    catalog.notifications = catalog.notifications.map((n) =>
      n['id'] === notifId ? { ...n, isRead: true } : n,
    );
    persistStoreToDisk();
  }
  res.json({ ok: true });
});

app.delete('/api/v1/merchant/stores/:storeId/notifications/:notifId', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const notifId = String(req.params['notifId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (catalog && Array.isArray(catalog.notifications)) {
    catalog.notifications = catalog.notifications.filter((n) => n['id'] !== notifId);
    persistStoreToDisk();
  }
  res.json({ ok: true });
});

app.post('/api/v1/merchant/stores/:storeId/notifications/bulk-action', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const action = req.body?.action === 'mark_read' ? 'mark_read' : req.body?.action === 'delete' ? 'delete' : null;
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0).slice(0, 500)
    : [];
  if (!action || ids.length === 0) {
    res.status(400).json({ error: 'Valid action (mark_read | delete) and non-empty ids are required.' });
    return;
  }
  const idSet = new Set(ids);
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (catalog && Array.isArray(catalog.notifications)) {
    if (action === 'mark_read') {
      catalog.notifications = catalog.notifications.map((n) =>
        idSet.has(String(n['id'] || '')) ? { ...n, isRead: true } : n,
      );
    } else {
      catalog.notifications = catalog.notifications.filter((n) => !idSet.has(String(n['id'] || '')));
    }
    persistStoreToDisk();
  }
  res.json({ ok: true, count: ids.length });
});

app.post('/api/v1/merchant/stores/:storeId/products', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  const prod = req.body?.product;
  if (!prod || typeof prod !== 'object' || typeof prod.id !== 'string' || typeof prod.name !== 'string') {
    res.status(400).json({ error: 'Invalid product payload.' });
    return;
  }
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  const nowIso = new Date().toISOString();
  const safeId = prod.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  if (!safeId) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const existingIdx = catalog.products.findIndex((p) => p['id'] === safeId);
  const existingProd = existingIdx >= 0 ? catalog.products[existingIdx] : null;
  const statusRaw = typeof prod.status === 'string' ? prod.status : 'ACTIVE';
  const safeStatus = ['ACTIVE', 'DRAFT', 'INACTIVE'].includes(statusRaw) ? statusRaw : 'ACTIVE';
  const sanitizedProd: Record<string, unknown> = {
    id: safeId,
    tenantId: storeId,
    ownerUid,
    staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
    name: prod.name.trim().slice(0, 140),
    slug:
      typeof prod.slug === 'string'
        ? prod.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 100)
        : safeId,
    categoryId: typeof prod.categoryId === 'string' ? prod.categoryId.slice(0, 100) : '',
    categoryName: typeof prod.categoryName === 'string' ? prod.categoryName.trim().slice(0, 80) : '',
    sku: typeof prod.sku === 'string' ? prod.sku.trim().slice(0, 64) : '',
    regularPrice: Math.max(0, Number(prod.regularPrice) || 0),
    salePrice: Math.max(0, Number(prod.salePrice) || 0),
    purchaseCost: Math.max(0, Number(prod.purchaseCost) || 0),
    stockQty: Math.max(0, Math.floor(Number(prod.stockQty) || 0)),
    openingStock:
      existingProd && typeof existingProd['openingStock'] === 'number'
        ? existingProd['openingStock']
        : Math.max(0, Math.floor(Number(prod.stockQty) || 0)),
    lowStockThreshold: Math.max(0, Math.floor(Number(prod.lowStockThreshold) || 5)),
    desktopImage:
      sanitizeSafeAssetUrl(prod.desktopImage) ||
      '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
    description: typeof prod.description === 'string' ? prod.description.trim().slice(0, 2000) : '',
    tags: Array.isArray(prod.tags)
      ? prod.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 12)
      : (existingProd?.['tags'] ?? []),
    variants: Array.isArray(prod.variants)
      ? prod.variants.slice(0, 30)
      : (existingProd?.['variants'] ?? []),
    status: safeStatus,
    updatedAt: nowIso,
    createdAt: existingProd?.['createdAt'] || nowIso,
  };
  if (existingIdx >= 0) {
    catalog.products[existingIdx] = sanitizedProd;
  } else {
    catalog.products = [sanitizedProd, ...catalog.products];
  }
  persistStoreToDisk();
  res.json({ product: sanitizedProd, products: catalog.products });
});

app.post('/api/v1/merchant/stores/:storeId/products/batch', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  const rawList = Array.isArray(req.body?.products) ? req.body.products : [];
  if (rawList.length === 0 || rawList.length > 300) {
    res.status(400).json({ error: 'Provide between 1 and 300 products for batch import.' });
    return;
  }
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  const nowIso = new Date().toISOString();
  const imported: Record<string, unknown>[] = [];
  for (const prod of rawList) {
    if (!prod || typeof prod !== 'object' || typeof prod['name'] !== 'string') continue;
    const rawId = typeof prod['id'] === 'string' && prod['id'].trim()
      ? prod['id']
      : `prd_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
    const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
    if (!safeId) continue;
    const sanitizedProd: Record<string, unknown> = {
      id: safeId,
      tenantId: storeId,
      ownerUid,
      staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
      name: String(prod['name']).trim().slice(0, 140),
      slug:
        typeof prod['slug'] === 'string'
          ? prod['slug'].toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 100)
          : safeId,
      categoryId: typeof prod['categoryId'] === 'string' ? prod['categoryId'].slice(0, 100) : '',
      categoryName: typeof prod['categoryName'] === 'string' ? prod['categoryName'].trim().slice(0, 80) : 'General',
      sku: typeof prod['sku'] === 'string' ? prod['sku'].trim().slice(0, 64) : '',
      regularPrice: Math.max(0, Number(prod['regularPrice']) || 0),
      salePrice: Math.max(0, Number(prod['salePrice']) || 0),
      purchaseCost: Math.max(0, Number(prod['purchaseCost']) || 0),
      stockQty: Math.max(0, Math.floor(Number(prod['stockQty']) || 0)),
      openingStock: Math.max(0, Math.floor(Number(prod['stockQty']) || 0)),
      lowStockThreshold: 5,
      desktopImage:
        sanitizeSafeAssetUrl(prod['desktopImage']) ||
        '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
      description: typeof prod['description'] === 'string' ? prod['description'].trim().slice(0, 2000) : '',
      tags: ['featured'],
      variants: [],
      status: 'ACTIVE',
      updatedAt: nowIso,
      createdAt: nowIso,
    };
    const idx = catalog.products.findIndex((p) => p['id'] === safeId);
    if (idx >= 0) {
      catalog.products[idx] = sanitizedProd;
    } else {
      imported.push(sanitizedProd);
    }
  }
  catalog.products = [...imported, ...catalog.products];
  persistStoreToDisk();
  res.status(201).json({ importedCount: imported.length, products: catalog.products });
});

app.get('/api/v1/merchant/stores/:storeId/activity-logs', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  res.json({ logs: catalog?.activityLogs ?? [] });
});

app.post('/api/v1/merchant/stores/:storeId/activity-logs', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const allowedActions = new Set([
    'ORDER_STATUS_CHANGED',
    'ORDER_EDITED',
    'ORDER_CREATED',
    'COURIER_BOOKED',
    'PRODUCT_CREATED',
    'PRODUCT_UPDATED',
    'PRODUCT_BULK_IMPORTED',
    'STOCK_ADJUSTED',
    'SETTINGS_UPDATED',
    'STAFF_ADDED',
  ]);
  const allowedEntities = new Set(['ORDER', 'COURIER', 'PRODUCT', 'SETTINGS', 'STAFF']);
  const action =
    typeof body['action'] === 'string' && allowedActions.has(body['action'])
      ? body['action']
      : 'SETTINGS_UPDATED';
  const entityType =
    typeof body['entityType'] === 'string' && allowedEntities.has(body['entityType'])
      ? body['entityType']
      : 'SETTINGS';
  const summary = typeof body['summary'] === 'string' ? body['summary'].trim().slice(0, 240) : '';
  if (!summary) {
    res.status(400).json({ error: 'Activity summary is required.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const logEntry: Record<string, unknown> = {
    id: `act_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`,
    tenantId: storeId,
    ownerUid,
    staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
    actorUid: authCtx.actor.uid,
    actorEmail: authCtx.actor.email,
    actorRole: authCtx.actor.isSuperAdmin
      ? 'SUPER_ADMIN'
      : ownerUid === authCtx.actor.uid
        ? 'OWNER'
        : 'MANAGER',
    isSupportMode: authCtx.actor.isSuperAdmin && body['isSupportMode'] === true,
    action,
    entityType,
    ...(typeof body['entityId'] === 'string' && body['entityId'].trim()
      ? { entityId: body['entityId'].trim().slice(0, 128) }
      : {}),
    summary,
    ...(typeof body['metadata'] === 'string' && body['metadata'].trim()
      ? { metadata: body['metadata'].trim().slice(0, 400) }
      : {}),
    createdAt: nowIso,
  };
  catalog.activityLogs = [logEntry, ...(catalog.activityLogs ?? [])].slice(0, 250);
  persistStoreToDisk();
  res.status(201).json({ log: logEntry });
});

app.post('/api/v1/merchant/stores/:storeId/categories', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  const cat = req.body?.category;
  if (!cat || typeof cat !== 'object' || typeof cat.id !== 'string' || typeof cat.name !== 'string') {
    res.status(400).json({ error: 'Invalid category payload.' });
    return;
  }
  const safeCatId = cat.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  if (!safeCatId) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  const nowIso = new Date().toISOString();
  const sanitizedCat: Record<string, unknown> = {
    id: safeCatId,
    tenantId: storeId,
    ownerUid,
    staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
    name: cat.name.trim().slice(0, 80),
    slug:
      typeof cat.slug === 'string'
        ? cat.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80)
        : safeCatId,
    imageUrl:
      sanitizeSafeAssetUrl(cat.imageUrl) ||
      '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
    priority: Math.max(1, Math.floor(Number(cat.priority) || catalog.categories.length + 1)),
    active: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  catalog.categories = [...catalog.categories.filter((c) => c['id'] !== safeCatId), sanitizedCat];
  persistStoreToDisk();
  res.json({ category: sanitizedCat, categories: catalog.categories });
});

app.post('/api/v1/merchant/stores/:storeId/orders', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }

  const body = req.body ?? {};
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 100) : '';
  const customerPhone = normalizeBdPhoneServer(typeof body.customerPhone === 'string' ? body.customerPhone : '');
  const customerAddress = typeof body.customerAddress === 'string' ? body.customerAddress.trim().slice(0, 300) : '';
  if (!customerName || customerPhone.length < 10 || customerPhone.length > 20 || customerAddress.length < 3) {
    res.status(400).json({ error: 'Valid customer name, phone (11 digits), and address are required.' });
    return;
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 30) {
    res.status(400).json({ error: 'Order must contain between 1 and 30 items.' });
    return;
  }

  const sanitizedItems: Record<string, unknown>[] = [];
  let subtotalCostSnapshot = 0;
  let subtotalSaleSnapshot = 0;
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const productId = String(item['productId'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
    const name = String(item['name'] || '').trim().slice(0, 160);
    const qty = Math.max(1, Math.min(999, Math.floor(Number(item['qty']) || 1)));
    const unitSaleSnapshot = Math.max(0, Math.min(10000000, Number(item['unitSaleSnapshot']) || 0));
    const unitCostSnapshot = Math.max(0, Math.min(10000000, Number(item['unitCostSnapshot']) || 0));
    if (!productId || !name) continue;
    subtotalSaleSnapshot += unitSaleSnapshot * qty;
    subtotalCostSnapshot += unitCostSnapshot * qty;
    sanitizedItems.push({
      productId,
      name,
      ...(typeof item['sku'] === 'string' && item['sku'].trim() ? { sku: item['sku'].trim().slice(0, 64) } : {}),
      ...(typeof item['variantLabel'] === 'string' && item['variantLabel'].trim()
        ? { variantLabel: item['variantLabel'].trim().slice(0, 80) }
        : {}),
      qty,
      unitCostSnapshot,
      unitSaleSnapshot,
      ...(typeof item['imageUrl'] === 'string' && item['imageUrl'].trim()
        ? { imageUrl: sanitizeSafeAssetUrl(item['imageUrl']) || undefined }
        : {}),
    });
  }
  if (sanitizedItems.length === 0) {
    res.status(400).json({ error: 'At least one valid order item is required.' });
    return;
  }

  const deliveryZone = body.deliveryZone === 'OUTSIDE_DHAKA' ? 'OUTSIDE_DHAKA' : 'INSIDE_DHAKA';
  const deliveryCharge = Math.max(0, Math.min(100000, Number(body.deliveryCharge) || 0));
  const discount = Math.max(0, Math.min(10000000, Number(body.discount) || 0));
  const grandTotal = Math.max(0, subtotalSaleSnapshot + deliveryCharge - discount);
  const advancePaid = Math.max(0, Math.min(grandTotal, Number(body.advancePaid) || 0));
  const transactionId =
    typeof body.transactionId === 'string' ? body.transactionId.trim().slice(0, 80) : '';
  const advanceVerified = Boolean(body.advanceVerified);

  const allowedPaymentMethods = new Set(['COD', 'BKASH', 'NAGAD', 'SSLCOMMERZ']);
  const paymentMethod = allowedPaymentMethods.has(String(body.paymentMethod))
    ? String(body.paymentMethod)
    : 'COD';
  let paymentStatus = 'UNPAID';
  if (body.paymentStatus === 'PAID' || (advancePaid >= grandTotal && grandTotal > 0)) {
    paymentStatus = 'PAID';
  } else if (body.paymentStatus === 'PARTIAL_ADVANCE' || advancePaid > 0) {
    paymentStatus = 'PARTIAL_ADVANCE';
  }
  const orderStatus = body.orderStatus === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING';
  const adminCallNote =
    typeof body.adminCallNote === 'string' ? body.adminCallNote.trim().slice(0, 500) : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 400) : '';

  const previousOrderCount = catalog.orders.filter(
    (o) => normalizeBdPhoneServer(String(o['customerPhone'] || '')) === customerPhone,
  ).length;
  const nowIso = new Date().toISOString();
  const orderId = `ord_${Date.now()}_${randomBytes(3).toString('hex')}`;
  const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;

  const newOrder: Record<string, unknown> = {
    id: orderId,
    tenantId: storeId,
    ownerUid,
    staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
    orderNumber,
    customerName,
    customerPhone,
    customerAddress,
    deliveryZone,
    isRepeatCustomer: previousOrderCount > 0,
    previousOrderCount,
    fraudSuccessRate: 100,
    fraudRiskLevel: 'UNKNOWN',
    items: sanitizedItems,
    subtotalCostSnapshot,
    subtotalSaleSnapshot,
    deliveryCharge,
    discount,
    grandTotal,
    paymentMethod,
    paymentStatus,
    ...(advancePaid > 0 ? { advancePaid } : {}),
    ...(transactionId ? { transactionId } : {}),
    ...(advancePaid > 0 || transactionId ? { advanceVerified } : {}),
    orderStatus,
    isRead: true,
    ...(note ? { note } : {}),
    ...(adminCallNote ? { adminCallNote } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  catalog.orders = [newOrder, ...catalog.orders];

  // Deduct stock immediately if created as CONFIRMED
  if (orderStatus === 'CONFIRMED') {
    for (const it of sanitizedItems) {
      const pIdx = catalog.products.findIndex((p) => p['id'] === it['productId']);
      if (pIdx >= 0) {
        const currentStock = Number(catalog.products[pIdx]['stockQty'] ?? 0);
        catalog.products[pIdx] = {
          ...catalog.products[pIdx],
          stockQty: Math.max(0, currentStock - Number(it['qty'] ?? 1)),
          updatedAt: nowIso,
        };
      }
    }
  }

  // Mark linked incomplete checkout lead as RECOVERED
  const sourceIncompleteId =
    typeof body.sourceIncompleteId === 'string' ? body.sourceIncompleteId.trim() : '';
  if (sourceIncompleteId && Array.isArray(catalog.incompleteOrders)) {
    catalog.incompleteOrders = catalog.incompleteOrders.map((inc) =>
      inc['id'] === sourceIncompleteId
        ? { ...inc, status: 'RECOVERED', note: `Converted to ${orderNumber}`, updatedAt: nowIso }
        : inc,
    );
  }

  persistStoreToDisk();

  try {
    recordOrderPixelEvent({
      tenantId: storeId,
      orderId,
      orderNumber,
      value: grandTotal,
      currency: 'BDT',
      customerName,
      customerPhone,
      eventTime: nowIso,
    });
    if (orderStatus === 'CONFIRMED') {
      void handleOrderLifecycleMilestone({
        tenantId: storeId,
        orderId,
        orderStatus: 'CONFIRMED',
      }).catch(() => null);
    }
  } catch {
    // Non-blocking pixel hook on manual order creation
  }

  res.status(201).json({ order: newOrder, products: catalog.products });
});

app.patch('/api/v1/merchant/stores/:storeId/orders/:orderId', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const orderId = String(req.params['orderId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const { actor } = authCtx;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const idx = catalog.orders.findIndex((o) => o['id'] === orderId);
  if (idx < 0) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const currentOrder = catalog.orders[idx];
  const prevStatus = String(currentOrder['orderStatus'] || 'PENDING');
  const isTerminal = prevStatus === 'CANCELLED' || prevStatus === 'RETURN';
  const isSuper = actor.isSuperAdmin || SUPER_ADMIN_EMAILS_SERVER.has(actor.email.toLowerCase());
  const body = req.body ?? {};

  const allowedStatuses = new Set([
    'PENDING',
    'HOLD',
    'CONFIRMED',
    'PROCESSING',
    'SHIPPED',
    'SENT_TO_COURIER',
    'DELIVERED',
    'CANCELLED',
    'RETURN',
  ]);
  const nextStatus =
    typeof body.orderStatus === 'string' && allowedStatuses.has(body.orderStatus)
      ? body.orderStatus
      : undefined;

  const hasNonNoteMutation =
    nextStatus !== undefined ||
    body.customerName !== undefined ||
    body.customerPhone !== undefined ||
    body.customerAddress !== undefined ||
    body.deliveryZone !== undefined ||
    body.deliveryCharge !== undefined ||
    body.discount !== undefined ||
    body.items !== undefined ||
    body.advancePaid !== undefined ||
    body.transactionId !== undefined ||
    body.advanceVerified !== undefined ||
    body.paymentMethod !== undefined ||
    body.paymentStatus !== undefined ||
    body.courierName !== undefined ||
    body.trackingCode !== undefined;

  if (isTerminal && !isSuper && hasNonNoteMutation) {
    res.status(409).json({
      error: 'Cancelled or Returned orders are locked. Only call notes can be updated.',
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    isRead: true,
    updatedAt: nowIso,
  };

  if (typeof body.note === 'string') {
    patch['note'] = body.note.trim().slice(0, 400);
  }
  if (typeof body.adminCallNote === 'string') {
    patch['adminCallNote'] = body.adminCallNote.trim().slice(0, 500);
  }

  if (!isTerminal || isSuper) {
    if (nextStatus) patch['orderStatus'] = nextStatus;
    if (typeof body.courierName === 'string') patch['courierName'] = body.courierName.trim().slice(0, 48);
    if (typeof body.trackingCode === 'string') patch['trackingCode'] = body.trackingCode.trim().slice(0, 80);
    if (typeof body.customerName === 'string' && body.customerName.trim()) {
      patch['customerName'] = body.customerName.trim().slice(0, 100);
    }
    if (typeof body.customerPhone === 'string') {
      const normalized = normalizeBdPhoneServer(body.customerPhone);
      if (normalized.length >= 10 && normalized.length <= 20) {
        patch['customerPhone'] = normalized;
      }
    }
    if (typeof body.customerAddress === 'string' && body.customerAddress.trim().length >= 3) {
      patch['customerAddress'] = body.customerAddress.trim().slice(0, 300);
    }
    if (body.deliveryZone === 'INSIDE_DHAKA' || body.deliveryZone === 'OUTSIDE_DHAKA') {
      patch['deliveryZone'] = body.deliveryZone;
    }
    if (
      body.paymentMethod === 'COD' ||
      body.paymentMethod === 'BKASH' ||
      body.paymentMethod === 'NAGAD' ||
      body.paymentMethod === 'SSLCOMMERZ'
    ) {
      patch['paymentMethod'] = body.paymentMethod;
    }
    if (
      body.paymentStatus === 'UNPAID' ||
      body.paymentStatus === 'PARTIAL_ADVANCE' ||
      body.paymentStatus === 'PAID'
    ) {
      patch['paymentStatus'] = body.paymentStatus;
    }
    if (typeof body.transactionId === 'string') {
      patch['transactionId'] = body.transactionId.trim().slice(0, 80);
    }
    if (typeof body.advanceVerified === 'boolean') {
      patch['advanceVerified'] = body.advanceVerified;
    }

    // Recompute items & totals when items/deliveryCharge/discount change
    let itemsToUse = Array.isArray(currentOrder['items'])
      ? (currentOrder['items'] as Record<string, unknown>[])
      : [];
    let itemsChanged = false;
    if (Array.isArray(body.items)) {
      if (body.items.length === 0 || body.items.length > 30) {
        res.status(400).json({ error: 'Order must contain between 1 and 30 items.' });
        return;
      }
      const nextItems: Record<string, unknown>[] = [];
      for (const raw of body.items) {
        if (!raw || typeof raw !== 'object') continue;
        const it = raw as Record<string, unknown>;
        const productId = String(it['productId'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
        const name = String(it['name'] || '').trim().slice(0, 160);
        const qty = Math.max(1, Math.min(999, Math.floor(Number(it['qty']) || 1)));
        const unitSaleSnapshot = Math.max(0, Math.min(10000000, Number(it['unitSaleSnapshot']) || 0));
        const unitCostSnapshot = Math.max(0, Math.min(10000000, Number(it['unitCostSnapshot']) || 0));
        if (!productId || !name) continue;
        nextItems.push({
          productId,
          name,
          ...(typeof it['sku'] === 'string' && it['sku'].trim() ? { sku: it['sku'].trim().slice(0, 64) } : {}),
          ...(typeof it['variantLabel'] === 'string' && it['variantLabel'].trim()
            ? { variantLabel: it['variantLabel'].trim().slice(0, 80) }
            : {}),
          qty,
          unitCostSnapshot,
          unitSaleSnapshot,
          ...(typeof it['imageUrl'] === 'string' && it['imageUrl'].trim()
            ? { imageUrl: sanitizeSafeAssetUrl(it['imageUrl']) || undefined }
            : {}),
        });
      }
      if (nextItems.length === 0) {
        res.status(400).json({ error: 'Order must keep at least one valid item.' });
        return;
      }
      itemsToUse = nextItems;
      patch['items'] = nextItems;
      itemsChanged = true;
    }

    const deliveryCharge =
      body.deliveryCharge !== undefined
        ? Math.max(0, Math.min(100000, Number(body.deliveryCharge) || 0))
        : Number(currentOrder['deliveryCharge'] ?? 0);
    const discount =
      body.discount !== undefined
        ? Math.max(0, Math.min(10000000, Number(body.discount) || 0))
        : Number(currentOrder['discount'] ?? 0);

    if (itemsChanged || body.deliveryCharge !== undefined || body.discount !== undefined) {
      let subtotalCostSnapshot = 0;
      let subtotalSaleSnapshot = 0;
      for (const it of itemsToUse) {
        const qty = Math.max(1, Math.floor(Number(it['qty']) || 1));
        subtotalCostSnapshot += Number(it['unitCostSnapshot'] ?? 0) * qty;
        subtotalSaleSnapshot += Number(it['unitSaleSnapshot'] ?? 0) * qty;
      }
      const grandTotal = Math.max(0, subtotalSaleSnapshot + deliveryCharge - discount);
      patch['deliveryCharge'] = deliveryCharge;
      patch['discount'] = discount;
      patch['subtotalCostSnapshot'] = subtotalCostSnapshot;
      patch['subtotalSaleSnapshot'] = subtotalSaleSnapshot;
      patch['grandTotal'] = grandTotal;
    }

    const effectiveGrandTotal = Number(patch['grandTotal'] ?? currentOrder['grandTotal'] ?? 0);
    if (body.advancePaid !== undefined) {
      const safeAdvance = Math.max(0, Math.min(effectiveGrandTotal, Number(body.advancePaid) || 0));
      patch['advancePaid'] = safeAdvance;
      if (body.paymentStatus === undefined) {
        patch['paymentStatus'] =
          safeAdvance >= effectiveGrandTotal && effectiveGrandTotal > 0
            ? 'PAID'
            : safeAdvance > 0
              ? 'PARTIAL_ADVANCE'
              : 'UNPAID';
      }
    }

    // Sync stock deltas when line items are edited on already-deducted orders
    const wasStockDeducted =
      prevStatus !== 'PENDING' && prevStatus !== 'CANCELLED' && prevStatus !== 'RETURN';
    if (itemsChanged && wasStockDeducted) {
      const oldQtyByProduct = new Map<string, number>();
      const prevItems = Array.isArray(currentOrder['items'])
        ? (currentOrder['items'] as Record<string, unknown>[])
        : [];
      for (const it of prevItems) {
        const pid = String(it['productId'] || '');
        oldQtyByProduct.set(pid, (oldQtyByProduct.get(pid) ?? 0) + Number(it['qty'] ?? 0));
      }
      const newQtyByProduct = new Map<string, number>();
      for (const it of itemsToUse) {
        const pid = String(it['productId'] || '');
        newQtyByProduct.set(pid, (newQtyByProduct.get(pid) ?? 0) + Number(it['qty'] ?? 0));
      }
      const allPids = new Set([...oldQtyByProduct.keys(), ...newQtyByProduct.keys()]);
      for (const pid of allPids) {
        const delta = (oldQtyByProduct.get(pid) ?? 0) - (newQtyByProduct.get(pid) ?? 0);
        if (delta === 0) continue;
        const pIdx = catalog.products.findIndex((p) => p['id'] === pid);
        if (pIdx >= 0) {
          const curStock = Number(catalog.products[pIdx]['stockQty'] ?? 0);
          catalog.products[pIdx] = {
            ...catalog.products[pIdx],
            stockQty: Math.max(0, curStock + delta),
            updatedAt: nowIso,
          };
        }
      }
    }

    // Stock hooks on status transition
    if (nextStatus && prevStatus === 'PENDING' && nextStatus === 'CONFIRMED') {
      for (const it of itemsToUse) {
        const pIdx = catalog.products.findIndex((p) => p['id'] === it['productId']);
        if (pIdx >= 0) {
          const curStock = Number(catalog.products[pIdx]['stockQty'] ?? 0);
          catalog.products[pIdx] = {
            ...catalog.products[pIdx],
            stockQty: Math.max(0, curStock - Number(it['qty'] ?? 1)),
            updatedAt: nowIso,
          };
        }
      }
    } else if (
      nextStatus &&
      wasStockDeducted &&
      (nextStatus === 'CANCELLED' || nextStatus === 'RETURN')
    ) {
      for (const it of itemsToUse) {
        const pIdx = catalog.products.findIndex((p) => p['id'] === it['productId']);
        if (pIdx >= 0) {
          const curStock = Number(catalog.products[pIdx]['stockQty'] ?? 0);
          catalog.products[pIdx] = {
            ...catalog.products[pIdx],
            stockQty: Math.max(0, curStock + Number(it['qty'] ?? 1)),
            updatedAt: nowIso,
          };
        }
      }
    }
  }

  const updatedOrder: Record<string, unknown> = {
    ...currentOrder,
    ...patch,
  };
  catalog.orders[idx] = updatedOrder;
  persistStoreToDisk();

  let pixelOutcome: unknown = null;
  if (nextStatus) {
    pixelOutcome = await handleOrderLifecycleMilestone({
      tenantId: storeId,
      orderId,
      orderStatus: nextStatus,
      seedOrder: {
        orderId,
        orderNumber: String(updatedOrder['orderNumber'] || orderId),
        value: Number(updatedOrder['grandTotal'] ?? 0),
        currency: 'BDT',
        customerPhone:
          typeof updatedOrder['customerPhone'] === 'string'
            ? updatedOrder['customerPhone']
            : undefined,
        customerName:
          typeof updatedOrder['customerName'] === 'string'
            ? updatedOrder['customerName']
            : undefined,
        fbp: typeof updatedOrder['fbp'] === 'string' ? updatedOrder['fbp'] : undefined,
        fbc: typeof updatedOrder['fbc'] === 'string' ? updatedOrder['fbc'] : undefined,
        eventTime:
          typeof updatedOrder['createdAt'] === 'string'
            ? updatedOrder['createdAt']
            : undefined,
      },
    }).catch(() => null);
  }

  res.json({
    order: updatedOrder,
    products: catalog.products,
    ...(pixelOutcome ? { pixelOutcome } : {}),
  });
});

app.patch('/api/v1/merchant/stores/:storeId/incomplete-orders/:incompleteId', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const incompleteId = String(req.params['incompleteId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog || !Array.isArray(catalog.incompleteOrders)) {
    res.status(404).json({ error: 'Incomplete order not found.' });
    return;
  }
  const idx = catalog.incompleteOrders.findIndex((i) => i['id'] === incompleteId);
  if (idx < 0) {
    res.status(404).json({ error: 'Incomplete order not found.' });
    return;
  }
  const allowed = new Set(['ABANDONED', 'CONTACTED', 'RECOVERED']);
  const nextStatus =
    typeof req.body?.status === 'string' && allowed.has(req.body.status)
      ? req.body.status
      : String(catalog.incompleteOrders[idx]['status'] || 'ABANDONED');
  const nextNote =
    typeof req.body?.note === 'string'
      ? req.body.note.trim().slice(0, 300)
      : catalog.incompleteOrders[idx]['note'];
  const updated: Record<string, unknown> = {
    ...catalog.incompleteOrders[idx],
    status: nextStatus,
    ...(nextNote !== undefined ? { note: nextNote } : {}),
    updatedAt: new Date().toISOString(),
  };
  catalog.incompleteOrders[idx] = updated;
  persistStoreToDisk();
  res.json({ incompleteOrder: updated });
});

app.get('/api/v1/storefront/stores/:slug', (req, res) => {
  const slug = String(req.params['slug'] || '').trim().toLowerCase();
  const resolved = resolveServerOrDemoStoreBySlug(slug);
  if (!resolved) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  const { store, catalog } = resolved;
  res.json({
    store: toPublicStorefrontTenant(store),
    categories: catalog.categories.filter((c) => c['active'] !== false),
    products: catalog.products.filter((p) => p['status'] === 'ACTIVE'),
    offers: catalog.offers.filter((o) => o['active'] !== false),
    reviews: catalog.reviews.filter((r) => r['status'] === 'APPROVED'),
    blogs: catalog.blogs.filter((b) => b['status'] === 'PUBLISHED'),
    campaigns: (catalog.campaigns ?? []).filter(
      (c) => c['status'] === 'active' || c['status'] === 'scheduled',
    ),
  });
});

function maskOrderPhone(phone: string): string {
  const clean = normalizeBdPhoneServer(phone);
  if (clean.length < 7) return '****';
  return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
}

function maskCustomerName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Customer';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return `${parts[0].slice(0, 3)}***`;
  }
  return `${parts[0]} ${parts[1][0]?.toUpperCase() || ''}.`;
}

function readFirebaseConfigCached(): { projectId?: string; firestoreDatabaseId?: string } | null {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'firebase-applet-config.json'), 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
  } catch {
    return null;
  }
}

interface FirestoreFieldVal {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreFieldVal> };
}

async function queryFirestorePublicTenantBySlug(slug: string): Promise<{
  tenantId: string;
  name: string;
  slug: string;
  accentColor: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  logoUrl: string;
  currencySymbol: string;
  policyPages: Record<string, string>;
} | null> {
  const fbCfg = readFirebaseConfigCached();
  const projectId = fbCfg?.projectId;
  if (!projectId) return null;
  const dbId = fbCfg.firestoreDatabaseId || '(default)';
  try {
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(dbId)}/documents`;
    const resp = await fetch(`${baseUrl}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'tenants' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: slug } } },
                { fieldFilter: { field: { fieldPath: 'active' }, op: 'EQUAL', value: { booleanValue: true } } },
              ],
            },
          },
          limit: 1,
        },
      }),
    });
    if (!resp.ok) return null;
    const rows = (await resp.json()) as {
      document?: { name: string; fields?: Record<string, FirestoreFieldVal> };
    }[];
    const doc = rows.find((r) => r.document)?.document;
    if (!doc?.fields) return null;
    const f = doc.fields;
    const tenantId = f['id']?.stringValue || doc.name.split('/').pop() || '';
    const themeFields = f['themeConfig']?.mapValue?.fields ?? {};
    const orderSettingsFields = f['orderSettings']?.mapValue?.fields ?? {};
    const shopProfileFields = orderSettingsFields['shopProfile']?.mapValue?.fields ?? {};
    const policyFields = f['policyPages']?.mapValue?.fields ?? {};

    return {
      tenantId,
      name: f['name']?.stringValue || slug,
      slug: f['slug']?.stringValue || slug,
      accentColor: themeFields['accentColor']?.stringValue || '#18181b',
      heroTitle: themeFields['heroTitle']?.stringValue || '',
      heroSubtitle: themeFields['heroSubtitle']?.stringValue || '',
      heroImageUrl: themeFields['heroImageUrl']?.stringValue || '',
      logoUrl: shopProfileFields['logoUrl']?.stringValue || '',
      currencySymbol: f['currencySymbol']?.stringValue || '৳',
      policyPages: {
        aboutText: policyFields['aboutText']?.stringValue || '',
        returnPolicyText: policyFields['returnPolicyText']?.stringValue || '',
        termsText: policyFields['termsText']?.stringValue || '',
        privacyPolicyText: policyFields['privacyPolicyText']?.stringValue || '',
      },
    };
  } catch {
    return null;
  }
}

app.post('/api/v1/storefront/stores/:slug/track-order', async (req, res) => {
  const slug = String(req.params['slug'] || '').trim().toLowerCase();
  const rawOrderNumber = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.trim().toUpperCase().slice(0, 40) : '';
  const rawPhone = typeof req.body?.phone === 'string' ? normalizeBdPhoneServer(req.body.phone) : '';

  if (!rawOrderNumber && rawPhone.length < 10) {
    res.status(400).json({ error: 'Enter an Order Number (e.g. ORD-1001) or an 11-digit mobile number.' });
    return;
  }
  if (rawPhone && !/^01[3-9]\d{8}$/.test(rawPhone)) {
    res.status(400).json({ error: 'Please enter a valid 11-digit Bangladesh mobile number (starting with 01).' });
    return;
  }

  const serverOrDemo = resolveServerOrDemoStoreBySlug(slug);
  if (serverOrDemo) {
    const { store, catalog } = serverOrDemo;
    const matched = catalog.orders
      .filter((ord) => {
        const ordNum = String(ord['orderNumber'] || '').trim().toUpperCase();
        const ordPhone = normalizeBdPhoneServer(String(ord['customerPhone'] || ''));
        if (rawOrderNumber && rawPhone) {
          return ordNum === rawOrderNumber && ordPhone === rawPhone;
        }
        if (rawOrderNumber) {
          return ordNum === rawOrderNumber;
        }
        return ordPhone === rawPhone;
      })
      .sort((a, b) => String(b['createdAt'] || '').localeCompare(String(a['createdAt'] || '')))
      .slice(0, 5);

    if (matched.length === 0) {
      res.status(404).json({
        error: 'No order matched your details. Double-check your Order Number and mobile number.',
      });
      return;
    }

    const orders = matched.map((ord) => {
      const ordPhone = normalizeBdPhoneServer(String(ord['customerPhone'] || ''));
      const fullVerified = Boolean(rawOrderNumber && rawPhone && ordPhone === rawPhone);
      const rawItems = Array.isArray(ord['items']) ? (ord['items'] as Record<string, unknown>[]) : [];
      const ordNum = String(ord['orderNumber'] || '');
      const liveParcel = findCourierParcelForTracking({
        tenantId: String(store['id'] || ''),
        storeSlug: slug,
        orderNumber: ordNum,
        trackingCode: typeof ord['trackingCode'] === 'string' ? ord['trackingCode'] : '',
      });
      const resolvedStatus = liveParcel?.mappedOrderStatus || String(ord['orderStatus'] || 'PENDING');
      return {
        orderNumber: ordNum,
        orderStatus: resolvedStatus,
        paymentMethod: String(ord['paymentMethod'] || 'COD'),
        paymentStatus: String(ord['paymentStatus'] || 'UNPAID'),
        deliveryZone: String(ord['deliveryZone'] || 'INSIDE_DHAKA'),
        courierName: liveParcel?.courierName || (typeof ord['courierName'] === 'string' ? ord['courierName'] : ''),
        trackingCode: liveParcel?.trackingCode || (typeof ord['trackingCode'] === 'string' ? ord['trackingCode'] : ''),
        courierRawStatus: liveParcel?.courierRawStatus || '',
        courierTimeline: (liveParcel?.timeline ?? []).map((ev) => ({
          status: ev.status,
          label: ev.label,
          note: ev.note,
          provider: ev.provider,
          timestamp: ev.timestamp,
        })),
        maskedName: fullVerified ? String(ord['customerName'] || '') : maskCustomerName(String(ord['customerName'] || '')),
        maskedPhone: maskOrderPhone(ordPhone),
        customerAddress: fullVerified ? String(ord['customerAddress'] || '') : '',
        subtotalSaleSnapshot: Number(ord['subtotalSaleSnapshot'] ?? 0),
        deliveryCharge: Number(ord['deliveryCharge'] ?? 0),
        discount: Number(ord['discount'] ?? 0),
        advancePaid: Number(ord['advancePaid'] ?? 0),
        grandTotal: Number(ord['grandTotal'] ?? 0),
        itemsSummary: rawItems
          .map((it) => `${String(it['name'] || 'Item')}${it['variantLabel'] ? ' (' + String(it['variantLabel']) + ')' : ''} ×${Number(it['qty'] || 1)}`)
          .join(', '),
        items: rawItems.map((it) => ({
          name: String(it['name'] || 'Product'),
          variantLabel: typeof it['variantLabel'] === 'string' ? it['variantLabel'] : '',
          qty: Number(it['qty'] || 1),
          unitSaleSnapshot: Number(it['unitSaleSnapshot'] || 0),
          imageUrl: sanitizeSafeAssetUrl(it['imageUrl']),
        })),
        createdAt: String(ord['createdAt'] || ''),
        updatedAt: liveParcel?.updatedAt || String(ord['updatedAt'] || ''),
      };
    });

    res.json({
      storeName: String(store['name'] || slug),
      currencySymbol: String(store['currencySymbol'] || '৳'),
      orders,
    });
    return;
  }

  // Fallback: Query Firestore-backed store's PII-free publicTracking snapshot by deterministic Order Number ID
  const fsTenant = await queryFirestorePublicTenantBySlug(slug);
  if (!fsTenant) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  if (!rawOrderNumber) {
    res.status(400).json({
      error: 'Please enter your Order Number (e.g. ORD-12345) along with your mobile number to track orders securely.',
    });
    return;
  }

  const fbCfg = readFirebaseConfigCached();
  const projectId = fbCfg?.projectId;
  if (!projectId) {
    res.status(404).json({ error: 'Order tracking unavailable.' });
    return;
  }
  const dbId = fbCfg.firestoreDatabaseId || '(default)';
  const safeDocId = `tr_${rawOrderNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(dbId)}/documents/tenants/${encodeURIComponent(fsTenant.tenantId)}/publicTracking/${encodeURIComponent(safeDocId)}`;
    const trResp = await fetch(docUrl);
    if (!trResp.ok) {
      res.status(404).json({
        error: 'No order matched that Order Number. Please verify your Order ID and try again.',
      });
      return;
    }
    const trDoc = (await trResp.json()) as { fields?: Record<string, FirestoreFieldVal> };
    const f = trDoc.fields;
    if (!f) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const last4 = f['phoneLast4']?.stringValue || '';
    if (rawPhone && last4 && rawPhone.slice(-4) !== last4) {
      res.status(404).json({ error: 'Mobile number did not match this Order Number.' });
      return;
    }

    const subtotal = Number(f['subtotalSaleSnapshot']?.integerValue ?? f['subtotalSaleSnapshot']?.doubleValue ?? 0);
    const delCharge = Number(f['deliveryCharge']?.integerValue ?? f['deliveryCharge']?.doubleValue ?? 0);
    const discount = Number(f['discount']?.integerValue ?? f['discount']?.doubleValue ?? 0);
    const advancePaid = Number(f['advancePaid']?.integerValue ?? f['advancePaid']?.doubleValue ?? 0);
    const grandTotal = Number(f['grandTotal']?.integerValue ?? f['grandTotal']?.doubleValue ?? 0);

    const trackedNum = f['orderNumber']?.stringValue || rawOrderNumber;
    const liveParcel = findCourierParcelForTracking({
      tenantId: fsTenant.tenantId,
      storeSlug: slug,
      orderNumber: trackedNum,
      trackingCode: f['trackingCode']?.stringValue || '',
    });

    res.json({
      storeName: fsTenant.name,
      currencySymbol: fsTenant.currencySymbol || '৳',
      orders: [
        {
          orderNumber: trackedNum,
          orderStatus: liveParcel?.mappedOrderStatus || f['orderStatus']?.stringValue || 'PENDING',
          paymentMethod: f['paymentMethod']?.stringValue || 'COD',
          paymentStatus: f['paymentStatus']?.stringValue || 'UNPAID',
          deliveryZone: f['deliveryZone']?.stringValue || 'INSIDE_DHAKA',
          courierName: liveParcel?.courierName || f['courierName']?.stringValue || '',
          trackingCode: liveParcel?.trackingCode || f['trackingCode']?.stringValue || '',
          courierRawStatus: liveParcel?.courierRawStatus || '',
          courierTimeline: (liveParcel?.timeline ?? []).map((ev) => ({
            status: ev.status,
            label: ev.label,
            note: ev.note,
            provider: ev.provider,
            timestamp: ev.timestamp,
          })),
          maskedName: 'Verified Order',
          maskedPhone: last4 ? `01*****${last4}` : '****',
          customerAddress: '',
          subtotalSaleSnapshot: subtotal,
          deliveryCharge: delCharge,
          discount,
          advancePaid,
          grandTotal,
          itemsSummary: f['itemsSummary']?.stringValue || '',
          items: [],
          createdAt: f['createdAt']?.timestampValue || '',
          updatedAt: liveParcel?.updatedAt || f['updatedAt']?.timestampValue || '',
        },
      ],
    });
  } catch {
    res.status(502).json({ error: 'Unable to verify tracking record right now. Please try again shortly.' });
  }
});

app.get('/api/v1/merchant/stores/:storeId/campaigns', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  const catalog = merchantCatalogByTenantId.get(storeId) ?? buildStarterServerCatalog(storeId, ownerUid);
  res.json({ campaigns: catalog.campaigns ?? [] });
});

app.post('/api/v1/merchant/stores/:storeId/campaigns', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const ownerUid = String(authCtx.store['ownerUid'] || authCtx.actor.uid);
  const raw = req.body?.campaign;
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') {
    res.status(400).json({ error: 'Invalid campaign payload.' });
    return;
  }
  let catalog = merchantCatalogByTenantId.get(storeId);
  if (!catalog) {
    catalog = buildStarterServerCatalog(storeId, ownerUid);
    merchantCatalogByTenantId.set(storeId, catalog);
  }
  if (!Array.isArray(catalog.campaigns)) catalog.campaigns = [];

  const nowIso = new Date().toISOString();
  const safeId =
    typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{3,100}$/.test(raw.id)
      ? raw.id
      : `cmp_${Date.now().toString(36)}`;
  const prev = catalog.campaigns.find((c) => c['id'] === safeId);
  const allowedStatuses = new Set(['draft', 'active', 'paused', 'scheduled', 'expired']);
  const status = typeof raw.status === 'string' && allowedStatuses.has(raw.status) ? raw.status : 'draft';
  const format = raw.format === 'centred_dialog' ? 'centred_dialog' : 'corner_toast';
  const rawContent = (raw.content ?? {}) as Record<string, unknown>;
  const rawTarget = (raw.targeting ?? {}) as Record<string, unknown>;
  const safeButtonTarget =
    typeof rawContent['buttonTarget'] === 'string' && !/^(javascript|vbscript|data):/i.test(rawContent['buttonTarget'].trim())
      ? rawContent['buttonTarget'].trim().slice(0, 240)
      : 'home';

  const sanitized: Record<string, unknown> = {
    id: safeId,
    tenantId: storeId,
    ownerUid,
    staffUids: Array.isArray(authCtx.store['staffUids']) ? authCtx.store['staffUids'] : [ownerUid],
    name: raw.name.trim().slice(0, 120) || 'Untitled campaign',
    status,
    format,
    content: {
      bannerShape: ['16:9', '2:1', '3:2', '4:3', '1:1', '4:5'].includes(String(rawContent['bannerShape']))
        ? rawContent['bannerShape']
        : '3:2',
      ...(typeof rawContent['imageUrl'] === 'string' && rawContent['imageUrl'].trim()
        ? { imageUrl: sanitizeSafeAssetUrl(rawContent['imageUrl']) }
        : {}),
      headline: String(rawContent['headline'] ?? '').slice(0, 80),
      headlineAlign: ['left', 'center', 'right'].includes(String(rawContent['headlineAlign']))
        ? rawContent['headlineAlign']
        : 'left',
      message: String(rawContent['message'] ?? '').slice(0, 200),
      messageAlign: ['left', 'center', 'right'].includes(String(rawContent['messageAlign']))
        ? rawContent['messageAlign']
        : 'left',
      textAlign: ['left', 'center', 'right'].includes(String(rawContent['textAlign']))
        ? rawContent['textAlign']
        : 'left',
      widthPx: Math.min(720, Math.max(240, Number(rawContent['widthPx']) || (format === 'centred_dialog' ? 440 : 360))),
      showCoupon: Boolean(rawContent['showCoupon']),
      ...(typeof rawContent['couponCode'] === 'string' && rawContent['couponCode'].trim()
        ? { couponCode: rawContent['couponCode'].trim().toUpperCase().slice(0, 32) }
        : {}),
      couponAlign: ['left', 'center', 'right'].includes(String(rawContent['couponAlign']))
        ? rawContent['couponAlign']
        : 'left',
      showButton: Boolean(rawContent['showButton']),
      ...(typeof rawContent['buttonText'] === 'string' && rawContent['buttonText'].trim()
        ? { buttonText: rawContent['buttonText'].trim().slice(0, 48) }
        : {}),
      buttonTarget: safeButtonTarget,
      ...(typeof rawContent['buttonColor'] === 'string' && rawContent['buttonColor'].trim()
        ? { buttonColor: rawContent['buttonColor'].trim().slice(0, 24) }
        : {}),
      buttonStyle: ['solid', 'outline', 'text'].includes(String(rawContent['buttonStyle']))
        ? rawContent['buttonStyle']
        : 'solid',
      buttonAlign: ['left', 'center', 'right'].includes(String(rawContent['buttonAlign']))
        ? rawContent['buttonAlign']
        : 'left',
    },
    targeting: {
      showTrigger: ['after_seconds', 'immediately', 'exit_intent', 'scroll'].includes(String(rawTarget['showTrigger']))
        ? rawTarget['showTrigger']
        : 'after_seconds',
      waitSeconds: Math.min(300, Math.max(0, Number(rawTarget['waitSeconds'] ?? 2))),
      wherePages: ['all', 'home', 'products', 'custom'].includes(String(rawTarget['wherePages']))
        ? rawTarget['wherePages']
        : 'all',
      ...(typeof rawTarget['customPagePattern'] === 'string' && rawTarget['customPagePattern'].trim()
        ? { customPagePattern: rawTarget['customPagePattern'].trim().slice(0, 120) }
        : {}),
      whoAudience: ['everyone', 'new_visitors', 'returning', 'logged_in'].includes(String(rawTarget['whoAudience']))
        ? rawTarget['whoAudience']
        : 'everyone',
      showAgain: ['once_ever', 'once_per_session', 'once_per_day', 'every_visit'].includes(String(rawTarget['showAgain']))
        ? rawTarget['showAgain']
        : 'once_ever',
      stayAwayAfterCloseDays: Math.min(365, Math.max(0, Number(rawTarget['stayAwayAfterCloseDays'] ?? 0))),
      ...(typeof rawTarget['startsAt'] === 'string' && rawTarget['startsAt'].trim()
        ? { startsAt: rawTarget['startsAt'].trim().slice(0, 40) }
        : {}),
      ...(typeof rawTarget['endsAt'] === 'string' && rawTarget['endsAt'].trim()
        ? { endsAt: rawTarget['endsAt'].trim().slice(0, 40) }
        : {}),
    },
    shownCount: prev ? Number(prev['shownCount'] ?? 0) : 0,
    clickedCount: prev ? Number(prev['clickedCount'] ?? 0) : 0,
    createdAt: prev?.['createdAt'] ?? nowIso,
    updatedAt: nowIso,
  };

  if (prev) {
    catalog.campaigns = catalog.campaigns.map((c) => (c['id'] === safeId ? sanitized : c));
  } else {
    catalog.campaigns = [sanitized, ...catalog.campaigns];
  }
  persistStoreToDisk();
  res.json({ campaign: sanitized });
});

app.delete('/api/v1/merchant/stores/:storeId/campaigns/:campaignId', async (req, res) => {
  const storeId = String(req.params['storeId'] || '').trim();
  const campaignId = String(req.params['campaignId'] || '').trim();
  const authCtx = await authorizeServerMerchantStore(req, res, storeId);
  if (!authCtx) return;
  const catalog = merchantCatalogByTenantId.get(storeId);
  if (catalog && Array.isArray(catalog.campaigns)) {
    catalog.campaigns = catalog.campaigns.filter((c) => c['id'] !== campaignId);
    persistStoreToDisk();
  }
  res.json({ ok: true });
});

app.post('/api/v1/storefront/stores/:slug/campaigns/:campaignId/event', (req, res) => {
  const slug = String(req.params['slug'] || '').trim().toLowerCase();
  const campaignId = String(req.params['campaignId'] || '').trim();
  const resolved = resolveServerOrDemoStoreBySlug(slug);
  if (!resolved) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  const { catalog, isDemo } = resolved;
  if (!Array.isArray(catalog.campaigns)) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }
  const evtType = req.body?.type === 'clicked' ? 'clicked' : 'shown';
  const target = catalog.campaigns.find((c) => c['id'] === campaignId);
  if (!target) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }
  if (evtType === 'clicked') {
    target['clickedCount'] = Number(target['clickedCount'] ?? 0) + 1;
  } else {
    target['shownCount'] = Number(target['shownCount'] ?? 0) + 1;
  }
  target['updatedAt'] = new Date().toISOString();
  if (!isDemo) {
    persistStoreToDisk();
  }
  res.json({ ok: true });
});

app.post('/api/v1/storefront/stores/:slug/orders', async (req, res) => {
  const slug = String(req.params['slug'] || '').trim().toLowerCase();
  const resolved = resolveServerOrDemoStoreBySlug(slug);
  if (!resolved) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  const { store, catalog: resolvedCatalog, isDemo } = resolved;
  const order = req.body?.order;
  if (
    !order ||
    typeof order !== 'object' ||
    typeof order.customerName !== 'string' ||
    typeof order.customerPhone !== 'string' ||
    typeof order.customerAddress !== 'string' ||
    !Array.isArray(order.items) ||
    order.items.length === 0
  ) {
    res.status(400).json({ error: 'Invalid order details.' });
    return;
  }
  const phone = normalizeBdPhoneServer(order.customerPhone);
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    res.status(400).json({ error: 'Valid 11-digit Bangladesh phone number is required.' });
    return;
  }

  const storeId = String(store['id']);
  // Final server-side fraud check before order confirmation
  const rawIp = extractRawClientIp(req);
  const ipHash = extractClientIpHash(req);
  const fraudOutcome = await runFraudCheckEngine({
    rawPhone: phone,
    tenantId: storeId,
    actorUid: null,
    mode: 'checkout',
    checkType: 'order_confirm',
    customerName: order.customerName,
    customerAddress: order.customerAddress,
    rawIp,
    ipHash,
    deviceProviderId: typeof req.body?.deviceToken === 'string' ? req.body.deviceToken : null,
    browserSignalId: typeof req.body?.browserSignalId === 'string' ? req.body.browserSignalId : null,
  });
  let serverOrderStatus = 'PENDING';
  let serverFraudScore = 100;
  let serverRiskLevel = 'UNKNOWN';
  const orderPaymentMethod = String(order.paymentMethod || 'COD').trim().toUpperCase();
  const isPrepaidOrder = Boolean(
    (orderPaymentMethod && orderPaymentMethod !== 'COD') ||
      String(order.paymentStatus || '').toUpperCase() === 'PAID' ||
      Boolean(order.paymentSessionId) ||
      Number(order.advancePaid ?? 0) > 0,
  );
  if (fraudOutcome.ok) {
    const r = fraudOutcome.result;
    serverFraudScore = r.successRate;
    serverRiskLevel = r.riskLevel;
    const proofToken = typeof req.body?.verificationProof === 'string' ? req.body.verificationProof.trim() : '';
    const proofValid = Boolean(proofToken && verifyProofToken(proofToken, storeId, r.phoneHash));

    // Permanent E-Commerce Rule: Customers paying upfront (Online/Prepaid) are NEVER blocked by COD fraud shield
    if (!isPrepaidOrder) {
      if (r.decision === 'block') {
        res.status(403).json({
          blocked: true,
          decision: 'block',
          error: 'This order requires manual confirmation with our support team.',
        });
        return;
      }
      if (r.decision === 'review' && !proofValid) {
        const { channels, policy } = getPublicTenantChannelsAndPolicy(storeId);
        const enabledChannels = channels.filter((c) => c.enabled && c.remainingToday > 0);
        if (enabledChannels.length > 0) {
          res.status(422).json({
            verificationRequired: true,
            decision: 'review',
            enabledChannels,
            preferredChannel: policy.preferredChannel,
            enableManualFallback: policy.enableManualFallback,
            error: 'Please complete contact verification before submitting this order.',
          });
          return;
        }
        if (!policy.enableManualFallback) {
          res.status(403).json({
            blocked: true,
            decision: 'review',
            error: 'Manual confirmation is required before completing this order.',
          });
          return;
        }
        serverOrderStatus = 'HOLD';
      }
    }
  }

  const catalog = resolvedCatalog;

  // Recompute order line items and totals server-side from catalog prices
  const sanitizedItems: Record<string, unknown>[] = [];
  let subtotalSale = 0;
  let subtotalCost = 0;
  for (const rawItem of order.items.slice(0, 30)) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const prodId = typeof rawItem.productId === 'string' ? rawItem.productId : '';
    const catalogProd = catalog.products.find((p) => p['id'] === prodId);
    const qty = Math.min(99, Math.max(1, Math.floor(Number(rawItem.qty) || 1)));
    const unitSale = catalogProd
      ? Math.max(0, Number(catalogProd['salePrice']) || 0)
      : Math.max(0, Number(rawItem.unitSaleSnapshot) || 0);
    const unitCost = catalogProd
      ? Math.max(0, Number(catalogProd['purchaseCost']) || 0)
      : Math.max(0, Number(rawItem.unitCostSnapshot) || 0);
    subtotalSale += unitSale * qty;
    subtotalCost += unitCost * qty;
    sanitizedItems.push({
      productId: prodId.slice(0, 100),
      name: String(catalogProd?.['name'] ?? rawItem.name ?? 'Product').slice(0, 140),
      sku: String(catalogProd?.['sku'] ?? rawItem.sku ?? '').slice(0, 64),
      ...(typeof rawItem.variantLabel === 'string'
        ? { variantLabel: rawItem.variantLabel.slice(0, 80) }
        : {}),
      qty,
      unitCostSnapshot: unitCost,
      unitSaleSnapshot: unitSale,
      imageUrl: sanitizeSafeAssetUrl(catalogProd?.['desktopImage'] ?? rawItem.imageUrl),
    });
  }
  if (sanitizedItems.length === 0) {
    res.status(400).json({ error: 'Order must contain at least one valid item.' });
    return;
  }

  const deliveryZone = order.deliveryZone === 'OUTSIDE_DHAKA' ? 'OUTSIDE_DHAKA' : 'INSIDE_DHAKA';
  const delCfg = (store['deliveryConfig'] ?? {}) as Record<string, unknown>;
  const freeAbove = Number(delCfg['freeDeliveryAbove'] ?? 0);
  const deliveryCharge =
    freeAbove > 0 && subtotalSale >= freeAbove
      ? 0
      : deliveryZone === 'INSIDE_DHAKA'
        ? Number(delCfg['insideDhakaCharge'] ?? 60)
        : Number(delCfg['outsideDhakaCharge'] ?? 120);
  const grandTotal = subtotalSale + deliveryCharge;

  const allowedPay = new Set(['COD', 'BKASH', 'NAGAD', 'SSLCOMMERZ']);
  const paymentMethod =
    typeof order.paymentMethod === 'string' && allowedPay.has(order.paymentMethod)
      ? order.paymentMethod
      : 'COD';

  const nowIso = new Date().toISOString();
  const ordId = `ord_${Date.now()}`;
  const invCfg = (store['invoiceSettings'] ?? {}) as Record<string, unknown>;
  const prefix = typeof invCfg['prefix'] === 'string' ? invCfg['prefix'].slice(0, 8) : 'ORD';
  const ordNum =
    typeof order.orderNumber === 'string' && /^[A-Z0-9-]{3,24}$/.test(order.orderNumber)
      ? order.orderNumber
      : `${prefix}-${Date.now().toString().slice(-5)}`;

  const rawFbp =
    typeof order.fbp === 'string'
      ? order.fbp.slice(0, 200)
      : typeof req.body?.pixelSignals?.fbp === 'string'
        ? req.body.pixelSignals.fbp.slice(0, 200)
        : undefined;
  const rawFbc =
    typeof order.fbc === 'string'
      ? order.fbc.slice(0, 200)
      : typeof req.body?.pixelSignals?.fbc === 'string'
        ? req.body.pixelSignals.fbc.slice(0, 200)
        : undefined;
  const eventSourceUrl =
    typeof req.body?.pixelSignals?.eventSourceUrl === 'string'
      ? req.body.pixelSignals.eventSourceUrl.slice(0, 500)
      : undefined;
  const clientUserAgent =
    typeof req.body?.pixelSignals?.userAgent === 'string'
      ? req.body.pixelSignals.userAgent.slice(0, 400)
      : typeof req.headers['user-agent'] === 'string'
        ? req.headers['user-agent'].slice(0, 400)
        : undefined;

  const safeOrder: Record<string, unknown> = {
    id: ordId,
    tenantId: storeId,
    ownerUid: store['ownerUid'],
    staffUids: [store['ownerUid']],
    orderNumber: ordNum,
    customerName: order.customerName.trim().slice(0, 100),
    customerPhone: phone,
    customerAddress: order.customerAddress.trim().slice(0, 300),
    deliveryZone,
    isRepeatCustomer: false,
    previousOrderCount: 0,
    fraudSuccessRate: serverFraudScore,
    fraudRiskLevel: serverRiskLevel,
    items: sanitizedItems,
    subtotalCostSnapshot: subtotalCost,
    subtotalSaleSnapshot: subtotalSale,
    deliveryCharge,
    discount: 0,
    grandTotal,
    paymentMethod,
    paymentStatus: 'UNPAID',
    orderStatus: serverOrderStatus,
    isRead: false,
    isPreOrder: false,
    ...(rawFbp ? { fbp: rawFbp } : {}),
    ...(rawFbc ? { fbc: rawFbc } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  catalog.orders = [safeOrder, ...catalog.orders];
  if (!isDemo) {
    persistStoreToDisk();
  }

  const pxPublic = (store['pixelPublicConfig'] ?? {}) as Record<string, unknown>;
  const pixelHold = recordOrderPixelEvent({
    tenantId: storeId,
    orderId: ordId,
    orderNumber: ordNum,
    value: grandTotal,
    currency: 'BDT',
    customerPhone: phone,
    customerName: String(safeOrder['customerName']),
    fbp: rawFbp,
    fbc: rawFbc,
    clientIp: rawIp,
    clientUserAgent,
    eventSourceUrl,
    eventTime: nowIso,
    pixelIdOverride: typeof pxPublic['pixelId'] === 'string' ? pxPublic['pixelId'] : undefined,
    isolationOverride:
      typeof pxPublic['isolateModeEnabled'] === 'boolean'
        ? pxPublic['isolateModeEnabled']
        : undefined,
    delayCapiUntilOverride:
      pxPublic['delayCapiUntil'] === 'order_confirm' ||
      pxPublic['delayCapiUntil'] === 'delivery_confirm'
        ? pxPublic['delayCapiUntil']
        : undefined,
  });
  if (pixelHold.shouldDispatchImmediately) {
    void dispatchPixelEventById(storeId, pixelHold.event.id).catch(() => undefined);
  }

  void sendTenantTelegramAlert({
    tenantId: storeId,
    kind: 'new_order',
    title: `New Order ${ordNum}`,
    lines: [
      `Customer: ${safeOrder['customerName']}`,
      `Phone: ${phone}`,
      `Total: ৳${grandTotal} (${paymentMethod})`,
      `Status: ${serverOrderStatus} | Courier Score: ${serverFraudScore}%`,
    ],
  });

  res.status(201).json({ order: safeOrder, pixelEvent: pixelHold.event });
});

app.post('/api/v1/storefront/stores/:slug/reviews', (req, res) => {
  const slug = String(req.params['slug'] || '').trim().toLowerCase();
  const resolved = resolveServerOrDemoStoreBySlug(slug);
  if (!resolved) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  const { store, catalog, isDemo } = resolved;
  const review = req.body?.review;
  if (
    !review ||
    typeof review !== 'object' ||
    typeof review.productId !== 'string' ||
    typeof review.reviewerName !== 'string' ||
    typeof review.comment !== 'string'
  ) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }
  const storeId = String(store['id']);
  const nowIso = new Date().toISOString();
  const safeReview: Record<string, unknown> = {
    id: `rev_${Date.now()}`,
    tenantId: storeId,
    ownerUid: store['ownerUid'],
    staffUids: [store['ownerUid']],
    productId: review.productId.slice(0, 128),
    productName: typeof review.productName === 'string' ? review.productName.slice(0, 140) : '',
    reviewerName: review.reviewerName.trim().slice(0, 80),
    reviewerCity: typeof review.reviewerCity === 'string' ? review.reviewerCity.trim().slice(0, 64) : '',
    rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
    comment: review.comment.trim().slice(0, 1000),
    merchantReply: '',
    status: 'PENDING',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  catalog.reviews = [safeReview, ...catalog.reviews];
  if (!isDemo) {
    persistStoreToDisk();
  }
  res.status(201).json({ review: safeReview });
});

// =============================================================================
// FRAUD CHECKER API ENGINE, KEY POOL, QUOTAS & VERIFICATION CHANNELS
// Mounted on both /v1 and /api/v1 before Angular SSR catch-all
// =============================================================================
async function resolveAuthenticatedActor(
  req: express.Request,
): Promise<ResolvedFraudActor | null> {
  const fbUser = await verifyFirebaseAnyUserToken(req);
  if (fbUser) {
    const isSuperAdmin = SUPER_ADMIN_EMAILS_SERVER.has(fbUser.email);
    return {
      uid: fbUser.uid,
      email: fbUser.email,
      isSuperAdmin,
      authorizeTenant: async (tenantId: string) =>
        isSuperAdmin ? true : checkFirebaseUserOwnsTenant(tenantId, fbUser.uid, fbUser.idToken),
    };
  }

  const serverAccount = verifyBearerRequest(req);
  if (serverAccount && serverAccount.emailVerified) {
    return {
      uid: serverAccount.uid,
      email: serverAccount.email,
      isSuperAdmin: false,
      authorizeTenant: async (tenantId: string) => {
        const st = merchantStoresById.get(tenantId);
        if (!st) return false;
        if (st['ownerUid'] === serverAccount.uid) return true;
        const staff = st['staffUids'];
        return Array.isArray(staff) && staff.includes(serverAccount.uid);
      },
    };
  }
  return null;
}

const fraudApiRouter = createFraudApiRouter({
  verifySuperAdmin: verifySuperAdminFirebaseToken,
  resolveAuthenticatedActor,
});

const pixelApiRouter = createPixelApiRouter({
  resolveAuthenticatedActor,
});

const paymentsApiRouter = createPaymentsApiRouter({
  resolveAuthenticatedActor,
});

const mediaApiRouter = createMediaApiRouter({
  resolveAuthenticatedActor,
});

const courierApiRouter = createCourierApiRouter({
  resolveAuthenticatedActor,
  onOrderStatusSynced: async ({ tenantId, orderId, orderNumber, mappedOrderStatus, courierName, trackingCode }) => {
    const cat = merchantCatalogByTenantId.get(tenantId);
    if (cat) {
      const target = cat.orders.find(
        (o) => String(o['id'] || '') === orderId || String(o['orderNumber'] || '') === orderNumber,
      );
      if (target) {
        target['orderStatus'] = mappedOrderStatus;
        target['courierName'] = courierName;
        target['trackingCode'] = trackingCode;
        target['updatedAt'] = new Date().toISOString();
        persistStoreToDisk();
      }
    }
    if (cachedDemoShowcase && tenantId === 'store_demo') {
      const target = cachedDemoShowcase.catalog.orders.find(
        (o) => String(o['id'] || '') === orderId || String(o['orderNumber'] || '') === orderNumber,
      );
      if (target) {
        target['orderStatus'] = mappedOrderStatus;
        target['courierName'] = courierName;
        target['trackingCode'] = trackingCode;
        target['updatedAt'] = new Date().toISOString();
      }
    }
    if (mappedOrderStatus === 'DELIVERED' || mappedOrderStatus === 'RETURN') {
      await handleOrderLifecycleMilestone({
        tenantId,
        orderId,
        orderStatus: mappedOrderStatus,
      }).catch(() => undefined);
    }
  },
});

const aiCallWss = new WebSocketServer({ noServer: true });
const aiCallBundle = createAiCallApiRouter({
  resolveAuthenticatedActor,
  verifySuperAdmin: verifySuperAdminFirebaseToken,
  onOrderOutcome: async ({
    tenantId,
    orderId,
    incompleteOrderId,
    outcome,
    callbackAt,
    updatedAddress,
    alternatePhone,
    summary,
  }) => {
    const nowIso = new Date().toISOString();
    const mappedStatus =
      outcome === 'CONFIRMED'
        ? 'CONFIRMED'
        : outcome === 'HOLD'
          ? 'HOLD'
          : outcome === 'CANCELLED'
            ? 'CANCELLED'
            : null;
    const cleanAddress = typeof updatedAddress === 'string' && updatedAddress.trim().length >= 5
      ? updatedAddress.trim().slice(0, 220)
      : '';
    const cleanAltPhone = typeof alternatePhone === 'string' && alternatePhone.replace(/\D/g, '').length >= 7
      ? alternatePhone.trim().slice(0, 24)
      : '';

    const applyToCatalog = (cat: ServerMerchantCatalog, persist: boolean): boolean => {
      let changed = false;
      if (orderId && (mappedStatus || cleanAddress || cleanAltPhone)) {
        const idx = cat.orders.findIndex((o) => String(o['id'] || '') === orderId);
        if (idx >= 0) {
          const ord = cat.orders[idx];
          const prevStatus = String(ord['orderStatus'] || 'PENDING');
          const items = Array.isArray(ord['items']) ? (ord['items'] as Record<string, unknown>[]) : [];
          if (mappedStatus && prevStatus === 'PENDING' && mappedStatus === 'CONFIRMED') {
            for (const it of items) {
              const pIdx = cat.products.findIndex((p) => p['id'] === it['productId']);
              if (pIdx >= 0) {
                const curQty = Number(cat.products[pIdx]['stockQty'] ?? 0);
                cat.products[pIdx] = {
                  ...cat.products[pIdx],
                  stockQty: Math.max(0, curQty - Number(it['qty'] ?? 1)),
                  updatedAt: nowIso,
                };
              }
            }
          } else if (
            mappedStatus &&
            prevStatus !== 'PENDING' &&
            prevStatus !== 'CANCELLED' &&
            prevStatus !== 'RETURN' &&
            mappedStatus === 'CANCELLED'
          ) {
            for (const it of items) {
              const pIdx = cat.products.findIndex((p) => p['id'] === it['productId']);
              if (pIdx >= 0) {
                const curQty = Number(cat.products[pIdx]['stockQty'] ?? 0);
                cat.products[pIdx] = {
                  ...cat.products[pIdx],
                  stockQty: curQty + Number(it['qty'] ?? 1),
                  updatedAt: nowIso,
                };
              }
            }
          }
          const extraParts: string[] = [];
          if (callbackAt) extraParts.push(`Callback: ${callbackAt.slice(0, 10)}`);
          if (cleanAltPhone) extraParts.push(`Alt Phone: ${cleanAltPhone}`);
          const noteAppend = extraParts.length > 0
            ? `[AI Call] ${summary} (${extraParts.join(' · ')})`
            : `[AI Call] ${summary}`;
          cat.orders[idx] = {
            ...ord,
            ...(mappedStatus ? { orderStatus: mappedStatus } : {}),
            ...(cleanAddress ? { customerAddress: cleanAddress } : {}),
            ...(cleanAltPhone ? { alternatePhone: cleanAltPhone } : {}),
            isRead: true,
            adminCallNote: noteAppend.slice(0, 500),
            updatedAt: nowIso,
          };
          changed = true;
        }
      }
      if (incompleteOrderId && Array.isArray(cat.incompleteOrders)) {
        const iIdx = cat.incompleteOrders.findIndex((inc) => String(inc['id'] || '') === incompleteOrderId);
        if (iIdx >= 0) {
          const nextIncStatus = outcome === 'RECOVERED' ? 'RECOVERED' : 'CONTACTED';
          const altSuffix = cleanAltPhone ? ` (Alt: ${cleanAltPhone})` : '';
          cat.incompleteOrders[iIdx] = {
            ...cat.incompleteOrders[iIdx],
            status: nextIncStatus,
            ...(cleanAddress ? { customerAddress: cleanAddress } : {}),
            note: `[AI Call] ${summary}${altSuffix}`.slice(0, 300),
            updatedAt: nowIso,
          };
          changed = true;
        }
      }
      if (changed && persist) {
        persistStoreToDisk();
      }
      return changed;
    };

    let applied = false;
    const cat = merchantCatalogByTenantId.get(tenantId);
    if (cat) {
      applied = applyToCatalog(cat, true) || applied;
    }
    if (cachedDemoShowcase && tenantId === 'store_demo') {
      applied = applyToCatalog(cachedDemoShowcase.catalog, false) || applied;
    }

    if (applied && orderId && mappedStatus && ['CONFIRMED', 'DELIVERED', 'CANCELLED'].includes(mappedStatus)) {
      await handleOrderLifecycleMilestone({
        tenantId,
        orderId,
        orderStatus: mappedStatus as 'CONFIRMED' | 'CANCELLED' | 'DELIVERED',
      }).catch(() => undefined);
    }

    return {
      applied,
      detail: applied
        ? `Server order synced -> ${mappedStatus || (cleanAddress ? 'ADDRESS_UPDATED' : outcome)}`
        : 'Recorded call log',
    };
  },
});

aiCallWss.on('connection', (ws, req) => {
  void aiCallBundle.handleLiveWebSocketConnection(ws, req.url || '');
});

app.use('/api', (req, _res, next) => {
  const cleanPath = req.path;
  if (
    cleanPath === '/v1/ai-calls/live' &&
    req.headers.upgrade?.toLowerCase() === 'websocket' &&
    !(req.socket as { __aiCallWsHandled?: boolean }).__aiCallWsHandled
  ) {
    (req.socket as { __aiCallWsHandled?: boolean }).__aiCallWsHandled = true;
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true, 15_000);
    aiCallWss.handleUpgrade(req, req.socket, Buffer.alloc(0), (ws) => {
      aiCallWss.emit('connection', ws, req);
    });
    return;
  }
  next();
});

registerUploadsStaticRoute(app);
app.use('/v1', fraudApiRouter);
app.use('/api/v1', fraudApiRouter);
app.use('/v1', pixelApiRouter);
app.use('/api/v1', pixelApiRouter);
app.use('/v1', paymentsApiRouter);
app.use('/api/v1', paymentsApiRouter);
app.use('/v1', mediaApiRouter);
app.use('/api/v1', mediaApiRouter);
app.use('/v1', courierApiRouter);
app.use('/api/v1', courierApiRouter);
app.use('/v1', aiCallBundle.router);
app.use('/api/v1', aiCallBundle.router);

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

interface DynamicSeoMeta {
  title: string;
  description: string;
  ogType: 'website' | 'product' | 'article';
  siteName?: string;
  imageUrl?: string;
  priceAmount?: number;
  priceCurrency?: string;
  canonicalUrl: string;
  jsonLd?: Record<string, unknown>;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsonLd(obj: Record<string, unknown>): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function getRequestOrigin(req: express.Request): string {
  const envUrl = process.env['APP_URL']?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = fwdProto === 'https' || req.secure ? 'https' : req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function resolveAbsoluteOriginUrl(origin: string, assetPath: string): string {
  const safe = sanitizeSafeAssetUrl(assetPath);
  if (!safe) return '';
  if (/^https?:\/\//i.test(safe)) return safe;
  return `${origin}${safe.startsWith('/') ? safe : `/${safe}`}`;
}

async function resolveDynamicSeoMeta(req: express.Request): Promise<DynamicSeoMeta | null> {
  const urlPath = (req.path || '/').split('?')[0];
  const origin = getRequestOrigin(req);
  const canonicalUrl = `${origin}${req.originalUrl || urlPath}`;

  if (urlPath === '/' || urlPath === '') {
    return {
      title: 'Ecomsentrix — Multi-Tenant Bangladesh E-Commerce SaaS & ERP',
      description:
        'Launch, manage, and scale Bangladesh e-commerce stores with Store Admin ERP, Live Fraud Checking, Meta Pixel Isolate, bKash/Nagad checkout, and Plug & Play storefronts.',
      ogType: 'website',
      imageUrl: `${origin}/src/assets/images/hero_ecommerce_bd_1795042505868.jpg`,
      canonicalUrl,
    };
  }

  const storeMatch = urlPath.match(/^\/store\/([a-z0-9-]+)(?:\/(.*))?$/i);
  if (!storeMatch) return null;

  const slug = storeMatch[1].toLowerCase();
  const subPath = (storeMatch[2] || '').replace(/\/+$/, '');
  const productQuery = typeof req.query['product'] === 'string' ? req.query['product'].trim() : '';

  const serverOrDemo = resolveServerOrDemoStoreBySlug(slug);
  let storeName = '';
  let storeTagline = '';
  let heroImage = '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg';
  let currencySymbol = '৳';
  let productMeta: { name: string; description: string; price: number; image: string; inStock: boolean } | null = null;
  let blogMeta: { title: string; excerpt: string; image: string } | null = null;
  let funnelMeta: { headline: string; subheadline: string; price: number; image: string } | null = null;

  if (serverOrDemo) {
    const { store, catalog } = serverOrDemo;
    storeName = String(store['name'] || slug);
    const theme = (store['themeConfig'] as Record<string, unknown> | undefined) ?? {};
    storeTagline =
      String(theme['heroSubtitle'] || theme['heroTitle'] || '') ||
      `Shop authentic products from ${storeName} with fast Cash on Delivery across Bangladesh.`;
    heroImage = String(theme['heroImageUrl'] || '') || heroImage;
    currencySymbol = String(store['currencySymbol'] || '৳');

    if (productQuery) {
      const prod = catalog.products.find((p) => p['id'] === productQuery || p['slug'] === productQuery);
      if (prod) {
        productMeta = {
          name: String(prod['name'] || storeName),
          description:
            String(prod['description'] || '').slice(0, 180) ||
            `${String(prod['name'])} — Order now at ${currencySymbol}${Number(prod['salePrice'] || 0)} with nationwide COD.`,
          price: Number(prod['salePrice'] || prod['regularPrice'] || 0),
          image: String(prod['desktopImage'] || heroImage),
          inStock: Number(prod['stockQty'] ?? 1) > 0,
        };
      }
    }

    if (subPath.startsWith('blog/')) {
      const blogSlug = subPath.slice('blog/'.length);
      const art = catalog.blogs.find((b) => b['slug'] === blogSlug && b['status'] === 'PUBLISHED');
      if (art) {
        blogMeta = {
          title: String(art['title'] || storeName),
          excerpt: String(art['excerpt'] || art['content'] || '').slice(0, 180),
          image: String(art['coverImageUrl'] || heroImage),
        };
      }
    }
  } else {
    const fsTenant = await queryFirestorePublicTenantBySlug(slug);
    if (!fsTenant) return null;
    storeName = fsTenant.name;
    storeTagline =
      fsTenant.heroSubtitle ||
      fsTenant.heroTitle ||
      `Shop curated collections at ${storeName} — fast nationwide delivery across Bangladesh.`;
    heroImage = fsTenant.heroImageUrl || fsTenant.logoUrl || heroImage;
    currencySymbol = fsTenant.currencySymbol || '৳';

    const fbCfg = readFirebaseConfigCached();
    const projectId = fbCfg?.projectId;
    const dbId = fbCfg?.firestoreDatabaseId || '(default)';
    if (projectId) {
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(dbId)}/documents/tenants/${encodeURIComponent(fsTenant.tenantId)}`;
      if (productQuery) {
        try {
          const pResp = await fetch(`${baseUrl}/products/${encodeURIComponent(productQuery)}`);
          if (pResp.ok) {
            const pDoc = (await pResp.json()) as { fields?: Record<string, FirestoreFieldVal> };
            if (pDoc.fields) {
              productMeta = {
                name: pDoc.fields['name']?.stringValue || storeName,
                description: (pDoc.fields['description']?.stringValue || '').slice(0, 180) || storeTagline,
                price: Number(pDoc.fields['salePrice']?.integerValue ?? pDoc.fields['salePrice']?.doubleValue ?? 0),
                image: pDoc.fields['desktopImage']?.stringValue || heroImage,
                inStock: Number(pDoc.fields['stockQty']?.integerValue ?? pDoc.fields['stockQty']?.doubleValue ?? 1) > 0,
              };
            }
          }
        } catch {
          // Ignore transient lookup failure
        }
      } else if (subPath.startsWith('lp/')) {
        const lpSlug = subPath.slice('lp/'.length);
        try {
          const lpResp = await fetch(`${baseUrl}:runQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: 'landingPages' }],
                where: {
                  compositeFilter: {
                    op: 'AND',
                    filters: [
                      { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: lpSlug } } },
                      { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'PUBLISHED' } } },
                    ],
                  },
                },
                limit: 1,
              },
            }),
          });
          if (lpResp.ok) {
            const lpRows = (await lpResp.json()) as { document?: { fields?: Record<string, FirestoreFieldVal> } }[];
            const f = lpRows.find((r) => r.document)?.document?.fields;
            if (f) {
              funnelMeta = {
                headline: f['headline']?.stringValue || storeName,
                subheadline: (f['subheadline']?.stringValue || storeTagline).slice(0, 180),
                price: Number(f['offerPriceBdt']?.integerValue ?? f['offerPriceBdt']?.doubleValue ?? 0),
                image: f['heroImageUrl']?.stringValue || heroImage,
              };
            }
          }
        } catch {
          // Ignore transient lookup failure
        }
      } else if (subPath.startsWith('blog/')) {
        const blogSlug = subPath.slice('blog/'.length);
        try {
          const bResp = await fetch(`${baseUrl}:runQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: 'blogs' }],
                where: {
                  compositeFilter: {
                    op: 'AND',
                    filters: [
                      { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: blogSlug } } },
                      { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'PUBLISHED' } } },
                    ],
                  },
                },
                limit: 1,
              },
            }),
          });
          if (bResp.ok) {
            const bRows = (await bResp.json()) as { document?: { fields?: Record<string, FirestoreFieldVal> } }[];
            const f = bRows.find((r) => r.document)?.document?.fields;
            if (f) {
              blogMeta = {
                title: f['title']?.stringValue || storeName,
                excerpt: (f['excerpt']?.stringValue || f['content']?.stringValue || storeTagline).slice(0, 180),
                image: f['coverImageUrl']?.stringValue || heroImage,
              };
            }
          }
        } catch {
          // Ignore transient lookup failure
        }
      }
    }
  }

  if (productMeta) {
    const absImg = resolveAbsoluteOriginUrl(origin, productMeta.image);
    return {
      title: `${productMeta.name} — ${storeName}`,
      description: productMeta.description,
      ogType: 'product',
      siteName: storeName,
      imageUrl: absImg || undefined,
      priceAmount: productMeta.price,
      priceCurrency: 'BDT',
      canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: productMeta.name,
        description: productMeta.description,
        ...(absImg ? { image: [absImg] } : {}),
        offers: {
          '@type': 'Offer',
          priceCurrency: 'BDT',
          price: String(productMeta.price),
          availability: productMeta.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          url: canonicalUrl,
        },
        brand: {
          '@type': 'Brand',
          name: storeName,
        },
      },
    };
  }

  if (funnelMeta) {
    const absImg = resolveAbsoluteOriginUrl(origin, funnelMeta.image);
    return {
      title: `${funnelMeta.headline} — ${storeName}`,
      description: funnelMeta.subheadline,
      ogType: 'product',
      siteName: storeName,
      imageUrl: absImg || undefined,
      priceAmount: funnelMeta.price,
      priceCurrency: 'BDT',
      canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: funnelMeta.headline,
        description: funnelMeta.subheadline,
        ...(absImg ? { image: [absImg] } : {}),
        offers: {
          '@type': 'Offer',
          priceCurrency: 'BDT',
          price: String(funnelMeta.price),
          availability: 'https://schema.org/InStock',
          url: canonicalUrl,
        },
      },
    };
  }

  if (blogMeta) {
    const absImg = resolveAbsoluteOriginUrl(origin, blogMeta.image);
    return {
      title: `${blogMeta.title} — ${storeName}`,
      description: blogMeta.excerpt,
      ogType: 'article',
      imageUrl: absImg || undefined,
      canonicalUrl,
    };
  }

  const subTitles: Record<string, { title: string; desc: string }> = {
    'track-order': {
      title: `Track Your Order — ${storeName}`,
      desc: `Check live parcel status, courier consignment code, and delivery details for your ${storeName} order.`,
    },
    about: {
      title: `About Us — ${storeName}`,
      desc: `Learn more about ${storeName}, our quality guarantee, and customer support across Bangladesh.`,
    },
    'return-policy': {
      title: `Return & Refund Policy — ${storeName}`,
      desc: `Exchange, refund, and return policy guidelines for orders placed at ${storeName}.`,
    },
    terms: {
      title: `Terms of Service — ${storeName}`,
      desc: `Terms and conditions for shopping and orders at ${storeName}.`,
    },
    'privacy-policy': {
      title: `Privacy Policy — ${storeName}`,
      desc: `How ${storeName} protects customer contact and delivery details.`,
    },
    blog: {
      title: `Journal & Guides — ${storeName}`,
      desc: `Product guides, care tips, and stories from ${storeName}.`,
    },
  };

  if (subPath && subTitles[subPath]) {
    const absImg = resolveAbsoluteOriginUrl(origin, heroImage);
    return {
      title: subTitles[subPath].title,
      description: subTitles[subPath].desc,
      ogType: 'website',
      imageUrl: absImg || undefined,
      canonicalUrl,
    };
  }

  const absImg = resolveAbsoluteOriginUrl(origin, heroImage);
  return {
    title: `${storeName} — Official Online Store`,
    description: storeTagline.slice(0, 180),
    ogType: 'website',
    imageUrl: absImg || undefined,
    canonicalUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: storeName,
      description: storeTagline.slice(0, 180),
      url: canonicalUrl,
      ...(absImg ? { image: absImg } : {}),
    },
  };
}

function injectSeoMetaIntoHtml(html: string, meta: DynamicSeoMeta): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);
  const safeImg = meta.imageUrl ? escapeHtmlAttr(meta.imageUrl) : '';

  const nextHtml = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`,
    );

  const extraHeadTags = [
    `<link rel="canonical" href="${safeUrl}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(meta.siteName || 'Ecomsentrix')}" />`,
    safeImg ? `<meta property="og:image" content="${safeImg}" />` : '',
    safeImg ? `<meta property="og:image:alt" content="${safeTitle}" />` : '',
    typeof meta.priceAmount === 'number' && meta.priceAmount > 0
      ? `<meta property="product:price:amount" content="${escapeHtmlAttr(String(meta.priceAmount))}" />`
      : '',
    typeof meta.priceAmount === 'number' && meta.priceAmount > 0
      ? `<meta property="product:price:currency" content="${escapeHtmlAttr(meta.priceCurrency || 'BDT')}" />`
      : '',
    `<meta name="twitter:card" content="${safeImg ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    safeImg ? `<meta name="twitter:image" content="${safeImg}" />` : '',
    meta.jsonLd
      ? `<script type="application/ld+json">${escapeJsonLd(meta.jsonLd)}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  return nextHtml.replace('</head>', `    ${extraHeadTags}\n  </head>`);
}

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) {
        next();
        return;
      }
      const contentType = response.headers.get('content-type') || '';
      if (req.method === 'GET' && contentType.includes('text/html')) {
        const seoMeta = await resolveDynamicSeoMeta(req).catch(() => null);
        if (seoMeta) {
          const rawHtml = await response.text();
          const enrichedHtml = injectSeoMetaIntoHtml(rawHtml, seoMeta);
          const headers = new Headers(response.headers);
          headers.delete('content-length');
          const patched = new Response(enrichedHtml, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
          await writeResponseToNodeResponse(patched, res);
          return;
        }
      }
      await writeResponseToNodeResponse(response, res);
    })
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 3000;
  const server = createServer(app);
  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (
      (pathname === '/api/v1/ai-calls/live' || pathname === '/v1/ai-calls/live') &&
      !(socket as { __aiCallWsHandled?: boolean }).__aiCallWsHandled
    ) {
      (socket as { __aiCallWsHandled?: boolean }).__aiCallWsHandled = true;
      const tcpSocket = socket as {
        setTimeout?: (ms: number) => void;
        setNoDelay?: (noDelay?: boolean) => void;
        setKeepAlive?: (enable?: boolean, initialDelay?: number) => void;
      };
      tcpSocket.setTimeout?.(0);
      tcpSocket.setNoDelay?.(true);
      tcpSocket.setKeepAlive?.(true, 15_000);
      aiCallWss.handleUpgrade(req, socket, head, (ws) => {
        aiCallWss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
