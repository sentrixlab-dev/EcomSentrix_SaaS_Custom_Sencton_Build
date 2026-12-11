import express from 'express';
import type { ResolvedFraudActor } from '../fraud/routes';
import {
  attachOrderToSession,
  cancelPaymentSession,
  createMerchantPayoutRequest,
  createPaymentSession,
  generateCentralPoolPairingPayload,
  generateMerchantPairingPayload,
  getMerchantOverview,
  getPaymentSession,
  getPublicMerchantPaymentConfig,
  getSuperAdminPaySyncOverview,
  isTenantSandboxEnabled,
  isValidChannel,
  markSessionLedgerSynced,
  processHardenedMfsWebhook,
  processUniversalThirdPartySmsWebhook,
  reviewMerchantPayoutRequest,
  reviewSessionManually,
  sanitizeTenantId,
  simulatePaySyncWebhookForSession,
  submitManualTrxId,
  updateMerchantPaySyncConfig,
  updateSuperAdminPoolConfig,
} from './engine';
import type { MerchantBrandingConfig, PaymentPurpose } from './types';

export interface PaymentsRouterDeps {
  resolveAuthenticatedActor: (req: express.Request) => Promise<ResolvedFraudActor | null>;
}

function resolveRequestOrigin(req: express.Request): string {
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim()
      : req.protocol || 'https';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export function createPaymentsApiRouter(deps: PaymentsRouterDeps): express.Router {
  const router = express.Router();

  // ===========================================================================
  // PUBLIC STOREFRONT ENDPOINTS (Zero Secrets Exposed)
  // ===========================================================================

  router.get('/payments/public-config/:tenantId', (req, res) => {
    const tenantId = sanitizeTenantId(req.params['tenantId']);
    if (!tenantId) {
      res.status(400).json({ error: 'Valid tenantId is required.' });
      return;
    }
    const brandingHints: Partial<MerchantBrandingConfig> = {
      storeName: typeof req.query['storeName'] === 'string' ? req.query['storeName'] : undefined,
      logoUrl: typeof req.query['logoUrl'] === 'string' ? req.query['logoUrl'] : undefined,
      websiteUrl: typeof req.query['websiteUrl'] === 'string' ? req.query['websiteUrl'] : undefined,
      supportHotline:
        typeof req.query['supportHotline'] === 'string' ? req.query['supportHotline'] : undefined,
      supportWhatsApp:
        typeof req.query['supportWhatsApp'] === 'string' ? req.query['supportWhatsApp'] : undefined,
    };

    const config = getPublicMerchantPaymentConfig(tenantId, brandingHints);
    res.json({ ok: true, config });
  });

  router.post('/payments/sessions', (req, res) => {
    const body = req.body || {};
    const tenantId = sanitizeTenantId(body.tenantId);
    const channel = body.channel;
    const amount = Number(body.amount);
    const senderPhone = typeof body.senderPhone === 'string' ? body.senderPhone : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName : '';
    const invoiceNumber = typeof body.invoiceNumber === 'string' ? body.invoiceNumber : undefined;
    const orderId = typeof body.orderId === 'string' ? body.orderId : null;
    const purpose: PaymentPurpose = ['ORDER_FULL', 'COD_ADVANCE', 'SUBSCRIPTION', 'CUSTOM'].includes(
      body.purpose,
    )
      ? body.purpose
      : 'ORDER_FULL';

    if (!isValidChannel(channel)) {
      res.status(400).json({ error: 'Valid MFS channel is required (BKASH, NAGAD, ROCKET, UPAY, BANGLA_QR).' });
      return;
    }

    const result = createPaymentSession({
      tenantId,
      channel,
      amount,
      senderPhone,
      customerName,
      invoiceNumber,
      orderId,
      purpose,
      brandingHints: body.brandingHints,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({
      ok: true,
      session: result.session,
    });
  });

  router.get('/payments/sessions/:sessionId', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '').trim();
    const session = getPaymentSession(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Payment session not found.' });
      return;
    }
    const remainingSeconds = Math.max(
      0,
      Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
    );
    res.json({ ok: true, session, remainingSeconds });
  });

  router.post('/payments/sessions/:sessionId/manual-trx', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '').trim();
    const trxId = typeof req.body?.trxId === 'string' ? req.body.trxId : '';
    const result = submitManualTrxId(sessionId, trxId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      autoMatched: result.autoMatched,
      session: result.session,
    });
  });

  router.post('/payments/sessions/:sessionId/cancel', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '').trim();
    const result = cancelPaymentSession(sessionId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, session: result.session });
  });

  router.post('/payments/sessions/:sessionId/attach-order', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '').trim();
    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    if (!orderId.trim()) {
      res.status(400).json({ error: 'orderId is required.' });
      return;
    }
    const result = attachOrderToSession(sessionId, orderId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, session: result.session });
  });

  // ===========================================================================
  // HARDENED MFS SMS WEBHOOK (Android PaySync App -> Server)
  // ===========================================================================

  router.post('/payments/mfs-webhook', (req, res) => {
    const rawBuf = (req as express.Request & { rawBody?: Buffer }).rawBody;
    const rawBody = rawBuf ? rawBuf.toString('utf-8') : JSON.stringify(req.body || {});
    const signatureHeader = String(
      req.headers['x-paysync-signature'] || req.headers['x-signature-256'] || '',
    );
    const timestampHeader = String(req.headers['x-paysync-timestamp'] || '');
    const idempotencyKey =
      typeof req.headers['x-idempotency-key'] === 'string' ? req.headers['x-idempotency-key'] : null;
    const tenantIdHeader =
      typeof req.headers['x-paysync-tenant'] === 'string' ? req.headers['x-paysync-tenant'] : null;

    const result = processHardenedMfsWebhook({
      rawBody,
      signatureHeader,
      timestampHeader,
      idempotencyKey,
      tenantIdHeader,
      body: req.body || {},
      simulated: false,
    });

    res.status(result.status).json(result);
  });

  // ===========================================================================
  // OPTION 3: UNIVERSAL THIRD-PARTY SMS FORWARDER WEBHOOK
  // Supports SMS Forwarder, MacroDroid, Tasker, Automate via Secret Token
  // while still enforcing official MFS sender allowlist & Duplicate TrxID Lock.
  // ===========================================================================

  router.post('/payments/mfs-webhook/universal', (req, res) => {
    const secretToken = String(
      req.headers['x-paysync-secret'] ||
        req.headers['x-api-key'] ||
        req.query['secret'] ||
        req.body?.secret ||
        '',
    ).trim();
    const tenantIdCandidate =
      typeof req.headers['x-paysync-tenant'] === 'string'
        ? req.headers['x-paysync-tenant']
        : typeof req.query['tenantId'] === 'string'
          ? req.query['tenantId']
          : typeof req.body?.tenantId === 'string'
            ? req.body.tenantId
            : null;
    const idempotencyKey =
      typeof req.headers['x-idempotency-key'] === 'string' ? req.headers['x-idempotency-key'] : null;

    const result = processUniversalThirdPartySmsWebhook({
      secretToken,
      tenantIdCandidate,
      idempotencyKey,
      rawPayload: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
    });

    res.status(result.status).json(result);
  });

  // ===========================================================================
  // LIVE 2-4s PAYSYNC WEBHOOK SIMULATOR
  // Authorized for Store Admin (own tenant), Super Admin (any tenant),
  // AND sandbox demo tenant (`store_demo_dhaka`) for live storefront testing.
  // ===========================================================================

  router.post('/payments/paysync/simulate', async (req, res) => {
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const customTrxId = typeof req.body?.trxId === 'string' ? req.body.trxId.trim() : undefined;
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId is required.' });
      return;
    }

    const session = getPaymentSession(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Payment session not found.' });
      return;
    }

    const allowPublicSandbox = isTenantSandboxEnabled(session.tenantId);
    if (!allowPublicSandbox) {
      const actor = await deps.resolveAuthenticatedActor(req);
      if (!actor) {
        res.status(401).json({ error: 'Authentication required to simulate PaySync webhooks on live stores.' });
        return;
      }
      const allowed = actor.isSuperAdmin || (await actor.authorizeTenant(session.tenantId));
      if (!allowed) {
        res.status(403).json({ error: 'You are not authorized to simulate payments for this tenant.' });
        return;
      }
    }

    const result = simulatePaySyncWebhookForSession(sessionId, customTrxId);
    res.status(result.status).json(result);
  });

  // ===========================================================================
  // AUTHENTICATED MERCHANT STORE ADMIN ENDPOINTS
  // ===========================================================================

  async function requireMerchantAccess(
    req: express.Request,
    res: express.Response,
  ): Promise<{ actor: ResolvedFraudActor; tenantId: string } | null> {
    const tenantId = sanitizeTenantId(req.params['tenantId']);
    if (!tenantId) {
      res.status(400).json({ error: 'Valid tenantId is required.' });
      return null;
    }
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    const allowed = actor.isSuperAdmin || (await actor.authorizeTenant(tenantId));
    if (!allowed) {
      res.status(403).json({ error: 'Forbidden: you do not manage this store.' });
      return null;
    }
    return { actor, tenantId };
  }

  router.get('/payments/merchant/:tenantId/overview', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    res.json({ ok: true, ...getMerchantOverview(ctx.tenantId) });
  });

  router.put('/payments/merchant/:tenantId/config', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    const updated = updateMerchantPaySyncConfig(ctx.tenantId, req.body || {});
    res.json({
      ok: true,
      config: {
        ...updated,
        devicePairingSecretMasked: `${updated.devicePairingSecret.slice(0, 8)}••••••••${updated.devicePairingSecret.slice(-6)}`,
        devicePairingSecret: undefined,
      },
      publicPreview: getPublicMerchantPaymentConfig(ctx.tenantId),
    });
  });

  router.post('/payments/merchant/:tenantId/pairing-qr', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    const rotate = req.body?.rotate === true;
    const payload = generateMerchantPairingPayload(ctx.tenantId, resolveRequestOrigin(req), rotate);
    res.json({ ok: true, pairing: payload });
  });

  router.post('/payments/merchant/:tenantId/sessions/:sessionId/review', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const trxId = typeof req.body?.trxId === 'string' ? req.body.trxId : undefined;
    const result = reviewSessionManually({
      sessionId: String(req.params['sessionId'] || ''),
      tenantId: ctx.tenantId,
      action,
      trxId,
      actorRole: ctx.actor.isSuperAdmin ? 'SUPER_ADMIN' : 'MERCHANT',
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, session: result.session });
  });

  router.post('/payments/merchant/:tenantId/sessions/:sessionId/ledger-synced', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    const result = markSessionLedgerSynced(String(req.params['sessionId'] || ''), ctx.tenantId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, session: result.session });
  });

  router.post('/payments/merchant/:tenantId/payouts', async (req, res) => {
    const ctx = await requireMerchantAccess(req, res);
    if (!ctx) return;
    const body = req.body || {};
    const destinationChannel = ['BKASH', 'NAGAD', 'ROCKET', 'UPAY', 'BANK'].includes(
      body.destinationChannel,
    )
      ? body.destinationChannel
      : 'BKASH';

    const result = createMerchantPayoutRequest({
      tenantId: ctx.tenantId,
      amountBdt: Number(body.amountBdt),
      destinationChannel,
      destinationAccount: String(body.destinationAccount || ''),
      accountHolderName: String(body.accountHolderName || ''),
      bankDetails: typeof body.bankDetails === 'string' ? body.bankDetails : undefined,
      requestedByUid: ctx.actor.uid,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, payout: result.payout, wallet: result.wallet });
  });

  // ===========================================================================
  // AUTHENTICATED SUPER ADMIN CENTRAL PAYSYNC POOL ENDPOINTS
  // ===========================================================================

  async function requireSuperAdmin(
    req: express.Request,
    res: express.Response,
  ): Promise<ResolvedFraudActor | null> {
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    if (!actor.isSuperAdmin) {
      res.status(403).json({ error: 'Super Admin privileges required.' });
      return null;
    }
    return actor;
  }

  router.get('/payments/super-admin/overview', async (req, res) => {
    const actor = await requireSuperAdmin(req, res);
    if (!actor) return;
    res.json({ ok: true, ...getSuperAdminPaySyncOverview() });
  });

  router.put('/payments/super-admin/pool-config', async (req, res) => {
    const actor = await requireSuperAdmin(req, res);
    if (!actor) return;
    const updated = updateSuperAdminPoolConfig(req.body || {});
    res.json({
      ok: true,
      poolConfig: {
        ...updated,
        centralPairingSecretMasked: `${updated.centralPairingSecret.slice(0, 10)}••••••••${updated.centralPairingSecret.slice(-6)}`,
        centralPairingSecret: undefined,
      },
    });
  });

  router.post('/payments/super-admin/pairing-qr', async (req, res) => {
    const actor = await requireSuperAdmin(req, res);
    if (!actor) return;
    const rotate = req.body?.rotate === true;
    const pairing = generateCentralPoolPairingPayload(resolveRequestOrigin(req), rotate);
    res.json({ ok: true, pairing });
  });

  router.post('/payments/super-admin/payouts/:payoutId/review', async (req, res) => {
    const actor = await requireSuperAdmin(req, res);
    if (!actor) return;
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const result = reviewMerchantPayoutRequest({
      payoutId: String(req.params['payoutId'] || ''),
      action,
      disbursementTrxId:
        typeof req.body?.disbursementTrxId === 'string' ? req.body.disbursementTrxId : undefined,
      adminNote: typeof req.body?.adminNote === 'string' ? req.body.adminNote : undefined,
      reviewerEmail: actor.email,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, payout: result.payout });
  });

  return router;
}
