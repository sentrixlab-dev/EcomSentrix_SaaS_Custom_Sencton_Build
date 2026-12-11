import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import {
  AiCallAgentConfig,
  AiCallAgentProfile,
  AiCallCampaign,
  AiCallCampaignStatus,
  AiCallCampaignTargetType,
  AiCallLog,
  AiCallMinutePack,
  AiCallMode,
  AiCallOutcome,
  AiCallTranscriptLine,
  AiCallWallet,
  AiVoiceName,
  AiVoiceProvider,
  DedicatedNumberItem,
  DedicatedNumberOrder,
  DedicatedNumberPaymentMethod,
  IncompleteOrder,
  OrderStatus,
  StoreCallerIdentity,
  StoreOrder,
} from '../../../core/models/saas.models';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import { TenantAdminService } from './tenant-admin.service';

export interface PlatformRateSummary {
  smartRateBdtPerMin: number;
  liveRateBdtPerMin: number;
  liveSecondMultiplier: number;
  platformSipConfigured: boolean;
  platformSipProvider: string;
  platformSipCallerId: string;
  activeVoiceProvider?: AiVoiceProvider;
  azureSpeechConfigured?: boolean;
  azureKeyFound?: boolean;
  azureRegionFound?: boolean;
  azureFemaleVoice?: string;
  azureMaleVoice?: string;
  geminiConfigured?: boolean;
}

export interface AiVoiceCatalogItem {
  id: AiVoiceName;
  gender: 'FEMALE' | 'MALE';
  labelEn: string;
  labelBn: string;
  toneEn: string;
  toneBn: string;
  personaBn: string;
}

export const AI_VOICE_CATALOG: readonly AiVoiceCatalogItem[] = [
  {
    id: 'Kore',
    gender: 'FEMALE',
    labelEn: 'Kore · Warm Female',
    labelBn: 'রাইসা · নরম ও আন্তরিক (ফিমেল)',
    toneEn: 'Warm & Natural',
    toneBn: 'নরম ও ন্যাচারাল',
    personaBn: 'রাইসা',
  },
  {
    id: 'Zephyr',
    gender: 'FEMALE',
    labelEn: 'Zephyr · Soft Bright Female',
    labelBn: 'নাদিয়া · চিকন ও মিষ্টি (ফিমেল)',
    toneEn: 'Light & Soft',
    toneBn: 'চিকন ও মিষ্টি',
    personaBn: 'নাদিয়া',
  },
  {
    id: 'Aoede',
    gender: 'FEMALE',
    labelEn: 'Aoede · Friendly Female',
    labelBn: 'তাসনিম · প্রাণবন্ত ও ফ্রেন্ডলি (ফিমেল)',
    toneEn: 'Expressive',
    toneBn: 'প্রাণবন্ত',
    personaBn: 'তাসনিম',
  },
  {
    id: 'Leda',
    gender: 'FEMALE',
    labelEn: 'Leda · Mature Calm Female',
    labelBn: 'ফারজানা · ভারী ও মার্জিত (ফিমেল)',
    toneEn: 'Deep & Calm',
    toneBn: 'ভারী ও মার্জিত',
    personaBn: 'ফারজানা',
  },
  {
    id: 'Puck',
    gender: 'MALE',
    labelEn: 'Puck · Young Energetic Male',
    labelBn: 'তানভীর · তরুণ ও চটপটে (মেইল)',
    toneEn: 'Young & Crisp',
    toneBn: 'তরুণ ও চটপটে',
    personaBn: 'তানভীর',
  },
  {
    id: 'Charon',
    gender: 'MALE',
    labelEn: 'Charon · Calm Executive Male',
    labelBn: 'আরাফাত · শান্ত ও প্রফেশনাল (মেইল)',
    toneEn: 'Balanced Male',
    toneBn: 'শান্ত ও মার্জিত',
    personaBn: 'আরাফাত',
  },
  {
    id: 'Orus',
    gender: 'MALE',
    labelEn: 'Orus · Clear Confident Male',
    labelBn: 'রাফি · স্পষ্ট ও আত্মবিশ্বাসী (মেইল)',
    toneEn: 'Clear & Firm',
    toneBn: 'স্পষ্ট ও ফর্মাল',
    personaBn: 'রাফি',
  },
  {
    id: 'Fenrir',
    gender: 'MALE',
    labelEn: 'Fenrir · Deep Heavy Male',
    labelBn: 'ইমরান · মোটা ও গম্ভীর (মেইল)',
    toneEn: 'Deep Bass',
    toneBn: 'মোটা ও গম্ভীর',
    personaBn: 'ইমরান',
  },
];

export interface LiveCallContextInput {
  agentId?: string;
  agentName?: string;
  voiceName?: AiVoiceName;
  campaignId?: string;
  mode: AiCallMode;
  callDirection?: 'OUTBOUND' | 'INBOUND_CALLBACK';
  callerIdNumber?: string;
  orderId?: string;
  orderNumber?: string;
  incompleteOrderId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  itemsSummary?: string;
  grandTotal?: number;
  deliveryCharge?: number;
  paymentMethod?: string;
  customNote?: string;
}

export type SimulatorCallPhase = 'IDLE' | 'INCOMING' | 'RINGING' | 'CONNECTED' | 'ENDED';

@Injectable({
  providedIn: 'root',
})
export class AiCallAgentService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly saas = inject(SaasStoreService);
  private readonly tenantAdmin = inject(TenantAdminService);
  private readonly toast = inject(ToastService);

  readonly loading = signal<boolean>(false);
  readonly savingConfig = signal<boolean>(false);
  readonly config = signal<AiCallAgentConfig | null>(null);
  readonly wallet = signal<AiCallWallet | null>(null);
  readonly agents = signal<AiCallAgentProfile[]>([]);
  readonly campaigns = signal<AiCallCampaign[]>([]);
  readonly packs = signal<AiCallMinutePack[]>([]);
  readonly platformRates = signal<PlatformRateSummary | null>(null);
  readonly logs = signal<AiCallLog[]>([]);
  readonly callerIdentity = signal<StoreCallerIdentity | null>(null);
  readonly availableNumbers = signal<DedicatedNumberItem[]>([]);
  readonly submittingNumberOrder = signal<boolean>(false);

  // Live Simulator State
  readonly callPhase = signal<SimulatorCallPhase>('IDLE');
  readonly activeTier = signal<'ULTRA_HUMAN_LIVE' | 'SMART_LOW_COST'>('ULTRA_HUMAN_LIVE');
  readonly activeContext = signal<LiveCallContextInput | null>(null);
  readonly transcript = signal<AiCallTranscriptLine[]>([]);
  readonly micActive = signal<boolean>(false);
  readonly micMuted = signal<boolean>(false);
  readonly speakerMuted = signal<boolean>(false);
  readonly aiSpeaking = signal<boolean>(false);
  readonly liveAudioLevel = signal<number>(0);
  readonly previewingVoice = signal<AiVoiceName | null>(null);
  readonly playingPreviewVoice = signal<AiVoiceName | null>(null);
  readonly elapsedSeconds = signal<number>(0);
  readonly lastSyncedOutcome = signal<string | null>(null);
  readonly lastError = signal<string | null>(null);
  readonly smartBusy = signal<boolean>(false);
  readonly phoneCallFilterEnabled = signal<boolean>(false);
  readonly lastCompletedCallLog = signal<AiCallLog | null>(null);
  readonly loadingRecordingLogId = signal<string | null>(null);

  readonly isRecordingActive = computed(() => this.callPhase() === 'CONNECTED');

  readonly remainingMinutesFormatted = computed(() => {
    const sec = this.wallet()?.remainingSeconds ?? 0;
    const mins = Math.floor(sec / 60);
    const remSec = sec % 60;
    return `${mins}m ${remSec.toString().padStart(2, '0')}s`;
  });

  readonly isAzureVoiceActive = computed(() => {
    const rates = this.platformRates();
    return rates?.activeVoiceProvider === 'AZURE_BN_BD' && Boolean(rates.azureSpeechConfigured);
  });

  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private micAudioCtx: AudioContext | null = null;
  private micProcessor: ScriptProcessorNode | null = null;
  private playAudioCtx: AudioContext | null = null;
  private playGainNode: GainNode | null = null;
  private voicePostDspNode: AudioNode | null = null;
  private voiceInputNode: AudioNode | null = null;
  private voiceHighPassNode: BiquadFilterNode | null = null;
  private voiceMidBoostNode: BiquadFilterNode | null = null;
  private voiceLowPassNode: BiquadFilterNode | null = null;
  private comfortNoiseSource: AudioBufferSourceNode | null = null;
  private comfortNoiseGain: GainNode | null = null;
  private nextPlayTime = 0;
  private activePlayNodes = new Set<AudioBufferSourceNode>();
  private callTimerHandle: ReturnType<typeof setInterval> | null = null;
  private ringtoneTimer: ReturnType<typeof setTimeout> | null = null;
  private incomingRingInterval: ReturnType<typeof setInterval> | null = null;
  private pendingIncomingOptions: { enableMicrophone?: boolean; forceTier?: 'ULTRA_HUMAN_LIVE' | 'SMART_LOW_COST' } | null = null;
  private smartAudioEl: HTMLAudioElement | null = null;
  private speechRecognition: { start: () => void; stop: () => void; abort: () => void } | null = null;
  private speechRecognitionShouldRun = false;
  private startedAtMs = 0;

  // Dual-track Smart TTS / Azure Neural browser call recorder & PCM VAD fallback
  private smartMediaRecorder: MediaRecorder | null = null;
  private smartRecordedChunks: Blob[] = [];
  private smartRecordDest: MediaStreamAudioDestinationNode | null = null;
  private smartRecordMicStream: MediaStream | null = null;
  private smartRecordMicSource: MediaStreamAudioSourceNode | null = null;
  private smartMicAnalyser: AnalyserNode | null = null;
  private smartVadProcessor: ScriptProcessorNode | null = null;
  private smartVadSilentGain: GainNode | null = null;
  private smartBargeInInterval: ReturnType<typeof setInterval> | null = null;
  private smartRecordMimeType = 'audio/webm';
  private activeVoiceCharacter: AiVoiceName = 'Kore';
  private recordingUrlCache = new Map<string, { url: string; mimeType: string }>();
  private previewAbortController: AbortController | null = null;
  private previewRequestSeq = 0;
  private voicePreviewAudioCache = new Map<string, string>();

  async loadWorkspace(storeId?: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const tid = storeId || this.saas.activeTenant()?.id;
    if (!tid) return;
    const token = await this.tenantAdmin.getAuthBearer().catch(() => null);
    if (!token) return;

    this.loading.set(true);
    try {
      let resp: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/workspace`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          break;
        } catch {
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 900));
          }
        }
      }
      if (!resp || !resp.ok) return;
      const data = (await resp.json()) as {
        config: AiCallAgentConfig;
        wallet: AiCallWallet;
        agents?: AiCallAgentProfile[];
        campaigns?: AiCallCampaign[];
        packs: AiCallMinutePack[];
        callerIdentity?: StoreCallerIdentity;
        availableNumbers?: DedicatedNumberItem[];
        platformRates: PlatformRateSummary;
        logs: AiCallLog[];
      };
      this.config.set(data.config);
      this.wallet.set(data.wallet);
      this.agents.set(data.agents ?? []);
      this.campaigns.set(data.campaigns ?? []);
      this.packs.set(data.packs ?? []);
      if (data.callerIdentity) this.callerIdentity.set(data.callerIdentity);
      if (Array.isArray(data.availableNumbers)) this.availableNumbers.set(data.availableNumbers);
      this.platformRates.set(data.platformRates);
      this.logs.set(data.logs ?? []);
    } catch {
      // Non-blocking on transient network/server reconnect
    } finally {
      this.loading.set(false);
    }
  }

  async loadDedicatedNumbers(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return;
    const token = await this.tenantAdmin.getAuthBearer().catch(() => null);
    if (!token) return;
    try {
      const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/dedicated-numbers`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        callerIdentity?: StoreCallerIdentity;
        availableNumbers?: DedicatedNumberItem[];
      };
      if (data.callerIdentity) this.callerIdentity.set(data.callerIdentity);
      if (Array.isArray(data.availableNumbers)) this.availableNumbers.set(data.availableNumbers);
    } catch {
      // Non-blocking refresh
    }
  }

  async submitDedicatedNumberOrder(payload: {
    numberId: string;
    nidNumber: string;
    nidDocumentDataUrl: string;
    nidFileName?: string;
    tradeLicenseNumber: string;
    tradeLicenseDocumentDataUrl: string;
    tradeLicenseFileName?: string;
    paymentMethod: DedicatedNumberPaymentMethod;
    senderPhone: string;
    trxId: string;
    ownerPhone?: string;
  }): Promise<DedicatedNumberOrder | null> {
    const tenant = this.saas.activeTenant();
    if (!tenant) throw new Error('No active store selected.');
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    this.submittingNumberOrder.set(true);
    try {
      const resp = await fetch(
        `/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/dedicated-numbers/order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            storeName: tenant.name,
            ...payload,
          }),
        },
      );
      const data = (await resp.json()) as {
        order?: DedicatedNumberOrder;
        callerIdentity?: StoreCallerIdentity;
        availableNumbers?: DedicatedNumberItem[];
        error?: string;
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Could not submit dedicated number request.');
      }
      if (data.callerIdentity) this.callerIdentity.set(data.callerIdentity);
      if (Array.isArray(data.availableNumbers)) this.availableNumbers.set(data.availableNumbers);
      this.toast.show(
        'Dedicated Number Reserved',
        `${data.order.phoneNumber} locked for your store! Super Admin is verifying KYC & payment.`,
        'success',
      );
      return data.order;
    } finally {
      this.submittingNumberOrder.set(false);
    }
  }

  async saveAgent(input: Partial<AiCallAgentProfile> & { id?: string }): Promise<AiCallAgentProfile | null> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return null;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    const isUpdate = Boolean(input.id);
    const url = isUpdate
      ? `/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/agents/${encodeURIComponent(input.id!)}`
      : `/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/agents`;
    const resp = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const data = (await resp.json()) as {
      agent?: AiCallAgentProfile;
      agents?: AiCallAgentProfile[];
      error?: string;
    };
    if (!resp.ok || !data.agent) {
      throw new Error(data.error || 'Could not save AI Call Agent.');
    }
    if (Array.isArray(data.agents)) {
      this.agents.set(data.agents);
    }
    this.toast.show(
      isUpdate ? 'Agent Updated' : 'New AI Agent Created',
      `${data.agent.name} (${data.agent.personaName}) is ready.`,
      'success',
    );
    return data.agent;
  }

  async deleteAgent(agentId: string): Promise<boolean> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return false;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired.');

    const resp = await fetch(
      `/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/agents/${encodeURIComponent(agentId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const data = (await resp.json()) as { ok?: boolean; agents?: AiCallAgentProfile[]; error?: string };
    if (!resp.ok) {
      throw new Error(data.error || 'Could not delete agent.');
    }
    if (Array.isArray(data.agents)) {
      this.agents.set(data.agents);
    }
    this.toast.show('Agent Removed', 'Voice agent profile deleted.', 'default');
    return true;
  }

  async createCampaign(input: {
    name: string;
    agentId: string;
    targetType: AiCallCampaignTargetType;
    totalTargets: number;
    customPhones?: string[];
    scheduledLabel?: string;
    status?: AiCallCampaignStatus;
  }): Promise<AiCallCampaign | null> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return null;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired.');

    const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const data = (await resp.json()) as {
      campaign?: AiCallCampaign;
      campaigns?: AiCallCampaign[];
      error?: string;
    };
    if (!resp.ok || !data.campaign) {
      throw new Error(data.error || 'Failed to create campaign.');
    }
    if (Array.isArray(data.campaigns)) {
      this.campaigns.set(data.campaigns);
    }
    this.toast.show('Campaign Launched', `${data.campaign.name} queued ${data.campaign.totalTargets} targets.`, 'success');
    return data.campaign;
  }

  async updateCampaignStatus(campaignId: string, status: AiCallCampaignStatus): Promise<void> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) return;

    const resp = await fetch(
      `/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      },
    );
    const data = (await resp.json()) as { campaigns?: AiCallCampaign[] };
    if (resp.ok && Array.isArray(data.campaigns)) {
      this.campaigns.set(data.campaigns);
    }
  }

  async deleteCampaign(campaignId: string): Promise<void> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) return;

    const resp = await fetch(
      `/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const data = (await resp.json()) as { campaigns?: AiCallCampaign[] };
    if (resp.ok && Array.isArray(data.campaigns)) {
      this.campaigns.set(data.campaigns);
      this.toast.show('Campaign Deleted', 'Voice campaign removed.', 'default');
    }
  }

  async saveConfig(patch: Partial<AiCallAgentConfig> & { sipPassword?: string }): Promise<boolean> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return false;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired. Please sign in again.');

    this.savingConfig.set(true);
    try {
      const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/config`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const data = (await resp.json()) as { config?: AiCallAgentConfig; error?: string };
      if (!resp.ok || !data.config) {
        throw new Error(data.error || 'Failed to save AI Call settings.');
      }
      this.config.set(data.config);
      this.toast.show('AI Call settings saved', 'Configuration updated cleanly.', 'success');
      return true;
    } finally {
      this.savingConfig.set(false);
    }
  }

  async purchaseMinutePack(packId: string): Promise<boolean> {
    const tid = this.saas.activeTenant()?.id;
    if (!tid) return false;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired.');

    const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/purchase-pack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ packId }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      pack?: AiCallMinutePack;
      wallet?: AiCallWallet;
      logs?: AiCallLog[];
      error?: string;
    };
    if (!resp.ok || !data.wallet) {
      throw new Error(data.error || 'Minute pack activation failed.');
    }
    this.wallet.set(data.wallet);
    if (Array.isArray(data.logs)) {
      this.logs.set(data.logs);
    }
    this.toast.show(
      'Voice Minutes Credited',
      `+${data.pack?.minutes ?? 0} minutes added to your store wallet.`,
      'success',
    );
    return true;
  }

  async previewVoiceSample(voiceName: AiVoiceName): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;

    const wasPlayingThisVoice = this.playingPreviewVoice() === voiceName && this.aiSpeaking();
    const seq = ++this.previewRequestSeq;

    // Immediately abort any in-flight preview fetch and cut off current audio
    if (this.previewAbortController) {
      this.previewAbortController.abort();
      this.previewAbortController = null;
    }
    this.clearAudioPlaybackQueue();
    this.previewingVoice.set(null);

    if (wasPlayingThisVoice) {
      return;
    }

    this.activeVoiceCharacter = voiceName;
    this.unlockPlaybackAudioContext();

    const providerKey = this.isAzureVoiceActive() ? 'AZURE' : 'GEMINI';
    const cacheKey = `${providerKey}:${voiceName}`;
    const memCachedWav = this.voicePreviewAudioCache.get(cacheKey);
    if (memCachedWav) {
      this.playingPreviewVoice.set(voiceName);
      this.liveAudioLevel.set(0.75);
      await this.playWavBase64(memCachedWav);
      return;
    }

    const tenant = this.saas.activeTenant();
    const tid = tenant?.id;
    if (!tid) return;
    const token = await this.tenantAdmin.getAuthBearer().catch(() => null);
    if (seq !== this.previewRequestSeq) return;
    if (!token) {
      this.toast.show('Sign In Required', 'Please sign in to listen to voice previews.', 'default');
      return;
    }

    const controller = new AbortController();
    this.previewAbortController = controller;
    this.previewingVoice.set(voiceName);
    this.lastError.set(null);
    try {
      const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/preview-voice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          voiceName,
          storeName: tenant.name,
        }),
        signal: controller.signal,
      });
      if (seq !== this.previewRequestSeq || controller.signal.aborted) return;

      const data = (await resp.json()) as { audioWavBase64?: string; error?: string };
      if (seq !== this.previewRequestSeq || controller.signal.aborted) return;

      if (!resp.ok || !data.audioWavBase64) {
        const msg = data.error || 'Voice preview unavailable right now.';
        this.lastError.set(msg);
        this.toast.show('Voice Preview', msg, 'default');
        return;
      }

      this.voicePreviewAudioCache.set(cacheKey, data.audioWavBase64);
      this.previewingVoice.set(null);
      this.playingPreviewVoice.set(voiceName);
      this.liveAudioLevel.set(0.75);
      await this.playWavBase64(data.audioWavBase64);
    } catch (err) {
      if (
        (err instanceof DOMException && err.name === 'AbortError') ||
        seq !== this.previewRequestSeq ||
        controller.signal.aborted
      ) {
        return;
      }
      this.toast.show('Voice Preview', 'Could not reach voice server. Please try again.', 'default');
    } finally {
      if (this.previewAbortController === controller) {
        this.previewAbortController = null;
      }
      if (seq === this.previewRequestSeq && this.previewingVoice() === voiceName) {
        this.previewingVoice.set(null);
      }
    }
  }

  triggerIncomingVirtualCall(
    ctx: LiveCallContextInput,
    options?: { enableMicrophone?: boolean; forceTier?: 'ULTRA_HUMAN_LIVE' | 'SMART_LOW_COST' },
  ): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.cleanupAudioAndWs();
    this.activeVoiceCharacter = ctx.voiceName || 'Kore';
    this.unlockPlaybackAudioContext();
    const tier = options?.forceTier || 'ULTRA_HUMAN_LIVE';
    this.activeTier.set(tier);
    this.activeContext.set(ctx);
    this.pendingIncomingOptions = options ?? {};
    this.lastSyncedOutcome.set(null);
    this.lastError.set(null);
    this.elapsedSeconds.set(0);
    this.transcript.set([
      {
        role: 'SYSTEM',
        text: `Incoming virtual call from ${ctx.agentName || 'AI Call Agent'} for ${ctx.customerName} (${ctx.customerPhone})...`,
        ts: new Date().toISOString(),
      },
    ]);
    this.callPhase.set('INCOMING');
    this.startSynthesizedRingtone();
  }

  async acceptIncomingCall(): Promise<void> {
    this.unlockPlaybackAudioContext();
    const ctx = this.activeContext();
    if (!ctx) return;
    const opts = this.pendingIncomingOptions ?? {};
    this.stopSynthesizedRingtone();
    await this.startSimulatedCall(ctx, { ...opts, skipRingDelay: true });
  }

  declineIncomingCall(): void {
    this.stopSynthesizedRingtone();
    this.pendingIncomingOptions = null;
    this.cleanupAudioAndWs();
    this.callPhase.set('IDLE');
  }

  async startSimulatedCall(
    ctx: LiveCallContextInput,
    options?: {
      enableMicrophone?: boolean;
      forceTier?: 'ULTRA_HUMAN_LIVE' | 'SMART_LOW_COST';
      skipRingDelay?: boolean;
    },
  ): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    // CRITICAL: Unlock AudioContext synchronously inside user click gesture BEFORE any await
    this.activeVoiceCharacter = ctx.voiceName || 'Kore';
    this.unlockPlaybackAudioContext();
    this.cleanupAudioAndWs();
    this.lastError.set(null);
    this.lastCompletedCallLog.set(null);

    const tenant = this.saas.activeTenant();
    const tid = tenant?.id;
    if (!tid) throw new Error('No active store selected.');
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Please sign in first.');

    const azureActive = this.isAzureVoiceActive();
    const tier = azureActive
      ? 'SMART_LOW_COST'
      : options?.forceTier || 'ULTRA_HUMAN_LIVE';
    this.activeTier.set(tier);
    this.activeContext.set(ctx);
    this.unlockPlaybackAudioContext();
    this.transcript.set([
      {
        role: 'SYSTEM',
        text: `Dialing ${ctx.customerName} (${ctx.customerPhone}) via ${
          azureActive
            ? 'Azure Neural Bangla (bn-BD) + Gemini Brain'
            : tier === 'ULTRA_HUMAN_LIVE'
              ? 'Gemini Live Stream Audio'
              : 'Studio Voice Match (Turn-by-Turn Audio)'
        }...`,
        ts: new Date().toISOString(),
      },
    ]);
    this.lastSyncedOutcome.set(null);
    this.elapsedSeconds.set(0);
    this.callPhase.set('RINGING');
    this.micMuted.set(false);

    if (tier === 'SMART_LOW_COST') {
      if (!options?.skipRingDelay) {
        await new Promise<void>((resolve) => {
          this.ringtoneTimer = setTimeout(resolve, 350);
        });
      }
      if (this.callPhase() !== 'RINGING') return;

      this.startedAtMs = Date.now();
      this.callTimerHandle = setInterval(() => {
        this.elapsedSeconds.set(Math.max(1, Math.round((Date.now() - this.startedAtMs) / 1000)));
      }, 1000);

      this.callPhase.set('CONNECTED');
      const micCaptureStarted = await this.startSmartCallRecorder(options?.enableMicrophone !== false);
      const ok = await this.sendSmartTurn('START_CALL');
      if (!ok && this.callPhase() === 'CONNECTED') {
        void this.stopSmartCallRecorder();
        this.cleanupAudioAndWs();
        this.callPhase.set('ENDED');
        return;
      }
      if (!micCaptureStarted && options?.enableMicrophone !== false && this.callPhase() === 'CONNECTED') {
        this.startBrowserBanglaVoiceRecognition();
      }
      return;
    }

    // Fetch live ticket immediately in parallel with brief ring so WebSocket connects instantly
    const ringWaitPromise = options?.skipRingDelay
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          this.ringtoneTimer = setTimeout(resolve, 300);
        });

    const ticketPromise = fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tid)}/ws-ticket`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        storeName: tenant.name,
        ...ctx,
      }),
    });

    const [ticketResp] = await Promise.all([ticketPromise, ringWaitPromise]);
    if (this.callPhase() !== 'RINGING') return;

    const ticketData = (await ticketResp.json()) as { ticket?: string; error?: string };
    if (!ticketResp.ok || !ticketData.ticket) {
      this.callPhase.set('IDLE');
      this.stopTimer();
      throw new Error(ticketData.error || 'Could not obtain live voice ticket.');
    }

    this.startedAtMs = Date.now();
    this.callTimerHandle = setInterval(() => {
      this.elapsedSeconds.set(Math.max(1, Math.round((Date.now() - this.startedAtMs) / 1000)));
    }, 1000);

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/v1/ai-calls/live?ticket=${encodeURIComponent(
      ticketData.ticket,
    )}`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = async () => {
      this.callPhase.set('CONNECTED');
      this.startCallComfortNoise();
      if (options?.enableMicrophone !== false) {
        await this.startMicCapture().catch((err) => {
          this.appendTranscript(
            'SYSTEM',
            `Microphone not available (${err instanceof Error ? err.message : 'permission blocked'}). You can use Text Reply below to speak to the AI agent.`,
          );
        });
      }
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          data?: string;
          role?: 'AI' | 'CUSTOMER';
          text?: string;
          action?: string;
          outcome?: AiCallOutcome;
          updatedAddress?: string;
          alternatePhone?: string;
          summary?: string;
          callbackAt?: string;
          discountPercent?: number;
          serverApplied?: boolean;
          orderId?: string;
          incompleteOrderId?: string;
          voiceName?: string;
          agentName?: string;
          message?: string;
          wallet?: AiCallWallet;
          campaigns?: AiCallCampaign[];
          log?: AiCallLog;
        };

        if (msg.type === 'keepalive') {
          return;
        }
        if (msg.type === 'audio' && msg.data) {
          this.enqueuePcm24k(msg.data);
        } else if (msg.type === 'interrupted') {
          this.clearAudioPlaybackQueue();
        } else if (msg.type === 'transcript' && msg.text) {
          this.appendStreamingTranscript(msg.role || 'AI', msg.text);
        } else if (msg.type === 'tool_action') {
          const summary = msg.summary || msg.action || 'Action triggered';
          this.appendTranscript('SYSTEM', `Action executed: ${summary}`);
          if (msg.updatedAddress) {
            this.activeContext.update((c) => (c ? { ...c, customerAddress: msg.updatedAddress } : c));
          }
          if (msg.outcome) {
            this.lastSyncedOutcome.set(msg.outcome);
          }
          if (msg.outcome || msg.updatedAddress || msg.alternatePhone) {
            await this.applyOutcomeToClientStores({
              ctx: this.activeContext() || ctx,
              outcome: msg.outcome || 'COMPLETED',
              summary,
              serverApplied: Boolean(msg.serverApplied),
              callbackAt: msg.callbackAt ?? null,
              updatedAddress: msg.updatedAddress,
              alternatePhone: msg.alternatePhone,
            });
          }
        } else if (msg.type === 'connected') {
          this.lastError.set(null);
          if (msg.voiceName) {
            this.appendTranscript(
              'SYSTEM',
              `Connected · ${msg.agentName || 'Voice Agent'} (${msg.voiceName})`,
            );
          }
        } else if (msg.type === 'error') {
          const errText = msg.message || 'Voice engine error';
          this.lastError.set(errText);
          this.appendTranscript('SYSTEM', `Engine notice: ${errText}`);
          this.toast.show('AI Call Engine', errText, 'default');
        } else if (msg.type === 'session_ended') {
          if (msg.wallet) this.wallet.set(msg.wallet);
          if (Array.isArray(msg.campaigns)) this.campaigns.set(msg.campaigns);
          if (msg.log) {
            this.lastCompletedCallLog.set(msg.log);
            this.logs.update((prev) => [msg.log!, ...prev.filter((l) => l.id !== msg.log!.id)]);
          }
          this.cleanupAudioAndWs();
          this.callPhase.set('ENDED');
        }
      } catch {
        // Ignore malformed WS message
      }
    };

    ws.onerror = () => {
      const errText = 'Live WebSocket interrupted. Try Smart TTS mode or reconnect.';
      this.lastError.set(errText);
      this.appendTranscript('SYSTEM', errText);
    };

    ws.onclose = () => {
      if (this.callPhase() === 'CONNECTED' || this.callPhase() === 'RINGING') {
        this.cleanupAudioAndWs();
        this.callPhase.set('ENDED');
      }
    };
  }

  async sendLiveTextOrSmartTurn(text: string): Promise<void> {
    const clean = text.trim();
    if (!clean) return;
    // Interrupt current AI speech immediately when customer sends a reply
    this.clearAudioPlaybackQueue();
    if (this.activeTier() === 'ULTRA_HUMAN_LIVE' && this.ws?.readyState === WebSocket.OPEN) {
      this.appendTranscript('CUSTOMER', clean);
      this.ws.send(JSON.stringify({ type: 'text', text: clean }));
      return;
    }
    await this.sendSmartTurn(clean);
  }

  private async sendSmartTurn(userText: string, customerAudioWavBase64?: string): Promise<boolean> {
    const ctx = this.activeContext();
    const tenant = this.saas.activeTenant();
    if (!ctx || !tenant) return false;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) return false;

    const cleanText = userText.trim();
    if (!customerAudioWavBase64 && cleanText !== 'START_CALL' && cleanText) {
      this.clearAudioPlaybackQueue();
      this.appendTranscript('CUSTOMER', cleanText);
    }

    this.smartBusy.set(true);
    try {
      const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/simulate-turn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeName: tenant.name,
          ...ctx,
          history: this.transcript(),
          userText: customerAudioWavBase64 ? '' : cleanText || 'START_CALL',
          ...(customerAudioWavBase64 ? { customerAudioWavBase64 } : {}),
          synthesizeAudio: true,
        }),
      });
      const data = (await resp.json()) as {
        replyText?: string;
        customerTranscript?: string | null;
        suggestedOutcome?: AiCallOutcome | null;
        discountAppliedPercent?: number;
        callbackDays?: number | null;
        updatedAddress?: string | null;
        alternatePhone?: string | null;
        summary?: string;
        audioWavBase64?: string | null;
        wallet?: AiCallWallet;
        error?: string;
      };
      if (!resp.ok || !data.replyText) {
        const errMsg = data.error || 'Voice response unavailable.';
        this.lastError.set(errMsg);
        this.appendTranscript('SYSTEM', `Engine notice: ${errMsg}`);
        this.toast.show('AI Call Engine', errMsg, 'default');
        return false;
      }
      if (this.callPhase() !== 'CONNECTED') return false;
      this.lastError.set(null);
      if (data.wallet) this.wallet.set(data.wallet);
      if (customerAudioWavBase64 && data.customerTranscript) {
        this.appendTranscript('CUSTOMER', data.customerTranscript);
      }
      this.appendTranscript('AI', data.replyText);

      if (data.updatedAddress) {
        this.activeContext.update((c) => (c ? { ...c, customerAddress: data.updatedAddress! } : c));
      }

      if (data.audioWavBase64 && isPlatformBrowser(this.platformId)) {
        await this.playWavBase64(data.audioWavBase64);
      }

      if (data.suggestedOutcome || data.updatedAddress || data.alternatePhone) {
        if (data.suggestedOutcome) {
          this.lastSyncedOutcome.set(data.suggestedOutcome);
          this.appendTranscript(
            'SYSTEM',
            `Detected outcome: ${data.suggestedOutcome}${data.summary ? ` · ${data.summary}` : ''}`,
          );
        } else {
          const detailParts: string[] = [];
          if (data.updatedAddress) detailParts.push(`Address updated`);
          if (data.alternatePhone) detailParts.push(`Alt phone saved`);
          this.appendTranscript('SYSTEM', `Order details synced: ${detailParts.join(' · ')}`);
        }
        await this.applyOutcomeToClientStores({
          ctx: this.activeContext() || ctx,
          outcome: data.suggestedOutcome || 'COMPLETED',
          summary: data.summary || `AI Call ${data.suggestedOutcome || 'DETAILS'}`,
          serverApplied: Boolean(tenant.storageSource === 'SERVER' || !this.tenantAdmin),
          callbackAt: data.callbackDays
            ? new Date(Date.now() + data.callbackDays * 86_400_000).toISOString()
            : null,
          updatedAddress: data.updatedAddress || undefined,
          alternatePhone: data.alternatePhone || undefined,
        });
      }
      return true;
    } finally {
      this.smartBusy.set(false);
    }
  }

  async endActiveCall(manualOutcome?: AiCallOutcome): Promise<void> {
    const ctx = this.activeContext();
    const tid = this.saas.activeTenant()?.id;
    const duration = Math.max(1, this.elapsedSeconds());

    if (this.ws && this.ws.readyState === WebSocket.OPEN && !manualOutcome) {
      this.ws.send(JSON.stringify({ type: 'end' }));
      return;
    }

    const recordedBlob = await this.stopSmartCallRecorder();
    this.cleanupAudioAndWs();
    this.callPhase.set('ENDED');

    if (ctx && tid && (this.activeTier() === 'SMART_LOW_COST' || manualOutcome)) {
      const outcome = manualOutcome || (this.lastSyncedOutcome() as AiCallOutcome | null) || 'COMPLETED';
      await this.completeAndLogCall({
        ctx,
        outcome,
        durationSeconds: duration,
        alreadyBilled: this.activeTier() === 'SMART_LOW_COST',
        summary: `Simulated call (${outcome}) · ${duration}s`,
        recordedBlob,
      });
    }
  }

  async completeAndLogCall(params: {
    ctx: LiveCallContextInput;
    outcome: AiCallOutcome;
    durationSeconds: number;
    alreadyBilled?: boolean;
    summary: string;
    callbackAt?: string | null;
    recordedBlob?: Blob | null;
  }): Promise<void> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) return;

    const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/complete-call`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...params.ctx,
        voiceTier: this.activeTier(),
        routingMode: this.config()?.routingMode || 'BROWSER_SIMULATOR',
        outcome: params.outcome,
        durationSeconds: params.durationSeconds,
        alreadyBilled: Boolean(params.alreadyBilled),
        summary: params.summary,
        callbackAt: params.callbackAt ?? null,
        transcript: this.transcript(),
      }),
    });
    const data = (await resp.json()) as {
      log?: AiCallLog;
      wallet?: AiCallWallet;
      campaigns?: AiCallCampaign[];
      logs?: AiCallLog[];
    };
    if (data.wallet) this.wallet.set(data.wallet);
    if (Array.isArray(data.campaigns)) this.campaigns.set(data.campaigns);
    if (Array.isArray(data.logs)) {
      this.logs.set(data.logs);
    }

    let finalLog = data.log ?? null;
    if (finalLog && params.recordedBlob && params.recordedBlob.size > 64) {
      const uploaded = await this.uploadCallRecordingBlob(
        tenant.id,
        token,
        finalLog.id,
        params.recordedBlob,
        params.durationSeconds,
      );
      if (uploaded) {
        finalLog = uploaded;
      }
    }
    if (finalLog) {
      this.lastCompletedCallLog.set(finalLog);
    }

    await this.applyOutcomeToClientStores({
      ctx: params.ctx,
      outcome: params.outcome,
      summary: params.summary,
      serverApplied: tenant.storageSource === 'SERVER',
      callbackAt: params.callbackAt ?? null,
    });
  }

  private async uploadCallRecordingBlob(
    tenantId: string,
    token: string,
    callLogId: string,
    blob: Blob,
    durationSeconds: number,
  ): Promise<AiCallLog | null> {
    try {
      const mimeType = (blob.type || this.smartRecordMimeType || 'audio/webm').split(';')[0].trim();
      const resp = await fetch(
        `/api/v1/ai-calls/stores/${encodeURIComponent(tenantId)}/logs/${encodeURIComponent(callLogId)}/recording?duration=${Math.max(1, Math.round(durationSeconds))}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': mimeType,
            Authorization: `Bearer ${token}`,
          },
          body: blob,
        },
      );
      if (!resp.ok) return null;
      const data = (await resp.json()) as { log?: AiCallLog | null; logs?: AiCallLog[] };
      if (Array.isArray(data.logs)) {
        this.logs.set(data.logs);
      } else if (data.log) {
        this.logs.update((prev) => prev.map((l) => (l.id === data.log!.id ? data.log! : l)));
      }
      return data.log ?? null;
    } catch {
      return null;
    }
  }

  async getCallRecordingObjectUrl(
    callLogId: string,
  ): Promise<{ url: string; mimeType: string } | null> {
    if (!isPlatformBrowser(this.platformId) || !callLogId) return null;
    const cached = this.recordingUrlCache.get(callLogId);
    if (cached) return cached;

    const tenant = this.saas.activeTenant();
    if (!tenant) return null;
    const token = await this.tenantAdmin.getAuthBearer().catch(() => null);
    if (!token) return null;

    this.loadingRecordingLogId.set(callLogId);
    try {
      const resp = await fetch(
        `/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/logs/${encodeURIComponent(callLogId)}/recording`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        },
      );
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (blob.size < 64) return null;
      const url = URL.createObjectURL(blob);
      const mimeType = blob.type || resp.headers.get('Content-Type') || 'audio/wav';
      const entry = { url, mimeType };
      this.recordingUrlCache.set(callLogId, entry);
      return entry;
    } catch {
      return null;
    } finally {
      if (this.loadingRecordingLogId() === callLogId) {
        this.loadingRecordingLogId.set(null);
      }
    }
  }

  async downloadCallRecording(log: AiCallLog): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const rec = await this.getCallRecordingObjectUrl(log.id);
    if (!rec) {
      this.toast.show('Recording Unavailable', 'No audio proof file found for this call.', 'default');
      return;
    }
    const ext = rec.mimeType.includes('webm')
      ? 'webm'
      : rec.mimeType.includes('mp4')
        ? 'm4a'
        : rec.mimeType.includes('ogg')
          ? 'ogg'
          : 'wav';
    const cleanPhone = String(log.customerPhone || 'customer').replace(/[^0-9+]/g, '');
    const cleanOrder = String(log.orderNumber || log.id).replace(/[^a-zA-Z0-9_-]/g, '');
    const a = document.createElement('a');
    a.href = rec.url;
    a.download = `call-proof-${cleanOrder}-${cleanPhone}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async simulateMissedOrBusyCall(
    ctx: LiveCallContextInput,
    simulateOutcome: 'NO_ANSWER' | 'BUSY',
    attemptNumber = 1,
  ): Promise<AiCallLog | null> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return null;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) throw new Error('Session expired.');

    const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/trigger-call`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...ctx,
        simulateOutcome,
        attemptNumber,
      }),
    });
    const data = (await resp.json()) as {
      log?: AiCallLog;
      retryPlan?: { exhausted: boolean; exhaustedAction?: string; nextRetryLabel: string };
      error?: string;
    };
    if (!resp.ok || !data.log) {
      throw new Error(data.error || 'Failed to schedule retry attempt.');
    }
    this.logs.update((list) => [data.log!, ...list]);
    if (data.retryPlan?.exhausted && data.retryPlan.exhaustedAction) {
      const mapped: AiCallOutcome =
        data.retryPlan.exhaustedAction === 'AUTO_CANCEL'
          ? 'CANCELLED'
          : data.retryPlan.exhaustedAction === 'AUTO_HOLD'
            ? 'HOLD'
            : 'COMPLETED';
      await this.applyOutcomeToClientStores({
        ctx,
        outcome: mapped,
        summary: data.retryPlan.nextRetryLabel,
        serverApplied: tenant.storageSource === 'SERVER',
      });
    }
    this.toast.show('Retry Cadence Logged', data.log.summary, 'default');
    return data.log;
  }

  async processScheduledRetries(forceAdvanceAll = true): Promise<number> {
    const tenant = this.saas.activeTenant();
    if (!tenant) return 0;
    const token = await this.tenantAdmin.getAuthBearer();
    if (!token) return 0;

    const resp = await fetch(`/api/v1/ai-calls/stores/${encodeURIComponent(tenant.id)}/process-retries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ forceAdvanceAll }),
    });
    const data = (await resp.json()) as {
      processedCount?: number;
      processed?: AiCallLog[];
      logs?: AiCallLog[];
    };
    if (Array.isArray(data.logs)) {
      this.logs.set(data.logs);
    }
    for (const item of data.processed ?? []) {
      if (item.status === 'COMPLETED' && item.nextRetryLabel?.includes('AUTO_')) {
        const mapped: AiCallOutcome = item.nextRetryLabel.includes('AUTO_CANCEL') ? 'CANCELLED' : 'HOLD';
        await this.applyOutcomeToClientStores({
          ctx: {
            mode: item.mode,
            orderId: item.orderId,
            incompleteOrderId: item.incompleteOrderId,
            customerName: item.customerName,
            customerPhone: item.customerPhone,
          },
          outcome: mapped,
          summary: item.summary,
          serverApplied: tenant.storageSource === 'SERVER',
        });
      }
    }
    this.toast.show(
      'Retry Scheduler Processed',
      `${data.processedCount ?? 0} scheduled retry call(s) advanced.`,
      'success',
    );
    return data.processedCount ?? 0;
  }

  toggleMicMute(): void {
    const next = !this.micMuted();
    this.micMuted.set(next);
    if (this.micStream) {
      for (const track of this.micStream.getAudioTracks()) {
        track.enabled = !next;
      }
    }
  }

  toggleSpeakerMute(): void {
    const next = !this.speakerMuted();
    this.speakerMuted.set(next);
    if (this.playGainNode && this.playAudioCtx) {
      this.playGainNode.gain.setValueAtTime(next ? 0 : 1, this.playAudioCtx.currentTime);
    }
    if (this.smartAudioEl) {
      this.smartAudioEl.muted = next;
    }
  }

  togglePhoneCallFilter(): void {
    const next = !this.phoneCallFilterEnabled();
    this.phoneCallFilterEnabled.set(next);
    this.applyPhoneFilterSettings();
    if (this.callPhase() === 'CONNECTED') {
      if (next) {
        this.startCallComfortNoise();
      } else {
        this.stopCallComfortNoise();
      }
    }
  }

  private async applyOutcomeToClientStores(params: {
    ctx: LiveCallContextInput;
    outcome: AiCallOutcome;
    summary: string;
    serverApplied: boolean;
    callbackAt?: string | null;
    updatedAddress?: string;
    alternatePhone?: string;
  }): Promise<void> {
    const { ctx, outcome, summary, serverApplied, callbackAt, updatedAddress, alternatePhone } = params;
    const cleanAddress =
      typeof updatedAddress === 'string' && updatedAddress.trim().length >= 5
        ? updatedAddress.trim().slice(0, 220)
        : '';
    const cleanAltPhone =
      typeof alternatePhone === 'string' && alternatePhone.replace(/\D/g, '').length >= 7
        ? alternatePhone.trim().slice(0, 24)
        : '';
    const extraParts: string[] = [];
    if (callbackAt) extraParts.push(`Callback: ${callbackAt.slice(0, 10)}`);
    if (cleanAltPhone) extraParts.push(`Alt Phone: ${cleanAltPhone}`);
    const noteLine =
      extraParts.length > 0
        ? `[AI Call] ${summary} (${extraParts.join(' · ')})`
        : `[AI Call] ${summary}`;

    if (ctx.orderId) {
      const ord = this.tenantAdmin.orders().find((o) => o.id === ctx.orderId);
      if (ord) {
        const mappedStatus: OrderStatus | null =
          outcome === 'CONFIRMED'
            ? 'CONFIRMED'
            : outcome === 'HOLD'
              ? 'HOLD'
              : outcome === 'CANCELLED'
                ? 'CANCELLED'
                : null;

        if (serverApplied) {
          // Server already updated catalog & stock + Pixel Isolate; sync signal + audit log cleanly
          this.tenantAdmin.orders.update((list) =>
            list.map((o) =>
              o.id === ord.id
                ? {
                    ...o,
                    ...(mappedStatus ? { orderStatus: mappedStatus } : {}),
                    ...(cleanAddress ? { customerAddress: cleanAddress } : {}),
                    ...(cleanAltPhone ? { alternatePhone: cleanAltPhone } : {}),
                    adminCallNote: noteLine.slice(0, 500),
                  }
                : o,
            ),
          );
          if (mappedStatus || cleanAddress) {
            this.tenantAdmin.logStaffActivity({
              action: 'AI_CALL_COMPLETED',
              entityType: 'AI_CALL',
              entityId: ord.id,
              summary: `AI Call ${ord.orderNumber}: ${mappedStatus || (cleanAddress ? 'Address Updated' : outcome)}`,
              metadata: summary.slice(0, 300),
            });
          }
        } else {
          // Firestore-backed store: sync atomically via TenantAdminService (updates Order, Stock, Pixel Isolate, Tracking)
          try {
            if (mappedStatus && ord.orderStatus !== mappedStatus) {
              await this.tenantAdmin.updateOrderStatus(ord, mappedStatus, { note: ord.note });
            }
            if (mappedStatus || cleanAddress || cleanAltPhone) {
              await this.tenantAdmin.updateOrderDetails(ord, {
                ...(cleanAddress ? { customerAddress: cleanAddress } : {}),
                adminCallNote: noteLine.slice(0, 500),
              });
            }
          } catch {
            // Non-blocking UI sync
          }
        }
      }
    }

    if (ctx.incompleteOrderId) {
      const inc = this.tenantAdmin.incompleteOrders().find((i) => i.id === ctx.incompleteOrderId);
      if (inc) {
        const nextIncStatus = outcome === 'RECOVERED' ? 'RECOVERED' : 'CONTACTED';
        if (serverApplied) {
          this.tenantAdmin.incompleteOrders.update((list) =>
            list.map((i) =>
              i.id === inc.id
                ? {
                    ...i,
                    status: nextIncStatus,
                    ...(cleanAddress ? { customerAddress: cleanAddress } : {}),
                    note: noteLine.slice(0, 300),
                  }
                : i,
            ),
          );
        } else {
          await this.tenantAdmin
            .updateIncompleteStatus(inc, nextIncStatus, noteLine.slice(0, 300))
            .catch(() => undefined);
        }
      }
    }
  }

  private appendTranscript(role: 'AI' | 'CUSTOMER' | 'SYSTEM', text: string): void {
    const clean = text.trim();
    if (!clean) return;
    this.transcript.update((list) => [
      ...list,
      { role, text: clean, ts: new Date().toISOString() },
    ]);
  }

  private appendStreamingTranscript(role: 'AI' | 'CUSTOMER', chunk: string): void {
    if (!chunk) return;
    this.transcript.update((list) => {
      const last = list[list.length - 1];
      if (last && last.role === role) {
        const updated = [...list];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${chunk}`,
        };
        return updated;
      }
      return [...list, { role, text: chunk, ts: new Date().toISOString() }];
    });
  }

  private async startMicCapture(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Browser mediaDevices unavailable');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.micStream = stream;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({ sampleRate: 16000 });
    } catch {
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.micAudioCtx = ctx;

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    this.micProcessor = processor;

    let bargeInSpeechFrames = 0;
    // Rolling 3-frame (~250ms) pre-roll buffer so opening Bangla syllables are NEVER clipped during barge-in
    const preRollFrames: string[] = [];
    processor.onaudioprocess = (ev) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.micMuted()) {
        bargeInSpeechFrames = 0;
        preRollFrames.length = 0;
        return;
      }
      const input = ev.inputBuffer.getChannelData(0);

      let sumSq = 0;
      for (const sample of input) {
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, input.length));

      const downsampled =
        ctx.sampleRate !== 16000 ? this.downsampleTo16k(input, ctx.sampleRate) : input;
      const pcm16 = new Int16Array(downsampled.length);
      for (let i = 0; i < downsampled.length; i++) {
        const clamped = Math.max(-1, Math.min(1, downsampled[i]));
        pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      }
      const base64 = this.arrayBufferToBase64(pcm16.buffer);

      // Clip-free instant human barge-in: buffer quiet frames while AI speaks,
      // and the moment customer speaks (>= 0.017 sustained or >= 0.032 burst),
      // stop AI playback immediately and flush pre-roll + current frame to Gemini Live.
      if (this.aiSpeaking()) {
        if (rms >= 0.017) {
          bargeInSpeechFrames += 1;
          if (bargeInSpeechFrames >= 2 || rms >= 0.032) {
            this.clearAudioPlaybackQueue();
            bargeInSpeechFrames = 0;
            for (const buffered of preRollFrames) {
              this.ws.send(JSON.stringify({ type: 'audio', data: buffered }));
            }
            preRollFrames.length = 0;
            this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
            return;
          }
          preRollFrames.push(base64);
          if (preRollFrames.length > 3) preRollFrames.shift();
          return;
        }
        bargeInSpeechFrames = 0;
        preRollFrames.push(base64);
        if (preRollFrames.length > 3) preRollFrames.shift();
        return;
      }

      bargeInSpeechFrames = 0;
      preRollFrames.length = 0;
      const normalizedMic = Math.min(1, rms * 6.5);
      this.liveAudioLevel.set(normalizedMic > 0.06 ? normalizedMic : 0.08);
      this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);
    this.micActive.set(true);
  }

  private downsampleTo16k(samples: Float32Array, sourceRate: number): Float32Array {
    if (sourceRate <= 16000) return samples;
    const ratio = sourceRate / 16000;
    const outLen = Math.floor(samples.length / ratio);
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      out[i] = samples[Math.floor(i * ratio)];
    }
    return out;
  }

  private unlockPlaybackAudioContext(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      if (!this.playAudioCtx || this.playAudioCtx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        try {
          this.playAudioCtx = new AudioCtx({ sampleRate: 24000 });
        } catch {
          this.playAudioCtx = new AudioCtx();
        }
        const ctx = this.playAudioCtx;
        this.playGainNode = ctx.createGain();
        this.playGainNode.gain.value = this.speakerMuted() ? 0 : 1;

        // Warm HD-Voice Mobile Handset DSP chain: removes harsh synthetic TTS shimmer
        const highPass = ctx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.Q.value = 0.7;

        const midBoost = ctx.createBiquadFilter();
        midBoost.type = 'peaking';
        midBoost.frequency.value = 1250;
        midBoost.Q.value = 1.05;

        const lowPass = ctx.createBiquadFilter();
        lowPass.type = 'lowpass';
        lowPass.Q.value = 0.8;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 16;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.01;
        compressor.release.value = 0.16;

        highPass.connect(midBoost);
        midBoost.connect(lowPass);
        lowPass.connect(compressor);
        compressor.connect(this.playGainNode);
        this.playGainNode.connect(ctx.destination);

        this.voicePostDspNode = compressor;
        this.voiceHighPassNode = highPass;
        this.voiceMidBoostNode = midBoost;
        this.voiceLowPassNode = lowPass;
        this.voiceInputNode = highPass;
        this.applyPhoneFilterSettings();
      }
      if (this.playAudioCtx.state === 'suspended') {
        void this.playAudioCtx.resume().catch(() => undefined);
      }
      // Play 1-sample silent buffer synchronously to satisfy strict iframe/Brave autoplay rules
      const silentBuf = this.playAudioCtx.createBuffer(1, 1, 24000);
      const silentSrc = this.playAudioCtx.createBufferSource();
      silentSrc.buffer = silentBuf;
      silentSrc.connect(this.playGainNode ?? this.playAudioCtx.destination);
      silentSrc.start(0);
    } catch {
      // Ignore if AudioContext unavailable
    }
  }

  private applyPhoneFilterSettings(): void {
    const ctx = this.playAudioCtx;
    if (!ctx || !this.voiceHighPassNode || !this.voiceMidBoostNode || !this.voiceLowPassNode) return;
    const now = ctx.currentTime;
    const enabled = this.phoneCallFilterEnabled();
    this.voiceHighPassNode.frequency.setValueAtTime(enabled ? 85 : 20, now);
    this.voiceMidBoostNode.frequency.setValueAtTime(1800, now);
    this.voiceMidBoostNode.gain.setValueAtTime(enabled ? 0.5 : 0, now);
    this.voiceLowPassNode.frequency.setValueAtTime(enabled ? 8500 : 12000, now);
  }

  private startCallComfortNoise(): void {
    // Intentionally silent between turns so customer never hears artificial background hiss
  }

  private stopCallComfortNoise(): void {
    if (this.comfortNoiseSource) {
      try {
        this.comfortNoiseSource.stop();
        this.comfortNoiseSource.disconnect();
      } catch {
        // Ignore
      }
      this.comfortNoiseSource = null;
    }
    if (this.comfortNoiseGain) {
      try {
        this.comfortNoiseGain.disconnect();
      } catch {
        // Ignore
      }
      this.comfortNoiseGain = null;
    }
  }

  private async playWavBase64(wavBase64: string): Promise<void> {
    this.unlockPlaybackAudioContext();
    const ctx = this.playAudioCtx;
    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const activePreview = this.playingPreviewVoice();
        this.clearAudioPlaybackQueue();
        if (activePreview) {
          this.playingPreviewVoice.set(activePreview);
          this.liveAudioLevel.set(0.75);
        }
        const bytes = this.base64ToUint8Array(wavBase64);
        const arrayBuf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        const decoded = await ctx.decodeAudioData(arrayBuf as ArrayBuffer);
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.connect(this.voiceInputNode ?? this.playGainNode ?? ctx.destination);
        this.activePlayNodes.add(src);
        this.aiSpeaking.set(true);
        src.onended = () => {
          this.activePlayNodes.delete(src);
          if (this.activePlayNodes.size === 0) {
            this.aiSpeaking.set(false);
            this.playingPreviewVoice.set(null);
            this.liveAudioLevel.set(0);
          }
        };
        src.start(0);
        return;
      } catch {
        // Fallback to HTMLAudioElement below
      }
    }

    try {
      if (this.smartAudioEl) {
        this.smartAudioEl.pause();
      }
      const audio = new Audio(`data:audio/wav;base64,${wavBase64}`);
      audio.muted = this.speakerMuted();
      this.smartAudioEl = audio;
      this.aiSpeaking.set(true);
      audio.onended = () => {
        this.aiSpeaking.set(false);
        this.playingPreviewVoice.set(null);
        this.liveAudioLevel.set(0);
      };
      audio.onerror = () => {
        this.aiSpeaking.set(false);
        this.playingPreviewVoice.set(null);
        this.liveAudioLevel.set(0);
      };
      await audio.play();
    } catch {
      this.aiSpeaking.set(false);
      this.playingPreviewVoice.set(null);
      this.liveAudioLevel.set(0);
    }
  }

  private playSingleRingPulse(): void {
    if (this.speakerMuted() || !this.playAudioCtx || !this.playGainNode) return;
    try {
      const ctx = this.playAudioCtx;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.11, now + 0.05);
      master.gain.setValueAtTime(0.11, now + 0.55);
      master.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      master.connect(this.playGainNode);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(480, now);
      osc1.connect(master);
      osc2.connect(master);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.68);
      osc2.stop(now + 0.68);
    } catch {
      // Ignore audio synthesis errors
    }
  }

  private startSynthesizedRingtone(): void {
    this.stopSynthesizedRingtone();
    this.playSingleRingPulse();
    this.incomingRingInterval = setInterval(() => {
      if (this.callPhase() !== 'INCOMING') {
        this.stopSynthesizedRingtone();
        return;
      }
      this.playSingleRingPulse();
    }, 1800);
  }

  private stopSynthesizedRingtone(): void {
    if (this.incomingRingInterval) {
      clearInterval(this.incomingRingInterval);
      this.incomingRingInterval = null;
    }
  }

  private enqueuePcm24k(base64Pcm: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.unlockPlaybackAudioContext();
    const ctx = this.playAudioCtx;
    if (!ctx) return;

    const bytes = this.base64ToUint8Array(base64Pcm);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (sampleCount <= 0) return;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const float32 = new Float32Array(sampleCount);
    let sumSq = 0;
    for (let i = 0; i < sampleCount; i++) {
      const s = view.getInt16(i * 2, true) / 32768;
      float32[i] = s;
      sumSq += s * s;
    }
    const chunkRms = Math.sqrt(sumSq / Math.max(1, sampleCount));
    const energy = Math.min(1, Math.max(0.22, chunkRms * 4.2));

    const audioBuf = ctx.createBuffer(1, sampleCount, 24000);
    audioBuf.copyToChannel(float32, 0);

    const schedulePlayback = () => {
      if (ctx.state === 'closed') return;
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(this.voiceInputNode ?? this.playGainNode ?? ctx.destination);

      const startAt = Math.max(ctx.currentTime + 0.02, this.nextPlayTime);
      src.start(startAt);
      this.nextPlayTime = startAt + audioBuf.duration;

      this.activePlayNodes.add(src);
      this.aiSpeaking.set(true);
      this.liveAudioLevel.set(energy);
      src.onended = () => {
        this.activePlayNodes.delete(src);
        if (this.activePlayNodes.size === 0) {
          this.aiSpeaking.set(false);
          this.liveAudioLevel.set(0);
        }
      };
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(schedulePlayback).catch(() => undefined);
    } else {
      schedulePlayback();
    }
  }

  private clearAudioPlaybackQueue(): void {
    for (const node of this.activePlayNodes) {
      try {
        node.onended = null;
        node.stop();
      } catch {
        // Ignore already stopped
      }
    }
    this.activePlayNodes.clear();
    if (this.smartAudioEl) {
      try {
        this.smartAudioEl.onended = null;
        this.smartAudioEl.onerror = null;
        this.smartAudioEl.pause();
      } catch {
        // Ignore pause errors
      }
      this.smartAudioEl = null;
    }
    this.aiSpeaking.set(false);
    this.playingPreviewVoice.set(null);
    this.liveAudioLevel.set(0);
    this.nextPlayTime = this.playAudioCtx ? this.playAudioCtx.currentTime : 0;
  }

  private stopTimer(): void {
    if (this.callTimerHandle) {
      clearInterval(this.callTimerHandle);
      this.callTimerHandle = null;
    }
    if (this.ringtoneTimer) {
      clearTimeout(this.ringtoneTimer);
      this.ringtoneTimer = null;
    }
    this.stopSynthesizedRingtone();
  }

  private startBrowserBanglaVoiceRecognition(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    this.stopBrowserBanglaVoiceRecognition();
    try {
      const rec = new SpeechRec();
      rec.lang = 'bn-BD';
      rec.continuous = true;
      rec.interimResults = true;
      this.speechRecognition = rec;
      this.speechRecognitionShouldRun = true;

      rec.onresult = (ev) => {
        if (this.callPhase() !== 'CONNECTED' || this.micMuted()) {
          return;
        }
        const results = ev.results;
        const lastIdx = results.length - 1;
        if (lastIdx < 0) return;
        const latest = results[lastIdx];
        const spoken = String(latest?.[0]?.transcript || '').trim();
        if (spoken.length < 2) return;

        // Instant barge-in: as soon as customer starts talking mid-sentence, stop AI audio
        if (this.aiSpeaking()) {
          this.clearAudioPlaybackQueue();
        }
        if (!latest?.isFinal || this.smartBusy()) return;
        void this.sendSmartTurn(spoken);
      };

      rec.onerror = () => {
        // Non-blocking: caller can still use quick-reply buttons or text input
      };

      rec.onend = () => {
        if (this.speechRecognitionShouldRun && this.callPhase() === 'CONNECTED') {
          try {
            rec.start();
          } catch {
            // Ignore restart collision
          }
        }
      };

      rec.start();
      this.micActive.set(true);
    } catch {
      this.speechRecognitionShouldRun = false;
    }
  }

  private stopBrowserBanglaVoiceRecognition(): void {
    this.speechRecognitionShouldRun = false;
    if (this.speechRecognition) {
      try {
        this.speechRecognition.abort();
      } catch {
        // Ignore
      }
      this.speechRecognition = null;
    }
  }

  private async startSmartCallRecorder(includeMic: boolean): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId) || typeof MediaRecorder === 'undefined') return false;
    this.unlockPlaybackAudioContext();
    const ctx = this.playAudioCtx;
    if (!ctx || !this.voicePostDspNode) return false;
    let micCaptureReady = false;

    try {
      const dest = ctx.createMediaStreamDestination();
      this.voicePostDspNode.connect(dest);
      this.smartRecordDest = dest;

      if (includeMic && navigator.mediaDevices?.getUserMedia) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          this.smartRecordMicStream = micStream;
          const micSrc = ctx.createMediaStreamSource(micStream);
          micSrc.connect(dest);
          this.smartRecordMicSource = micSrc;

          // Direct 16kHz PCM VAD utterance capture + instant barge-in (works reliably in iframes & all browsers)
          const vadProcessor = ctx.createScriptProcessor(4096, 1, 1);
          const vadSilentGain = ctx.createGain();
          vadSilentGain.gain.value = 0;
          this.smartVadProcessor = vadProcessor;
          this.smartVadSilentGain = vadSilentGain;

          let bargeHits = 0;
          let speechActive = false;
          let silenceFrames = 0;
          const utteranceChunks: Float32Array[] = [];
          const preRoll: Float32Array[] = [];

          vadProcessor.onaudioprocess = (ev) => {
            if (this.callPhase() !== 'CONNECTED' || this.micMuted()) {
              bargeHits = 0;
              speechActive = false;
              silenceFrames = 0;
              utteranceChunks.length = 0;
              preRoll.length = 0;
              return;
            }
            const raw = ev.inputBuffer.getChannelData(0);
            let sumSq = 0;
            for (const s of raw) {
              sumSq += s * s;
            }
            const rms = Math.sqrt(sumSq / Math.max(1, raw.length));
            const downsampled = this.downsampleTo16k(new Float32Array(raw), ctx.sampleRate || 24000);

            if (this.aiSpeaking()) {
              if (rms >= 0.022) {
                bargeHits += 1;
                if (bargeHits >= 2 || rms >= 0.044) {
                  this.clearAudioPlaybackQueue();
                  bargeHits = 0;
                  speechActive = true;
                  silenceFrames = 0;
                  utteranceChunks.length = 0;
                  for (const pr of preRoll) utteranceChunks.push(pr);
                  utteranceChunks.push(downsampled);
                  preRoll.length = 0;
                  return;
                }
              } else {
                bargeHits = 0;
              }
              preRoll.push(downsampled);
              if (preRoll.length > 2) preRoll.shift();
              return;
            }

            bargeHits = 0;
            const normalized = Math.min(1, rms * 6.5);
            this.liveAudioLevel.set(normalized > 0.06 ? normalized : 0.06);

            if (this.smartBusy()) {
              preRoll.push(downsampled);
              if (preRoll.length > 2) preRoll.shift();
              return;
            }

            if (rms >= 0.02) {
              if (!speechActive) {
                speechActive = true;
                for (const pr of preRoll) utteranceChunks.push(pr);
                preRoll.length = 0;
              }
              utteranceChunks.push(downsampled);
              silenceFrames = 0;
              // Hard cap utterance at ~10 seconds (160k samples)
              const totalLen = utteranceChunks.reduce((acc, c) => acc + c.length, 0);
              if (totalLen >= 160_000) {
                const wavB64 = this.encodeFloat32ChunksToWavBase64(utteranceChunks, 16000);
                speechActive = false;
                silenceFrames = 0;
                utteranceChunks.length = 0;
                if (wavB64) void this.sendSmartTurn('', wavB64);
              }
            } else if (speechActive) {
              utteranceChunks.push(downsampled);
              silenceFrames += 1;
              // Flush after ~650ms of post-speech silence (~4 frames at 4096/24k)
              if (silenceFrames >= 4) {
                const totalLen = utteranceChunks.reduce((acc, c) => acc + c.length, 0);
                speechActive = false;
                silenceFrames = 0;
                const wavB64 =
                  totalLen >= 4000 ? this.encodeFloat32ChunksToWavBase64(utteranceChunks, 16000) : null;
                utteranceChunks.length = 0;
                if (wavB64) void this.sendSmartTurn('', wavB64);
              }
            } else {
              preRoll.push(downsampled);
              if (preRoll.length > 2) preRoll.shift();
            }
          };

          micSrc.connect(vadProcessor);
          vadProcessor.connect(vadSilentGain);
          vadSilentGain.connect(ctx.destination);
          this.micActive.set(true);
          micCaptureReady = true;
        } catch {
          // Still record AI voice even if mic permission is denied
        }
      }

      const preferredMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const chosenMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      this.smartRecordMimeType = (chosenMime || 'audio/webm').split(';')[0];
      this.smartRecordedChunks = [];

      const recorder = chosenMime
        ? new MediaRecorder(dest.stream, { mimeType: chosenMime })
        : new MediaRecorder(dest.stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.smartRecordedChunks.push(ev.data);
        }
      };
      recorder.start(500);
      this.smartMediaRecorder = recorder;
      return micCaptureReady;
    } catch {
      this.cleanupSmartRecorderNodes();
      return micCaptureReady;
    }
  }

  private encodeFloat32ChunksToWavBase64(chunks: Float32Array[], sampleRate = 16000): string | null {
    const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
    if (totalSamples < 1600) return null;
    const pcmBytes = totalSamples * 2;
    const buf = new ArrayBuffer(44 + pcmBytes);
    const view = new DataView(buf);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + pcmBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, pcmBytes, true);

    let offset = 44;
    for (const chunk of chunks) {
      for (const sample of chunk) {
        const clamped = Math.max(-1, Math.min(1, sample));
        view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
        offset += 2;
      }
    }
    return this.arrayBufferToBase64(buf);
  }

  private async stopSmartCallRecorder(): Promise<Blob | null> {
    const rec = this.smartMediaRecorder;
    if (!rec) {
      this.cleanupSmartRecorderNodes();
      return null;
    }
    this.smartMediaRecorder = null;

    const blob = await new Promise<Blob | null>((resolve) => {
      if (rec.state === 'inactive') {
        const out =
          this.smartRecordedChunks.length > 0
            ? new Blob(this.smartRecordedChunks, { type: this.smartRecordMimeType })
            : null;
        resolve(out);
        return;
      }
      const timeout = setTimeout(() => {
        const out =
          this.smartRecordedChunks.length > 0
            ? new Blob(this.smartRecordedChunks, { type: this.smartRecordMimeType })
            : null;
        resolve(out);
      }, 1200);
      rec.onstop = () => {
        clearTimeout(timeout);
        const out =
          this.smartRecordedChunks.length > 0
            ? new Blob(this.smartRecordedChunks, { type: this.smartRecordMimeType })
            : null;
        resolve(out);
      };
      try {
        rec.stop();
      } catch {
        clearTimeout(timeout);
        resolve(null);
      }
    });

    this.smartRecordedChunks = [];
    this.cleanupSmartRecorderNodes();
    return blob && blob.size > 64 ? blob : null;
  }

  private cleanupSmartRecorderNodes(): void {
    if (this.smartBargeInInterval) {
      clearInterval(this.smartBargeInInterval);
      this.smartBargeInInterval = null;
    }
    if (this.smartVadProcessor) {
      try {
        this.smartVadProcessor.disconnect();
      } catch {
        // Ignore
      }
      this.smartVadProcessor = null;
    }
    if (this.smartVadSilentGain) {
      try {
        this.smartVadSilentGain.disconnect();
      } catch {
        // Ignore
      }
      this.smartVadSilentGain = null;
    }
    if (this.smartMicAnalyser) {
      try {
        this.smartMicAnalyser.disconnect();
      } catch {
        // Ignore
      }
      this.smartMicAnalyser = null;
    }
    if (this.smartRecordMicSource) {
      try {
        this.smartRecordMicSource.disconnect();
      } catch {
        // Ignore
      }
      this.smartRecordMicSource = null;
    }
    if (this.smartRecordMicStream) {
      for (const track of this.smartRecordMicStream.getTracks()) {
        track.stop();
      }
      this.smartRecordMicStream = null;
    }
    if (this.voicePostDspNode && this.smartRecordDest) {
      try {
        this.voicePostDspNode.disconnect(this.smartRecordDest);
      } catch {
        // Ignore
      }
    }
    this.smartRecordDest = null;
  }

  private cleanupAudioAndWs(): void {
    this.previewRequestSeq += 1;
    if (this.previewAbortController) {
      this.previewAbortController.abort();
      this.previewAbortController = null;
    }
    this.previewingVoice.set(null);
    this.stopTimer();
    this.stopBrowserBanglaVoiceRecognition();
    this.stopCallComfortNoise();
    this.clearAudioPlaybackQueue();
    this.aiSpeaking.set(false);
    if (this.smartMediaRecorder && this.smartMediaRecorder.state !== 'inactive') {
      try {
        this.smartMediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.smartMediaRecorder = null;
    this.smartRecordedChunks = [];
    this.cleanupSmartRecorderNodes();
    if (this.smartAudioEl) {
      this.smartAudioEl.pause();
      this.smartAudioEl = null;
    }
    if (this.micProcessor) {
      this.micProcessor.disconnect();
      this.micProcessor = null;
    }
    if (this.micAudioCtx) {
      void this.micAudioCtx.close().catch(() => undefined);
      this.micAudioCtx = null;
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }
    this.micActive.set(false);
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.close();
        }
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToUint8Array(base64: string): Uint8Array {
    const binary = atob(base64);
    const len = binary.length;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }

  buildOrderContext(order: StoreOrder, mode: AiCallMode = 'ORDER_CONFIRM'): LiveCallContextInput {
    const summary = order.items.map((it) => `${it.name} x${it.qty}`).join(', ');
    return {
      mode,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerAddress: order.customerAddress,
      itemsSummary: summary,
      grandTotal: order.grandTotal,
      deliveryCharge: order.deliveryCharge,
      paymentMethod: order.paymentMethod,
      customNote: order.note || order.adminCallNote,
    };
  }

  buildIncompleteContext(inc: IncompleteOrder): LiveCallContextInput {
    return {
      mode: 'INCOMPLETE_RECOVERY',
      incompleteOrderId: inc.id,
      customerName: inc.customerName || 'Guest Customer',
      customerPhone: inc.customerPhone,
      customerAddress: inc.customerAddress,
      itemsSummary: inc.cartSummary || 'Abandoned Cart Items',
      grandTotal: inc.estimatedTotal,
      paymentMethod: 'COD',
      customNote: inc.note,
    };
  }
}
