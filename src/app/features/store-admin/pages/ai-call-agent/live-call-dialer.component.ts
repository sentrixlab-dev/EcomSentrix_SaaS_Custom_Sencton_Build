import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AiCallAgentProfile,
  AiCallLog,
  AiCallOutcome,
  AiVoiceEngineTier,
  AiVoiceName,
  IncompleteOrder,
  StoreOrder,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import {
  AI_VOICE_CATALOG,
  AiCallAgentService,
  LiveCallContextInput,
} from '../../services/ai-call-agent.service';

interface PhonebookEntry {
  key: string;
  kind: 'SAMPLE' | 'ORDER' | 'INCOMPLETE';
  sourceId: string;
  name: string;
  initials: string;
  avatarClass: string;
  rawPhone: string;
  formattedPhone: string;
  metaText: string;
  amount: number;
  statusLabel: string;
}

interface DialpadKey {
  digit: string;
  letters: string;
  freqLow: number;
  freqHigh: number;
}

const DIALPAD_KEYS: readonly DialpadKey[] = [
  { digit: '1', letters: '∞', freqLow: 697, freqHigh: 1209 },
  { digit: '2', letters: 'ABC', freqLow: 697, freqHigh: 1336 },
  { digit: '3', letters: 'DEF', freqLow: 697, freqHigh: 1477 },
  { digit: '4', letters: 'GHI', freqLow: 770, freqHigh: 1209 },
  { digit: '5', letters: 'JKL', freqLow: 770, freqHigh: 1336 },
  { digit: '6', letters: 'MNO', freqLow: 770, freqHigh: 1477 },
  { digit: '7', letters: 'PQRS', freqLow: 852, freqHigh: 1209 },
  { digit: '8', letters: 'TUV', freqLow: 852, freqHigh: 1336 },
  { digit: '9', letters: 'WXYZ', freqLow: 852, freqHigh: 1477 },
  { digit: '*', letters: '', freqLow: 941, freqHigh: 1209 },
  { digit: '0', letters: '+', freqLow: 941, freqHigh: 1336 },
  { digit: '#', letters: '', freqLow: 941, freqHigh: 1477 },
];

const AVATAR_PALETTE = [
  'bg-emerald-500/25 text-emerald-200 border-emerald-400/35',
  'bg-sky-500/25 text-sky-200 border-sky-400/35',
  'bg-amber-500/25 text-amber-200 border-amber-400/35',
  'bg-violet-500/25 text-violet-200 border-violet-400/35',
  'bg-rose-500/25 text-rose-200 border-rose-400/35',
  'bg-teal-500/25 text-teal-200 border-teal-400/35',
] as const;

@Component({
  selector: 'app-live-call-dialer',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      @keyframes emeraldWavePulse {
        0%, 100% { transform: scaleY(0.34); opacity: 0.58; }
        50% { transform: scaleY(1); opacity: 1; }
      }
      @keyframes emeraldIdleBreathe {
        0%, 100% { transform: scaleY(0.84); opacity: 0.78; }
        50% { transform: scaleY(1); opacity: 0.96; }
      }
      @keyframes orbRingRipple {
        0% { transform: scale(1); opacity: 0.65; }
        100% { transform: scale(1.68); opacity: 0; }
      }
      .aurora-dialer-surface {
        background:
          radial-gradient(95% 75% at 50% 40%, rgba(16, 185, 129, 0.13) 0%, rgba(30, 41, 59, 0.25) 48%, rgba(11, 17, 30, 0) 78%),
          radial-gradient(80% 65% at 92% 8%, rgba(99, 102, 241, 0.16) 0%, rgba(15, 23, 42, 0) 68%),
          linear-gradient(160deg, #131c2e 0%, #0b111e 55%, #070b14 100%);
      }
      .wave-bar {
        transform-origin: center;
        will-change: transform, opacity;
        transition: transform 140ms cubic-bezier(0.16, 1, 0.3, 1), opacity 140ms ease;
      }
      .wave-bar-idle {
        animation: emeraldIdleBreathe 3.2s ease-in-out infinite;
      }
      .wave-bar-live {
        animation: emeraldWavePulse 0.76s ease-in-out infinite;
      }
      .orb-ripple {
        animation: orbRingRipple 1.55s cubic-bezier(0.16, 1, 0.3, 1) infinite;
      }
      .glass-capsule {
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.1) 0%, rgba(15, 23, 42, 0.72) 100%);
        box-shadow:
          0 10px 24px rgba(0, 0, 0, 0.38),
          inset 0 1px 0 rgba(255, 255, 255, 0.16);
      }
      .glass-capsule:hover:not(:disabled) {
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(30, 41, 59, 0.84) 100%);
      }
      .call-capsule-start {
        background: linear-gradient(180deg, #34d399 0%, #10b981 52%, #059669 100%);
        box-shadow:
          0 10px 26px rgba(16, 185, 129, 0.38),
          inset 0 1px 1px rgba(255, 255, 255, 0.45);
      }
      .call-capsule-start:hover {
        filter: brightness(1.06);
      }
      .call-capsule-end {
        background: linear-gradient(180deg, #fb5c70 0%, #e11d48 58%, #be123c 100%);
        box-shadow:
          0 10px 26px rgba(225, 29, 72, 0.38),
          inset 0 1px 1px rgba(255, 255, 255, 0.35);
      }
      .emerald-orb-core {
        background: radial-gradient(circle at 38% 30%, #34d399 0%, #10b981 52%, #047857 100%);
        box-shadow:
          0 0 34px rgba(16, 185, 129, 0.38),
          0 0 10px rgba(52, 211, 153, 0.55),
          inset 0 1px 2px rgba(255, 255, 255, 0.48);
      }
      .emerald-orb-ringing {
        background: radial-gradient(circle at 38% 30%, #6ee7b7 0%, #10b981 52%, #047857 100%);
        box-shadow:
          0 0 42px rgba(52, 211, 153, 0.58),
          0 0 14px rgba(110, 231, 183, 0.7),
          inset 0 1px 2px rgba(255, 255, 255, 0.58);
      }
      .dialpad-key {
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(15, 23, 42, 0.72) 100%);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
      }
      .dialpad-key:hover {
        background: linear-gradient(180deg, rgba(56, 189, 248, 0.16) 0%, rgba(30, 41, 59, 0.85) 100%);
      }
      .dialpad-key:active {
        transform: scale(0.95);
      }
      @media (prefers-reduced-motion: reduce) {
        .wave-bar-idle,
        .wave-bar-live,
        .orb-ripple {
          animation: none !important;
        }
      }
    `,
  ],
  template: `
    <div class="relative flex h-full flex-col justify-between overflow-hidden rounded-[24px] border border-slate-700/75 aurora-dialer-surface text-white shadow-[0_20px_48px_-20px_rgba(2,6,23,0.82)]">
      <!-- Subtle Obsidian & Indigo/Sky Silk Acoustic Waves -->
      <svg
        class="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 640 380"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="auroraRibbonTop" x1="280" y1="20" x2="640" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#64748b" stop-opacity="0" />
            <stop offset="55%" stop-color="#818cf8" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.42" />
          </linearGradient>
          <linearGradient id="auroraRibbonBottom" x1="0" y1="260" x2="640" y2="360" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.28" />
            <stop offset="50%" stop-color="#64748b" stop-opacity="0.12" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0.28" />
          </linearGradient>
        </defs>
        <path
          d="M 290 120 C 390 135, 480 80, 645 10"
          stroke="url(#auroraRibbonTop)"
          stroke-width="1.8"
          fill="none"
        />
        <path
          d="M 330 160 C 445 150, 520 112, 645 55 L 645 145 C 540 165, 440 185, 330 160 Z"
          fill="#6366f1"
          fill-opacity="0.06"
        />
        <path
          d="M -10 245 C 95 220, 195 295, 345 322 C 470 345, 555 275, 650 288"
          stroke="url(#auroraRibbonBottom)"
          stroke-width="1.6"
          fill="none"
        />
        <path
          d="M -10 315 C 120 270, 260 358, 430 355 C 535 352, 595 318, 650 326 L 650 385 L -10 385 Z"
          fill="#0f172a"
          fill-opacity="0.35"
        />
      </svg>

      <!-- Main Compact Hero Acoustic Stage -->
      <div class="relative z-10 flex h-full flex-col justify-between px-5 py-4 sm:px-6">
        <!-- Top Header Row -->
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.08] text-emerald-400 shadow-[0_6px_16px_rgba(0,0,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.2)]"
            >
              <mat-icon class="!text-[19px] !w-5 !h-5">call</mat-icon>
            </div>
            <div class="min-w-0">
              <h2 class="text-[15.5px] font-bold tracking-tight text-white leading-tight truncate">
                {{ i18n.bi('Live Call Simulator', 'লাইভ কল সিমুলেটর') }}
              </h2>
              <p class="mt-0.5 text-[11px] text-slate-300/85 truncate">
                @if (activeAgent(); as ag) {
                  {{ ag.name }} · {{ selectedVoiceMeta().personaBn }}
                } @else {
                  {{ i18n.bi('Test your agent with a sample customer.', 'স্যাম্পল কাস্টমারের সাথে লাইভ ভয়েস টেস্ট করুন।') }}
                }
              </p>
            </div>
          </div>

          <!-- Top-Right Compact Controls: Voice Engine Mode Badge + Transcript Drawer Toggle -->
          <div class="flex items-center gap-1.5 shrink-0">
            @if (aiCall.isAzureVoiceActive()) {
              <span
                class="rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-[10px] font-bold text-sky-200 whitespace-nowrap"
                [title]="i18n.bi('Managed by Super Admin: Microsoft Azure Neural Bangladeshi Bangla voice active', 'সুপার অ্যাডমিন থেকে Microsoft Azure Neural বাংলাদেশি বাংলা ভয়েস চালু করা আছে')"
              >
                Azure bn-BD
              </span>
            } @else {
              <button
                type="button"
                (click)="toggleEngineTier()"
                [disabled]="isCallBusy()"
                class="inline-flex items-center gap-1.5 rounded-full border border-slate-600/70 bg-slate-800/75 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700/80 disabled:opacity-50 transition-colors whitespace-nowrap"
                [title]="i18n.bi('Live Stream provides real-time instant duplex phone conversation; Smart Turn uses turn-by-turn TTS', 'Live Stream সাথে সাথে রিয়েল-টাইম সরাসরি কথা বলে; Voice Match টার্ন-বাই-টার্ন ভয়েস ব্যবহার করে')"
              >
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  [class]="selectedTier() === 'ULTRA_HUMAN_LIVE' ? 'bg-emerald-400' : 'bg-sky-400'"
                ></span>
                <span>{{ selectedTier() === 'ULTRA_HUMAN_LIVE' ? 'Live Stream' : 'Voice Match' }}</span>
              </button>
            }
            <button
              type="button"
              (click)="togglePanel('transcript')"
              [attr.aria-pressed]="activeDrawer() === 'transcript'"
              [class]="
                'flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ' +
                (activeDrawer() === 'transcript'
                  ? 'border-indigo-400/70 bg-indigo-500/25 text-white'
                  : 'border-slate-700/80 bg-slate-800/70 text-slate-300 hover:bg-slate-700/80 hover:text-white')
              "
              [title]="i18n.bi('Live Transcript & Quick Reply', 'লাইভ ট্রান্সক্রিপ্ট ও কুইক রিপ্লাই')"
            >
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">subtitles</mat-icon>
            </button>
          </div>
        </div>

        <!-- Symmetrical Acoustic Waveform + Central Radiant Call Orb -->
        <div class="relative mt-2 mb-1 flex items-center justify-center gap-3 sm:gap-5 py-1">
          <!-- Left Symmetrical Equalizer Bars -->
          <div class="flex items-center gap-[3.5px] sm:gap-[4px]" aria-hidden="true">
            @for (baseH of leftWaveHeights; track $index) {
              <span
                [class]="
                  'wave-bar w-[2.5px] sm:w-[3px] rounded-full ' +
                  (isWaveAnimated()
                    ? 'wave-bar-live bg-gradient-to-t from-sky-400/80 via-emerald-300 to-white'
                    : 'wave-bar-idle bg-gradient-to-t from-slate-600/70 via-slate-400/80 to-slate-200/90')
                "
                [style.height.px]="computeBarHeight(baseH, $index)"
                [style.animation-delay.ms]="$index * 55"
              ></span>
            }
          </div>

          <!-- Center Radiant Call Orb (Clickable Primary Trigger) -->
          <button
            type="button"
            (click)="onOrbPress()"
            class="group relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            [title]="
              aiCall.callPhase() === 'INCOMING'
                ? i18n.bi('Accept Incoming Call', 'কল রিসিভ করুন')
                : aiCall.callPhase() === 'CONNECTED' || aiCall.callPhase() === 'RINGING'
                  ? i18n.bi('End Call', 'কল কাটুন')
                  : i18n.bi('Start Live Voice Test', 'লাইভ ভয়েস কল শুরু করুন')
            "
          >
            <span
              class="pointer-events-none absolute -inset-2.5 rounded-full bg-emerald-400/18 blur-md transition-transform duration-200"
              [style.transform]="'scale(' + orbAuraScale() + ')'"
            ></span>

            @if (aiCall.callPhase() === 'INCOMING' || aiCall.callPhase() === 'RINGING' || aiCall.aiSpeaking()) {
              <span class="orb-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-300/70"></span>
            }

            <span
              [class]="
                'relative z-10 flex h-[64px] w-[64px] items-center justify-center rounded-full border-2 border-emerald-200/80 transition-transform duration-150 group-hover:scale-[1.04] group-active:scale-[0.97] ' +
                (aiCall.callPhase() === 'INCOMING' || aiCall.aiSpeaking()
                  ? 'emerald-orb-ringing'
                  : 'emerald-orb-core')
              "
            >
              <mat-icon class="!text-[26px] !w-7 !h-7 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]">
                {{
                  aiCall.callPhase() === 'INCOMING'
                    ? 'ring_volume'
                    : aiCall.callPhase() === 'CONNECTED'
                      ? (aiCall.aiSpeaking() ? 'graphic_eq' : 'phone_in_talk')
                      : 'call'
                }}
              </mat-icon>
            </span>
          </button>

          <!-- Right Symmetrical Equalizer Bars -->
          <div class="flex items-center gap-[3.5px] sm:gap-[4px]" aria-hidden="true">
            @for (baseH of rightWaveHeights; track $index) {
              <span
                [class]="
                  'wave-bar w-[2.5px] sm:w-[3px] rounded-full ' +
                  (isWaveAnimated()
                    ? 'wave-bar-live bg-gradient-to-t from-sky-400/80 via-emerald-300 to-white'
                    : 'wave-bar-idle bg-gradient-to-t from-slate-600/70 via-slate-400/80 to-slate-200/90')
                "
                [style.height.px]="computeBarHeight(baseH, $index + 5)"
                [style.animation-delay.ms]="$index * 55 + 90"
              ></span>
            }
          </div>
        </div>

        <!-- Crisp Timer + Formatted Caller Number Readout -->
        <div class="text-center">
          <div class="inline-flex items-center justify-center gap-2.5">
            <p class="font-mono text-[21px] font-bold tracking-[0.12em] text-white tabular-nums leading-none">
              {{ formattedTimer() }}
            </p>
            @if (aiCall.isRecordingActive()) {
              <span
                class="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-rose-200"
                [title]="i18n.bi('Auto-recording both customer & AI audio as proof', 'কাস্টমার ও AI এজেন্ট—দুই পক্ষের কল অটো রেকর্ড হচ্ছে')"
              >
                <span class="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse"></span>
                REC
              </span>
            }
          </div>

          <!-- Caller Identity Row (Clickable to open Keypad/Phonebook) -->
          <div class="mt-1.5 flex flex-col items-center justify-center gap-0.5 px-2">
            <button
              type="button"
              (click)="togglePanel('dialpad')"
              class="inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-0.5 text-slate-100 hover:bg-white/[0.06] transition-colors"
              [title]="i18n.bi('Tap to open Dialpad or Phonebook', 'ডায়ালপ্যাড বা ফোনবুক খুলতে ক্লিক করুন')"
            >
              <span class="font-mono text-[13px] font-semibold tracking-wide text-white tabular-nums">
                {{ formattedActivePhone() }}
              </span>
              <span aria-hidden="true" class="text-slate-500">·</span>
              <span class="text-[12px] font-medium text-slate-200 truncate">
                {{ effectiveCallerName() }}
              </span>
              @if (effectiveGrandTotal() > 0) {
                <span aria-hidden="true" class="text-slate-500">·</span>
                <span class="font-mono text-[11px] font-semibold text-sky-300 tabular-nums shrink-0">
                  ৳{{ effectiveGrandTotal() | number }}
                </span>
              }
            </button>

            <p class="text-[11px] font-medium text-slate-400 truncate max-w-full">
              @switch (aiCall.callPhase()) {
                @case ('INCOMING') {
                  {{ i18n.bi('Incoming Virtual AI Call — Tap Accept to speak', 'ভার্চুয়াল এআই কল আসছে — কথা বলতে রিসিভ চাপুন') }}
                }
                @case ('RINGING') {
                  {{ i18n.bi('Connecting live Bangla audio channel...', 'লাইভ বাংলা ভয়েস চ্যানেল কানেক্ট হচ্ছে...') }}
                }
                @case ('CONNECTED') {
                  @if (aiCall.aiSpeaking()) {
                    {{ selectedVoiceMeta().personaBn }} · {{ i18n.bi('Speaking calmly in Bangla (speak anytime to interrupt)...', 'শান্তভাবে বাংলায় কথা বলছে (যে কোনো সময় প্রশ্ন করতে পারেন)...') }}
                  } @else if (aiCall.micActive() && !aiCall.micMuted()) {
                    {{ i18n.bi('Mic Live — Speak naturally in Bangla or interrupt anytime', 'মাইক চালু — স্বাভাবিকভাবে বাংলায় কথা বলুন') }}
                  } @else {
                    {{ i18n.bi('Connected — Speak or send quick reply below', 'কানেক্টেড — কথা বলুন বা নিচে উত্তর পাঠান') }}
                  }
                }
                @case ('ENDED') {
                  {{ i18n.bi('Call finished · Ready for next live test', 'কল শেষ হয়েছে · নতুন টেস্টের জন্য প্রস্তুত') }}
                }
                @default {
                  {{ i18n.bi('Tap Call to test · Tap number for Keypad / Phonebook', 'কল দিতে বাটন চাপুন · নাম্বারে চাপলে ডায়ালপ্যাড খুলবে') }}
                }
              }
            </p>
          </div>

          @if (aiCall.lastError(); as errMsg) {
            <div class="mt-2 rounded-xl border border-rose-400/45 bg-rose-950/65 px-3 py-2 text-[11px] font-medium text-rose-100">
              {{ errMsg }}
            </div>
          }
        </div>

        <!-- Compact Live Caption / Recording Proof Strip -->
        @if (aiCall.callPhase() === 'CONNECTED' && latestSpokenLine(); as latest) {
          <button
            type="button"
            (click)="togglePanel('transcript')"
            class="mt-2 flex w-full items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-1.5 text-left hover:bg-slate-800/80 transition-colors"
          >
            <p class="truncate text-[11px] text-slate-100">
              <span class="font-bold text-sky-300 mr-1">{{ latest.role === 'AI' ? selectedVoiceMeta().personaBn : effectiveCallerName() }}:</span>
              {{ latest.text }}
            </p>
            <span class="text-[10px] font-semibold text-indigo-300 shrink-0">{{ i18n.bi('Open', 'দেখুন') }}</span>
          </button>
        } @else if (aiCall.callPhase() === 'ENDED' && aiCall.lastCompletedCallLog()?.hasRecording) {
          <div class="mt-2 flex items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-1.5">
            <span class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 truncate">
              <mat-icon class="!text-[15px] !w-4 !h-4 text-emerald-400 shrink-0">graphic_eq</mat-icon>
              {{ i18n.bi('Recording Proof Saved', 'কল রেকর্ডিং সেভ হয়েছে') }}
            </span>
            <button
              type="button"
              (click)="inspectRecording.emit(aiCall.lastCompletedCallLog()!)"
              class="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              <mat-icon class="!text-[13px] !w-3.5 !h-3.5">play_arrow</mat-icon>
              <span>{{ i18n.bi('Listen', 'শুনুন') }}</span>
            </button>
          </div>
        } @else if (aiCall.callerIdentity()?.mode === 'DEDICATED_BRAND') {
          <div class="mt-2 flex items-center justify-center">
            <button
              type="button"
              (click)="toggleInboundCallbackMode()"
              [disabled]="isCallBusy()"
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-50"
              [class]="
                inboundCallbackMode()
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
              "
            >
              <mat-icon class="!text-[13px] !w-3.5 !h-3.5">phone_callback</mat-icon>
              <span>
                {{
                  inboundCallbackMode()
                    ? i18n.bi('Mode: Inbound Customer Callback', 'মোড: ইনবাউন্ড কাস্টমার কলব্যাক')
                    : i18n.bi('Caller ID:', 'কলার আইডি:') + ' ' + formatGoogleBdPhone(aiCall.callerIdentity()!.activeCallerId)
                }}
              </span>
            </button>
          </div>
        }

        <!-- Reference-Matched 5-Button Hardware Bottom Dock (Or Incoming Accept/Decline) -->
        @if (aiCall.callPhase() === 'INCOMING') {
          <div class="mt-4 flex items-center justify-center gap-3.5">
            <button
              type="button"
              (click)="aiCall.declineIncomingCall()"
              class="call-capsule-end inline-flex h-[48px] items-center gap-2 rounded-full px-6 text-xs font-bold text-white transition-transform active:scale-95"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">call_end</mat-icon>
              <span>{{ i18n.bi('Decline', 'কেটে দিন') }}</span>
            </button>
            <button
              type="button"
              (click)="onAcceptIncoming()"
              class="call-capsule-start inline-flex h-[48px] items-center gap-2 rounded-full px-7 text-xs font-bold text-white transition-transform active:scale-95"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">call</mat-icon>
              <span>{{ i18n.bi('Accept & Talk', 'রিসিভ করুন') }}</span>
            </button>
          </div>
        } @else {
          <div class="mt-3.5 grid grid-cols-5 items-start gap-2 pt-1">
            <!-- 1. Mic -->
            <button
              type="button"
              (click)="aiCall.toggleMicMute()"
              [disabled]="aiCall.callPhase() !== 'CONNECTED'"
              class="group flex flex-col items-center gap-1.5 disabled:opacity-55"
              [title]="aiCall.micMuted() ? i18n.bi('Unmute Mic', 'মাইক চালু করুন') : i18n.bi('Mute Mic', 'মাইক মিউট করুন')"
            >
              <span
                [class]="
                  'glass-capsule flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-95 ' +
                  (aiCall.micMuted()
                    ? 'border-rose-400/60 bg-rose-950/60 text-rose-300'
                    : 'border-slate-600/60 text-slate-100')
                "
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">{{ aiCall.micMuted() ? 'mic_off' : 'mic' }}</mat-icon>
              </span>
              <span class="text-[10px] font-medium text-slate-300">{{ i18n.bi('Mic', 'মাইক') }}</span>
            </button>

            <!-- 2. Voice Studio -->
            <button
              type="button"
              (click)="togglePanel('voice')"
              class="group flex flex-col items-center gap-1.5"
              [title]="i18n.bi('Choose Male/Female Voice', 'ভয়েস পরিবর্তন করুন')"
            >
              <span
                [class]="
                  'glass-capsule flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-95 ' +
                  (activeDrawer() === 'voice'
                    ? 'border-sky-400/75 bg-sky-500/20 text-white'
                    : 'border-slate-600/60 text-slate-100')
                "
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">graphic_eq</mat-icon>
              </span>
              <span class="text-[10px] font-medium text-slate-300">{{ i18n.bi('Voice', 'ভয়েস') }}</span>
            </button>

            <!-- 3. Phonebook -->
            <button
              type="button"
              (click)="openDialpadSub('contacts')"
              class="group flex flex-col items-center gap-1.5"
              [title]="i18n.bi('Customer Phonebook', 'কাস্টমার ফোনবুক')"
            >
              <span
                [class]="
                  'glass-capsule flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-95 ' +
                  (activeDrawer() === 'dialpad' && dialpadSubTab() === 'contacts'
                    ? 'border-sky-400/75 bg-sky-500/20 text-white'
                    : 'border-slate-600/60 text-slate-100')
                "
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">contacts</mat-icon>
              </span>
              <span class="text-[10px] font-medium text-slate-300">{{ i18n.bi('Phonebook', 'ফোনবুক') }}</span>
            </button>

            <!-- 4. Keypad -->
            <button
              type="button"
              (click)="openDialpadSub('keypad')"
              class="group flex flex-col items-center gap-1.5"
              [title]="i18n.bi('Dialpad Keypad', 'ডায়ালপ্যাড')"
            >
              <span
                [class]="
                  'glass-capsule flex h-11 w-11 items-center justify-center rounded-full border transition-all active:scale-95 ' +
                  (activeDrawer() === 'dialpad' && dialpadSubTab() === 'keypad'
                    ? 'border-sky-400/75 bg-sky-500/20 text-white'
                    : 'border-slate-600/60 text-slate-100')
                "
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">dialpad</mat-icon>
              </span>
              <span class="text-[10px] font-medium text-slate-300">{{ i18n.bi('Keypad', 'কিপ্যাড') }}</span>
            </button>

            <!-- 5. Primary Circular Call / End Button -->
            @if (aiCall.callPhase() === 'CONNECTED' || aiCall.callPhase() === 'RINGING') {
              <button
                type="button"
                (click)="aiCall.endActiveCall()"
                class="group flex flex-col items-center gap-1.5"
                [title]="i18n.bi('End Call', 'কল কাটুন')"
              >
                <span class="call-capsule-end flex h-11 w-11 items-center justify-center rounded-full text-white transition-all active:scale-95">
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">call_end</mat-icon>
                </span>
                <span class="text-[10px] font-semibold text-rose-300">{{ i18n.bi('End', 'কাটুন') }}</span>
              </button>
            } @else {
              <button
                type="button"
                (click)="onPrimaryCallPress()"
                class="group flex flex-col items-center gap-1.5"
                [title]="i18n.bi('Start Live Call', 'কল শুরু করুন')"
              >
                <span class="call-capsule-start flex h-11 w-11 items-center justify-center rounded-full text-white transition-all active:scale-95">
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">call</mat-icon>
                </span>
                <span class="text-[10px] font-semibold text-emerald-300">{{ i18n.bi('Call', 'কল দিন') }}</span>
              </button>
            }
          </div>
        }
      </div>

      <!-- =================================================================== -->
      <!-- OVERLAY DRAWER 1: VOICE STUDIO (MIDNIGHT SLATE PALETTE)             -->
      <!-- =================================================================== -->
      @if (activeDrawer() === 'voice') {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close voice studio"
            (click)="activeDrawer.set('none')"
            class="fixed inset-0 bg-slate-950/70 backdrop-blur-xs cursor-default"
          ></button>
          <div class="relative z-10 w-full max-w-lg rounded-2xl border border-slate-700/80 bg-[#0f172a] p-5 text-white shadow-2xl space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-sm font-bold text-white">
                  {{ i18n.bi('Voice Studio · Female & Male Tones', 'ভয়েস স্টুডিও · ফিমেল ও মেইল কণ্ঠ') }}
                </p>
                <p class="text-[11px] text-slate-400">
                  {{ i18n.bi('Tap any character to select, or tap ▶ to hear an exact live-call Bangla preview.', 'যেকোনো কণ্ঠ সিলেক্ট করুন অথবা ▶ চেপে একদম লাইভ কলের মতো বাংলা স্যাম্পল শুনুন।') }}
                </p>
              </div>
              <button
                type="button"
                (click)="activeDrawer.set('none')"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <!-- Gender Segmented Tabs -->
              <div class="flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-700/80">
                <button
                  type="button"
                  (click)="setGenderTab('FEMALE')"
                  [attr.aria-pressed]="voiceGenderTab() === 'FEMALE'"
                  [class]="
                    'rounded-lg px-3 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ' +
                    (voiceGenderTab() === 'FEMALE'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-300 hover:text-white')
                  "
                >
                  {{ i18n.bi('Female (4)', 'ফিমেল (৪)') }}
                </button>
                <button
                  type="button"
                  (click)="setGenderTab('MALE')"
                  [attr.aria-pressed]="voiceGenderTab() === 'MALE'"
                  [class]="
                    'rounded-lg px-3 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ' +
                    (voiceGenderTab() === 'MALE'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-300 hover:text-white')
                  "
                >
                  {{ i18n.bi('Male (4)', 'মেইল (৪)') }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              @for (v of visibleVoices(); track v.id) {
                <div
                  [class]="
                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ' +
                    (selectedVoice() === v.id
                      ? 'border-sky-400/75 bg-sky-500/15 shadow-[0_0_0_1px_rgba(56,189,248,0.2)]'
                      : 'border-slate-700/75 bg-slate-800/50 hover:border-slate-600')
                  "
                >
                  <button
                    type="button"
                    (click)="selectVoice(v.id)"
                    class="min-w-0 flex-1 flex items-center gap-2 text-left"
                  >
                    <mat-icon
                      [class]="
                        '!text-[16px] !w-4 !h-4 shrink-0 ' +
                        (selectedVoice() === v.id ? 'text-sky-300' : 'text-slate-500')
                      "
                    >
                      {{ selectedVoice() === v.id ? 'check_circle' : 'radio_button_unchecked' }}
                    </mat-icon>
                    <div class="min-w-0">
                      <p class="text-[11px] font-bold text-white truncate">
                        {{ v.personaBn }} · {{ v.id }}
                      </p>
                      <p class="text-[10px] text-slate-400 truncate">
                        {{ i18n.bi(v.toneEn, v.toneBn) }}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    (click)="onPreviewVoice(v.id, $event)"
                    [disabled]="isCallBusy()"
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-800 text-slate-200 hover:border-sky-400/70 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-45 transition-colors"
                    [title]="i18n.bi('Listen to Bangla sample', 'বাংলা স্যাম্পল শুনুন')"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">
                      {{
                        aiCall.previewingVoice() === v.id
                          ? 'hourglass_top'
                          : aiCall.playingPreviewVoice() === v.id
                            ? 'stop'
                            : 'play_arrow'
                      }}
                    </mat-icon>
                  </button>
                </div>
              }
            </div>

            @if (canSaveVoiceAsDefault()) {
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <span class="text-[10px] text-slate-300 truncate">
                  {{ i18n.bi('Active for live test:', 'লাইভ টেস্টে সক্রিয়:') }}
                  <strong class="text-white">{{ selectedVoiceMeta().personaBn }} ({{ selectedVoice() }})</strong>
                </span>
                <button
                  type="button"
                  (click)="saveSelectedVoiceToAgent()"
                  [disabled]="savingVoiceDefault()"
                  class="rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/35 disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  {{ savingVoiceDefault() ? i18n.bi('Saving...', 'সেভ হচ্ছে...') : i18n.bi('Save as Agent Default', 'এজেন্ট ডিফল্ট সেভ করুন') }}
                </button>
              </div>
            }
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px]">
              <button
                type="button"
                (click)="aiCall.togglePhoneCallFilter()"
                class="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">hearing</mat-icon>
                <span>{{ aiCall.phoneCallFilterEnabled() ? i18n.bi('Phone EQ: On', 'ফোন ফিল্টার: অন') : i18n.bi('Phone EQ: Off', 'ফোন ফিল্টার: অফ') }}</span>
              </button>
              <button
                type="button"
                (click)="aiCall.toggleSpeakerMute()"
                class="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">{{ aiCall.speakerMuted() ? 'volume_off' : 'volume_up' }}</mat-icon>
                <span>{{ aiCall.speakerMuted() ? i18n.bi('Speaker Muted', 'স্পিকার মিউট') : i18n.bi('Speaker On', 'স্পিকার চালু') }}</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- =================================================================== -->
      <!-- OVERLAY DRAWER 2: KEYPAD & CUSTOMER PHONEBOOK                       -->
      <!-- =================================================================== -->
      @if (activeDrawer() === 'dialpad') {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close keypad and phonebook"
            (click)="activeDrawer.set('none')"
            class="fixed inset-0 bg-slate-950/70 backdrop-blur-xs cursor-default"
          ></button>
          <div class="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0f172a] p-5 text-white shadow-2xl space-y-3.5">
            <!-- Segmented Header: Keypad | Phonebook -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-700/80">
                <button
                  type="button"
                  (click)="dialpadSubTab.set('keypad')"
                  [attr.aria-pressed]="dialpadSubTab() === 'keypad'"
                  [class]="
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ' +
                    (dialpadSubTab() === 'keypad'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white')
                  "
                >
                  <mat-icon class="!text-[14px] !w-3.5 !h-3.5">dialpad</mat-icon>
                  <span>{{ i18n.bi('Keypad', 'ডায়ালপ্যাড') }}</span>
                </button>
                <button
                  type="button"
                  (click)="dialpadSubTab.set('contacts')"
                  [attr.aria-pressed]="dialpadSubTab() === 'contacts'"
                  [class]="
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ' +
                    (dialpadSubTab() === 'contacts'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white')
                  "
                >
                  <mat-icon class="!text-[14px] !w-3.5 !h-3.5">contacts</mat-icon>
                  <span>{{ i18n.bi('Phonebook', 'ফোনবুক') }} ({{ phonebookEntries().length }})</span>
                </button>
              </div>

              <button
                type="button"
                (click)="openManualDial.emit()"
                class="text-[11px] font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
              >
                {{ i18n.bi('Order details →', 'অর্ডার ডিটেইলস →') }}
              </button>
            </div>

            <!-- SUB-TAB A: NUMERIC KEYPAD -->
            @if (dialpadSubTab() === 'keypad') {
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5">
                  <div class="min-w-0 flex-1 text-center">
                    @if (dialedDigits()) {
                      <p class="font-mono text-xl font-bold tracking-wider text-white tabular-nums truncate">
                        {{ formatGoogleBdPhone(dialedDigits()) }}
                      </p>
                    } @else {
                      <p class="font-mono text-sm text-slate-500 tabular-nums">
                        +880 1XXX-XXXXXX
                      </p>
                    }
                  </div>

                  @if (dialedDigits()) {
                    <div class="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        (click)="backspaceDigit()"
                        class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                        [title]="i18n.bi('Backspace', 'মুছুন')"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">backspace</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="clearDialedDigits()"
                        class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                        [title]="i18n.bi('Clear number', 'সব মুছুন')"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
                      </button>
                    </div>
                  }
                </div>

                @if (keypadMatchedContact(); as match) {
                  <button
                    type="button"
                    (click)="selectPhonebookEntry(match)"
                    class="flex w-full items-center justify-between gap-2.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-left hover:bg-sky-500/20 transition-colors"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ' + match.avatarClass">
                        {{ match.initials }}
                      </div>
                      <div class="min-w-0">
                        <p class="text-[11px] font-bold text-white truncate">{{ match.name }}</p>
                        <p class="font-mono text-[10px] text-slate-300 tabular-nums truncate">
                          {{ match.formattedPhone }} · {{ match.metaText }}
                        </p>
                      </div>
                    </div>
                    <span class="text-[10px] font-semibold text-sky-300 whitespace-nowrap">
                      {{ i18n.bi('Select', 'সিলেক্ট') }}
                    </span>
                  </button>
                } @else if (dialedDigits().length >= 5) {
                  <div class="flex items-center gap-2">
                    <input
                      type="text"
                      [value]="customDialedName()"
                      (input)="customDialedName.set($any($event.target).value)"
                      [placeholder]="i18n.bi('Optional caller name (e.g. Rahim)', 'কাস্টমারের নাম (ঐচ্ছিক, যেমন: রহিম)')"
                      class="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      (click)="onPrimaryCallPress()"
                      class="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap transition-colors"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                      <span>{{ i18n.bi('Dial', 'কল দিন') }}</span>
                    </button>
                  </div>
                }

                <div class="grid grid-cols-3 gap-2">
                  @for (k of dialpadKeys; track k.digit) {
                    <button
                      type="button"
                      (click)="pressDialKey(k)"
                      class="dialpad-key flex h-12 flex-col items-center justify-center rounded-2xl border border-slate-700/75 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      <span class="font-mono text-[17px] font-bold leading-none text-white tabular-nums">
                        {{ k.digit }}
                      </span>
                      @if (k.letters) {
                        <span class="mt-0.5 text-[9px] font-semibold tracking-[0.14em] text-slate-400 leading-none">
                          {{ k.letters }}
                        </span>
                      }
                    </button>
                  }
                </div>
              </div>
            }

            <!-- SUB-TAB B: PHONEBOOK CONTACTS LIST -->
            @if (dialpadSubTab() === 'contacts') {
              <div class="space-y-2.5">
                <div class="relative">
                  <mat-icon class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[16px] !w-4 !h-4 text-slate-400">
                    search
                  </mat-icon>
                  <input
                    type="text"
                    [value]="contactSearch()"
                    (input)="contactSearch.set($any($event.target).value)"
                    [placeholder]="i18n.bi('Search contact name, +880 number, or order #...', 'নাম, মোবাইল নাম্বার বা অর্ডার নাম্বার খুঁজুন...')"
                    class="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div class="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  @for (entry of filteredPhonebookEntries(); track entry.key) {
                    <div
                      [class]="
                        'flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors ' +
                        (isPhonebookEntrySelected(entry)
                          ? 'border-sky-400/75 bg-sky-500/15'
                          : 'border-slate-700/75 bg-slate-800/45 hover:border-slate-600 hover:bg-slate-800/75')
                      "
                    >
                      <button
                        type="button"
                        (click)="selectPhonebookEntry(entry)"
                        class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <div [class]="'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ' + entry.avatarClass">
                          {{ entry.initials }}
                        </div>
                        <div class="min-w-0 flex-1">
                          <div class="flex items-center gap-1.5 min-w-0">
                            <p class="text-[11px] font-bold text-white truncate">{{ entry.name }}</p>
                            @if (isPhonebookEntrySelected(entry)) {
                              <mat-icon class="!text-[14px] !w-3.5 !h-3.5 text-sky-300 shrink-0">check_circle</mat-icon>
                            }
                          </div>
                          <p class="font-mono text-[11px] font-medium text-slate-300 tabular-nums truncate">
                            {{ entry.formattedPhone }}
                          </p>
                          <p class="text-[10px] text-slate-400 truncate">
                            {{ entry.metaText }} · {{ entry.statusLabel }}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        (click)="selectAndCallEntry(entry, $event)"
                        [disabled]="isCallBusy()"
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-45 transition-colors"
                        [title]="i18n.bi('Call this customer now', 'এখনই কল দিন')"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">call</mat-icon>
                      </button>
                    </div>
                  } @empty {
                    <div class="rounded-xl border border-dashed border-slate-700 py-5 text-center text-[11px] text-slate-400">
                      {{ i18n.bi('No contacts match your search.', 'কোনো কন্টাক্ট পাওয়া যায়নি।') }}
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Shared Incoming Virtual Call & Retry Simulation Actions -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <label class="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  [checked]="incomingMode()"
                  (change)="incomingMode.set($any($event.target).checked)"
                  class="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-sky-400"
                />
                <span class="text-[11px] text-slate-300">
                  {{ i18n.bi('Ring as Virtual Incoming Call', 'ভার্চুয়াল ইনকামিং রিং') }}
                </span>
              </label>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="simulateNoAnswer.emit(); activeDrawer.set('none')"
                  class="text-[10px] font-semibold text-slate-400 hover:text-white"
                >
                  {{ i18n.bi('Test Retry', 'রিট্রাই টেস্ট') }}
                </button>
                <button
                  type="button"
                  (click)="activeDrawer.set('none')"
                  class="rounded-lg border border-slate-700 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/10"
                >
                  {{ i18n.bi('Close', 'বন্ধ করুন') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- OVERLAY DRAWER 3: LIVE CONVERSATION TRANSCRIPT & ORDER AUTO-SYNC -->
      @if (activeDrawer() === 'transcript') {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close live transcript"
            (click)="activeDrawer.set('none')"
            class="fixed inset-0 bg-slate-950/70 backdrop-blur-xs cursor-default"
          ></button>
          <div class="relative z-10 w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl border border-slate-700/80 bg-[#0f172a] p-5 text-white shadow-2xl space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-white">
                  {{ i18n.bi('Live Conversation & Auto-Sync', 'লাইভ কথোপকথন ও অর্ডার সিঙ্ক') }}
                </span>
                @if (aiCall.lastSyncedOutcome(); as out) {
                  <span class="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    {{ out }}
                  </span>
                }
              </div>
              <button
                type="button"
                (click)="activeDrawer.set('none')"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <div class="max-h-48 overflow-y-auto space-y-2 pr-1">
              @for (line of aiCall.transcript(); track $index) {
                @if (line.role === 'SYSTEM') {
                  <p class="text-center text-[10px] text-slate-400 py-0.5">{{ line.text }}</p>
                } @else if (line.role === 'AI') {
                  <div class="flex justify-start">
                    <div class="max-w-[88%] rounded-xl rounded-tl-sm bg-slate-800/90 border border-slate-700/80 px-3 py-2 text-[11px] leading-relaxed text-slate-100">
                      <span class="block text-[9px] font-semibold text-sky-300 mb-0.5">
                        {{ selectedVoiceMeta().personaBn }} · {{ selectedVoice() }}
                      </span>
                      {{ line.text }}
                    </div>
                  </div>
                } @else {
                  <div class="flex justify-end">
                    <div class="max-w-[88%] rounded-xl rounded-tr-sm bg-indigo-500/25 border border-indigo-400/35 px-3 py-2 text-[11px] leading-relaxed text-white">
                      <span class="block text-[9px] font-semibold text-indigo-200 mb-0.5">
                        {{ effectiveCallerName() }}
                      </span>
                      {{ line.text }}
                    </div>
                  </div>
                }
              }
            </div>

            @if (aiCall.callPhase() === 'CONNECTED') {
              <div class="flex flex-wrap gap-1.5">
                @for (q of quickReplies; track q) {
                  <button
                    type="button"
                    (click)="sendQuickReply(q)"
                    [disabled]="aiCall.smartBusy()"
                    class="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[10px] text-slate-200 hover:bg-slate-700 disabled:opacity-45 transition-colors"
                  >
                    {{ q }}
                  </button>
                }
              </div>

              <form [formGroup]="replyForm" (ngSubmit)="submitTextReply()" class="flex items-center gap-2">
                <input
                  type="text"
                  formControlName="text"
                  [placeholder]="i18n.bi('Speak via mic or type customer reply...', 'মাইকে বলুন অথবা কাস্টমারের উত্তর লিখুন...')"
                  class="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="submit"
                  [disabled]="aiCall.smartBusy()"
                  class="rounded-xl bg-white px-3.5 py-2 text-[11px] font-bold text-slate-950 hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  {{ i18n.bi('Send', 'পাঠান') }}
                </button>
              </form>
            }

            @if (aiCall.callPhase() === 'ENDED') {
              @if (aiCall.lastCompletedCallLog(); as endedLog) {
                @if (endedLog.hasRecording) {
                  <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-emerald-400 shrink-0">graphic_eq</mat-icon>
                      <div class="min-w-0">
                        <p class="text-[11px] font-semibold text-white truncate">
                          {{ i18n.bi('Call Recording Proof Saved', 'কল রেকর্ডিং প্রুফ সেভ হয়েছে') }}
                        </p>
                        <p class="font-mono text-[10px] text-slate-400 tabular-nums">
                          {{ endedLog.recordingDurationSeconds || endedLog.durationSeconds }}s · {{ i18n.bi('Customer + AI Audio', 'কাস্টমার + AI ভয়েস') }}
                        </p>
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        (click)="inspectRecording.emit(endedLog)"
                        class="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">play_arrow</mat-icon>
                        <span>{{ i18n.bi('Listen', 'শুনুন') }}</span>
                      </button>
                      <button
                        type="button"
                        (click)="aiCall.downloadCallRecording(endedLog)"
                        class="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:bg-slate-800 transition-colors"
                        [title]="i18n.bi('Download Audio Proof', 'রেকর্ডিং ডাউনলোড করুন')"
                      >
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">download</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              }
            }

            <!-- Manual Order Outcome Override Bar -->
            <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
              <span class="text-[10px] text-slate-400 mr-1">{{ i18n.bi('Sync:', 'সিঙ্ক:') }}</span>
              <button
                type="button"
                (click)="applyManualOutcome('CONFIRMED')"
                class="rounded-lg bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
              >
                {{ i18n.bi('Confirm', 'কনফার্ম') }}
              </button>
              <button
                type="button"
                (click)="applyManualOutcome('HOLD')"
                class="rounded-lg bg-amber-500/20 border border-amber-400/35 px-2.5 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/30"
              >
                {{ i18n.bi('Hold', 'হোল্ড') }}
              </button>
              <button
                type="button"
                (click)="applyManualOutcome('CANCELLED')"
                class="rounded-lg bg-rose-500/20 border border-rose-400/35 px-2.5 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/30"
              >
                {{ i18n.bi('Cancel', 'ক্যান্সেল') }}
              </button>
              <button
                type="button"
                (click)="applyManualOutcome('CALLBACK_SCHEDULED')"
                class="rounded-lg bg-sky-500/20 border border-sky-400/35 px-2.5 py-1 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/30"
              >
                {{ i18n.bi('Callback +5d', 'কলব্যাক +৫দিন') }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class LiveCallDialerComponent {
  readonly aiCall = inject(AiCallAgentService);
  readonly i18n = inject(AdminI18nService);
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);

  readonly activeAgent = input<AiCallAgentProfile | null>(null);
  readonly targetContext = input.required<LiveCallContextInput>();
  readonly orders = input<StoreOrder[]>([]);
  readonly incompleteOrders = input<IncompleteOrder[]>([]);
  readonly selectedOrderId = input<string>('');
  readonly selectedIncompleteId = input<string>('');

  readonly orderSelected = output<string>();
  readonly incompleteSelected = output<string>();
  readonly openManualDial = output<void>();
  readonly simulateNoAnswer = output<void>();
  readonly callError = output<string>();
  readonly inspectRecording = output<AiCallLog>();

  readonly activeDrawer = signal<'none' | 'voice' | 'dialpad' | 'transcript'>('none');
  readonly dialpadSubTab = signal<'keypad' | 'contacts'>('keypad');
  readonly voiceGenderTab = signal<'FEMALE' | 'MALE'>('FEMALE');
  readonly selectedVoice = signal<AiVoiceName>('Kore');
  readonly savingVoiceDefault = signal<boolean>(false);
  readonly transcriptOpen = signal<boolean>(true);
  readonly incomingMode = signal<boolean>(false);
  readonly inboundCallbackMode = signal<boolean>(false);
  readonly selectedTier = signal<AiVoiceEngineTier>('ULTRA_HUMAN_LIVE');

  // Google Dialer Keypad & Phonebook Signals
  readonly dialedDigits = signal<string>('');
  readonly customDialedName = signal<string>('');
  readonly contactSearch = signal<string>('');

  readonly replyForm = this.fb.nonNullable.group({
    text: [''],
  });

  readonly dialpadKeys = DIALPAD_KEYS;
  readonly leftWaveHeights = [3, 5, 9, 16, 26, 40, 52, 62, 44, 30, 18, 10, 5];
  readonly rightWaveHeights = [5, 10, 18, 30, 44, 62, 52, 40, 26, 16, 9, 5, 3];

  readonly quickReplies = [
    'হ্যাঁ অর্ডার কনফার্ম',
    'ডেলিভারি কত সময়?',
    'ক্যান্সেল করতে চাই',
    '৫ দিন পর কল দিয়েন',
  ];

  private lastSyncedAgentKey = '';
  private dtmfCtx: AudioContext | null = null;

  readonly visibleVoices = computed(() =>
    AI_VOICE_CATALOG.filter((v) => v.gender === this.voiceGenderTab()),
  );

  readonly selectedVoiceMeta = computed(
    () => AI_VOICE_CATALOG.find((v) => v.id === this.selectedVoice()) ?? AI_VOICE_CATALOG[0],
  );

  readonly canSaveVoiceAsDefault = computed(() => {
    const ag = this.activeAgent();
    return Boolean(ag && ag.voiceName !== this.selectedVoice());
  });

  readonly isCallBusy = computed(() => {
    const p = this.aiCall.callPhase();
    return p === 'INCOMING' || p === 'RINGING' || p === 'CONNECTED';
  });

  readonly isWaveAnimated = computed(() => {
    const p = this.aiCall.callPhase();
    if (p === 'INCOMING' || p === 'RINGING') return true;
    if (this.aiCall.previewingVoice() !== null || this.aiCall.playingPreviewVoice() !== null) {
      return true;
    }
    if (p === 'CONNECTED') {
      return this.aiCall.aiSpeaking() || (this.aiCall.micActive() && !this.aiCall.micMuted());
    }
    return false;
  });

  readonly orbAuraScale = computed(() => {
    const lvl = this.aiCall.liveAudioLevel();
    if (this.aiCall.aiSpeaking() || lvl > 0.1) {
      return Number((1.05 + lvl * 0.35).toFixed(2));
    }
    return this.aiCall.callPhase() === 'INCOMING' ? 1.22 : 1;
  });

  readonly latestSpokenLine = computed(() => {
    const list = this.aiCall.transcript();
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].role === 'AI' || list[i].role === 'CUSTOMER') {
        return list[i];
      }
    }
    return null;
  });

  readonly formattedTimer = computed(() => {
    const total = this.aiCall.elapsedSeconds();
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  });

  readonly phonebookEntries = computed<PhonebookEntry[]>(() => {
    const list: PhonebookEntry[] = [];

    for (const ord of this.orders()) {
      list.push({
        key: `order_${ord.id}`,
        kind: 'ORDER',
        sourceId: ord.id,
        name: ord.customerName || 'Customer',
        initials: this.extractInitials(ord.customerName || 'C'),
        avatarClass: this.pickAvatarClass(ord.customerName || ord.id),
        rawPhone: ord.customerPhone || '',
        formattedPhone: this.formatGoogleBdPhone(ord.customerPhone || ''),
        metaText: `${ord.orderNumber} · ৳${Number(ord.grandTotal || 0).toLocaleString()}`,
        amount: Number(ord.grandTotal || 0),
        statusLabel: ord.orderStatus,
      });
    }

    for (const inc of this.incompleteOrders()) {
      list.push({
        key: `inc_${inc.id}`,
        kind: 'INCOMPLETE',
        sourceId: inc.id,
        name: inc.customerName || 'Cart Lead',
        initials: this.extractInitials(inc.customerName || 'CL'),
        avatarClass: this.pickAvatarClass(inc.customerName || inc.id),
        rawPhone: inc.customerPhone || '',
        formattedPhone: this.formatGoogleBdPhone(inc.customerPhone || ''),
        metaText: `Abandoned Cart · ৳${Number(inc.estimatedTotal || 0).toLocaleString()}`,
        amount: Number(inc.estimatedTotal || 0),
        statusLabel: inc.status,
      });
    }

    // Always include default sample test customer cleanly
    list.push({
      key: 'sample_default',
      kind: 'SAMPLE',
      sourceId: '',
      name: 'Tanvir Ahmed',
      initials: 'TA',
      avatarClass: AVATAR_PALETTE[0],
      rawPhone: '01711223344',
      formattedPhone: '+880 1711-223344',
      metaText: 'Sample Order · ৳2,210',
      amount: 2210,
      statusLabel: 'COD DEMO',
    });

    return list;
  });

  readonly filteredPhonebookEntries = computed(() => {
    const q = this.contactSearch().trim().toLowerCase();
    const digitsQ = q.replace(/\D/g, '');
    const all = this.phonebookEntries();
    if (!q) return all;
    return all.filter((item) => {
      if (item.name.toLowerCase().includes(q) || item.metaText.toLowerCase().includes(q)) {
        return true;
      }
      if (digitsQ && item.rawPhone.replace(/\D/g, '').includes(digitsQ)) {
        return true;
      }
      return item.formattedPhone.toLowerCase().includes(q);
    });
  });

  readonly keypadMatchedContact = computed<PhonebookEntry | null>(() => {
    const digits = this.dialedDigits().replace(/\D/g, '');
    if (digits.length < 3) return null;
    return (
      this.phonebookEntries().find((item) => item.rawPhone.replace(/\D/g, '').includes(digits)) ?? null
    );
  });

  readonly formattedActivePhone = computed(() => {
    const dialed = this.dialedDigits().trim();
    if (dialed.length >= 4) {
      return this.formatGoogleBdPhone(dialed);
    }
    return this.formatGoogleBdPhone(this.targetContext().customerPhone);
  });

  readonly effectiveCallerName = computed(() => {
    const dialed = this.dialedDigits().trim();
    if (dialed.length >= 4) {
      const match = this.keypadMatchedContact();
      if (match) return match.name;
      const customName = this.customDialedName().trim();
      return customName || this.i18n.bi('Dialed Number', 'ডায়াল করা নাম্বার');
    }
    return this.targetContext().customerName;
  });

  readonly effectiveGrandTotal = computed(() => {
    const dialed = this.dialedDigits().trim();
    if (dialed.length >= 4) {
      return this.keypadMatchedContact()?.amount ?? 0;
    }
    return Number(this.targetContext().grandTotal || 0);
  });

  constructor() {
    // Sync simulator voice ONLY when switching to a genuinely different agent profile or saved agent voice.
    // Never tracks isCallBusy() and never resets on background object reference refreshes.
    effect(() => {
      const ag = this.activeAgent();
      if (!ag) return;
      const syncKey = `${ag.id}::${ag.voiceName || 'Kore'}`;
      if (syncKey !== this.lastSyncedAgentKey) {
        this.lastSyncedAgentKey = syncKey;
        const nextVoice: AiVoiceName = ag.voiceName || 'Kore';
        this.selectedVoice.set(nextVoice);
        const meta = AI_VOICE_CATALOG.find((v) => v.id === nextVoice);
        if (meta) {
          this.voiceGenderTab.set(meta.gender);
        }
      }
    });
  }

  computeBarHeight(baseHeight: number, index: number): number {
    const lvl = this.aiCall.liveAudioLevel();
    if (!this.isWaveAnimated() || lvl <= 0.04) {
      return baseHeight;
    }
    const harmonic = 0.8 + (index % 3) * 0.14;
    const boosted = baseHeight * (0.72 + lvl * 0.62 * harmonic);
    return Math.max(4, Math.min(68, Math.round(boosted)));
  }

  togglePanel(panel: 'voice' | 'dialpad' | 'transcript'): void {
    this.activeDrawer.update((cur) => (cur === panel ? 'none' : panel));
  }

  toggleInboundCallbackMode(): void {
    this.inboundCallbackMode.update((cur) => !cur);
  }

  startInboundCallbackTest(): void {
    this.inboundCallbackMode.set(true);
    void this.onPrimaryCallPress();
  }

  openDialpadSub(sub: 'keypad' | 'contacts'): void {
    this.dialpadSubTab.set(sub);
    this.activeDrawer.set('dialpad');
  }

  setGenderTab(gender: 'FEMALE' | 'MALE'): void {
    this.voiceGenderTab.set(gender);
  }

  selectVoice(voiceName: AiVoiceName): void {
    this.selectedVoice.set(voiceName);
    const meta = AI_VOICE_CATALOG.find((v) => v.id === voiceName);
    if (meta) {
      this.voiceGenderTab.set(meta.gender);
    }
  }

  async onPreviewVoice(voiceName: AiVoiceName, ev?: Event): Promise<void> {
    ev?.stopPropagation();
    this.selectVoice(voiceName);
    await this.aiCall.previewVoiceSample(voiceName);
  }

  async saveSelectedVoiceToAgent(): Promise<void> {
    const ag = this.activeAgent();
    if (!ag || this.savingVoiceDefault()) return;
    const voice = this.selectedVoice();
    const meta = this.selectedVoiceMeta();
    this.savingVoiceDefault.set(true);
    try {
      this.lastSyncedAgentKey = `${ag.id}::${voice}`;
      await this.aiCall.saveAgent({
        id: ag.id,
        voiceName: voice,
        personaName: meta.personaBn,
      });
    } catch (err) {
      this.callError.emit(err instanceof Error ? err.message : 'Unable to save default voice.');
    } finally {
      this.savingVoiceDefault.set(false);
    }
  }

  pressDialKey(key: DialpadKey): void {
    if (this.dialedDigits().length >= 16) return;
    this.dialedDigits.update((cur) => cur + key.digit);
    this.playDtmfTone(key.freqLow, key.freqHigh);
  }

  backspaceDigit(): void {
    this.dialedDigits.update((cur) => cur.slice(0, -1));
  }

  clearDialedDigits(): void {
    this.dialedDigits.set('');
    this.customDialedName.set('');
  }

  selectPhonebookEntry(entry: PhonebookEntry): void {
    this.dialedDigits.set('');
    this.customDialedName.set('');
    if (entry.kind === 'ORDER') {
      this.orderSelected.emit(entry.sourceId);
    } else if (entry.kind === 'INCOMPLETE') {
      this.incompleteSelected.emit(entry.sourceId);
    } else {
      this.orderSelected.emit('');
    }
  }

  selectAndCallEntry(entry: PhonebookEntry, ev: Event): void {
    ev.stopPropagation();
    this.selectPhonebookEntry(entry);
    setTimeout(() => {
      void this.onPrimaryCallPress();
    }, 30);
  }

  isPhonebookEntrySelected(entry: PhonebookEntry): boolean {
    if (this.dialedDigits().trim().length >= 4) return false;
    if (entry.kind === 'ORDER') {
      return this.selectedOrderId() === entry.sourceId;
    }
    if (entry.kind === 'INCOMPLETE') {
      return this.selectedIncompleteId() === entry.sourceId;
    }
    return !this.selectedOrderId() && !this.selectedIncompleteId();
  }

  formatGoogleBdPhone(raw: string): string {
    const clean = String(raw || '').trim();
    if (!clean) return '—';
    const hasPlus = clean.startsWith('+');
    const digits = clean.replace(/[^\d*#]/g, '');
    if (!digits) return clean;

    // Complete 11-digit BD mobile (01XXXXXXXXX) -> +880 1XXX-XXXXXX
    if (digits.length === 11 && digits.startsWith('01')) {
      return `+880 ${digits.slice(1, 5)}-${digits.slice(5)}`;
    }
    // Complete 13-digit BD mobile (8801XXXXXXXXX) -> +880 1XXX-XXXXXX
    if (digits.length === 13 && digits.startsWith('8801')) {
      return `+880 ${digits.slice(3, 7)}-${digits.slice(7)}`;
    }
    // Complete 11-digit IPTSP (096XXXXXXXX) -> 096XX-XXXXXX
    if (digits.length === 11 && digits.startsWith('096')) {
      return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    // Live partial typing format for BD numbers starting with 01
    if (digits.startsWith('01') && digits.length > 5 && digits.length < 11) {
      return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    // Live partial typing format for 880...
    if (digits.startsWith('880') && digits.length > 3) {
      const rest = digits.slice(3);
      return rest.length > 4
        ? `+880 ${rest.slice(0, 4)}-${rest.slice(4)}`
        : `+880 ${rest}`;
    }
    return hasPlus ? `+${digits}` : digits;
  }

  toggleEngineTier(): void {
    this.selectedTier.update((cur) =>
      cur === 'ULTRA_HUMAN_LIVE' ? 'SMART_LOW_COST' : 'ULTRA_HUMAN_LIVE',
    );
  }

  onOrbPress(): void {
    const phase = this.aiCall.callPhase();
    if (phase === 'INCOMING') {
      void this.onAcceptIncoming();
      return;
    }
    if (phase === 'CONNECTED' || phase === 'RINGING') {
      void this.aiCall.endActiveCall();
      return;
    }
    void this.onPrimaryCallPress();
  }

  async onPrimaryCallPress(): Promise<void> {
    if (this.incomingMode()) {
      this.onRingVirtualPress();
      return;
    }
    this.activeDrawer.set('none');
    this.transcriptOpen.set(true);
    try {
      await this.aiCall.startSimulatedCall(this.buildMergedContext(), {
        enableMicrophone: true,
        forceTier: this.selectedTier(),
      });
    } catch (err) {
      this.callError.emit(err instanceof Error ? err.message : 'Unable to start voice call.');
    }
  }

  onRingVirtualPress(): void {
    this.activeDrawer.set('none');
    this.transcriptOpen.set(true);
    this.aiCall.triggerIncomingVirtualCall(this.buildMergedContext(), {
      enableMicrophone: true,
      forceTier: this.selectedTier(),
    });
  }

  async onAcceptIncoming(): Promise<void> {
    this.activeDrawer.set('none');
    this.transcriptOpen.set(true);
    try {
      await this.aiCall.acceptIncomingCall();
    } catch (err) {
      this.callError.emit(err instanceof Error ? err.message : 'Unable to connect voice call.');
    }
  }

  async sendQuickReply(text: string): Promise<void> {
    await this.aiCall.sendLiveTextOrSmartTurn(text);
  }

  async submitTextReply(): Promise<void> {
    const text = this.replyForm.controls.text.value.trim();
    if (!text) return;
    this.replyForm.controls.text.setValue('');
    await this.aiCall.sendLiveTextOrSmartTurn(text);
  }

  async applyManualOutcome(outcome: AiCallOutcome): Promise<void> {
    await this.aiCall.endActiveCall(outcome);
  }

  private buildMergedContext(): LiveCallContextInput {
    const ag = this.activeAgent();
    const base = this.targetContext();
    const dialed = this.dialedDigits().trim();

    const callDirection: 'OUTBOUND' | 'INBOUND_CALLBACK' = this.inboundCallbackMode()
      ? 'INBOUND_CALLBACK'
      : 'OUTBOUND';
    const callerIdNumber = this.aiCall.callerIdentity()?.activeCallerId;

    if (dialed.length >= 4) {
      const match = this.keypadMatchedContact();
      if (match && match.kind === 'ORDER') {
        const ord = this.orders().find((o) => o.id === match.sourceId);
        if (ord) {
          return {
            ...this.aiCall.buildOrderContext(ord, ag?.mode || base.mode),
            agentId: ag?.id || base.agentId,
            agentName: ag?.name || base.agentName,
            voiceName: this.selectedVoice(),
            callDirection,
            callerIdNumber,
          };
        }
      }
      if (match && match.kind === 'INCOMPLETE') {
        const inc = this.incompleteOrders().find((i) => i.id === match.sourceId);
        if (inc) {
          return {
            ...this.aiCall.buildIncompleteContext(inc),
            agentId: ag?.id || base.agentId,
            agentName: ag?.name || base.agentName,
            voiceName: this.selectedVoice(),
            callDirection,
            callerIdNumber,
          };
        }
      }
      return {
        agentId: ag?.id || base.agentId,
        agentName: ag?.name || base.agentName,
        voiceName: this.selectedVoice(),
        mode: ag?.mode || base.mode,
        callDirection,
        callerIdNumber,
        customerName: this.customDialedName().trim() || 'Customer',
        customerPhone: dialed,
        paymentMethod: 'COD',
      };
    }

    return {
      ...base,
      agentId: ag?.id || base.agentId,
      agentName: ag?.name || base.agentName,
      voiceName: this.selectedVoice(),
      mode: ag?.mode || base.mode,
      callDirection,
      callerIdNumber,
    };
  }

  private extractInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CU';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  private pickAvatarClass(seed: string): string {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  }

  private playDtmfTone(freqLow: number, freqHigh: number): void {
    if (!isPlatformBrowser(this.platformId) || this.aiCall.speakerMuted()) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!this.dtmfCtx || this.dtmfCtx.state === 'closed') {
        this.dtmfCtx = new AudioCtor();
      }
      if (this.dtmfCtx.state === 'suspended') {
        void this.dtmfCtx.resume();
      }
      const now = this.dtmfCtx.currentTime;
      const gain = this.dtmfCtx.createGain();
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
      gain.connect(this.dtmfCtx.destination);

      const osc1 = this.dtmfCtx.createOscillator();
      const osc2 = this.dtmfCtx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freqLow, now);
      osc2.frequency.setValueAtTime(freqHigh, now);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.09);
      osc2.stop(now + 0.09);
    } catch {
      // Ignore audio autoplay restriction on subtle keypad tap tone
    }
  }
}
