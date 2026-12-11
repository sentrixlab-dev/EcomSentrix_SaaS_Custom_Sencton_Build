import express from 'express';
import type { ResolvedFraudActor } from '../fraud/routes';
import {
  applyCourierStatusUpdate,
  bookCourierParcel,
  dispatchOrderNotification,
  getTenantCourierOverview,
  normalizeCourierProvider,
  syncParcelStatusFromProvider,
  upsertTenantCourierConfig,
  upsertTenantNotificationConfig,
  verifyCourierWebhookSecret,
} from './engine';
import type {
  CourierProvider,
  MappedOrderLifecycleStatus,
  OrderAlertTrigger,
} from './types';

export interface CourierRouterDeps {
  resolveAuthenticatedActor: (req: express.Request) => Promise<ResolvedFraudActor | null>;
  onOrderStatusSynced?: (payload: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    mappedOrderStatus: MappedOrderLifecycleStatus;
    courierName: string;
    trackingCode: string;
    rawStatus: string;
  }) => Promise<void> | void;
}

function getOriginFromReq(req: express.Request): string {
  const envUrl = process.env['APP_URL']?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/+$/, '');
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = fwdProto === 'https' || req.secure ? 'https' : req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function extractWebhookSecret(req: express.Request): string {
  const direct =
    req.headers['x-courier-webhook-secret'] ||
    req.headers['x-pathao-signature'] ||
    req.headers['x-webhook-secret'];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const qSecret = req.query['secret'];
  if (typeof qSecret === 'string' && qSecret.trim()) return qSecret.trim();
  return '';
}

function extractWebhookFields(provider: CourierProvider, body: Record<string, unknown>) {
  if (provider === 'PATHAO') {
    return {
      consignmentId: String(body['consignment_id'] || body['consignmentId'] || ''),
      trackingCode: String(body['consignment_id'] || body['tracking_code'] || ''),
      orderNumber: String(body['merchant_order_id'] || body['invoice'] || body['orderNumber'] || ''),
      rawStatus: String(body['order_status'] || body['event'] || body['status'] || ''),
      note: String(body['reason'] || body['note'] || ''),
    };
  }
  if (provider === 'REDX') {
    return {
      consignmentId: String(body['tracking_number'] || body['tracking_id'] || ''),
      trackingCode: String(body['tracking_number'] || body['tracking_id'] || body['trackingCode'] || ''),
      orderNumber: String(body['invoice_number'] || body['merchant_invoice_id'] || body['orderNumber'] || ''),
      rawStatus: String(body['status'] || body['parcel_status'] || ''),
      note: String(body['message_en'] || body['note'] || ''),
    };
  }
  // STEADFAST default
  return {
    consignmentId: String(body['consignment_id'] || body['consignmentId'] || ''),
    trackingCode: String(body['tracking_code'] || body['trackingCode'] || ''),
    orderNumber: String(body['invoice'] || body['orderNumber'] || ''),
    rawStatus: String(body['status'] || body['delivery_status'] || ''),
    note: String(body['tracking_message'] || body['note'] || ''),
  };
}

export function createCourierApiRouter(deps: CourierRouterDeps): express.Router {
  const router = express.Router();

  async function requireTenantAccess(
    req: express.Request,
    res: express.Response,
    tenantId: string,
  ): Promise<ResolvedFraudActor | null> {
    if (!tenantId || tenantId.length > 120) {
      res.status(400).json({ error: 'Invalid tenant ID.' });
      return null;
    }
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    const allowed = await actor.authorizeTenant(tenantId);
    if (!allowed) {
      res.status(403).json({ error: 'You do not have access to this store.' });
      return null;
    }
    return actor;
  }

  // 1. Authenticated Store Admin Overview (courier vault status, webhook URLs, parcels, SMS/WhatsApp config & logs)
  router.get('/courier/:tenantId/overview', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;
    res.json(getTenantCourierOverview(tenantId, getOriginFromReq(req)));
  });

  // 2. Update Courier Credentials, Sandbox Mode, or Rotate Webhook Secret
  router.put('/courier/:tenantId/config', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = upsertTenantCourierConfig(tenantId, {
      ...(typeof body['sandboxMode'] === 'boolean' ? { sandboxMode: body['sandboxMode'] } : {}),
      ...(typeof body['defaultProvider'] === 'string'
        ? { defaultProvider: normalizeCourierProvider(body['defaultProvider']) }
        : {}),
      ...(body['rotateWebhookSecret'] === true ? { rotateWebhookSecret: true } : {}),
      ...(body['steadfast'] && typeof body['steadfast'] === 'object'
        ? { steadfast: body['steadfast'] as Record<string, unknown> }
        : {}),
      ...(body['pathao'] && typeof body['pathao'] === 'object'
        ? { pathao: body['pathao'] as Record<string, unknown> }
        : {}),
      ...(body['redx'] && typeof body['redx'] === 'object'
        ? { redx: body['redx'] as Record<string, unknown> }
        : {}),
    });
    res.json({
      config: updated,
      overview: getTenantCourierOverview(tenantId, getOriginFromReq(req)),
    });
  });

  // 3. Single or Batch Live/Sandbox Courier Booking
  router.post('/courier/:tenantId/book', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const provider = normalizeCourierProvider(String(body['provider'] || body['courierName'] || 'STEADFAST'));
    const forceSandbox = body['forceSandbox'] === true;
    const storeSlug = typeof body['storeSlug'] === 'string' ? body['storeSlug'].trim() : '';
    const storeName = typeof body['storeName'] === 'string' ? body['storeName'].trim() : '';

    const rawItems = Array.isArray(body['orders'])
      ? (body['orders'] as Record<string, unknown>[])
      : [body];

    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Provide between 1 and 50 orders to book.' });
      return;
    }

    const origin = getOriginFromReq(req);
    const booked = [];
    const errors: { orderNumber: string; error: string }[] = [];

    for (const item of rawItems) {
      const orderId = String(item['orderId'] || item['id'] || '').trim();
      const orderNumber = String(item['orderNumber'] || '').trim();
      const recipientName = String(item['recipientName'] || item['customerName'] || '').trim();
      const recipientPhone = String(item['recipientPhone'] || item['customerPhone'] || '').trim();
      const recipientAddress = String(item['recipientAddress'] || item['customerAddress'] || '').trim();
      const codAmount = Number(item['codAmount'] ?? item['grandTotal'] ?? 0);

      if (!orderNumber || !recipientPhone) {
        errors.push({ orderNumber: orderNumber || 'UNKNOWN', error: 'Missing orderNumber or recipientPhone.' });
        continue;
      }

      try {
        const parcel = await bookCourierParcel(
          {
            tenantId,
            storeSlug: storeSlug || undefined,
            storeName: storeName || undefined,
            provider,
            orderId: orderId || `ord_${orderNumber}`,
            orderNumber,
            recipientName: recipientName || 'Customer',
            recipientPhone,
            recipientAddress: recipientAddress || 'Dhaka, Bangladesh',
            codAmount: Number.isFinite(codAmount) ? codAmount : 0,
            note: typeof item['note'] === 'string' ? item['note'] : '',
            deliveryZone: typeof item['deliveryZone'] === 'string' ? item['deliveryZone'] : 'INSIDE_DHAKA',
            forceSandbox,
          },
          origin,
        );
        booked.push(parcel);
      } catch (err) {
        errors.push({
          orderNumber,
          error: err instanceof Error ? err.message : 'Courier booking failed.',
        });
      }
    }

    if (booked.length === 0 && errors.length > 0) {
      res.status(400).json({ error: errors[0].error, errors });
      return;
    }

    res.status(201).json({
      booked,
      errors,
      parcel: booked[0] ?? null,
    });
  });

  // 4. Pull Live Status from Courier API (or step forward in Sandbox)
  router.post('/courier/:tenantId/parcels/:parcelId/sync', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const parcelId = String(req.params['parcelId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;

    try {
      const result = await syncParcelStatusFromProvider({
        tenantId,
        parcelId,
        originBaseUrl: getOriginFromReq(req),
        onOrderStatusSynced: deps.onOrderStatusSynced,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Status sync failed.' });
    }
  });

  // 5. Admin 1-Click Webhook Simulation (test IN_TRANSIT / DELIVERED / RETURN pipeline safely)
  router.post('/courier/:tenantId/parcels/:parcelId/simulate-status', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const parcelId = String(req.params['parcelId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const rawStatus = String(body['status'] || 'delivered').trim().slice(0, 60);
    const provider = normalizeCourierProvider(String(body['provider'] || 'STEADFAST'));
    const note =
      typeof body['note'] === 'string' && body['note'].trim()
        ? body['note'].trim().slice(0, 200)
        : `Simulated courier webhook status (${rawStatus}).`;

    const result = await applyCourierStatusUpdate({
      tenantId,
      provider,
      parcelId,
      orderNumber: typeof body['orderNumber'] === 'string' ? body['orderNumber'].trim() : undefined,
      trackingCode: typeof body['trackingCode'] === 'string' ? body['trackingCode'].trim() : undefined,
      rawStatus,
      note,
      source: 'SIMULATION',
      originBaseUrl: getOriginFromReq(req),
      onOrderStatusSynced: deps.onOrderStatusSynced,
    });

    if (!result.parcel) {
      res.status(404).json({ error: 'Parcel not found for this store.' });
      return;
    }
    res.json(result);
  });

  // 6. Incoming Live Courier Auto-Status Webhook (Steadfast / Pathao / RedX)
  router.post('/courier/webhook/:provider/:tenantId', async (req, res) => {
    const provider = normalizeCourierProvider(String(req.params['provider'] || 'STEADFAST'));
    const tenantId = String(req.params['tenantId'] || '').trim();
    if (!tenantId || tenantId.length > 120) {
      res.status(400).json({ error: 'Invalid tenant.' });
      return;
    }

    const secret = extractWebhookSecret(req);
    if (!verifyCourierWebhookSecret(tenantId, secret)) {
      res.status(401).json({ error: 'Invalid or missing courier webhook secret.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const fields = extractWebhookFields(provider, body);
    if (!fields.rawStatus) {
      res.status(400).json({ error: 'Missing courier status in webhook payload.' });
      return;
    }

    const result = await applyCourierStatusUpdate({
      tenantId,
      provider,
      consignmentId: fields.consignmentId || undefined,
      trackingCode: fields.trackingCode || undefined,
      orderNumber: fields.orderNumber || undefined,
      rawStatus: fields.rawStatus,
      note: fields.note || undefined,
      source: 'WEBHOOK',
      originBaseUrl: getOriginFromReq(req),
      onOrderStatusSynced: deps.onOrderStatusSynced,
    });

    res.json({
      received: true,
      matchedParcel: Boolean(result.parcel),
      mappedStatus: result.mappedStatus,
      logId: result.log.id,
    });
  });

  // 7. Update Automated SMS & WhatsApp Order Notification Settings
  router.put('/courier/:tenantId/notifications/config', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = upsertTenantNotificationConfig(tenantId, body as Parameters<typeof upsertTenantNotificationConfig>[1]);
    res.json({
      notifications: updated,
      overview: getTenantCourierOverview(tenantId, getOriginFromReq(req)),
    });
  });

  // 8. Dispatch Order Lifecycle Alert or Test SMS/WhatsApp (Authenticated Store Admin)
  router.post('/courier/:tenantId/notifications/dispatch', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    const actor = await requireTenantAccess(req, res, tenantId);
    if (!actor) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const rawTrigger = String(body['trigger'] || 'TEST').trim().toUpperCase();
    const validTriggers: (OrderAlertTrigger | 'TEST')[] = [
      'ORDER_PLACED',
      'ORDER_CONFIRMED',
      'COURIER_BOOKED',
      'ORDER_DELIVERED',
      'ORDER_RETURNED',
      'TEST',
    ];
    const trigger = validTriggers.includes(rawTrigger as OrderAlertTrigger | 'TEST')
      ? (rawTrigger as OrderAlertTrigger | 'TEST')
      : 'TEST';

    const customerPhone = String(body['customerPhone'] || body['phone'] || '').trim();
    if (!customerPhone) {
      res.status(400).json({ error: 'Recipient mobile number is required.' });
      return;
    }

    const logs = await dispatchOrderNotification(
      {
        tenantId,
        trigger,
        orderNumber: String(body['orderNumber'] || 'ORD-TEST01').trim().slice(0, 40),
        customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
        customerPhone,
        amount: Number(body['amount'] ?? 1500) || 0,
        courierName: typeof body['courierName'] === 'string' ? body['courierName'].trim() : 'Steadfast',
        trackingCode: typeof body['trackingCode'] === 'string' ? body['trackingCode'].trim() : 'SF-TEST-9910',
        storeName: typeof body['storeName'] === 'string' ? body['storeName'].trim() : undefined,
        storeSlug: typeof body['storeSlug'] === 'string' ? body['storeSlug'].trim() : undefined,
        force: trigger === 'TEST' || body['force'] === true,
      },
      getOriginFromReq(req),
    );

    res.json({ dispatched: logs.length, logs });
  });

  // 9. Public Storefront Order-Placed Notification Trigger (idempotent + deduped, only fires if store enabled ORDER_PLACED)
  router.post('/courier/public/:tenantId/order-placed-alert', async (req, res) => {
    const tenantId = String(req.params['tenantId'] || '').trim();
    if (!tenantId || tenantId.length > 120) {
      res.status(400).json({ error: 'Invalid store.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const orderNumber = String(body['orderNumber'] || '').trim().slice(0, 40);
    const customerPhone = String(body['customerPhone'] || '').trim().slice(0, 20);
    if (!orderNumber || !customerPhone) {
      res.status(400).json({ error: 'Order number and customer phone are required.' });
      return;
    }

    const logs = await dispatchOrderNotification(
      {
        tenantId,
        trigger: 'ORDER_PLACED',
        orderNumber,
        customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
        customerPhone,
        amount: Number(body['grandTotal'] ?? body['amount'] ?? 0) || 0,
        storeName: typeof body['storeName'] === 'string' ? body['storeName'].trim().slice(0, 80) : undefined,
        storeSlug: typeof body['storeSlug'] === 'string' ? body['storeSlug'].trim().slice(0, 80) : undefined,
      },
      getOriginFromReq(req),
    );

    res.json({ queued: logs.length > 0 });
  });

  return router;
}
