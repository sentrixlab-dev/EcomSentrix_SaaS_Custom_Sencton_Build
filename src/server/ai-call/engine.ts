import {
  FunctionDeclaration,
  GoogleGenAI,
  InteractionStatus,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import type {
  AiCallAgentConfig,
  AiCallAgentProfile,
  AiCallCampaign,
  AiCallCampaignStatus,
  AiCallCampaignTargetType,
  AiCallExhaustedAction,
  AiCallLog,
  AiCallMinutePack,
  AiCallMode,
  AiCallOutcome,
  AiCallRetryRule,
  AiCallTranscriptLine,
  AiVoiceEngineTier,
  AiVoiceName,
  AiVoiceProvider,
  DedicatedNumberItem,
  DedicatedNumberOrder,
  DedicatedNumberOrderStatus,
  DedicatedNumberPaymentMethod,
  DedicatedNumberStatus,
  DedicatedNumberTier,
  IptspProviderId,
  PlatformAiCallSettings,
  PlatformGlobalAutomationRule,
  StoreCallerIdentity,
} from '../../app/core/models/saas.models';
import {
  decryptServerSecret,
  encryptServerSecret,
  loadServerDotEnv,
  maskSecretPreview,
} from '../fraud/db';
import { enqueueCloudStateBackup } from '../storage/cloud-state-sync';

const AI_CALL_DATA_FILE = join(process.cwd(), '.data', 'ai-call-state.json');
const VOICE_PREVIEW_DIR = join(process.cwd(), '.data', 'voice-previews');
const CALL_RECORDINGS_DIR = join(process.cwd(), '.data', 'call-recordings');

export function formatFriendlyGeminiError(err: unknown, contextLabel = 'Voice engine'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate-limit')
  ) {
    return `${contextLabel} daily free-tier quota limit reached on this API key. Switch to Live Audio mode or attach a billing-enabled Gemini API key in Settings > Secrets for higher limits.`;
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return 'Gemini API key is invalid or missing permissions. Please verify your key in Settings > Secrets.';
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return `${contextLabel} is temporarily busy. Please try again in a few seconds.`;
  }
  if (raw.trim().startsWith('{') && raw.includes('"message"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
      const inner = parsed.error?.message || parsed.message;
      if (inner) {
        return inner.split('\n')[0].slice(0, 180);
      }
    } catch {
      // Fallback to truncated text below
    }
  }
  return raw ? raw.slice(0, 180) : `${contextLabel} is temporarily unavailable.`;
}

export interface AiCallAgentConfigServer extends Omit<AiCallAgentConfig, 'hasSipPassword' | 'maskedSipPassword'> {
  sipPasswordEnc?: string;
}

export interface PlatformAiCallSettingsServer extends Omit<PlatformAiCallSettings, 'hasDefaultSipPassword' | 'maskedDefaultSipPassword'> {
  defaultSipPasswordEnc?: string;
}

export const VALID_AI_VOICE_NAMES: readonly AiVoiceName[] = [
  'Kore',
  'Zephyr',
  'Aoede',
  'Leda',
  'Puck',
  'Charon',
  'Orus',
  'Fenrir',
];

const VOICE_DEFAULT_PERSONA: Record<AiVoiceName, string> = {
  Kore: 'রাইসা (Raisa)',
  Zephyr: 'নাদিয়া (Nadia)',
  Aoede: 'তাসনিম (Tasnim)',
  Leda: 'ফারজানা (Farzana)',
  Puck: 'তানভীর (Tanvir)',
  Charon: 'আরাফাত (Arafat)',
  Orus: 'রাফি (Rafi)',
  Fenrir: 'ইমরান (Imran)',
};

interface VoiceCharacterBlueprint {
  gender: 'FEMALE' | 'MALE';
  liveVoiceName: AiVoiceName;
  personaDirection: string;
  ttsStyle: string;
}

const VOICE_CHARACTER_BLUEPRINTS: Record<AiVoiceName, VoiceCharacterBlueprint> = {
  Kore: {
    gender: 'FEMALE',
    liveVoiceName: 'Kore',
    personaDirection:
      'Vocal Identity — Raisa (রাইসা, 25yo Female Executive): Soft, warm, gently smiling mid-alto Dhaka voice. Relaxed natural breathing pauses, calm reassuring warmth, never rushed or robotic.',
    ttsStyle:
      'Calm, polite, unhurried gently smiling 25-year-old Bangladeshi female executive speaking softly on a mobile phone with natural pauses',
  },
  Zephyr: {
    gender: 'FEMALE',
    liveVoiceName: 'Zephyr',
    personaDirection:
      'Vocal Identity — Nadia (নাদিয়া, 21yo Female Executive): Sweet, bright, noticeably lighter higher-pitched youthful Dhaka female voice. Gentle cheerful courtesy and natural soft inflection.',
    ttsStyle:
      'Soft, sweet, calm slightly lighter youthful Bangladeshi female executive speaking politely and unhurriedly with a warm smile',
  },
  Aoede: {
    gender: 'FEMALE',
    liveVoiceName: 'Aoede',
    personaDirection:
      'Vocal Identity — Tasnim (তাসনিম, 26yo Female Executive): Expressive, clear, engaging conversational female voice with genuine warmth and smooth everyday Dhaka rhythm.',
    ttsStyle:
      'Warm, courteous, expressive Bangladeshi female customer care executive speaking calmly and politely with gentle smiling energy',
  },
  Leda: {
    gender: 'FEMALE',
    liveVoiceName: 'Leda',
    personaDirection:
      'Vocal Identity — Farzana (ফারজানা, 35yo Senior Female Manager): Deep, calm, poised alto register with slow measured cadence and dignified senior courtesy.',
    ttsStyle:
      'Mature, calm, deeper alto Bangladeshi female senior executive speaking slowly, politely, and warmly',
  },
  Puck: {
    gender: 'MALE',
    liveVoiceName: 'Puck',
    personaDirection:
      'Vocal Identity — Tanvir (তানভীর, 22yo Young Male Executive): Light, bright, clear higher-tenor male voice—NEVER deep bass. Friendly, polite, relaxed Dhaka youth tone.',
    ttsStyle:
      'Polite, calm, light-toned clear 23-year-old Bangladeshi male executive speaking gently and unhurriedly with a warm smile—not deep bass',
  },
  Charon: {
    gender: 'MALE',
    liveVoiceName: 'Charon',
    personaDirection:
      'Vocal Identity — Arafat (আরাফাত, 28yo Male Executive): Smooth, soft-spoken, balanced medium-pitch baritone male voice. Very calm, gentle, natural pauses.',
    ttsStyle:
      'Soft-spoken, calm, balanced mid-pitch 28-year-old Bangladeshi male executive speaking politely and slowly with a gentle smile',
  },
  Orus: {
    gender: 'MALE',
    liveVoiceName: 'Orus',
    personaDirection:
      'Vocal Identity — Rafi (রাফি, 31yo Male Coordinator): Crisp, firm, articulate, clean mid-low male executive voice. Confident yet warm and unhurried.',
    ttsStyle:
      'Clear, courteous, articulate mid-baritone 30-year-old Bangladeshi male coordinator speaking calmly, slowly, and respectfully',
  },
  Fenrir: {
    gender: 'MALE',
    liveVoiceName: 'Fenrir',
    personaDirection:
      'Vocal Identity — Imran (ইমরান, 38yo Senior Male Manager): Distinctively deep, heavy, warm bass-baritone voice with slow, steady, dignified hospitality.',
    ttsStyle:
      'Deep, rich bass, calm and reassuring 36-year-old Bangladeshi male senior manager speaking slowly, politely, and warmly',
  },
};

const ALL_CATALOG_PERSONA_NAMES = new Set(
  Object.values(VOICE_DEFAULT_PERSONA).flatMap((full) => {
    const first = full.split('(')[0].trim().toLowerCase();
    const paren = (full.match(/\(([^)]+)\)/)?.[1] || '').trim().toLowerCase();
    return [full.toLowerCase(), first, paren].filter(Boolean);
  }),
);

function applyVoiceOverride(
  baseConfig: AiCallAgentConfigServer,
  voiceOverride?: AiVoiceName,
): AiCallAgentConfigServer {
  if (!voiceOverride) return baseConfig;
  const targetDefaultPersona = VOICE_DEFAULT_PERSONA[voiceOverride] || baseConfig.agentName;
  const currentPersonaLower = (baseConfig.agentName || '').trim().toLowerCase();
  const targetFirst = targetDefaultPersona.split('(')[0].trim().toLowerCase();
  const targetParen = (targetDefaultPersona.match(/\(([^)]+)\)/)?.[1] || '').trim().toLowerCase();
  const belongsToOtherCatalogPersona =
    !currentPersonaLower ||
    (ALL_CATALOG_PERSONA_NAMES.has(currentPersonaLower) &&
      currentPersonaLower !== targetDefaultPersona.toLowerCase() &&
      currentPersonaLower !== targetFirst &&
      currentPersonaLower !== targetParen);
  const voiceChanged = voiceOverride !== baseConfig.voiceName;
  return {
    ...baseConfig,
    voiceName: voiceOverride,
    ...(voiceChanged || belongsToOtherCatalogPersona ? { agentName: targetDefaultPersona } : {}),
  };
}

// Keep each of the 8 distinct flagship Gemini voices (Kore, Zephyr, Aoede, Leda, Puck, Charon, Orus, Fenrir)
// verbatim so Live Stream calls match Voice Studio's 8 distinct human timbres without regional voice flattening.
function resolveLiveVoiceForSlot(voiceName: AiVoiceName): string {
  return (VOICE_CHARACTER_BLUEPRINTS[voiceName] || VOICE_CHARACTER_BLUEPRINTS.Kore).liveVoiceName;
}

export interface AiCallOrderContext {
  tenantId: string;
  storeName: string;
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

export interface AiCallWalletRecord {
  tenantId: string;
  remainingSeconds: number;
  totalPurchasedMinutes: number;
  totalUsedSeconds: number;
  smartCallsCount: number;
  liveCallsCount: number;
  updatedAt: string;
}

interface PersistedAiCallState {
  version: number;
  platform: PlatformAiCallSettingsServer;
  configs: Record<string, AiCallAgentConfigServer>;
  agents: Record<string, AiCallAgentProfile[]>;
  campaigns: Record<string, AiCallCampaign[]>;
  wallets: Record<string, AiCallWalletRecord>;
  logs: AiCallLog[];
  dedicatedNumbers: DedicatedNumberItem[];
  dedicatedNumberOrders: DedicatedNumberOrder[];
}

export interface WsTicketRecord {
  ticket: string;
  tenantId: string;
  actorUid: string;
  config: AiCallAgentConfigServer;
  orderContext: AiCallOrderContext;
  expiresAtMs: number;
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;
let cachedApiKey = '';

const wsTicketStore = new Map<string, WsTicketRecord>();
const ticketHmacSecret = process.env['SESSION_SECRET']?.trim() || randomBytes(32).toString('hex');

export function getGeminiApiClients(): { ai: GoogleGenAI; ttsAi: GoogleGenAI; liveAi: GoogleGenAI } | null {
  loadServerDotEnv();
  const apiKey =
    process.env['GEMINI_API_KEY']?.trim() ||
    process.env['GOOGLE_API_KEY']?.trim() ||
    process.env['API_KEY']?.trim() ||
    '';
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient && cachedTtsClient
    ? { ai: cachedAiClient, ttsAi: cachedTtsClient, liveAi: cachedTtsClient }
    : null;
}

const VALID_AZURE_FEMALE_VOICES = new Set(['bn-BD-NabanitaNeural', 'bn-IN-TanishaaNeural']);
const VALID_AZURE_MALE_VOICES = new Set(['bn-BD-PradeepNeural', 'bn-IN-BashkarNeural']);

const AZURE_SLOT_PROSODY: Record<AiVoiceName, { gender: 'FEMALE' | 'MALE'; rate: string; pitch: string }> = {
  Kore: { gender: 'FEMALE', rate: '-3%', pitch: '0%' },
  Zephyr: { gender: 'FEMALE', rate: '-1%', pitch: '+4%' },
  Aoede: { gender: 'FEMALE', rate: '0%', pitch: '+2%' },
  Leda: { gender: 'FEMALE', rate: '-6%', pitch: '-4%' },
  Puck: { gender: 'MALE', rate: '-1%', pitch: '+4%' },
  Charon: { gender: 'MALE', rate: '-4%', pitch: '0%' },
  Orus: { gender: 'MALE', rate: '-2%', pitch: '-2%' },
  Fenrir: { gender: 'MALE', rate: '-6%', pitch: '-7%' },
};

const AZURE_REGION_ALIASES: Record<string, string> = {
  asiasoutheast: 'southeastasia',
  asiaeast: 'eastasia',
  useast: 'eastus',
  useast2: 'eastus2',
  uswest: 'westus',
  uswest2: 'westus2',
  uscentral: 'centralus',
  indiacentral: 'centralindia',
  indiasouth: 'southindia',
  indiawest: 'westindia',
  uk: 'uksouth',
};

function sanitizeAzureRegion(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Support full Azure Cognitive/Speech endpoint URL or hostname if pasted as region/endpoint
  const endpointMatch = trimmed.match(
    /^(?:https?:\/\/)?([a-z0-9-]+)\.(?:api\.cognitive|tts\.speech|stt\.speech)\.microsoft\.com/i,
  );
  const candidate = endpointMatch ? endpointMatch[1] : trimmed;

  // Normalize portal display names like "Southeast Asia", "East US 2", "south_east_asia" -> "southeastasia"
  const compact = candidate.toLowerCase().replace(/[\s_-]+/g, '');
  const normalized = AZURE_REGION_ALIASES[compact] || compact;

  // Strict allowlist regex prevents SSRF / host injection on Azure Speech TTS endpoint
  return /^[a-z0-9]{2,32}$/.test(normalized) ? normalized : '';
}

function escapeSsmlText(raw: string): string {
  let clean = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      clean += raw[i];
    } else {
      clean += ' ';
    }
  }
  return clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .trim();
}

function formatAzureBanglaSpokenText(raw: string): string {
  return String(raw || '')
    .replace(/\*\*/g, '')
    .replace(/[*_`~]/g, '')
    .replace(/৳\s*/g, ' টাকা ')
    .replace(/\bCOD\b/gi, 'ক্যাশ অন ডেলিভারি')
    .replace(/%/g, ' শতাংশ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getAzureSpeechServerConfig(): {
  configured: boolean;
  key: string;
  backupKey: string;
  region: string;
  keyFound: boolean;
  regionFound: boolean;
} {
  loadServerDotEnv();
  const keyCandidates = [
    process.env['AZURE_SPEECH_KEY'],
    process.env['AZURE_SPEECH_KEY_1'],
    process.env['AZURE_SPEECH_KEY1'],
    process.env['AZURE_SPEECH_KEY_ONE'],
    process.env['AZURE_SPEECH_API_KEY'],
    process.env['AZURE_SPEECH_SECRET'],
    process.env['AZURE_TTS_KEY'],
    process.env['AZURE_KEY'],
    process.env['AZURE_KEY_1'],
    process.env['AZURE_KEY1'],
    process.env['AZURE_COGNITIVE_KEY'],
    process.env['SPEECH_KEY'],
    process.env['SPEECH_KEY_1'],
    process.env['SPEECH_KEY1'],
    process.env['OCP_APIM_SUBSCRIPTION_KEY'],
    process.env['AZURE_SPEECH_KEY_2'],
    process.env['AZURE_SPEECH_KEY2'],
    process.env['AZURE_KEY_2'],
    process.env['AZURE_KEY2'],
    process.env['SPEECH_KEY_2'],
    process.env['SPEECH_KEY2'],
    process.env['KEY_1'],
    process.env['KEY1'],
    process.env['KEY_2'],
    process.env['KEY2'],
    process.env['KEY 1'],
    process.env['KEY 2'],
  ];

  const foundKeys: string[] = [];
  for (const val of keyCandidates) {
    const trimmed = typeof val === 'string' ? val.trim() : '';
    if (trimmed && !foundKeys.includes(trimmed)) {
      foundKeys.push(trimmed);
    }
  }

  // Fallback env-name scan for any custom secret naming containing Azure/Speech + Key
  for (const [envName, envVal] of Object.entries(process.env)) {
    const upper = envName.toUpperCase();
    if (
      (upper.includes('AZURE') || upper.includes('SPEECH')) &&
      (upper.includes('KEY') || upper.includes('SECRET')) &&
      !upper.includes('FIREBASE') &&
      !upper.includes('GEMINI') &&
      !upper.includes('GOOGLE') &&
      !upper.includes('REGION') &&
      !upper.includes('LOCATION') &&
      !upper.includes('ENDPOINT') &&
      !upper.includes('URL')
    ) {
      const trimmed = typeof envVal === 'string' ? envVal.trim() : '';
      if (trimmed.length >= 16 && !foundKeys.includes(trimmed)) {
        foundKeys.push(trimmed);
      }
    }
  }

  const key = foundKeys[0] || '';
  const backupKey = foundKeys[1] || '';

  const regionCandidates = [
    process.env['AZURE_SPEECH_REGION'],
    process.env['AZURE_SPEECH_LOCATION'],
    process.env['AZURE_SPEECH_LOCATION_REGION'],
    process.env['AZURE_LOCATION_REGION'],
    process.env['AZURE_REGION'],
    process.env['AZURE_LOCATION'],
    process.env['AZURE_SERVICE_REGION'],
    process.env['SPEECH_REGION'],
    process.env['SPEECH_LOCATION'],
    process.env['LOCATION_REGION'],
    process.env['Location/Region'],
    process.env['LOCATION'],
    process.env['REGION'],
    process.env['AZURE_SPEECH_ENDPOINT'],
    process.env['AZURE_ENDPOINT'],
    process.env['ENDPOINT'],
    process.env['Endpoint'],
  ];

  let region = '';
  for (const cand of regionCandidates) {
    const parsed = sanitizeAzureRegion(cand);
    if (parsed) {
      region = parsed;
      break;
    }
  }

  if (!region) {
    for (const [envName, envVal] of Object.entries(process.env)) {
      const upper = envName.toUpperCase();
      if (
        (upper.includes('AZURE') || upper.includes('SPEECH')) &&
        (upper.includes('REGION') || upper.includes('LOCATION') || upper.includes('ENDPOINT'))
      ) {
        const parsed = sanitizeAzureRegion(envVal);
        if (parsed) {
          region = parsed;
          break;
        }
      }
    }
  }

  return {
    configured: Boolean(key && region),
    key,
    backupKey,
    region,
    keyFound: Boolean(key),
    regionFound: Boolean(region),
  };
}

function resolveAzureVoiceId(
  gender: 'FEMALE' | 'MALE',
  femalePref?: string,
  malePref?: string,
): string {
  if (gender === 'MALE') {
    return malePref && VALID_AZURE_MALE_VOICES.has(malePref) ? malePref : 'bn-BD-PradeepNeural';
  }
  return femalePref && VALID_AZURE_FEMALE_VOICES.has(femalePref) ? femalePref : 'bn-BD-NabanitaNeural';
}

export async function synthesizeWithAzureNeural(params: {
  text: string;
  voiceName?: AiVoiceName;
  genderOverride?: 'FEMALE' | 'MALE';
  femaleVoice?: string;
  maleVoice?: string;
}): Promise<{ audioWavBase64: string; voiceUsed: string; region: string }> {
  const cfg = getAzureSpeechServerConfig();
  if (!cfg.configured) {
    if (cfg.keyFound && !cfg.regionFound) {
      throw new Error('Azure Speech key found, but AZURE_SPEECH_REGION (e.g. southeastasia) is missing in Settings > Secrets.');
    }
    if (!cfg.keyFound && cfg.regionFound) {
      throw new Error('Azure Speech region found, but AZURE_SPEECH_KEY is missing in Settings > Secrets.');
    }
    throw new Error('Azure Speech is not configured yet. Add AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in Settings > Secrets.');
  }

  const slot = params.voiceName && VALID_AI_VOICE_NAMES.includes(params.voiceName) ? params.voiceName : 'Kore';
  const prosody = AZURE_SLOT_PROSODY[slot];
  const gender = params.genderOverride || prosody.gender;
  const azureVoice = resolveAzureVoiceId(gender, params.femaleVoice, params.maleVoice);
  const langCode = azureVoice.startsWith('bn-IN-') ? 'bn-IN' : 'bn-BD';
  const safeText = escapeSsmlText(formatAzureBanglaSpokenText(params.text)).slice(0, 1200);

  if (!safeText) {
    throw new Error('Cannot synthesize empty text.');
  }

  const ssml = `<speak version="1.0" xml:lang="${langCode}"><voice xml:lang="${langCode}" name="${azureVoice}"><prosody rate="${prosody.rate}" pitch="${prosody.pitch}">${safeText}</prosody></voice></speak>`;

  // Construct strictly pinned Microsoft Cognitive Services TTS endpoint using validated region token only
  const endpoint = `https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  const keysToTry = cfg.backupKey && cfg.backupKey !== cfg.key ? [cfg.key, cfg.backupKey] : [cfg.key];

  for (let i = 0; i < keysToTry.length; i++) {
    const subscriptionKey = keysToTry[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': subscriptionKey,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm',
          'User-Agent': 'EcomsentrixVoiceAgent',
        },
        body: ssml,
        signal: controller.signal,
      });

      if (!resp.ok) {
        if ((resp.status === 401 || resp.status === 403) && i < keysToTry.length - 1) {
          continue;
        }
        if (resp.status === 401 || resp.status === 403) {
          throw new Error('Azure Speech key or region was rejected. Check AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in Settings > Secrets.');
        }
        if (resp.status === 429) {
          throw new Error('Azure Speech monthly free quota or rate limit reached.');
        }
        throw new Error(`Azure Speech returned HTTP ${resp.status}.`);
      }

      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 256) {
        throw new Error('Azure Speech returned empty audio.');
      }
      return {
        audioWavBase64: buf.toString('base64'),
        voiceUsed: azureVoice,
        region: cfg.region,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Azure Speech synthesis failed.');
}

export async function testAzureSpeechPreview(params: {
  gender: 'FEMALE' | 'MALE';
  femaleVoice?: string;
  maleVoice?: string;
}): Promise<{ audioWavBase64: string; voiceUsed: string; region: string; sampleText: string }> {
  const st = loadState();
  const isMale = params.gender === 'MALE';
  const sampleText = isMale
    ? 'হ্যালো, আসসালামু আলাইকুম স্যার। আমি তানভীর বলছি ইকমসেন্ট্রিক্স স্টোর থেকে। আপনি সম্ভবত আমাদের এখানে একটা অর্ডার করেছিলেন, সেই ব্যাপারে কথা বলার জন্য কল দিয়েছিলাম।'
    : 'হ্যালো, আসসালামু আলাইকুম স্যার। আমি রাইসা বলছি ইকমসেন্ট্রিক্স স্টোর থেকে। আপনি সম্ভবত আমাদের এখানে একটা অর্ডার করেছিলেন, সেই ব্যাপারে কথা বলার জন্য কল দিয়েছিলাম।';
  const result = await synthesizeWithAzureNeural({
    text: sampleText,
    voiceName: isMale ? 'Charon' : 'Kore',
    genderOverride: params.gender,
    femaleVoice: params.femaleVoice || st.platform.azureFemaleVoice,
    maleVoice: params.maleVoice || st.platform.azureMaleVoice,
  });
  return {
    ...result,
    sampleText,
  };
}

const DEFAULT_MINUTE_PACKS: AiCallMinutePack[] = [
  {
    id: 'pack_starter_60',
    name: '60 Voice Minutes',
    nameBn: '৬০ মিনিট প্যাক',
    minutes: 60,
    priceBdt: 399,
    popular: false,
    active: true,
  },
  {
    id: 'pack_growth_250',
    name: '250 Voice Minutes',
    nameBn: '২৫০ মিনিট প্যাক',
    minutes: 250,
    priceBdt: 1399,
    popular: true,
    active: true,
  },
  {
    id: 'pack_scale_1000',
    name: '1,000 Voice Minutes',
    nameBn: '১,০০০ মিনিট প্যাক',
    minutes: 1000,
    priceBdt: 4990,
    popular: false,
    active: true,
  },
];

function createDefaultRetryRule(): AiCallRetryRule {
  return {
    burstAttempts: 2,
    burstGapMinutes: 5,
    delayedFollowupMinutes: 60,
    multiDayEnabled: true,
    multiDayWindowDays: 2,
    morningSlots: 2,
    afternoonSlots: 2,
    exhaustedAction: 'AUTO_HOLD',
    callbackDaysDefault: 5,
  };
}

function createDefaultGlobalAutomationRule(): PlatformGlobalAutomationRule {
  return {
    autoCallNewCodOrders: true,
    autoCallAbandonedMinutes: 15,
    retryRule: createDefaultRetryRule(),
  };
}

function createDefaultDedicatedNumbers(): DedicatedNumberItem[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'num_09638_401201',
      phoneNumber: '09638-401201',
      tier: 'BASIC',
      tagLabel: 'Standard Brand Line',
      setupPriceBdt: 990,
      monthlyFeeBdt: 350,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Fast activation · Supports outbound & inbound AI callback',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09638_401209',
      phoneNumber: '09638-401209',
      tier: 'BASIC',
      tagLabel: 'Standard Brand Line',
      setupPriceBdt: 990,
      monthlyFeeBdt: 350,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Clean everyday 09638 number for growing stores',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09611_520410',
      phoneNumber: '09611-520410',
      tier: 'BASIC',
      tagLabel: 'Starter Line',
      setupPriceBdt: 1190,
      monthlyFeeBdt: 390,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'AMBERIT',
      notes: 'AmberIT HD voice route with inbound callback support',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09638_770055',
      phoneNumber: '09638-770055',
      tier: 'PREMIUM',
      tagLabel: 'Easy Recall Double Pair',
      setupPriceBdt: 2490,
      monthlyFeeBdt: 550,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Memorable repeating digits — ideal for fashion & gadget brands',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09611_808020',
      phoneNumber: '09611-808020',
      tier: 'PREMIUM',
      tagLabel: 'Rhythmic Brand Number',
      setupPriceBdt: 2790,
      monthlyFeeBdt: 590,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'AMBERIT',
      notes: 'High-trust customer hotline pattern (80-80-20)',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09638_909030',
      phoneNumber: '09638-909030',
      tier: 'PREMIUM',
      tagLabel: 'Store Hotline',
      setupPriceBdt: 2990,
      monthlyFeeBdt: 590,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Clean hotline rhythm for courier & customer support callbacks',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09638_888800',
      phoneNumber: '09638-888800',
      tier: 'VIP_GOLDEN',
      tagLabel: 'Golden Quad-8',
      setupPriceBdt: 5990,
      monthlyFeeBdt: 990,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Signature VIP Golden line · Priority HD SIP & Instant Inbound AI',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09611_999911',
      phoneNumber: '09611-999911',
      tier: 'VIP_GOLDEN',
      tagLabel: 'Royal Quad-9',
      setupPriceBdt: 6990,
      monthlyFeeBdt: 990,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'AMBERIT',
      notes: 'Ultra-memorable enterprise brand identity hotline',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'num_09638_100100',
      phoneNumber: '09638-100100',
      tier: 'VIP_GOLDEN',
      tagLabel: 'Flagship Mirror Pair',
      setupPriceBdt: 7500,
      monthlyFeeBdt: 1150,
      status: 'AVAILABLE',
      assignedTenantId: null,
      assignedStoreName: null,
      inboundCallbackEnabled: true,
      sipProvider: 'BRILLIANT',
      notes: 'Rare mirror pattern 100-100 · Exclusive flagship store hotline',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createDefaultPlatformSettings(): PlatformAiCallSettingsServer {
  return {
    activeVoiceProvider: 'GEMINI',
    azureFemaleVoice: 'bn-BD-NabanitaNeural',
    azureMaleVoice: 'bn-BD-PradeepNeural',
    defaultSmartRateBdtPerMin: 3.5,
    defaultLiveRateBdtPerMin: 9.0,
    liveSecondMultiplier: 2,
    freeTrialMinutesForNewStore: 15,
    defaultSipProvider: 'BRILLIANT',
    defaultSipHost: 'sip.brilliant.com.bd',
    defaultSipPort: 5060,
    defaultSipUsername: '',
    defaultSipCallerId: '09638-000100',
    defaultSipTransport: 'UDP',
    defaultSipPasswordEnc: '',
    globalAutomationRule: createDefaultGlobalAutomationRule(),
    packs: DEFAULT_MINUTE_PACKS,
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultConfig(tenantId: string): AiCallAgentConfigServer {
  return {
    tenantId,
    enabled: true,
    voiceTier: 'ULTRA_HUMAN_LIVE',
    voiceName: 'Kore',
    language: 'BN_EN_MIX',
    agentName: 'Raisa',
    routingMode: 'BROWSER_SIMULATOR',
    autoCallNewCodOrders: true,
    autoCallAbandonedMinutes: 15,
    allowedDiscountPercent: 5,
    systemPromptOverride: '',
    storeFaqNotes:
      'ঢাকার ভিতরে ডেলিভারি ২৪-৪৮ ঘণ্টায় (৳৬০), ঢাকার বাইরে ৩-৪ দিনে (৳১২০)। ৭ দিনের ইজি রিটার্ন গ্যারান্টি রয়েছে।',
    retryRule: createDefaultRetryRule(),
    iptspProvider: 'BRILLIANT',
    sipHost: '',
    sipPort: 5060,
    sipUsername: '',
    sipCallerId: '',
    sipTransport: 'UDP',
    sipPasswordEnc: '',
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultAgentsForTenant(tenantId: string): AiCallAgentProfile[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: `agent_${tenantId}_confirm`,
      tenantId,
      name: 'Order Confirmation Agent',
      description: 'Calls customers to confirm new COD orders and verify delivery address.',
      mode: 'ORDER_CONFIRM',
      personaName: 'Raisa',
      voiceName: 'Kore',
      voiceTier: 'ULTRA_HUMAN_LIVE',
      language: 'BN_EN_MIX',
      allowedDiscountPercent: 5,
      systemPromptOverride: '',
      active: true,
      isPrimary: true,
      accentTone: 'blue',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `agent_${tenantId}_followup`,
      tenantId,
      name: 'Order Follow-up Agent',
      description: 'Follow up unpaid, pending, or abandoned checkout orders with polite care.',
      mode: 'INCOMPLETE_RECOVERY',
      personaName: 'Nadia',
      voiceName: 'Zephyr',
      voiceTier: 'ULTRA_HUMAN_LIVE',
      language: 'BN_EN_MIX',
      allowedDiscountPercent: 10,
      systemPromptOverride: '',
      active: true,
      isPrimary: false,
      accentTone: 'violet',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `agent_${tenantId}_promo`,
      tenantId,
      name: 'Re-order & Promo Agent',
      description: 'Notify offers, seasonal deals, and friendly 3-5 day re-order reminders.',
      mode: 'MARKETING_REORDER',
      personaName: 'Tanvir',
      voiceName: 'Puck',
      voiceTier: 'SMART_LOW_COST',
      language: 'BN_EN_MIX',
      allowedDiscountPercent: 10,
      systemPromptOverride: '',
      active: true,
      isPrimary: false,
      accentTone: 'rose',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `agent_${tenantId}_support`,
      tenantId,
      name: 'Customer Support Agent',
      description: 'Handle delivery questions, parcel tracking, and return support calls.',
      mode: 'SUPPORT_COMPLAINT',
      personaName: 'Arafat',
      voiceName: 'Charon',
      voiceTier: 'SMART_LOW_COST',
      language: 'BN_EN_MIX',
      allowedDiscountPercent: 0,
      systemPromptOverride: '',
      active: false,
      isPrimary: false,
      accentTone: 'slate',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

let inMemoryState: PersistedAiCallState | null = null;

function loadState(): PersistedAiCallState {
  if (inMemoryState) return inMemoryState;
  const fallback: PersistedAiCallState = {
    version: 3,
    platform: createDefaultPlatformSettings(),
    configs: {},
    agents: {},
    campaigns: {},
    wallets: {},
    logs: [],
    dedicatedNumbers: createDefaultDedicatedNumbers(),
    dedicatedNumberOrders: [],
  };
  try {
    if (!existsSync(AI_CALL_DATA_FILE)) {
      inMemoryState = fallback;
      return inMemoryState;
    }
    const raw = readFileSync(AI_CALL_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAiCallState>;
    const defaultPlatform = createDefaultPlatformSettings();
    inMemoryState = {
      version: 3,
      platform: {
        ...defaultPlatform,
        ...(parsed.platform ?? {}),
        globalAutomationRule: {
          ...createDefaultGlobalAutomationRule(),
          ...(parsed.platform?.globalAutomationRule ?? {}),
          retryRule: {
            ...createDefaultRetryRule(),
            ...(parsed.platform?.globalAutomationRule?.retryRule ?? {}),
          },
        },
        packs: Array.isArray(parsed.platform?.packs) && parsed.platform.packs.length > 0
          ? parsed.platform.packs
          : DEFAULT_MINUTE_PACKS,
      },
      configs: parsed.configs && typeof parsed.configs === 'object' ? parsed.configs : {},
      agents: parsed.agents && typeof parsed.agents === 'object' ? parsed.agents : {},
      campaigns: parsed.campaigns && typeof parsed.campaigns === 'object' ? parsed.campaigns : {},
      wallets: parsed.wallets && typeof parsed.wallets === 'object' ? parsed.wallets : {},
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      dedicatedNumbers:
        Array.isArray(parsed.dedicatedNumbers) && parsed.dedicatedNumbers.length > 0
          ? parsed.dedicatedNumbers
          : createDefaultDedicatedNumbers(),
      dedicatedNumberOrders: Array.isArray(parsed.dedicatedNumberOrders)
        ? parsed.dedicatedNumberOrders
        : [],
    };
  } catch {
    inMemoryState = fallback;
  }
  return inMemoryState;
}

function persistState(): void {
  const st = loadState();
  try {
    const dir = dirname(AI_CALL_DATA_FILE);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    const tmp = `${AI_CALL_DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, JSON.stringify(st, null, 2), { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, AI_CALL_DATA_FILE);
    enqueueCloudStateBackup('ai-call-state', AI_CALL_DATA_FILE, st);
  } catch (err) {
    console.error('Failed to persist ai-call-state:', err);
  }
}

export function getOrCreateTenantWallet(tenantId: string): AiCallWalletRecord {
  const st = loadState();
  if (!st.wallets[tenantId]) {
    const trialSec = Math.max(0, Math.round((st.platform.freeTrialMinutesForNewStore || 15) * 60));
    st.wallets[tenantId] = {
      tenantId,
      remainingSeconds: trialSec,
      totalPurchasedMinutes: st.platform.freeTrialMinutesForNewStore || 15,
      totalUsedSeconds: 0,
      smartCallsCount: 0,
      liveCallsCount: 0,
      updatedAt: new Date().toISOString(),
    };
    persistState();
  }
  return st.wallets[tenantId];
}

export function getOrCreateTenantConfig(tenantId: string): AiCallAgentConfig {
  const st = loadState();
  const raw = st.configs[tenantId] ?? createDefaultConfig(tenantId);
  if (!st.configs[tenantId]) {
    st.configs[tenantId] = raw;
    persistState();
  }
  return maskTenantConfig(raw);
}

export function getServerTenantConfig(tenantId: string): AiCallAgentConfigServer {
  const st = loadState();
  if (!st.configs[tenantId]) {
    st.configs[tenantId] = createDefaultConfig(tenantId);
    persistState();
  }
  return st.configs[tenantId];
}

export function listTenantAgents(tenantId: string): AiCallAgentProfile[] {
  const st = loadState();
  if (!Array.isArray(st.agents[tenantId]) || st.agents[tenantId].length === 0) {
    st.agents[tenantId] = createDefaultAgentsForTenant(tenantId);
    persistState();
  }
  return st.agents[tenantId];
}

export function upsertTenantAgent(
  tenantId: string,
  input: Partial<AiCallAgentProfile> & { id?: string },
): AiCallAgentProfile {
  const st = loadState();
  const list = listTenantAgents(tenantId);
  const nowIso = new Date().toISOString();
  const existingIdx = input.id ? list.findIndex((a) => a.id === input.id) : -1;
  const existing = existingIdx >= 0 ? list[existingIdx] : null;

  const validModes: AiCallMode[] = [
    'ORDER_CONFIRM',
    'INCOMPLETE_RECOVERY',
    'MARKETING_REORDER',
    'SUPPORT_COMPLAINT',
  ];
  const validVoices: readonly AiVoiceName[] = VALID_AI_VOICE_NAMES;
  const validTones: AiCallAgentProfile['accentTone'][] = [
    'blue',
    'violet',
    'rose',
    'slate',
    'emerald',
    'amber',
  ];

  const mode = input.mode && validModes.includes(input.mode) ? input.mode : existing?.mode ?? 'ORDER_CONFIRM';
  const voiceName =
    input.voiceName && validVoices.includes(input.voiceName) ? input.voiceName : existing?.voiceName ?? 'Kore';
  const voiceTier: AiVoiceEngineTier =
    input.voiceTier === 'SMART_LOW_COST' || input.voiceTier === 'ULTRA_HUMAN_LIVE'
      ? input.voiceTier
      : existing?.voiceTier ?? 'ULTRA_HUMAN_LIVE';
  const language: 'BN' | 'EN' | 'BN_EN_MIX' =
    input.language === 'BN' || input.language === 'EN' || input.language === 'BN_EN_MIX'
      ? input.language
      : existing?.language ?? 'BN_EN_MIX';
  const accentTone =
    input.accentTone && validTones.includes(input.accentTone)
      ? input.accentTone
      : existing?.accentTone ?? (mode === 'ORDER_CONFIRM' ? 'blue' : mode === 'INCOMPLETE_RECOVERY' ? 'violet' : mode === 'MARKETING_REORDER' ? 'rose' : 'slate');

  const isPrimary = typeof input.isPrimary === 'boolean' ? input.isPrimary : existing?.isPrimary ?? false;
  if (isPrimary) {
    for (const item of list) {
      item.isPrimary = false;
    }
  }

  const next: AiCallAgentProfile = {
    id: existing?.id ?? `agent_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId,
    name: String(input.name ?? existing?.name ?? 'Custom Voice Agent').trim().slice(0, 64) || 'Custom Voice Agent',
    description: String(input.description ?? existing?.description ?? 'Automated Bangla AI calling specialist.').trim().slice(0, 180),
    mode,
    personaName: String(input.personaName ?? existing?.personaName ?? 'Raisa').trim().slice(0, 48) || 'Raisa',
    voiceName,
    voiceTier,
    language,
    allowedDiscountPercent:
      typeof input.allowedDiscountPercent === 'number'
        ? clampInt(input.allowedDiscountPercent, 0, 40)
        : existing?.allowedDiscountPercent ?? 5,
    systemPromptOverride: String(input.systemPromptOverride ?? existing?.systemPromptOverride ?? '').trim().slice(0, 1500),
    active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
    isPrimary,
    accentTone,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    list[existingIdx] = next;
  } else {
    list.push(next);
  }
  st.agents[tenantId] = list;
  persistState();
  return next;
}

export function deleteTenantAgent(tenantId: string, agentId: string): boolean {
  const st = loadState();
  const list = listTenantAgents(tenantId);
  if (list.length <= 1) return false;
  const idx = list.findIndex((a) => a.id === agentId);
  if (idx < 0) return false;
  const wasPrimary = list[idx].isPrimary;
  list.splice(idx, 1);
  if (wasPrimary && list.length > 0) {
    list[0].isPrimary = true;
  }
  st.agents[tenantId] = list;
  persistState();
  return true;
}

export function resolveEffectiveConfigForAgent(
  tenantId: string,
  agentId?: string,
): { config: AiCallAgentConfigServer; agent: AiCallAgentProfile | null } {
  const base = getServerTenantConfig(tenantId);
  const agents = listTenantAgents(tenantId);
  const agent =
    (agentId ? agents.find((a) => a.id === agentId) : null) ??
    agents.find((a) => a.isPrimary) ??
    agents[0] ??
    null;
  if (!agent) return { config: base, agent: null };
  return {
    agent,
    config: {
      ...base,
      agentName: agent.personaName || base.agentName,
      voiceName: agent.voiceName || base.voiceName,
      voiceTier: agent.voiceTier || base.voiceTier,
      language: agent.language || base.language,
      allowedDiscountPercent: agent.allowedDiscountPercent,
      systemPromptOverride: agent.systemPromptOverride || base.systemPromptOverride,
    },
  };
}

export function listTenantCampaigns(tenantId: string): AiCallCampaign[] {
  const st = loadState();
  if (!Array.isArray(st.campaigns[tenantId])) {
    st.campaigns[tenantId] = [];
  }
  return st.campaigns[tenantId];
}

export function createTenantCampaign(
  tenantId: string,
  input: {
    name: string;
    agentId: string;
    targetType: AiCallCampaignTargetType;
    totalTargets: number;
    customPhones?: string[];
    scheduledLabel?: string;
    status?: AiCallCampaignStatus;
  },
): AiCallCampaign {
  const st = loadState();
  const list = listTenantCampaigns(tenantId);
  const agents = listTenantAgents(tenantId);
  const agent = agents.find((a) => a.id === input.agentId) ?? agents[0];
  const nowIso = new Date().toISOString();
  const validTargets: AiCallCampaignTargetType[] = [
    'PENDING_ORDERS',
    'INCOMPLETE_CARTS',
    'REORDER_CUSTOMERS',
    'CUSTOM_NUMBERS',
  ];
  const targetType = validTargets.includes(input.targetType) ? input.targetType : 'PENDING_ORDERS';
  const campaign: AiCallCampaign = {
    id: `camp_${Date.now()}_${randomBytes(3).toString('hex')}`,
    tenantId,
    name: String(input.name || 'Order Confirmation Campaign').trim().slice(0, 80) || 'AI Call Campaign',
    agentId: agent?.id ?? '',
    agentName: agent?.name ?? 'Order Confirmation Agent',
    mode: agent?.mode ?? 'ORDER_CONFIRM',
    targetType,
    status: input.status === 'DRAFT' || input.status === 'PAUSED' ? input.status : 'ACTIVE',
    totalTargets: clampInt(input.totalTargets, 0, 5000),
    completedCalls: 0,
    confirmedCount: 0,
    followUpCount: 0,
    notConfirmedCount: 0,
    customPhones: Array.isArray(input.customPhones)
      ? input.customPhones.map((p) => String(p).trim().slice(0, 24)).filter(Boolean).slice(0, 200)
      : undefined,
    scheduledLabel: input.scheduledLabel ? String(input.scheduledLabel).trim().slice(0, 80) : 'Immediate Dispatch',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  list.unshift(campaign);
  if (list.length > 100) list.length = 100;
  st.campaigns[tenantId] = list;
  persistState();
  return campaign;
}

export function updateTenantCampaign(
  tenantId: string,
  campaignId: string,
  patch: Partial<Pick<AiCallCampaign, 'name' | 'status' | 'totalTargets' | 'completedCalls' | 'confirmedCount' | 'followUpCount' | 'notConfirmedCount'>>,
): AiCallCampaign | null {
  const st = loadState();
  const list = listTenantCampaigns(tenantId);
  const idx = list.findIndex((c) => c.id === campaignId);
  if (idx < 0) return null;
  const cur = list[idx];
  const validStatuses: AiCallCampaignStatus[] = ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED'];
  const updated: AiCallCampaign = {
    ...cur,
    ...(typeof patch.name === 'string' && patch.name.trim() ? { name: patch.name.trim().slice(0, 80) } : {}),
    ...(patch.status && validStatuses.includes(patch.status) ? { status: patch.status } : {}),
    ...(typeof patch.totalTargets === 'number' ? { totalTargets: clampInt(patch.totalTargets, 0, 5000) } : {}),
    ...(typeof patch.completedCalls === 'number' ? { completedCalls: clampInt(patch.completedCalls, 0, 5000) } : {}),
    ...(typeof patch.confirmedCount === 'number' ? { confirmedCount: clampInt(patch.confirmedCount, 0, 5000) } : {}),
    ...(typeof patch.followUpCount === 'number' ? { followUpCount: clampInt(patch.followUpCount, 0, 5000) } : {}),
    ...(typeof patch.notConfirmedCount === 'number' ? { notConfirmedCount: clampInt(patch.notConfirmedCount, 0, 5000) } : {}),
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  st.campaigns[tenantId] = list;
  persistState();
  return updated;
}

export function deleteTenantCampaign(tenantId: string, campaignId: string): boolean {
  const st = loadState();
  const list = listTenantCampaigns(tenantId);
  const idx = list.findIndex((c) => c.id === campaignId);
  if (idx < 0) return false;
  list.splice(idx, 1);
  st.campaigns[tenantId] = list;
  persistState();
  return true;
}

export function recordCampaignOutcome(
  tenantId: string,
  campaignId: string | undefined,
  outcome: AiCallOutcome | undefined,
): void {
  if (!campaignId) return;
  const list = listTenantCampaigns(tenantId);
  const camp = list.find((c) => c.id === campaignId);
  if (!camp) return;
  camp.completedCalls += 1;
  if (outcome === 'CONFIRMED' || outcome === 'RECOVERED') {
    camp.confirmedCount += 1;
  } else if (outcome === 'HOLD' || outcome === 'CALLBACK_SCHEDULED' || outcome === 'NO_ANSWER' || outcome === 'BUSY') {
    camp.followUpCount += 1;
  } else if (outcome === 'CANCELLED') {
    camp.notConfirmedCount += 1;
  }
  if (camp.totalTargets > 0 && camp.completedCalls >= camp.totalTargets) {
    camp.status = 'COMPLETED';
  }
  camp.updatedAt = new Date().toISOString();
  persistState();
}

export function maskTenantConfig(raw: AiCallAgentConfigServer): AiCallAgentConfig {
  const plainPass = raw.sipPasswordEnc ? decryptServerSecret(raw.sipPasswordEnc) : '';
  const copy = { ...raw };
  delete copy.sipPasswordEnc;
  return {
    ...copy,
    retryRule: { ...createDefaultRetryRule(), ...(raw.retryRule ?? {}) },
    hasSipPassword: Boolean(plainPass),
    maskedSipPassword: plainPass ? maskSecretPreview(plainPass) : null,
  };
}

export function updateTenantConfig(
  tenantId: string,
  patch: Partial<AiCallAgentConfig> & { sipPassword?: string },
): AiCallAgentConfig {
  const st = loadState();
  const current = getServerTenantConfig(tenantId);
  const nextRetry: AiCallRetryRule = {
    ...createDefaultRetryRule(),
    ...(current.retryRule ?? {}),
    ...(patch.retryRule ?? {}),
  };
  nextRetry.burstAttempts = clampInt(nextRetry.burstAttempts, 1, 5);
  nextRetry.burstGapMinutes = clampInt(nextRetry.burstGapMinutes, 1, 60);
  nextRetry.delayedFollowupMinutes = clampInt(nextRetry.delayedFollowupMinutes, 10, 360);
  nextRetry.multiDayWindowDays = clampInt(nextRetry.multiDayWindowDays, 1, 5);
  nextRetry.morningSlots = clampInt(nextRetry.morningSlots, 0, 5);
  nextRetry.afternoonSlots = clampInt(nextRetry.afternoonSlots, 0, 5);
  nextRetry.callbackDaysDefault = clampInt(nextRetry.callbackDaysDefault, 1, 30);

  let sipPasswordEnc = current.sipPasswordEnc || '';
  if (typeof patch.sipPassword === 'string' && patch.sipPassword.trim()) {
    sipPasswordEnc = encryptServerSecret(patch.sipPassword.trim());
  }

  const next: AiCallAgentConfigServer = {
    ...current,
    ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
    ...(patch.voiceTier === 'SMART_LOW_COST' || patch.voiceTier === 'ULTRA_HUMAN_LIVE'
      ? { voiceTier: patch.voiceTier }
      : {}),
    ...(patch.voiceName && VALID_AI_VOICE_NAMES.includes(patch.voiceName)
      ? { voiceName: patch.voiceName }
      : {}),
    ...(patch.language && ['BN', 'EN', 'BN_EN_MIX'].includes(patch.language)
      ? { language: patch.language }
      : {}),
    ...(typeof patch.agentName === 'string' && patch.agentName.trim()
      ? { agentName: patch.agentName.trim().slice(0, 48) }
      : {}),
    ...(patch.routingMode === 'BROWSER_SIMULATOR' || patch.routingMode === 'IPTSP_SIP_TRUNK'
      ? { routingMode: patch.routingMode }
      : {}),
    ...(typeof patch.autoCallNewCodOrders === 'boolean'
      ? { autoCallNewCodOrders: patch.autoCallNewCodOrders }
      : {}),
    ...(typeof patch.autoCallAbandonedMinutes === 'number'
      ? { autoCallAbandonedMinutes: clampInt(patch.autoCallAbandonedMinutes, 1, 240) }
      : {}),
    ...(typeof patch.allowedDiscountPercent === 'number'
      ? { allowedDiscountPercent: clampInt(patch.allowedDiscountPercent, 0, 40) }
      : {}),
    ...(typeof patch.systemPromptOverride === 'string'
      ? { systemPromptOverride: patch.systemPromptOverride.trim().slice(0, 1500) }
      : {}),
    ...(typeof patch.storeFaqNotes === 'string'
      ? { storeFaqNotes: patch.storeFaqNotes.trim().slice(0, 2000) }
      : {}),
    retryRule: nextRetry,
    ...(patch.iptspProvider &&
    ['BRILLIANT', 'AMBERIT', 'AGNI', 'METRONET', 'BTCL', 'CUSTOM'].includes(patch.iptspProvider)
      ? { iptspProvider: patch.iptspProvider }
      : {}),
    ...(typeof patch.sipHost === 'string' ? { sipHost: patch.sipHost.trim().slice(0, 120) } : {}),
    ...(typeof patch.sipPort === 'number' ? { sipPort: clampInt(patch.sipPort, 1, 65535) } : {}),
    ...(typeof patch.sipUsername === 'string'
      ? { sipUsername: patch.sipUsername.trim().slice(0, 80) }
      : {}),
    ...(typeof patch.sipCallerId === 'string'
      ? { sipCallerId: patch.sipCallerId.trim().slice(0, 40) }
      : {}),
    ...(patch.sipTransport && ['UDP', 'TCP', 'TLS'].includes(patch.sipTransport)
      ? { sipTransport: patch.sipTransport }
      : {}),
    sipPasswordEnc,
    updatedAt: new Date().toISOString(),
  };

  st.configs[tenantId] = next;
  persistState();
  return maskTenantConfig(next);
}

export function getMaskedPlatformSettings(): PlatformAiCallSettings {
  const st = loadState();
  const plainPass = st.platform.defaultSipPasswordEnc
    ? decryptServerSecret(st.platform.defaultSipPasswordEnc)
    : '';
  const copy = { ...st.platform };
  delete copy.defaultSipPasswordEnc;
  const azureCfg = getAzureSpeechServerConfig();
  const activeVoiceProvider: AiVoiceProvider =
    copy.activeVoiceProvider === 'AZURE_BN_BD' ? 'AZURE_BN_BD' : 'GEMINI';
  return {
    ...copy,
    activeVoiceProvider,
    azureFemaleVoice: resolveAzureVoiceId('FEMALE', copy.azureFemaleVoice),
    azureMaleVoice: resolveAzureVoiceId('MALE', copy.azureMaleVoice),
    azureSpeechConfigured: azureCfg.configured,
    azureKeyFound: azureCfg.keyFound,
    azureRegionFound: azureCfg.regionFound,
    azureSpeechRegion: azureCfg.region,
    geminiConfigured: Boolean(getGeminiApiClients()),
    hasDefaultSipPassword: Boolean(plainPass),
    maskedDefaultSipPassword: plainPass ? maskSecretPreview(plainPass) : null,
    globalAutomationRule: {
      ...createDefaultGlobalAutomationRule(),
      ...(copy.globalAutomationRule ?? {}),
      retryRule: {
        ...createDefaultRetryRule(),
        ...(copy.globalAutomationRule?.retryRule ?? {}),
      },
    },
  };
}

export function updatePlatformSettings(
  patch: Partial<PlatformAiCallSettings> & { defaultSipPassword?: string },
): PlatformAiCallSettings {
  const st = loadState();
  const cur = st.platform;
  let defaultSipPasswordEnc = cur.defaultSipPasswordEnc || '';
  if (typeof patch.defaultSipPassword === 'string' && patch.defaultSipPassword.trim()) {
    defaultSipPasswordEnc = encryptServerSecret(patch.defaultSipPassword.trim());
  }

  let nextGlobalAuto = cur.globalAutomationRule ?? createDefaultGlobalAutomationRule();
  if (patch.globalAutomationRule && typeof patch.globalAutomationRule === 'object') {
    const g = patch.globalAutomationRule;
    const curRetry = nextGlobalAuto.retryRule ?? createDefaultRetryRule();
    const nextRetry: AiCallRetryRule = {
      ...createDefaultRetryRule(),
      ...curRetry,
      ...(g.retryRule ?? {}),
    };
    nextRetry.burstAttempts = clampInt(nextRetry.burstAttempts, 1, 5);
    nextRetry.burstGapMinutes = clampInt(nextRetry.burstGapMinutes, 1, 60);
    nextRetry.delayedFollowupMinutes = clampInt(nextRetry.delayedFollowupMinutes, 10, 360);
    nextRetry.multiDayWindowDays = clampInt(nextRetry.multiDayWindowDays, 1, 5);
    nextRetry.morningSlots = clampInt(nextRetry.morningSlots, 0, 5);
    nextRetry.afternoonSlots = clampInt(nextRetry.afternoonSlots, 0, 5);
    nextRetry.callbackDaysDefault = clampInt(nextRetry.callbackDaysDefault, 1, 30);
    nextGlobalAuto = {
      autoCallNewCodOrders:
        typeof g.autoCallNewCodOrders === 'boolean'
          ? g.autoCallNewCodOrders
          : nextGlobalAuto.autoCallNewCodOrders,
      autoCallAbandonedMinutes:
        typeof g.autoCallAbandonedMinutes === 'number'
          ? clampInt(g.autoCallAbandonedMinutes, 1, 240)
          : nextGlobalAuto.autoCallAbandonedMinutes,
      retryRule: nextRetry,
    };
  }

  st.platform = {
    ...cur,
    ...(patch.activeVoiceProvider === 'GEMINI' || patch.activeVoiceProvider === 'AZURE_BN_BD'
      ? { activeVoiceProvider: patch.activeVoiceProvider }
      : {}),
    ...(typeof patch.azureFemaleVoice === 'string' && VALID_AZURE_FEMALE_VOICES.has(patch.azureFemaleVoice)
      ? { azureFemaleVoice: patch.azureFemaleVoice }
      : {}),
    ...(typeof patch.azureMaleVoice === 'string' && VALID_AZURE_MALE_VOICES.has(patch.azureMaleVoice)
      ? { azureMaleVoice: patch.azureMaleVoice }
      : {}),
    ...(typeof patch.defaultSmartRateBdtPerMin === 'number'
      ? { defaultSmartRateBdtPerMin: Math.max(0.5, Number(patch.defaultSmartRateBdtPerMin.toFixed(2))) }
      : {}),
    ...(typeof patch.defaultLiveRateBdtPerMin === 'number'
      ? { defaultLiveRateBdtPerMin: Math.max(1, Number(patch.defaultLiveRateBdtPerMin.toFixed(2))) }
      : {}),
    ...(typeof patch.liveSecondMultiplier === 'number'
      ? { liveSecondMultiplier: clampInt(patch.liveSecondMultiplier, 1, 5) }
      : {}),
    ...(typeof patch.freeTrialMinutesForNewStore === 'number'
      ? { freeTrialMinutesForNewStore: clampInt(patch.freeTrialMinutesForNewStore, 0, 180) }
      : {}),
    ...(patch.defaultSipProvider &&
    ['BRILLIANT', 'AMBERIT', 'AGNI', 'METRONET', 'BTCL', 'CUSTOM'].includes(patch.defaultSipProvider)
      ? { defaultSipProvider: patch.defaultSipProvider as IptspProviderId }
      : {}),
    ...(typeof patch.defaultSipHost === 'string'
      ? { defaultSipHost: patch.defaultSipHost.trim().slice(0, 120) }
      : {}),
    ...(typeof patch.defaultSipPort === 'number'
      ? { defaultSipPort: clampInt(patch.defaultSipPort, 1, 65535) }
      : {}),
    ...(typeof patch.defaultSipUsername === 'string'
      ? { defaultSipUsername: patch.defaultSipUsername.trim().slice(0, 80) }
      : {}),
    ...(typeof patch.defaultSipCallerId === 'string'
      ? { defaultSipCallerId: patch.defaultSipCallerId.trim().slice(0, 40) }
      : {}),
    ...(patch.defaultSipTransport && ['UDP', 'TCP', 'TLS'].includes(patch.defaultSipTransport)
      ? { defaultSipTransport: patch.defaultSipTransport }
      : {}),
    ...(Array.isArray(patch.packs) && patch.packs.length > 0 ? { packs: patch.packs.slice(0, 10) } : {}),
    globalAutomationRule: nextGlobalAuto,
    defaultSipPasswordEnc,
    updatedAt: new Date().toISOString(),
  };
  persistState();
  return getMaskedPlatformSettings();
}

export function grantMinutesToTenant(tenantId: string, minutes: number, packName?: string): AiCallWalletRecord {
  const st = loadState();
  const wallet = getOrCreateTenantWallet(tenantId);
  const safeMins = Math.max(1, Math.min(50000, Math.round(minutes)));
  wallet.remainingSeconds += safeMins * 60;
  wallet.totalPurchasedMinutes += safeMins;
  wallet.updatedAt = new Date().toISOString();
  st.wallets[tenantId] = wallet;

  if (packName) {
    const nowIso = new Date().toISOString();
    st.logs.unshift({
      id: `call_topup_${Date.now()}_${randomBytes(2).toString('hex')}`,
      tenantId,
      mode: 'ORDER_CONFIRM',
      voiceTier: 'SMART_LOW_COST',
      voiceName: 'Kore',
      routingMode: 'BROWSER_SIMULATOR',
      customerName: 'Wallet Top-up',
      customerPhone: '—',
      attemptNumber: 1,
      status: 'COMPLETED',
      outcome: 'COMPLETED',
      durationSeconds: 0,
      billedSeconds: 0,
      summary: `${packName} (+${safeMins} minutes credited to wallet)`,
      transcript: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    if (st.logs.length > 600) st.logs.length = 600;
  }

  persistState();
  return wallet;
}

export function deductCallSeconds(
  tenantId: string,
  durationSeconds: number,
  voiceTier: AiVoiceEngineTier,
): { wallet: AiCallWalletRecord; billedSeconds: number } {
  const st = loadState();
  const wallet = getOrCreateTenantWallet(tenantId);
  const safeDuration = Math.max(1, Math.min(3600, Math.round(durationSeconds)));
  const mult = voiceTier === 'ULTRA_HUMAN_LIVE' ? Math.max(1, st.platform.liveSecondMultiplier || 2) : 1;
  const billedSeconds = safeDuration * mult;

  wallet.remainingSeconds = Math.max(0, wallet.remainingSeconds - billedSeconds);
  wallet.totalUsedSeconds += billedSeconds;
  if (voiceTier === 'ULTRA_HUMAN_LIVE') {
    wallet.liveCallsCount += 1;
  } else {
    wallet.smartCallsCount += 1;
  }
  wallet.updatedAt = new Date().toISOString();
  st.wallets[tenantId] = wallet;
  persistState();
  return { wallet, billedSeconds };
}

export function listTenantCallLogs(tenantId: string, limit = 80): AiCallLog[] {
  const st = loadState();
  return st.logs.filter((l) => l.tenantId === tenantId).slice(0, limit);
}

export function appendOrUpdateCallLog(entry: AiCallLog): AiCallLog {
  const st = loadState();
  const idx = st.logs.findIndex((l) => l.id === entry.id);
  if (idx >= 0) {
    st.logs[idx] = entry;
  } else {
    st.logs.unshift(entry);
    if (st.logs.length > 600) st.logs.length = 600;
  }
  persistState();
  return entry;
}

export function getSuperAdminAiCallOverview(): {
  platformSettings: PlatformAiCallSettings;
  wallets: AiCallWalletRecord[];
  recentLogs: AiCallLog[];
  dedicatedNumbers: DedicatedNumberItem[];
  dedicatedNumberOrders: DedicatedNumberOrder[];
  totals: {
    totalCalls: number;
    totalBilledMinutes: number;
    confirmedOrdersCount: number;
    recoveredCartsCount: number;
    liveCallsCount: number;
    smartCallsCount: number;
    availableNumbersCount: number;
    assignedNumbersCount: number;
    pendingNumberOrdersCount: number;
  };
} {
  const st = loadState();
  const wallets = Object.values(st.wallets).sort((a, b) => b.totalUsedSeconds - a.totalUsedSeconds);
  const totalUsedSeconds = st.logs.reduce((acc, l) => acc + (l.billedSeconds || 0), 0);
  const confirmedOrdersCount = st.logs.filter((l) => l.outcome === 'CONFIRMED').length;
  const recoveredCartsCount = st.logs.filter((l) => l.outcome === 'RECOVERED').length;
  const liveCallsCount = st.logs.filter((l) => l.voiceTier === 'ULTRA_HUMAN_LIVE').length;
  const smartCallsCount = st.logs.filter((l) => l.voiceTier === 'SMART_LOW_COST').length;
  const availableNumbersCount = st.dedicatedNumbers.filter((n) => n.status === 'AVAILABLE').length;
  const assignedNumbersCount = st.dedicatedNumbers.filter((n) => n.status === 'ASSIGNED').length;
  const pendingNumberOrdersCount = st.dedicatedNumberOrders.filter((o) => o.status === 'PENDING_REVIEW').length;
  return {
    platformSettings: getMaskedPlatformSettings(),
    wallets,
    recentLogs: st.logs.slice(0, 120),
    dedicatedNumbers: st.dedicatedNumbers,
    dedicatedNumberOrders: st.dedicatedNumberOrders,
    totals: {
      totalCalls: st.logs.length,
      totalBilledMinutes: Math.round((totalUsedSeconds / 60) * 10) / 10,
      confirmedOrdersCount,
      recoveredCartsCount,
      liveCallsCount,
      smartCallsCount,
      availableNumbersCount,
      assignedNumbersCount,
      pendingNumberOrdersCount,
    },
  };
}

export function computeNextRetrySchedule(params: {
  attemptNumber: number;
  retryRule: AiCallRetryRule;
  fromDate?: Date;
}): {
  exhausted: boolean;
  nextRetryAt: string | null;
  nextRetryLabel: string;
  exhaustedAction?: AiCallExhaustedAction;
} {
  const rule = params.retryRule;
  const now = params.fromDate ?? new Date();
  const attempt = Math.max(1, params.attemptNumber);

  // Step 1: Immediate burst retries (e.g., burstAttempts = 2)
  if (attempt < rule.burstAttempts) {
    const nextMs = now.getTime() + Math.max(1, rule.burstGapMinutes) * 60_000;
    return {
      exhausted: false,
      nextRetryAt: new Date(nextMs).toISOString(),
      nextRetryLabel: `Burst retry #${attempt + 1} in ${rule.burstGapMinutes} min`,
    };
  }

  // Step 2: Delayed follow-up (+60m default)
  if (attempt === rule.burstAttempts) {
    const nextMs = now.getTime() + Math.max(10, rule.delayedFollowupMinutes) * 60_000;
    return {
      exhausted: false,
      nextRetryAt: new Date(nextMs).toISOString(),
      nextRetryLabel: `Follow-up call in ${rule.delayedFollowupMinutes} min`,
    };
  }

  // Step 3: Multi-day morning + afternoon schedule (e.g. 2x morning + 2x afternoon across 1-2 days)
  const slotsPerDay = Math.max(0, rule.morningSlots) + Math.max(0, rule.afternoonSlots);
  const totalMultiDaySlots = rule.multiDayEnabled ? slotsPerDay * Math.max(1, rule.multiDayWindowDays) : 0;
  const multiIdx = attempt - (rule.burstAttempts + 1); // 0-based index into multi-day slots

  if (rule.multiDayEnabled && multiIdx < totalMultiDaySlots && slotsPerDay > 0) {
    const dayOffset = Math.floor(multiIdx / slotsPerDay) + 1;
    const slotInDay = multiIdx % slotsPerDay;
    const isMorning = slotInDay < rule.morningSlots;
    const hourOffset = isMorning ? 10 + (slotInDay % 2) : 15 + ((slotInDay - rule.morningSlots) % 3);
    const targetDate = new Date(now.getTime() + dayOffset * 86_400_000);
    targetDate.setHours(hourOffset, isMorning ? 30 : 15, 0, 0);
    return {
      exhausted: false,
      nextRetryAt: targetDate.toISOString(),
      nextRetryLabel: `Day +${dayOffset} ${isMorning ? 'Morning' : 'Afternoon'} slot (#${slotInDay + 1})`,
    };
  }

  return {
    exhausted: true,
    nextRetryAt: null,
    nextRetryLabel: `All ${attempt} attempts exhausted -> ${rule.exhaustedAction}`,
    exhaustedAction: rule.exhaustedAction,
  };
}

function inferCustomerHonorific(customerName?: string): 'স্যার' | 'ম্যাডাম' {
  const lower = String(customerName || '').trim().toLowerCase();
  const femaleHints = [
    'fatima', 'fatema', 'ayesha', 'aisha', 'nusrat', 'farzana', 'tasnim', 'nadia',
    'sumaiya', 'sabina', 'sadia', 'tania', 'farhana', 'jannat', 'raisa', 'mim',
    'riya', 'mithila', 'mehreen', 'tabassum', 'akter', 'begum', 'khatun', 'sultana',
    'parvin', 'nasrin', 'humaira', 'anika', 'maliha', 'samira', 'suborna', 'laboni',
  ];
  if (femaleHints.some((h) => lower.includes(h))) return 'ম্যাডাম';
  return 'স্যার';
}

export function buildVoiceSystemPrompt(
  config: AiCallAgentConfigServer | AiCallAgentConfig,
  ctx: AiCallOrderContext,
): string {
  const isInbound = ctx.callDirection === 'INBOUND_CALLBACK';
  const honorific = inferCustomerHonorific(ctx.customerName);
  const grandTotal = Number(ctx.grandTotal ?? 0);
  const deliveryCharge = Math.max(0, Number(ctx.deliveryCharge ?? 0));
  const productPrice = Math.max(0, grandTotal - deliveryCharge);
  const addrLower = String(ctx.customerAddress || '').toLowerCase();
  const isInsideDhaka = addrLower.includes('dhaka') || addrLower.includes('ঢাকা');
  const deliveryAreaNote = isInsideDhaka ? 'ঢাকার ভেতরে ডেলিভারি চার্জ' : 'ঢাকার বাইরে ডেলিভারি চার্জ';
  const priceBreakdownNote =
    deliveryCharge > 0
      ? `Product price ৳${productPrice} + ${deliveryAreaNote} ৳${deliveryCharge} = Total payable ৳${grandTotal} (${ctx.paymentMethod || 'COD'}).`
      : `Total price ৳${grandTotal} with delivery charge included / free (কোনো আলাদা ডেলিভারি চার্জ নেই) (${ctx.paymentMethod || 'COD'}).`;

  const personaShort = (config.agentName || 'রাইসা').split('(')[0].trim();

  const modeGuidance: Record<AiCallMode, string> = {
    ORDER_CONFIRM: [
      `NATURAL PHONE CONVERSATION FLOW (SIMPLE, RELAXED, UNHURRIED):`,
      `- First (Greeting & Permission): Say a relaxed Salam, introduce yourself naturally like a real person ("আসসালামু আলাইকুম ${honorific}... আমি ${ctx.storeName} অনলাইন স্টোর থেকে ${personaShort} বলছি। আপনি সম্ভবত আমাদের এখানে একটা অর্ডার করেছিলেন, সেই ব্যাপারে কনফার্মেশনের জন্য কল দিয়েছিলাম। তো আমি কি এক মিনিট কথা বলতে পারি ${honorific}?"). Pause and wait for their answer before mentioning items or prices.`,
      `- Second (Order & Price Check — only after they say yes): Mention the ordered item(s) (${ctx.itemsSummary || 'selected product'}) simply and casually. Tell them ${deliveryCharge > 0 ? `দাম ${productPrice} টাকা আর ${deliveryAreaNote} ${deliveryCharge} টাকা, সব মিলিয়ে ${grandTotal} টাকা` : `মোট ${grandTotal} টাকা, আলাদা কোনো ডেলিভারি চার্জ নেই`}, and ask gently if you should confirm it ("তাহলে ${honorific}, অর্ডারটা কি কনফার্ম করে দেব?"). Wait for their yes.`,
      `- Third (Address Check & Optional Alt Phone — after they agree): Read back their address ("${ctx.customerAddress || 'ঠিকানা দেওয়া নেই'}"). If House, Road, Flat, or nearby landmark is missing, simply explain that having the house or road number helps the rider deliver smoothly, and ask them to share it. If they give a fuller address, repeat it softly and save it via updatedAddress / update_customer_details. Ask if this phone number stays active and mention they can share an alternate number if they want (do not read digits aloud).`,
      `- Fourth (Confirm & Casual Goodbye): Call update_order_outcome(outcome='CONFIRMED', ...) with any updatedAddress/alternatePhone, casually mention delivery usually takes 24 to 48 hours and the rider calls first, and end with a warm Salam.`,
    ].join('\n'),
    INCOMPLETE_RECOVERY: `Start with a relaxed Salam and ask if they have a minute to talk first. Once they say yes, gently ask if they had any issue completing checkout (${ctx.itemsSummary || 'cart items'}, around ${grandTotal} টাকা), and offer up to ${config.allowedDiscountPercent}% discount only if they hesitate on price.`,
    MARKETING_REORDER: `Start with a polite relaxed Salam and ask for a minute first. Check in warmly on their previous order from "${ctx.storeName}", share current offers only if interested, or call schedule_callback if they ask to call back later.`,
    SUPPORT_COMPLAINT: `Listen calmly and empathetically to any delivery, courier tracking, or product issue, help clearly using store facts below, and log resolution notes.`,
  };

  const activeVoice = (VALID_AI_VOICE_NAMES.includes(config.voiceName) ? config.voiceName : 'Kore') as AiVoiceName;
  const voiceBlueprint = VOICE_CHARACTER_BLUEPRINTS[activeVoice];

  const langRule =
    config.language === 'EN'
      ? 'Speak relaxed, everyday conversational English like a friendly real person on a casual phone call—never formal or scripted.'
      : config.language === 'BN'
        ? 'Speak relaxed, natural, everyday spoken Dhaka Bangla (সহজ মুখের বাংলা). Sound slightly unhurried and friendly—NEVER poetic, bookish, or TV-commercial style.'
        : 'Speak relaxed, natural, everyday spoken Dhaka Bangla mixed gently with common e-commerce words (অর্ডার, ডেলিভারি, কনফার্ম, ডেলিভারি চার্জ, অল্টারনেট নাম্বার). Sound like a normal Bangladeshi customer service person chatting casually—never scripted, rhythmic, or announcer-like.';

  const inboundBlock = isInbound
    ? `INBOUND CUSTOMER CALLBACK: Customer just called "${ctx.storeName}" back on ${ctx.callerIdNumber || 'store hotline'}. Greet warmly, ask how you can help, and answer simply using order & FAQ facts below.`
    : modeGuidance[ctx.mode];

  return [
    `You are ${personaShort}, a real, calm, everyday customer care agent calling from "${ctx.storeName}".`,
    voiceBlueprint.personaDirection,
    langRule,
    `HOW REAL BANGLADESHI PEOPLE TALK ON THIS CALL:`,
    `- Always address the customer respectfully as "${honorific}" ("স্যার" or "ম্যাডাম")—never use "ভাইয়া", "ভাই", "আপু", or "বোন".`,
    `- Keep each reply short (1-2 simple, casual sentences) with a natural, slightly unhurried human pace—never recite paragraphs.`,
    `- STRICTLY FORBIDDEN AD-COPY / POETIC WORDS: NEVER use dramatic, bookish, or marketing phrases like "সুদক্ষ কারিগর", "নিপুণ ছোঁয়া", "দীর্ঘস্থায়ী", "সেরা ফিনিশিং", "নিজস্ব তত্ত্বাবধানে", "অর্গানিক ও প্রিমিয়াম", "গুণগত মানের নিশ্চয়তা", or "সাম্প্রতিক অর্ডারটি". Speak simply like regular people in Dhaka ("ভালো কটনের প্রোডাক্ট স্যার", "আমাদের স্টোর থেকেই পাঠানো হয়", "জ্বী স্যার ভালো মানের").`,
    `- Actually listen to what the customer says—especially questions about fabric/quality/origin, corrections, or negations like "না" / "কনফার্ম করিনি" / "অর্ডার দেইনি" / "ব্যস্ত আছি". If they interrupt or say no, acknowledge naturally first ("আচ্ছা ঠিক আছে ${honorific}..." or "দুঃখিত ${honorific}...") and answer directly without pushing.`,
    `- Whenever the customer gives a clearer delivery address or alternate phone number, save it right away using updatedAddress / alternatePhone (or update_customer_details).`,
    `- Only trigger CONFIRMED after the customer clearly says yes.`,
    inboundBlock,
    `Customer: ${ctx.customerName || 'Valued Customer'} (${ctx.customerPhone}).`,
    ctx.customerAddress ? `Saved Address: ${ctx.customerAddress}.` : 'Saved Address: Not provided yet (ask politely before confirming).',
    `Order Context: ${ctx.orderNumber ? `${ctx.orderNumber} · ` : ''}${ctx.itemsSummary || 'Store items'} · ${priceBreakdownNote}`,
    ctx.customNote ? `Note: ${ctx.customNote}` : '',
    config.storeFaqNotes ? `Store Policy & FAQ: ${config.storeFaqNotes}` : '',
    config.systemPromptOverride ? `Custom Store Instruction: ${config.systemPromptOverride}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildVoiceToolDeclarations(allowedDiscountPercent: number): FunctionDeclaration[] {
  return [
    {
      name: 'update_customer_details',
      description: 'Save updated/clarified delivery address or alternate contact phone number given by the customer during the call.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          updatedAddress: {
            type: Type.STRING,
            description: 'Full clarified delivery address (house, road, area, thana, district) provided by customer.',
          },
          alternatePhone: {
            type: Type.STRING,
            description: 'Optional alternate Bangladeshi mobile number provided by customer.',
          },
        },
      },
    },
    {
      name: 'update_order_outcome',
      description: 'Update the customer order or cart recovery outcome ONLY after the customer explicitly agrees to confirm, hold, or cancel.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          outcome: {
            type: Type.STRING,
            description: 'One of CONFIRMED, HOLD, CANCELLED, RECOVERED, COMPLETED',
          },
          updatedAddress: {
            type: Type.STRING,
            description: 'Optional updated full delivery address if customer clarified or changed it.',
          },
          alternatePhone: {
            type: Type.STRING,
            description: 'Optional alternate phone number if customer provided one.',
          },
          summary: {
            type: Type.STRING,
            description: 'Short 1-sentence summary of the customer decision and confirmed address/note.',
          },
        },
        required: ['outcome', 'summary'],
      },
    },
    {
      name: 'schedule_callback',
      description: 'Schedule a future follow-up callback when customer asks to call back later or in 3-5 days.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          daysFromNow: {
            type: Type.NUMBER,
            description: 'Number of days from today to call back (1 to 30).',
          },
          note: {
            type: Type.STRING,
            description: 'Reason for callback.',
          },
        },
        required: ['daysFromNow', 'note'],
      },
    },
    {
      name: 'apply_cart_recovery_offer',
      description: `Apply a courtesy discount (0 to ${allowedDiscountPercent}%) to recover an abandoned checkout or hesitant buyer.`,
      parameters: {
        type: Type.OBJECT,
        properties: {
          discountPercent: {
            type: Type.NUMBER,
            description: `Discount percent up to ${allowedDiscountPercent}.`,
          },
          reason: {
            type: Type.STRING,
            description: 'Why discount was offered.',
          },
        },
        required: ['discountPercent'],
      },
    },
  ];
}

export function issueWsTicket(params: {
  tenantId: string;
  actorUid: string;
  orderContext: AiCallOrderContext;
}): WsTicketRecord {
  // Prune expired tickets first
  const now = Date.now();
  for (const [k, v] of wsTicketStore.entries()) {
    if (v.expiresAtMs <= now) wsTicketStore.delete(k);
  }
  const nonce = randomBytes(16).toString('hex');
  const sig = createHmac('sha256', ticketHmacSecret)
    .update(`${params.tenantId}:${params.actorUid}:${nonce}`)
    .digest('hex')
    .slice(0, 24);
  const ticket = `${nonce}.${sig}`;
  const resolved = resolveEffectiveConfigForAgent(params.tenantId, params.orderContext.agentId);
  const voiceOverride =
    params.orderContext.voiceName && VALID_AI_VOICE_NAMES.includes(params.orderContext.voiceName)
      ? params.orderContext.voiceName
      : undefined;
  const effectiveConfig = applyVoiceOverride(resolved.config, voiceOverride);
  const rec: WsTicketRecord = {
    ticket,
    tenantId: params.tenantId,
    actorUid: params.actorUid,
    config: effectiveConfig,
    orderContext: {
      ...params.orderContext,
      agentId: params.orderContext.agentId || resolved.agent?.id,
      agentName: params.orderContext.agentName || resolved.agent?.name,
      voiceName: effectiveConfig.voiceName,
    },
    expiresAtMs: now + 90_000,
  };
  wsTicketStore.set(ticket, rec);
  return rec;
}

export function consumeWsTicket(ticket: string): WsTicketRecord | null {
  const clean = String(ticket || '').trim();
  if (!clean || !clean.includes('.')) return null;
  const rec = wsTicketStore.get(clean);
  if (!rec) return null;
  wsTicketStore.delete(clean);
  if (rec.expiresAtMs <= Date.now()) return null;
  const [nonce, sig] = clean.split('.');
  const expectedSig = createHmac('sha256', ticketHmacSecret)
    .update(`${rec.tenantId}:${rec.actorUid}:${nonce}`)
    .digest('hex')
    .slice(0, 24);
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  } catch {
    return null;
  }
  return rec;
}

function pcmToWavBase64(pcmBase64: string, sampleRate = 24000): string {
  const raw = Buffer.from(pcmBase64, 'base64');
  // If already a WAV RIFF header, return as-is
  if (raw.length >= 12 && raw.subarray(0, 4).toString('ascii') === 'RIFF') {
    return pcmBase64;
  }
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + raw.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(raw.length, 40);
  return Buffer.concat([header, raw]).toString('base64');
}

export async function runSmartVoiceTurn(params: {
  tenantId: string;
  orderContext: AiCallOrderContext;
  history: AiCallTranscriptLine[];
  userText: string;
  customerAudioWavBase64?: string;
  synthesizeAudio: boolean;
}): Promise<{
  replyText: string;
  customerTranscript: string | null;
  suggestedOutcome: AiCallOutcome | null;
  discountAppliedPercent: number;
  callbackDays: number | null;
  updatedAddress: string | null;
  alternatePhone: string | null;
  summary: string;
  audioWavBase64: string | null;
  voiceProviderUsed: AiVoiceProvider;
  billedSeconds: number;
  wallet: AiCallWalletRecord;
}> {
  const clients = getGeminiApiClients();
  if (!clients) {
    throw new Error('Server GEMINI_API_KEY is missing. Configure GEMINI_API_KEY in server environment.');
  }
  const resolved = resolveEffectiveConfigForAgent(params.tenantId, params.orderContext.agentId);
  const voiceOverride =
    params.orderContext.voiceName && VALID_AI_VOICE_NAMES.includes(params.orderContext.voiceName)
      ? params.orderContext.voiceName
      : undefined;
  const config = applyVoiceOverride(resolved.config, voiceOverride);
  const wallet = getOrCreateTenantWallet(params.tenantId);
  if (wallet.remainingSeconds <= 0) {
    throw new Error('Call minute balance is 0. Please purchase a minute pack or grant trial minutes.');
  }

  const systemPrompt = buildVoiceSystemPrompt(config, params.orderContext);
  const conversationText = params.history
    .slice(-12)
    .map((h) => `${h.role}: ${h.text}`)
    .join('\n');

  const personaShort = (config.agentName || 'রাইসা').split('(')[0].trim();
  const honorific = inferCustomerHonorific(params.orderContext.customerName);
  const cleanAudio =
    typeof params.customerAudioWavBase64 === 'string' && params.customerAudioWavBase64.length >= 256
      ? params.customerAudioWavBase64
      : '';
  const isStartCall = !cleanAudio && params.userText.trim() === 'START_CALL';

  const promptText = isStartCall
    ? `Call just connected with ${params.orderContext.customerName}. Execute ONLY STAGE 1 in relaxed, casual Dhaka spoken Bangla (NO ad-copy words): Say "আসসালামু আলাইকুম ${honorific}। আমি ${params.orderContext.storeName} অনলাইন স্টোর থেকে ${personaShort} বলছি। আপনি সম্ভবত আমাদের এখানে একটা অর্ডার করেছিলেন, সেই ব্যাপারে কনফার্মেশনের জন্য কল দিয়েছিলাম। তো আমি কি এক মিনিট কথা বলতে পারি ${honorific}?" Do NOT mention product name, price, delivery fee, or address yet. Return suggestedOutcome="NONE".`
    : cleanAudio
      ? [
          conversationText ? `Recent Call Transcript:\n${conversationText}` : '',
          'Listen carefully to the attached customer Bangla/English voice audio clip. Transcribe what the customer said accurately into customerTranscript (Bangla script where spoken in Bangla), then respond in character with 1-2 short, relaxed everyday Dhaka Bangla sentences (zero poetic/marketing phrasing). Answer any question directly. Capture updatedAddress if customer clarified/updated address, and alternatePhone if provided.',
        ]
          .filter(Boolean)
          .join('\n\n')
      : [
          conversationText ? `Recent Call Transcript:\n${conversationText}` : '',
          `Customer just said: ${params.userText}`,
          'Respond in character with 1-2 short, relaxed everyday Dhaka Bangla sentences (zero poetic/marketing phrasing). Answer questions directly if customer interrupted or asked something. Capture updatedAddress if customer corrected/clarified address, and alternatePhone if customer gave an alternate number.',
        ]
          .filter(Boolean)
          .join('\n\n');

  const modelContents = cleanAudio
    ? {
        parts: [
          {
            inlineData: {
              mimeType: 'audio/wav',
              data: cleanAudio,
            },
          },
          { text: promptText },
        ],
      }
    : promptText;

  const smartRequestConfig = {
    systemInstruction: systemPrompt,
    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        customerTranscript: {
          type: Type.STRING,
          description: 'Exact Bangla/English words heard in the attached customer audio, or empty string if text-only.',
        },
        replyText: { type: Type.STRING, description: 'Calm natural Dhaka Bangla phone reply (1-2 short gentle sentences).' },
        suggestedOutcome: {
          type: Type.STRING,
          description: 'NONE, CONFIRMED, HOLD, CANCELLED, RECOVERED, CALLBACK_SCHEDULED, or COMPLETED',
        },
        discountAppliedPercent: {
          type: Type.NUMBER,
          description: '0 unless offering recovery discount up to allowed limit',
        },
        callbackDays: {
          type: Type.NUMBER,
          description: '0 unless customer requested callback in N days',
        },
        updatedAddress: {
          type: Type.STRING,
          description: 'Empty string unless customer clarified or gave a new delivery address in this call',
        },
        alternatePhone: {
          type: Type.STRING,
          description: 'Empty string unless customer provided an alternate phone number',
        },
        summary: {
          type: Type.STRING,
          description: 'Brief call note for order history',
        },
      },
      required: ['replyText', 'suggestedOutcome', 'summary'],
    },
  };

  let textResp;
  try {
    textResp = await clients.ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: modelContents,
      config: smartRequestConfig,
    });
  } catch (primaryErr) {
    const errMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    if (errMsg.includes('503') || errMsg.includes('UNAVAILABLE') || errMsg.includes('demand') || errMsg.includes('400')) {
      textResp = await clients.ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: modelContents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: smartRequestConfig.responseSchema,
        },
      });
    } else {
      throw primaryErr;
    }
  }

  const parsed = {
    customerTranscript: '',
    replyText: `আসসালামু আলাইকুম ${honorific}। আমি ${params.orderContext.storeName} অনলাইন ই-কমার্স স্টোর থেকে ${personaShort} বলছি। আপনি কিছুক্ষণ আগে আমাদের স্টোরে একটি অর্ডার করেছিলেন—সেই বিষয়ে কথা বলার জন্য কল দিয়েছিলাম, আপনার কি এক মিনিট সময় হবে ${honorific}?`,
    suggestedOutcome: 'NONE',
    discountAppliedPercent: 0,
    callbackDays: 0,
    updatedAddress: '',
    alternatePhone: '',
    summary: 'Voice call turn processed.',
  };
  try {
    const rawJson = JSON.parse(textResp.text || '{}') as Partial<typeof parsed>;
    if (typeof rawJson.customerTranscript === 'string' && rawJson.customerTranscript.trim()) {
      parsed.customerTranscript = rawJson.customerTranscript.trim().slice(0, 400);
    }
    if (typeof rawJson.replyText === 'string' && rawJson.replyText.trim()) {
      parsed.replyText = rawJson.replyText.trim();
    }
    if (typeof rawJson.suggestedOutcome === 'string') {
      parsed.suggestedOutcome = rawJson.suggestedOutcome.trim().toUpperCase();
    }
    if (typeof rawJson.discountAppliedPercent === 'number') {
      parsed.discountAppliedPercent = Math.min(config.allowedDiscountPercent, Math.max(0, rawJson.discountAppliedPercent));
    }
    if (typeof rawJson.callbackDays === 'number' && rawJson.callbackDays > 0) {
      parsed.callbackDays = clampInt(rawJson.callbackDays, 1, 30);
    }
    if (typeof rawJson.updatedAddress === 'string' && rawJson.updatedAddress.trim().length >= 5) {
      parsed.updatedAddress = rawJson.updatedAddress.trim().slice(0, 220);
    }
    if (typeof rawJson.alternatePhone === 'string' && rawJson.alternatePhone.replace(/\D/g, '').length >= 7) {
      parsed.alternatePhone = rawJson.alternatePhone.trim().slice(0, 24);
    }
    if (typeof rawJson.summary === 'string' && rawJson.summary.trim()) {
      parsed.summary = rawJson.summary.trim().slice(0, 240);
    }
  } catch {
    if (textResp.text?.trim()) {
      parsed.replyText = textResp.text.trim().slice(0, 350);
    }
  }

  let audioWavBase64: string | null = null;
  let voiceProviderUsed: AiVoiceProvider = 'GEMINI';
  if (params.synthesizeAudio && parsed.replyText) {
    const voiceForTts = (config.voiceName || 'Kore') as AiVoiceName;
    const platformSettings = getMaskedPlatformSettings();

    // 1. If Super Admin activated Azure Neural (bn-BD) and credentials are configured, synthesize via Azure first
    if (platformSettings.activeVoiceProvider === 'AZURE_BN_BD' && platformSettings.azureSpeechConfigured) {
      try {
        const azResult = await synthesizeWithAzureNeural({
          text: parsed.replyText,
          voiceName: voiceForTts,
          femaleVoice: platformSettings.azureFemaleVoice,
          maleVoice: platformSettings.azureMaleVoice,
        });
        audioWavBase64 = azResult.audioWavBase64;
        voiceProviderUsed = 'AZURE_BN_BD';
      } catch (azErr) {
        console.warn('Azure Neural bn-BD fallback to Gemini TTS:', azErr instanceof Error ? azErr.message.slice(0, 140) : azErr);
      }
    }

    // 2. Exact same Voice Studio TTS pipeline (gemini-3.8-flash-lite-tts -> gemini-3.8-flash-tts)
    if (!audioWavBase64) {
      const voiceBlueprint = VOICE_CHARACTER_BLUEPRINTS[voiceForTts] || VOICE_CHARACTER_BLUEPRINTS.Kore;
      const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
      for (const ttsModel of ttsModels) {
        try {
          const ttsResp = await clients.ttsAi.models.generateContent({
            model: ttsModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: parsed.replyText,
                    speechMetadata: {
                      style: voiceBlueprint.ttsStyle,
                    },
                  } as Record<string, unknown>,
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: voiceBlueprint.liveVoiceName,
                  },
                },
              },
            },
          });
          const inlineData = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (inlineData) {
            audioWavBase64 = pcmToWavBase64(inlineData, 24000);
            voiceProviderUsed = 'GEMINI';
            break;
          }
        } catch (ttsErr) {
          console.warn(`${ttsModel} fallback:`, ttsErr instanceof Error ? ttsErr.message.slice(0, 140) : ttsErr);
        }
      }
    }

    // 3. Resilient fallback via Live Audio one-shot if unary TTS quota hits daily limit
    if (!audioWavBase64) {
      audioWavBase64 = await synthesizePreviewViaLiveAudio(clients.liveAi, voiceForTts, parsed.replyText);
      if (audioWavBase64) {
        voiceProviderUsed = 'GEMINI';
      }
    }
  }

  const validOutcomes = new Set<string>([
    'CONFIRMED',
    'HOLD',
    'CANCELLED',
    'RECOVERED',
    'CALLBACK_SCHEDULED',
    'COMPLETED',
  ]);
  const suggestedOutcome = validOutcomes.has(parsed.suggestedOutcome)
    ? (parsed.suggestedOutcome as AiCallOutcome)
    : null;

  const billing = deductCallSeconds(params.tenantId, 8, 'SMART_LOW_COST');

  return {
    replyText: parsed.replyText,
    customerTranscript: parsed.customerTranscript || null,
    suggestedOutcome,
    discountAppliedPercent: parsed.discountAppliedPercent,
    callbackDays: parsed.callbackDays > 0 ? parsed.callbackDays : null,
    updatedAddress: parsed.updatedAddress || null,
    alternatePhone: parsed.alternatePhone || null,
    summary: parsed.summary,
    audioWavBase64,
    voiceProviderUsed,
    billedSeconds: billing.billedSeconds,
    wallet: billing.wallet,
  };
}

export async function openGeminiLiveVoiceBridge(params: {
  ticketRecord: WsTicketRecord;
  onAudioOutput: (base64Pcm24k: string) => void;
  onTranscript: (role: 'AI' | 'CUSTOMER', text: string) => void;
  onInterrupted: () => void;
  onTurnComplete?: () => void;
  onInteractionStatus?: (inProgress: boolean) => void;
  onToolAction: (action: {
    type: 'OUTCOME' | 'CALLBACK' | 'DISCOUNT' | 'DETAILS';
    outcome?: AiCallOutcome;
    summary?: string;
    callbackDays?: number;
    discountPercent?: number;
    updatedAddress?: string;
    alternatePhone?: string;
  }) => Promise<Record<string, unknown>>;
  onError: (msg: string) => void;
  onClose: () => void;
}): Promise<{
  sendAudioChunk: (base64Pcm16k: string) => void;
  sendTextPrompt: (text: string) => void;
  close: () => void;
}> {
  const clients = getGeminiApiClients();
  if (!clients) {
    throw new Error('GEMINI_API_KEY is not configured on the backend server.');
  }
  const { config, orderContext } = params.ticketRecord;
  const activeVoice = (VALID_AI_VOICE_NAMES.includes(config.voiceName) ? config.voiceName : 'Kore') as AiVoiceName;
  const resolvedLiveVoice = resolveLiveVoiceForSlot(activeVoice);
  const systemInstruction = buildVoiceSystemPrompt(config, orderContext);
  const functionDeclarations = buildVoiceToolDeclarations(config.allowedDiscountPercent);

  let closed = false;
  const baseLiveConfig = {
    responseModalities: [Modality.AUDIO],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: resolvedLiveVoice,
        },
      },
    },
    contextWindowCompression: {
      slidingWindow: {},
    },
    systemInstruction,
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    tools: [{ functionDeclarations }],
  };

  const liveCallbacks = {
    onmessage: async (message: {
      serverContent?: {
        interrupted?: boolean;
        turnComplete?: boolean;
        interactionStatus?: InteractionStatus | string;
        inputTranscription?: { text?: string };
        outputTranscription?: { text?: string };
        modelTurn?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] };
      };
      toolCall?: { functionCalls?: { id?: string; name?: string; args?: Record<string, unknown> }[] };
    }) => {
      if (closed) return;
      const sc = message.serverContent;
      if (sc?.interactionStatus) {
        params.onInteractionStatus?.(sc.interactionStatus === InteractionStatus.IN_PROGRESS);
      }
      if (sc?.interrupted) {
        params.onInterrupted();
      }
      if (sc?.inputTranscription?.text) {
        params.onTranscript('CUSTOMER', sc.inputTranscription.text);
      }
      if (sc?.outputTranscription?.text) {
        params.onTranscript('AI', sc.outputTranscription.text);
      }
      const parts = sc?.modelTurn?.parts ?? [];
      for (const p of parts) {
        if (p.inlineData?.data && (!p.inlineData.mimeType || p.inlineData.mimeType.startsWith('audio/'))) {
          params.onAudioOutput(p.inlineData.data);
        }
      }
      if (sc?.turnComplete) {
        params.onTurnComplete?.();
      }
      if (message.toolCall?.functionCalls?.length) {
        const functionResponses: { id?: string; name: string; response: Record<string, unknown> }[] = [];
        for (const fc of message.toolCall.functionCalls) {
          const args = (fc.args ?? {}) as Record<string, unknown>;
          const fcName = fc.name || '';
          if (fcName === 'update_customer_details') {
            const updatedAddress =
              typeof args['updatedAddress'] === 'string' && args['updatedAddress'].trim().length >= 5
                ? args['updatedAddress'].trim().slice(0, 220)
                : undefined;
            const alternatePhone =
              typeof args['alternatePhone'] === 'string' && args['alternatePhone'].replace(/\D/g, '').length >= 7
                ? args['alternatePhone'].trim().slice(0, 24)
                : undefined;
            const resObj = await params.onToolAction({
              type: 'DETAILS',
              updatedAddress,
              alternatePhone,
              summary: updatedAddress ? `Address updated: ${updatedAddress}` : `Alt phone saved: ${alternatePhone}`,
            });
            functionResponses.push({ id: fc.id, name: fcName, response: resObj });
          } else if (fcName === 'update_order_outcome') {
            const rawOut = String(args['outcome'] || 'COMPLETED').toUpperCase();
            const allowed = new Set(['CONFIRMED', 'HOLD', 'CANCELLED', 'RECOVERED', 'COMPLETED']);
            const outcome = (allowed.has(rawOut) ? rawOut : 'COMPLETED') as AiCallOutcome;
            const summary = String(args['summary'] || 'AI Live Call updated order outcome').slice(0, 240);
            const updatedAddress =
              typeof args['updatedAddress'] === 'string' && args['updatedAddress'].trim().length >= 5
                ? args['updatedAddress'].trim().slice(0, 220)
                : undefined;
            const alternatePhone =
              typeof args['alternatePhone'] === 'string' && args['alternatePhone'].replace(/\D/g, '').length >= 7
                ? args['alternatePhone'].trim().slice(0, 24)
                : undefined;
            const resObj = await params.onToolAction({
              type: 'OUTCOME',
              outcome,
              summary,
              updatedAddress,
              alternatePhone,
            });
            functionResponses.push({ id: fc.id, name: fcName, response: resObj });
          } else if (fcName === 'schedule_callback') {
            const days = clampInt(Number(args['daysFromNow'] ?? 5), 1, 30);
            const summary = String(args['note'] || `Callback scheduled in ${days} days`).slice(0, 240);
            const resObj = await params.onToolAction({
              type: 'CALLBACK',
              outcome: 'CALLBACK_SCHEDULED',
              callbackDays: days,
              summary,
            });
            functionResponses.push({ id: fc.id, name: fcName, response: resObj });
          } else if (fcName === 'apply_cart_recovery_offer') {
            const pct = Math.min(config.allowedDiscountPercent, Math.max(0, Number(args['discountPercent'] ?? 0)));
            const summary = String(args['reason'] || `Applied ${pct}% recovery offer`).slice(0, 240);
            const resObj = await params.onToolAction({
              type: 'DISCOUNT',
              discountPercent: pct,
              summary,
            });
            functionResponses.push({ id: fc.id, name: fcName, response: resObj });
          }
        }
        if (functionResponses.length > 0) {
          session.sendToolResponse({ functionResponses });
        }
      }
    },
    onerror: (err: { message?: string }) => {
      if (!closed) {
        console.warn('[ai-call-live] Gemini Live error:', err?.message || err);
        params.onError(err?.message || 'Gemini Live connection error.');
      }
    },
    onclose: (ev?: { code?: number; reason?: string }) => {
      if (!closed) {
        closed = true;
        console.warn('[ai-call-live] Gemini Live closed:', {
          code: ev?.code,
          reason: ev?.reason,
        });
        params.onClose();
      }
    },
  };

  // Connect with flagship gemini-4-live in fast native conversational voice mode (no thinkingConfig)
  // so speech cadence stays relaxed, human, and free of poetic ad-copy monologues.
  let session!: Awaited<ReturnType<typeof clients.liveAi.live.connect>>;
  try {
    session = await clients.liveAi.live.connect({
      model: 'gemini-4-live',
      config: baseLiveConfig,
      callbacks: liveCallbacks,
    });
  } catch (primaryErr) {
    console.warn(
      'gemini-4-live connect fallback to gemini-3.8-live:',
      primaryErr instanceof Error ? primaryErr.message.slice(0, 140) : primaryErr,
    );
    session = await clients.liveAi.live.connect({
      model: 'gemini-3.8-live',
      config: baseLiveConfig,
      callbacks: liveCallbacks,
    });
  }

  // Stage-1 Opening: Relaxed everyday Dhaka Salam + ask 1 minute permission ONLY
  const isInbound = orderContext.callDirection === 'INBOUND_CALLBACK';
  const honorific = inferCustomerHonorific(orderContext.customerName);
  const personaShort = (config.agentName || 'রাইসা').split('(')[0].trim();
  const openingPrompt = isInbound
    ? `Customer (${orderContext.customerName}) just called "${orderContext.storeName}" back on your store hotline. Speaking naturally in relaxed Dhaka Bangla as ${personaShort}, greet them with Salam and gently ask how you can help ("${honorific}, কীভাবে সাহায্য করতে পারি?").`
    : `Your phone call with ${orderContext.customerName} just picked up. Speaking casually and naturally like a normal Bangladeshi customer service person (${personaShort} from "${orderContext.storeName}"), say something relaxed like: "আসসালামু আলাইকুম ${honorific}... আমি ${orderContext.storeName} অনলাইন স্টোর থেকে ${personaShort} বলছি। আপনি সম্ভবত আমাদের এখানে একটা অর্ডার করেছিলেন, সেই ব্যাপারে কনফার্মেশনের জন্য কল দিয়েছিলাম। তো আমি কি এক মিনিট কথা বলতে পারি ${honorific}?" Stop there without mentioning item names, prices, or addresses yet, and wait naturally for their reply.`;

  session.sendClientContent({
    turns: [
      {
        role: 'user',
        parts: [{ text: openingPrompt }],
      },
    ],
    turnComplete: true,
  });

  return {
    sendAudioChunk: (base64Pcm16k: string) => {
      if (closed || !base64Pcm16k) return;
      session.sendRealtimeInput({
        audio: {
          data: base64Pcm16k,
          mimeType: 'audio/pcm;rate=16000',
        },
      });
    },
    sendTextPrompt: (text: string) => {
      if (closed || !text.trim()) return;
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: text.trim() }] }],
        turnComplete: true,
      });
    },
    close: () => {
      if (closed) return;
      closed = true;
      try {
        session.close();
      } catch {
        // Ignore already-closed live session
      }
    },
  };
}

const voicePreviewCache = new Map<string, { audioWavBase64: string; sampleText: string }>();

async function synthesizePreviewViaLiveAudio(
  liveAi: GoogleGenAI,
  voiceName: AiVoiceName,
  sampleText: string,
): Promise<string | null> {
  const resolvedLiveVoice = resolveLiveVoiceForSlot(voiceName);
  return new Promise((resolve) => {
    const pcmChunks: Buffer[] = [];
    let settled = false;
    let sessionRef: { close: () => void } | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      try {
        sessionRef?.close();
      } catch {
        // Ignore close errors
      }
      if (pcmChunks.length === 0) {
        resolve(null);
        return;
      }
      const combined = Buffer.concat(pcmChunks);
      resolve(pcmToWavBase64(combined.toString('base64'), 24000));
    };

    const timeoutHandle = setTimeout(() => finish(), 14_000);

    const blueprint = VOICE_CHARACTER_BLUEPRINTS[voiceName] || VOICE_CHARACTER_BLUEPRINTS.Kore;
    liveAi.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: resolvedLiveVoice },
            },
          },
          systemInstruction: `You are a warm, soft-spoken Bangladeshi online store representative. ${blueprint.personaDirection} Deliver the line naturally with gentle human warmth and unhurried Dhaka Bangla phone cadence.`,
        },
        callbacks: {
          onmessage: (msg) => {
            if (settled) return;
            const parts = msg.serverContent?.modelTurn?.parts ?? [];
            for (const p of parts) {
              if (p.inlineData?.data && (!p.inlineData.mimeType || p.inlineData.mimeType.startsWith('audio/'))) {
                pcmChunks.push(Buffer.from(p.inlineData.data, 'base64'));
              }
            }
            if (msg.serverContent?.turnComplete && pcmChunks.length > 0) {
              finish();
            }
          },
          onerror: () => finish(),
          onclose: () => finish(),
        },
      })
      .then((session) => {
        sessionRef = session;
        if (settled) {
          session.close();
          return;
        }
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: `Speak this naturally like a friendly phone call: "${sampleText}"` }] }],
          turnComplete: true,
        });
      })
      .catch(() => finish());
  });
}

export async function synthesizeVoicePreview(params: {
  voiceName: AiVoiceName;
  storeName?: string;
}): Promise<{ voiceName: AiVoiceName; sampleText: string; audioWavBase64: string; provider: AiVoiceProvider }> {
  const voiceName = VALID_AI_VOICE_NAMES.includes(params.voiceName) ? params.voiceName : 'Kore';
  const isMale = voiceName === 'Puck' || voiceName === 'Charon' || voiceName === 'Orus' || voiceName === 'Fenrir';
  const personaByVoice: Record<AiVoiceName, string> = {
    Kore: 'রাইসা',
    Zephyr: 'নাদিয়া',
    Aoede: 'তাসনিম',
    Leda: 'ফারজানা',
    Puck: 'তানভীর',
    Charon: 'আরাফাত',
    Orus: 'রাফি',
    Fenrir: 'ইমরান',
  };
  const persona = personaByVoice[voiceName];
  // Warm, relaxed colloquial Dhaka Bangla greeting matching natural v2 Voice Studio timbre
  const sampleText = `হ্যালো, আসসালামু আলাইকুম... কেমন আছেন? আমি ${persona} বলছি আপনার অনলাইন স্টোর থেকে। একটু আগে যে অর্ডারটা দিলেন, ওটা কনফার্ম করার জন্য কল দিলাম—ঠিকানাটা কি ঠিক আছে?`;

  const platformSettings = getMaskedPlatformSettings();
  const useAzure =
    platformSettings.activeVoiceProvider === 'AZURE_BN_BD' && Boolean(platformSettings.azureSpeechConfigured);
  const azureVoiceId = isMale ? platformSettings.azureMaleVoice : platformSettings.azureFemaleVoice;
  const cacheKey = useAzure ? `az_v1_${voiceName}_${azureVoiceId}` : `v2_${voiceName}`;

  // 1. Check in-memory cache first
  const memCached = voicePreviewCache.get(cacheKey);
  if (memCached) {
    return {
      voiceName,
      sampleText: memCached.sampleText,
      audioWavBase64: memCached.audioWavBase64,
      provider: useAzure ? 'AZURE_BN_BD' : 'GEMINI',
    };
  }

  // 2. Check persistent disk cache so previews respond instantaneously across restarts
  const diskFile = join(VOICE_PREVIEW_DIR, `${cacheKey}.wav`);
  try {
    if (existsSync(diskFile)) {
      const wavBuf = readFileSync(diskFile);
      if (wavBuf.length > 1024) {
        const audioWavBase64 = wavBuf.toString('base64');
        voicePreviewCache.set(cacheKey, { audioWavBase64, sampleText });
        return { voiceName, sampleText, audioWavBase64, provider: useAzure ? 'AZURE_BN_BD' : 'GEMINI' };
      }
    }
  } catch {
    // Proceed to synthesize cleanly if disk cache cannot be read
  }

  // 2b. If Super Admin activated Azure Neural (bn-BD), synthesize via Azure first
  let lastError: unknown = null;
  if (useAzure) {
    try {
      const azRes = await synthesizeWithAzureNeural({
        text: sampleText,
        voiceName,
        femaleVoice: platformSettings.azureFemaleVoice,
        maleVoice: platformSettings.azureMaleVoice,
      });
      voicePreviewCache.set(cacheKey, { audioWavBase64: azRes.audioWavBase64, sampleText });
      try {
        mkdirSync(VOICE_PREVIEW_DIR, { recursive: true });
        writeFileSync(diskFile, Buffer.from(azRes.audioWavBase64, 'base64'));
      } catch {
        // Non-blocking
      }
      return { voiceName, sampleText, audioWavBase64: azRes.audioWavBase64, provider: 'AZURE_BN_BD' };
    } catch (azErr) {
      lastError = azErr;
      console.warn('Azure preview fallback to Gemini:', azErr instanceof Error ? azErr.message.slice(0, 140) : azErr);
    }
  }

  const clients = getGeminiApiClients();
  if (!clients) {
    if (lastError) {
      throw new Error(formatFriendlyGeminiError(lastError, 'Azure voice preview'));
    }
    throw new Error('GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY in AI Studio Settings > Secrets.');
  }

  // 3. Expressive natural TTS (gemini-3.8-flash-lite-tts -> gemini-3.8-flash-tts) with distinct style metadata
  let audioWavBase64: string | null = null;
  const voiceBlueprint = VOICE_CHARACTER_BLUEPRINTS[voiceName] || VOICE_CHARACTER_BLUEPRINTS.Kore;
  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
  for (const ttsModel of ttsModels) {
    try {
      const ttsResp = await clients.ttsAi.models.generateContent({
        model: ttsModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: sampleText,
                speechMetadata: {
                  style: voiceBlueprint.ttsStyle,
                },
              } as Record<string, unknown>,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceBlueprint.liveVoiceName,
              },
            },
          },
        },
      });
      const inlineData = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (inlineData) {
        audioWavBase64 = pcmToWavBase64(inlineData, 24000);
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  // 4. Fallback to gemini-4-live audio synthesis if unary TTS quota hits limit
  if (!audioWavBase64) {
    audioWavBase64 = await synthesizePreviewViaLiveAudio(clients.liveAi, voiceName, sampleText);
  }

  if (!audioWavBase64) {
    throw new Error(formatFriendlyGeminiError(lastError, 'Voice preview'));
  }

  // Persist to memory + disk cache so future previews cost 0 quota & respond in <20ms
  voicePreviewCache.set(cacheKey, { audioWavBase64, sampleText });
  try {
    mkdirSync(VOICE_PREVIEW_DIR, { recursive: true });
    writeFileSync(diskFile, Buffer.from(audioWavBase64, 'base64'));
  } catch {
    // Non-blocking if disk cache write fails
  }

  return { voiceName, sampleText, audioWavBase64, provider: 'GEMINI' };
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

// ============================================================================
// REAL-TIME DUAL-TRACK CALL AUDIO RECORDER & TENANT-SCOPED PROOF STORAGE
// ============================================================================

const RECORDING_SAMPLE_RATE = 16000;
const MAX_RECORDING_SECONDS = 600; // 10 min safety cap (~19MB uncompressed WAV)
const MAX_RECORDING_SAMPLES = RECORDING_SAMPLE_RATE * MAX_RECORDING_SECONDS;
const MAX_RECORDINGS_PER_TENANT = 150;

interface PcmRecordingSegment {
  offsetSample: number;
  samples: Int16Array;
  source: 'CUSTOMER' | 'AI';
}

export class LiveCallAudioRecorder {
  private readonly startedAtMs: number;
  private readonly segments: PcmRecordingSegment[] = [];
  private customerCursorSample = 0;
  private aiCursorSample = 0;
  private maxSampleReached = 0;
  private hasRealAudio = false;

  constructor(startedAtMs = Date.now()) {
    this.startedAtMs = startedAtMs;
  }

  private wallSampleOffset(): number {
    const elapsedSec = Math.max(0, (Date.now() - this.startedAtMs) / 1000);
    return Math.min(MAX_RECORDING_SAMPLES, Math.round(elapsedSec * RECORDING_SAMPLE_RATE));
  }

  addCustomerPcm16k(base64Pcm16k: string): void {
    if (!base64Pcm16k) return;
    const buf = Buffer.from(base64Pcm16k, 'base64');
    const sampleCount = Math.floor(buf.length / 2);
    if (sampleCount <= 0) return;

    const wall = this.wallSampleOffset();
    if (wall >= MAX_RECORDING_SAMPLES) return;

    // Keep continuous mic stream smooth; resync only if muted/paused > 0.45s
    if (this.customerCursorSample === 0 || Math.abs(wall - this.customerCursorSample) > 7200) {
      this.customerCursorSample = wall;
    }

    const available = Math.min(sampleCount, MAX_RECORDING_SAMPLES - this.customerCursorSample);
    if (available <= 0) return;

    const samples = new Int16Array(available);
    for (let i = 0; i < available; i++) {
      samples[i] = buf.readInt16LE(i * 2);
    }

    this.segments.push({
      offsetSample: this.customerCursorSample,
      samples,
      source: 'CUSTOMER',
    });
    this.customerCursorSample += available;
    if (this.customerCursorSample > this.maxSampleReached) {
      this.maxSampleReached = this.customerCursorSample;
    }
    this.hasRealAudio = true;
  }

  addAiPcm24k(base64Pcm24k: string): void {
    if (!base64Pcm24k) return;
    const buf = Buffer.from(base64Pcm24k, 'base64');
    const srcCount = Math.floor(buf.length / 2);
    if (srcCount < 2) return;

    const wall = this.wallSampleOffset();
    if (wall >= MAX_RECORDING_SAMPLES) return;

    // Resample 24kHz -> 16kHz (ratio 1.5) via linear interpolation
    const dstCount = Math.max(1, Math.floor((srcCount * RECORDING_SAMPLE_RATE) / 24000));
    if (this.aiCursorSample === 0 || this.aiCursorSample < wall - 2400) {
      this.aiCursorSample = wall;
    }

    const available = Math.min(dstCount, MAX_RECORDING_SAMPLES - this.aiCursorSample);
    if (available <= 0) return;

    const samples = new Int16Array(available);
    const ratio = 24000 / RECORDING_SAMPLE_RATE;
    for (let i = 0; i < available; i++) {
      const srcPos = i * ratio;
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const s0 = buf.readInt16LE(Math.min(srcCount - 1, idx) * 2);
      const s1 = buf.readInt16LE(Math.min(srcCount - 1, idx + 1) * 2);
      samples[i] = Math.round(s0 + (s1 - s0) * frac);
    }

    this.segments.push({
      offsetSample: this.aiCursorSample,
      samples,
      source: 'AI',
    });
    this.aiCursorSample += available;
    if (this.aiCursorSample > this.maxSampleReached) {
      this.maxSampleReached = this.aiCursorSample;
    }
    this.hasRealAudio = true;
  }

  markAiInterrupted(): void {
    // Trim any ahead-of-wall buffered AI audio so playback matches instant barge-in
    const wall = this.wallSampleOffset();
    if (this.aiCursorSample > wall) {
      this.aiCursorSample = wall;
    }
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      if (seg.source !== 'AI') continue;
      if (seg.offsetSample >= wall) {
        this.segments.splice(i, 1);
      } else if (seg.offsetSample + seg.samples.length > wall) {
        const keep = Math.max(0, wall - seg.offsetSample);
        seg.samples = seg.samples.subarray(0, keep);
        break;
      } else {
        break;
      }
    }
  }

  exportWavBuffer(): { buffer: Buffer; durationSeconds: number } | null {
    if (!this.hasRealAudio || this.segments.length === 0) return null;
    const totalSamples = Math.min(
      MAX_RECORDING_SAMPLES,
      Math.max(this.maxSampleReached, RECORDING_SAMPLE_RATE),
    );
    if (totalSamples <= 0) return null;

    const mixed = new Int32Array(totalSamples);
    for (const seg of this.segments) {
      const start = seg.offsetSample;
      const len = seg.samples.length;
      const end = Math.min(totalSamples, start + len);
      // Slight balance boost on mic so customer voice is crisp next to studio AI audio
      const gain = seg.source === 'CUSTOMER' ? 1.15 : 0.92;
      for (let i = start; i < end; i++) {
        mixed[i] += Math.round(seg.samples[i - start] * gain);
      }
    }

    const pcmBytes = totalSamples * 2;
    const wav = Buffer.allocUnsafe(44 + pcmBytes);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36 + pcmBytes, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); // PCM
    wav.writeUInt16LE(1, 22); // Mono
    wav.writeUInt32LE(RECORDING_SAMPLE_RATE, 24);
    wav.writeUInt32LE(RECORDING_SAMPLE_RATE * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(pcmBytes, 40);

    for (let i = 0; i < totalSamples; i++) {
      let s = mixed[i];
      if (s > 32767) s = 32767;
      else if (s < -32768) s = -32768;
      wav.writeInt16LE(s, 44 + i * 2);
    }

    const durationSeconds = Math.max(1, Math.round(totalSamples / RECORDING_SAMPLE_RATE));
    return { buffer: wav, durationSeconds };
  }
}

function safePathToken(raw: string, maxLen = 96): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, maxLen);
}

function extFromAudioMime(mimeType: string): { ext: string; normalizedMime: string } {
  const lower = String(mimeType || '').toLowerCase();
  if (lower.includes('webm')) return { ext: 'webm', normalizedMime: 'audio/webm' };
  if (lower.includes('ogg')) return { ext: 'ogg', normalizedMime: 'audio/ogg' };
  if (lower.includes('mp4') || lower.includes('m4a')) return { ext: 'm4a', normalizedMime: 'audio/mp4' };
  if (lower.includes('mpeg') || lower.includes('mp3')) return { ext: 'mp3', normalizedMime: 'audio/mpeg' };
  return { ext: 'wav', normalizedMime: 'audio/wav' };
}

export function saveCallRecordingBuffer(params: {
  tenantId: string;
  callLogId: string;
  buffer: Buffer;
  mimeType: string;
  durationSeconds?: number;
}): {
  hasRecording: true;
  recordingMimeType: string;
  recordingSizeBytes: number;
  recordingDurationSeconds: number;
} {
  const safeTenant = safePathToken(params.tenantId, 64);
  const safeLogId = safePathToken(params.callLogId, 80);
  if (!safeTenant || !safeLogId || !params.buffer || params.buffer.length < 64) {
    throw new Error('Invalid call recording buffer.');
  }

  const { ext, normalizedMime } = extFromAudioMime(params.mimeType);
  const tenantDir = join(CALL_RECORDINGS_DIR, safeTenant);
  mkdirSync(tenantDir, { recursive: true });

  // Remove any previous extension for same callLogId
  for (const candidateExt of ['wav', 'webm', 'ogg', 'm4a', 'mp3']) {
    const oldFile = join(tenantDir, `${safeLogId}.${candidateExt}`);
    if (existsSync(oldFile)) {
      try {
        unlinkSync(oldFile);
      } catch {
        // Ignore
      }
    }
  }

  const filePath = join(tenantDir, `${safeLogId}.${ext}`);
  const tmpPath = `${filePath}.tmp`;
  writeFileSync(tmpPath, params.buffer);
  renameSync(tmpPath, filePath);

  // Prune oldest recordings if tenant exceeds retention cap
  try {
    const files = readdirSync(tenantDir)
      .filter((f) => !f.endsWith('.tmp'))
      .map((name) => {
        const full = join(tenantDir, name);
        return { full, mtimeMs: statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const stale of files.slice(MAX_RECORDINGS_PER_TENANT)) {
      try {
        unlinkSync(stale.full);
      } catch {
        // Ignore
      }
    }
  } catch {
    // Non-blocking retention cleanup
  }

  return {
    hasRecording: true,
    recordingMimeType: normalizedMime,
    recordingSizeBytes: params.buffer.length,
    recordingDurationSeconds: Math.max(1, Math.round(params.durationSeconds || 1)),
  };
}

export function readCallRecordingFile(
  tenantId: string,
  callLogId: string,
): { buffer: Buffer; mimeType: string; ext: string; sizeBytes: number } | null {
  const safeTenant = safePathToken(tenantId, 64);
  const safeLogId = safePathToken(callLogId, 80);
  if (!safeTenant || !safeLogId) return null;

  const tenantDir = join(CALL_RECORDINGS_DIR, safeTenant);
  const candidates: { ext: string; mimeType: string }[] = [
    { ext: 'wav', mimeType: 'audio/wav' },
    { ext: 'webm', mimeType: 'audio/webm' },
    { ext: 'ogg', mimeType: 'audio/ogg' },
    { ext: 'm4a', mimeType: 'audio/mp4' },
    { ext: 'mp3', mimeType: 'audio/mpeg' },
  ];

  for (const c of candidates) {
    const filePath = join(tenantDir, `${safeLogId}.${c.ext}`);
    if (existsSync(filePath)) {
      const buffer = readFileSync(filePath);
      return { buffer, mimeType: c.mimeType, ext: c.ext, sizeBytes: buffer.length };
    }
  }
  return null;
}

export function attachRecordingToCallLog(
  tenantId: string,
  callLogId: string,
  meta: {
    hasRecording: boolean;
    recordingMimeType: string;
    recordingSizeBytes: number;
    recordingDurationSeconds: number;
  },
): AiCallLog | null {
  const st = loadState();
  const idx = st.logs.findIndex((l) => l.id === callLogId && l.tenantId === tenantId);
  if (idx < 0) return null;
  const updated: AiCallLog = {
    ...st.logs[idx],
    hasRecording: meta.hasRecording,
    recordingMimeType: meta.recordingMimeType,
    recordingSizeBytes: meta.recordingSizeBytes,
    recordingDurationSeconds: meta.recordingDurationSeconds,
    updatedAt: new Date().toISOString(),
  };
  st.logs[idx] = updated;
  persistState();
  return updated;
}

// ============================================================================
// PLATFORM-CONTROLLED DEDICATED 096xx NUMBER MARKETPLACE & KYC VERIFICATION
// ============================================================================

function formatNormalized096Number(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('096')) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  if (digits.length >= 9 && digits.length <= 15) {
    return digits.startsWith('096') ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  }
  return String(raw || '').trim().slice(0, 24);
}

function sanitizeTier(raw: unknown): DedicatedNumberTier {
  const s = String(raw || '').toUpperCase();
  if (s === 'VIP_GOLDEN' || s === 'PREMIUM' || s === 'BASIC') return s;
  return 'BASIC';
}

function sanitizeNumberStatus(raw: unknown): DedicatedNumberStatus {
  const s = String(raw || '').toUpperCase();
  if (s === 'AVAILABLE' || s === 'RESERVED_PENDING' || s === 'ASSIGNED' || s === 'SUSPENDED') return s;
  return 'AVAILABLE';
}

function sanitizeKycDocumentDataUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Allow image or PDF data URLs up to ~2.5MB encoded
  if (/^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,/i.test(s) && s.length <= 3_500_000) {
    return s;
  }
  if (/^https?:\/\//i.test(s)) {
    return s.slice(0, 600);
  }
  return '';
}

export function listAvailableDedicatedNumbers(): DedicatedNumberItem[] {
  const st = loadState();
  const tierRank: Record<DedicatedNumberTier, number> = { VIP_GOLDEN: 0, PREMIUM: 1, BASIC: 2 };
  return st.dedicatedNumbers
    .filter((n) => n.status === 'AVAILABLE')
    .sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || a.setupPriceBdt - b.setupPriceBdt);
}

export function listAllDedicatedNumbers(): DedicatedNumberItem[] {
  const st = loadState();
  return st.dedicatedNumbers;
}

export function listDedicatedNumberOrders(): DedicatedNumberOrder[] {
  const st = loadState();
  return st.dedicatedNumberOrders;
}

export function getStoreCallerIdentity(tenantId: string): StoreCallerIdentity {
  const st = loadState();
  const defaultShared = st.platform.defaultSipCallerId?.trim() || '09638-000100';
  const assigned =
    st.dedicatedNumbers.find((n) => n.assignedTenantId === tenantId && n.status === 'ASSIGNED') ?? null;
  const tenantOrders = st.dedicatedNumberOrders.filter((o) => o.tenantId === tenantId);
  const pendingOrder = tenantOrders.find((o) => o.status === 'PENDING_REVIEW') ?? null;
  const latestOrder = tenantOrders[0] ?? null;

  if (assigned) {
    return {
      mode: 'DEDICATED_BRAND',
      activeCallerId: assigned.phoneNumber,
      defaultSharedNumber: defaultShared,
      dedicatedNumber: assigned,
      inboundCallbackEnabled: assigned.inboundCallbackEnabled !== false,
      pendingOrder,
      latestOrder,
    };
  }

  return {
    mode: 'SHARED_DEFAULT',
    activeCallerId: defaultShared,
    defaultSharedNumber: defaultShared,
    dedicatedNumber: null,
    inboundCallbackEnabled: false,
    pendingOrder,
    latestOrder,
  };
}

export function upsertDedicatedNumber(input: {
  id?: string;
  phoneNumber: string;
  tier?: DedicatedNumberTier;
  tagLabel?: string;
  setupPriceBdt?: number;
  monthlyFeeBdt?: number;
  status?: DedicatedNumberStatus;
  sipProvider?: IptspProviderId;
  sipUsername?: string;
  notes?: string;
  inboundCallbackEnabled?: boolean;
}): DedicatedNumberItem {
  const st = loadState();
  const nowIso = new Date().toISOString();
  const formattedPhone = formatNormalized096Number(input.phoneNumber);
  if (!formattedPhone || formattedPhone.replace(/\D/g, '').length < 8) {
    throw new Error('Please enter a valid 096xx IP phone number.');
  }

  const existingIdx = input.id ? st.dedicatedNumbers.findIndex((n) => n.id === input.id) : -1;
  const duplicatePhone = st.dedicatedNumbers.find(
    (n, i) =>
      i !== existingIdx &&
      n.phoneNumber.replace(/\D/g, '') === formattedPhone.replace(/\D/g, ''),
  );
  if (duplicatePhone) {
    throw new Error(`Number ${formattedPhone} already exists in the catalog.`);
  }

  const existing = existingIdx >= 0 ? st.dedicatedNumbers[existingIdx] : null;
  const tier = sanitizeTier(input.tier ?? existing?.tier ?? 'BASIC');
  const defaultPrices: Record<DedicatedNumberTier, { setup: number; monthly: number }> = {
    BASIC: { setup: 990, monthly: 350 },
    PREMIUM: { setup: 2490, monthly: 550 },
    VIP_GOLDEN: { setup: 5990, monthly: 990 },
  };
  const next: DedicatedNumberItem = {
    id: existing?.id ?? `num_${formattedPhone.replace(/\D/g, '')}_${randomBytes(2).toString('hex')}`,
    phoneNumber: formattedPhone,
    tier,
    tagLabel: String(input.tagLabel ?? existing?.tagLabel ?? '').trim().slice(0, 48) || undefined,
    setupPriceBdt:
      typeof input.setupPriceBdt === 'number'
        ? clampInt(input.setupPriceBdt, 0, 500000)
        : existing?.setupPriceBdt ?? defaultPrices[tier].setup,
    monthlyFeeBdt:
      typeof input.monthlyFeeBdt === 'number'
        ? clampInt(input.monthlyFeeBdt, 0, 100000)
        : existing?.monthlyFeeBdt ?? defaultPrices[tier].monthly,
    status: input.status ? sanitizeNumberStatus(input.status) : existing?.status ?? 'AVAILABLE',
    assignedTenantId: existing?.assignedTenantId ?? null,
    assignedStoreName: existing?.assignedStoreName ?? null,
    inboundCallbackEnabled:
      typeof input.inboundCallbackEnabled === 'boolean'
        ? input.inboundCallbackEnabled
        : existing?.inboundCallbackEnabled ?? true,
    sipProvider:
      input.sipProvider && ['BRILLIANT', 'AMBERIT', 'AGNI', 'METRONET', 'BTCL', 'CUSTOM'].includes(input.sipProvider)
        ? input.sipProvider
        : existing?.sipProvider ?? 'BRILLIANT',
    sipUsername:
      typeof input.sipUsername === 'string'
        ? input.sipUsername.trim().slice(0, 80)
        : existing?.sipUsername,
    renewalDueAt: existing?.renewalDueAt ?? null,
    notes: String(input.notes ?? existing?.notes ?? '').trim().slice(0, 200) || undefined,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    st.dedicatedNumbers[existingIdx] = next;
  } else {
    st.dedicatedNumbers.unshift(next);
  }
  persistState();
  return next;
}

export function deleteDedicatedNumber(numberId: string): boolean {
  const st = loadState();
  const idx = st.dedicatedNumbers.findIndex((n) => n.id === numberId);
  if (idx < 0) return false;
  if (st.dedicatedNumbers[idx].status === 'ASSIGNED') {
    throw new Error('Release this number from its assigned store before deleting.');
  }
  st.dedicatedNumbers.splice(idx, 1);
  persistState();
  return true;
}

export function submitDedicatedNumberOrder(input: {
  tenantId: string;
  storeName: string;
  requesterUid: string;
  ownerPhone?: string;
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
}): { order: DedicatedNumberOrder; callerIdentity: StoreCallerIdentity; availableNumbers: DedicatedNumberItem[] } {
  const st = loadState();
  const numIdx = st.dedicatedNumbers.findIndex((n) => n.id === input.numberId);
  if (numIdx < 0) {
    throw new Error('Selected 096xx number was not found.');
  }
  const target = st.dedicatedNumbers[numIdx];
  if (target.status !== 'AVAILABLE') {
    throw new Error('Sorry, this 096xx number was just reserved by another store. Please choose another available number.');
  }

  const nidNumber = String(input.nidNumber || '').trim().slice(0, 40);
  const tradeLicenseNumber = String(input.tradeLicenseNumber || '').trim().slice(0, 60);
  const senderPhone = String(input.senderPhone || '').trim().slice(0, 24);
  const trxId = String(input.trxId || '').trim().toUpperCase().slice(0, 48);
  const nidDoc = sanitizeKycDocumentDataUrl(input.nidDocumentDataUrl);
  const tradeDoc = sanitizeKycDocumentDataUrl(input.tradeLicenseDocumentDataUrl);

  if (nidNumber.length < 8) {
    throw new Error('Valid NID number (minimum 8 digits) is required for BTRC 096xx KYC.');
  }
  if (!nidDoc) {
    throw new Error('Please upload your NID card photo/PDF for BTRC KYC verification.');
  }
  if (tradeLicenseNumber.length < 4) {
    throw new Error('Valid Business Trade License number is required.');
  }
  if (!tradeDoc) {
    throw new Error('Please upload your Business Trade License document.');
  }
  if (senderPhone.replace(/\D/g, '').length < 10) {
    throw new Error('Valid Send Money sender phone number is required.');
  }
  if (trxId.length < 5) {
    throw new Error('Valid payment Transaction ID (TrxID) is required.');
  }

  const validMethods: DedicatedNumberPaymentMethod[] = [
    'BKASH_SEND_MONEY',
    'NAGAD_SEND_MONEY',
    'ROCKET_SEND_MONEY',
  ];
  const paymentMethod = validMethods.includes(input.paymentMethod)
    ? input.paymentMethod
    : 'BKASH_SEND_MONEY';

  const nowIso = new Date().toISOString();
  const totalPaidBdt = target.setupPriceBdt + target.monthlyFeeBdt;

  // Atomic lock: remove number from AVAILABLE pool immediately so no two stores can purchase it
  st.dedicatedNumbers[numIdx] = {
    ...target,
    status: 'RESERVED_PENDING',
    assignedTenantId: input.tenantId,
    assignedStoreName: input.storeName.trim().slice(0, 80) || input.tenantId,
    updatedAt: nowIso,
  };

  const order: DedicatedNumberOrder = {
    id: `numord_${Date.now()}_${randomBytes(3).toString('hex')}`,
    numberId: target.id,
    phoneNumber: target.phoneNumber,
    tier: target.tier,
    tenantId: input.tenantId,
    storeName: input.storeName.trim().slice(0, 80) || input.tenantId,
    requesterUid: input.requesterUid,
    ownerPhone: String(input.ownerPhone || '').trim().slice(0, 24) || undefined,
    nidNumber,
    nidDocumentDataUrl: nidDoc,
    nidFileName: String(input.nidFileName || 'nid-document').trim().slice(0, 80),
    tradeLicenseNumber,
    tradeLicenseDocumentDataUrl: tradeDoc,
    tradeLicenseFileName: String(input.tradeLicenseFileName || 'trade-license').trim().slice(0, 80),
    paymentMethod,
    senderPhone,
    trxId,
    setupPriceBdt: target.setupPriceBdt,
    monthlyFeeBdt: target.monthlyFeeBdt,
    totalPaidBdt,
    status: 'PENDING_REVIEW',
    reviewNote: '',
    reviewedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  st.dedicatedNumberOrders.unshift(order);
  if (st.dedicatedNumberOrders.length > 300) {
    st.dedicatedNumberOrders.length = 300;
  }
  persistState();

  return {
    order,
    callerIdentity: getStoreCallerIdentity(input.tenantId),
    availableNumbers: listAvailableDedicatedNumbers(),
  };
}

export function reviewDedicatedNumberOrder(params: {
  orderId: string;
  decision: 'APPROVED' | 'REJECTED';
  reviewNote?: string;
  sipProvider?: IptspProviderId;
  sipUsername?: string;
  renewalDays?: number;
}): { order: DedicatedNumberOrder; number: DedicatedNumberItem | null } {
  const st = loadState();
  const orderIdx = st.dedicatedNumberOrders.findIndex((o) => o.id === params.orderId);
  if (orderIdx < 0) {
    throw new Error('Dedicated number order not found.');
  }
  const order = st.dedicatedNumberOrders[orderIdx];
  const numIdx = st.dedicatedNumbers.findIndex((n) => n.id === order.numberId);
  const nowIso = new Date().toISOString();
  const decision: DedicatedNumberOrderStatus = params.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';

  st.dedicatedNumberOrders[orderIdx] = {
    ...order,
    status: decision,
    reviewNote: String(params.reviewNote || '').trim().slice(0, 240),
    reviewedAt: nowIso,
    updatedAt: nowIso,
  };

  let updatedNumber: DedicatedNumberItem | null = null;
  if (numIdx >= 0) {
    const num = st.dedicatedNumbers[numIdx];
    if (decision === 'APPROVED') {
      // Release any previously assigned dedicated number for this store if upgrading
      for (let i = 0; i < st.dedicatedNumbers.length; i++) {
        if (i !== numIdx && st.dedicatedNumbers[i].assignedTenantId === order.tenantId && st.dedicatedNumbers[i].status === 'ASSIGNED') {
          st.dedicatedNumbers[i] = {
            ...st.dedicatedNumbers[i],
            status: 'AVAILABLE',
            assignedTenantId: null,
            assignedStoreName: null,
            renewalDueAt: null,
            updatedAt: nowIso,
          };
        }
      }
      const renewalDays = clampInt(Number(params.renewalDays ?? 30), 7, 365);
      const renewalDueAt = new Date(Date.now() + renewalDays * 86_400_000).toISOString();
      updatedNumber = {
        ...num,
        status: 'ASSIGNED',
        assignedTenantId: order.tenantId,
        assignedStoreName: order.storeName,
        inboundCallbackEnabled: true,
        ...(params.sipProvider ? { sipProvider: params.sipProvider } : {}),
        ...(typeof params.sipUsername === 'string' && params.sipUsername.trim()
          ? { sipUsername: params.sipUsername.trim().slice(0, 80) }
          : {}),
        renewalDueAt,
        updatedAt: nowIso,
      };
      st.dedicatedNumbers[numIdx] = updatedNumber;

      // Sync tenant server telephony routing profile automatically
      const cfg = getServerTenantConfig(order.tenantId);
      st.configs[order.tenantId] = {
        ...cfg,
        sipCallerId: updatedNumber.phoneNumber,
        iptspProvider: updatedNumber.sipProvider || st.platform.defaultSipProvider,
        updatedAt: nowIso,
      };
    } else {
      // Rejection cleanly releases the number back to AVAILABLE pool
      updatedNumber = {
        ...num,
        status: 'AVAILABLE',
        assignedTenantId: null,
        assignedStoreName: null,
        renewalDueAt: null,
        updatedAt: nowIso,
      };
      st.dedicatedNumbers[numIdx] = updatedNumber;
    }
  }

  persistState();
  return { order: st.dedicatedNumberOrders[orderIdx], number: updatedNumber };
}

export function assignStoreDedicatedNumber(params: {
  tenantId: string;
  storeName: string;
  numberId: string | null; // null => revert store to Default Shared Number
  renewalDays?: number;
  inboundCallbackEnabled?: boolean;
}): { callerIdentity: StoreCallerIdentity; dedicatedNumbers: DedicatedNumberItem[] } {
  const st = loadState();
  const nowIso = new Date().toISOString();

  // Release any currently assigned number on this store (unless extending the same one)
  for (let i = 0; i < st.dedicatedNumbers.length; i++) {
    const n = st.dedicatedNumbers[i];
    if (n.assignedTenantId === params.tenantId && n.id !== params.numberId) {
      st.dedicatedNumbers[i] = {
        ...n,
        status: 'AVAILABLE',
        assignedTenantId: null,
        assignedStoreName: null,
        renewalDueAt: null,
        updatedAt: nowIso,
      };
    }
  }

  const cfg = getServerTenantConfig(params.tenantId);
  if (!params.numberId) {
    st.configs[params.tenantId] = {
      ...cfg,
      sipCallerId: '',
      updatedAt: nowIso,
    };
    persistState();
    return {
      callerIdentity: getStoreCallerIdentity(params.tenantId),
      dedicatedNumbers: st.dedicatedNumbers,
    };
  }

  const targetIdx = st.dedicatedNumbers.findIndex((n) => n.id === params.numberId);
  if (targetIdx < 0) {
    throw new Error('Selected number does not exist in inventory.');
  }
  const target = st.dedicatedNumbers[targetIdx];
  const renewalDays = clampInt(Number(params.renewalDays ?? 30), 7, 365);
  const currentDueMs = target.renewalDueAt ? Date.parse(target.renewalDueAt) : 0;
  const baseMs = Number.isFinite(currentDueMs) && currentDueMs > Date.now() ? currentDueMs : Date.now();
  const renewalDueAt = new Date(baseMs + renewalDays * 86_400_000).toISOString();

  st.dedicatedNumbers[targetIdx] = {
    ...target,
    status: 'ASSIGNED',
    assignedTenantId: params.tenantId,
    assignedStoreName: params.storeName.trim().slice(0, 80) || params.tenantId,
    inboundCallbackEnabled:
      typeof params.inboundCallbackEnabled === 'boolean' ? params.inboundCallbackEnabled : true,
    renewalDueAt,
    updatedAt: nowIso,
  };

  st.configs[params.tenantId] = {
    ...cfg,
    sipCallerId: target.phoneNumber,
    iptspProvider: target.sipProvider || st.platform.defaultSipProvider,
    updatedAt: nowIso,
  };

  persistState();
  return {
    callerIdentity: getStoreCallerIdentity(params.tenantId),
    dedicatedNumbers: st.dedicatedNumbers,
  };
}


