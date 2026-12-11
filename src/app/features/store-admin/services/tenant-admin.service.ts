import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { QueryConstraint, Unsubscribe, limit, where } from 'firebase/firestore';
import { firstValueFrom } from 'rxjs';
import { FirebaseService, OperationType } from '../../../core/firebase/firebase.service';
import {
  CustomerBroadcast,
  DelayCapiMilestone,
  FraudCheckResult,
  IncompleteOrder,
  NotificationAutomationPrefs,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PixelDispatchAttempt,
  PixelIsolateEvent,
  StaffActivityAction,
  StaffActivityEntityType,
  StaffActivityLog,
  StockMovement,
  StoreCategory,
  StoreCustomer,
  StoreOrder,
  StoreProduct,
  StoreThemeConfig,
  Tenant,
  TenantMember,
  TenantNotification,
  TenantNotificationType,
  TenantRole,
  TenantSecrets,
  deterministicMetaEventId,
  normalizeBdPhone,
  normalizePixelState,
  sanitizeId,
} from '../../../core/models/saas.models';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import { ParsedProductImportRow } from '../../../core/utils/csv-product-import.util';
import { buildPublicTrackingPayload, trackingDocIdForOrderNumber } from '../../../core/utils/tracking.util';

export interface OrderEditPatch {
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  deliveryZone?: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA';
  deliveryCharge?: number;
  discount?: number;
  items?: OrderItem[];
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  advancePaid?: number;
  transactionId?: string;
  advanceVerified?: boolean;
  adminCallNote?: string;
  note?: string;
}

export interface ManualOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryZone: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA';
  deliveryCharge: number;
  discount: number;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  advancePaid?: number;
  transactionId?: string;
  advanceVerified?: boolean;
  orderStatus: 'PENDING' | 'CONFIRMED';
  adminCallNote?: string;
  note?: string;
  sourceIncompleteId?: string;
}

export interface MaskedPixelSettingsView {
  tenantId: string;
  pixelId: string;
  testEventCode: string;
  isolationEnabled: boolean;
  delayCapiUntil: DelayCapiMilestone;
  hasAccessToken: boolean;
  maskedAccessToken: string | null;
  hasExternalWebhookSecret?: boolean;
  maskedExternalWebhookSecret?: string | null;
  updatedAt: string | null;
}

export interface PixelMetricsSummary {
  totalEvents: number;
  heldCount: number;
  queuedCount: number;
  sendingCount: number;
  sentCount: number;
  retryingCount: number;
  failedCount: number;
  suppressedCount: number;
  estimatedAdSpendSavedBdt: number;
}

interface ServerPixelEventWire {
  id: string;
  tenantId: string;
  orderId: string;
  orderNumber: string;
  eventName: 'Purchase';
  eventId: string;
  state: string;
  isolationEnabled: boolean;
  delayCapiUntil: DelayCapiMilestone;
  pixelId: string;
  orderValue: number;
  currency: string;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  clientUserAgent?: string;
  eventSourceUrl?: string;
  eventTime: string;
  confirmedAt?: string | null;
  sentAt?: string | null;
  retryCount: number;
  nextRetryAt?: string | null;
  lastError?: string | null;
  lastResponse?: string;
  fbtraceId?: string | null;
  lastHttpStatus?: number | null;
  attempts?: PixelDispatchAttempt[];
  createdAt: string;
  updatedAt: string;
}

export interface CourierParcelWire {
  id: string;
  tenantId: string;
  orderId: string;
  orderNumber: string;
  provider: 'STEADFAST' | 'PATHAO' | 'REDX';
  courierName: string;
  mode: 'LIVE' | 'SANDBOX';
  consignmentId: string;
  trackingCode: string;
  courierRawStatus: string;
  mappedOrderStatus: 'SENT_TO_COURIER' | 'DELIVERED' | 'RETURN';
  timeline: {
    status: string;
    label: string;
    note?: string;
    provider: string;
    timestamp: string;
    source: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface CourierNotificationLogWire {
  id: string;
  tenantId: string;
  orderNumber: string;
  trigger: string;
  channel: 'SMS' | 'WHATSAPP';
  provider: string;
  recipientPhone: string;
  messagePreview: string;
  status: 'SENT' | 'SIMULATED' | 'FAILED' | 'SKIPPED';
  detail: string;
  waMeUrl?: string;
  createdAt: string;
}

export interface CourierOverviewWire {
  config: {
    tenantId: string;
    sandboxMode: boolean;
    defaultProvider: 'STEADFAST' | 'PATHAO' | 'REDX';
    webhookSecret: string;
    steadfast: {
      enabled: boolean;
      configured: boolean;
      environment: 'PRODUCTION' | 'SANDBOX';
      apiKeyMasked: string;
      hasSecretKey: boolean;
    };
    pathao: {
      enabled: boolean;
      configured: boolean;
      environment: 'PRODUCTION' | 'SANDBOX';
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
      environment: 'PRODUCTION' | 'SANDBOX';
      hasBearerToken: boolean;
      defaultDeliveryArea: string;
      defaultDeliveryAreaId: number;
    };
    updatedAt: string;
  };
  notifications: {
    tenantId: string;
    storeName: string;
    storeSlug: string;
    sandboxMode: boolean;
    smsEnabled: boolean;
    smsProvider: 'BULKSMSBD' | 'SSL_WIRELESS' | 'ALPHA_SMS' | 'SANDBOX';
    hasSmsApiKey: boolean;
    smsApiKeyMasked: string;
    smsSenderId: string;
    smsSid: string;
    whatsappEnabled: boolean;
    whatsappPhoneNumberId: string;
    hasWhatsappAccessToken: boolean;
    whatsappAccessTokenMasked: string;
    whatsappFallbackNumber: string;
    triggers: {
      ORDER_PLACED: boolean;
      ORDER_CONFIRMED: boolean;
      COURIER_BOOKED: boolean;
      ORDER_DELIVERED: boolean;
      ORDER_RETURNED: boolean;
    };
    templates: {
      ORDER_PLACED: string;
      ORDER_CONFIRMED: string;
      COURIER_BOOKED: string;
      ORDER_DELIVERED: string;
      ORDER_RETURNED: string;
    };
    updatedAt: string;
  };
  webhookUrls: {
    steadfast: string;
    pathao: string;
    redx: string;
  };
  parcels: CourierParcelWire[];
  webhookLogs: {
    id: string;
    provider: string;
    orderNumber: string;
    trackingCode: string;
    rawStatus: string;
    mappedStatus: string;
    source: string;
    receivedAt: string;
  }[];
  notificationLogs: CourierNotificationLogWire[];
  stats: {
    totalParcels: number;
    inTransit: number;
    delivered: number;
    returned: number;
    alertsSent: number;
  };
}

@Injectable({
  providedIn: 'root',
})
export class TenantAdminService {
  private readonly fb = inject(FirebaseService);
  private readonly saas = inject(SaasStoreService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  readonly orders = signal<StoreOrder[]>([]);
  readonly incompleteOrders = signal<IncompleteOrder[]>([]);
  readonly products = signal<StoreProduct[]>([]);
  readonly categories = signal<StoreCategory[]>([]);
  readonly customers = signal<StoreCustomer[]>([]);
  private readonly firestorePixelEvents = signal<PixelIsolateEvent[]>([]);
  private readonly serverPixelEvents = signal<PixelIsolateEvent[]>([]);
  readonly pixelSettings = signal<MaskedPixelSettingsView | null>(null);
  readonly pixelMetrics = signal<PixelMetricsSummary | null>(null);
  readonly courierOverview = signal<CourierOverviewWire | null>(null);
  readonly stockMovements = signal<StockMovement[]>([]);
  readonly notifications = signal<TenantNotification[]>([]);
  readonly customerBroadcasts = signal<CustomerBroadcast[]>([]);
  readonly activityLogs = signal<StaffActivityLog[]>([]);
  readonly members = signal<TenantMember[]>([]);
  readonly secrets = signal<TenantSecrets | null>(null);
  readonly loading = signal<boolean>(false);
  readonly fullscreenCustomizerOpen = signal<boolean>(false);

  readonly pixelEvents = computed<PixelIsolateEvent[]>(() => {
    const tenant = this.saas.activeTenant();
    const orderById = new Map<string, StoreOrder>();
    for (const o of this.orders()) {
      orderById.set(o.id, o);
    }

    const byKey = new Map<string, PixelIsolateEvent>();
    for (const fsEvt of this.firestorePixelEvents()) {
      const key = fsEvt.orderId || fsEvt.id;
      const ord = orderById.get(fsEvt.orderId);
      byKey.set(key, {
        ...fsEvt,
        eventId:
          fsEvt.eventId ||
          (tenant ? deterministicMetaEventId(tenant.id, fsEvt.orderId) : fsEvt.id),
        customerName: fsEvt.customerName || ord?.customerName,
        customerPhone: fsEvt.customerPhone || ord?.customerPhone,
        fbp: fsEvt.fbp || ord?.fbp,
        fbc: fsEvt.fbc || ord?.fbc,
        status: normalizePixelState(fsEvt.status),
      });
    }
    for (const srvEvt of this.serverPixelEvents()) {
      const key = srvEvt.orderId || srvEvt.id;
      const ord = orderById.get(srvEvt.orderId);
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          ...srvEvt,
          customerName: srvEvt.customerName || ord?.customerName,
          customerPhone: srvEvt.customerPhone || ord?.customerPhone,
          fbp: srvEvt.fbp || ord?.fbp,
          fbc: srvEvt.fbc || ord?.fbc,
        });
        continue;
      }
      const existingAttempts = existing.dispatchAttempts?.length ?? 0;
      const srvAttempts = srvEvt.dispatchAttempts?.length ?? 0;
      const preferServer =
        srvAttempts >= existingAttempts ||
        srvEvt.status === 'sent' ||
        srvEvt.status === 'suppressed' ||
        srvEvt.status === 'queued' ||
        srvEvt.status === 'sending';
      byKey.set(key, {
        ...existing,
        ...srvEvt,
        customerName: srvEvt.customerName || existing.customerName || ord?.customerName,
        customerPhone: srvEvt.customerPhone || existing.customerPhone || ord?.customerPhone,
        fbp: srvEvt.fbp || existing.fbp || ord?.fbp,
        fbc: srvEvt.fbc || existing.fbc || ord?.fbc,
        status: preferServer ? srvEvt.status : existing.status,
        dispatchAttempts:
          srvAttempts >= existingAttempts
            ? srvEvt.dispatchAttempts
            : existing.dispatchAttempts,
      });
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const ta = new Date(a.eventTime || String(a.createdAt || 0)).getTime() || 0;
      const tb = new Date(b.eventTime || String(b.createdAt || 0)).getTime() || 0;
      return tb - ta;
    });
  });

  readonly unreadOrderCount = computed(
    () => this.orders().filter((o) => !o.isRead).length,
  );
  readonly unreadNotificationCount = computed(
    () => this.notifications().filter((n) => !n.isRead).length,
  );

  private unsubs: Unsubscribe[] = [];
  private boundTenantId: string | null = null;

  constructor() {
    effect(() => {
      const tenant = this.saas.activeTenant();
      const ready = this.fb.authReady();
      const user = this.fb.currentUser();

      if (!ready) return;
      if (!tenant || !user || !user.emailVerified) {
        this.clearListeners();
        return;
      }

      if (this.boundTenantId !== tenant.id) {
        this.bindTenantStreams(tenant);
      }
    });
  }

  private clearListeners(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.boundTenantId = null;
    this.orders.set([]);
    this.incompleteOrders.set([]);
    this.products.set([]);
    this.categories.set([]);
    this.customers.set([]);
    this.firestorePixelEvents.set([]);
    this.serverPixelEvents.set([]);
    this.pixelSettings.set(null);
    this.pixelMetrics.set(null);
    this.stockMovements.set([]);
    this.notifications.set([]);
    this.customerBroadcasts.set([]);
    this.activityLogs.set([]);
    this.members.set([]);
    this.secrets.set(null);
  }

  private isServerBackedTenant(tenant?: Tenant | null): boolean {
    const t = tenant ?? this.saas.activeTenant();
    return !this.fb.isFirebaseNativeAuth() || t?.storageSource === 'SERVER';
  }

  private toTimestampMs(raw: unknown): number {
    if (!raw) return 0;
    if (typeof raw === 'string') {
      const parsed = Date.parse(raw);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    if (typeof raw === 'number') return raw;
    if (typeof raw === 'object' && raw !== null) {
      const ts = raw as { toMillis?: () => number; seconds?: number };
      if (typeof ts.toMillis === 'function') return ts.toMillis();
      if (typeof ts.seconds === 'number') return ts.seconds * 1000;
    }
    return 0;
  }

  private bindTenantStreams(tenant: Tenant): void {
    this.clearListeners();
    this.boundTenantId = tenant.id;
    const tid = tenant.id;
    const user = this.fb.currentUser();

    if (this.isServerBackedTenant(tenant)) {
      void this.loadServerTenantCatalog(tenant);
      void this.refreshPixelWorkspace(tid);
      return;
    }

    this.loading.set(true);
    const isOwner = !!user && tenant.ownerUid === user.uid;
    const isSuper = this.fb.isSuperAdmin();

    // Match firestore.rules allow list: isStaffListed(resource.data) || isBootstrappedAdmin()
    const scopeConstraints: QueryConstraint[] = isSuper && !isOwner
      ? []
      : isOwner
        ? [where('ownerUid', '==', tenant.ownerUid)]
        : [where('staffUids', 'array-contains', user?.uid ?? '__none__')];

    this.unsubs.push(
      this.fb.subscribeCollection<StoreOrder>(
        `tenants/${tid}/orders`,
        scopeConstraints,
        (items) => {
          this.orders.set(items);
          this.loading.set(false);
        },
        () => this.loading.set(false),
      ),
      this.fb.subscribeCollection<IncompleteOrder>(
        `tenants/${tid}/incompleteOrders`,
        scopeConstraints,
        (items) => this.incompleteOrders.set(items),
      ),
      this.fb.subscribeCollection<StoreProduct>(
        `tenants/${tid}/products`,
        scopeConstraints,
        (items) => this.products.set(items),
      ),
      this.fb.subscribeCollection<StoreCategory>(
        `tenants/${tid}/categories`,
        scopeConstraints,
        (items) => this.categories.set([...items].sort((a, b) => a.priority - b.priority)),
      ),
      this.fb.subscribeCollection<StoreCustomer>(
        `tenants/${tid}/customers`,
        scopeConstraints,
        (items) => this.customers.set(items),
      ),
      this.fb.subscribeCollection<PixelIsolateEvent>(
        `tenants/${tid}/pixelIsolateEvents`,
        scopeConstraints,
        (items) => this.firestorePixelEvents.set(items),
      ),
      this.fb.subscribeCollection<StockMovement>(
        `tenants/${tid}/stockMovements`,
        scopeConstraints,
        (items) => this.stockMovements.set(items),
      ),
      this.fb.subscribeCollection<TenantNotification>(
        `tenants/${tid}/notifications`,
        scopeConstraints,
        (items) => this.notifications.set(items),
      ),
      this.fb.subscribeCollection<CustomerBroadcast>(
        `tenants/${tid}/customerBroadcasts`,
        scopeConstraints,
        (items) => this.customerBroadcasts.set(items),
      ),
      this.fb.subscribeCollection<StaffActivityLog>(
        `tenants/${tid}/activityLogs`,
        [...scopeConstraints, limit(150)],
        (items) => {
          const sorted = [...items].sort(
            (a, b) => this.toTimestampMs(b.createdAt) - this.toTimestampMs(a.createdAt),
          );
          this.activityLogs.set(sorted);
        },
        () => {
          // Ignore if activity log stream isn't accessible yet
        },
      ),
    );

    if (isOwner || isSuper) {
      this.unsubs.push(
        this.fb.subscribeCollection<TenantMember>(
          `tenants/${tid}/members`,
          isSuper && !isOwner ? [] : [where('ownerUid', '==', tenant.ownerUid)],
          (items) => this.members.set(items),
        ),
      );

      void this.fb.getDocData<TenantSecrets>(`tenants/${tid}/private`, 'secrets').then((sec) => {
        this.secrets.set(sec);
      });
    }

    void this.refreshPixelWorkspace(tid);
  }

  private async loadServerTenantCatalog(tenant: Tenant): Promise<void> {
    this.loading.set(true);
    try {
      const token = await this.getAuthBearer();
      if (!token) return;
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/catalog`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        categories?: StoreCategory[];
        products?: StoreProduct[];
        orders?: StoreOrder[];
        incompleteOrders?: IncompleteOrder[];
        notifications?: TenantNotification[];
        activityLogs?: StaffActivityLog[];
      };
      this.categories.set([...(data.categories ?? [])].sort((a, b) => a.priority - b.priority));
      this.products.set(data.products ?? []);
      this.orders.set(data.orders ?? []);
      if (Array.isArray(data.incompleteOrders)) {
        this.incompleteOrders.set(data.incompleteOrders);
      }
      if (Array.isArray(data.notifications)) {
        this.notifications.set(data.notifications);
      }
      if (Array.isArray(data.activityLogs)) {
        this.activityLogs.set(data.activityLogs);
      }
    } finally {
      this.loading.set(false);
    }
  }

  logStaffActivity(input: {
    action: StaffActivityAction;
    entityType: StaffActivityEntityType;
    entityId?: string;
    summary: string;
    metadata?: string;
  }): void {
    const tenant = this.saas.activeTenant();
    const user = this.fb.currentUser();
    if (!tenant || !user?.uid || !user.email) return;

    const isSupportMode = this.saas.isSupportMode();
    const matchedMember = this.members().find((m) => m.uid === user.uid);
    const actorRole: StaffActivityLog['actorRole'] = isSupportMode
      ? 'SUPER_ADMIN'
      : tenant.ownerUid === user.uid
        ? 'OWNER'
        : matchedMember?.role ?? 'MANAGER';

    const logId = sanitizeId(`act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
    const entry: StaffActivityLog = {
      id: logId,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids: tenant.staffUids ?? [tenant.ownerUid],
      actorUid: user.uid,
      actorEmail: user.email,
      actorRole,
      isSupportMode,
      action: input.action,
      entityType: input.entityType,
      ...(input.entityId ? { entityId: input.entityId.slice(0, 128) } : {}),
      summary: input.summary.trim().slice(0, 240),
      ...(input.metadata ? { metadata: input.metadata.trim().slice(0, 400) } : {}),
      createdAt: new Date().toISOString(),
    };

    this.activityLogs.update((list) => [entry, ...list].slice(0, 200));

    void (async () => {
      try {
        if (this.isServerBackedTenant(tenant)) {
          const token = await this.getAuthBearer();
          if (!token) return;
          await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/activity-logs`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(entry),
          });
          return;
        }
        await this.fb.setDocData(
          `tenants/${tenant.id}/activityLogs`,
          logId,
          {
            ...entry,
            createdAt: this.fb.serverTime(),
          },
          OperationType.CREATE,
        );
      } catch {
        // Non-blocking audit trail write
      }
    })();
  }

  async updateOrderStatus(
    order: StoreOrder,
    nextStatus: OrderStatus,
    extras?: { courierName?: string; trackingCode?: string; note?: string },
  ): Promise<void> {
    const tid = order.tenantId;
    const prev = order.orderStatus;

    if (this.isServerBackedTenant()) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(
        `/api/v1/merchant/stores/${encodeURIComponent(tid)}/orders/${encodeURIComponent(order.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderStatus: nextStatus,
            ...(extras?.courierName !== undefined ? { courierName: extras.courierName } : {}),
            ...(extras?.trackingCode !== undefined ? { trackingCode: extras.trackingCode } : {}),
            ...(extras?.note !== undefined ? { note: extras.note } : {}),
          }),
        },
      );
      const data = (await resp.json()) as {
        order?: StoreOrder;
        products?: StoreProduct[];
        error?: string;
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Failed to update order status.');
      }
      this.orders.update((list) => list.map((o) => (o.id === order.id ? data.order! : o)));
      if (Array.isArray(data.products)) {
        this.products.set(data.products);
      }
      this.logStaffActivity({
        action: 'ORDER_STATUS_CHANGED',
        entityType: 'ORDER',
        entityId: order.id,
        summary: `Order ${order.orderNumber} changed ${prev} -> ${nextStatus}`,
        metadata: extras?.trackingCode ? `Courier: ${extras.courierName || ''} (${extras.trackingCode})` : undefined,
      });
      void this.refreshPixelWorkspace(tid);
      if (nextStatus === 'CONFIRMED' || nextStatus === 'DELIVERED' || nextStatus === 'RETURN') {
        void this.dispatchLifecycleNotification(data.order, nextStatus);
      }
      return;
    }

    await this.fb.updateDocData(`tenants/${tid}/orders`, order.id, {
      orderStatus: nextStatus,
      isRead: true,
      ...(extras?.courierName !== undefined ? { courierName: extras.courierName } : {}),
      ...(extras?.trackingCode !== undefined ? { trackingCode: extras.trackingCode } : {}),
      ...(extras?.note !== undefined ? { note: extras.note } : {}),
      updatedAt: this.fb.serverTime(),
    });

    // V1->V2 Stock Ledger Hooks: Deduct on CONFIRMED, Restore on CANCELLED / RETURN
    const userUid = this.fb.currentUser()?.uid ?? order.ownerUid;
    if (prev === 'PENDING' && nextStatus === 'CONFIRMED') {
      await this.adjustInventoryForOrder(order, 'SALE', -1, userUid);
    } else if (
      prev !== 'PENDING' &&
      prev !== 'CANCELLED' &&
      prev !== 'RETURN' &&
      (nextStatus === 'CANCELLED' || nextStatus === 'RETURN')
    ) {
      await this.adjustInventoryForOrder(
        order,
        nextStatus === 'CANCELLED' ? 'CANCEL_RESTORE' : 'RETURN_RESTORE',
        1,
        userUid,
      );
    }

    // Meta Pixel Isolate Lifecycle Hook:
    // - Fires on CONFIRMED or DELIVERED depending on store's delayCapiUntil milestone
    // - Auto-suppresses HELD events on CANCELLED / RETURN to protect Meta ROAS
    if (
      nextStatus === 'CONFIRMED' ||
      nextStatus === 'DELIVERED' ||
      nextStatus === 'CANCELLED' ||
      nextStatus === 'RETURN'
    ) {
      await this.syncOrderLifecyclePixelMilestone(order, nextStatus);
    }

    const updatedSnapshot: StoreOrder = {
      ...order,
      orderStatus: nextStatus,
      ...(extras?.courierName !== undefined ? { courierName: extras.courierName } : {}),
      ...(extras?.trackingCode !== undefined ? { trackingCode: extras.trackingCode } : {}),
    };
    await this.syncPublicTrackingSnapshot(updatedSnapshot);
    this.logStaffActivity({
      action: 'ORDER_STATUS_CHANGED',
      entityType: 'ORDER',
      entityId: order.id,
      summary: `Order ${order.orderNumber} changed ${prev} -> ${nextStatus}`,
      metadata: extras?.trackingCode ? `Courier: ${extras.courierName || ''} (${extras.trackingCode})` : undefined,
    });
    if (nextStatus === 'CONFIRMED' || nextStatus === 'DELIVERED' || nextStatus === 'RETURN') {
      void this.dispatchLifecycleNotification(updatedSnapshot, nextStatus);
    }
  }

  private async syncPublicTrackingSnapshot(order: StoreOrder): Promise<void> {
    if (this.isServerBackedTenant()) return;
    if (!order.orderNumber?.trim()) return;
    const tid = order.tenantId;
    const trackingId = trackingDocIdForOrderNumber(order.orderNumber);
    const nowTime = this.fb.serverTime();
    try {
      const existing = await this.fb
        .getDocData<Record<string, unknown>>(`tenants/${tid}/publicTracking`, trackingId)
        .catch(() => null);
      const payload = buildPublicTrackingPayload({
        tenantId: tid,
        ownerUid: order.ownerUid,
        staffUids: order.staffUids,
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerPhone: order.customerPhone,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        deliveryZone: order.deliveryZone,
        courierName: order.courierName,
        trackingCode: order.trackingCode,
        items: order.items ?? [],
        subtotalSaleSnapshot: order.subtotalSaleSnapshot,
        deliveryCharge: order.deliveryCharge,
        discount: order.discount,
        advancePaid: order.advancePaid,
        grandTotal: order.grandTotal,
        createdAt: nowTime,
        updatedAt: nowTime,
      });

      if (!existing) {
        await this.fb.setDocData(
          `tenants/${tid}/publicTracking`,
          trackingId,
          payload,
          OperationType.CREATE,
        );
        return;
      }

      const updateFields: Record<string, unknown> = {
        orderStatus: payload['orderStatus'],
        paymentMethod: payload['paymentMethod'],
        paymentStatus: payload['paymentStatus'],
        deliveryZone: payload['deliveryZone'],
        courierName: typeof payload['courierName'] === 'string' ? payload['courierName'] : '',
        trackingCode: typeof payload['trackingCode'] === 'string' ? payload['trackingCode'] : '',
        itemsCount: payload['itemsCount'],
        itemsSummary: typeof payload['itemsSummary'] === 'string' ? payload['itemsSummary'] : '',
        subtotalSaleSnapshot: payload['subtotalSaleSnapshot'],
        deliveryCharge: payload['deliveryCharge'],
        discount: payload['discount'],
        advancePaid: payload['advancePaid'],
        grandTotal: payload['grandTotal'],
        phoneLast4: typeof payload['phoneLast4'] === 'string' ? payload['phoneLast4'] : '',
        staffUids: payload['staffUids'],
        updatedAt: nowTime,
      };
      await this.fb.updateDocData(`tenants/${tid}/publicTracking`, trackingId, updateFields);
    } catch {
      // Non-blocking public tracking mirror
    }
  }

  private async adjustInventoryForOrder(
    order: StoreOrder,
    movementType: StockMovement['movementType'],
    sign: 1 | -1,
    actorUid: string,
  ): Promise<void> {
    for (const item of order.items) {
      const prod = this.products().find((p) => p.id === item.productId);
      if (prod) {
        const nextStock = Math.max(0, prod.stockQty + sign * item.qty);
        await this.fb.updateDocData(`tenants/${order.tenantId}/products`, prod.id, {
          stockQty: nextStock,
          updatedAt: this.fb.serverTime(),
        });
      }
      const movId = `mov_${order.id}_${item.productId}_${Date.now()}`;
      await this.fb.setDocData(
        `tenants/${order.tenantId}/stockMovements`,
        movId,
        {
          id: movId,
          tenantId: order.tenantId,
          ownerUid: order.ownerUid,
          staffUids: order.staffUids ?? [order.ownerUid],
          productId: item.productId,
          productName: item.name.slice(0, 140),
          movementType,
          qtyDelta: sign * item.qty,
          unitCostSnapshot: item.unitCostSnapshot,
          orderId: order.id,
          actorUid,
          note: `Auto ${movementType} from ${order.orderNumber}`,
          createdAt: this.fb.serverTime(),
        },
        OperationType.CREATE,
      );
    }
  }

  private async adjustInventoryDeltaForOrderEdit(
    order: StoreOrder,
    prevItems: OrderItem[],
    nextItems: OrderItem[],
    actorUid: string,
  ): Promise<void> {
    const oldQty = new Map<string, { qty: number; item: OrderItem }>();
    for (const it of prevItems) {
      const existing = oldQty.get(it.productId);
      oldQty.set(it.productId, { qty: (existing?.qty ?? 0) + it.qty, item: it });
    }
    const newQty = new Map<string, { qty: number; item: OrderItem }>();
    for (const it of nextItems) {
      const existing = newQty.get(it.productId);
      newQty.set(it.productId, { qty: (existing?.qty ?? 0) + it.qty, item: it });
    }
    const allProductIds = new Set([...oldQty.keys(), ...newQty.keys()]);
    for (const productId of allProductIds) {
      const delta = (oldQty.get(productId)?.qty ?? 0) - (newQty.get(productId)?.qty ?? 0);
      if (delta === 0) continue;
      const sampleItem = newQty.get(productId)?.item ?? oldQty.get(productId)?.item;
      const prod = this.products().find((p) => p.id === productId);
      if (prod) {
        const nextStock = Math.max(0, prod.stockQty + delta);
        await this.fb.updateDocData(`tenants/${order.tenantId}/products`, prod.id, {
          stockQty: nextStock,
          updatedAt: this.fb.serverTime(),
        });
      }
      const movId = `mov_edit_${order.id}_${productId}_${Date.now()}`;
      await this.fb.setDocData(
        `tenants/${order.tenantId}/stockMovements`,
        movId,
        {
          id: movId,
          tenantId: order.tenantId,
          ownerUid: order.ownerUid,
          staffUids: order.staffUids ?? [order.ownerUid],
          productId,
          productName: (sampleItem?.name ?? productId).slice(0, 140),
          movementType: delta > 0 ? 'CANCEL_RESTORE' : 'SALE',
          qtyDelta: delta,
          unitCostSnapshot: sampleItem?.unitCostSnapshot ?? 0,
          orderId: order.id,
          actorUid,
          note: `Safe Order Edit delta (${delta > 0 ? '+' : ''}${delta}) on ${order.orderNumber}`,
          createdAt: this.fb.serverTime(),
        },
        OperationType.CREATE,
      );
    }
  }

  async updateOrderDetails(order: StoreOrder, patch: OrderEditPatch): Promise<StoreOrder> {
    const tid = order.tenantId;
    const isTerminal = order.orderStatus === 'CANCELLED' || order.orderStatus === 'RETURN';

    if (this.isServerBackedTenant()) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const payload = isTerminal
        ? {
            ...(patch.adminCallNote !== undefined ? { adminCallNote: patch.adminCallNote } : {}),
            ...(patch.note !== undefined ? { note: patch.note } : {}),
          }
        : patch;
      const resp = await fetch(
        `/api/v1/merchant/stores/${encodeURIComponent(tid)}/orders/${encodeURIComponent(order.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );
      const data = (await resp.json()) as {
        order?: StoreOrder;
        products?: StoreProduct[];
        error?: string;
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Failed to save order changes.');
      }
      this.orders.update((list) => list.map((o) => (o.id === order.id ? data.order! : o)));
      if (Array.isArray(data.products)) {
        this.products.set(data.products);
      }
      this.logStaffActivity({
        action: 'ORDER_EDITED',
        entityType: 'ORDER',
        entityId: order.id,
        summary: `Updated details for order ${order.orderNumber}`,
      });
      return data.order;
    }

    if (isTerminal) {
      const noteUpdate: Record<string, unknown> = {
        updatedAt: this.fb.serverTime(),
      };
      if (patch.adminCallNote !== undefined) {
        noteUpdate['adminCallNote'] = patch.adminCallNote.trim().slice(0, 500);
      }
      if (patch.note !== undefined) {
        noteUpdate['note'] = patch.note.trim().slice(0, 400);
      }
      await this.fb.updateDocData(`tenants/${tid}/orders`, order.id, noteUpdate);
      return {
        ...order,
        ...(patch.adminCallNote !== undefined ? { adminCallNote: patch.adminCallNote.trim().slice(0, 500) } : {}),
        ...(patch.note !== undefined ? { note: patch.note.trim().slice(0, 400) } : {}),
      };
    }

    const nextItems = patch.items && patch.items.length > 0 ? patch.items : order.items;
    const subtotalCostSnapshot = nextItems.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitCostSnapshot) || 0) * Math.max(1, Math.floor(it.qty)),
      0,
    );
    const subtotalSaleSnapshot = nextItems.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitSaleSnapshot) || 0) * Math.max(1, Math.floor(it.qty)),
      0,
    );
    const deliveryCharge = Math.max(
      0,
      Number(patch.deliveryCharge !== undefined ? patch.deliveryCharge : order.deliveryCharge) || 0,
    );
    const discount = Math.max(
      0,
      Number(patch.discount !== undefined ? patch.discount : (order.discount ?? 0)) || 0,
    );
    const grandTotal = Math.max(0, subtotalSaleSnapshot + deliveryCharge - discount);
    const advancePaid = Math.max(
      0,
      Math.min(
        grandTotal,
        Number(patch.advancePaid !== undefined ? patch.advancePaid : (order.advancePaid ?? 0)) || 0,
      ),
    );
    const paymentStatus: PaymentStatus =
      patch.paymentStatus ??
      (advancePaid >= grandTotal && grandTotal > 0
        ? 'PAID'
        : advancePaid > 0
          ? 'PARTIAL_ADVANCE'
          : 'UNPAID');

    const safeCustomerName = (patch.customerName ?? order.customerName).trim().slice(0, 100);
    const safeCustomerPhone = normalizeBdPhone(patch.customerPhone ?? order.customerPhone);
    const safeCustomerAddress = (patch.customerAddress ?? order.customerAddress).trim().slice(0, 300);

    const updatePayload: Record<string, unknown> = {
      customerName: safeCustomerName,
      customerPhone: safeCustomerPhone,
      customerAddress: safeCustomerAddress,
      deliveryZone: patch.deliveryZone ?? order.deliveryZone ?? 'INSIDE_DHAKA',
      deliveryCharge,
      discount,
      items: nextItems,
      subtotalCostSnapshot,
      subtotalSaleSnapshot,
      grandTotal,
      paymentMethod: patch.paymentMethod ?? order.paymentMethod,
      paymentStatus,
      advancePaid,
      transactionId: (patch.transactionId ?? order.transactionId ?? '').trim().slice(0, 80),
      advanceVerified:
        patch.advanceVerified !== undefined ? patch.advanceVerified : Boolean(order.advanceVerified),
      adminCallNote: (patch.adminCallNote ?? order.adminCallNote ?? '').trim().slice(0, 500),
      note: (patch.note ?? order.note ?? '').trim().slice(0, 400),
      isRead: true,
      updatedAt: this.fb.serverTime(),
    };

    await this.fb.updateDocData(`tenants/${tid}/orders`, order.id, updatePayload);

    const wasStockDeducted =
      order.orderStatus !== 'PENDING' &&
      order.orderStatus !== 'CANCELLED' &&
      order.orderStatus !== 'RETURN';
    if (patch.items && wasStockDeducted) {
      const actorUid = this.fb.currentUser()?.uid ?? order.ownerUid;
      await this.adjustInventoryDeltaForOrderEdit(order, order.items, nextItems, actorUid);
    }

    const updatedOrder: StoreOrder = {
      ...order,
      customerName: safeCustomerName,
      customerPhone: safeCustomerPhone,
      customerAddress: safeCustomerAddress,
      deliveryZone: (patch.deliveryZone ?? order.deliveryZone ?? 'INSIDE_DHAKA'),
      deliveryCharge,
      discount,
      items: nextItems,
      subtotalCostSnapshot,
      subtotalSaleSnapshot,
      grandTotal,
      paymentMethod: patch.paymentMethod ?? order.paymentMethod,
      paymentStatus,
      advancePaid,
      transactionId: (patch.transactionId ?? order.transactionId ?? '').trim().slice(0, 80),
      advanceVerified:
        patch.advanceVerified !== undefined ? patch.advanceVerified : Boolean(order.advanceVerified),
      adminCallNote: (patch.adminCallNote ?? order.adminCallNote ?? '').trim().slice(0, 500),
      note: (patch.note ?? order.note ?? '').trim().slice(0, 400),
      isRead: true,
    };
    await this.syncPublicTrackingSnapshot(updatedOrder);
    this.logStaffActivity({
      action: 'ORDER_EDITED',
      entityType: 'ORDER',
      entityId: order.id,
      summary: `Updated details for order ${order.orderNumber}`,
    });
    return updatedOrder;
  }

  async createManualOrder(input: ManualOrderInput): Promise<StoreOrder> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('Active store not loaded.');

    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(input),
      });
      const data = (await resp.json()) as {
        order?: StoreOrder;
        products?: StoreProduct[];
        error?: string;
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Failed to create manual order.');
      }
      this.orders.update((list) => [data.order!, ...list]);
      if (Array.isArray(data.products)) {
        this.products.set(data.products);
      }
      if (input.sourceIncompleteId) {
        this.incompleteOrders.update((list) =>
          list.map((inc) =>
            inc.id === input.sourceIncompleteId
              ? { ...inc, status: 'RECOVERED', note: `Converted to ${data.order!.orderNumber}` }
              : inc,
          ),
        );
      }
      this.logStaffActivity({
        action: 'ORDER_CREATED',
        entityType: 'ORDER',
        entityId: data.order.id,
        summary: `Created manual order ${data.order.orderNumber} (৳${data.order.grandTotal})`,
      });
      void this.refreshPixelWorkspace(tenant.id);
      return data.order;
    }

    const customerPhone = normalizeBdPhone(input.customerPhone);
    const subtotalCostSnapshot = input.items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitCostSnapshot) || 0) * Math.max(1, Math.floor(it.qty)),
      0,
    );
    const subtotalSaleSnapshot = input.items.reduce(
      (sum, it) => sum + Math.max(0, Number(it.unitSaleSnapshot) || 0) * Math.max(1, Math.floor(it.qty)),
      0,
    );
    const deliveryCharge = Math.max(0, Number(input.deliveryCharge) || 0);
    const discount = Math.max(0, Number(input.discount) || 0);
    const grandTotal = Math.max(0, subtotalSaleSnapshot + deliveryCharge - discount);
    const advancePaid = Math.max(0, Math.min(grandTotal, Number(input.advancePaid) || 0));
    const paymentStatus: PaymentStatus =
      input.paymentStatus ??
      (advancePaid >= grandTotal && grandTotal > 0
        ? 'PAID'
        : advancePaid > 0
          ? 'PARTIAL_ADVANCE'
          : 'UNPAID');

    const previousOrderCount = this.orders().filter(
      (o) => normalizeBdPhone(o.customerPhone) === customerPhone,
    ).length;

    const orderId = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
    const nowTime = this.fb.serverTime();
    const staffUids = tenant.staffUids?.length ? tenant.staffUids : [tenant.ownerUid];

    const docPayload: Record<string, unknown> = {
      id: orderId,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids,
      orderNumber,
      customerName: input.customerName.trim().slice(0, 100),
      customerPhone,
      customerAddress: input.customerAddress.trim().slice(0, 300),
      deliveryZone: input.deliveryZone,
      isRepeatCustomer: previousOrderCount > 0,
      previousOrderCount,
      fraudSuccessRate: 100,
      fraudRiskLevel: 'UNKNOWN',
      items: input.items,
      subtotalCostSnapshot,
      subtotalSaleSnapshot,
      deliveryCharge,
      discount,
      grandTotal,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      ...(advancePaid > 0 ? { advancePaid } : {}),
      ...(input.transactionId?.trim() ? { transactionId: input.transactionId.trim().slice(0, 80) } : {}),
      ...(advancePaid > 0 || input.transactionId?.trim()
        ? { advanceVerified: Boolean(input.advanceVerified) }
        : {}),
      orderStatus: input.orderStatus,
      isRead: true,
      ...(input.note?.trim() ? { note: input.note.trim().slice(0, 400) } : {}),
      ...(input.adminCallNote?.trim()
        ? { adminCallNote: input.adminCallNote.trim().slice(0, 500) }
        : {}),
      createdAt: nowTime,
      updatedAt: nowTime,
    };

    await this.fb.setDocData(`tenants/${tenant.id}/orders`, orderId, docPayload, OperationType.CREATE);

    const createdOrder: StoreOrder = {
      id: orderId,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids,
      orderNumber,
      customerName: input.customerName.trim().slice(0, 100),
      customerPhone,
      customerAddress: input.customerAddress.trim().slice(0, 300),
      deliveryZone: input.deliveryZone,
      isRepeatCustomer: previousOrderCount > 0,
      previousOrderCount,
      fraudSuccessRate: 100,
      fraudRiskLevel: 'UNKNOWN',
      items: input.items,
      subtotalCostSnapshot,
      subtotalSaleSnapshot,
      deliveryCharge,
      discount,
      grandTotal,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      advancePaid,
      transactionId: input.transactionId?.trim() || undefined,
      advanceVerified: Boolean(input.advanceVerified),
      orderStatus: input.orderStatus,
      isRead: true,
      note: input.note?.trim() || undefined,
      adminCallNote: input.adminCallNote?.trim() || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (input.orderStatus === 'CONFIRMED') {
      const actorUid = this.fb.currentUser()?.uid ?? tenant.ownerUid;
      await this.adjustInventoryForOrder(createdOrder, 'SALE', -1, actorUid);
      await this.syncOrderLifecyclePixelMilestone(createdOrder, 'CONFIRMED');
    }

    if (input.sourceIncompleteId) {
      const inc = this.incompleteOrders().find((i) => i.id === input.sourceIncompleteId);
      if (inc) {
        await this.updateIncompleteStatus(inc, 'RECOVERED', `Converted to ${orderNumber}`);
      }
    }

    await this.syncPublicTrackingSnapshot(createdOrder);
    this.logStaffActivity({
      action: 'ORDER_CREATED',
      entityType: 'ORDER',
      entityId: createdOrder.id,
      summary: `Created manual order ${createdOrder.orderNumber} (৳${createdOrder.grandTotal})`,
    });
    return createdOrder;
  }

  async bulkUpdateOrderStatus(
    orders: StoreOrder[],
    nextStatus: OrderStatus,
  ): Promise<{ updated: number; skipped: number }> {
    let updated = 0;
    let skipped = 0;
    for (const ord of orders) {
      if (ord.orderStatus === 'CANCELLED' || ord.orderStatus === 'RETURN' || ord.orderStatus === nextStatus) {
        skipped++;
        continue;
      }
      await this.updateOrderStatus(ord, nextStatus);
      updated++;
    }
    return { updated, skipped };
  }

  private async dispatchLifecycleNotification(
    order: StoreOrder,
    status: 'CONFIRMED' | 'DELIVERED' | 'RETURN',
  ): Promise<void> {
    const trigger =
      status === 'CONFIRMED'
        ? 'ORDER_CONFIRMED'
        : status === 'DELIVERED'
          ? 'ORDER_DELIVERED'
          : 'ORDER_RETURNED';
    const tenant = this.saas.activeTenant();
    await this.dispatchOrderNotification({
      trigger,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      amount: order.grandTotal,
      courierName: order.courierName,
      trackingCode: order.trackingCode,
      storeName: tenant?.name,
      storeSlug: tenant?.slug,
    }).catch(() => undefined);
  }

  async refreshCourierOverview(tenantId?: string): Promise<CourierOverviewWire | null> {
    const tid = tenantId || this.saas.activeTenant()?.id;
    if (!tid) return null;
    const token = await this.getAuthBearer();
    if (!token) return null;
    try {
      const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as CourierOverviewWire;
      this.courierOverview.set(data);
      return data;
    } catch {
      return null;
    }
  }

  async updateCourierConfig(patch: Record<string, unknown>): Promise<CourierOverviewWire> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) throw new Error('Active store not loaded.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');
    const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    const data = (await resp.json()) as { overview?: CourierOverviewWire; error?: string };
    if (!resp.ok || !data.overview) {
      throw new Error(data.error || 'Failed to update courier configuration.');
    }
    this.courierOverview.set(data.overview);
    return data.overview;
  }

  async updateNotificationConfig(patch: Record<string, unknown>): Promise<CourierOverviewWire> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) throw new Error('Active store not loaded.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');
    const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/notifications/config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    const data = (await resp.json()) as { overview?: CourierOverviewWire; error?: string };
    if (!resp.ok || !data.overview) {
      throw new Error(data.error || 'Failed to save SMS/WhatsApp settings.');
    }
    this.courierOverview.set(data.overview);
    return data.overview;
  }

  async dispatchOrderNotification(payload: {
    trigger: 'ORDER_PLACED' | 'ORDER_CONFIRMED' | 'COURIER_BOOKED' | 'ORDER_DELIVERED' | 'ORDER_RETURNED' | 'TEST';
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    amount: number;
    courierName?: string;
    trackingCode?: string;
    storeName?: string;
    storeSlug?: string;
    force?: boolean;
  }): Promise<CourierNotificationLogWire[]> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) throw new Error('Active store not loaded.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');
    const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/notifications/dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json()) as { logs?: CourierNotificationLogWire[]; error?: string };
    if (!resp.ok) {
      throw new Error(data.error || 'Could not dispatch alert.');
    }
    void this.refreshCourierOverview(tid);
    return data.logs ?? [];
  }

  async bookCourierSingle(
    order: StoreOrder,
    courierName: string,
    opts?: { manualTrackingCode?: string; forceSandbox?: boolean },
  ): Promise<CourierParcelWire | null> {
    const tenant = this.saas.activeTenant();
    const tid = order.tenantId || tenant?.id;
    if (!tid) throw new Error('Active store not loaded.');
    const token = await this.getAuthBearer();

    if (opts?.manualTrackingCode?.trim()) {
      await this.updateOrderStatus(order, 'SENT_TO_COURIER', {
        courierName,
        trackingCode: opts.manualTrackingCode.trim(),
      });
      return null;
    }

    if (!token) throw new Error('Session expired. Please sign in again.');
    const codDue =
      order.paymentStatus === 'PAID'
        ? 0
        : Math.max(0, Number(order.grandTotal || 0) - Number(order.advancePaid || 0));

    const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        provider: courierName,
        forceSandbox: Boolean(opts?.forceSandbox),
        storeName: tenant?.name,
        storeSlug: tenant?.slug,
        orderId: order.id,
        orderNumber: order.orderNumber,
        recipientName: order.customerName,
        recipientPhone: order.customerPhone,
        recipientAddress: order.customerAddress,
        codAmount: codDue,
        note: order.note || '',
        deliveryZone: order.deliveryZone,
      }),
    });
    const data = (await resp.json()) as { parcel?: CourierParcelWire; error?: string };
    if (!resp.ok || !data.parcel) {
      throw new Error(data.error || `Failed to book parcel with ${courierName}.`);
    }

    await this.updateOrderStatus(order, 'SENT_TO_COURIER', {
      courierName: data.parcel.courierName,
      trackingCode: data.parcel.trackingCode,
    });
    this.logStaffActivity({
      action: 'COURIER_BOOKED',
      entityType: 'COURIER',
      entityId: order.id,
      summary: `Booked ${order.orderNumber} with ${data.parcel.courierName}`,
      metadata: `Tracking: ${data.parcel.trackingCode}`,
    });
    void this.refreshCourierOverview(tid);
    return data.parcel;
  }

  async syncCourierParcelForOrder(order: StoreOrder): Promise<{ rawStatus: string; mappedStatus: string }> {
    const tid = order.tenantId || this.saas.activeTenant()?.id;
    if (!tid) throw new Error('Active store not loaded.');
    let overview = this.courierOverview();
    if (!overview) {
      overview = await this.refreshCourierOverview(tid);
    }
    const parcel = overview?.parcels.find(
      (p) => p.orderId === order.id || p.orderNumber === order.orderNumber || (order.trackingCode && p.trackingCode === order.trackingCode),
    );
    if (!parcel) {
      throw new Error('No live courier consignment found for this order yet.');
    }
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');
    const resp = await fetch(
      `/api/v1/courier/${encodeURIComponent(tid)}/parcels/${encodeURIComponent(parcel.id)}/sync`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const data = (await resp.json()) as { rawStatus?: string; mappedStatus?: string; error?: string };
    if (!resp.ok || !data.mappedStatus) {
      throw new Error(data.error || 'Could not sync live courier status.');
    }
    if (
      (data.mappedStatus === 'DELIVERED' || data.mappedStatus === 'RETURN') &&
      order.orderStatus !== data.mappedStatus
    ) {
      await this.updateOrderStatus(order, data.mappedStatus as OrderStatus);
    }
    void this.refreshCourierOverview(tid);
    return { rawStatus: data.rawStatus || data.mappedStatus, mappedStatus: data.mappedStatus };
  }

  async simulateCourierWebhookForOrder(
    order: StoreOrder,
    rawStatus: 'in_transit' | 'delivered' | 'returned',
  ): Promise<{ mappedStatus: string }> {
    const tid = order.tenantId || this.saas.activeTenant()?.id;
    if (!tid) throw new Error('Active store not loaded.');
    let overview = this.courierOverview();
    if (!overview) {
      overview = await this.refreshCourierOverview(tid);
    }
    const parcel = overview?.parcels.find(
      (p) => p.orderId === order.id || p.orderNumber === order.orderNumber || (order.trackingCode && p.trackingCode === order.trackingCode),
    );
    if (!parcel) {
      throw new Error('Book this order via Live/Sandbox Courier first to simulate webhooks.');
    }
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');
    const resp = await fetch(
      `/api/v1/courier/${encodeURIComponent(tid)}/parcels/${encodeURIComponent(parcel.id)}/simulate-status`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: parcel.provider,
          status: rawStatus,
          orderNumber: order.orderNumber,
          trackingCode: parcel.trackingCode,
        }),
      },
    );
    const data = (await resp.json()) as { mappedStatus?: string; error?: string };
    if (!resp.ok || !data.mappedStatus) {
      throw new Error(data.error || 'Webhook simulation failed.');
    }
    if (
      (data.mappedStatus === 'DELIVERED' || data.mappedStatus === 'RETURN') &&
      order.orderStatus !== data.mappedStatus
    ) {
      await this.updateOrderStatus(order, data.mappedStatus as OrderStatus);
    }
    void this.refreshCourierOverview(tid);
    return { mappedStatus: data.mappedStatus };
  }

  async batchBookCourier(
    orders: StoreOrder[],
    courierName: string,
  ): Promise<{ booked: number; skipped: number; modeLabel: string }> {
    const tenant = this.saas.activeTenant();
    const tid = tenant?.id || orders[0]?.tenantId;
    if (!tid) throw new Error('Active store not loaded.');

    const eligible = orders.filter(
      (ord) => ord.orderStatus !== 'CANCELLED' && ord.orderStatus !== 'RETURN' && !ord.courierName,
    );
    const skipped = orders.length - eligible.length;
    if (eligible.length === 0) {
      return { booked: 0, skipped, modeLabel: 'NONE' };
    }

    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const resp = await fetch(`/api/v1/courier/${encodeURIComponent(tid)}/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        provider: courierName,
        storeName: tenant?.name,
        storeSlug: tenant?.slug,
        orders: eligible.map((ord) => ({
          orderId: ord.id,
          orderNumber: ord.orderNumber,
          recipientName: ord.customerName,
          recipientPhone: ord.customerPhone,
          recipientAddress: ord.customerAddress,
          codAmount:
            ord.paymentStatus === 'PAID'
              ? 0
              : Math.max(0, Number(ord.grandTotal || 0) - Number(ord.advancePaid || 0)),
          note: ord.note || '',
          deliveryZone: ord.deliveryZone,
        })),
      }),
    });
    const data = (await resp.json()) as {
      booked?: CourierParcelWire[];
      errors?: { orderNumber: string; error: string }[];
      error?: string;
    };
    if (!resp.ok || !Array.isArray(data.booked)) {
      throw new Error(data.error || 'Batch courier booking failed.');
    }

    const byOrderNum = new Map<string, CourierParcelWire>();
    for (const p of data.booked) {
      byOrderNum.set(p.orderNumber, p);
    }

    let bookedCount = 0;
    let modeLabel = 'SANDBOX';
    for (const ord of eligible) {
      const parcel = byOrderNum.get(ord.orderNumber);
      if (!parcel) continue;
      modeLabel = parcel.mode;
      await this.updateOrderStatus(ord, 'SENT_TO_COURIER', {
        courierName: parcel.courierName,
        trackingCode: parcel.trackingCode,
      });
      bookedCount++;
    }
    if (bookedCount > 0) {
      this.logStaffActivity({
        action: 'COURIER_BOOKED',
        entityType: 'COURIER',
        summary: `Batch booked ${bookedCount} order(s) with ${courierName}`,
      });
    }
    void this.refreshCourierOverview(tid);
    return { booked: bookedCount, skipped: orders.length - bookedCount, modeLabel };
  }

  async getAuthBearer(): Promise<string | null> {
    const idToken = await this.fb.auth.currentUser?.getIdToken().catch(() => null);
    return idToken || this.fb.authBearerToken();
  }

  private mapWirePixelEvent(wire: ServerPixelEventWire): PixelIsolateEvent {
    const tenant = this.saas.activeTenant();
    return {
      id: wire.id,
      tenantId: wire.tenantId,
      ownerUid: tenant?.ownerUid ?? '',
      staffUids: tenant?.staffUids ?? [],
      orderId: wire.orderId,
      orderNumber: wire.orderNumber,
      pixelId: wire.pixelId,
      eventName: wire.eventName,
      eventId: wire.eventId,
      eventValue: wire.orderValue,
      currency: wire.currency || 'BDT',
      status: normalizePixelState(wire.state),
      isolationEnabled: wire.isolationEnabled,
      delayCapiUntil: wire.delayCapiUntil,
      ...(wire.customerName ? { customerName: wire.customerName } : {}),
      ...(wire.customerPhone ? { customerPhone: wire.customerPhone } : {}),
      ...(wire.customerEmail ? { customerEmail: wire.customerEmail } : {}),
      ...(wire.fbp ? { fbp: wire.fbp } : {}),
      ...(wire.fbc ? { fbc: wire.fbc } : {}),
      ...(wire.clientIp ? { clientIp: wire.clientIp } : {}),
      ...(wire.clientUserAgent ? { clientUserAgent: wire.clientUserAgent } : {}),
      ...(wire.eventSourceUrl ? { eventSourceUrl: wire.eventSourceUrl } : {}),
      eventTime: wire.eventTime,
      ...(wire.confirmedAt ? { confirmedAt: wire.confirmedAt } : {}),
      ...(wire.sentAt ? { sentAt: wire.sentAt } : {}),
      ...(wire.nextRetryAt ? { nextRetryAt: wire.nextRetryAt } : {}),
      retryCount: wire.retryCount ?? 0,
      ...(wire.lastError ? { lastError: wire.lastError } : {}),
      ...(wire.lastResponse ? { lastResponse: wire.lastResponse } : {}),
      ...(wire.fbtraceId ? { fbtraceId: wire.fbtraceId } : {}),
      ...(typeof wire.lastHttpStatus === 'number' ? { lastHttpStatus: wire.lastHttpStatus } : {}),
      dispatchAttempts: wire.attempts ?? [],
      createdAt: wire.createdAt,
      updatedAt: wire.updatedAt,
    };
  }

  private upsertServerPixelEvent(mapped: PixelIsolateEvent): void {
    this.serverPixelEvents.update((list) => {
      const idx = list.findIndex((e) => e.id === mapped.id || e.orderId === mapped.orderId);
      if (idx === -1) return [mapped, ...list];
      const next = [...list];
      next[idx] = mapped;
      return next;
    });
  }

  private async mirrorServerEventToFirestore(mapped: PixelIsolateEvent): Promise<void> {
    if (this.isServerBackedTenant()) return;
    const existing = this.firestorePixelEvents().find(
      (e) => e.id === mapped.id || e.orderId === mapped.orderId,
    );
    if (!existing) return;
    if (normalizePixelState(existing.status) === 'sent' && !this.fb.isSuperAdmin()) {
      return;
    }

    try {
      const safeRetryCount = Math.max(0, Math.min(50, Math.round(mapped.retryCount ?? 0)));
      const safeHttpStatus =
        typeof mapped.lastHttpStatus === 'number'
          ? Math.max(0, Math.min(999, Math.round(mapped.lastHttpStatus)))
          : undefined;
      await this.fb.updateDocData(`tenants/${mapped.tenantId}/pixelIsolateEvents`, existing.id, {
        status: mapped.status,
        ...(mapped.pixelId ? { pixelId: mapped.pixelId.slice(0, 64) } : {}),
        ...(mapped.eventId ? { eventId: mapped.eventId.slice(0, 160) } : {}),
        ...(mapped.delayCapiUntil ? { delayCapiUntil: mapped.delayCapiUntil } : {}),
        ...(mapped.confirmedAt ? { confirmedAt: mapped.confirmedAt.slice(0, 40) } : {}),
        ...(mapped.sentAt ? { sentAt: mapped.sentAt.slice(0, 40) } : {}),
        ...(mapped.nextRetryAt ? { nextRetryAt: mapped.nextRetryAt.slice(0, 40) } : {}),
        retryCount: safeRetryCount,
        ...(mapped.lastError ? { lastError: mapped.lastError.slice(0, 300) } : {}),
        ...(mapped.lastResponse ? { lastResponse: mapped.lastResponse.slice(0, 290) } : {}),
        ...(mapped.fbtraceId ? { fbtraceId: mapped.fbtraceId.slice(0, 128) } : {}),
        ...(safeHttpStatus !== undefined ? { lastHttpStatus: safeHttpStatus } : {}),
        ...(mapped.dispatchAttempts ? { dispatchAttempts: mapped.dispatchAttempts.slice(-12) } : {}),
        updatedAt: this.fb.serverTime(),
      });
    } catch {
      // Server database holds authoritative state; ignore Firestore mirror race
    }
  }

  async refreshPixelWorkspace(tenantId?: string): Promise<void> {
    const tid = tenantId || this.saas.activeTenant()?.id;
    if (!tid) return;
    const token = await this.getAuthBearer();
    if (!token) return;

    try {
      const resp = await fetch(`/api/v1/pixel/events?tenantId=${encodeURIComponent(tid)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        settings?: MaskedPixelSettingsView;
        events?: ServerPixelEventWire[];
        metrics?: PixelMetricsSummary;
      };
      if (data.settings) this.pixelSettings.set(data.settings);
      if (Array.isArray(data.events)) {
        this.serverPixelEvents.set(data.events.map((w) => this.mapWirePixelEvent(w)));
      }
      if (data.metrics) this.pixelMetrics.set(data.metrics);
    } catch {
      // Non-blocking when offline
    }
  }

  async savePixelConfiguration(input: {
    pixelId: string;
    isolationEnabled: boolean;
    delayCapiUntil: DelayCapiMilestone;
    testEventCode?: string;
    accessToken?: string;
    clearAccessToken?: boolean;
  }): Promise<MaskedPixelSettingsView> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const cleanPixelId = input.pixelId.trim();
    const cleanToken = input.accessToken?.trim() ?? '';
    const cleanTestCode = input.testEventCode?.trim() ?? '';

    const resp = await fetch('/api/v1/pixel/settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: tenant.id,
        pixelId: cleanPixelId,
        isolationEnabled: input.isolationEnabled,
        delayCapiUntil: input.delayCapiUntil,
        testEventCode: cleanTestCode,
        ...(cleanToken ? { accessToken: cleanToken } : {}),
        ...(input.clearAccessToken ? { clearAccessToken: true } : {}),
      }),
    });
    const data = (await resp.json()) as { settings?: MaskedPixelSettingsView; error?: string };
    if (!resp.ok || !data.settings) {
      throw new Error(data.error || 'Failed to save Meta Pixel settings.');
    }
    this.pixelSettings.set(data.settings);

    await this.updateTenantSettings({
      pixelPublicConfig: {
        pixelId: cleanPixelId,
        isolateModeEnabled: input.isolationEnabled,
        delayCapiUntil: input.delayCapiUntil,
      },
    });

    if (!this.isServerBackedTenant(tenant)) {
      await this.updateTenantSecrets({
        ...(input.clearAccessToken ? { metaCapiAccessToken: '' } : {}),
        metaTestEventCode: cleanTestCode,
      });
    }

    return data.settings;
  }

  async togglePixelIsolation(isolationEnabled?: boolean): Promise<MaskedPixelSettingsView> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const resp = await fetch('/api/v1/pixel/toggle', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: tenant.id,
        ...(typeof isolationEnabled === 'boolean' ? { isolationEnabled } : {}),
      }),
    });
    const data = (await resp.json()) as { settings?: MaskedPixelSettingsView; error?: string };
    if (!resp.ok || !data.settings) {
      throw new Error(data.error || 'Failed to toggle Pixel Isolate.');
    }
    this.pixelSettings.set(data.settings);
    await this.updateTenantSettings({
      pixelPublicConfig: {
        pixelId: data.settings.pixelId || tenant.pixelPublicConfig?.pixelId || '',
        isolateModeEnabled: data.settings.isolationEnabled,
        delayCapiUntil: data.settings.delayCapiUntil,
      },
    });
    return data.settings;
  }

  async rotateExternalPixelWebhookSecret(): Promise<{
    webhookSecret: string;
    settings: MaskedPixelSettingsView;
  }> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const resp = await fetch('/api/v1/pixel/external-connector/rotate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tenantId: tenant.id }),
    });
    const data = (await resp.json()) as {
      webhookSecret?: string;
      settings?: MaskedPixelSettingsView;
      error?: string;
    };
    if (!resp.ok || !data.webhookSecret || !data.settings) {
      throw new Error(data.error || 'Failed to rotate external webhook secret.');
    }
    this.pixelSettings.set(data.settings);
    return { webhookSecret: data.webhookSecret, settings: data.settings };
  }

  async sendPixelTestEvent(input?: {
    pixelId?: string;
    testEventCode?: string;
    accessToken?: string;
  }): Promise<{
    ok: boolean;
    statusCode?: number;
    eventsReceived?: number;
    fbtraceId?: string;
    testEventCodeUsed?: string;
    reason?: string;
  }> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const resp = await fetch('/api/v1/pixel/test-event', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: tenant.id,
        ...(input?.pixelId?.trim() ? { pixelId: input.pixelId.trim() } : {}),
        ...(input?.testEventCode?.trim() ? { testEventCode: input.testEventCode.trim() } : {}),
        ...(input?.accessToken?.trim() ? { accessToken: input.accessToken.trim() } : {}),
      }),
    });
    const result = (await resp.json()) as {
      ok: boolean;
      statusCode?: number;
      eventsReceived?: number;
      fbtraceId?: string;
      testEventCodeUsed?: string;
      reason?: string;
      error?: string;
    };
    await this.refreshPixelWorkspace(tenant.id);
    if (!resp.ok && !result.reason) {
      return { ok: false, statusCode: resp.status, reason: result.error || 'Test event failed.' };
    }
    return result;
  }

  async syncOrderLifecyclePixelMilestone(order: StoreOrder, nextStatus: OrderStatus): Promise<void> {
    const token = await this.getAuthBearer();
    if (!token) return;

    try {
      const resp = await fetch(
        `/api/v1/pixel/orders/${encodeURIComponent(order.id)}/milestone`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tenantId: order.tenantId,
            orderStatus: nextStatus,
            order: {
              orderNumber: order.orderNumber,
              grandTotal: order.grandTotal,
              customerPhone: order.customerPhone,
              customerName: order.customerName,
              fbp: order.fbp,
              fbc: order.fbc,
              createdAt:
                typeof order.createdAt === 'string'
                  ? order.createdAt
                  : new Date().toISOString(),
            },
          }),
        },
      );
      if (!resp.ok) return;
      const data = (await resp.json()) as { event?: ServerPixelEventWire | null };
      if (data.event) {
        const mapped = this.mapWirePixelEvent(data.event);
        this.upsertServerPixelEvent(mapped);
        await this.mirrorServerEventToFirestore(mapped);
      }
      void this.refreshPixelWorkspace(order.tenantId);
    } catch {
      // Keep order status update non-blocking
    }
  }

  async dispatchPixelEvent(
    evt: PixelIsolateEvent,
    matchedOrder?: StoreOrder,
  ): Promise<PixelIsolateEvent | null> {
    const tenant = this.saas.activeTenant();
    const order = matchedOrder ?? this.orders().find((o) => o.id === evt.orderId);
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const legacyToken = !this.pixelSettings()?.hasAccessToken
      ? this.secrets()?.metaCapiAccessToken?.trim()
      : undefined;

    const resp = await fetch('/api/v1/pixel/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tenantId: evt.tenantId,
        eventId: evt.id,
        orderId: evt.orderId,
        orderNumber: order?.orderNumber || evt.orderNumber || evt.orderId,
        value: order?.grandTotal ?? evt.eventValue,
        currency: evt.currency || 'BDT',
        phone: order?.customerPhone ?? evt.customerPhone,
        customerName: order?.customerName ?? evt.customerName,
        email: evt.customerEmail,
        fbp: order?.fbp ?? evt.fbp,
        fbc: order?.fbc ?? evt.fbc,
        clientIp: evt.clientIp,
        clientUserAgent: evt.clientUserAgent,
        eventSourceUrl: evt.eventSourceUrl,
        eventTime: evt.eventTime || (typeof evt.createdAt === 'string' ? evt.createdAt : undefined),
        pixelId: tenant?.pixelPublicConfig?.pixelId || evt.pixelId || undefined,
        ...(legacyToken ? { accessToken: legacyToken } : {}),
        ...(this.secrets()?.metaTestEventCode ? { testEventCode: this.secrets()?.metaTestEventCode } : {}),
      }),
    });

    const data = (await resp.json()) as {
      dispatched?: boolean;
      reason?: string;
      event?: ServerPixelEventWire;
      error?: string;
    };

    if (data.event) {
      const mapped = this.mapWirePixelEvent(data.event);
      this.upsertServerPixelEvent(mapped);
      await this.mirrorServerEventToFirestore(mapped);
      void this.refreshPixelWorkspace(evt.tenantId);
      return mapped;
    }

    if (!resp.ok) {
      throw new Error(data.reason || data.error || 'Failed to dispatch Pixel CAPI event.');
    }
    return null;
  }

  async retryPixelEvent(evt: PixelIsolateEvent): Promise<PixelIsolateEvent | null> {
    const token = await this.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const resp = await fetch(`/api/v1/pixel/events/${encodeURIComponent(evt.id)}/retry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tenantId: evt.tenantId }),
    });
    const data = (await resp.json()) as { event?: ServerPixelEventWire; reason?: string };
    if (data.event) {
      const mapped = this.mapWirePixelEvent(data.event);
      this.upsertServerPixelEvent(mapped);
      await this.mirrorServerEventToFirestore(mapped);
      void this.refreshPixelWorkspace(evt.tenantId);
      return mapped;
    }
    return this.dispatchPixelEvent(evt);
  }

  async updateIncompleteStatus(
    inc: IncompleteOrder,
    status: IncompleteOrder['status'],
    note?: string,
  ): Promise<void> {
    if (this.isServerBackedTenant()) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(
        `/api/v1/merchant/stores/${encodeURIComponent(inc.tenantId)}/incomplete-orders/${encodeURIComponent(inc.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status,
            ...(note !== undefined ? { note: note.slice(0, 300) } : {}),
          }),
        },
      );
      const data = (await resp.json()) as { incompleteOrder?: IncompleteOrder; error?: string };
      if (!resp.ok || !data.incompleteOrder) {
        throw new Error(data.error || 'Failed to update incomplete order.');
      }
      this.incompleteOrders.update((list) =>
        list.map((i) => (i.id === inc.id ? data.incompleteOrder! : i)),
      );
      return;
    }

    await this.fb.updateDocData(`tenants/${inc.tenantId}/incompleteOrders`, inc.id, {
      status,
      ...(note !== undefined ? { note: note.slice(0, 300) } : {}),
      updatedAt: this.fb.serverTime(),
    });
  }

  async checkFraudForOrder(order: StoreOrder): Promise<FraudCheckResult> {
    const res = await this.runFraudLookup(order.customerPhone);
    const phone = normalizeBdPhone(order.customerPhone);

    await this.fb.updateDocData(`tenants/${order.tenantId}/orders`, order.id, {
      customerPhone: phone,
      note: order.note ?? '',
      updatedAt: this.fb.serverTime(),
    });
    return res;
  }

  async runFraudLookup(phoneRaw: string): Promise<FraudCheckResult> {
    const phone = normalizeBdPhone(phoneRaw);
    const tenantId = this.saas.activeTenant()?.id;
    const fbToken = (await this.fb.auth.currentUser?.getIdToken().catch(() => null)) || this.fb.authBearerToken();
    if (tenantId && fbToken) {
      const resp = await fetch('/api/v1/fraud/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${fbToken}`,
        },
        body: JSON.stringify({ phone, tenantId, mode: 'admin' }),
      });
      if (resp.ok) {
        const d = (await resp.json()) as {
          canonicalPhone: string;
          successRate: number;
          totalOrders: number;
          totalDelivery: number;
          totalCancel: number;
          riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
          dataStatus: string;
          courierSummary?: {
            courier: string;
            orders: number;
            delivery: number;
            cancel: number;
            successRate: number;
          }[];
        };
        return {
          phone: d.canonicalPhone || phone,
          successRate: d.successRate,
          totalParcels: d.totalOrders,
          delivered: d.totalDelivery,
          cancelled: d.totalCancel,
          riskLevel: d.riskLevel,
          source: 'LIVE_API',
          couriers: (d.courierSummary ?? []).map((c) => ({
            name: c.courier,
            total: c.orders,
            delivered: c.delivery,
            cancelled: c.cancel,
            successRate: c.successRate,
          })),
          checkedAt: new Date().toISOString(),
        };
      }
    }

    return firstValueFrom(
      this.http.post<FraudCheckResult>('/api/v1/storefront/fraud-check', {
        phone,
        tenantId: tenantId || 'platform_public',
      }),
    );
  }

  async saveProduct(data: {
    id?: string;
    name: string;
    categoryId: string;
    categoryName: string;
    sku: string;
    regularPrice: number;
    salePrice: number;
    purchaseCost: number;
    stockQty: number;
    lowStockThreshold: number;
    desktopImage: string;
    description: string;
    status: 'ACTIVE' | 'DRAFT' | 'INACTIVE';
  }): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const isEdit = Boolean(data.id);
    const id = data.id || `prod_${sanitizeId(data.name)}_${Date.now().toString().slice(-4)}`;
    const slug = sanitizeId(data.name) || id;

    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const existing = this.products().find((p) => p.id === id);
      const payload: StoreProduct = {
        id,
        tenantId: tenant.id,
        ownerUid: tenant.ownerUid,
        staffUids: tenant.staffUids,
        name: data.name.trim(),
        slug,
        categoryId: data.categoryId,
        categoryName: data.categoryName,
        sku: data.sku.trim(),
        regularPrice: Number(data.regularPrice),
        salePrice: Number(data.salePrice),
        purchaseCost: Number(data.purchaseCost),
        stockQty: Number(data.stockQty),
        openingStock: existing?.openingStock ?? Number(data.stockQty),
        lowStockThreshold: Number(data.lowStockThreshold),
        desktopImage: data.desktopImage.trim() || '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
        description: data.description.trim(),
        tags: existing?.tags ?? [],
        variants: existing?.variants ?? [],
        status: data.status,
      };
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ product: payload }),
      });
      const resData = (await resp.json()) as { products?: StoreProduct[]; error?: string };
      if (!resp.ok || !resData.products) {
        throw new Error(resData.error || 'Failed to save product.');
      }
      this.products.set(resData.products);
      this.logStaffActivity({
        action: isEdit ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
        entityType: 'PRODUCT',
        entityId: id,
        summary: `${isEdit ? 'Updated' : 'Created'} product "${data.name.trim()}" (৳${data.salePrice})`,
      });
      return;
    }

    if (data.id) {
      await this.fb.updateDocData(`tenants/${tenant.id}/products`, id, {
        name: data.name.trim(),
        slug,
        categoryId: data.categoryId,
        categoryName: data.categoryName,
        sku: data.sku.trim(),
        regularPrice: Number(data.regularPrice),
        salePrice: Number(data.salePrice),
        purchaseCost: Number(data.purchaseCost),
        stockQty: Number(data.stockQty),
        lowStockThreshold: Number(data.lowStockThreshold),
        desktopImage: data.desktopImage.trim(),
        description: data.description.trim(),
        status: data.status,
        updatedAt: this.fb.serverTime(),
      });
    } else {
      await this.fb.setDocData(
        `tenants/${tenant.id}/products`,
        id,
        {
          id,
          tenantId: tenant.id,
          ownerUid: tenant.ownerUid,
          staffUids: tenant.staffUids,
          name: data.name.trim(),
          slug,
          categoryId: data.categoryId,
          categoryName: data.categoryName,
          sku: data.sku.trim(),
          regularPrice: Number(data.regularPrice),
          salePrice: Number(data.salePrice),
          purchaseCost: Number(data.purchaseCost),
          stockQty: Number(data.stockQty),
          openingStock: Number(data.stockQty),
          lowStockThreshold: Number(data.lowStockThreshold),
          desktopImage: data.desktopImage.trim() || '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
          description: data.description.trim(),
          tags: [],
          variants: [],
          status: data.status,
          createdAt: this.fb.serverTime(),
          updatedAt: this.fb.serverTime(),
        },
        OperationType.CREATE,
      );
    }
    this.logStaffActivity({
      action: isEdit ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
      entityType: 'PRODUCT',
      entityId: id,
      summary: `${isEdit ? 'Updated' : 'Created'} product "${data.name.trim()}" (৳${data.salePrice})`,
    });
  }

  async bulkImportProducts(
    rows: ParsedProductImportRow[],
  ): Promise<{ imported: number; createdCategories: number }> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const validRows = rows.filter((r) => r.valid).slice(0, 300);
    if (validRows.length === 0) {
      throw new Error('No valid product rows found to import.');
    }

    const catByName = new Map<string, StoreCategory>();
    for (const c of this.categories()) {
      catByName.set(c.name.trim().toLowerCase(), c);
    }
    let createdCategories = 0;
    const neededCatNames = Array.from(
      new Set(validRows.map((r) => r.categoryName.trim() || 'General')),
    );
    for (const catName of neededCatNames) {
      if (!catByName.has(catName.toLowerCase())) {
        await this.saveCategory(catName);
        createdCategories += 1;
        const created = this.categories().find(
          (c) => c.name.trim().toLowerCase() === catName.toLowerCase(),
        );
        if (created) {
          catByName.set(catName.toLowerCase(), created);
        }
      }
    }

    const nowTs = Date.now().toString(36);
    const payloads: StoreProduct[] = validRows.map((r, i) => {
      const cat = catByName.get((r.categoryName || 'General').toLowerCase());
      const safeStem = sanitizeId(r.name).slice(0, 36) || 'item';
      const id = `prod_${safeStem}_${nowTs}_${i}`;
      return {
        id,
        tenantId: tenant.id,
        ownerUid: tenant.ownerUid,
        staffUids: tenant.staffUids ?? [tenant.ownerUid],
        name: r.name.trim().slice(0, 140),
        slug: `${safeStem}-${i}`,
        categoryId: cat?.id ?? '',
        categoryName: cat?.name ?? r.categoryName,
        sku: r.sku || `SKU-${nowTs.toUpperCase()}-${i + 1}`,
        regularPrice: r.regularPrice,
        salePrice: r.salePrice,
        purchaseCost: Math.round(r.salePrice * 0.68),
        stockQty: r.stockQty,
        openingStock: r.stockQty,
        lowStockThreshold: 5,
        desktopImage:
          r.desktopImage || '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
        description: r.description,
        tags: ['featured'],
        variants: [],
        status: 'ACTIVE',
      };
    });

    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/products/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ products: payloads }),
      });
      const resData = (await resp.json()) as {
        importedCount?: number;
        products?: StoreProduct[];
        error?: string;
      };
      if (!resp.ok || !Array.isArray(resData.products)) {
        throw new Error(resData.error || 'Bulk CSV import failed.');
      }
      this.products.set(resData.products);
      this.logStaffActivity({
        action: 'PRODUCT_BULK_IMPORTED',
        entityType: 'PRODUCT',
        summary: `Bulk imported ${payloads.length} products via CSV`,
      });
      return { imported: resData.importedCount ?? payloads.length, createdCategories };
    }

    for (let i = 0; i < payloads.length; i += 10) {
      const chunk = payloads.slice(i, i + 10);
      await Promise.all(
        chunk.map((p) =>
          this.fb.setDocData(
            `tenants/${tenant.id}/products`,
            p.id,
            {
              ...p,
              createdAt: this.fb.serverTime(),
              updatedAt: this.fb.serverTime(),
            },
            OperationType.CREATE,
          ),
        ),
      );
    }

    this.logStaffActivity({
      action: 'PRODUCT_BULK_IMPORTED',
      entityType: 'PRODUCT',
      summary: `Bulk imported ${payloads.length} products via CSV`,
    });
    return { imported: payloads.length, createdCategories };
  }

  async quickUpdateStock(product: StoreProduct, nextQty: number): Promise<void> {
    const safeQty = Math.max(0, Math.floor(nextQty));
    const prevQty = product.stockQty;
    if (this.isServerBackedTenant()) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(product.tenantId)}/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ product: { ...product, stockQty: safeQty } }),
      });
      const resData = (await resp.json()) as { products?: StoreProduct[]; error?: string };
      if (!resp.ok || !resData.products) {
        throw new Error(resData.error || 'Failed to update stock.');
      }
      this.products.set(resData.products);
      this.logStaffActivity({
        action: 'STOCK_ADJUSTED',
        entityType: 'PRODUCT',
        entityId: product.id,
        summary: `Adjusted stock for "${product.name}": ${prevQty} -> ${safeQty}`,
      });
      return;
    }

    await this.fb.updateDocData(`tenants/${product.tenantId}/products`, product.id, {
      stockQty: safeQty,
      updatedAt: this.fb.serverTime(),
    });
    const movId = `mov_adj_${product.id}_${Date.now()}`;
    await this.fb.setDocData(
      `tenants/${product.tenantId}/stockMovements`,
      movId,
      {
        id: movId,
        tenantId: product.tenantId,
        ownerUid: product.ownerUid,
        staffUids: product.staffUids ?? [product.ownerUid],
        productId: product.id,
        productName: product.name.slice(0, 140),
        movementType: 'MANUAL_ADJUST',
        qtyDelta: safeQty - prevQty,
        unitCostSnapshot: product.purchaseCost,
        actorUid: this.fb.currentUser()?.uid ?? product.ownerUid,
        note: `Inline stock adjustment to ${safeQty}`,
        createdAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
    this.logStaffActivity({
      action: 'STOCK_ADJUSTED',
      entityType: 'PRODUCT',
      entityId: product.id,
      summary: `Adjusted stock for "${product.name}": ${prevQty} -> ${safeQty}`,
    });
  }

  async saveCategory(name: string, imageUrl?: string): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const slug = sanitizeId(name);
    const id = `cat_${slug}_${Date.now().toString().slice(-3)}`;

    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category: {
            id,
            tenantId: tenant.id,
            ownerUid: tenant.ownerUid,
            staffUids: tenant.staffUids,
            name: name.trim(),
            slug,
            imageUrl: imageUrl || '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
            priority: this.categories().length + 1,
            active: true,
          },
        }),
      });
      const resData = (await resp.json()) as { categories?: StoreCategory[]; error?: string };
      if (!resp.ok || !resData.categories) {
        throw new Error(resData.error || 'Failed to save category.');
      }
      this.categories.set([...resData.categories].sort((a, b) => a.priority - b.priority));
      return;
    }

    const localCat: StoreCategory = {
      id,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids: tenant.staffUids ?? [tenant.ownerUid],
      name: name.trim(),
      slug,
      imageUrl: imageUrl || '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
      priority: this.categories().length + 1,
      active: true,
    };

    await this.fb.setDocData(
      `tenants/${tenant.id}/categories`,
      id,
      {
        ...localCat,
        createdAt: this.fb.serverTime(),
        updatedAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
    if (!this.categories().some((c) => c.id === id)) {
      this.categories.update((list) => [...list, localCat].sort((a, b) => a.priority - b.priority));
    }
  }

  async updateTenantSettings(patch: Partial<Tenant>): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const changedKeys = Object.keys(patch).slice(0, 4).join(', ') || 'store config';

    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (!token) {
        throw new Error('Session expired. Please sign in again.');
      }
      const resp = await fetch(`/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ patch }),
      });
      const data = (await resp.json()) as { store?: Tenant; error?: string };
      if (!resp.ok || !data.store) {
        throw new Error(data.error || 'Unable to publish store changes.');
      }
      this.saas.activeTenant.set(data.store);
      this.saas.myTenants.update((list) =>
        list.map((t) => (t.id === data.store!.id ? data.store! : t)),
      );
      this.saas.allTenants.update((list) =>
        list.map((t) => (t.id === data.store!.id ? data.store! : t)),
      );
      this.logStaffActivity({
        action: 'SETTINGS_UPDATED',
        entityType: 'SETTINGS',
        entityId: tenant.id,
        summary: `Updated store settings (${changedKeys})`,
      });
      return;
    }

    await this.fb.updateDocData('tenants', tenant.id, {
      ...patch,
      updatedAt: this.fb.serverTime(),
    });
    this.logStaffActivity({
      action: 'SETTINGS_UPDATED',
      entityType: 'SETTINGS',
      entityId: tenant.id,
      summary: `Updated store settings (${changedKeys})`,
    });
    if (
      typeof patch.customDomain === 'string' &&
      patch.customDomain.trim() !== (tenant.customDomain ?? '').trim()
    ) {
      const nextDomain = patch.customDomain.trim();
      void this.saas.emitSuperAdminAlert({
        type: 'DOMAIN_UPDATE',
        title: nextDomain
          ? `Custom Domain Requested: ${nextDomain}`
          : `Custom Domain Removed: ${tenant.name}`,
        body: nextDomain
          ? `${tenant.name} (/${tenant.slug}) connected custom domain ${nextDomain} for DNS verification.`
          : `${tenant.name} (/${tenant.slug}) cleared its custom domain mapping.`,
        tenantId: tenant.id,
        tenantName: tenant.name,
        targetTab: 'tenants',
      });
    }
    const user = this.fb.currentUser();
    if (user) {
      await this.saas.refreshUserContext(user.uid, this.fb.isSuperAdmin());
    }
  }

  async updateTenantThemeConfig(themeConfig: StoreThemeConfig, storeFontEn?: string, storeFontBn?: string): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    await this.updateTenantSettings({
      themeConfig,
      ...(storeFontEn ? { storeFontEn } : {}),
      ...(storeFontBn ? { storeFontBn } : {}),
    });
  }

  async updateTenantSecrets(patch: Partial<TenantSecrets>): Promise<void> {
    const tenant = this.saas.activeTenant();
    const user = this.fb.currentUser();
    if (!tenant || !user?.email) return;

    if (this.isServerBackedTenant(tenant)) {
      const current = this.secrets();
      this.secrets.set({
        ...(current ?? {
          tenantId: tenant.id,
          ownerUid: tenant.ownerUid,
          ownerEmail: user.email,
        }),
        ...patch,
      } as TenantSecrets);
      return;
    }

    const current = this.secrets();
    if (current) {
      await this.fb.updateDocData(`tenants/${tenant.id}/private`, 'secrets', {
        ...current,
        ...patch,
        updatedAt: this.fb.serverTime(),
      });
    } else {
      await this.fb.setDocData(
        `tenants/${tenant.id}/private`,
        'secrets',
        {
          tenantId: tenant.id,
          ownerUid: tenant.ownerUid,
          ownerEmail: user.email,
          ...patch,
          updatedAt: this.fb.serverTime(),
        },
        OperationType.CREATE,
      );
    }
    const updated = await this.fb.getDocData<TenantSecrets>(`tenants/${tenant.id}/private`, 'secrets');
    this.secrets.set(updated);
  }

  async submitUnlockRequest(params: {
    requestType: 'PACKAGE_UPGRADE' | 'FEATURE_UNLOCK' | 'THEME_UNLOCK' | 'BLOCK_UNLOCK';
    targetKey: string;
    targetLabel: string;
    amountBdt: number;
    paymentMethod: 'BKASH_MANUAL' | 'NAGAD_MANUAL' | 'BANK_TRANSFER' | 'AUTO_GATEWAY';
    trxId: string;
    senderPhone: string;
    billingCycleMonths?: number;
  }): Promise<void> {
    const tenant = this.saas.activeTenant();
    const user = this.fb.currentUser();
    if (!tenant || !user) throw new Error('Sign in required.');

    await this.saas.submitSubscriptionRequest({
      tenant,
      requestType: params.requestType,
      targetKey: params.targetKey,
      targetLabel: params.targetLabel,
      amountBdt: Number(params.amountBdt),
      paymentMethod: params.paymentMethod,
      trxId: params.trxId,
      senderPhone: params.senderPhone,
      billingCycleMonths: params.billingCycleMonths,
    });
  }

  async ensureGracePeriodNotification(graceDaysLeft: number, expiresAtIso: string | null): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const dateKey = (expiresAtIso ? expiresAtIso.slice(0, 10) : new Date().toISOString().slice(0, 10)).replace(/[^0-9]/g, '');
    const notifId = `notif_grace_${dateKey || 'active'}`;
    if (this.notifications().some((n) => n.id === notifId)) {
      return;
    }

    const title = `Subscription Expired — ${graceDaysLeft} Extra Grace Day${graceDaysLeft === 1 ? '' : 's'} Left`;
    const body = `Your package validity has ended. Renew within ${graceDaysLeft} day(s) from Billing to keep Store Admin unlocked. Your storefront remains online.`;

    if (this.isServerBackedTenant(tenant)) {
      this.notifications.update((list) => [
        {
          id: notifId,
          tenantId: tenant.id,
          ownerUid: tenant.ownerUid,
          staffUids: tenant.staffUids,
          type: 'SYSTEM',
          title,
          body,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...list,
      ]);
      return;
    }

    try {
      await this.fb.setDocData(
        `tenants/${tenant.id}/notifications`,
        notifId,
        {
          id: notifId,
          tenantId: tenant.id,
          ownerUid: tenant.ownerUid,
          staffUids: tenant.staffUids ?? [tenant.ownerUid],
          type: 'SYSTEM',
          title,
          body,
          isRead: false,
          createdAt: this.fb.serverTime(),
        },
        OperationType.CREATE,
      );
    } catch {
      // Ignore duplicate creation race if already present in Firestore
    }
  }

  async addStaffMember(uid: string, displayName: string, email: string, role: TenantRole): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const cleanUid = sanitizeId(uid);
    if (!cleanUid) throw new Error('Valid staff UID is required.');

    if (this.isServerBackedTenant(tenant)) {
      throw new Error('Staff UID invitation is supported for Firebase-backed stores.');
    }

    const nextStaffUids = Array.from(new Set([...(tenant.staffUids ?? [tenant.ownerUid]), cleanUid])).slice(0, 10);
    await this.fb.updateDocData('tenants', tenant.id, {
      staffUids: nextStaffUids,
      updatedAt: this.fb.serverTime(),
    });

    await this.fb.setDocData(
      `tenants/${tenant.id}/members`,
      cleanUid,
      {
        uid: cleanUid,
        tenantId: tenant.id,
        ownerUid: tenant.ownerUid,
        displayName: displayName.trim(),
        email: email.trim(),
        role,
        status: 'ACTIVE',
        createdAt: this.fb.serverTime(),
        updatedAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
    this.logStaffActivity({
      action: 'STAFF_ADDED',
      entityType: 'STAFF',
      entityId: cleanUid,
      summary: `Added staff member ${displayName.trim()} (${role})`,
      metadata: email.trim(),
    });
  }

  async markNotificationRead(n: TenantNotification): Promise<void> {
    if (n.isRead) return;
    const tenant = this.saas.activeTenant();
    this.notifications.update((list) =>
      list.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)),
    );
    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (token && tenant) {
        void fetch(
          `/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/notifications/${encodeURIComponent(n.id)}/read`,
          { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } },
        ).catch(() => undefined);
      }
      return;
    }
    await this.fb.updateDocData(`tenants/${n.tenantId}/notifications`, n.id, {
      isRead: true,
    });
  }

  async markAllNotificationsRead(): Promise<void> {
    const unread = this.notifications().filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const tenant = this.saas.activeTenant();
    this.notifications.update((list) => list.map((item) => ({ ...item, isRead: true })));
    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (token && tenant) {
        void fetch(
          `/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/notifications/read-all`,
          { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } },
        ).catch(() => undefined);
      }
      return;
    }
    await Promise.all(
      unread.map((n) =>
        this.fb
          .updateDocData(`tenants/${n.tenantId}/notifications`, n.id, { isRead: true })
          .catch(() => undefined),
      ),
    );
  }

  async markNotificationsRead(items: TenantNotification[]): Promise<void> {
    const unread = items.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const tenant = this.saas.activeTenant();
    const idSet = new Set(unread.map((n) => n.id));
    this.notifications.update((list) =>
      list.map((item) => (idSet.has(item.id) ? { ...item, isRead: true } : item)),
    );
    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (token && tenant) {
        void fetch(
          `/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/notifications/bulk-action`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ action: 'mark_read', ids: unread.map((n) => n.id) }),
          },
        ).catch(() => undefined);
      }
      return;
    }
    await Promise.all(
      unread.map((n) =>
        this.fb
          .updateDocData(`tenants/${n.tenantId}/notifications`, n.id, { isRead: true })
          .catch(() => undefined),
      ),
    );
  }

  async deleteNotification(n: TenantNotification): Promise<void> {
    await this.deleteNotifications([n]);
  }

  async deleteNotifications(items: TenantNotification[]): Promise<void> {
    if (items.length === 0) return;
    const tenant = this.saas.activeTenant();
    const idSet = new Set(items.map((n) => n.id));
    this.notifications.update((list) => list.filter((item) => !idSet.has(item.id)));
    if (this.isServerBackedTenant(tenant)) {
      const token = await this.getAuthBearer();
      if (token && tenant) {
        void fetch(
          `/api/v1/merchant/stores/${encodeURIComponent(tenant.id)}/notifications/bulk-action`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ action: 'delete', ids: items.map((n) => n.id) }),
          },
        ).catch(() => undefined);
      }
      return;
    }
    await Promise.all(
      items.map((n) =>
        this.fb.deleteDocData(`tenants/${n.tenantId}/notifications`, n.id).catch(() => undefined),
      ),
    );
  }

  async createStoreNotification(params: {
    type: TenantNotificationType;
    title: string;
    body: string;
  }): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: TenantNotification = {
      id,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids: tenant.staffUids ?? [tenant.ownerUid],
      type: params.type,
      title: params.title.trim().slice(0, 120),
      body: params.body.trim().slice(0, 300),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    if (params.type === 'FRAUD_ALERT' && this.fb.isFirebaseNativeAuth()) {
      void this.saas.emitSuperAdminAlert({
        type: 'FRAUD_EVENT',
        title: record.title,
        body: `${tenant.name}: ${record.body}`,
        tenantId: tenant.id,
        tenantName: tenant.name,
        targetTab: 'fraud_hub',
      });
    }
    if (!this.fb.isFirebaseNativeAuth() || tenant.storageSource === 'SERVER') {
      this.notifications.update((list) => [record, ...list]);
      return;
    }
    await this.fb.setDocData(
      `tenants/${tenant.id}/notifications`,
      id,
      {
        ...record,
        createdAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
  }

  async scanLowStockAlerts(): Promise<number> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return 0;
    const defaultThreshold = tenant.productSettings?.defaultLowStockThreshold ?? 5;
    const lowProducts = this.products().filter(
      (p) => p.status === 'ACTIVE' && p.stockQty <= (p.lowStockThreshold ?? defaultThreshold),
    );
    if (lowProducts.length === 0) return 0;
    const names = lowProducts.slice(0, 3).map((p) => `${p.name} (${p.stockQty})`).join(', ');
    await this.createStoreNotification({
      type: 'LOW_STOCK',
      title: `Low Stock Alert: ${lowProducts.length} Product${lowProducts.length > 1 ? 's' : ''}`,
      body: `${names}${lowProducts.length > 3 ? ` +${lowProducts.length - 3} more` : ''}`,
    });
    return lowProducts.length;
  }

  async saveNotificationPrefs(prefs: NotificationAutomationPrefs): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    await this.updateTenantSettings({
      orderSettings: {
        ...(tenant.orderSettings ?? {
          autoConfirm: false,
          duplicateGuardMinutes: 15,
          preOrderEnabled: false,
        }),
        notificationPrefs: prefs,
      },
    });
  }

  async createCustomerBroadcast(input: {
    title: string;
    body: string;
    badgeText?: string;
    actionUrl?: string;
    actionLabel?: string;
  }): Promise<CustomerBroadcast> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('Select a store first.');
    const id = `cb_${Date.now()}`;
    const doc: CustomerBroadcast = {
      id,
      tenantId: tenant.id,
      ownerUid: tenant.ownerUid,
      staffUids: tenant.staffUids ?? [tenant.ownerUid],
      title: input.title.trim().slice(0, 120),
      body: input.body.trim().slice(0, 360),
      ...(input.badgeText?.trim() ? { badgeText: input.badgeText.trim().slice(0, 32) } : {}),
      ...(input.actionUrl?.trim() ? { actionUrl: input.actionUrl.trim().slice(0, 300) } : {}),
      ...(input.actionLabel?.trim() ? { actionLabel: input.actionLabel.trim().slice(0, 48) } : {}),
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!this.fb.isFirebaseNativeAuth() || tenant.storageSource === 'SERVER') {
      this.customerBroadcasts.update((list) => [doc, ...list]);
      return doc;
    }
    await this.fb.setDocData(
      `tenants/${tenant.id}/customerBroadcasts`,
      id,
      {
        ...doc,
        createdAt: this.fb.serverTime(),
        updatedAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
    return doc;
  }

  async toggleCustomerBroadcast(b: CustomerBroadcast): Promise<void> {
    const nextActive = !b.active;
    const tenant = this.saas.activeTenant();
    this.customerBroadcasts.update((list) =>
      list.map((item) => (item.id === b.id ? { ...item, active: nextActive } : item)),
    );
    if (!this.fb.isFirebaseNativeAuth() || tenant?.storageSource === 'SERVER') return;
    await this.fb.updateDocData(`tenants/${b.tenantId}/customerBroadcasts`, b.id, {
      active: nextActive,
      updatedAt: this.fb.serverTime(),
    });
  }

  async deleteCustomerBroadcast(b: CustomerBroadcast): Promise<void> {
    const tenant = this.saas.activeTenant();
    this.customerBroadcasts.update((list) => list.filter((item) => item.id !== b.id));
    if (!this.fb.isFirebaseNativeAuth() || tenant?.storageSource === 'SERVER') return;
    await this.fb.deleteDocData(`tenants/${b.tenantId}/customerBroadcasts`, b.id);
  }

  async submitSupportTicket(subject: string, message: string, priority: 'LOW' | 'NORMAL' | 'URGENT'): Promise<void> {
    const tenant = this.saas.activeTenant();
    const user = this.fb.currentUser();
    if (!tenant || !user) return;
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (!this.fb.isFirebaseNativeAuth() || tenant.storageSource === 'SERVER') {
      const token = this.fb.authBearerToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const resp = await fetch('/api/v1/merchant/support-tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tenantId: tenant.id,
          subject: cleanSubject,
          message: cleanMessage,
          priority,
        }),
      });
      const data = (await resp.json()) as { ticket?: import('../../../core/models/saas.models').SupportTicket; error?: string };
      if (!resp.ok || !data.ticket) {
        throw new Error(data.error || 'Unable to submit support ticket.');
      }
      this.saas.supportTickets.update((list) => [data.ticket!, ...list]);
      this.toast.show('Ticket submitted', cleanSubject, 'success');
      return;
    }

    const id = `tkt_${Date.now()}`;
    await this.fb.setDocData(
      'supportTickets',
      id,
      {
        id,
        tenantId: tenant.id,
        tenantName: tenant.name,
        authorUid: user.uid,
        subject: cleanSubject,
        message: cleanMessage,
        priority,
        status: 'OPEN',
        adminReply: '',
        createdAt: this.fb.serverTime(),
        updatedAt: this.fb.serverTime(),
      },
      OperationType.CREATE,
    );
    await this.saas.emitSuperAdminAlert({
      type: 'SUPPORT_TICKET',
      title: `[${priority}] Support Ticket: ${cleanSubject}`,
      body: `${tenant.name}: ${cleanMessage.slice(0, 180)}`,
      tenantId: tenant.id,
      tenantName: tenant.name,
      targetTab: 'support',
    });
    await this.saas.refreshUserContext(user.uid, this.fb.isSuperAdmin());
    this.toast.show('Ticket submitted', cleanSubject, 'success');
  }
}
