import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type {
  MerchantBrandingConfig,
  MerchantPayoutRequest,
  MerchantPaySyncConfig,
  MerchantSettlementWallet,
  MerchantWalletLedgerEntry,
  MfsChannel,
  MfsChannelNumberConfig,
  MfsPaymentSession,
  PaymentPurpose,
  PaymentRoutingMode,
  PaymentsPersistenceSnapshot,
  PublicMerchantPaymentConfig,
  PublicMfsChannelOption,
  SuperAdminPoolConfig,
  WebhookAuditRecord,
} from './types';

const DATA_FILE_PATH = join(process.cwd(), '.data', 'payments-mfs-store.json');
const SESSION_TTL_SECONDS = 600; // 10 minutes
const MAX_TIMESTAMP_DRIFT_SECONDS = 300; // ±5 minutes replay window
const MAX_WEBHOOK_LOGS = 200;
const MAX_LEDGER_ENTRIES = 150;
const MAX_SESSIONS_STORED = 800;

export const ALLOWED_MFS_CHANNELS: readonly MfsChannel[] = [
  'BKASH',
  'NAGAD',
  'ROCKET',
  'UPAY',
  'BANGLA_QR',
] as const;

export const CHANNEL_META: Record<MfsChannel, { labelEn: string; labelBn: string }> = {
  BKASH: { labelEn: 'bKash', labelBn: 'বিকাশ' },
  NAGAD: { labelEn: 'Nagad', labelBn: 'নগদ' },
  ROCKET: { labelEn: 'Rocket', labelBn: 'রকেট' },
  UPAY: { labelEn: 'Upay', labelBn: 'উপায়' },
  BANGLA_QR: { labelEn: 'Bangla QR', labelBn: 'বাংলা QR' },
};

/**
 * Strict Bangladesh MFS SMS Sender Allowlist.
 * Only messages originating from official MFS operator shortcodes/IDs are accepted by the PaySync webhook.
 */
const ALLOWED_SMS_SENDERS: Record<string, MfsChannel> = {
  bkash: 'BKASH',
  '16247': 'BKASH',
  nagad: 'NAGAD',
  '16167': 'NAGAD',
  '16216': 'ROCKET',
  rocket: 'ROCKET',
  dbbl: 'ROCKET',
  upay: 'UPAY',
  '16268': 'UPAY',
  bangla_qr: 'BANGLA_QR',
  banglaqr: 'BANGLA_QR',
  'bangla qr': 'BANGLA_QR',
};

function nowIso(): string {
  return new Date().toISOString();
}

function generateSecret(prefix = 'ps_sec'): string {
  return `${prefix}_${randomBytes(24).toString('hex')}`;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(5).toString('hex')}`;
}

function defaultChannels(seedActive = false): Record<MfsChannel, MfsChannelNumberConfig> {
  return {
    BKASH: {
      enabled: seedActive,
      accountNumber: seedActive ? '01700987654' : '',
      accountType: 'PERSONAL',
      accountLabel: seedActive ? 'Ecomsentrix Central bKash' : '',
    },
    NAGAD: {
      enabled: seedActive,
      accountNumber: seedActive ? '01800987654' : '',
      accountType: 'PERSONAL',
      accountLabel: seedActive ? 'Ecomsentrix Central Nagad' : '',
    },
    ROCKET: {
      enabled: seedActive,
      accountNumber: seedActive ? '017009876549' : '',
      accountType: 'PERSONAL',
      accountLabel: seedActive ? 'Ecomsentrix Central Rocket' : '',
    },
    UPAY: {
      enabled: seedActive,
      accountNumber: seedActive ? '01900987654' : '',
      accountType: 'PERSONAL',
      accountLabel: seedActive ? 'Ecomsentrix Central Upay' : '',
    },
    BANGLA_QR: {
      enabled: seedActive,
      accountNumber: seedActive ? '01700987654' : '',
      accountType: 'BANGLA_QR',
      accountLabel: seedActive ? 'Ecomsentrix Central Bangla QR' : '',
      qrPayload: seedActive
        ? '00020101021129370016A00000072701130008017009876545204541153030505802BD5918Ecomsentrix PaySync6005Dhaka6304B1A4'
        : '',
      qrImageUrl: '',
    },
  };
}

function createInitialSnapshot(): PaymentsPersistenceSnapshot {
  const ts = nowIso();
  const masterSecret =
    (typeof process !== 'undefined' && process.env?.['PAYSYNC_MASTER_SECRET']?.trim()) ||
    generateSecret('ps_central');

  return {
    version: 1,
    superAdminPool: {
      enabled: true,
      platformFeePercent: 1.5,
      minPayoutBdt: 500,
      settlementScheduleNote: 'Same-day MFS or Next-Business-Day Bank settlement via Super Admin PaySync Pool.',
      channels: defaultChannels(true),
      centralPairingSecret: masterSecret,
      centralPairedAt: ts,
      centralDeviceLabel: 'Ecomsentrix Central PaySync Hub #01',
      centralLastHeartbeatAt: ts,
      updatedAt: ts,
    },
    merchants: {},
    sessions: {},
    usedTrxLocks: {},
    wallets: {},
    payoutRequests: [],
    webhookLogs: [],
    processedIdempotencyKeys: {},
  };
}

let storeState: PaymentsPersistenceSnapshot | null = null;

function ensureStoreLoaded(): PaymentsPersistenceSnapshot {
  if (storeState) return storeState;
  try {
    if (existsSync(DATA_FILE_PATH)) {
      const raw = readFileSync(DATA_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PaymentsPersistenceSnapshot>;
      const initial = createInitialSnapshot();
      storeState = {
        version: 1,
        superAdminPool: {
          ...initial.superAdminPool,
          ...(parsed.superAdminPool || {}),
          channels: {
            ...initial.superAdminPool.channels,
            ...(parsed.superAdminPool?.channels || {}),
          },
        },
        merchants: parsed.merchants || {},
        sessions: parsed.sessions || {},
        usedTrxLocks: parsed.usedTrxLocks || {},
        wallets: parsed.wallets || {},
        payoutRequests: Array.isArray(parsed.payoutRequests) ? parsed.payoutRequests : [],
        webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
        processedIdempotencyKeys: parsed.processedIdempotencyKeys || {},
      };
      // Auto-upgrade legacy persisted snapshots where Central Pool BANGLA_QR was unconfigured
      const existingBqr = storeState.superAdminPool.channels.BANGLA_QR;
      if (
        !existingBqr ||
        (!existingBqr.enabled && !existingBqr.accountNumber?.trim() && !existingBqr.qrPayload?.trim())
      ) {
        storeState.superAdminPool.channels.BANGLA_QR = { ...initial.superAdminPool.channels.BANGLA_QR };
        persistStore();
      }
      return storeState;
    }
  } catch (err) {
    console.warn('[PaySync] Could not read persisted payment store, initializing fresh snapshot:', err);
  }
  storeState = createInitialSnapshot();
  persistStore();
  return storeState;
}

function persistStore(): void {
  if (!storeState) return;
  try {
    // Prune oldest sessions if above cap
    const sessionKeys = Object.keys(storeState.sessions);
    if (sessionKeys.length > MAX_SESSIONS_STORED) {
      const sorted = sessionKeys.sort((a, b) =>
        storeState!.sessions[a].createdAt.localeCompare(storeState!.sessions[b].createdAt),
      );
      const dropCount = sessionKeys.length - MAX_SESSIONS_STORED;
      for (let i = 0; i < dropCount; i++) {
        delete storeState.sessions[sorted[i]];
      }
    }
    // Prune webhook logs
    if (storeState.webhookLogs.length > MAX_WEBHOOK_LOGS) {
      storeState.webhookLogs = storeState.webhookLogs.slice(0, MAX_WEBHOOK_LOGS);
    }

    mkdirSync(dirname(DATA_FILE_PATH), { recursive: true });
    const tmpPath = `${DATA_FILE_PATH}.${process.pid}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(storeState, null, 2), 'utf-8');
    renameSync(tmpPath, DATA_FILE_PATH);
  } catch (err) {
    console.error('[PaySync] Failed to persist payment store:', err);
  }
}

export function sanitizeTenantId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 80);
}

/**
 * Normalizes Bangladesh MFS account numbers.
 * - Accepts 01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX
 * - For ROCKET: accepts both 11-digit mobile and 12-digit Rocket A/C (with trailing check digit)
 *   and normalizes to the canonical 11-digit base for cross-matching with 16216 SMS logs.
 */
export function normalizeMfsPhone(
  raw: string,
  channel: MfsChannel,
): { valid: boolean; display: string; normalized: string; error?: string } {
  const digits = String(raw || '').replace(/\D/g, '');
  let cleaned = digits;
  if (cleaned.startsWith('8801') && (cleaned.length === 13 || cleaned.length === 14)) {
    cleaned = cleaned.slice(2);
  }

  if (channel === 'BANGLA_QR') {
    if (!cleaned) {
      return { valid: true, display: '', normalized: '' };
    }
    if (/^01[3-9]\d{8}$/.test(cleaned)) {
      return { valid: true, display: cleaned, normalized: cleaned };
    }
    return {
      valid: false,
      display: cleaned,
      normalized: cleaned,
      error: 'Enter a valid 11-digit mobile number (01XXXXXXXXX) or leave blank for Bangla QR.',
    };
  }

  if (channel === 'ROCKET') {
    if (/^01[3-9]\d{8}$/.test(cleaned)) {
      return { valid: true, display: cleaned, normalized: cleaned };
    }
    if (/^01[3-9]\d{9}$/.test(cleaned)) {
      return { valid: true, display: cleaned, normalized: cleaned.slice(0, 11) };
    }
    return {
      valid: false,
      display: cleaned,
      normalized: cleaned,
      error: 'Enter a valid 11 or 12-digit Rocket account number starting with 01.',
    };
  }

  if (/^01[3-9]\d{8}$/.test(cleaned)) {
    return { valid: true, display: cleaned, normalized: cleaned };
  }
  return {
    valid: false,
    display: cleaned,
    normalized: cleaned,
    error: `Enter a valid 11-digit ${CHANNEL_META[channel].labelEn} number (e.g. 017XXXXXXXX).`,
  };
}

export function maskAccountNumber(account: string): string {
  const digits = String(account || '').replace(/\s+/g, '');
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}

export function canonicalizeTrxId(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

export function isValidChannel(val: unknown): val is MfsChannel {
  return typeof val === 'string' && (ALLOWED_MFS_CHANNELS as readonly string[]).includes(val);
}

export function isDemoTenant(tenantId: string): boolean {
  const t = tenantId.toLowerCase();
  return t === 'store_demo_dhaka' || t.startsWith('demo_');
}

export function isTenantSandboxEnabled(tenantId: string): boolean {
  const cleanId = sanitizeTenantId(tenantId);
  if (isDemoTenant(cleanId)) return true;
  const state = ensureStoreLoaded();
  return Boolean(state.merchants[cleanId]?.sandboxMode);
}

export function getOrCreateMerchantConfig(
  tenantId: string,
  brandingHints?: Partial<MerchantBrandingConfig>,
): MerchantPaySyncConfig {
  const state = ensureStoreLoaded();
  const cleanId = sanitizeTenantId(tenantId);
  let cfg = state.merchants[cleanId];
  if (!cfg) {
    const ts = nowIso();
    cfg = {
      tenantId: cleanId,
      routingPreference: 'AUTO_FALLBACK',
      branding: {
        storeName: brandingHints?.storeName?.trim() || (cleanId === 'store_demo_dhaka' ? 'Dhaka Urban Couture' : cleanId),
        logoUrl: brandingHints?.logoUrl?.trim() || '',
        websiteUrl: brandingHints?.websiteUrl?.trim() || `${cleanId}.ecomsentrix.com`,
        supportHotline: brandingHints?.supportHotline?.trim() || '01700-000000',
        supportWhatsApp: brandingHints?.supportWhatsApp?.trim() || '01700000000',
        verifiedBadge: true,
      },
      channels: defaultChannels(false),
      devicePairingSecret: generateSecret('ps_m'),
      devicePairedAt: null,
      deviceLabel: null,
      lastHeartbeatAt: null,
      autoSyncToLedger: true,
      sandboxMode: false,
      updatedAt: ts,
    };
    state.merchants[cleanId] = cfg;
    persistStore();
  } else if (brandingHints) {
    // Only fill missing branding fields lazily from storefront metadata if merchant hasn't customized them
    let changed = false;
    if (!cfg.branding.logoUrl && brandingHints.logoUrl) {
      cfg.branding.logoUrl = brandingHints.logoUrl.trim();
      changed = true;
    }
    if (cfg.branding.storeName === cleanId && brandingHints.storeName?.trim()) {
      cfg.branding.storeName = brandingHints.storeName.trim();
      changed = true;
    }
    if (changed) {
      cfg.updatedAt = nowIso();
      persistStore();
    }
  }
  return cfg;
}

export function getOrCreateWallet(tenantId: string): MerchantSettlementWallet {
  const state = ensureStoreLoaded();
  const cleanId = sanitizeTenantId(tenantId);
  let wallet = state.wallets[cleanId];
  if (!wallet) {
    wallet = {
      tenantId: cleanId,
      availableBalanceBdt: 0,
      pendingPayoutBdt: 0,
      totalGrossCollectedBdt: 0,
      totalPlatformFeeBdt: 0,
      totalNetCreditedBdt: 0,
      totalSettledOutBdt: 0,
      updatedAt: nowIso(),
      ledger: [],
    };
    state.wallets[cleanId] = wallet;
    persistStore();
  }
  return wallet;
}

function isChannelConfigured(cfg: MfsChannelNumberConfig | undefined, channel: MfsChannel): boolean {
  if (!cfg || !cfg.enabled) return false;
  if (channel === 'BANGLA_QR') {
    return Boolean((cfg.qrPayload && cfg.qrPayload.trim()) || (cfg.qrImageUrl && cfg.qrImageUrl.trim()) || cfg.accountNumber.trim());
  }
  const normalized = normalizeMfsPhone(cfg.accountNumber, channel);
  return normalized.valid && Boolean(normalized.normalized);
}

/**
 * Resolves the effective Dual-Mode routing for a single channel:
 * - Mode A (`DIRECT_MERCHANT`): Store Admin configured & enabled their own number (and preference is not PLATFORM_POOL_ONLY)
 * - Mode B (`PLATFORM_POOL`): Seamless automatic fallback to Super Admin Central PaySync Pool (if enabled and preference is not DIRECT_ONLY)
 */
export function resolveChannelRoute(
  tenantId: string,
  channel: MfsChannel,
): {
  available: boolean;
  routingMode: PaymentRoutingMode;
  config: MfsChannelNumberConfig | null;
} {
  const state = ensureStoreLoaded();
  const merchant = getOrCreateMerchantConfig(tenantId);
  const pool = state.superAdminPool;

  const merchantCh = merchant.channels[channel];
  const poolCh = pool.channels[channel];

  if (merchant.routingPreference !== 'PLATFORM_POOL_ONLY' && isChannelConfigured(merchantCh, channel)) {
    return {
      available: true,
      routingMode: 'DIRECT_MERCHANT',
      config: merchantCh,
    };
  }

  if (
    merchant.routingPreference !== 'DIRECT_ONLY' &&
    pool.enabled &&
    isChannelConfigured(poolCh, channel)
  ) {
    return {
      available: true,
      routingMode: 'PLATFORM_POOL',
      config: poolCh,
    };
  }

  return {
    available: false,
    routingMode: 'PLATFORM_POOL',
    config: null,
  };
}

/**
 * Returns public, zero-secret checkout configuration for a storefront tenant.
 * Automatically merges Mode A Direct Merchant numbers with Mode B Platform Pool Fallback.
 */
export function getPublicMerchantPaymentConfig(
  tenantId: string,
  brandingHints?: Partial<MerchantBrandingConfig>,
): PublicMerchantPaymentConfig {
  const cleanId = sanitizeTenantId(tenantId);
  const merchant = getOrCreateMerchantConfig(cleanId, brandingHints);

  const channels: PublicMfsChannelOption[] = [];
  let directCount = 0;
  let poolCount = 0;

  for (const ch of ALLOWED_MFS_CHANNELS) {
    const resolved = resolveChannelRoute(cleanId, ch);
    if (!resolved.available || !resolved.config) continue;
    if (resolved.routingMode === 'DIRECT_MERCHANT') directCount++;
    else poolCount++;

    channels.push({
      channel: ch,
      labelEn: CHANNEL_META[ch].labelEn,
      labelBn: CHANNEL_META[ch].labelBn,
      accountType: resolved.config.accountType,
      routingMode: resolved.routingMode,
      receiverAccountMasked: maskAccountNumber(resolved.config.accountNumber),
      qrPayload: ch === 'BANGLA_QR' ? resolved.config.qrPayload || '' : undefined,
      qrImageUrl: ch === 'BANGLA_QR' ? resolved.config.qrImageUrl || '' : undefined,
    });
  }

  const activeMode: PaymentRoutingMode | 'HYBRID' =
    directCount > 0 && poolCount > 0
      ? 'HYBRID'
      : directCount > 0
        ? 'DIRECT_MERCHANT'
        : 'PLATFORM_POOL';

  return {
    tenantId: cleanId,
    enabled: channels.length > 0,
    activeMode,
    isDemoSandbox: isTenantSandboxEnabled(cleanId),
    branding: {
      storeName:
        brandingHints?.storeName?.trim() ||
        (merchant.branding.storeName !== cleanId ? merchant.branding.storeName : cleanId),
      logoUrl: brandingHints?.logoUrl?.trim() || merchant.branding.logoUrl,
      websiteUrl: brandingHints?.websiteUrl?.trim() || merchant.branding.websiteUrl,
      supportHotline:
        brandingHints?.supportHotline?.trim() ||
        (merchant.branding.supportHotline !== '01700-000000' ? merchant.branding.supportHotline : '01700-000000'),
      supportWhatsApp: brandingHints?.supportWhatsApp?.trim() || merchant.branding.supportWhatsApp,
      verifiedBadge: merchant.branding.verifiedBadge,
    },
    channels,
    sessionTtlSeconds: SESSION_TTL_SECONDS,
  };
}

function expireSessionIfNeeded(session: MfsPaymentSession): MfsPaymentSession {
  if (
    (session.status === 'PENDING' || session.status === 'VERIFYING') &&
    Date.now() > new Date(session.expiresAt).getTime()
  ) {
    session.status = 'EXPIRED';
    session.updatedAt = nowIso();
    persistStore();
  }
  return session;
}

export function createPaymentSession(params: {
  tenantId: string;
  channel: MfsChannel;
  amount: number;
  senderPhone: string;
  customerName?: string;
  invoiceNumber?: string;
  orderId?: string | null;
  purpose?: PaymentPurpose;
  brandingHints?: Partial<MerchantBrandingConfig>;
}): { ok: true; session: MfsPaymentSession } | { ok: false; status: number; error: string } {
  const state = ensureStoreLoaded();
  const cleanTenant = sanitizeTenantId(params.tenantId);
  if (!cleanTenant) {
    return { ok: false, status: 400, error: 'Valid tenantId is required.' };
  }
  if (!isValidChannel(params.channel)) {
    return { ok: false, status: 400, error: 'Unsupported MFS channel.' };
  }

  const amount = Math.round(Number(params.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 1 || amount > 500000) {
    return { ok: false, status: 400, error: 'Payment amount must be between ৳1 and ৳500,000.' };
  }

  const phoneCheck = normalizeMfsPhone(params.senderPhone, params.channel);
  if (!phoneCheck.valid) {
    return { ok: false, status: 400, error: phoneCheck.error || 'Invalid sender mobile number.' };
  }

  getOrCreateMerchantConfig(cleanTenant, params.brandingHints);
  const route = resolveChannelRoute(cleanTenant, params.channel);
  if (!route.available || !route.config) {
    return {
      ok: false,
      status: 409,
      error: `${CHANNEL_META[params.channel].labelEn} payment channel is currently unavailable for this store.`,
    };
  }

  const ts = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const referenceCode = String(randomInt(100000, 999999));
  const invoiceNumber =
    typeof params.invoiceNumber === 'string' && params.invoiceNumber.trim()
      ? params.invoiceNumber.trim().slice(0, 48)
      : `INV-${randomInt(1000000, 9999999)}`;

  const feeRate =
    route.routingMode === 'PLATFORM_POOL' ? Math.max(0, state.superAdminPool.platformFeePercent) : 0;
  const platformFeeBdt = Math.round(((amount * feeRate) / 100) * 100) / 100;
  const netMerchantCreditBdt = Math.max(0, Math.round((amount - platformFeeBdt) * 100) / 100);

  const session: MfsPaymentSession = {
    id: generateId('psess'),
    tenantId: cleanTenant,
    invoiceNumber,
    orderId: params.orderId ? String(params.orderId).trim().slice(0, 80) : null,
    purpose: params.purpose || 'ORDER_FULL',
    channel: params.channel,
    routingMode: route.routingMode,
    amount,
    currency: 'BDT',
    receiverAccount: route.config.accountNumber.trim(),
    receiverAccountType: route.config.accountType,
    qrPayload:
      params.channel === 'BANGLA_QR'
        ? route.config.qrPayload?.trim() ||
          `BANGLAQR://PAY?ACC=${encodeURIComponent(route.config.accountNumber)}&AMT=${amount}&REF=${referenceCode}`
        : null,
    qrImageUrl: params.channel === 'BANGLA_QR' ? route.config.qrImageUrl?.trim() || null : null,
    senderPhoneDisplay: phoneCheck.display,
    senderPhoneNormalized: phoneCheck.normalized,
    customerName: String(params.customerName || '').trim().slice(0, 80),
    referenceCode,
    status: 'PENDING',
    verifiedTrxId: null,
    manualTrxId: null,
    verifiedBy: null,
    verifiedAt: null,
    platformFeeBdt,
    netMerchantCreditBdt,
    walletCredited: false,
    ledgerSyncedAt: null,
    rawSmsSnippet: null,
    createdAt: ts,
    expiresAt,
    updatedAt: ts,
  };

  state.sessions[session.id] = session;
  persistStore();
  return { ok: true, session };
}

export function getPaymentSession(sessionId: string): MfsPaymentSession | null {
  const state = ensureStoreLoaded();
  const s = state.sessions[sessionId];
  if (!s) return null;
  return expireSessionIfNeeded(s);
}

export function cancelPaymentSession(
  sessionId: string,
): { ok: true; session: MfsPaymentSession } | { ok: false; status: number; error: string } {
  const session = getPaymentSession(sessionId);
  if (!session) return { ok: false, status: 404, error: 'Payment session not found.' };
  if (session.status === 'VERIFIED') {
    return { ok: false, status: 409, error: 'Cannot cancel an already verified payment session.' };
  }
  session.status = 'CANCELLED';
  session.updatedAt = nowIso();
  persistStore();
  return { ok: true, session };
}

export function attachOrderToSession(
  sessionId: string,
  orderId: string,
): { ok: true; session: MfsPaymentSession } | { ok: false; status: number; error: string } {
  const session = getPaymentSession(sessionId);
  if (!session) return { ok: false, status: 404, error: 'Payment session not found.' };
  session.orderId = String(orderId || '').trim().slice(0, 80) || session.orderId;
  session.updatedAt = nowIso();
  persistStore();
  return { ok: true, session };
}

function creditMerchantWalletForSession(session: MfsPaymentSession): void {
  if (session.walletCredited || session.routingMode !== 'PLATFORM_POOL') return;
  const wallet = getOrCreateWallet(session.tenantId);
  const ts = nowIso();

  wallet.availableBalanceBdt =
    Math.round((wallet.availableBalanceBdt + session.netMerchantCreditBdt) * 100) / 100;
  wallet.totalGrossCollectedBdt =
    Math.round((wallet.totalGrossCollectedBdt + session.amount) * 100) / 100;
  wallet.totalPlatformFeeBdt =
    Math.round((wallet.totalPlatformFeeBdt + session.platformFeeBdt) * 100) / 100;
  wallet.totalNetCreditedBdt =
    Math.round((wallet.totalNetCreditedBdt + session.netMerchantCreditBdt) * 100) / 100;
  wallet.updatedAt = ts;

  const entry: MerchantWalletLedgerEntry = {
    id: generateId('wled'),
    tenantId: session.tenantId,
    type: 'PAYMENT_CREDIT',
    amountBdt: session.netMerchantCreditBdt,
    balanceAfterBdt: wallet.availableBalanceBdt,
    sessionId: session.id,
    payoutId: null,
    trxId: session.verifiedTrxId,
    note: `${CHANNEL_META[session.channel].labelEn} Pool Payment ৳${session.amount} (Fee ৳${session.platformFeeBdt}) • Inv ${session.invoiceNumber}`,
    createdAt: ts,
  };
  wallet.ledger.unshift(entry);
  if (wallet.ledger.length > MAX_LEDGER_ENTRIES) {
    wallet.ledger = wallet.ledger.slice(0, MAX_LEDGER_ENTRIES);
  }
  session.walletCredited = true;
}

/**
 * Atomic single-use Duplicate TrxID Lock + Session verification helper.
 */
function finalizeSessionVerification(params: {
  session: MfsPaymentSession;
  trxId: string;
  verifiedBy: MfsPaymentSession['verifiedBy'];
  rawSmsSnippet?: string | null;
}): { ok: true; session: MfsPaymentSession } | { ok: false; code: 'DUPLICATE_TRX_LOCKED'; error: string } {
  const state = ensureStoreLoaded();
  const canonicalTrx = canonicalizeTrxId(params.trxId);
  const existingLock = state.usedTrxLocks[canonicalTrx];

  if (existingLock && existingLock.sessionId !== params.session.id) {
    return {
      ok: false,
      code: 'DUPLICATE_TRX_LOCKED',
      error: `Transaction ID ${canonicalTrx} has already been used on another order and is permanently locked.`,
    };
  }

  const ts = nowIso();
  state.usedTrxLocks[canonicalTrx] = {
    trxId: canonicalTrx,
    channel: params.session.channel,
    sessionId: params.session.id,
    tenantId: params.session.tenantId,
    amount: params.session.amount,
    lockedAt: ts,
  };

  params.session.status = 'VERIFIED';
  params.session.verifiedTrxId = canonicalTrx;
  params.session.verifiedBy = params.verifiedBy;
  params.session.verifiedAt = ts;
  params.session.updatedAt = ts;
  if (params.rawSmsSnippet) {
    params.session.rawSmsSnippet = params.rawSmsSnippet.slice(0, 260);
  }

  creditMerchantWalletForSession(params.session);
  persistStore();
  return { ok: true, session: params.session };
}

/**
 * Customer submits manual TrxID fallback (checks Duplicate TrxID Lock immediately).
 * If an unmatched verified SMS webhook with that exact TrxID & amount already arrived earlier,
 * it auto-verifies immediately! Otherwise moves session to `MANUAL_REVIEW` for 1-click approval.
 */
export function submitManualTrxId(
  sessionId: string,
  rawTrxId: string,
): { ok: true; session: MfsPaymentSession; autoMatched: boolean } | { ok: false; status: number; error: string } {
  const state = ensureStoreLoaded();
  const session = getPaymentSession(sessionId);
  if (!session) return { ok: false, status: 404, error: 'Payment session not found.' };
  if (session.status === 'VERIFIED') {
    return { ok: true, session, autoMatched: true };
  }
  if (session.status === 'CANCELLED' || session.status === 'EXPIRED') {
    return { ok: false, status: 409, error: `Session is ${session.status.toLowerCase()}. Please start a new payment.` };
  }

  const trxId = canonicalizeTrxId(rawTrxId);
  if (trxId.length < 6) {
    return { ok: false, status: 400, error: 'Transaction ID must be at least 6 alphanumeric characters.' };
  }

  // Duplicate TrxID Lock check BEFORE allowing submission
  const existingLock = state.usedTrxLocks[trxId];
  if (existingLock && existingLock.sessionId !== session.id) {
    return {
      ok: false,
      status: 409,
      error: `Duplicate TrxID Lock: ${trxId} was already used for another payment.`,
    };
  }

  // Check if an unmatched webhook for this exact TrxID & amount already arrived
  const matchingUnmatchedLog = state.webhookLogs.find(
    (log) =>
      log.outcome === 'UNMATCHED' &&
      log.parsedTrxId === trxId &&
      log.channel === session.channel &&
      log.parsedAmount !== null &&
      Math.abs(log.parsedAmount - session.amount) < 0.01,
  );

  session.manualTrxId = trxId;
  if (matchingUnmatchedLog) {
    const finalized = finalizeSessionVerification({
      session,
      trxId,
      verifiedBy: 'PAYSYNC_WEBHOOK',
      rawSmsSnippet: matchingUnmatchedLog.detail,
    });
    if (!finalized.ok) {
      return { ok: false, status: 409, error: finalized.error };
    }
    matchingUnmatchedLog.outcome = 'VERIFIED';
    matchingUnmatchedLog.matchedSessionId = session.id;
    persistStore();
    return { ok: true, session: finalized.session, autoMatched: true };
  }

  session.status = 'MANUAL_REVIEW';
  session.updatedAt = nowIso();
  persistStore();
  return { ok: true, session, autoMatched: false };
}

/**
 * Parses official Bangladesh MFS incoming SMS text for bKash, Nagad, Rocket (16216), Upay, Bangla QR.
 */
export function parseBangladeshMfsSms(
  rawSms: string,
  channel: MfsChannel,
): {
  amount: number | null;
  senderPhoneNormalized: string | null;
  trxId: string | null;
  referenceCode: string | null;
} {
  const text = String(rawSms || '').trim();
  if (!text) {
    return { amount: null, senderPhoneNormalized: null, trxId: null, referenceCode: null };
  }

  // Extract BDT amount: "Tk 2,500.00", "Tk2500", "BDT 2,500", "Amount: Tk 1200.00"
  const amtMatch = text.match(/(?:Tk\.?|BDT|Amount[:\s]*Tk\.?)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, '')) : null;

  // Extract TrxID / TxnID / TransID
  const trxMatch = text.match(/(?:TrxID|TxnID|TxnId|TransID|Transaction\s*ID)[:\s#-]*([A-Za-z0-9_-]{6,32})/i);
  const trxId = trxMatch ? canonicalizeTrxId(trxMatch[1]) : null;

  // Extract 6-digit Reference code: "Ref 482910", "Reference: 482910"
  const refMatch = text.match(/(?:Ref(?:erence)?|Note)[:\s#-]*(\d{6})/i);
  const referenceCode = refMatch ? refMatch[1] : null;

  // Extract BD sender phone (supports 11-digit & 12-digit Rocket A/C)
  const phoneMatch = text.match(/(?:from|Sender|A\/C)[:\s]*(?:\+?88)?(01[3-9]\d{8,9})/i) ||
    text.match(/(?:\+?88)?(01[3-9]\d{8,9})/);
  let senderPhoneNormalized: string | null = null;
  if (phoneMatch) {
    const check = normalizeMfsPhone(phoneMatch[1], channel);
    if (check.valid && check.normalized) {
      senderPhoneNormalized = check.normalized;
    }
  }

  return {
    amount: amount !== null && Number.isFinite(amount) ? Math.round(amount * 100) / 100 : null,
    senderPhoneNormalized,
    trxId,
    referenceCode,
  };
}

export function computePaySyncHmac(secret: string, timestamp: string, rawBody: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
}

function timingSafeHexCompare(expectedHex: string, receivedHex: string): boolean {
  const cleanReceived = receivedHex.trim().replace(/^sha256=/i, '').toLowerCase();
  const cleanExpected = expectedHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanReceived) || !/^[0-9a-f]{64}$/.test(cleanExpected)) {
    return false;
  }
  const bufA = Buffer.from(cleanExpected, 'hex');
  const bufB = Buffer.from(cleanReceived, 'hex');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function timingSafeStringCompare(expected: string, received: string): boolean {
  const a = Buffer.from(String(expected || ''), 'utf-8');
  const b = Buffer.from(String(received || ''), 'utf-8');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function appendWebhookAudit(record: WebhookAuditRecord): void {
  const state = ensureStoreLoaded();
  state.webhookLogs.unshift(record);
  if (state.webhookLogs.length > MAX_WEBHOOK_LOGS) {
    state.webhookLogs = state.webhookLogs.slice(0, MAX_WEBHOOK_LOGS);
  }
  persistStore();
}

export interface ProcessWebhookInput {
  rawBody: string;
  signatureHeader: string;
  timestampHeader: string;
  idempotencyKey: string | null;
  tenantIdHeader: string | null;
  body: {
    sender?: string;
    smsBody?: string;
    channel?: string;
    amount?: number;
    senderPhone?: string;
    trxId?: string;
    referenceCode?: string;
    receiverAccount?: string;
    tenantId?: string;
    deviceLabel?: string;
  };
  simulated?: boolean;
}

export interface ProcessWebhookResult {
  ok: boolean;
  status: number;
  outcome: WebhookAuditRecord['outcome'];
  matched: boolean;
  sessionId: string | null;
  session?: MfsPaymentSession;
  error?: string;
}

/**
 * Hardened PaySync MFS SMS Webhook Engine:
 * 1. ±5 min Timestamp Replay Guard
 * 2. HMAC-SHA256 `timingSafeEqual` verification against Merchant Secret (Mode A) or Central Pool Secret (Mode B)
 * 3. Strict Sender Allowlist (`bKash`, `NAGAD`, `16216`, `Upay`, `BANGLA_QR`)
 * 4. `X-Idempotency-Key` Deduplication
 * 5. Rocket 12-digit -> 11-digit Normalization & Exact Amount + Reference/Phone Session Matching
 * 6. Atomic Single-Use Duplicate TrxID Lock + Automatic Merchant Settlement Wallet Credit
 */
export function processHardenedMfsWebhook(input: ProcessWebhookInput): ProcessWebhookResult {
  const state = ensureStoreLoaded();
  const tsNow = nowIso();
  const tenantIdCandidate = sanitizeTenantId(input.tenantIdHeader || input.body.tenantId || '');

  // 1. Validate timestamp (±5 min window)
  const parsedTs = Number(input.timestampHeader);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(parsedTs) || Math.abs(nowSec - parsedTs) > MAX_TIMESTAMP_DRIFT_SECONDS) {
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: input.idempotencyKey,
      receivedAt: tsNow,
      routingScope: tenantIdCandidate ? 'DIRECT_MERCHANT' : 'PLATFORM_POOL',
      tenantId: tenantIdCandidate || null,
      senderHeader: String(input.body.sender || ''),
      channel: null,
      parsedAmount: null,
      parsedSenderPhone: null,
      parsedTrxId: null,
      parsedReferenceCode: null,
      matchedSessionId: null,
      outcome: 'REJECTED_TIMESTAMP',
      detail: 'Timestamp missing or outside ±5 minute replay window.',
      simulated: Boolean(input.simulated),
    });
    return {
      ok: false,
      status: 401,
      outcome: 'REJECTED_TIMESTAMP',
      matched: false,
      sessionId: null,
      error: 'Webhook timestamp missing or expired (±5 minute window).',
    };
  }

  // 2. Verify HMAC-SHA256 using timingSafeEqual
  let verifiedScope: PaymentRoutingMode | null = null;
  let verifiedTenantId: string | null = null;

  if (tenantIdCandidate && state.merchants[tenantIdCandidate]) {
    const merchantSecret = state.merchants[tenantIdCandidate].devicePairingSecret;
    const expectedMerchantSig = computePaySyncHmac(merchantSecret, input.timestampHeader, input.rawBody);
    if (timingSafeHexCompare(expectedMerchantSig, input.signatureHeader)) {
      verifiedScope = 'DIRECT_MERCHANT';
      verifiedTenantId = tenantIdCandidate;
      state.merchants[tenantIdCandidate].lastHeartbeatAt = tsNow;
      if (!state.merchants[tenantIdCandidate].devicePairedAt) {
        state.merchants[tenantIdCandidate].devicePairedAt = tsNow;
      }
      if (input.body.deviceLabel) {
        state.merchants[tenantIdCandidate].deviceLabel = String(input.body.deviceLabel).slice(0, 64);
      }
    }
  }

  if (!verifiedScope) {
    const centralSecret = state.superAdminPool.centralPairingSecret;
    const expectedCentralSig = computePaySyncHmac(centralSecret, input.timestampHeader, input.rawBody);
    if (timingSafeHexCompare(expectedCentralSig, input.signatureHeader)) {
      verifiedScope = 'PLATFORM_POOL';
      verifiedTenantId = tenantIdCandidate || null;
      state.superAdminPool.centralLastHeartbeatAt = tsNow;
    }
  }

  if (!verifiedScope) {
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: input.idempotencyKey,
      receivedAt: tsNow,
      routingScope: tenantIdCandidate ? 'DIRECT_MERCHANT' : 'PLATFORM_POOL',
      tenantId: tenantIdCandidate || null,
      senderHeader: String(input.body.sender || ''),
      channel: null,
      parsedAmount: null,
      parsedSenderPhone: null,
      parsedTrxId: null,
      parsedReferenceCode: null,
      matchedSessionId: null,
      outcome: 'REJECTED_HMAC',
      detail: 'HMAC-SHA256 signature verification failed.',
      simulated: Boolean(input.simulated),
    });
    return {
      ok: false,
      status: 401,
      outcome: 'REJECTED_HMAC',
      matched: false,
      sessionId: null,
      error: 'Invalid HMAC-SHA256 signature.',
    };
  }

  // 3. Idempotency check
  const idempKey = input.idempotencyKey?.trim().slice(0, 120) || null;
  if (idempKey && state.processedIdempotencyKeys[idempKey]) {
    const prev = state.processedIdempotencyKeys[idempKey];
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: idempKey,
      receivedAt: tsNow,
      routingScope: verifiedScope,
      tenantId: verifiedTenantId,
      senderHeader: String(input.body.sender || ''),
      channel: null,
      parsedAmount: null,
      parsedSenderPhone: null,
      parsedTrxId: null,
      parsedReferenceCode: null,
      matchedSessionId: prev.sessionId,
      outcome: 'DUPLICATE_IDEMPOTENCY',
      detail: `Duplicate X-Idempotency-Key (${idempKey}) safely ignored.`,
      simulated: Boolean(input.simulated),
    });
    return {
      ok: true,
      status: 200,
      outcome: 'DUPLICATE_IDEMPOTENCY',
      matched: Boolean(prev.sessionId),
      sessionId: prev.sessionId,
      session: prev.sessionId ? state.sessions[prev.sessionId] : undefined,
    };
  }

  // 4. Strict SMS Sender Allowlist validation
  const rawSender = String(input.body.sender || '').trim();
  const mappedChannel = ALLOWED_SMS_SENDERS[rawSender.toLowerCase()];
  const explicitChannel = isValidChannel(input.body.channel) ? input.body.channel : null;
  const channel: MfsChannel | null = mappedChannel || (rawSender === '' ? null : null);

  if (!channel || (explicitChannel && explicitChannel !== channel)) {
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: idempKey,
      receivedAt: tsNow,
      routingScope: verifiedScope,
      tenantId: verifiedTenantId,
      senderHeader: rawSender,
      channel: explicitChannel,
      parsedAmount: null,
      parsedSenderPhone: null,
      parsedTrxId: null,
      parsedReferenceCode: null,
      matchedSessionId: null,
      outcome: 'REJECTED_SENDER',
      detail: `Sender "${rawSender || 'EMPTY'}" is not on the official MFS allowlist (bKash, NAGAD, 16216, Upay, BANGLA_QR).`,
      simulated: Boolean(input.simulated),
    });
    return {
      ok: false,
      status: 403,
      outcome: 'REJECTED_SENDER',
      matched: false,
      sessionId: null,
      error: 'Sender is not on the official Bangladesh MFS allowlist.',
    };
  }

  // 5. Parse SMS text + structured fields
  const parsed = parseBangladeshMfsSms(input.body.smsBody || '', channel);
  const amount =
    typeof input.body.amount === 'number' && Number.isFinite(input.body.amount)
      ? Math.round(input.body.amount * 100) / 100
      : parsed.amount;
  const trxId = canonicalizeTrxId(input.body.trxId || parsed.trxId || '');
  const referenceCode = String(input.body.referenceCode || parsed.referenceCode || '').trim() || null;

  let senderPhoneNormalized = parsed.senderPhoneNormalized;
  if (input.body.senderPhone) {
    const check = normalizeMfsPhone(input.body.senderPhone, channel);
    if (check.valid && check.normalized) {
      senderPhoneNormalized = check.normalized;
    }
  }

  if (!amount || amount <= 0 || !trxId || trxId.length < 6) {
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: idempKey,
      receivedAt: tsNow,
      routingScope: verifiedScope,
      tenantId: verifiedTenantId,
      senderHeader: rawSender,
      channel,
      parsedAmount: amount,
      parsedSenderPhone: senderPhoneNormalized,
      parsedTrxId: trxId || null,
      parsedReferenceCode: referenceCode,
      matchedSessionId: null,
      outcome: 'UNMATCHED',
      detail: 'SMS payload missing valid amount or TrxID.',
      simulated: Boolean(input.simulated),
    });
    return {
      ok: false,
      status: 400,
      outcome: 'UNMATCHED',
      matched: false,
      sessionId: null,
      error: 'Could not extract valid amount and TrxID from SMS payload.',
    };
  }

  // 6. Duplicate TrxID Lock check
  if (state.usedTrxLocks[trxId]) {
    if (idempKey) {
      state.processedIdempotencyKeys[idempKey] = {
        sessionId: state.usedTrxLocks[trxId].sessionId,
        outcome: 'DUPLICATE_TRX_LOCKED',
        processedAt: tsNow,
      };
    }
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: idempKey,
      receivedAt: tsNow,
      routingScope: verifiedScope,
      tenantId: verifiedTenantId,
      senderHeader: rawSender,
      channel,
      parsedAmount: amount,
      parsedSenderPhone: senderPhoneNormalized,
      parsedTrxId: trxId,
      parsedReferenceCode: referenceCode,
      matchedSessionId: state.usedTrxLocks[trxId].sessionId,
      outcome: 'DUPLICATE_TRX_LOCKED',
      detail: `Duplicate TrxID ${trxId} blocked by single-use lock.`,
      simulated: Boolean(input.simulated),
    });
    return {
      ok: false,
      status: 409,
      outcome: 'DUPLICATE_TRX_LOCKED',
      matched: false,
      sessionId: state.usedTrxLocks[trxId].sessionId,
      error: `Duplicate TrxID ${trxId} already consumed.`,
    };
  }

  // 7. Match against active PENDING / VERIFYING / MANUAL_REVIEW sessions
  const activeSessions = Object.values(state.sessions)
    .map((s) => expireSessionIfNeeded(s))
    .filter((s) => {
      if (s.status !== 'PENDING' && s.status !== 'VERIFYING' && s.status !== 'MANUAL_REVIEW') {
        return false;
      }
      if (s.channel !== channel) return false;
      if (s.routingMode !== verifiedScope) return false;
      if (verifiedScope === 'DIRECT_MERCHANT' && verifiedTenantId && s.tenantId !== verifiedTenantId) {
        return false;
      }
      if (Math.abs(s.amount - amount) >= 0.01) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Priority 1: Exact 6-digit referenceCode match
  let matchedSession = referenceCode
    ? activeSessions.find((s) => s.referenceCode === referenceCode)
    : undefined;

  // Priority 2: Exact normalized sender phone match (handles 12-digit Rocket -> 11-digit base)
  if (!matchedSession && senderPhoneNormalized) {
    matchedSession = activeSessions.find(
      (s) => s.senderPhoneNormalized && s.senderPhoneNormalized === senderPhoneNormalized,
    );
  }

  // Priority 3: Exact manualTrxId already submitted by customer
  if (!matchedSession) {
    matchedSession = activeSessions.find((s) => s.manualTrxId === trxId);
  }

  // Priority 4: Unique active Bangla QR session with exact amount
  if (!matchedSession && channel === 'BANGLA_QR' && activeSessions.length === 1) {
    matchedSession = activeSessions[0];
  }

  if (!matchedSession) {
    if (idempKey) {
      state.processedIdempotencyKeys[idempKey] = {
        sessionId: null,
        outcome: 'UNMATCHED',
        processedAt: tsNow,
      };
    }
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: idempKey,
      receivedAt: tsNow,
      routingScope: verifiedScope,
      tenantId: verifiedTenantId,
      senderHeader: rawSender,
      channel,
      parsedAmount: amount,
      parsedSenderPhone: senderPhoneNormalized,
      parsedTrxId: trxId,
      parsedReferenceCode: referenceCode,
      matchedSessionId: null,
      outcome: 'UNMATCHED',
      detail: input.body.smsBody
        ? `Stored unmatched SMS for later TrxID claim: ${input.body.smsBody.slice(0, 140)}`
        : `No active ${channel} session matched amount ৳${amount} / sender ${senderPhoneNormalized || 'N/A'}.`,
      simulated: Boolean(input.simulated),
    });
    return {
      ok: true,
      status: 202,
      outcome: 'UNMATCHED',
      matched: false,
      sessionId: null,
    };
  }

  // 8. Finalize verification + atomic TrxID lock + wallet credit
  const finalized = finalizeSessionVerification({
    session: matchedSession,
    trxId,
    verifiedBy: input.simulated ? 'PAYSYNC_SIMULATOR' : 'PAYSYNC_WEBHOOK',
    rawSmsSnippet: input.body.smsBody || `${rawSender}: Tk ${amount} from ${senderPhoneNormalized || 'QR'} TrxID ${trxId}`,
  });

  if (!finalized.ok) {
    return {
      ok: false,
      status: 409,
      outcome: 'DUPLICATE_TRX_LOCKED',
      matched: false,
      sessionId: null,
      error: finalized.error,
    };
  }

  if (idempKey) {
    state.processedIdempotencyKeys[idempKey] = {
      sessionId: finalized.session.id,
      outcome: 'VERIFIED',
      processedAt: tsNow,
    };
  }

  appendWebhookAudit({
    id: generateId('whk'),
    idempotencyKey: idempKey,
    receivedAt: tsNow,
    routingScope: verifiedScope,
    tenantId: finalized.session.tenantId,
    senderHeader: rawSender,
    channel,
    parsedAmount: amount,
    parsedSenderPhone: senderPhoneNormalized,
    parsedTrxId: trxId,
    parsedReferenceCode: referenceCode,
    matchedSessionId: finalized.session.id,
    outcome: 'VERIFIED',
    detail: `Matched ${finalized.session.invoiceNumber} (${finalized.session.routingMode}) — ৳${amount} via ${channel} TrxID ${trxId}`,
    simulated: Boolean(input.simulated),
  });

  return {
    ok: true,
    status: 200,
    outcome: 'VERIFIED',
    matched: true,
    sessionId: finalized.session.id,
    session: finalized.session,
  };
}

/**
 * Fires a genuine HMAC-SHA256 signed PaySync webhook simulation against a live session.
 * Exercises the exact same hardened verification pipeline (timestamp, HMAC, sender allowlist,
 * SMS parser, Rocket 12-digit normalization, Duplicate TrxID Lock, and Wallet Credit).
 */
export function simulatePaySyncWebhookForSession(
  sessionId: string,
  customTrxId?: string,
): ProcessWebhookResult {
  const state = ensureStoreLoaded();
  const session = getPaymentSession(sessionId);
  if (!session) {
    return {
      ok: false,
      status: 404,
      outcome: 'UNMATCHED',
      matched: false,
      sessionId: null,
      error: 'Payment session not found.',
    };
  }

  const prefixMap: Record<MfsChannel, string> = {
    BKASH: 'BKX',
    NAGAD: 'NGD',
    ROCKET: 'RKT',
    UPAY: 'UPY',
    BANGLA_QR: 'BQR',
  };
  const senderMap: Record<MfsChannel, string> = {
    BKASH: 'bKash',
    NAGAD: 'NAGAD',
    ROCKET: '16216',
    UPAY: 'Upay',
    BANGLA_QR: 'BANGLA_QR',
  };

  const trxId =
    customTrxId && customTrxId.trim()
      ? canonicalizeTrxId(customTrxId)
      : `${prefixMap[session.channel]}${randomBytes(4).toString('hex').toUpperCase()}`;

  const sender = senderMap[session.channel];
  const phoneForSms = session.senderPhoneDisplay || '01711223344';
  const smsBody =
    session.channel === 'ROCKET'
      ? `Tk${session.amount.toFixed(2)} received from A/C:${phoneForSms} Ref:${session.referenceCode} TxnId:${trxId}`
      : session.channel === 'NAGAD'
        ? `Money Received. Amount: Tk ${session.amount.toFixed(2)} Sender: ${phoneForSms} Ref: ${session.referenceCode} TxnID: ${trxId}`
        : session.channel === 'BANGLA_QR'
          ? `Bangla QR Payment Received Tk ${session.amount.toFixed(2)} Ref ${session.referenceCode} TrxID ${trxId}`
          : `You have received Tk ${session.amount.toFixed(2)} from ${phoneForSms}. Ref ${session.referenceCode}. TrxID ${trxId}`;

  const payloadObj = {
    sender,
    channel: session.channel,
    smsBody,
    amount: session.amount,
    senderPhone: phoneForSms,
    trxId,
    referenceCode: session.referenceCode,
    tenantId: session.tenantId,
    deviceLabel: 'PaySync Live Simulator',
  };
  const rawBody = JSON.stringify(payloadObj);
  const timestamp = String(Math.floor(Date.now() / 1000));

  const secret =
    session.routingMode === 'DIRECT_MERCHANT'
      ? getOrCreateMerchantConfig(session.tenantId).devicePairingSecret
      : state.superAdminPool.centralPairingSecret;

  const signature = computePaySyncHmac(secret, timestamp, rawBody);

  return processHardenedMfsWebhook({
    rawBody,
    signatureHeader: `sha256=${signature}`,
    timestampHeader: timestamp,
    idempotencyKey: `sim_${session.id}_${trxId}`,
    tenantIdHeader: session.routingMode === 'DIRECT_MERCHANT' ? session.tenantId : null,
    body: payloadObj,
    simulated: true,
  });
}

// =============================================================================
// MERCHANT ADMIN OPERATIONS
// =============================================================================

export function getMerchantOverview(tenantId: string) {
  const state = ensureStoreLoaded();
  const cleanId = sanitizeTenantId(tenantId);
  const config = getOrCreateMerchantConfig(cleanId);
  const wallet = getOrCreateWallet(cleanId);
  const publicPreview = getPublicMerchantPaymentConfig(cleanId);

  const sessions = Object.values(state.sessions)
    .filter((s) => s.tenantId === cleanId)
    .map((s) => expireSessionIfNeeded(s))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);

  const payoutRequests = state.payoutRequests
    .filter((p) => p.tenantId === cleanId)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  const webhookLogs = state.webhookLogs
    .filter((l) => l.tenantId === cleanId)
    .slice(0, 40);

  return {
    config: {
      ...config,
      // Mask full secret except last 6 chars in regular overview; full secret is returned on explicit pairing QR call
      devicePairingSecretMasked: `${config.devicePairingSecret.slice(0, 8)}••••••••${config.devicePairingSecret.slice(-6)}`,
      devicePairingSecret: undefined,
    },
    publicPreview,
    platformPoolStatus: {
      enabled: state.superAdminPool.enabled,
      platformFeePercent: state.superAdminPool.platformFeePercent,
      minPayoutBdt: state.superAdminPool.minPayoutBdt,
      settlementScheduleNote: state.superAdminPool.settlementScheduleNote,
      activePoolChannels: ALLOWED_MFS_CHANNELS.filter((ch) =>
        isChannelConfigured(state.superAdminPool.channels[ch], ch),
      ),
    },
    wallet,
    sessions,
    payoutRequests,
    webhookLogs,
  };
}

export function updateMerchantPaySyncConfig(
  tenantId: string,
  patch: {
    routingPreference?: MerchantPaySyncConfig['routingPreference'];
    branding?: Partial<MerchantBrandingConfig>;
    channels?: Partial<Record<MfsChannel, Partial<MfsChannelNumberConfig>>>;
    autoSyncToLedger?: boolean;
    sandboxMode?: boolean;
  },
): MerchantPaySyncConfig {
  const cleanId = sanitizeTenantId(tenantId);
  const cfg = getOrCreateMerchantConfig(cleanId);

  if (
    patch.routingPreference &&
    ['AUTO_FALLBACK', 'DIRECT_ONLY', 'PLATFORM_POOL_ONLY'].includes(patch.routingPreference)
  ) {
    cfg.routingPreference = patch.routingPreference;
  }

  if (typeof patch.autoSyncToLedger === 'boolean') {
    cfg.autoSyncToLedger = patch.autoSyncToLedger;
  }

  if (typeof patch.sandboxMode === 'boolean') {
    cfg.sandboxMode = patch.sandboxMode;
  }

  if (patch.branding) {
    if (typeof patch.branding.storeName === 'string') {
      cfg.branding.storeName = patch.branding.storeName.trim().slice(0, 80) || cfg.branding.storeName;
    }
    if (typeof patch.branding.logoUrl === 'string') {
      cfg.branding.logoUrl = patch.branding.logoUrl.trim().slice(0, 500);
    }
    if (typeof patch.branding.websiteUrl === 'string') {
      cfg.branding.websiteUrl = patch.branding.websiteUrl.trim().slice(0, 160);
    }
    if (typeof patch.branding.supportHotline === 'string') {
      cfg.branding.supportHotline = patch.branding.supportHotline.trim().slice(0, 40);
    }
    if (typeof patch.branding.supportWhatsApp === 'string') {
      cfg.branding.supportWhatsApp = patch.branding.supportWhatsApp.trim().slice(0, 40);
    }
    if (typeof patch.branding.verifiedBadge === 'boolean') {
      cfg.branding.verifiedBadge = patch.branding.verifiedBadge;
    }
  }

  if (patch.channels) {
    for (const ch of ALLOWED_MFS_CHANNELS) {
      const incoming = patch.channels[ch];
      if (!incoming) continue;
      const target = cfg.channels[ch];
      if (typeof incoming.accountNumber === 'string') {
        const trimmed = incoming.accountNumber.trim().slice(0, 32);
        if (ch !== 'BANGLA_QR' && trimmed) {
          const check = normalizeMfsPhone(trimmed, ch);
          target.accountNumber = check.valid ? check.display : trimmed;
        } else {
          target.accountNumber = trimmed;
        }
      }
      if (
        incoming.accountType &&
        ['PERSONAL', 'MERCHANT', 'AGENT', 'BANGLA_QR'].includes(incoming.accountType)
      ) {
        target.accountType = incoming.accountType;
      }
      if (typeof incoming.accountLabel === 'string') {
        target.accountLabel = incoming.accountLabel.trim().slice(0, 80);
      }
      if (typeof incoming.qrPayload === 'string') {
        target.qrPayload = incoming.qrPayload.trim().slice(0, 600);
      }
      if (typeof incoming.qrImageUrl === 'string') {
        target.qrImageUrl = incoming.qrImageUrl.trim().slice(0, 500);
      }
      if (typeof incoming.enabled === 'boolean') {
        const hasAccount =
          ch === 'BANGLA_QR'
            ? Boolean(target.accountNumber.trim() || target.qrPayload?.trim() || target.qrImageUrl?.trim())
            : Boolean(target.accountNumber.trim());
        target.enabled = incoming.enabled && hasAccount;
      }
    }
  }

  cfg.updatedAt = nowIso();
  persistStore();
  return cfg;
}

export function processUniversalThirdPartySmsWebhook(params: {
  secretToken: string;
  tenantIdCandidate: string | null;
  idempotencyKey: string | null;
  rawPayload: Record<string, unknown>;
}): ProcessWebhookResult {
  const state = ensureStoreLoaded();
  const cleanSecret = String(params.secretToken || '').trim();
  const cleanTenant = sanitizeTenantId(params.tenantIdCandidate || '');

  let matchedSecret: string | null = null;
  let resolvedTenantId: string | null = null;

  if (cleanTenant && state.merchants[cleanTenant]) {
    const merchantSecret = state.merchants[cleanTenant].devicePairingSecret;
    if (timingSafeStringCompare(merchantSecret, cleanSecret)) {
      matchedSecret = merchantSecret;
      resolvedTenantId = cleanTenant;
    }
  }

  if (!matchedSecret) {
    for (const [tid, merchant] of Object.entries(state.merchants)) {
      if (timingSafeStringCompare(merchant.devicePairingSecret, cleanSecret)) {
        matchedSecret = merchant.devicePairingSecret;
        resolvedTenantId = tid;
        break;
      }
    }
  }

  if (!matchedSecret && timingSafeStringCompare(state.superAdminPool.centralPairingSecret, cleanSecret)) {
    matchedSecret = state.superAdminPool.centralPairingSecret;
    resolvedTenantId = cleanTenant || null;
  }

  const p = params.rawPayload || {};
  const pickStr = (...keys: string[]): string => {
    for (const k of keys) {
      const val = p[k];
      if (typeof val === 'string' && val.trim()) return val.trim();
      if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    }
    return '';
  };

  const sender = pickStr('sender', 'from', 'address', 'senderId', 'phone', 'title', 'app');
  const smsBody = pickStr('smsBody', 'message', 'text', 'body', 'msg', 'content', 'sms');
  const deviceLabel = pickStr('deviceLabel', 'device', 'sim', 'slot') || '3P SMS Forwarder';
  const explicitAmount = Number(p['amount']);

  if (!matchedSecret) {
    appendWebhookAudit({
      id: generateId('whk'),
      idempotencyKey: params.idempotencyKey,
      receivedAt: nowIso(),
      routingScope: cleanTenant ? 'DIRECT_MERCHANT' : 'PLATFORM_POOL',
      tenantId: cleanTenant || null,
      senderHeader: sender,
      channel: null,
      parsedAmount: null,
      parsedSenderPhone: null,
      parsedTrxId: null,
      parsedReferenceCode: null,
      matchedSessionId: null,
      outcome: 'REJECTED_HMAC',
      detail: 'Third-party SMS forwarder secret token verification failed.',
      simulated: false,
    });
    return {
      ok: false,
      status: 401,
      outcome: 'REJECTED_HMAC',
      matched: false,
      sessionId: null,
      error: 'Invalid PaySync universal webhook secret.',
    };
  }

  const normalizedBody = {
    sender,
    smsBody,
    channel: pickStr('channel') || undefined,
    amount: Number.isFinite(explicitAmount) && explicitAmount > 0 ? explicitAmount : undefined,
    senderPhone: pickStr('senderPhone') || undefined,
    trxId: pickStr('trxId', 'trx_id') || undefined,
    referenceCode: pickStr('referenceCode', 'ref') || undefined,
    tenantId: resolvedTenantId || undefined,
    deviceLabel,
  };

  const rawBody = JSON.stringify(normalizedBody);
  const timestampHeader = String(Math.floor(Date.now() / 1000));
  const signatureHeader = computePaySyncHmac(matchedSecret, timestampHeader, rawBody);

  return processHardenedMfsWebhook({
    rawBody,
    signatureHeader,
    timestampHeader,
    idempotencyKey: params.idempotencyKey,
    tenantIdHeader: resolvedTenantId,
    body: normalizedBody,
    simulated: false,
  });
}

export function generateMerchantPairingPayload(
  tenantId: string,
  webhookBaseUrl: string,
  rotateSecret = false,
): {
  tenantId: string;
  webhookUrl: string;
  universalWebhookUrl: string;
  secret: string;
  qrPayload: string;
  nativeBridgePayload: string;
  pairedAt: string | null;
} {
  const cleanId = sanitizeTenantId(tenantId);
  const cfg = getOrCreateMerchantConfig(cleanId);
  if (rotateSecret) {
    cfg.devicePairingSecret = generateSecret('ps_m');
    cfg.devicePairedAt = null;
    cfg.updatedAt = nowIso();
    persistStore();
  }
  const base = webhookBaseUrl.replace(/\/+$/, '');
  const webhookUrl = `${base}/api/v1/payments/mfs-webhook`;
  const universalWebhookUrl = `${base}/api/v1/payments/mfs-webhook/universal?tenantId=${encodeURIComponent(cleanId)}&secret=${encodeURIComponent(cfg.devicePairingSecret)}`;
  const bridgeObj = {
    v: 2,
    app: 'EcomsentrixAdminWebView',
    bridge: 'JsToNativeInterface',
    service: 'KeepSessionService',
    scope: 'DIRECT_MERCHANT',
    tenantId: cleanId,
    webhookUrl,
    secret: cfg.devicePairingSecret,
    allowSenders: ['bKash', '16247', 'NAGAD', '16167', '16216', 'Rocket', 'Upay', '16268', 'BANGLA_QR'],
  };
  const qrPayload = JSON.stringify(bridgeObj);

  return {
    tenantId: cleanId,
    webhookUrl,
    universalWebhookUrl,
    secret: cfg.devicePairingSecret,
    qrPayload,
    nativeBridgePayload: qrPayload,
    pairedAt: cfg.devicePairedAt,
  };
}

export function reviewSessionManually(params: {
  sessionId: string;
  tenantId?: string;
  action: 'APPROVE' | 'REJECT';
  trxId?: string;
  actorRole: 'MERCHANT' | 'SUPER_ADMIN';
}): { ok: true; session: MfsPaymentSession } | { ok: false; status: number; error: string } {
  const session = getPaymentSession(params.sessionId);
  if (!session) return { ok: false, status: 404, error: 'Payment session not found.' };
  if (params.tenantId && session.tenantId !== params.tenantId) {
    return { ok: false, status: 403, error: 'Session does not belong to this tenant.' };
  }

  if (params.action === 'REJECT') {
    if (session.status === 'VERIFIED') {
      return { ok: false, status: 409, error: 'Cannot reject an already verified session.' };
    }
    session.status = 'REJECTED';
    session.updatedAt = nowIso();
    persistStore();
    return { ok: true, session };
  }

  const trxId = canonicalizeTrxId(params.trxId || session.manualTrxId || `MAN${Date.now().toString(36).toUpperCase()}`);
  if (trxId.length < 6) {
    return { ok: false, status: 400, error: 'Valid TrxID (min 6 chars) is required to approve.' };
  }

  const res = finalizeSessionVerification({
    session,
    trxId,
    verifiedBy: params.actorRole === 'SUPER_ADMIN' ? 'SUPER_ADMIN_MANUAL' : 'MERCHANT_MANUAL',
  });
  if (!res.ok) {
    return { ok: false, status: 409, error: res.error };
  }
  return { ok: true, session: res.session };
}

export function markSessionLedgerSynced(
  sessionId: string,
  tenantId: string,
): { ok: true; session: MfsPaymentSession } | { ok: false; status: number; error: string } {
  const session = getPaymentSession(sessionId);
  if (!session) return { ok: false, status: 404, error: 'Payment session not found.' };
  if (session.tenantId !== tenantId) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }
  session.ledgerSyncedAt = nowIso();
  session.updatedAt = session.ledgerSyncedAt;
  persistStore();
  return { ok: true, session };
}

export function createMerchantPayoutRequest(params: {
  tenantId: string;
  amountBdt: number;
  destinationChannel: MerchantPayoutRequest['destinationChannel'];
  destinationAccount: string;
  accountHolderName: string;
  bankDetails?: string;
  requestedByUid: string;
}): { ok: true; payout: MerchantPayoutRequest; wallet: MerchantSettlementWallet } | { ok: false; status: number; error: string } {
  const state = ensureStoreLoaded();
  const cleanId = sanitizeTenantId(params.tenantId);
  const wallet = getOrCreateWallet(cleanId);
  const merchant = getOrCreateMerchantConfig(cleanId);

  const amountBdt = Math.round(Number(params.amountBdt) * 100) / 100;
  const minPayout = state.superAdminPool.minPayoutBdt || 500;
  if (!Number.isFinite(amountBdt) || amountBdt < minPayout) {
    return { ok: false, status: 400, error: `Minimum payout request is ৳${minPayout}.` };
  }
  if (amountBdt > wallet.availableBalanceBdt) {
    return {
      ok: false,
      status: 409,
      error: `Insufficient available settlement balance (Available: ৳${wallet.availableBalanceBdt}).`,
    };
  }
  if (!params.destinationAccount?.trim() || !params.accountHolderName?.trim()) {
    return { ok: false, status: 400, error: 'Destination account number and holder name are required.' };
  }

  const ts = nowIso();
  wallet.availableBalanceBdt = Math.round((wallet.availableBalanceBdt - amountBdt) * 100) / 100;
  wallet.pendingPayoutBdt = Math.round((wallet.pendingPayoutBdt + amountBdt) * 100) / 100;
  wallet.updatedAt = ts;

  const payout: MerchantPayoutRequest = {
    id: generateId('pyout'),
    tenantId: cleanId,
    storeName: merchant.branding.storeName,
    amountBdt,
    destinationChannel: params.destinationChannel,
    destinationAccount: params.destinationAccount.trim().slice(0, 60),
    accountHolderName: params.accountHolderName.trim().slice(0, 80),
    bankDetails: params.bankDetails?.trim().slice(0, 200),
    status: 'PENDING',
    disbursementTrxId: null,
    adminNote: null,
    requestedByUid: params.requestedByUid,
    requestedAt: ts,
    reviewedByEmail: null,
    reviewedAt: null,
  };

  wallet.ledger.unshift({
    id: generateId('wled'),
    tenantId: cleanId,
    type: 'PAYOUT_HOLD',
    amountBdt: -amountBdt,
    balanceAfterBdt: wallet.availableBalanceBdt,
    sessionId: null,
    payoutId: payout.id,
    trxId: null,
    note: `Payout requested to ${payout.destinationChannel} (${payout.destinationAccount})`,
    createdAt: ts,
  });

  state.payoutRequests.unshift(payout);
  persistStore();
  return { ok: true, payout, wallet };
}

// =============================================================================
// SUPER ADMIN CENTRAL PAYSYNC POOL OPERATIONS
// =============================================================================

export function getSuperAdminPaySyncOverview() {
  const state = ensureStoreLoaded();
  const pool = state.superAdminPool;

  const allSessions = Object.values(state.sessions)
    .map((s) => expireSessionIfNeeded(s))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const verifiedSessions = allSessions.filter((s) => s.status === 'VERIFIED');
  const poolVerified = verifiedSessions.filter((s) => s.routingMode === 'PLATFORM_POOL');
  const directVerified = verifiedSessions.filter((s) => s.routingMode === 'DIRECT_MERCHANT');

  const wallets = Object.values(state.wallets).sort(
    (a, b) => b.availableBalanceBdt + b.pendingPayoutBdt - (a.availableBalanceBdt + a.pendingPayoutBdt),
  );

  return {
    poolConfig: {
      ...pool,
      centralPairingSecretMasked: `${pool.centralPairingSecret.slice(0, 10)}••••••••${pool.centralPairingSecret.slice(-6)}`,
      centralPairingSecret: undefined,
    },
    stats: {
      totalVerifiedCount: verifiedSessions.length,
      poolVerifiedCount: poolVerified.length,
      directVerifiedCount: directVerified.length,
      totalPoolVolumeBdt: Math.round(poolVerified.reduce((s, x) => s + x.amount, 0) * 100) / 100,
      totalDirectVolumeBdt: Math.round(directVerified.reduce((s, x) => s + x.amount, 0) * 100) / 100,
      totalPlatformFeesEarnedBdt:
        Math.round(poolVerified.reduce((s, x) => s + x.platformFeeBdt, 0) * 100) / 100,
      pendingPayoutCount: state.payoutRequests.filter((p) => p.status === 'PENDING').length,
      pendingPayoutAmountBdt:
        Math.round(
          state.payoutRequests
            .filter((p) => p.status === 'PENDING')
            .reduce((s, x) => s + x.amountBdt, 0) * 100,
        ) / 100,
      lockedTrxCount: Object.keys(state.usedTrxLocks).length,
      configuredMerchantsCount: Object.keys(state.merchants).length,
    },
    wallets,
    payoutRequests: state.payoutRequests,
    recentSessions: allSessions.slice(0, 80),
    recentWebhooks: state.webhookLogs.slice(0, 60),
  };
}

export function updateSuperAdminPoolConfig(patch: {
  enabled?: boolean;
  platformFeePercent?: number;
  minPayoutBdt?: number;
  settlementScheduleNote?: string;
  channels?: Partial<Record<MfsChannel, Partial<MfsChannelNumberConfig>>>;
}): SuperAdminPoolConfig {
  const state = ensureStoreLoaded();
  const pool = state.superAdminPool;

  if (typeof patch.enabled === 'boolean') pool.enabled = patch.enabled;
  if (typeof patch.platformFeePercent === 'number' && Number.isFinite(patch.platformFeePercent)) {
    pool.platformFeePercent = Math.min(15, Math.max(0, Math.round(patch.platformFeePercent * 100) / 100));
  }
  if (typeof patch.minPayoutBdt === 'number' && Number.isFinite(patch.minPayoutBdt)) {
    pool.minPayoutBdt = Math.max(100, Math.round(patch.minPayoutBdt));
  }
  if (typeof patch.settlementScheduleNote === 'string') {
    pool.settlementScheduleNote = patch.settlementScheduleNote.trim().slice(0, 240);
  }

  if (patch.channels) {
    for (const ch of ALLOWED_MFS_CHANNELS) {
      const incoming = patch.channels[ch];
      if (!incoming) continue;
      const target = pool.channels[ch];
      if (typeof incoming.enabled === 'boolean') target.enabled = incoming.enabled;
      if (typeof incoming.accountNumber === 'string') {
        target.accountNumber = incoming.accountNumber.trim().slice(0, 32);
      }
      if (
        incoming.accountType &&
        ['PERSONAL', 'MERCHANT', 'AGENT', 'BANGLA_QR'].includes(incoming.accountType)
      ) {
        target.accountType = incoming.accountType;
      }
      if (typeof incoming.accountLabel === 'string') {
        target.accountLabel = incoming.accountLabel.trim().slice(0, 80);
      }
      if (typeof incoming.qrPayload === 'string') {
        target.qrPayload = incoming.qrPayload.trim().slice(0, 600);
      }
      if (typeof incoming.qrImageUrl === 'string') {
        target.qrImageUrl = incoming.qrImageUrl.trim().slice(0, 500);
      }
    }
  }

  pool.updatedAt = nowIso();
  persistStore();
  return pool;
}

export function generateCentralPoolPairingPayload(
  webhookBaseUrl: string,
  rotateSecret = false,
): {
  webhookUrl: string;
  universalWebhookUrl: string;
  secret: string;
  qrPayload: string;
  nativeBridgePayload: string;
  pairedAt: string | null;
} {
  const state = ensureStoreLoaded();
  const pool = state.superAdminPool;
  if (rotateSecret) {
    pool.centralPairingSecret = generateSecret('ps_central');
    pool.centralPairedAt = nowIso();
    pool.updatedAt = pool.centralPairedAt;
    persistStore();
  }
  const base = webhookBaseUrl.replace(/\/+$/, '');
  const webhookUrl = `${base}/api/v1/payments/mfs-webhook`;
  const universalWebhookUrl = `${base}/api/v1/payments/mfs-webhook/universal?secret=${encodeURIComponent(pool.centralPairingSecret)}`;
  const qrPayload = JSON.stringify({
    v: 2,
    app: 'EcomsentrixAdminWebView',
    bridge: 'JsToNativeInterface',
    service: 'KeepSessionService',
    scope: 'PLATFORM_POOL',
    webhookUrl,
    secret: pool.centralPairingSecret,
    allowSenders: ['bKash', '16247', 'NAGAD', '16167', '16216', 'Rocket', 'Upay', '16268', 'BANGLA_QR'],
  });
  return {
    webhookUrl,
    universalWebhookUrl,
    secret: pool.centralPairingSecret,
    qrPayload,
    nativeBridgePayload: qrPayload,
    pairedAt: pool.centralPairedAt,
  };
}

export function reviewMerchantPayoutRequest(params: {
  payoutId: string;
  action: 'APPROVE' | 'REJECT';
  disbursementTrxId?: string;
  adminNote?: string;
  reviewerEmail: string;
}): { ok: true; payout: MerchantPayoutRequest } | { ok: false; status: number; error: string } {
  const state = ensureStoreLoaded();
  const payout = state.payoutRequests.find((p) => p.id === params.payoutId);
  if (!payout) return { ok: false, status: 404, error: 'Payout request not found.' };
  if (payout.status !== 'PENDING') {
    return { ok: false, status: 409, error: `Payout request is already ${payout.status}.` };
  }

  const wallet = getOrCreateWallet(payout.tenantId);
  const ts = nowIso();

  if (params.action === 'APPROVE') {
    const trx = canonicalizeTrxId(params.disbursementTrxId || '');
    if (trx.length < 5) {
      return { ok: false, status: 400, error: 'Please provide a disbursement TrxID / Bank Ref to approve.' };
    }
    payout.status = 'APPROVED';
    payout.disbursementTrxId = trx;
    payout.adminNote = params.adminNote?.trim().slice(0, 200) || null;
    payout.reviewedByEmail = params.reviewerEmail;
    payout.reviewedAt = ts;

    wallet.pendingPayoutBdt = Math.max(0, Math.round((wallet.pendingPayoutBdt - payout.amountBdt) * 100) / 100);
    wallet.totalSettledOutBdt = Math.round((wallet.totalSettledOutBdt + payout.amountBdt) * 100) / 100;
    wallet.updatedAt = ts;
    wallet.ledger.unshift({
      id: generateId('wled'),
      tenantId: payout.tenantId,
      type: 'PAYOUT_COMPLETED',
      amountBdt: -payout.amountBdt,
      balanceAfterBdt: wallet.availableBalanceBdt,
      sessionId: null,
      payoutId: payout.id,
      trxId: trx,
      note: `Settled ৳${payout.amountBdt} via ${payout.destinationChannel} (${payout.destinationAccount}) • TrxID ${trx}`,
      createdAt: ts,
    });
  } else {
    payout.status = 'REJECTED';
    payout.adminNote = params.adminNote?.trim().slice(0, 200) || 'Rejected by Super Admin';
    payout.reviewedByEmail = params.reviewerEmail;
    payout.reviewedAt = ts;

    wallet.pendingPayoutBdt = Math.max(0, Math.round((wallet.pendingPayoutBdt - payout.amountBdt) * 100) / 100);
    wallet.availableBalanceBdt = Math.round((wallet.availableBalanceBdt + payout.amountBdt) * 100) / 100;
    wallet.updatedAt = ts;
    wallet.ledger.unshift({
      id: generateId('wled'),
      tenantId: payout.tenantId,
      type: 'PAYOUT_REFUND',
      amountBdt: payout.amountBdt,
      balanceAfterBdt: wallet.availableBalanceBdt,
      sessionId: null,
      payoutId: payout.id,
      trxId: null,
      note: `Payout rejected & refunded to wallet: ${payout.adminNote}`,
      createdAt: ts,
    });
  }

  persistStore();
  return { ok: true, payout };
}
