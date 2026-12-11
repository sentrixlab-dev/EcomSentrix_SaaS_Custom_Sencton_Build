import express from 'express';
import { randomBytes } from 'node:crypto';
import type { WebSocket } from 'ws';
import type {
  AiCallCampaignTargetType,
  AiCallLog,
  AiCallMode,
  AiCallOutcome,
  AiCallTranscriptLine,
  AiVoiceEngineTier,
  AiVoiceName,
  DedicatedNumberPaymentMethod,
  DedicatedNumberTier,
  IptspProviderId,
} from '../../app/core/models/saas.models';
import type { ResolvedFraudActor } from '../fraud/routes';
import {
  appendOrUpdateCallLog,
  assignStoreDedicatedNumber,
  attachRecordingToCallLog,
  computeNextRetrySchedule,
  consumeWsTicket,
  createTenantCampaign,
  deductCallSeconds,
  deleteDedicatedNumber,
  deleteTenantAgent,
  deleteTenantCampaign,
  formatFriendlyGeminiError,
  getMaskedPlatformSettings,
  getOrCreateTenantConfig,
  getOrCreateTenantWallet,
  getServerTenantConfig,
  getStoreCallerIdentity,
  getSuperAdminAiCallOverview,
  grantMinutesToTenant,
  issueWsTicket,
  listAllDedicatedNumbers,
  listAvailableDedicatedNumbers,
  listDedicatedNumberOrders,
  listTenantAgents,
  listTenantCallLogs,
  listTenantCampaigns,
  LiveCallAudioRecorder,
  openGeminiLiveVoiceBridge,
  readCallRecordingFile,
  recordCampaignOutcome,
  resolveEffectiveConfigForAgent,
  reviewDedicatedNumberOrder,
  runSmartVoiceTurn,
  saveCallRecordingBuffer,
  submitDedicatedNumberOrder,
  synthesizeVoicePreview,
  testAzureSpeechPreview,
  updatePlatformSettings,
  updateTenantCampaign,
  updateTenantConfig,
  upsertDedicatedNumber,
  upsertTenantAgent,
  VALID_AI_VOICE_NAMES,
  type AiCallOrderContext,
} from './engine';

export interface AiCallOutcomeHookInput {
  tenantId: string;
  orderId?: string;
  incompleteOrderId?: string;
  outcome: AiCallOutcome;
  discountPercent?: number;
  callbackAt?: string | null;
  updatedAddress?: string;
  alternatePhone?: string;
  summary: string;
}

export interface AiCallRouterDeps {
  resolveAuthenticatedActor: (req: express.Request) => Promise<ResolvedFraudActor | null>;
  verifySuperAdmin: (req: express.Request) => Promise<{ uid: string; email: string } | null>;
  onOrderOutcome: (input: AiCallOutcomeHookInput) => Promise<{ applied: boolean; detail: string }>;
}

function cleanId(raw: unknown, maxLen = 128): string {
  return typeof raw === 'string' ? raw.replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, maxLen) : '';
}

function sanitizeMode(raw: unknown): AiCallMode {
  const s = String(raw || '').toUpperCase();
  if (
    s === 'ORDER_CONFIRM' ||
    s === 'INCOMPLETE_RECOVERY' ||
    s === 'MARKETING_REORDER' ||
    s === 'SUPPORT_COMPLAINT'
  ) {
    return s;
  }
  return 'ORDER_CONFIRM';
}

function sanitizeOutcome(raw: unknown): AiCallOutcome {
  const s = String(raw || '').toUpperCase();
  const allowed = new Set([
    'CONFIRMED',
    'HOLD',
    'CANCELLED',
    'RECOVERED',
    'CALLBACK_SCHEDULED',
    'NO_ANSWER',
    'BUSY',
    'COMPLETED',
  ]);
  return (allowed.has(s) ? s : 'COMPLETED') as AiCallOutcome;
}

export function createAiCallApiRouter(deps: AiCallRouterDeps): {
  router: express.Router;
  handleLiveWebSocketConnection: (ws: WebSocket, reqUrl: string) => Promise<void>;
} {
  const router = express.Router();

  async function requireAuthorizedTenant(
    req: express.Request,
    res: express.Response,
    rawStoreId: unknown,
  ): Promise<{ actor: ResolvedFraudActor; tenantId: string } | null> {
    const actor = await deps.resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    const tenantId = cleanId(rawStoreId);
    if (!tenantId) {
      res.status(400).json({ error: 'Valid storeId is required.' });
      return null;
    }
    const allowed = await actor.authorizeTenant(tenantId);
    if (!allowed) {
      res.status(403).json({ error: 'Access denied for this store.' });
      return null;
    }
    return { actor, tenantId };
  }

  // =========================================================================
  // STORE ADMIN ROUTES (/api/v1/ai-calls/stores/:storeId/*)
  // =========================================================================

  router.get('/ai-calls/stores/:storeId/workspace', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const config = getOrCreateTenantConfig(ctx.tenantId);
    const wallet = getOrCreateTenantWallet(ctx.tenantId);
    const platform = getMaskedPlatformSettings();
    const agents = listTenantAgents(ctx.tenantId);
    const campaigns = listTenantCampaigns(ctx.tenantId);
    const logs = listTenantCallLogs(ctx.tenantId, 120);
    const callerIdentity = getStoreCallerIdentity(ctx.tenantId);
    const availableNumbers = listAvailableDedicatedNumbers();
    res.json({
      config,
      wallet,
      agents,
      campaigns,
      packs: platform.packs.filter((p) => p.active),
      callerIdentity,
      availableNumbers,
      platformRates: {
        smartRateBdtPerMin: platform.defaultSmartRateBdtPerMin,
        liveRateBdtPerMin: platform.defaultLiveRateBdtPerMin,
        liveSecondMultiplier: platform.liveSecondMultiplier,
        platformSipConfigured: Boolean(platform.defaultSipHost && platform.defaultSipCallerId),
        platformSipProvider: platform.defaultSipProvider,
        platformSipCallerId: platform.defaultSipCallerId,
        activeVoiceProvider: platform.activeVoiceProvider,
        azureSpeechConfigured: Boolean(platform.azureSpeechConfigured),
        azureKeyFound: Boolean(platform.azureKeyFound),
        azureRegionFound: Boolean(platform.azureRegionFound),
        azureFemaleVoice: platform.azureFemaleVoice,
        azureMaleVoice: platform.azureMaleVoice,
        geminiConfigured: Boolean(platform.geminiConfigured),
      },
      logs,
    });
  });

  router.post('/ai-calls/stores/:storeId/agents', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const agent = upsertTenantAgent(ctx.tenantId, body);
    res.status(201).json({ agent, agents: listTenantAgents(ctx.tenantId) });
  });

  router.patch('/ai-calls/stores/:storeId/agents/:agentId', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const agentId = cleanId(req.params['agentId']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const agent = upsertTenantAgent(ctx.tenantId, { ...body, id: agentId });
    res.json({ agent, agents: listTenantAgents(ctx.tenantId) });
  });

  router.delete('/ai-calls/stores/:storeId/agents/:agentId', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const agentId = cleanId(req.params['agentId']);
    const removed = deleteTenantAgent(ctx.tenantId, agentId);
    if (!removed) {
      res.status(400).json({ error: 'Cannot delete the last remaining voice agent.' });
      return;
    }
    res.json({ ok: true, agents: listTenantAgents(ctx.tenantId) });
  });

  router.post('/ai-calls/stores/:storeId/campaigns', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const campaign = createTenantCampaign(ctx.tenantId, {
      name: String(body['name'] || 'New Voice Campaign'),
      agentId: cleanId(body['agentId']),
      targetType: String(body['targetType'] || 'PENDING_ORDERS') as AiCallCampaignTargetType,
      totalTargets: Number(body['totalTargets'] || 0),
      customPhones: Array.isArray(body['customPhones']) ? (body['customPhones'] as string[]) : undefined,
      scheduledLabel: typeof body['scheduledLabel'] === 'string' ? body['scheduledLabel'] : undefined,
      status: body['status'] === 'DRAFT' || body['status'] === 'PAUSED' ? body['status'] : 'ACTIVE',
    });
    res.status(201).json({ campaign, campaigns: listTenantCampaigns(ctx.tenantId) });
  });

  router.patch('/ai-calls/stores/:storeId/campaigns/:campaignId', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const campaignId = cleanId(req.params['campaignId']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const updated = updateTenantCampaign(ctx.tenantId, campaignId, body);
    if (!updated) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json({ campaign: updated, campaigns: listTenantCampaigns(ctx.tenantId) });
  });

  router.delete('/ai-calls/stores/:storeId/campaigns/:campaignId', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const campaignId = cleanId(req.params['campaignId']);
    const removed = deleteTenantCampaign(ctx.tenantId, campaignId);
    if (!removed) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json({ ok: true, campaigns: listTenantCampaigns(ctx.tenantId) });
  });

  router.patch('/ai-calls/stores/:storeId/config', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Store Admin only manages non-technical store voice preferences & FAQ;
    // IPTSP/SIP credentials and global automation/retry rules are centrally controlled by Super Admin.
    const safePatch: Record<string, unknown> = {};
    const allowedStoreFields = [
      'enabled',
      'agentName',
      'language',
      'voiceName',
      'allowedDiscountPercent',
      'systemPromptOverride',
      'storeFaqNotes',
    ];
    for (const key of allowedStoreFields) {
      if (key in body) {
        safePatch[key] = body[key];
      }
    }
    const updated = updateTenantConfig(ctx.tenantId, safePatch);
    res.json({ config: updated });
  });

  router.get('/ai-calls/stores/:storeId/dedicated-numbers', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    res.json({
      callerIdentity: getStoreCallerIdentity(ctx.tenantId),
      availableNumbers: listAvailableDedicatedNumbers(),
    });
  });

  router.post('/ai-calls/stores/:storeId/dedicated-numbers/order', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    try {
      const result = submitDedicatedNumberOrder({
        tenantId: ctx.tenantId,
        storeName: String(body['storeName'] || ctx.tenantId).trim().slice(0, 80),
        requesterUid: ctx.actor.uid,
        ownerPhone: typeof body['ownerPhone'] === 'string' ? body['ownerPhone'] : undefined,
        numberId: cleanId(body['numberId'], 80),
        nidNumber: String(body['nidNumber'] || ''),
        nidDocumentDataUrl: String(body['nidDocumentDataUrl'] || ''),
        nidFileName: typeof body['nidFileName'] === 'string' ? body['nidFileName'] : undefined,
        tradeLicenseNumber: String(body['tradeLicenseNumber'] || ''),
        tradeLicenseDocumentDataUrl: String(body['tradeLicenseDocumentDataUrl'] || ''),
        tradeLicenseFileName:
          typeof body['tradeLicenseFileName'] === 'string' ? body['tradeLicenseFileName'] : undefined,
        paymentMethod: String(body['paymentMethod'] || 'BKASH_SEND_MONEY') as DedicatedNumberPaymentMethod,
        senderPhone: String(body['senderPhone'] || ''),
        trxId: String(body['trxId'] || ''),
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to submit dedicated number order.',
      });
    }
  });

  router.post('/ai-calls/stores/:storeId/purchase-pack', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const packId = cleanId(req.body?.packId, 64);
    const platform = getMaskedPlatformSettings();
    const pack = platform.packs.find((p) => p.id === packId && p.active);
    if (!pack) {
      res.status(404).json({ error: 'Minute pack not found or inactive.' });
      return;
    }
    const wallet = grantMinutesToTenant(
      ctx.tenantId,
      pack.minutes,
      `Purchased ${pack.name} (৳${pack.priceBdt})`,
    );
    res.json({
      ok: true,
      pack,
      wallet,
      logs: listTenantCallLogs(ctx.tenantId, 60),
    });
  });

  router.post('/ai-calls/stores/:storeId/ws-ticket', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const wallet = getOrCreateTenantWallet(ctx.tenantId);
    if (wallet.remainingSeconds <= 0) {
      res.status(402).json({ error: 'Insufficient AI Call minutes. Please top up a minute pack first.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawVoice = String(body['voiceName'] || '').trim() as AiVoiceName;
    const voiceName = VALID_AI_VOICE_NAMES.includes(rawVoice) ? rawVoice : undefined;
    const callerIdentity = getStoreCallerIdentity(ctx.tenantId);
    const callDirection: 'OUTBOUND' | 'INBOUND_CALLBACK' =
      body['callDirection'] === 'INBOUND_CALLBACK' ? 'INBOUND_CALLBACK' : 'OUTBOUND';
    const orderContext: AiCallOrderContext = {
      tenantId: ctx.tenantId,
      storeName: String(body['storeName'] || 'Ecomsentrix Store').trim().slice(0, 80),
      agentId: cleanId(body['agentId']) || undefined,
      agentName: String(body['agentName'] || '').trim().slice(0, 64) || undefined,
      voiceName,
      campaignId: cleanId(body['campaignId']) || undefined,
      mode: sanitizeMode(body['mode']),
      callDirection,
      callerIdNumber: String(body['callerIdNumber'] || callerIdentity.activeCallerId).trim().slice(0, 40),
      orderId: cleanId(body['orderId']) || undefined,
      orderNumber: String(body['orderNumber'] || '').trim().slice(0, 40) || undefined,
      incompleteOrderId: cleanId(body['incompleteOrderId']) || undefined,
      customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
      customerPhone: String(body['customerPhone'] || '01700000000').trim().slice(0, 24),
      customerAddress: String(body['customerAddress'] || '').trim().slice(0, 200) || undefined,
      itemsSummary: String(body['itemsSummary'] || '').trim().slice(0, 220) || undefined,
      grandTotal: typeof body['grandTotal'] === 'number' ? Math.max(0, body['grandTotal']) : undefined,
      deliveryCharge: typeof body['deliveryCharge'] === 'number' ? Math.max(0, body['deliveryCharge']) : undefined,
      paymentMethod: String(body['paymentMethod'] || 'COD').trim().slice(0, 32),
      customNote: String(body['customNote'] || '').trim().slice(0, 240) || undefined,
    };
    const ticketRec = issueWsTicket({
      tenantId: ctx.tenantId,
      actorUid: ctx.actor.uid,
      orderContext,
    });
    res.json({
      ticket: ticketRec.ticket,
      expiresInMs: 90_000,
      voiceTier: ticketRec.config.voiceTier,
      voiceName: ticketRec.config.voiceName,
      remainingSeconds: wallet.remainingSeconds,
    });
  });

  router.post('/ai-calls/stores/:storeId/preview-voice', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawVoice = String(body['voiceName'] || 'Kore').trim() as AiVoiceName;
    const voiceName = VALID_AI_VOICE_NAMES.includes(rawVoice) ? rawVoice : 'Kore';
    const storeName = String(body['storeName'] || 'আপনার স্টোর').trim().slice(0, 60);
    try {
      const sample = await synthesizeVoicePreview({ voiceName, storeName });
      res.json(sample);
    } catch (err) {
      const msg = formatFriendlyGeminiError(err, 'Voice preview');
      res.status(400).json({ error: msg });
    }
  });

  router.post('/ai-calls/stores/:storeId/simulate-turn', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const userText = String(body['userText'] || 'START_CALL').trim().slice(0, 800);
    const rawCustomerAudio = typeof body['customerAudioWavBase64'] === 'string' ? body['customerAudioWavBase64'].trim() : '';
    const customerAudioWavBase64 =
      rawCustomerAudio.length >= 256 && rawCustomerAudio.length <= 2_500_000 ? rawCustomerAudio : undefined;
    const synthesizeAudio = body['synthesizeAudio'] !== false;
    const rawHistory = Array.isArray(body['history']) ? body['history'] : [];
    const history: AiCallTranscriptLine[] = rawHistory
      .slice(-10)
      .map((item) => {
        const r = item as Record<string, unknown>;
        return {
          role: (r['role'] === 'CUSTOMER' || r['role'] === 'SYSTEM' ? r['role'] : 'AI') as AiCallTranscriptLine['role'],
          text: String(r['text'] || '').slice(0, 400),
          ts: String(r['ts'] || new Date().toISOString()),
        };
      });

    const rawVoice = String(body['voiceName'] || '').trim() as AiVoiceName;
    const voiceName = VALID_AI_VOICE_NAMES.includes(rawVoice) ? rawVoice : undefined;
    const callerIdentity = getStoreCallerIdentity(ctx.tenantId);
    const callDirection: 'OUTBOUND' | 'INBOUND_CALLBACK' =
      body['callDirection'] === 'INBOUND_CALLBACK' ? 'INBOUND_CALLBACK' : 'OUTBOUND';
    const orderContext: AiCallOrderContext = {
      tenantId: ctx.tenantId,
      storeName: String(body['storeName'] || 'Ecomsentrix Store').trim().slice(0, 80),
      agentId: cleanId(body['agentId']) || undefined,
      agentName: String(body['agentName'] || '').trim().slice(0, 64) || undefined,
      voiceName,
      campaignId: cleanId(body['campaignId']) || undefined,
      mode: sanitizeMode(body['mode']),
      callDirection,
      callerIdNumber: String(body['callerIdNumber'] || callerIdentity.activeCallerId).trim().slice(0, 40),
      orderId: cleanId(body['orderId']) || undefined,
      orderNumber: String(body['orderNumber'] || '').trim().slice(0, 40) || undefined,
      incompleteOrderId: cleanId(body['incompleteOrderId']) || undefined,
      customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
      customerPhone: String(body['customerPhone'] || '01700000000').trim().slice(0, 24),
      customerAddress: String(body['customerAddress'] || '').trim().slice(0, 200) || undefined,
      itemsSummary: String(body['itemsSummary'] || '').trim().slice(0, 220) || undefined,
      grandTotal: typeof body['grandTotal'] === 'number' ? Math.max(0, body['grandTotal']) : undefined,
      deliveryCharge: typeof body['deliveryCharge'] === 'number' ? Math.max(0, body['deliveryCharge']) : undefined,
      paymentMethod: String(body['paymentMethod'] || 'COD').trim().slice(0, 32),
      customNote: String(body['customNote'] || '').trim().slice(0, 240) || undefined,
    };

    try {
      const result = await runSmartVoiceTurn({
        tenantId: ctx.tenantId,
        orderContext,
        history,
        userText,
        customerAudioWavBase64,
        synthesizeAudio,
      });

      if (
        (result.suggestedOutcome || result.updatedAddress || result.alternatePhone) &&
        (orderContext.orderId || orderContext.incompleteOrderId)
      ) {
        const callbackAt = result.callbackDays
          ? new Date(Date.now() + result.callbackDays * 86_400_000).toISOString()
          : null;
        await deps.onOrderOutcome({
          tenantId: ctx.tenantId,
          orderId: orderContext.orderId,
          incompleteOrderId: orderContext.incompleteOrderId,
          outcome: result.suggestedOutcome || 'COMPLETED',
          discountPercent: result.discountAppliedPercent,
          callbackAt,
          updatedAddress: result.updatedAddress || undefined,
          alternatePhone: result.alternatePhone || undefined,
          summary: result.summary,
        }).catch(() => undefined);
      }

      res.json(result);
    } catch (err) {
      const msg = formatFriendlyGeminiError(err, 'Smart Voice');
      res.status(400).json({ error: msg });
    }
  });

  router.post('/ai-calls/stores/:storeId/trigger-call', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const config = getServerTenantConfig(ctx.tenantId);
    const simulatedOutcome = String(body['simulateOutcome'] || 'NO_ANSWER').toUpperCase();
    const attemptNumber = Math.max(1, Math.min(20, Math.round(Number(body['attemptNumber'] || 1))));
    const nowIso = new Date().toISOString();
    const orderId = cleanId(body['orderId']) || undefined;
    const orderNumber = String(body['orderNumber'] || '').trim().slice(0, 40) || undefined;
    const incompleteOrderId = cleanId(body['incompleteOrderId']) || undefined;

    if (simulatedOutcome === 'NO_ANSWER' || simulatedOutcome === 'BUSY') {
      const effectiveRetryRule =
        getMaskedPlatformSettings().globalAutomationRule?.retryRule ?? config.retryRule;
      const retryPlan = computeNextRetrySchedule({
        attemptNumber,
        retryRule: effectiveRetryRule,
      });
      let orderSyncNote = retryPlan.nextRetryLabel;
      if (retryPlan.exhausted && retryPlan.exhaustedAction && (orderId || incompleteOrderId)) {
        const mappedOutcome: AiCallOutcome =
          retryPlan.exhaustedAction === 'AUTO_CANCEL'
            ? 'CANCELLED'
            : retryPlan.exhaustedAction === 'AUTO_HOLD'
              ? 'HOLD'
              : 'COMPLETED';
        const hookRes = await deps.onOrderOutcome({
          tenantId: ctx.tenantId,
          orderId,
          incompleteOrderId,
          outcome: mappedOutcome,
          summary: retryPlan.nextRetryLabel,
        });
        orderSyncNote = `${retryPlan.nextRetryLabel} (${hookRes.detail})`;
      }

      const agentId = cleanId(body['agentId']) || undefined;
      const campaignId = cleanId(body['campaignId']) || undefined;
      const resolvedAgent = resolveEffectiveConfigForAgent(ctx.tenantId, agentId).agent;

      const log: AiCallLog = {
        id: `call_${Date.now()}_${randomBytes(3).toString('hex')}`,
        tenantId: ctx.tenantId,
        agentId: agentId || resolvedAgent?.id,
        agentName: String(body['agentName'] || resolvedAgent?.name || '').trim().slice(0, 64) || undefined,
        campaignId,
        mode: sanitizeMode(body['mode']),
        voiceTier: config.voiceTier,
        voiceName: config.voiceName,
        routingMode: config.routingMode,
        orderId,
        orderNumber,
        incompleteOrderId,
        customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
        customerPhone: String(body['customerPhone'] || '01700000000').trim().slice(0, 24),
        attemptNumber,
        status: retryPlan.exhausted ? 'COMPLETED' : 'SCHEDULED_RETRY',
        outcome: simulatedOutcome === 'BUSY' ? 'BUSY' : 'NO_ANSWER',
        durationSeconds: 0,
        billedSeconds: 0,
        summary: orderSyncNote,
        transcript: [
          {
            role: 'SYSTEM',
            text: `Outbound ${config.routingMode} attempt #${attemptNumber} -> ${simulatedOutcome}. ${orderSyncNote}`,
            ts: nowIso,
          },
        ],
        nextRetryAt: retryPlan.nextRetryAt,
        nextRetryLabel: retryPlan.nextRetryLabel,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      appendOrUpdateCallLog(log);
      recordCampaignOutcome(ctx.tenantId, campaignId, log.outcome);
      res.status(201).json({
        log,
        retryPlan,
        sipDispatchReady: Boolean(config.sipHost && config.sipCallerId),
      });
      return;
    }

    res.status(400).json({ error: 'Use simulator or complete-call for answered call recording.' });
  });

  router.post('/ai-calls/stores/:storeId/process-retries', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const config = getServerTenantConfig(ctx.tenantId);
    const logs = listTenantCallLogs(ctx.tenantId, 100);
    const forceAdvanceAll = req.body?.forceAdvanceAll === true;
    const nowMs = Date.now();

    const scheduled = logs.filter((l) => {
      if (l.status !== 'SCHEDULED_RETRY') return false;
      if (forceAdvanceAll) return true;
      return l.nextRetryAt ? Date.parse(l.nextRetryAt) <= nowMs : true;
    });

    const effectiveRetryRule =
      getMaskedPlatformSettings().globalAutomationRule?.retryRule ?? config.retryRule;
    const processed: AiCallLog[] = [];
    for (const item of scheduled) {
      const nextAttempt = item.attemptNumber + 1;
      const retryPlan = computeNextRetrySchedule({
        attemptNumber: nextAttempt,
        retryRule: effectiveRetryRule,
      });
      const nowIso = new Date().toISOString();
      const summary = retryPlan.nextRetryLabel;
      if (retryPlan.exhausted && retryPlan.exhaustedAction && (item.orderId || item.incompleteOrderId)) {
        const mappedOutcome: AiCallOutcome =
          retryPlan.exhaustedAction === 'AUTO_CANCEL'
            ? 'CANCELLED'
            : retryPlan.exhaustedAction === 'AUTO_HOLD'
              ? 'HOLD'
              : 'COMPLETED';
        await deps.onOrderOutcome({
          tenantId: ctx.tenantId,
          orderId: item.orderId,
          incompleteOrderId: item.incompleteOrderId,
          outcome: mappedOutcome,
          summary,
        }).catch(() => undefined);
      }

      const updated: AiCallLog = {
        ...item,
        attemptNumber: nextAttempt,
        status: retryPlan.exhausted ? 'COMPLETED' : 'SCHEDULED_RETRY',
        summary,
        nextRetryAt: retryPlan.nextRetryAt,
        nextRetryLabel: retryPlan.nextRetryLabel,
        transcript: [
          ...item.transcript,
          {
            role: 'SYSTEM',
            text: `Retry processor attempt #${nextAttempt}: ${summary}`,
            ts: nowIso,
          },
        ],
        updatedAt: nowIso,
      };
      appendOrUpdateCallLog(updated);
      processed.push(updated);
    }

    res.json({
      processedCount: processed.length,
      processed,
      logs: listTenantCallLogs(ctx.tenantId, 100),
    });
  });

  router.post('/ai-calls/stores/:storeId/complete-call', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const config = getServerTenantConfig(ctx.tenantId);
    const voiceTier: AiVoiceEngineTier =
      body['voiceTier'] === 'SMART_LOW_COST' ? 'SMART_LOW_COST' : 'ULTRA_HUMAN_LIVE';
    const outcome = sanitizeOutcome(body['outcome']);
    const durationSeconds = Math.max(1, Math.min(3600, Math.round(Number(body['durationSeconds'] || 15))));
    const alreadyBilled = body['alreadyBilled'] === true;

    let wallet = getOrCreateTenantWallet(ctx.tenantId);
    let billedSeconds = Number(body['billedSeconds'] || 0);
    if (!alreadyBilled) {
      const billing = deductCallSeconds(ctx.tenantId, durationSeconds, voiceTier);
      wallet = billing.wallet;
      billedSeconds = billing.billedSeconds;
    }

    const orderId = cleanId(body['orderId']) || undefined;
    const orderNumber = String(body['orderNumber'] || '').trim().slice(0, 40) || undefined;
    const incompleteOrderId = cleanId(body['incompleteOrderId']) || undefined;
    const summary = String(body['summary'] || `AI Call concluded with ${outcome}`).trim().slice(0, 260);
    const callbackAt =
      typeof body['callbackAt'] === 'string' && body['callbackAt'].trim()
        ? body['callbackAt'].trim().slice(0, 40)
        : outcome === 'CALLBACK_SCHEDULED'
          ? new Date(Date.now() + (config.retryRule.callbackDaysDefault || 5) * 86_400_000).toISOString()
          : null;

    if (orderId || incompleteOrderId) {
      await deps.onOrderOutcome({
        tenantId: ctx.tenantId,
        orderId,
        incompleteOrderId,
        outcome,
        discountPercent:
          typeof body['discountPercent'] === 'number' ? Number(body['discountPercent']) : undefined,
        callbackAt,
        summary,
      }).catch(() => undefined);
    }

    const rawTranscript = Array.isArray(body['transcript']) ? body['transcript'] : [];
    const transcript: AiCallTranscriptLine[] = rawTranscript.slice(-40).map((t) => {
      const r = t as Record<string, unknown>;
      return {
        role: (r['role'] === 'CUSTOMER' || r['role'] === 'SYSTEM' ? r['role'] : 'AI') as AiCallTranscriptLine['role'],
        text: String(r['text'] || '').slice(0, 400),
        ts: String(r['ts'] || new Date().toISOString()),
      };
    });

    const agentId = cleanId(body['agentId']) || undefined;
    const campaignId = cleanId(body['campaignId']) || undefined;
    const resolvedAgent = resolveEffectiveConfigForAgent(ctx.tenantId, agentId).agent;
    const callerIdentity = getStoreCallerIdentity(ctx.tenantId);
    const callDirection: 'OUTBOUND' | 'INBOUND_CALLBACK' =
      body['callDirection'] === 'INBOUND_CALLBACK' ? 'INBOUND_CALLBACK' : 'OUTBOUND';
    const nowIso = new Date().toISOString();
    const log: AiCallLog = {
      id: cleanId(body['callLogId'], 64) || `call_${Date.now()}_${randomBytes(3).toString('hex')}`,
      tenantId: ctx.tenantId,
      agentId: agentId || resolvedAgent?.id,
      agentName: String(body['agentName'] || resolvedAgent?.name || '').trim().slice(0, 64) || undefined,
      campaignId,
      mode: sanitizeMode(body['mode']),
      callDirection,
      callerIdNumber: String(body['callerIdNumber'] || callerIdentity.activeCallerId).trim().slice(0, 40),
      voiceTier,
      voiceName: resolvedAgent?.voiceName || config.voiceName,
      routingMode: (body['routingMode'] === 'IPTSP_SIP_TRUNK'
        ? 'IPTSP_SIP_TRUNK'
        : 'BROWSER_SIMULATOR'),
      orderId,
      orderNumber,
      incompleteOrderId,
      customerName: String(body['customerName'] || 'Customer').trim().slice(0, 80),
      customerPhone: String(body['customerPhone'] || '01700000000').trim().slice(0, 24),
      attemptNumber: Math.max(1, Math.round(Number(body['attemptNumber'] || 1))),
      status: 'COMPLETED',
      outcome,
      durationSeconds,
      billedSeconds,
      summary,
      transcript,
      callbackAt,
      toolActions: Array.isArray(body['toolActions'])
        ? body['toolActions'].map((a) => String(a).slice(0, 80)).slice(0, 10)
        : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    appendOrUpdateCallLog(log);
    recordCampaignOutcome(ctx.tenantId, campaignId, outcome);

    res.status(201).json({
      log,
      wallet,
      campaigns: listTenantCampaigns(ctx.tenantId),
      logs: listTenantCallLogs(ctx.tenantId, 120),
    });
  });

  // Upload client-mixed audio recording for Smart TTS / Azure Neural calls
  router.post(
    '/ai-calls/stores/:storeId/logs/:logId/recording',
    express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '15mb' }),
    async (req, res) => {
      const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
      if (!ctx) return;
      const logId = cleanId(req.params['logId'], 80);
      if (!logId) {
        res.status(400).json({ error: 'Valid call log ID is required.' });
        return;
      }
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (rawBuf.length < 64) {
        res.status(400).json({ error: 'Audio recording payload is empty.' });
        return;
      }
      const mimeType = String(req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
      const durationSec = Math.max(1, Math.min(3600, Math.round(Number(req.query['duration'] || 1))));
      try {
        const meta = saveCallRecordingBuffer({
          tenantId: ctx.tenantId,
          callLogId: logId,
          buffer: rawBuf,
          mimeType,
          durationSeconds: durationSec,
        });
        const updated = attachRecordingToCallLog(ctx.tenantId, logId, meta);
        res.status(201).json({
          ok: true,
          log: updated,
          logs: listTenantCallLogs(ctx.tenantId, 120),
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to save call recording.',
        });
      }
    },
  );

  // Stream or download authenticated tenant-scoped call recording proof
  router.get('/ai-calls/stores/:storeId/logs/:logId/recording', async (req, res) => {
    const ctx = await requireAuthorizedTenant(req, res, req.params['storeId']);
    if (!ctx) return;
    const logId = cleanId(req.params['logId'], 80);
    if (!logId) {
      res.status(400).json({ error: 'Valid call log ID is required.' });
      return;
    }
    const rec = readCallRecordingFile(ctx.tenantId, logId);
    if (!rec) {
      res.status(404).json({ error: 'Call recording not found for this call.' });
      return;
    }

    const totalSize = rec.sizeBytes;
    const fileName = `call-recording-${logId}.${rec.ext}`;
    res.setHeader('Content-Type', rec.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    if (req.query['download'] === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = startStr ? Math.min(totalSize - 1, Math.max(0, Number(startStr))) : 0;
      const end = endStr ? Math.min(totalSize - 1, Math.max(start, Number(endStr))) : totalSize - 1;
      const chunk = rec.buffer.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(chunk.length));
      res.end(chunk);
      return;
    }

    res.setHeader('Content-Length', String(totalSize));
    res.end(rec.buffer);
  });

  // =========================================================================
  // SUPER ADMIN ROUTES (/api/v1/super-admin/ai-calls/*)
  // =========================================================================

  router.get('/super-admin/ai-calls/overview', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    res.json(getSuperAdminAiCallOverview());
  });

  router.patch('/super-admin/ai-calls/settings', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const updated = updatePlatformSettings((req.body ?? {}) as Record<string, unknown>);
    res.json({ platformSettings: updated });
  });

  router.post('/super-admin/ai-calls/stores/:storeId/grant-minutes', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const storeId = cleanId(req.params['storeId']);
    if (!storeId) {
      res.status(400).json({ error: 'Valid storeId is required.' });
      return;
    }
    const minutes = Math.max(1, Math.min(50000, Math.round(Number(req.body?.minutes || 60))));
    const reason = String(req.body?.reason || `Super Admin granted +${minutes} min`).trim().slice(0, 120);
    const wallet = grantMinutesToTenant(storeId, minutes, reason);
    res.json({ ok: true, wallet });
  });

  router.post('/super-admin/ai-calls/test-azure-voice', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const gender: 'FEMALE' | 'MALE' = body['gender'] === 'MALE' ? 'MALE' : 'FEMALE';
      const femaleVoice = typeof body['femaleVoice'] === 'string' ? body['femaleVoice'] : undefined;
      const maleVoice = typeof body['maleVoice'] === 'string' ? body['maleVoice'] : undefined;
      const result = await testAzureSpeechPreview({ gender, femaleVoice, maleVoice });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: formatFriendlyGeminiError(err, 'Azure Speech voice test'),
      });
    }
  });

  // Super Admin Dedicated 096xx Number Pool Management
  router.post('/super-admin/ai-calls/dedicated-numbers', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    try {
      const item = upsertDedicatedNumber({
        phoneNumber: String(body['phoneNumber'] || ''),
        tier: String(body['tier'] || 'BASIC') as DedicatedNumberTier,
        tagLabel: typeof body['tagLabel'] === 'string' ? body['tagLabel'] : undefined,
        setupPriceBdt: Number(body['setupPriceBdt'] ?? 1500),
        monthlyFeeBdt: Number(body['monthlyFeeBdt'] ?? 600),
        sipProvider: (body['sipProvider'] as IptspProviderId | undefined) || undefined,
        sipUsername: typeof body['sipUsername'] === 'string' ? body['sipUsername'] : undefined,
        notes: typeof body['notes'] === 'string' ? body['notes'] : undefined,
        inboundCallbackEnabled: body['inboundCallbackEnabled'] !== false,
      });
      res.status(201).json({ number: item, dedicatedNumbers: listAllDedicatedNumbers() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to add 096xx number.' });
    }
  });

  router.patch('/super-admin/ai-calls/dedicated-numbers/:numberId', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const numberId = cleanId(req.params['numberId'], 80);
    const body = (req.body ?? {}) as Record<string, unknown>;
    try {
      const item = upsertDedicatedNumber({
        id: numberId,
        phoneNumber: String(body['phoneNumber'] || ''),
        tier: String(body['tier'] || 'BASIC') as DedicatedNumberTier,
        tagLabel: typeof body['tagLabel'] === 'string' ? body['tagLabel'] : undefined,
        setupPriceBdt: Number(body['setupPriceBdt'] ?? 1500),
        monthlyFeeBdt: Number(body['monthlyFeeBdt'] ?? 600),
        sipProvider: (body['sipProvider'] as IptspProviderId | undefined) || undefined,
        sipUsername: typeof body['sipUsername'] === 'string' ? body['sipUsername'] : undefined,
        notes: typeof body['notes'] === 'string' ? body['notes'] : undefined,
        inboundCallbackEnabled:
          typeof body['inboundCallbackEnabled'] === 'boolean' ? body['inboundCallbackEnabled'] : undefined,
      });
      res.json({ number: item, dedicatedNumbers: listAllDedicatedNumbers() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update number.' });
    }
  });

  router.delete('/super-admin/ai-calls/dedicated-numbers/:numberId', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const numberId = cleanId(req.params['numberId'], 80);
    try {
      deleteDedicatedNumber(numberId);
      res.json({ ok: true, dedicatedNumbers: listAllDedicatedNumbers() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete number.' });
    }
  });

  router.post('/super-admin/ai-calls/dedicated-number-orders/:orderId/review', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const orderId = cleanId(req.params['orderId'], 80);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const decision = body['decision'] === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    try {
      const result = reviewDedicatedNumberOrder({
        orderId,
        decision,
        reviewNote: typeof body['reviewNote'] === 'string' ? body['reviewNote'] : undefined,
        sipProvider: (body['sipProvider'] as IptspProviderId | undefined) || undefined,
        sipUsername: typeof body['sipUsername'] === 'string' ? body['sipUsername'] : undefined,
        renewalDays: typeof body['renewalDays'] === 'number' ? body['renewalDays'] : 30,
      });
      res.json({
        ...result,
        dedicatedNumbers: listAllDedicatedNumbers(),
        dedicatedNumberOrders: listDedicatedNumberOrders(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Order review failed.' });
    }
  });

  router.post('/super-admin/ai-calls/stores/:storeId/assign-number', async (req, res) => {
    const admin = await deps.verifySuperAdmin(req);
    if (!admin) {
      res.status(401).json({ error: 'Super Admin authentication required.' });
      return;
    }
    const storeId = cleanId(req.params['storeId'], 80);
    if (!storeId) {
      res.status(400).json({ error: 'Valid storeId is required.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    try {
      const rawNumberId = body['numberId'];
      const numberId = typeof rawNumberId === 'string' && rawNumberId.trim() ? cleanId(rawNumberId, 80) : null;
      const result = assignStoreDedicatedNumber({
        tenantId: storeId,
        storeName: String(body['storeName'] || storeId).trim().slice(0, 80),
        numberId,
        renewalDays: typeof body['renewalDays'] === 'number' ? body['renewalDays'] : 30,
        inboundCallbackEnabled:
          typeof body['inboundCallbackEnabled'] === 'boolean' ? body['inboundCallbackEnabled'] : true,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to assign number to store.' });
    }
  });

  // =========================================================================
  // LIVE WEBSOCKET HANDLER (/api/v1/ai-calls/live?ticket=...)
  // =========================================================================

  async function handleLiveWebSocketConnection(ws: WebSocket, reqUrl: string): Promise<void> {
    let ticket = '';
    try {
      const parsed = new URL(reqUrl, 'http://localhost:3000');
      ticket = parsed.searchParams.get('ticket') || '';
    } catch {
      ws.close(1008, 'Malformed WebSocket URL');
      return;
    }

    const ticketRec = consumeWsTicket(ticket);
    if (!ticketRec) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid or expired voice session ticket.' }));
      ws.close(1008, 'Unauthorized ticket');
      return;
    }

    const startedAtMs = Date.now();
    const audioRecorder = new LiveCallAudioRecorder(startedAtMs);
    const transcript: AiCallTranscriptLine[] = [];
    const toolActions: string[] = [];
    let latestOutcome: AiCallOutcome | undefined;
    let latestSummary = '';
    let latestDiscount = 0;
    let latestCallbackAt: string | null = null;
    let aiTurnBuffer = '';
    let userTurnBuffer = '';
    let cleanedUp = false;
    let silenceTimer: ReturnType<typeof setTimeout> | null = null;
    let goodbyeCloseTimer: ReturnType<typeof setTimeout> | null = null;
    let wsHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let estimatedAudioPlaybackEndMs = Date.now();
    let silenceKnocks = 0;
    let closingForSilence = false;
    let interactionInProgress = false;

    const clearSilenceTimers = () => {
      if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
      }
      if (goodbyeCloseTimer) {
        clearTimeout(goodbyeCloseTimer);
        goodbyeCloseTimer = null;
      }
    };

    const scheduleSilenceWatchdog = () => {
      clearSilenceTimers();
      if (cleanedUp || closingForSilence || interactionInProgress || !bridge) return;
      // Wait for browser 24kHz PCM buffer playback to finish BEFORE counting patient silence seconds
      const remainingPlaybackMs = Math.max(0, Math.min(25_000, estimatedAudioPlaybackEndMs - Date.now()));
      const baseWaitMs = silenceKnocks === 0 ? 12_000 : silenceKnocks === 1 ? 13_000 : 14_000;
      const waitMs = remainingPlaybackMs + baseWaitMs;
      silenceTimer = setTimeout(() => {
        if (cleanedUp || closingForSilence || interactionInProgress || !bridge || ws.readyState !== ws.OPEN) return;
        silenceKnocks += 1;
        if (silenceKnocks === 1) {
          bridge.sendTextPrompt(
            '[SYSTEM SILENCE CHECK 1]: The customer has not spoken for 12 seconds. Speak very calmly, politely, and softly in Bangla using "স্যার" or "ম্যাডাম" (never ভাইয়া/আপু): "হ্যালো স্যার... আপনি কি আমার কথা শুনতে পাচ্ছেন?" Then pause and listen.',
          );
        } else if (silenceKnocks === 2) {
          bridge.sendTextPrompt(
            '[SYSTEM SILENCE CHECK 2]: Still no response from the customer. Speak calmly and gently in Bangla using "স্যার" or "ম্যাডাম": "হ্যালো? স্যার, আমার কথা কি শোনা যাচ্ছে? মনে হয় লাইনে একটু সমস্যা হচ্ছে..." Then pause and listen.',
          );
        } else {
          closingForSilence = true;
          latestOutcome = latestOutcome || 'NO_ANSWER';
          latestSummary = latestSummary || 'No customer voice response after polite silence checks.';
          bridge.sendTextPrompt(
            '[SYSTEM SILENCE CHECK 3 - POLITE END]: Still no response. Speak one very polite, calm closing sentence in Bangla using "স্যার" or "ম্যাডাম": "দুঃখিত স্যার, সম্ভবত আপনি এখন ব্যস্ত আছেন অথবা নেটওয়ার্কে সমস্যা হচ্ছে। আমি একটু পরে আবার কল দেব, ভালো থাকবেন। আসসালামু আলাইকুম।"',
          );
          goodbyeCloseTimer = setTimeout(() => {
            if (!cleanedUp) {
              finalizeSession();
              if (ws.readyState === ws.OPEN) {
                ws.close(1000, 'Ended politely after no response');
              }
            }
          }, 6800);
        }
      }, waitMs);
    };

    let bridge: Awaited<ReturnType<typeof openGeminiLiveVoiceBridge>> | null = null;
    let clientDisconnectedEarly = false;
    ws.once('close', () => {
      clientDisconnectedEarly = true;
    });
    ws.on('error', () => {
      // Handled safely via close/finalize
    });

    const finalizeSession = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearSilenceTimers();
      if (wsHeartbeatTimer) {
        clearInterval(wsHeartbeatTimer);
        wsHeartbeatTimer = null;
      }
      bridge?.close();
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
      const { wallet, billedSeconds } = deductCallSeconds(
        ticketRec.tenantId,
        durationSec,
        'ULTRA_HUMAN_LIVE',
      );
      if (userTurnBuffer.trim()) {
        transcript.push({ role: 'CUSTOMER', text: userTurnBuffer.trim(), ts: new Date().toISOString() });
      }
      if (aiTurnBuffer.trim()) {
        transcript.push({ role: 'AI', text: aiTurnBuffer.trim(), ts: new Date().toISOString() });
      }
      const nowIso = new Date().toISOString();
      const logId = `live_${Date.now()}_${randomBytes(3).toString('hex')}`;
      let recordingMeta:
        | {
            hasRecording: true;
            recordingMimeType: string;
            recordingSizeBytes: number;
            recordingDurationSeconds: number;
          }
        | undefined;
      try {
        const exported = audioRecorder.exportWavBuffer();
        if (exported && exported.buffer.length > 64) {
          recordingMeta = saveCallRecordingBuffer({
            tenantId: ticketRec.tenantId,
            callLogId: logId,
            buffer: exported.buffer,
            mimeType: 'audio/wav',
            durationSeconds: exported.durationSeconds,
          });
        }
      } catch {
        // Non-blocking: still persist call log & transcript if recording save fails
      }

      const log: AiCallLog = {
        id: logId,
        tenantId: ticketRec.tenantId,
        agentId: ticketRec.orderContext.agentId,
        agentName: ticketRec.orderContext.agentName,
        campaignId: ticketRec.orderContext.campaignId,
        mode: ticketRec.orderContext.mode,
        callDirection: ticketRec.orderContext.callDirection || 'OUTBOUND',
        callerIdNumber: ticketRec.orderContext.callerIdNumber,
        voiceTier: 'ULTRA_HUMAN_LIVE',
        voiceName: ticketRec.config.voiceName,
        routingMode: 'BROWSER_SIMULATOR',
        orderId: ticketRec.orderContext.orderId,
        orderNumber: ticketRec.orderContext.orderNumber,
        incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
        customerName: ticketRec.orderContext.customerName,
        customerPhone: ticketRec.orderContext.customerPhone,
        attemptNumber: 1,
        status: 'COMPLETED',
        outcome: latestOutcome || 'COMPLETED',
        durationSeconds: durationSec,
        billedSeconds,
        summary:
          latestSummary ||
          `Live Gemini Audio call completed (${durationSec}s)${latestOutcome ? ` -> ${latestOutcome}` : ''}`,
        transcript,
        callbackAt: latestCallbackAt,
        toolActions: toolActions.length > 0 ? toolActions : undefined,
        ...(recordingMeta ?? {}),
        createdAt: new Date(startedAtMs).toISOString(),
        updatedAt: nowIso,
      };
      appendOrUpdateCallLog(log);
      recordCampaignOutcome(ticketRec.tenantId, ticketRec.orderContext.campaignId, log.outcome);
      if (ws.readyState === ws.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'session_ended',
            durationSeconds: durationSec,
            billedSeconds,
            wallet,
            campaigns: listTenantCampaigns(ticketRec.tenantId),
            log,
          }),
        );
      }
    };

    try {
      bridge = await openGeminiLiveVoiceBridge({
        ticketRecord: ticketRec,
        onAudioOutput: (base64Pcm24k) => {
          // Record AI agent audio onto dual-track call recording timeline
          audioRecorder.addAiPcm24k(base64Pcm24k);
          // Track estimated playback end time (24kHz * 16-bit mono = 48,000 bytes/sec)
          const chunkBytes = Math.floor(base64Pcm24k.length * 0.75);
          const chunkMs = Math.round((chunkBytes / 48000) * 1000);
          estimatedAudioPlaybackEndMs = Math.max(Date.now(), estimatedAudioPlaybackEndMs) + chunkMs;
          // Cancel pending silence watchdog while AI is actively speaking
          if (silenceTimer) {
            clearTimeout(silenceTimer);
            silenceTimer = null;
          }
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'audio', data: base64Pcm24k }));
          }
        },
        onTranscript: (role, text) => {
          if (role === 'CUSTOMER') {
            silenceKnocks = 0;
            closingForSilence = false;
            clearSilenceTimers();
            if (aiTurnBuffer.trim()) {
              transcript.push({ role: 'AI', text: aiTurnBuffer.trim(), ts: new Date().toISOString() });
              aiTurnBuffer = '';
            }
            userTurnBuffer += text;
          } else {
            if (userTurnBuffer.trim()) {
              transcript.push({ role: 'CUSTOMER', text: userTurnBuffer.trim(), ts: new Date().toISOString() });
              userTurnBuffer = '';
            }
            aiTurnBuffer += text;
          }
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'transcript', role, text }));
          }
        },
        onInterrupted: () => {
          audioRecorder.markAiInterrupted();
          estimatedAudioPlaybackEndMs = Date.now();
          silenceKnocks = 0;
          closingForSilence = false;
          clearSilenceTimers();
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'interrupted' }));
          }
        },
        onTurnComplete: () => {
          scheduleSilenceWatchdog();
        },
        onInteractionStatus: (inProgress) => {
          interactionInProgress = inProgress;
          if (inProgress) {
            clearSilenceTimers();
          } else if (!cleanedUp && !closingForSilence) {
            scheduleSilenceWatchdog();
          }
        },
        onToolAction: async (action) => {
          const ts = new Date().toISOString();
          if (action.type === 'DETAILS') {
            const detailSummary =
              action.summary ||
              (action.updatedAddress
                ? `Updated delivery address: ${action.updatedAddress}`
                : `Saved alternate phone: ${action.alternatePhone || ''}`);
            latestSummary = detailSummary;
            if (action.updatedAddress) {
              toolActions.push(`address:${action.updatedAddress.slice(0, 48)}`);
            }
            if (action.alternatePhone) {
              toolActions.push(`altPhone:${action.alternatePhone}`);
            }
            const hook = await deps.onOrderOutcome({
              tenantId: ticketRec.tenantId,
              orderId: ticketRec.orderContext.orderId,
              incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
              outcome: latestOutcome || 'COMPLETED',
              updatedAddress: action.updatedAddress,
              alternatePhone: action.alternatePhone,
              summary: detailSummary,
            });
            if (ws.readyState === ws.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'tool_action',
                  action: action.type,
                  updatedAddress: action.updatedAddress,
                  alternatePhone: action.alternatePhone,
                  summary: detailSummary,
                  serverApplied: hook.applied,
                  orderId: ticketRec.orderContext.orderId,
                  incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
                }),
              );
            }
            transcript.push({ role: 'SYSTEM', text: `Tool: ${detailSummary}`, ts });
            return {
              ok: true,
              updatedAddress: action.updatedAddress,
              alternatePhone: action.alternatePhone,
              serverApplied: hook.applied,
            };
          }
          if (action.type === 'OUTCOME' && action.outcome) {
            latestOutcome = action.outcome;
            latestSummary = action.summary || `Outcome ${action.outcome}`;
            toolActions.push(`outcome:${action.outcome}`);
            const hook = await deps.onOrderOutcome({
              tenantId: ticketRec.tenantId,
              orderId: ticketRec.orderContext.orderId,
              incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
              outcome: action.outcome,
              discountPercent: latestDiscount || undefined,
              updatedAddress: action.updatedAddress,
              alternatePhone: action.alternatePhone,
              summary: latestSummary,
            });
            if (ws.readyState === ws.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'tool_action',
                  action: action.type,
                  outcome: action.outcome,
                  updatedAddress: action.updatedAddress,
                  alternatePhone: action.alternatePhone,
                  summary: latestSummary,
                  serverApplied: hook.applied,
                  orderId: ticketRec.orderContext.orderId,
                  incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
                }),
              );
            }
            transcript.push({ role: 'SYSTEM', text: `Tool: ${latestSummary}`, ts });
            return { ok: true, outcome: action.outcome, serverApplied: hook.applied };
          }
          if (action.type === 'CALLBACK') {
            latestOutcome = 'CALLBACK_SCHEDULED';
            const days = action.callbackDays || 5;
            latestCallbackAt = new Date(Date.now() + days * 86_400_000).toISOString();
            latestSummary = action.summary || `Scheduled callback in ${days} days`;
            toolActions.push(`callback:${days}d`);
            await deps.onOrderOutcome({
              tenantId: ticketRec.tenantId,
              orderId: ticketRec.orderContext.orderId,
              incompleteOrderId: ticketRec.orderContext.incompleteOrderId,
              outcome: 'CALLBACK_SCHEDULED',
              callbackAt: latestCallbackAt,
              summary: latestSummary,
            });
            if (ws.readyState === ws.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'tool_action',
                  action: 'CALLBACK',
                  outcome: 'CALLBACK_SCHEDULED',
                  callbackAt: latestCallbackAt,
                  summary: latestSummary,
                  orderId: ticketRec.orderContext.orderId,
                }),
              );
            }
            transcript.push({ role: 'SYSTEM', text: `Tool: ${latestSummary}`, ts });
            return { ok: true, callbackAt: latestCallbackAt };
          }
          if (action.type === 'DISCOUNT') {
            latestDiscount = action.discountPercent ?? 0;
            latestSummary = action.summary || `Applied ${latestDiscount}% recovery discount`;
            toolActions.push(`discount:${latestDiscount}%`);
            if (ws.readyState === ws.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'tool_action',
                  action: 'DISCOUNT',
                  discountPercent: latestDiscount,
                  summary: latestSummary,
                }),
              );
            }
            transcript.push({ role: 'SYSTEM', text: `Tool: ${latestSummary}`, ts });
            return { ok: true, discountPercent: latestDiscount };
          }
          return { ok: true };
        },
        onError: (msg) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: formatFriendlyGeminiError(msg, 'Live Audio') }));
          }
        },
        onClose: () => {
          finalizeSession();
        },
      });

      if (clientDisconnectedEarly || ws.readyState !== ws.OPEN) {
        finalizeSession();
        return;
      }

      ws.send(
        JSON.stringify({
          type: 'connected',
          voiceTier: 'ULTRA_HUMAN_LIVE',
          voiceName: ticketRec.config.voiceName,
          agentName: ticketRec.config.agentName,
        }),
      );

      // Keep proxy/load-balancer TCP & WebSocket channel alive well past 90s during long calls
      wsHeartbeatTimer = setInterval(() => {
        if (cleanedUp || ws.readyState !== ws.OPEN) {
          if (wsHeartbeatTimer) {
            clearInterval(wsHeartbeatTimer);
            wsHeartbeatTimer = null;
          }
          return;
        }
        try {
          ws.ping();
          ws.send(JSON.stringify({ type: 'keepalive', ts: Date.now() }));
        } catch {
          // Non-blocking heartbeat guard
        }
      }, 20_000);
    } catch (err) {
      const msg = formatFriendlyGeminiError(err, 'Live Audio');
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: msg }));
        ws.close(1011, 'Gemini Live init error');
      }
      return;
    }

    ws.on('message', (raw) => {
      if (!bridge || cleanedUp) return;
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; data?: string; text?: string };
        if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          audioRecorder.addCustomerPcm16k(msg.data);
          bridge.sendAudioChunk(msg.data);
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          silenceKnocks = 0;
          closingForSilence = false;
          clearSilenceTimers();
          bridge.sendTextPrompt(msg.text);
        } else if (msg.type === 'end') {
          finalizeSession();
          ws.close(1000, 'Ended by user');
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      finalizeSession();
    });
  }

  return { router, handleLiveWebSocketConnection };
}
