/**
 * Ecomsentrix PaySync — Modular Dual-Mode 4-in-1 Personal MFS Payment Gateway Contracts
 * Designed for seamless standalone SaaS export (Roadmap 8.3) with zero external framework coupling.
 */

export type MfsChannel = 'BKASH' | 'NAGAD' | 'ROCKET' | 'UPAY' | 'BANGLA_QR';

export type PaymentRoutingMode = 'DIRECT_MERCHANT' | 'PLATFORM_POOL';

export type PaymentSessionStatus =
  | 'PENDING'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'MANUAL_REVIEW'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REJECTED';

export type PaymentPurpose = 'ORDER_FULL' | 'COD_ADVANCE' | 'SUBSCRIPTION' | 'CUSTOM';

export interface MfsChannelNumberConfig {
  enabled: boolean;
  accountNumber: string;
  accountType: 'PERSONAL' | 'MERCHANT' | 'AGENT' | 'BANGLA_QR';
  accountLabel?: string;
  qrPayload?: string;
  qrImageUrl?: string;
}

export interface MerchantBrandingConfig {
  storeName: string;
  logoUrl: string;
  websiteUrl: string;
  supportHotline: string;
  supportWhatsApp: string;
  verifiedBadge: boolean;
}

export interface MerchantPaySyncConfig {
  tenantId: string;
  /** AUTO = uses merchant's enabled channel if configured, otherwise falls back seamlessly to Platform Pool */
  routingPreference: 'AUTO_FALLBACK' | 'DIRECT_ONLY' | 'PLATFORM_POOL_ONLY';
  branding: MerchantBrandingConfig;
  channels: Record<MfsChannel, MfsChannelNumberConfig>;
  /** Server-only HMAC secret for Mode A merchant Android PaySync listener app */
  devicePairingSecret: string;
  devicePairedAt: string | null;
  deviceLabel: string | null;
  lastHeartbeatAt: string | null;
  autoSyncToLedger: boolean;
  /** When enabled by Store Admin, allows 1-click sandbox SMS payment simulation during storefront testing */
  sandboxMode?: boolean;
  updatedAt: string;
}

export interface SuperAdminPoolConfig {
  enabled: boolean;
  platformFeePercent: number;
  minPayoutBdt: number;
  settlementScheduleNote: string;
  channels: Record<MfsChannel, MfsChannelNumberConfig>;
  /** Server-only HMAC secret for Super Admin central Android PaySync listener device */
  centralPairingSecret: string;
  centralPairedAt: string | null;
  centralDeviceLabel: string | null;
  centralLastHeartbeatAt: string | null;
  updatedAt: string;
}

export interface PublicMfsChannelOption {
  channel: MfsChannel;
  labelEn: string;
  labelBn: string;
  accountType: 'PERSONAL' | 'MERCHANT' | 'AGENT' | 'BANGLA_QR';
  routingMode: PaymentRoutingMode;
  receiverAccountMasked: string;
  qrPayload?: string;
  qrImageUrl?: string;
}

export interface PublicMerchantPaymentConfig {
  tenantId: string;
  enabled: boolean;
  activeMode: PaymentRoutingMode | 'HYBRID';
  isDemoSandbox: boolean;
  branding: MerchantBrandingConfig;
  channels: PublicMfsChannelOption[];
  sessionTtlSeconds: number;
}

export interface MfsPaymentSession {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  orderId: string | null;
  purpose: PaymentPurpose;
  channel: MfsChannel;
  routingMode: PaymentRoutingMode;
  amount: number;
  currency: 'BDT';
  receiverAccount: string;
  receiverAccountType: 'PERSONAL' | 'MERCHANT' | 'AGENT' | 'BANGLA_QR';
  qrPayload: string | null;
  qrImageUrl: string | null;
  senderPhoneDisplay: string;
  senderPhoneNormalized: string;
  customerName: string;
  referenceCode: string;
  status: PaymentSessionStatus;
  verifiedTrxId: string | null;
  manualTrxId: string | null;
  verifiedBy: 'PAYSYNC_WEBHOOK' | 'PAYSYNC_SIMULATOR' | 'MERCHANT_MANUAL' | 'SUPER_ADMIN_MANUAL' | null;
  verifiedAt: string | null;
  platformFeeBdt: number;
  netMerchantCreditBdt: number;
  walletCredited: boolean;
  ledgerSyncedAt: string | null;
  rawSmsSnippet: string | null;
  createdAt: string;
  expiresAt: string;
  updatedAt: string;
}

export interface UsedTrxLock {
  trxId: string;
  channel: MfsChannel;
  sessionId: string;
  tenantId: string;
  amount: number;
  lockedAt: string;
}

export interface MerchantWalletLedgerEntry {
  id: string;
  tenantId: string;
  type: 'PAYMENT_CREDIT' | 'PLATFORM_FEE' | 'PAYOUT_HOLD' | 'PAYOUT_COMPLETED' | 'PAYOUT_REFUND';
  amountBdt: number;
  balanceAfterBdt: number;
  sessionId: string | null;
  payoutId: string | null;
  trxId: string | null;
  note: string;
  createdAt: string;
}

export interface MerchantSettlementWallet {
  tenantId: string;
  availableBalanceBdt: number;
  pendingPayoutBdt: number;
  totalGrossCollectedBdt: number;
  totalPlatformFeeBdt: number;
  totalNetCreditedBdt: number;
  totalSettledOutBdt: number;
  updatedAt: string;
  ledger: MerchantWalletLedgerEntry[];
}

export type PayoutRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface MerchantPayoutRequest {
  id: string;
  tenantId: string;
  storeName: string;
  amountBdt: number;
  destinationChannel: 'BKASH' | 'NAGAD' | 'ROCKET' | 'UPAY' | 'BANK';
  destinationAccount: string;
  accountHolderName: string;
  bankDetails?: string;
  status: PayoutRequestStatus;
  disbursementTrxId: string | null;
  adminNote: string | null;
  requestedByUid: string;
  requestedAt: string;
  reviewedByEmail: string | null;
  reviewedAt: string | null;
}

export interface WebhookAuditRecord {
  id: string;
  idempotencyKey: string | null;
  receivedAt: string;
  routingScope: PaymentRoutingMode;
  tenantId: string | null;
  senderHeader: string;
  channel: MfsChannel | null;
  parsedAmount: number | null;
  parsedSenderPhone: string | null;
  parsedTrxId: string | null;
  parsedReferenceCode: string | null;
  matchedSessionId: string | null;
  outcome:
    | 'VERIFIED'
    | 'UNMATCHED'
    | 'DUPLICATE_IDEMPOTENCY'
    | 'DUPLICATE_TRX_LOCKED'
    | 'REJECTED_HMAC'
    | 'REJECTED_SENDER'
    | 'REJECTED_TIMESTAMP';
  detail: string;
  simulated: boolean;
}

export interface PaymentsPersistenceSnapshot {
  version: number;
  superAdminPool: SuperAdminPoolConfig;
  merchants: Record<string, MerchantPaySyncConfig>;
  sessions: Record<string, MfsPaymentSession>;
  usedTrxLocks: Record<string, UsedTrxLock>;
  wallets: Record<string, MerchantSettlementWallet>;
  payoutRequests: MerchantPayoutRequest[];
  webhookLogs: WebhookAuditRecord[];
  processedIdempotencyKeys: Record<string, { sessionId: string | null; outcome: string; processedAt: string }>;
}
