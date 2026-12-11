import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  BookParcelInput,
  CourierDatabaseSnapshot,
  CourierEnvironment,
  CourierParcelRecord,
  CourierProvider,
  CourierTimelineEvent,
  CourierWebhookLog,
  MappedOrderLifecycleStatus,
  MaskedTenantCourierConfig,
  MaskedTenantNotificationConfig,
  NotificationDispatchLog,
  OrderAlertTrigger,
  SmsGatewayProvider,
  TenantCourierConfig,
  TenantNotificationConfig,
} from './types';

const DATA_DIR = join(process.cwd(), '.data');
const COURIER_DB_PATH = join(DATA_DIR, 'courier-logistics-store.json');

const OFFICIAL_ORIGINS = {
  STEADFAST_PROD: 'https://portal.packzy.com',
  PATHAO_PROD: 'https://api-hermes.pathao.com',
  PATHAO_SANDBOX: 'https://courier-api-sandbox.pathao.com',
  REDX_PROD: 'https://openapi.redx.com.bd',
  REDX_SANDBOX: 'https://sandbox.redx.com.bd',
  BULKSMSBD: 'https://bulksmsbd.net',
  SSL_WIRELESS: 'https://smsplus.sslwireless.com',
  ALPHA_SMS: 'https://api.sms.net.bd',
  WHATSAPP_GRAPH: 'https://graph.facebook.com',
} as const;

const DEFAULT_TEMPLATES: Record<OrderAlertTrigger, string> = {
  ORDER_PLACED:
    'ধন্যবাদ {{customerName}}! {{storeName}}-এ আপনার অর্ডার {{orderNumber}} (৳{{amount}}) গৃহীত হয়েছে। লাইভ ট্র্যাক করুন: {{trackingUrl}}',
  ORDER_CONFIRMED:
    'প্রিয় {{customerName}}, আপনার অর্ডার {{orderNumber}} কনফার্ম হয়েছে এবং প্যাকিং চলছে। ট্র্যাক করুন: {{trackingUrl}}',
  COURIER_BOOKED:
    '{{storeName}}: আপনার অর্ডার {{orderNumber}} {{courierName}}-এ বুক হয়েছে। ট্র্যাকিং কোড: {{trackingCode}}। লাইভ আপডেট: {{trackingUrl}}',
  ORDER_DELIVERED:
    'অভিনন্দন {{customerName}}! {{storeName}}-এর অর্ডার {{orderNumber}} সফলভাবে ডেলিভারি হয়েছে। আমাদের সাথে থাকার জন্য ধন্যবাদ!',
  ORDER_RETURNED:
    '{{storeName}}: আপনার অর্ডার {{orderNumber}} কুরিয়ার থেকে রিটার্ন হয়েছে। পুনরায় ডেলিভারি বা সহায়তার জন্য আমাদের সাথে যোগাযোগ করুন।',
};

let dbCache: CourierDatabaseSnapshot | null = null;
const alertDedupeCache = new Map<string, number>();

function ensureDataDir(): void {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function generateWebhookSecret(): string {
  return `cs_whk_${randomBytes(20).toString('hex')}`;
}

function maskSecret(raw: string | undefined): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `••••••${s.slice(-4)}`;
}

export function normalizeBdPhoneCourier(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return digits.slice(2);
  if (digits.startsWith('1') && digits.length === 10) return `0${digits}`;
  return digits.slice(0, 15);
}

export function normalizeCourierProvider(raw: string | undefined): CourierProvider {
  const upper = String(raw || '')
    .trim()
    .toUpperCase();
  if (upper.includes('PATHAO')) return 'PATHAO';
  if (upper.includes('REDX') || upper.includes('RED')) return 'REDX';
  return 'STEADFAST';
}

export function courierDisplayName(provider: CourierProvider): string {
  if (provider === 'PATHAO') return 'Pathao';
  if (provider === 'REDX') return 'RedX';
  return 'Steadfast';
}

function seedDemoParcelIfEmpty(db: CourierDatabaseSnapshot): void {
  const demoTenantId = 'store_demo';
  const hasDemoParcel = db.parcels.some(
    (p) => p.tenantId === demoTenantId && p.orderNumber === 'ORD-DEMO01',
  );
  if (hasDemoParcel) return;

  const now = Date.now();
  db.parcels.unshift({
    id: 'prc_demo_ord_demo01',
    tenantId: demoTenantId,
    storeSlug: 'demo',
    orderId: 'ord_demo01',
    orderNumber: 'ORD-DEMO01',
    provider: 'STEADFAST',
    courierName: 'Steadfast',
    mode: 'SANDBOX',
    consignmentId: 'SF-CID-908412',
    trackingCode: 'SF-784512',
    recipientName: 'Tanvir Rahman',
    recipientPhone: '01711223344',
    recipientAddress: 'House 14, Road 7, Dhanmondi, Dhaka 1209',
    codAmount: 2210,
    courierRawStatus: 'in_transit',
    mappedOrderStatus: 'SENT_TO_COURIER',
    timeline: [
      {
        status: 'in_transit',
        label: 'In Transit — Dhaka Central Hub (Steadfast)',
        note: 'Parcel dispatched from sorting hub toward Dhanmondi delivery point.',
        provider: 'STEADFAST',
        timestamp: new Date(now - 35 * 60 * 1000).toISOString(),
        source: 'WEBHOOK',
      },
      {
        status: 'picked_up',
        label: 'Picked Up by Rider',
        note: 'Merchant handover verified (Consignment SF-CID-908412).',
        provider: 'STEADFAST',
        timestamp: new Date(now - 3 * 3600 * 1000).toISOString(),
        source: 'WEBHOOK',
      },
      {
        status: 'booked',
        label: 'Consignment Booked with Steadfast',
        note: 'Tracking ID SF-DEMO-8421 generated.',
        provider: 'STEADFAST',
        timestamp: new Date(now - 5 * 3600 * 1000).toISOString(),
        source: 'BOOKING',
      },
    ],
    createdAt: new Date(now - 5 * 3600 * 1000).toISOString(),
    updatedAt: new Date(now - 35 * 60 * 1000).toISOString(),
  });
}

export function loadCourierDb(): CourierDatabaseSnapshot {
  if (dbCache) return dbCache;
  ensureDataDir();
  if (existsSync(COURIER_DB_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(COURIER_DB_PATH, 'utf8')) as Partial<CourierDatabaseSnapshot>;
      dbCache = {
        configs: parsed.configs ?? {},
        notificationConfigs: parsed.notificationConfigs ?? {},
        parcels: Array.isArray(parsed.parcels) ? parsed.parcels : [],
        webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
        notificationLogs: Array.isArray(parsed.notificationLogs) ? parsed.notificationLogs : [],
      };
      seedDemoParcelIfEmpty(dbCache);
      return dbCache;
    } catch {
      // Fall back to fresh database if file corrupted
    }
  }
  dbCache = {
    configs: {},
    notificationConfigs: {},
    parcels: [],
    webhookLogs: [],
    notificationLogs: [],
  };
  seedDemoParcelIfEmpty(dbCache);
  persistCourierDb();
  return dbCache;
}

export function persistCourierDb(): void {
  if (!dbCache) return;
  try {
    ensureDataDir();
    const tmp = `${COURIER_DB_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(dbCache, null, 2), 'utf8');
    renameSync(tmp, COURIER_DB_PATH);
  } catch {
    // Non-fatal persistence safeguard
  }
}

export function getOrCreateTenantCourierConfig(tenantId: string): TenantCourierConfig {
  const db = loadCourierDb();
  const existing = db.configs[tenantId];
  if (existing) return existing;
  const nowIso = new Date().toISOString();
  const created: TenantCourierConfig = {
    tenantId,
    sandboxMode: true,
    defaultProvider: 'STEADFAST',
    webhookSecret: generateWebhookSecret(),
    steadfast: {
      enabled: false,
      environment: 'PRODUCTION',
      apiKey: '',
      secretKey: '',
    },
    pathao: {
      enabled: false,
      environment: 'PRODUCTION',
      clientId: '',
      clientSecret: '',
      username: '',
      password: '',
      storeId: 0,
      defaultCityId: 1,
      defaultZoneId: 1,
    },
    redx: {
      enabled: false,
      environment: 'PRODUCTION',
      bearerToken: '',
      defaultDeliveryArea: 'Dhanmondi',
      defaultDeliveryAreaId: 1,
    },
    updatedAt: nowIso,
  };
  db.configs[tenantId] = created;
  persistCourierDb();
  return created;
}

export function getMaskedTenantCourierConfig(tenantId: string): MaskedTenantCourierConfig {
  const cfg = getOrCreateTenantCourierConfig(tenantId);
  return {
    tenantId: cfg.tenantId,
    sandboxMode: cfg.sandboxMode,
    defaultProvider: cfg.defaultProvider,
    webhookSecret: cfg.webhookSecret,
    steadfast: {
      enabled: cfg.steadfast.enabled,
      configured: Boolean(cfg.steadfast.apiKey && cfg.steadfast.secretKey),
      environment: cfg.steadfast.environment,
      apiKeyMasked: maskSecret(cfg.steadfast.apiKey),
      hasSecretKey: Boolean(cfg.steadfast.secretKey),
    },
    pathao: {
      enabled: cfg.pathao.enabled,
      configured: Boolean(
        cfg.pathao.clientId && cfg.pathao.clientSecret && cfg.pathao.username && cfg.pathao.password,
      ),
      environment: cfg.pathao.environment,
      clientIdMasked: maskSecret(cfg.pathao.clientId),
      username: cfg.pathao.username,
      hasClientSecret: Boolean(cfg.pathao.clientSecret),
      hasPassword: Boolean(cfg.pathao.password),
      storeId: cfg.pathao.storeId,
      defaultCityId: cfg.pathao.defaultCityId,
      defaultZoneId: cfg.pathao.defaultZoneId,
    },
    redx: {
      enabled: cfg.redx.enabled,
      configured: Boolean(cfg.redx.bearerToken),
      environment: cfg.redx.environment,
      hasBearerToken: Boolean(cfg.redx.bearerToken),
      defaultDeliveryArea: cfg.redx.defaultDeliveryArea,
      defaultDeliveryAreaId: cfg.redx.defaultDeliveryAreaId,
    },
    updatedAt: cfg.updatedAt,
  };
}

export function upsertTenantCourierConfig(
  tenantId: string,
  patch: {
    sandboxMode?: boolean;
    defaultProvider?: CourierProvider;
    rotateWebhookSecret?: boolean;
    steadfast?: Partial<{
      enabled: boolean;
      environment: CourierEnvironment;
      apiKey: string;
      secretKey: string;
      clearSecrets: boolean;
    }>;
    pathao?: Partial<{
      enabled: boolean;
      environment: CourierEnvironment;
      clientId: string;
      clientSecret: string;
      username: string;
      password: string;
      storeId: number;
      defaultCityId: number;
      defaultZoneId: number;
      clearSecrets: boolean;
    }>;
    redx?: Partial<{
      enabled: boolean;
      environment: CourierEnvironment;
      bearerToken: string;
      defaultDeliveryArea: string;
      defaultDeliveryAreaId: number;
      clearSecrets: boolean;
    }>;
  },
): MaskedTenantCourierConfig {
  const cfg = getOrCreateTenantCourierConfig(tenantId);
  if (typeof patch.sandboxMode === 'boolean') {
    cfg.sandboxMode = patch.sandboxMode;
  }
  if (patch.defaultProvider) {
    cfg.defaultProvider = normalizeCourierProvider(patch.defaultProvider);
  }
  if (patch.rotateWebhookSecret) {
    cfg.webhookSecret = generateWebhookSecret();
  }

  if (patch.steadfast) {
    const sf = patch.steadfast;
    if (typeof sf.enabled === 'boolean') cfg.steadfast.enabled = sf.enabled;
    if (sf.environment === 'PRODUCTION' || sf.environment === 'SANDBOX') {
      cfg.steadfast.environment = sf.environment;
    }
    if (sf.clearSecrets) {
      cfg.steadfast.apiKey = '';
      cfg.steadfast.secretKey = '';
      cfg.steadfast.enabled = false;
    } else {
      if (typeof sf.apiKey === 'string' && sf.apiKey.trim()) cfg.steadfast.apiKey = sf.apiKey.trim().slice(0, 256);
      if (typeof sf.secretKey === 'string' && sf.secretKey.trim()) {
        cfg.steadfast.secretKey = sf.secretKey.trim().slice(0, 256);
      }
      if (cfg.steadfast.apiKey && cfg.steadfast.secretKey && sf.enabled === undefined) {
        cfg.steadfast.enabled = true;
      }
    }
    cfg.steadfast.updatedAt = new Date().toISOString();
  }

  if (patch.pathao) {
    const pt = patch.pathao;
    if (typeof pt.enabled === 'boolean') cfg.pathao.enabled = pt.enabled;
    if (pt.environment === 'PRODUCTION' || pt.environment === 'SANDBOX') {
      cfg.pathao.environment = pt.environment;
    }
    if (typeof pt.storeId === 'number' && Number.isFinite(pt.storeId) && pt.storeId >= 0) {
      cfg.pathao.storeId = Math.floor(pt.storeId);
    }
    if (typeof pt.defaultCityId === 'number' && Number.isFinite(pt.defaultCityId) && pt.defaultCityId > 0) {
      cfg.pathao.defaultCityId = Math.floor(pt.defaultCityId);
    }
    if (typeof pt.defaultZoneId === 'number' && Number.isFinite(pt.defaultZoneId) && pt.defaultZoneId > 0) {
      cfg.pathao.defaultZoneId = Math.floor(pt.defaultZoneId);
    }
    if (pt.clearSecrets) {
      cfg.pathao.clientId = '';
      cfg.pathao.clientSecret = '';
      cfg.pathao.username = '';
      cfg.pathao.password = '';
      cfg.pathao.cachedAccessToken = undefined;
      cfg.pathao.cachedTokenExpiresAt = undefined;
      cfg.pathao.enabled = false;
    } else {
      if (typeof pt.clientId === 'string' && pt.clientId.trim()) cfg.pathao.clientId = pt.clientId.trim().slice(0, 200);
      if (typeof pt.clientSecret === 'string' && pt.clientSecret.trim()) {
        cfg.pathao.clientSecret = pt.clientSecret.trim().slice(0, 256);
      }
      if (typeof pt.username === 'string' && pt.username.trim()) cfg.pathao.username = pt.username.trim().slice(0, 200);
      if (typeof pt.password === 'string' && pt.password.trim()) cfg.pathao.password = pt.password.trim().slice(0, 256);
      cfg.pathao.cachedAccessToken = undefined;
      cfg.pathao.cachedTokenExpiresAt = undefined;
      if (cfg.pathao.clientId && cfg.pathao.clientSecret && pt.enabled === undefined) {
        cfg.pathao.enabled = true;
      }
    }
    cfg.pathao.updatedAt = new Date().toISOString();
  }

  if (patch.redx) {
    const rx = patch.redx;
    if (typeof rx.enabled === 'boolean') cfg.redx.enabled = rx.enabled;
    if (rx.environment === 'PRODUCTION' || rx.environment === 'SANDBOX') {
      cfg.redx.environment = rx.environment;
    }
    if (typeof rx.defaultDeliveryArea === 'string' && rx.defaultDeliveryArea.trim()) {
      cfg.redx.defaultDeliveryArea = rx.defaultDeliveryArea.trim().slice(0, 80);
    }
    if (typeof rx.defaultDeliveryAreaId === 'number' && Number.isFinite(rx.defaultDeliveryAreaId) && rx.defaultDeliveryAreaId > 0) {
      cfg.redx.defaultDeliveryAreaId = Math.floor(rx.defaultDeliveryAreaId);
    }
    if (rx.clearSecrets) {
      cfg.redx.bearerToken = '';
      cfg.redx.enabled = false;
    } else {
      if (typeof rx.bearerToken === 'string' && rx.bearerToken.trim()) {
        cfg.redx.bearerToken = rx.bearerToken.trim().slice(0, 512);
      }
      if (cfg.redx.bearerToken && rx.enabled === undefined) {
        cfg.redx.enabled = true;
      }
    }
    cfg.redx.updatedAt = new Date().toISOString();
  }

  cfg.updatedAt = new Date().toISOString();
  persistCourierDb();
  return getMaskedTenantCourierConfig(tenantId);
}

export function getOrCreateTenantNotificationConfig(tenantId: string): TenantNotificationConfig {
  const db = loadCourierDb();
  const existing = db.notificationConfigs[tenantId];
  if (existing) return existing;
  const nowIso = new Date().toISOString();
  const created: TenantNotificationConfig = {
    tenantId,
    storeName: 'Store',
    storeSlug: '',
    sandboxMode: true,
    smsEnabled: true,
    smsProvider: 'BULKSMSBD',
    smsApiKey: '',
    smsSenderId: '8809617612999',
    smsSid: '',
    whatsappEnabled: false,
    whatsappPhoneNumberId: '',
    whatsappAccessToken: '',
    whatsappFallbackNumber: '',
    triggers: {
      ORDER_PLACED: true,
      ORDER_CONFIRMED: true,
      COURIER_BOOKED: true,
      ORDER_DELIVERED: true,
      ORDER_RETURNED: false,
    },
    templates: { ...DEFAULT_TEMPLATES },
    updatedAt: nowIso,
  };
  db.notificationConfigs[tenantId] = created;
  persistCourierDb();
  return created;
}

export function getMaskedTenantNotificationConfig(tenantId: string): MaskedTenantNotificationConfig {
  const cfg = getOrCreateTenantNotificationConfig(tenantId);
  return {
    tenantId: cfg.tenantId,
    storeName: cfg.storeName,
    storeSlug: cfg.storeSlug,
    sandboxMode: cfg.sandboxMode,
    smsEnabled: cfg.smsEnabled,
    smsProvider: cfg.smsProvider,
    hasSmsApiKey: Boolean(cfg.smsApiKey),
    smsApiKeyMasked: maskSecret(cfg.smsApiKey),
    smsSenderId: cfg.smsSenderId,
    smsSid: cfg.smsSid || '',
    whatsappEnabled: cfg.whatsappEnabled,
    whatsappPhoneNumberId: cfg.whatsappPhoneNumberId,
    hasWhatsappAccessToken: Boolean(cfg.whatsappAccessToken),
    whatsappAccessTokenMasked: maskSecret(cfg.whatsappAccessToken),
    whatsappFallbackNumber: cfg.whatsappFallbackNumber,
    triggers: { ...cfg.triggers },
    templates: { ...cfg.templates },
    updatedAt: cfg.updatedAt,
  };
}

export function upsertTenantNotificationConfig(
  tenantId: string,
  patch: Partial<{
    storeName: string;
    storeSlug: string;
    sandboxMode: boolean;
    smsEnabled: boolean;
    smsProvider: SmsGatewayProvider;
    smsApiKey: string;
    clearSmsApiKey: boolean;
    smsSenderId: string;
    smsSid: string;
    whatsappEnabled: boolean;
    whatsappPhoneNumberId: string;
    whatsappAccessToken: string;
    clearWhatsappToken: boolean;
    whatsappFallbackNumber: string;
    triggers: Partial<Record<OrderAlertTrigger, boolean>>;
    templates: Partial<Record<OrderAlertTrigger, string>>;
  }>,
): MaskedTenantNotificationConfig {
  const cfg = getOrCreateTenantNotificationConfig(tenantId);
  if (typeof patch.storeName === 'string' && patch.storeName.trim()) {
    cfg.storeName = patch.storeName.trim().slice(0, 80);
  }
  if (typeof patch.storeSlug === 'string') {
    cfg.storeSlug = patch.storeSlug.trim().toLowerCase().slice(0, 80);
  }
  if (typeof patch.sandboxMode === 'boolean') cfg.sandboxMode = patch.sandboxMode;
  if (typeof patch.smsEnabled === 'boolean') cfg.smsEnabled = patch.smsEnabled;
  if (
    patch.smsProvider === 'BULKSMSBD' ||
    patch.smsProvider === 'SSL_WIRELESS' ||
    patch.smsProvider === 'ALPHA_SMS' ||
    patch.smsProvider === 'SANDBOX'
  ) {
    cfg.smsProvider = patch.smsProvider;
  }
  if (patch.clearSmsApiKey) {
    cfg.smsApiKey = '';
  } else if (typeof patch.smsApiKey === 'string' && patch.smsApiKey.trim()) {
    cfg.smsApiKey = patch.smsApiKey.trim().slice(0, 256);
  }
  if (typeof patch.smsSenderId === 'string') cfg.smsSenderId = patch.smsSenderId.trim().slice(0, 40);
  if (typeof patch.smsSid === 'string') cfg.smsSid = patch.smsSid.trim().slice(0, 60);

  if (typeof patch.whatsappEnabled === 'boolean') cfg.whatsappEnabled = patch.whatsappEnabled;
  if (typeof patch.whatsappPhoneNumberId === 'string') {
    cfg.whatsappPhoneNumberId = patch.whatsappPhoneNumberId.trim().slice(0, 80);
  }
  if (patch.clearWhatsappToken) {
    cfg.whatsappAccessToken = '';
  } else if (typeof patch.whatsappAccessToken === 'string' && patch.whatsappAccessToken.trim()) {
    cfg.whatsappAccessToken = patch.whatsappAccessToken.trim().slice(0, 512);
  }
  if (typeof patch.whatsappFallbackNumber === 'string') {
    cfg.whatsappFallbackNumber = normalizeBdPhoneCourier(patch.whatsappFallbackNumber);
  }

  if (patch.triggers) {
    const keys: OrderAlertTrigger[] = [
      'ORDER_PLACED',
      'ORDER_CONFIRMED',
      'COURIER_BOOKED',
      'ORDER_DELIVERED',
      'ORDER_RETURNED',
    ];
    for (const k of keys) {
      if (typeof patch.triggers[k] === 'boolean') {
        cfg.triggers[k] = patch.triggers[k]!;
      }
    }
  }

  if (patch.templates) {
    const keys: OrderAlertTrigger[] = [
      'ORDER_PLACED',
      'ORDER_CONFIRMED',
      'COURIER_BOOKED',
      'ORDER_DELIVERED',
      'ORDER_RETURNED',
    ];
    for (const k of keys) {
      const val = patch.templates[k];
      if (typeof val === 'string' && val.trim()) {
        cfg.templates[k] = val.trim().slice(0, 480);
      }
    }
  }

  cfg.updatedAt = new Date().toISOString();
  persistCourierDb();
  return getMaskedTenantNotificationConfig(tenantId);
}

export function mapCourierRawStatus(
  rawStatus: string,
  provider: CourierProvider,
): { mapped: MappedOrderLifecycleStatus; label: string } {
  const s = String(rawStatus || '')
    .trim()
    .toLowerCase();
  const pName = courierDisplayName(provider);

  if (
    s === 'delivered' ||
    s === 'delivered_approval_pending' ||
    s === 'delivery_completed' ||
    s === 'payment_invoice' ||
    s === 'completed'
  ) {
    return { mapped: 'DELIVERED', label: `Delivered Successfully (${pName})` };
  }
  if (
    s.includes('return') ||
    s.includes('cancel') ||
    s === 'delivery_failed' ||
    s === 'partial_delivered' ||
    s === 'partial_delivered_approval_pending' ||
    s === 'returned'
  ) {
    return { mapped: 'RETURN', label: `Returned / Delivery Cancelled (${pName})` };
  }
  if (s.includes('out_for_delivery') || s.includes('assigned_for_delivery') || s === 'at_the_sorting_hub') {
    return { mapped: 'SENT_TO_COURIER', label: `Out for Delivery (${pName})` };
  }
  if (s.includes('transit') || s.includes('sorting') || s.includes('hub')) {
    return { mapped: 'SENT_TO_COURIER', label: `In Transit at Courier Hub (${pName})` };
  }
  if (s.includes('picked') || s.includes('pickup')) {
    return { mapped: 'SENT_TO_COURIER', label: `Picked Up by ${pName} Rider` };
  }
  if (s.includes('hold') || s === 'on_hold') {
    return { mapped: 'SENT_TO_COURIER', label: `Held at ${pName} Hub` };
  }
  return {
    mapped: 'SENT_TO_COURIER',
    label: `Courier Update: ${rawStatus || 'In Progress'} (${pName})`,
  };
}

async function getPathaoAccessToken(cfg: TenantCourierConfig): Promise<string> {
  const pt = cfg.pathao;
  if (pt.cachedAccessToken && pt.cachedTokenExpiresAt && Date.now() < pt.cachedTokenExpiresAt - 60_000) {
    return pt.cachedAccessToken;
  }
  const origin =
    pt.environment === 'SANDBOX' ? OFFICIAL_ORIGINS.PATHAO_SANDBOX : OFFICIAL_ORIGINS.PATHAO_PROD;
  const resp = await fetch(`${origin}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      client_id: pt.clientId,
      client_secret: pt.clientSecret,
      grant_type: 'password',
      username: pt.username,
      password: pt.password,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    message?: string;
  };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.message || `Pathao token failed (HTTP ${resp.status}).`);
  }
  pt.cachedAccessToken = data.access_token;
  pt.cachedTokenExpiresAt = Date.now() + Math.max(300, Number(data.expires_in || 3600)) * 1000;
  persistCourierDb();
  return data.access_token;
}

async function bookWithLiveProvider(
  cfg: TenantCourierConfig,
  input: BookParcelInput,
): Promise<{ consignmentId: string; trackingCode: string; rawStatus: string; note: string }> {
  const cleanPhone = normalizeBdPhoneCourier(input.recipientPhone);

  if (input.provider === 'STEADFAST') {
    const sf = cfg.steadfast;
    if (!sf.apiKey || !sf.secretKey) {
      throw new Error('Steadfast API Key & Secret Key are not configured. Enable Sandbox Mode or add live keys.');
    }
    const resp = await fetch(`${OFFICIAL_ORIGINS.STEADFAST_PROD}/api/v1/create_order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Key': sf.apiKey,
        'Secret-Key': sf.secretKey,
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        invoice: input.orderNumber,
        recipient_name: input.recipientName.slice(0, 100),
        recipient_phone: cleanPhone,
        recipient_address: input.recipientAddress.slice(0, 250),
        cod_amount: Math.max(0, Math.round(input.codAmount)),
        note: (input.note || '').slice(0, 200),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      status?: number;
      message?: string;
      consignment?: {
        consignment_id?: string | number;
        tracking_code?: string;
        status?: string;
      };
    };
    if (!resp.ok || !data.consignment?.tracking_code) {
      throw new Error(data.message || `Steadfast booking failed (HTTP ${resp.status}).`);
    }
    return {
      consignmentId: String(data.consignment.consignment_id ?? data.consignment.tracking_code),
      trackingCode: String(data.consignment.tracking_code),
      rawStatus: String(data.consignment.status || 'in_review'),
      note: 'Booked via Steadfast Live API.',
    };
  }

  if (input.provider === 'PATHAO') {
    const pt = cfg.pathao;
    if (!pt.clientId || !pt.clientSecret || !pt.username || !pt.password) {
      throw new Error('Pathao OAuth credentials are not configured. Enable Sandbox Mode or add live keys.');
    }
    const token = await getPathaoAccessToken(cfg);
    const origin =
      pt.environment === 'SANDBOX' ? OFFICIAL_ORIGINS.PATHAO_SANDBOX : OFFICIAL_ORIGINS.PATHAO_PROD;
    const resp = await fetch(`${origin}/aladdin/api/v1/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        store_id: pt.storeId || 1,
        merchant_order_id: input.orderNumber,
        recipient_name: input.recipientName.slice(0, 100),
        recipient_phone: cleanPhone,
        recipient_address: input.recipientAddress.slice(0, 250),
        recipient_city: pt.defaultCityId || 1,
        recipient_zone: pt.defaultZoneId || 1,
        delivery_type: 48,
        item_type: 2,
        special_instruction: (input.note || '').slice(0, 200),
        item_quantity: 1,
        item_weight: 0.5,
        amount_to_collect: Math.max(0, Math.round(input.codAmount)),
        item_description: `Order ${input.orderNumber}`,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      message?: string;
      data?: { consignment_id?: string; order_status?: string };
    };
    if (!resp.ok || !data.data?.consignment_id) {
      throw new Error(data.message || `Pathao booking failed (HTTP ${resp.status}).`);
    }
    return {
      consignmentId: String(data.data.consignment_id),
      trackingCode: String(data.data.consignment_id),
      rawStatus: String(data.data.order_status || 'Pending'),
      note: `Booked via Pathao ${pt.environment === 'SANDBOX' ? 'Sandbox' : 'Live'} API.`,
    };
  }

  // REDX
  const rx = cfg.redx;
  if (!rx.bearerToken) {
    throw new Error('RedX Bearer Token is not configured. Enable Sandbox Mode or add live token.');
  }
  const origin = rx.environment === 'SANDBOX' ? OFFICIAL_ORIGINS.REDX_SANDBOX : OFFICIAL_ORIGINS.REDX_PROD;
  const resp = await fetch(`${origin}/v1.0.0-beta/parcel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'API-ACCESS-TOKEN': `Bearer ${rx.bearerToken}`,
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      customer_name: input.recipientName.slice(0, 100),
      customer_phone: cleanPhone,
      delivery_area: rx.defaultDeliveryArea || 'Dhaka',
      delivery_area_id: rx.defaultDeliveryAreaId || 1,
      customer_address: input.recipientAddress.slice(0, 250),
      merchant_invoice_id: input.orderNumber,
      cash_collection_amount: Math.max(0, Math.round(input.codAmount)),
      parcel_weight: 500,
      instruction: (input.note || '').slice(0, 200),
      value: Math.max(0, Math.round(input.codAmount)),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    tracking_id?: string;
    message?: string;
  };
  if (!resp.ok || !data.tracking_id) {
    throw new Error(data.message || `RedX booking failed (HTTP ${resp.status}).`);
  }
  return {
    consignmentId: String(data.tracking_id),
    trackingCode: String(data.tracking_id),
    rawStatus: 'pickup-pending',
    note: `Booked via RedX ${rx.environment === 'SANDBOX' ? 'Sandbox' : 'Live'} API.`,
  };
}

function hasLiveCredentialsForProvider(cfg: TenantCourierConfig, provider: CourierProvider): boolean {
  if (provider === 'STEADFAST') return Boolean(cfg.steadfast.apiKey && cfg.steadfast.secretKey);
  if (provider === 'PATHAO') {
    return Boolean(
      cfg.pathao.clientId && cfg.pathao.clientSecret && cfg.pathao.username && cfg.pathao.password,
    );
  }
  return Boolean(cfg.redx.bearerToken);
}

export async function bookCourierParcel(
  input: BookParcelInput,
  originBaseUrl: string,
): Promise<CourierParcelRecord> {
  const db = loadCourierDb();
  const cfg = getOrCreateTenantCourierConfig(input.tenantId);
  const provider = normalizeCourierProvider(input.provider);
  const courierName = courierDisplayName(provider);
  const useSandbox = Boolean(input.forceSandbox) || cfg.sandboxMode || !hasLiveCredentialsForProvider(cfg, provider);

  if (!useSandbox && !hasLiveCredentialsForProvider(cfg, provider)) {
    throw new Error(`${courierName} credentials are missing. Add API keys or turn on Courier Sandbox Mode.`);
  }

  const nowIso = new Date().toISOString();
  let consignmentId = '';
  let trackingCode = '';
  let rawStatus = 'in_review';
  let bookingNote = '';
  let mode: 'LIVE' | 'SANDBOX' = useSandbox ? 'SANDBOX' : 'LIVE';

  if (useSandbox) {
    const prefix = provider === 'PATHAO' ? 'PT' : provider === 'REDX' ? 'RX' : 'SF';
    const rand = randomBytes(3).toString('hex').toUpperCase();
    consignmentId = `${prefix}-CID-${Date.now().toString().slice(-6)}`;
    trackingCode = `${prefix}-${input.orderNumber.replace(/[^A-Z0-9]/gi, '').slice(-5) || 'ORD'}-${rand}`;
    rawStatus = 'in_review';
    bookingNote = `Booked in Courier Test/Sandbox Mode (${courierName}). Use "Simulate Webhook" to test Delivered/Return auto-sync.`;
    mode = 'SANDBOX';
  } else {
    const live = await bookWithLiveProvider(cfg, { ...input, provider });
    consignmentId = live.consignmentId;
    trackingCode = live.trackingCode;
    rawStatus = live.rawStatus;
    bookingNote = live.note;
    mode = 'LIVE';
  }

  const existingIdx = db.parcels.findIndex(
    (p) => p.tenantId === input.tenantId && (p.orderId === input.orderId || p.orderNumber === input.orderNumber),
  );

  const bookingEvent: CourierTimelineEvent = {
    status: rawStatus,
    label: `Parcel Booked with ${courierName}`,
    note: bookingNote,
    provider,
    timestamp: nowIso,
    source: 'BOOKING',
  };

  const record: CourierParcelRecord = {
    id: existingIdx >= 0 ? db.parcels[existingIdx].id : `prc_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId: input.tenantId,
    storeSlug: input.storeSlug || db.notificationConfigs[input.tenantId]?.storeSlug || '',
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    provider,
    courierName,
    mode,
    consignmentId,
    trackingCode,
    recipientName: input.recipientName.slice(0, 100),
    recipientPhone: normalizeBdPhoneCourier(input.recipientPhone),
    recipientAddress: input.recipientAddress.slice(0, 260),
    codAmount: Math.max(0, Math.round(input.codAmount)),
    courierRawStatus: rawStatus,
    mappedOrderStatus: 'SENT_TO_COURIER',
    timeline: [bookingEvent, ...(existingIdx >= 0 ? db.parcels[existingIdx].timeline : [])].slice(0, 25),
    createdAt: existingIdx >= 0 ? db.parcels[existingIdx].createdAt : nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    db.parcels[existingIdx] = record;
  } else {
    db.parcels.unshift(record);
    if (db.parcels.length > 500) db.parcels.length = 500;
  }
  persistCourierDb();

  // Automatically trigger COURIER_BOOKED SMS/WhatsApp notification (non-blocking)
  void dispatchOrderNotification(
    {
      tenantId: input.tenantId,
      trigger: 'COURIER_BOOKED',
      orderNumber: record.orderNumber,
      customerName: record.recipientName,
      customerPhone: record.recipientPhone,
      amount: record.codAmount,
      courierName: record.courierName,
      trackingCode: record.trackingCode,
      storeName: input.storeName,
      storeSlug: record.storeSlug,
    },
    originBaseUrl,
  ).catch(() => undefined);

  return record;
}

export function verifyCourierWebhookSecret(tenantId: string, providedSecret: string): boolean {
  const cfg = getOrCreateTenantCourierConfig(tenantId);
  const expected = cfg.webhookSecret;
  if (!expected || !providedSecret) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSecret.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function applyCourierStatusUpdate(params: {
  tenantId: string;
  provider: CourierProvider;
  parcelId?: string;
  consignmentId?: string;
  trackingCode?: string;
  orderNumber?: string;
  rawStatus: string;
  note?: string;
  source: 'WEBHOOK' | 'SIMULATION' | 'API_SYNC';
  originBaseUrl: string;
  onOrderStatusSynced?: (payload: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    mappedOrderStatus: MappedOrderLifecycleStatus;
    courierName: string;
    trackingCode: string;
    rawStatus: string;
  }) => Promise<void> | void;
}): Promise<{
  parcel: CourierParcelRecord | null;
  mappedStatus: MappedOrderLifecycleStatus;
  log: CourierWebhookLog;
}> {
  const db = loadCourierDb();
  const provider = normalizeCourierProvider(params.provider);
  const { mapped, label } = mapCourierRawStatus(params.rawStatus, provider);
  const nowIso = new Date().toISOString();

  const parcel =
    db.parcels.find((p) => {
      if (p.tenantId !== params.tenantId) return false;
      if (params.parcelId && p.id === params.parcelId) return true;
      if (params.consignmentId && p.consignmentId === params.consignmentId) return true;
      if (params.trackingCode && p.trackingCode.toUpperCase() === params.trackingCode.trim().toUpperCase()) return true;
      if (params.orderNumber && p.orderNumber.toUpperCase() === params.orderNumber.trim().toUpperCase()) return true;
      return false;
    }) ?? null;

  if (parcel) {
    parcel.courierRawStatus = params.rawStatus;
    parcel.mappedOrderStatus = mapped;
    parcel.updatedAt = nowIso;
    parcel.timeline = [
      {
        status: params.rawStatus,
        label,
        note: params.note || undefined,
        provider,
        timestamp: nowIso,
        source: params.source,
      },
      ...parcel.timeline,
    ].slice(0, 25);
  }

  const log: CourierWebhookLog = {
    id: `cwh_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId: params.tenantId,
    provider,
    consignmentId: parcel?.consignmentId || params.consignmentId || '',
    trackingCode: parcel?.trackingCode || params.trackingCode || '',
    orderNumber: parcel?.orderNumber || params.orderNumber || '',
    rawStatus: params.rawStatus,
    mappedStatus: mapped,
    matchedParcel: Boolean(parcel),
    source: params.source,
    receivedAt: nowIso,
  };
  db.webhookLogs.unshift(log);
  if (db.webhookLogs.length > 300) db.webhookLogs.length = 300;
  persistCourierDb();

  if (parcel) {
    if (params.onOrderStatusSynced) {
      await params.onOrderStatusSynced({
        tenantId: parcel.tenantId,
        orderId: parcel.orderId,
        orderNumber: parcel.orderNumber,
        mappedOrderStatus: mapped,
        courierName: parcel.courierName,
        trackingCode: parcel.trackingCode,
        rawStatus: params.rawStatus,
      });
    }

    if (mapped === 'DELIVERED') {
      void dispatchOrderNotification(
        {
          tenantId: parcel.tenantId,
          trigger: 'ORDER_DELIVERED',
          orderNumber: parcel.orderNumber,
          customerName: parcel.recipientName,
          customerPhone: parcel.recipientPhone,
          amount: parcel.codAmount,
          courierName: parcel.courierName,
          trackingCode: parcel.trackingCode,
          storeSlug: parcel.storeSlug,
        },
        params.originBaseUrl,
      ).catch(() => undefined);
    } else if (mapped === 'RETURN') {
      void dispatchOrderNotification(
        {
          tenantId: parcel.tenantId,
          trigger: 'ORDER_RETURNED',
          orderNumber: parcel.orderNumber,
          customerName: parcel.recipientName,
          customerPhone: parcel.recipientPhone,
          amount: parcel.codAmount,
          courierName: parcel.courierName,
          trackingCode: parcel.trackingCode,
          storeSlug: parcel.storeSlug,
        },
        params.originBaseUrl,
      ).catch(() => undefined);
    }
  }

  return { parcel, mappedStatus: mapped, log };
}

export async function syncParcelStatusFromProvider(params: {
  tenantId: string;
  parcelId: string;
  originBaseUrl: string;
  onOrderStatusSynced?: (payload: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    mappedOrderStatus: MappedOrderLifecycleStatus;
    courierName: string;
    trackingCode: string;
    rawStatus: string;
  }) => Promise<void> | void;
}): Promise<{ parcel: CourierParcelRecord; rawStatus: string; mappedStatus: MappedOrderLifecycleStatus }> {
  const db = loadCourierDb();
  const parcel = db.parcels.find((p) => p.tenantId === params.tenantId && p.id === params.parcelId);
  if (!parcel) {
    throw new Error('Parcel record not found.');
  }
  const cfg = getOrCreateTenantCourierConfig(params.tenantId);

  if (parcel.mode === 'SANDBOX' || cfg.sandboxMode || !hasLiveCredentialsForProvider(cfg, parcel.provider)) {
    const nextStep =
      parcel.courierRawStatus === 'in_review'
        ? 'picked_up'
        : parcel.courierRawStatus === 'picked_up'
          ? 'in_transit'
          : parcel.courierRawStatus === 'in_transit'
            ? 'delivered'
            : parcel.courierRawStatus;
    const res = await applyCourierStatusUpdate({
      tenantId: params.tenantId,
      provider: parcel.provider,
      parcelId: parcel.id,
      rawStatus: nextStep,
      note: 'Synced next parcel milestone in Sandbox Mode.',
      source: 'API_SYNC',
      originBaseUrl: params.originBaseUrl,
      onOrderStatusSynced: params.onOrderStatusSynced,
    });
    return { parcel: res.parcel || parcel, rawStatus: nextStep, mappedStatus: res.mappedStatus };
  }

  let liveStatus = parcel.courierRawStatus;
  if (parcel.provider === 'STEADFAST') {
    const resp = await fetch(
      `${OFFICIAL_ORIGINS.STEADFAST_PROD}/api/v1/status_by_trackingcode/${encodeURIComponent(parcel.trackingCode)}`,
      {
        headers: {
          'Api-Key': cfg.steadfast.apiKey,
          'Secret-Key': cfg.steadfast.secretKey,
        },
        signal: AbortSignal.timeout(10000),
      },
    );
    const data = (await resp.json().catch(() => ({}))) as { delivery_status?: string };
    if (!resp.ok || !data.delivery_status) {
      throw new Error(`Steadfast status sync failed (HTTP ${resp.status}).`);
    }
    liveStatus = data.delivery_status;
  } else if (parcel.provider === 'PATHAO') {
    const token = await getPathaoAccessToken(cfg);
    const origin =
      cfg.pathao.environment === 'SANDBOX' ? OFFICIAL_ORIGINS.PATHAO_SANDBOX : OFFICIAL_ORIGINS.PATHAO_PROD;
    const resp = await fetch(
      `${origin}/aladdin/api/v1/orders/${encodeURIComponent(parcel.consignmentId)}/info`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      },
    );
    const data = (await resp.json().catch(() => ({}))) as { data?: { order_status?: string } };
    if (!resp.ok || !data.data?.order_status) {
      throw new Error(`Pathao status sync failed (HTTP ${resp.status}).`);
    }
    liveStatus = data.data.order_status;
  } else if (parcel.provider === 'REDX') {
    const origin =
      cfg.redx.environment === 'SANDBOX' ? OFFICIAL_ORIGINS.REDX_SANDBOX : OFFICIAL_ORIGINS.REDX_PROD;
    const resp = await fetch(
      `${origin}/v1.0.0-beta/parcel/track/${encodeURIComponent(parcel.trackingCode)}`,
      {
        headers: { 'API-ACCESS-TOKEN': `Bearer ${cfg.redx.bearerToken}` },
        signal: AbortSignal.timeout(10000),
      },
    );
    const data = (await resp.json().catch(() => ({}))) as {
      tracking?: { status?: string }[];
    };
    const latest = Array.isArray(data.tracking) ? data.tracking[0]?.status : undefined;
    if (!resp.ok || !latest) {
      throw new Error(`RedX status sync failed (HTTP ${resp.status}).`);
    }
    liveStatus = latest;
  }

  const res = await applyCourierStatusUpdate({
    tenantId: params.tenantId,
    provider: parcel.provider,
    parcelId: parcel.id,
    rawStatus: liveStatus,
    note: `Live status pulled from ${parcel.courierName} API.`,
    source: 'API_SYNC',
    originBaseUrl: params.originBaseUrl,
    onOrderStatusSynced: params.onOrderStatusSynced,
  });
  return { parcel: res.parcel || parcel, rawStatus: liveStatus, mappedStatus: res.mappedStatus };
}

function renderTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}

function buildWaMeLink(phone: string, text: string): string {
  const clean = normalizeBdPhoneCourier(phone);
  const intl = clean.startsWith('01') ? `88${clean}` : clean;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

async function sendLiveSms(
  cfg: TenantNotificationConfig,
  phone: string,
  message: string,
): Promise<{ ok: boolean; detail: string }> {
  const clean = normalizeBdPhoneCourier(phone);
  const intlPhone = clean.startsWith('01') ? `88${clean}` : clean;

  if (cfg.smsProvider === 'BULKSMSBD') {
    const url = new URL(`${OFFICIAL_ORIGINS.BULKSMSBD}/api/smsapi`);
    url.searchParams.set('api_key', cfg.smsApiKey);
    url.searchParams.set('type', 'text');
    url.searchParams.set('number', intlPhone);
    url.searchParams.set('senderid', cfg.smsSenderId || 'Random');
    url.searchParams.set('message', message);
    const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
    const txt = (await resp.text()).slice(0, 180);
    return { ok: resp.ok && !txt.includes('1001') && !txt.includes('1002'), detail: `BulkSMSBD HTTP ${resp.status}: ${txt}` };
  }

  if (cfg.smsProvider === 'SSL_WIRELESS') {
    const resp = await fetch(`${OFFICIAL_ORIGINS.SSL_WIRELESS}/api/v3/send-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        api_token: cfg.smsApiKey,
        sid: cfg.smsSid || cfg.smsSenderId,
        msisdn: intlPhone,
        sms: message,
        csms_id: `CS${Date.now()}`,
      }),
    });
    const txt = (await resp.text()).slice(0, 180);
    return { ok: resp.ok, detail: `SSL Wireless HTTP ${resp.status}: ${txt}` };
  }

  // ALPHA_SMS
  const resp = await fetch(`${OFFICIAL_ORIGINS.ALPHA_SMS}/sendsms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      api_key: cfg.smsApiKey,
      msg: message,
      to: intlPhone,
      ...(cfg.smsSenderId ? { sender_id: cfg.smsSenderId } : {}),
    }),
  });
  const txt = (await resp.text()).slice(0, 180);
  return { ok: resp.ok, detail: `Alpha SMS HTTP ${resp.status}: ${txt}` };
}

async function sendLiveWhatsappCloud(
  cfg: TenantNotificationConfig,
  phone: string,
  message: string,
): Promise<{ ok: boolean; detail: string }> {
  const clean = normalizeBdPhoneCourier(phone);
  const intlPhone = clean.startsWith('01') ? `88${clean}` : clean;
  const phoneId = cfg.whatsappPhoneNumberId.replace(/[^a-zA-Z0-9_-]/g, '');
  const resp = await fetch(`${OFFICIAL_ORIGINS.WHATSAPP_GRAPH}/v20.0/${phoneId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.whatsappAccessToken}`,
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: intlPhone,
      type: 'text',
      text: { body: message },
    }),
  });
  const txt = (await resp.text()).slice(0, 180);
  return { ok: resp.ok, detail: `WhatsApp Cloud HTTP ${resp.status}: ${txt}` };
}

export async function dispatchOrderNotification(
  input: {
    tenantId: string;
    trigger: OrderAlertTrigger | 'TEST';
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    amount: number;
    courierName?: string;
    trackingCode?: string;
    storeName?: string;
    storeSlug?: string;
    force?: boolean;
  },
  originBaseUrl: string,
): Promise<NotificationDispatchLog[]> {
  const db = loadCourierDb();
  const cfg = getOrCreateTenantNotificationConfig(input.tenantId);

  if (input.storeName && input.storeName.trim()) cfg.storeName = input.storeName.trim().slice(0, 80);
  if (input.storeSlug && input.storeSlug.trim()) cfg.storeSlug = input.storeSlug.trim().toLowerCase().slice(0, 80);

  const cleanPhone = normalizeBdPhoneCourier(input.customerPhone);
  if (cleanPhone.length < 10) return [];

  if (input.trigger !== 'TEST' && !input.force) {
    if (!cfg.triggers[input.trigger]) return [];
    const dedupeKey = `${input.tenantId}::${input.orderNumber}::${input.trigger}`;
    const lastSent = alertDedupeCache.get(dedupeKey);
    if (lastSent && Date.now() - lastSent < 10 * 60 * 1000) {
      return [];
    }
    alertDedupeCache.set(dedupeKey, Date.now());
  }

  const slug = input.storeSlug || cfg.storeSlug || 'demo';
  const trackingUrl = `${originBaseUrl.replace(/\/+$/, '')}/store/${encodeURIComponent(slug)}/track-order?order=${encodeURIComponent(input.orderNumber)}&phone=${encodeURIComponent(cleanPhone)}`;
  const tpl =
    input.trigger === 'TEST'
      ? DEFAULT_TEMPLATES.COURIER_BOOKED
      : cfg.templates[input.trigger] || DEFAULT_TEMPLATES[input.trigger];

  const message = renderTemplate(tpl, {
    storeName: input.storeName || cfg.storeName || 'Our Store',
    customerName: input.customerName || 'Customer',
    orderNumber: input.orderNumber,
    amount: String(Math.round(input.amount || 0)),
    courierName: input.courierName || 'Courier',
    trackingCode: input.trackingCode || 'Pending',
    trackingUrl,
  });

  const waUrl = buildWaMeLink(cleanPhone, message);
  const nowIso = new Date().toISOString();
  const createdLogs: NotificationDispatchLog[] = [];

  if (cfg.smsEnabled || input.trigger === 'TEST') {
    const canSendLiveSms = !cfg.sandboxMode && cfg.smsProvider !== 'SANDBOX' && Boolean(cfg.smsApiKey);
    let status: NotificationDispatchLog['status'] = 'SIMULATED';
    let detail = 'Dispatched in Sandbox Mode (add SMS API key & turn off Sandbox for live carrier SMS).';

    if (canSendLiveSms) {
      try {
        const res = await sendLiveSms(cfg, cleanPhone, message);
        status = res.ok ? 'SENT' : 'FAILED';
        detail = res.detail;
      } catch (err) {
        status = 'FAILED';
        detail = err instanceof Error ? err.message : 'SMS gateway request failed.';
      }
    }

    const smsLog: NotificationDispatchLog = {
      id: `ntf_${Date.now()}_${randomBytes(3).toString('hex')}`,
      tenantId: input.tenantId,
      orderNumber: input.orderNumber,
      trigger: input.trigger,
      channel: 'SMS',
      provider: canSendLiveSms ? cfg.smsProvider : `${cfg.smsProvider} (Sandbox)`,
      recipientPhone: cleanPhone,
      messagePreview: message.slice(0, 260),
      status,
      detail,
      waMeUrl: waUrl,
      createdAt: nowIso,
    };
    db.notificationLogs.unshift(smsLog);
    createdLogs.push(smsLog);
  }

  if (cfg.whatsappEnabled) {
    const canSendLiveWa =
      !cfg.sandboxMode && Boolean(cfg.whatsappPhoneNumberId && cfg.whatsappAccessToken);
    let status: NotificationDispatchLog['status'] = 'SIMULATED';
    let detail = 'WhatsApp alert logged with 1-click wa.me link (add WhatsApp Cloud API token for automated send).';

    if (canSendLiveWa) {
      try {
        const res = await sendLiveWhatsappCloud(cfg, cleanPhone, message);
        status = res.ok ? 'SENT' : 'FAILED';
        detail = res.detail;
      } catch (err) {
        status = 'FAILED';
        detail = err instanceof Error ? err.message : 'WhatsApp Cloud request failed.';
      }
    }

    const waLog: NotificationDispatchLog = {
      id: `ntf_${Date.now()}_${randomBytes(3).toString('hex')}`,
      tenantId: input.tenantId,
      orderNumber: input.orderNumber,
      trigger: input.trigger,
      channel: 'WHATSAPP',
      provider: canSendLiveWa ? 'WhatsApp Cloud API' : 'WhatsApp (Sandbox / wa.me)',
      recipientPhone: cleanPhone,
      messagePreview: message.slice(0, 260),
      status,
      detail,
      waMeUrl: waUrl,
      createdAt: nowIso,
    };
    db.notificationLogs.unshift(waLog);
    createdLogs.push(waLog);
  }

  if (db.notificationLogs.length > 400) db.notificationLogs.length = 400;
  persistCourierDb();
  return createdLogs;
}

export function findCourierParcelForTracking(params: {
  tenantId?: string;
  storeSlug?: string;
  orderNumber?: string;
  trackingCode?: string;
}): CourierParcelRecord | null {
  const db = loadCourierDb();
  const normOrd = (params.orderNumber || '').trim().toUpperCase();
  const normTrack = (params.trackingCode || '').trim().toUpperCase();
  if (!normOrd && !normTrack) return null;

  return (
    db.parcels.find((p) => {
      if (params.tenantId && p.tenantId !== params.tenantId) return false;
      if (!params.tenantId && params.storeSlug && p.storeSlug !== params.storeSlug.toLowerCase()) return false;
      if (normOrd && p.orderNumber.toUpperCase() === normOrd) return true;
      if (normTrack && p.trackingCode.toUpperCase() === normTrack) return true;
      return false;
    }) ?? null
  );
}

export function getTenantCourierOverview(tenantId: string, originBaseUrl: string) {
  const db = loadCourierDb();
  const config = getMaskedTenantCourierConfig(tenantId);
  const notifications = getMaskedTenantNotificationConfig(tenantId);
  const parcels = db.parcels.filter((p) => p.tenantId === tenantId).slice(0, 100);
  const webhookLogs = db.webhookLogs.filter((w) => w.tenantId === tenantId).slice(0, 50);
  const notificationLogs = db.notificationLogs.filter((n) => n.tenantId === tenantId).slice(0, 50);
  const base = originBaseUrl.replace(/\/+$/, '');

  return {
    config,
    notifications,
    webhookUrls: {
      steadfast: `${base}/api/v1/courier/webhook/steadfast/${encodeURIComponent(tenantId)}`,
      pathao: `${base}/api/v1/courier/webhook/pathao/${encodeURIComponent(tenantId)}`,
      redx: `${base}/api/v1/courier/webhook/redx/${encodeURIComponent(tenantId)}`,
    },
    parcels,
    webhookLogs,
    notificationLogs,
    stats: {
      totalParcels: parcels.length,
      inTransit: parcels.filter((p) => p.mappedOrderStatus === 'SENT_TO_COURIER').length,
      delivered: parcels.filter((p) => p.mappedOrderStatus === 'DELIVERED').length,
      returned: parcels.filter((p) => p.mappedOrderStatus === 'RETURN').length,
      alertsSent: notificationLogs.filter((n) => n.status === 'SENT' || n.status === 'SIMULATED').length,
    },
  };
}
