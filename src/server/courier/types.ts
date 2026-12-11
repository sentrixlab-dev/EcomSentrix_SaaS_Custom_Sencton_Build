export type CourierProvider = 'STEADFAST' | 'PATHAO' | 'REDX';

export type CourierEnvironment = 'PRODUCTION' | 'SANDBOX';

export type MappedOrderLifecycleStatus = 'SENT_TO_COURIER' | 'DELIVERED' | 'RETURN';

export type OrderAlertTrigger =
  | 'ORDER_PLACED'
  | 'ORDER_CONFIRMED'
  | 'COURIER_BOOKED'
  | 'ORDER_DELIVERED'
  | 'ORDER_RETURNED';

export type SmsGatewayProvider = 'BULKSMSBD' | 'SSL_WIRELESS' | 'ALPHA_SMS' | 'SANDBOX';

export interface CourierTimelineEvent {
  status: string;
  label: string;
  note?: string;
  provider: CourierProvider;
  timestamp: string;
  source: 'BOOKING' | 'WEBHOOK' | 'API_SYNC' | 'SIMULATION';
}

export interface CourierParcelRecord {
  id: string;
  tenantId: string;
  storeSlug?: string;
  orderId: string;
  orderNumber: string;
  provider: CourierProvider;
  courierName: string;
  mode: 'LIVE' | 'SANDBOX';
  consignmentId: string;
  trackingCode: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  courierRawStatus: string;
  mappedOrderStatus: MappedOrderLifecycleStatus;
  timeline: CourierTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface SteadfastCredentialVault {
  enabled: boolean;
  environment: CourierEnvironment;
  apiKey: string;
  secretKey: string;
  updatedAt?: string;
}

export interface PathaoCredentialVault {
  enabled: boolean;
  environment: CourierEnvironment;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  storeId: number;
  defaultCityId: number;
  defaultZoneId: number;
  cachedAccessToken?: string;
  cachedTokenExpiresAt?: number;
  updatedAt?: string;
}

export interface RedxCredentialVault {
  enabled: boolean;
  environment: CourierEnvironment;
  bearerToken: string;
  defaultDeliveryArea: string;
  defaultDeliveryAreaId: number;
  pickupStoreId?: number;
  updatedAt?: string;
}

export interface TenantCourierConfig {
  tenantId: string;
  sandboxMode: boolean;
  defaultProvider: CourierProvider;
  webhookSecret: string;
  steadfast: SteadfastCredentialVault;
  pathao: PathaoCredentialVault;
  redx: RedxCredentialVault;
  updatedAt: string;
}

export interface MaskedTenantCourierConfig {
  tenantId: string;
  sandboxMode: boolean;
  defaultProvider: CourierProvider;
  webhookSecret: string;
  steadfast: {
    enabled: boolean;
    configured: boolean;
    environment: CourierEnvironment;
    apiKeyMasked: string;
    hasSecretKey: boolean;
  };
  pathao: {
    enabled: boolean;
    configured: boolean;
    environment: CourierEnvironment;
    clientIdMasked: string;
    username: string;
    hasClientSecret: boolean;
    hasPassword: boolean;
    storeId: number;
    defaultCityId: number;
    defaultZoneId: number;
  };
  redx: {
    enabled: boolean;
    configured: boolean;
    environment: CourierEnvironment;
    hasBearerToken: boolean;
    defaultDeliveryArea: string;
    defaultDeliveryAreaId: number;
  };
  updatedAt: string;
}

export interface TenantNotificationConfig {
  tenantId: string;
  storeName: string;
  storeSlug: string;
  sandboxMode: boolean;
  smsEnabled: boolean;
  smsProvider: SmsGatewayProvider;
  smsApiKey: string;
  smsSenderId: string;
  smsSid?: string;
  whatsappEnabled: boolean;
  whatsappPhoneNumberId: string;
  whatsappAccessToken: string;
  whatsappFallbackNumber: string;
  triggers: Record<OrderAlertTrigger, boolean>;
  templates: Record<OrderAlertTrigger, string>;
  updatedAt: string;
}

export interface MaskedTenantNotificationConfig {
  tenantId: string;
  storeName: string;
  storeSlug: string;
  sandboxMode: boolean;
  smsEnabled: boolean;
  smsProvider: SmsGatewayProvider;
  hasSmsApiKey: boolean;
  smsApiKeyMasked: string;
  smsSenderId: string;
  smsSid: string;
  whatsappEnabled: boolean;
  whatsappPhoneNumberId: string;
  hasWhatsappAccessToken: boolean;
  whatsappAccessTokenMasked: string;
  whatsappFallbackNumber: string;
  triggers: Record<OrderAlertTrigger, boolean>;
  templates: Record<OrderAlertTrigger, string>;
  updatedAt: string;
}

export interface CourierWebhookLog {
  id: string;
  tenantId: string;
  provider: CourierProvider;
  consignmentId: string;
  trackingCode: string;
  orderNumber: string;
  rawStatus: string;
  mappedStatus: MappedOrderLifecycleStatus;
  matchedParcel: boolean;
  source: 'WEBHOOK' | 'SIMULATION' | 'API_SYNC';
  receivedAt: string;
}

export interface NotificationDispatchLog {
  id: string;
  tenantId: string;
  orderNumber: string;
  trigger: OrderAlertTrigger | 'TEST';
  channel: 'SMS' | 'WHATSAPP';
  provider: string;
  recipientPhone: string;
  messagePreview: string;
  status: 'SENT' | 'SIMULATED' | 'FAILED' | 'SKIPPED';
  detail: string;
  waMeUrl?: string;
  createdAt: string;
}

export interface BookParcelInput {
  tenantId: string;
  storeSlug?: string;
  storeName?: string;
  provider: CourierProvider;
  orderId: string;
  orderNumber: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  note?: string;
  deliveryZone?: string;
  forceSandbox?: boolean;
}

export interface CourierDatabaseSnapshot {
  configs: Record<string, TenantCourierConfig>;
  notificationConfigs: Record<string, TenantNotificationConfig>;
  parcels: CourierParcelRecord[];
  webhookLogs: CourierWebhookLog[];
  notificationLogs: NotificationDispatchLog[];
}
