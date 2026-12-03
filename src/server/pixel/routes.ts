import express from 'express';
import type { ResolvedFraudActor } from '../fraud/routes';
import { extractRawClientIp } from '../fraud/routes';
import {
  dispatchMidFunnelCapiEvent,
  dispatchPixelEventById,
  getMaskedPixelSettings,
  getTenantPixelSettings,
  handleOrderLifecycleMilestone,
  listTenantPixelEvents,
  recordOrderPixelEvent,
  rotateExternalWebhookSecret,
  startPixelRetryScheduler,
  toggleTenantPixelIsolation,
  upsertTenantPixelSettings,
  verifyExternalWebhookRequest,
} from './engine';
import { MetaCapiError, sendMetaPurchase } from './meta-client';
import type { DelayCapiMilestone, PixelFunnelEventName } from './types';

export interface PixelRouterDeps {
  resolveAuthenticatedActor: (req: express.Request) => Promise<ResolvedFraudActor | null>;
}

const ALLOWED_FUNNEL_EVENTS = new Set<PixelFunnelEventName>([
  'ViewContent',
  'AddToCart',
  'InitiateCheckout',
]);

const funnelIpBuckets = new Map<string, { count: number; resetAt: number }>();

function checkFunnelRateLimit(ip: string, maxRequests = 120, windowMs = 5 * 60_000): boolean {
  const key = ip || 'unknown';
  const now = Date.now();
  const existing = funnelIpBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    funnelIpBuckets.set(key, { count: 1, resetAt: now + windowMs });
    if (funnelIpBuckets.size > 4000) {
      const oldest = funnelIpBuckets.keys().next().value;
      if (oldest) funnelIpBuckets.delete(oldest);
    }
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

function cleanId(raw: unknown, maxLen = 128): string {
  return typeof raw === 'string' ? raw.replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, maxLen) : '';
}

function mapExternalStatusToMilestone(rawStatus: string, topic: string): 'HOLD' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED' {
  const t = topic.toLowerCase();
  const s = rawStatus.toLowerCase();
  if (t.includes('cancel') || t.includes('refund') || ['cancelled', 'canceled', 'refunded', 'failed', 'returned', 'voided'].includes(s)) {
    return 'CANCELLED';
  }
  if (t.includes('fulfilled') || t.includes('deliver') || ['delivered', 'completed', 'fulfilled'].includes(s)) {
    return 'DELIVERED';
  }
  if (t.includes('paid') || t.includes('confirm') || ['confirmed', 'paid', 'processing'].includes(s)) {
    return 'CONFIRMED';
  }
  return 'HOLD';
}

export function createPixelApiRouter(deps: PixelRouterDeps): express.Router {
  const router = express.Router();
  startPixelRetryScheduler();

  async function requireAuthorizedTenant(
    req: express.Request,
    res: express.Response,
    tenantIdRaw: unknown,
  ): Promise<{ actor: ResolvedFraudActor; tenantId: string } | null> {
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    const tenantId = cleanId(tenantIdRaw);
    if (!tenantId) {
      res.status(400).json({ error: 'Valid tenantId is required.' });
      return null;
    }
    const allowed = await actor.authorizeTenant(tenantId);
    if (!allowed) {
      res.status(403).json({ error: 'Cross-tenant Pixel Isolate access denied.' });
      return null;
    }
    return { actor, tenantId };
  }

  // 1. Get masked Pixel & CAPI settings (NEVER returns raw accessToken)
  router.get('/pixel/settings', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.query['tenantId']);
    if (!ctx) return;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ settings: getMaskedPixelSettings(ctx.tenantId) });
  });

  // 2. Save Pixel & CAPI settings (Write-only encrypted token storage)
  router.post('/pixel/settings', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;

    const pixelId = typeof req.body?.pixelId === 'string' ? req.body.pixelId.trim() : undefined;
    if (pixelId && !/^\d{5,32}$/.test(pixelId)) {
      res.status(400).json({ error: 'Meta Pixel ID must be numeric (5-32 digits).' });
      return;
    }
    const rawMilestone = req.body?.delayCapiUntil;
    const delayCapiUntil: DelayCapiMilestone | undefined =
      rawMilestone === 'delivery_confirm' || rawMilestone === 'order_confirm'
        ? rawMilestone
        : undefined;

    const saved = upsertTenantPixelSettings({
      tenantId: ctx.tenantId,
      pixelId,
      accessToken: typeof req.body?.accessToken === 'string' ? req.body.accessToken : undefined,
      clearAccessToken: req.body?.clearAccessToken === true,
      testEventCode:
        typeof req.body?.testEventCode === 'string' ? req.body.testEventCode : undefined,
      isolationEnabled:
        typeof req.body?.isolationEnabled === 'boolean' ? req.body.isolationEnabled : undefined,
      delayCapiUntil,
    });

    res.json({ status: 'saved', settings: saved });
  });

  // 3. Master On/Off Isolation Toggle
  router.post('/pixel/toggle', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;
    const explicit =
      typeof req.body?.isolationEnabled === 'boolean' ? req.body.isolationEnabled : undefined;
    const settings = toggleTenantPixelIsolation(ctx.tenantId, explicit);
    res.json({ status: 'ok', isolationEnabled: settings.isolationEnabled, settings });
  });

  // 4. Live Meta Test Event Verifier (uses vaulted encrypted token or newly supplied test token)
  router.post('/pixel/test-event', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;

    const existing = getTenantPixelSettings(ctx.tenantId);
    const pixelId = String(req.body?.pixelId || existing?.pixelId || '').trim();
    const testEventCode = String(
      req.body?.testEventCode ?? existing?.testEventCode ?? '',
    ).trim();
    const rawUnsavedToken =
      typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    const masked = getMaskedPixelSettings(ctx.tenantId);

    // Prefer vaulted token; if user supplied unsaved token, save/encrypt it first or use it safely
    let tokenToUse = '';
    if (rawUnsavedToken) {
      upsertTenantPixelSettings({
        tenantId: ctx.tenantId,
        ...(pixelId ? { pixelId } : {}),
        accessToken: rawUnsavedToken,
        ...(testEventCode ? { testEventCode } : {}),
      });
      tokenToUse = rawUnsavedToken;
    } else if (existing?.accessTokenEnc) {
      const { decryptServerSecret } = await import('../fraud/db');
      tokenToUse = decryptServerSecret(existing.accessTokenEnc);
    }

    if (!pixelId || !tokenToUse) {
      res.status(422).json({
        ok: false,
        hasAccessToken: masked.hasAccessToken,
        reason: 'Save both Meta Pixel ID and CAPI Access Token before sending a test event.',
      });
      return;
    }

    try {
      const clientIp = extractRawClientIp(req);
      const userAgent =
        typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
      const testOrderId = `TEST-${Date.now().toString().slice(-6)}`;
      const response = await sendMetaPurchase(
        {
          eventId: `meta_test:${ctx.tenantId}:${Date.now()}`,
          eventTime: new Date().toISOString(),
          eventSourceUrl: `${req.protocol}://${req.get('host')}/admin/pixel-isolate`,
          phone: '01712345678',
          customerName: 'Ecomsentrix Test Buyer',
          clientIp,
          clientUserAgent: userAgent,
          currency: 'BDT',
          orderValue: 1250,
          orderId: testOrderId,
          orderNumber: testOrderId,
        },
        {
          pixelId,
          accessToken: tokenToUse,
          testEventCode: testEventCode || 'TEST12345',
        },
      );
      res.json({
        ok: true,
        statusCode: response.status,
        eventsReceived: response.eventsReceived ?? 1,
        fbtraceId: response.fbtraceId,
        testEventCodeUsed: testEventCode || 'TEST12345',
      });
    } catch (err) {
      const metaErr =
        err instanceof MetaCapiError
          ? err
          : new MetaCapiError(err instanceof Error ? err.message : 'Test event failed', 502);
      res.status(502).json({
        ok: false,
        statusCode: metaErr.status ?? 502,
        fbtraceId: metaErr.fbtraceId,
        reason: metaErr.message,
      });
    }
  });

  // 5. List Server-Persisted Events & Metrics for Tenant
  router.get('/pixel/events', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.query['tenantId']);
    if (!ctx) return;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      settings: getMaskedPixelSettings(ctx.tenantId),
      ...listTenantPixelEvents(ctx.tenantId),
    });
  });

  // 6. Storefront Checkout Hold Capture (Public checkout creates held/queued event + captures server IP/UA)
  router.post('/pixel/orders/:orderId/hold', async (req, res) => {
    const tenantId = cleanId(req.body?.tenantId);
    const orderId = cleanId(req.params['orderId']);
    if (!tenantId || !orderId) {
      res.status(400).json({ error: 'Valid tenantId and orderId are required.' });
      return;
    }

    const clientIp = extractRawClientIp(req);
    const ua =
      typeof req.body?.userAgent === 'string' && req.body.userAgent.trim()
        ? req.body.userAgent.trim()
        : typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : '';

    const recorded = recordOrderPixelEvent({
      tenantId,
      orderId,
      orderNumber:
        typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.slice(0, 40) : orderId,
      value: Number(req.body?.value ?? 0),
      currency: typeof req.body?.currency === 'string' ? req.body.currency : 'BDT',
      customerEmail: typeof req.body?.email === 'string' ? req.body.email : undefined,
      customerPhone: typeof req.body?.phone === 'string' ? req.body.phone : undefined,
      customerName: typeof req.body?.customerName === 'string' ? req.body.customerName : undefined,
      fbp: typeof req.body?.fbp === 'string' ? req.body.fbp : undefined,
      fbc: typeof req.body?.fbc === 'string' ? req.body.fbc : undefined,
      clientIp,
      clientUserAgent: ua,
      eventSourceUrl:
        typeof req.body?.eventSourceUrl === 'string' ? req.body.eventSourceUrl : undefined,
      eventTime: typeof req.body?.eventTime === 'string' ? req.body.eventTime : undefined,
      pixelIdOverride: typeof req.body?.pixelId === 'string' ? req.body.pixelId : undefined,
      isolationOverride:
        typeof req.body?.isolationEnabled === 'boolean' ? req.body.isolationEnabled : undefined,
      delayCapiUntilOverride:
        req.body?.delayCapiUntil === 'delivery_confirm' || req.body?.delayCapiUntil === 'order_confirm'
          ? req.body.delayCapiUntil
          : undefined,
    });

    if (recorded.shouldDispatchImmediately) {
      void dispatchPixelEventById(tenantId, recorded.event.id).catch((e) => {
        console.error('[PixelDirectDispatch]', e);
      });
    }

    res.json({
      status: 'ok',
      isolationEnabled: recorded.event.isolationEnabled,
      browserAction: recorded.event.isolationEnabled ? 'FIRE_FAKE_HOLD_EVENT' : 'FIRE_PURCHASE',
      customEventName: 'OrderReceivedHold',
      eventId: recorded.event.eventId,
      state: recorded.event.state,
      clientIpCaptured: Boolean(clientIp),
      event: recorded.event,
    });
  });

  // 7. Authenticated Dispatch (Send Now / Auto Milestone Dispatch using server encrypted vault)
  router.post('/pixel/dispatch', async (req, res) => {
    const tenantId = cleanId(req.body?.tenantId);
    if (!tenantId) {
      res.status(400).json({ error: 'tenantId is required.' });
      return;
    }
    const ctx = await requireAuthorizedTenant(req, res, tenantId);
    if (!ctx) return;

    const orderId = cleanId(req.body?.orderId || req.body?.eventId);
    const eventOrOrderId = cleanId(req.body?.eventId || req.body?.orderId);
    if (!eventOrOrderId) {
      res.status(400).json({ error: 'eventId or orderId is required.' });
      return;
    }

    const result = await dispatchPixelEventById(ctx.tenantId, eventOrOrderId, {
      overridePixelId: typeof req.body?.pixelId === 'string' ? req.body.pixelId : undefined,
      overrideAccessToken:
        typeof req.body?.accessToken === 'string' ? req.body.accessToken : undefined,
      overrideTestEventCode:
        typeof req.body?.testEventCode === 'string' ? req.body.testEventCode : undefined,
      forceManual: true,
      seedEventIfMissing: orderId
        ? {
            orderId,
            orderNumber:
              typeof req.body?.orderNumber === 'string' ? req.body.orderNumber : orderId,
            value: Number(req.body?.value ?? 0),
            currency: typeof req.body?.currency === 'string' ? req.body.currency : 'BDT',
            customerPhone: typeof req.body?.phone === 'string' ? req.body.phone : undefined,
            customerName:
              typeof req.body?.customerName === 'string' ? req.body.customerName : undefined,
            customerEmail: typeof req.body?.email === 'string' ? req.body.email : undefined,
            fbp: typeof req.body?.fbp === 'string' ? req.body.fbp : undefined,
            fbc: typeof req.body?.fbc === 'string' ? req.body.fbc : undefined,
            clientIp:
              typeof req.body?.clientIp === 'string'
                ? req.body.clientIp
                : extractRawClientIp(req),
            clientUserAgent:
              typeof req.body?.clientUserAgent === 'string'
                ? req.body.clientUserAgent
                : typeof req.headers['user-agent'] === 'string'
                  ? req.headers['user-agent']
                  : undefined,
            eventSourceUrl:
              typeof req.body?.eventSourceUrl === 'string' ? req.body.eventSourceUrl : undefined,
            eventTime: typeof req.body?.eventTime === 'string' ? req.body.eventTime : undefined,
          }
        : undefined,
    });

    res.status(result.dispatched ? 200 : result.statusCode === 422 ? 422 : 200).json({
      dispatched: result.dispatched,
      statusCode: result.statusCode,
      fbtraceId: result.fbtraceId,
      eventsReceived: result.eventsReceived,
      metaResponse: result.reason,
      reason: result.reason,
      event: result.event,
    });
  });

  // 8. Manual Retry Endpoint
  router.post('/pixel/events/:eventId/retry', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;
    const eventId = cleanId(req.params['eventId']);
    if (!eventId) {
      res.status(400).json({ error: 'Valid eventId is required.' });
      return;
    }
    const result = await dispatchPixelEventById(ctx.tenantId, eventId, { forceManual: true });
    res.json({
      dispatched: result.dispatched,
      statusCode: result.statusCode,
      fbtraceId: result.fbtraceId,
      eventsReceived: result.eventsReceived,
      reason: result.reason,
      event: result.event,
    });
  });

  // 9. Lifecycle Milestone Hook (CONFIRMED / DELIVERED / CANCELLED / RETURN)
  router.post('/pixel/orders/:orderId/milestone', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;
    const orderId = cleanId(req.params['orderId']);
    const orderStatus = String(req.body?.orderStatus || '').trim().toUpperCase();
    if (!orderId || !orderStatus) {
      res.status(400).json({ error: 'orderId and orderStatus are required.' });
      return;
    }

    const outcome = await handleOrderLifecycleMilestone({
      tenantId: ctx.tenantId,
      orderId,
      orderStatus,
      seedOrder: req.body?.order
        ? {
            orderId,
            orderNumber: String(req.body.order.orderNumber || orderId),
            value: Number(req.body.order.grandTotal ?? req.body.order.value ?? 0),
            currency: 'BDT',
            customerPhone: req.body.order.customerPhone,
            customerName: req.body.order.customerName,
            fbp: req.body.order.fbp,
            fbc: req.body.order.fbc,
            eventTime: req.body.order.createdAt,
          }
        : undefined,
    });
    res.json(outcome);
  });

  // 10. Public Mid-Funnel CAPI Event Relay (ViewContent / AddToCart / InitiateCheckout)
  router.post('/pixel/funnel', async (req, res) => {
    const clientIp = extractRawClientIp(req);
    if (!checkFunnelRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: 'Rate limit exceeded for funnel events.' });
      return;
    }

    const tenantId = cleanId(req.body?.tenantId);
    const rawEventName = typeof req.body?.eventName === 'string' ? req.body.eventName.trim() : '';
    if (!tenantId || !ALLOWED_FUNNEL_EVENTS.has(rawEventName as PixelFunnelEventName)) {
      res.status(400).json({
        ok: false,
        error: 'Valid tenantId and eventName (ViewContent | AddToCart | InitiateCheckout) are required.',
      });
      return;
    }

    const eventName = rawEventName as PixelFunnelEventName;
    const eventId =
      cleanId(req.body?.eventId, 128) || `pxf_${eventName.toLowerCase()}_${Date.now()}`;
    const rawContentIds = Array.isArray(req.body?.contentIds) ? req.body.contentIds : [];
    const contentIds = rawContentIds
      .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
      .slice(0, 20)
      .map((id: string) => id.trim().slice(0, 64));
    const userAgent =
      typeof req.body?.userAgent === 'string' && req.body.userAgent.trim()
        ? req.body.userAgent.trim().slice(0, 400)
        : typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent'].slice(0, 400)
          : undefined;

    const result = await dispatchMidFunnelCapiEvent({
      tenantId,
      event: {
        eventName,
        eventId,
        eventTime: typeof req.body?.eventTime === 'string' ? req.body.eventTime : undefined,
        eventSourceUrl:
          typeof req.body?.eventSourceUrl === 'string'
            ? req.body.eventSourceUrl.trim().slice(0, 500)
            : undefined,
        fbp: typeof req.body?.fbp === 'string' ? req.body.fbp.trim().slice(0, 200) : undefined,
        fbc: typeof req.body?.fbc === 'string' ? req.body.fbc.trim().slice(0, 200) : undefined,
        clientIp,
        clientUserAgent: userAgent,
        currency: typeof req.body?.currency === 'string' ? req.body.currency.trim().slice(0, 8) : 'BDT',
        value: Number(req.body?.value ?? 0),
        contentIds,
        contentName:
          typeof req.body?.contentName === 'string'
            ? req.body.contentName.trim().slice(0, 160)
            : undefined,
        numItems: typeof req.body?.numItems === 'number' ? req.body.numItems : undefined,
      },
    });

    res.json({
      ok: true,
      eventName,
      eventId,
      ...result,
    });
  });

  // 11. Rotate External Platform Webhook Secret (Shopify / WooCommerce / Custom Cart)
  router.post('/pixel/external-connector/rotate', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.body?.tenantId);
    if (!ctx) return;
    res.setHeader('Cache-Control', 'no-store');
    const rotated = rotateExternalWebhookSecret(ctx.tenantId);
    res.json({
      status: 'rotated',
      webhookSecret: rotated.webhookSecret,
      settings: rotated.settings,
    });
  });

  // 12. External Storefront Order Webhook (Shopify / WooCommerce / Custom Cart -> Pixel Isolate)
  router.post('/pixel/external/:tenantId/webhook', async (req, res) => {
    const tenantId = cleanId(req.params['tenantId']);
    if (!tenantId) {
      res.status(400).json({ error: 'Valid tenantId is required.' });
      return;
    }

    const rawBody =
      (req as express.Request & { rawBody?: Buffer }).rawBody ??
      Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const auth = verifyExternalWebhookRequest({
      tenantId,
      rawBody,
      headers: req.headers,
    });

    if (!auth.valid) {
      res.status(401).json({
        error: 'Invalid or missing external Pixel Isolate webhook signature/secret.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const shopifyTopic =
      typeof req.headers['x-shopify-topic'] === 'string' ? req.headers['x-shopify-topic'] : '';
    const wcTopic =
      typeof req.headers['x-wc-webhook-topic'] === 'string' ? req.headers['x-wc-webhook-topic'] : '';
    const topic = shopifyTopic || wcTopic || String(body['topic'] || body['event'] || 'order.created');
    const platform = shopifyTopic
      ? 'shopify'
      : wcTopic
        ? 'woocommerce'
        : String(body['platform'] || 'custom').slice(0, 32);

    const billing =
      body['billing'] && typeof body['billing'] === 'object'
        ? (body['billing'] as Record<string, unknown>)
        : null;
    const customer =
      body['customer'] && typeof body['customer'] === 'object'
        ? (body['customer'] as Record<string, unknown>)
        : null;

    const rawOrderId = String(body['orderId'] ?? body['id'] ?? body['order_id'] ?? '').trim();
    const orderId = cleanId(`${platform}_${rawOrderId}`, 96);
    if (!rawOrderId || !orderId) {
      res.status(400).json({ error: 'Order id is required in webhook payload.' });
      return;
    }

    const orderNumber = String(
      body['orderNumber'] ?? body['name'] ?? body['number'] ?? rawOrderId,
    ).slice(0, 40);
    const orderValue = Math.max(
      0,
      Number(body['value'] ?? body['total_price'] ?? body['total'] ?? body['grandTotal'] ?? 0) || 0,
    );
    const currency = String(body['currency'] || 'BDT').slice(0, 8);
    const customerPhone = String(
      body['phone'] ??
        billing?.['phone'] ??
        customer?.['phone'] ??
        '',
    ).trim();
    const customerEmail = String(
      body['email'] ??
        billing?.['email'] ??
        customer?.['email'] ??
        '',
    ).trim();
    const customerName = String(
      body['customerName'] ??
        ([billing?.['first_name'], billing?.['last_name']].filter(Boolean).join(' ') ||
          [customer?.['first_name'], customer?.['last_name']].filter(Boolean).join(' ')),
    ).trim();

    const rawStatus = String(
      body['orderStatus'] ?? body['status'] ?? body['financial_status'] ?? '',
    ).trim();
    const milestone = mapExternalStatusToMilestone(rawStatus, topic);
    const seedOrder = {
      orderId,
      orderNumber,
      value: orderValue,
      currency,
      customerPhone: customerPhone || undefined,
      customerEmail: customerEmail || undefined,
      customerName: customerName || undefined,
      fbp: typeof body['fbp'] === 'string' ? body['fbp'] : undefined,
      fbc: typeof body['fbc'] === 'string' ? body['fbc'] : undefined,
      clientIp: typeof body['clientIp'] === 'string' ? body['clientIp'] : extractRawClientIp(req),
      eventSourceUrl:
        typeof body['order_status_url'] === 'string'
          ? body['order_status_url']
          : typeof body['eventSourceUrl'] === 'string'
            ? body['eventSourceUrl']
            : undefined,
      eventTime:
        typeof body['created_at'] === 'string'
          ? body['created_at']
          : typeof body['date_created'] === 'string'
            ? body['date_created']
            : undefined,
    };

    if (milestone === 'HOLD') {
      const recorded = recordOrderPixelEvent({ tenantId, ...seedOrder });
      if (recorded.shouldDispatchImmediately) {
        void dispatchPixelEventById(tenantId, recorded.event.id).catch((e) => {
          console.error('[PixelExternalDirectDispatch]', e);
        });
      }
      res.json({
        ok: true,
        platform,
        authMode: auth.mode,
        action: recorded.event.isolationEnabled ? 'HELD' : 'QUEUED',
        eventId: recorded.event.eventId,
        state: recorded.event.state,
      });
      return;
    }

    const outcome = await handleOrderLifecycleMilestone({
      tenantId,
      orderId,
      orderStatus: milestone,
      seedOrder,
    });
    res.json({
      ok: true,
      platform,
      authMode: auth.mode,
      ...outcome,
    });
  });

  // 13. Embeddable External Storefront JS Snippet (Shopify / WooCommerce / Custom Cart)
  router.get('/pixel/external/:tenantId/snippet.js', (req, res) => {
    const tenantId = cleanId(req.params['tenantId']);
    if (!tenantId) {
      res.status(400).type('text/plain').send('// Invalid tenantId');
      return;
    }
    const settings = getTenantPixelSettings(tenantId);
    const pixelId = settings?.pixelId && /^\d{5,32}$/.test(settings.pixelId) ? settings.pixelId : '';
    const origin = `${req.protocol}://${req.get('host')}`;

    const script = `(function(){
  var TENANT_ID = ${JSON.stringify(tenantId)};
  var PIXEL_ID = ${JSON.stringify(pixelId)};
  var API_BASE = ${JSON.stringify(origin)};
  function readCookie(n){var m=document.cookie.match(new RegExp('(?:^|;\\\\s*)'+n+'=([^;]*)'));return m&&m[1]?decodeURIComponent(m[1]):'';}
  function getSignals(){
    var fbp=readCookie('_fbp');
    var fbc=readCookie('_fbc');
    if(!fbc){var p=new URLSearchParams(location.search).get('fbclid');if(p){fbc='fb.1.'+Date.now()+'.'+p;document.cookie='_fbc='+encodeURIComponent(fbc)+'; path=/; max-age=7776000; SameSite=Lax';}}
    return {fbp:fbp||undefined,fbc:fbc||undefined,eventSourceUrl:location.href.slice(0,500),userAgent:(navigator.userAgent||'').slice(0,400)};
  }
  function track(eventName, data){
    if(['ViewContent','AddToCart','InitiateCheckout'].indexOf(eventName)===-1) return;
    var eventId='pxf_'+eventName.toLowerCase()+'_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
    var d=data||{};
    var sig=getSignals();
    if(typeof window.fbq==='function'&&PIXEL_ID){
      window.fbq('track',eventName,{currency:d.currency||'BDT',value:Number(d.value||0),content_ids:Array.isArray(d.contentIds)?d.contentIds:[],content_name:d.contentName||'',content_type:'product'},{eventID:eventId});
    }
    fetch(API_BASE+'/api/v1/pixel/funnel',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({tenantId:TENANT_ID,eventName:eventName,eventId:eventId,currency:d.currency||'BDT',value:Number(d.value||0),contentIds:Array.isArray(d.contentIds)?d.contentIds:[],contentName:d.contentName||'',numItems:d.numItems,fbp:sig.fbp,fbc:sig.fbc,eventSourceUrl:sig.eventSourceUrl,userAgent:sig.userAgent})}).catch(function(){});
  }
  window.EcomsentrixPixel={tenantId:TENANT_ID,pixelId:PIXEL_ID,getSignals:getSignals,track:track};
})();`;

    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('application/javascript; charset=utf-8').send(script);
  });

  return router;
}
