import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FirebaseService } from '../../../core/firebase/firebase.service';
import type {
  AiCallExhaustedAction,
  AiCallLog,
  AiCallMinutePack,
  AiCallWallet,
  AiVoiceProvider,
  DedicatedNumberItem,
  DedicatedNumberOrder,
  DedicatedNumberTier,
  IptspProviderId,
  PlatformAiCallSettings,
} from '../../../core/models/saas.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';

interface SuperAdminAiVoiceOverview {
  platformSettings: PlatformAiCallSettings;
  wallets: AiCallWallet[];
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
}

type VoiceHubTab = 'settings' | 'numbers' | 'kyc_orders' | 'wallets' | 'ledger';
type SettingsSection = 'voice' | 'sip_rates' | 'retry' | 'packs';
type PoolSidePanel = 'add_edit' | 'assign';

function buildSmoothAreaPath(values: number[], width = 72, height = 30): { line: string; area: string; endX: number; endY: number } {
  const safe = values.length >= 2 ? values : [0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(1, ...safe);
  const padX = 3;
  const padTop = 4;
  const padBot = 3;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBot;
  const stepX = usableW / (safe.length - 1);

  const pts = safe.map((v, i) => ({
    x: Number((padX + i * stepX).toFixed(1)),
    y: Number((height - padBot - (Math.max(0, v) / maxVal) * usableH).toFixed(1)),
  }));

  let line = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = Number(((p0.x + p1.x) / 2).toFixed(1));
    line += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const last = pts[pts.length - 1];
  const area = `${line} L ${last.x} ${height} L ${pts[0].x} ${height} Z`;
  return { line, area, endX: last.x, endY: last.y };
}

@Component({
  selector: 'app-super-admin-ai-voice-hub',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Viewport-Locked Single-Screen Workbench on Desktop (Internal Panes Scroll, Main Page Stays Fixed) -->
    <div class="flex flex-col gap-3.5 lg:h-[calc(100dvh-108px)] lg:overflow-hidden">
      <!-- COMPACT TOP BAR: Title + Main Tabs + Refresh -->
      <div class="shrink-0 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
        <div class="min-w-0">
          <h1 class="text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-tight truncate">
            {{ i18n.bi('AI Voice Call Hub & 096xx Telephony', 'AI ভয়েস কল হাব ও 096xx টেলিফোনি') }}
          </h1>
          <p class="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
            {{ i18n.bi('Central voice engine, shared 096xx SIP trunk, global auto-retry rules, number pool & BTRC KYC.', 'সেন্ট্রাল ভয়েস ইঞ্জিন, শেয়ার্ড 096xx ট্রাংক, গ্লোবাল রিট্রাই রুল, নাম্বার পুল ও KYC পরিচালনা।') }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <div class="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-1 overflow-x-auto max-w-full">
            <button type="button" (click)="activeTab.set('settings')" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer" [class]="tabButtonClass('settings')">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">tune</mat-icon>
              <span>{{ i18n.bi('Voice & SIP', 'ভয়েস ও SIP') }}</span>
            </button>
            <button type="button" (click)="activeTab.set('numbers')" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer" [class]="tabButtonClass('numbers')">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">dialpad</mat-icon>
              <span>{{ i18n.bi('096xx Pool', '096xx পুল') }}</span>
            </button>
            <button type="button" (click)="activeTab.set('kyc_orders')" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer" [class]="tabButtonClass('kyc_orders')">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">verified_user</mat-icon>
              <span>{{ i18n.bi('KYC Queue', 'KYC কিউ') }}</span>
              @if ((overview()?.totals?.pendingNumberOrdersCount ?? 0) > 0) {
                <span class="rounded bg-amber-500 px-1.5 py-0.5 text-[9.5px] font-black text-white leading-none tabular-nums">
                  {{ overview()?.totals?.pendingNumberOrdersCount }}
                </span>
              }
            </button>
            <button type="button" (click)="activeTab.set('wallets')" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer" [class]="tabButtonClass('wallets')">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">account_balance_wallet</mat-icon>
              <span>{{ i18n.bi('Wallets', 'ওয়ালেট') }}</span>
            </button>
            <button type="button" (click)="activeTab.set('ledger')" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer" [class]="tabButtonClass('ledger')">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">history</mat-icon>
              <span>{{ i18n.bi('Ledger', 'লেজার') }}</span>
            </button>
          </div>

          <button
            type="button"
            (click)="loadOverview()"
            [disabled]="loading()"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141720] px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <mat-icon class="!text-[15px] !w-4 !h-4" [class.animate-spin]="loading()">refresh</mat-icon>
            <span class="hidden sm:inline">{{ i18n.bi('Refresh', 'রিফ্রেশ') }}</span>
          </button>
        </div>
      </div>

      <!-- 6 REAL-TIME DATA-DRIVEN KPI CARDS (Cohesive Neutral Surfaces + Live Area/Bar Visuals) -->
      <div class="shrink-0 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <!-- 1. Total AI Calls -->
        <div class="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('Total AI Calls', 'মোট AI কল') }}</p>
            <p class="mt-0.5 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums leading-tight">
              {{ overview()?.totals?.totalCalls ?? 0 | number }}
            </p>
            <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
              {{ overview()?.totals?.liveCallsCount ?? 0 }} Live · {{ overview()?.totals?.smartCallsCount ?? 0 }} Smart
            </p>
          </div>
          <svg class="h-8 w-16 shrink-0" viewBox="0 0 72 30" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="sa-kpi-calls" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.32" />
                <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path [attr.d]="kpiCharts().calls.area" fill="url(#sa-kpi-calls)" />
            <path [attr.d]="kpiCharts().calls.line" stroke="#3b82f6" stroke-width="1.8" stroke-linecap="round" />
            <circle [attr.cx]="kpiCharts().calls.endX" [attr.cy]="kpiCharts().calls.endY" r="2.4" fill="#3b82f6" />
          </svg>
        </div>

        <!-- 2. Billed Minutes -->
        <div class="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('Billed Minutes', 'বিলকৃত মিনিট') }}</p>
            <p class="mt-0.5 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums leading-tight">
              {{ overview()?.totals?.totalBilledMinutes ?? 0 | number:'1.1-1' }}<span class="text-xs font-semibold text-slate-400 ml-0.5">m</span>
            </p>
            <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
              {{ overview()?.wallets?.length ?? 0 }} {{ i18n.bi('wallets', 'ওয়ালেট') }}
            </p>
          </div>
          <div class="flex items-end gap-1 h-8 shrink-0" aria-hidden="true">
            @for (bar of kpiCharts().minuteBars; track $index) {
              <span
                class="w-1.5 rounded-t bg-slate-800/75 dark:bg-slate-200/75 transition-all"
                [style.height.%]="bar"
              ></span>
            }
          </div>
        </div>

        <!-- 3. AI Confirmed -->
        <div class="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('AI Confirmed', 'AI কনফার্মড') }}</p>
            <p class="mt-0.5 font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight">
              {{ overview()?.totals?.confirmedOrdersCount ?? 0 | number }}
            </p>
            <p class="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 truncate">
              {{ kpiCharts().confirmRatePct }}% {{ i18n.bi('rate', 'রেট') }}
            </p>
          </div>
          <svg class="h-8 w-16 shrink-0" viewBox="0 0 72 30" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="sa-kpi-confirm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.32" />
                <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path [attr.d]="kpiCharts().confirmed.area" fill="url(#sa-kpi-confirm)" />
            <path [attr.d]="kpiCharts().confirmed.line" stroke="#10b981" stroke-width="1.8" stroke-linecap="round" />
            <circle [attr.cx]="kpiCharts().confirmed.endX" [attr.cy]="kpiCharts().confirmed.endY" r="2.4" fill="#10b981" />
          </svg>
        </div>

        <!-- 4. Cart Recoveries -->
        <div class="rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('Cart Recoveries', 'কার্ট রিকভারি') }}</p>
            <p class="mt-0.5 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums leading-tight">
              {{ overview()?.totals?.recoveredCartsCount ?? 0 | number }}
            </p>
            <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('Follow-up wins', 'ফলো-আপ সফল') }}</p>
          </div>
          <svg class="h-8 w-16 shrink-0" viewBox="0 0 72 30" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="sa-kpi-rec" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.28" />
                <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path [attr.d]="kpiCharts().recovered.area" fill="url(#sa-kpi-rec)" />
            <path [attr.d]="kpiCharts().recovered.line" stroke="#8b5cf6" stroke-width="1.8" stroke-linecap="round" />
            <circle [attr.cx]="kpiCharts().recovered.endX" [attr.cy]="kpiCharts().recovered.endY" r="2.4" fill="#8b5cf6" />
          </svg>
        </div>

        <!-- 5. 096xx Pool Utilization -->
        <button
          type="button"
          (click)="activeTab.set('numbers')"
          class="text-left rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] hover:border-slate-300 dark:hover:border-white/20 px-3.5 py-2.5 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
        >
          <div class="flex items-baseline justify-between gap-1">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('096xx Pool', '096xx পুল') }}</p>
            <span class="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {{ overview()?.totals?.availableNumbersCount ?? 0 }} free
            </span>
          </div>
          <p class="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums leading-none">
            {{ overview()?.totals?.assignedNumbersCount ?? 0 }}<span class="text-xs font-normal text-slate-400"> / {{ overview()?.dedicatedNumbers?.length ?? 0 }}</span>
          </p>
          <div class="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div class="h-full rounded-full bg-slate-900 dark:bg-white transition-all" [style.width.%]="kpiCharts().poolUsedPct"></div>
          </div>
        </button>

        <!-- 6. Pending KYC Orders -->
        <button
          type="button"
          (click)="activeTab.set('kyc_orders')"
          class="text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          [class]="
            (overview()?.totals?.pendingNumberOrdersCount ?? 0) > 0
              ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10 hover:bg-amber-50'
              : 'border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] hover:border-slate-300 dark:hover:border-white/20'
          "
        >
          <div class="min-w-0">
            <p class="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 truncate">{{ i18n.bi('Pending KYC', 'পেন্ডিং KYC') }}</p>
            <p class="mt-0.5 font-mono text-lg font-bold tabular-nums leading-tight" [class]="(overview()?.totals?.pendingNumberOrdersCount ?? 0) > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-950 dark:text-white'">
              {{ overview()?.totals?.pendingNumberOrdersCount ?? 0 | number }}
            </p>
            <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
              {{ (overview()?.totals?.pendingNumberOrdersCount ?? 0) > 0 ? i18n.bi('Review required', 'রিভিউ করুন') : i18n.bi('All verified', 'সব যাচাইকৃত') }}
            </p>
          </div>
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">fact_check</mat-icon>
          </div>
        </button>
      </div>

      <!-- =================================================================== -->
      <!-- MAIN WORKBENCH BODY (FILLS REMAINING VIEWPORT, INTERNAL SCROLLING)  -->
      <!-- =================================================================== -->
      <div class="flex-1 min-h-0 flex flex-col">
        <!-- TAB 1: VOICE ENGINE, CENTRAL SIP, GLOBAL RETRY RULES & MINUTE PACKS -->
        @if (activeTab() === 'settings') {
          <div class="flex-1 min-h-0 grid gap-4 lg:grid-cols-12">
            <!-- Left 8 cols: Focused Sub-Tabbed Configuration Workbench -->
            <form
              [formGroup]="settingsForm"
              (ngSubmit)="savePlatformSettings()"
              class="lg:col-span-8 flex flex-col min-h-0 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden"
            >
              <!-- Sub-Section Navigation Strip -->
              <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-2.5 bg-slate-50/70 dark:bg-white/[0.02]">
                <div class="flex items-center gap-1 overflow-x-auto">
                  <button type="button" (click)="settingsSection.set('voice')" class="rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer" [class]="sectionBtnClass('voice')">
                    {{ i18n.bi('Voice Engine', 'ভয়েস ইঞ্জিন') }}
                  </button>
                  <button type="button" (click)="settingsSection.set('sip_rates')" class="rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer" [class]="sectionBtnClass('sip_rates')">
                    {{ i18n.bi('Central SIP & Rates', 'সেন্ট্রাল SIP ও রেট') }}
                  </button>
                  <button type="button" (click)="settingsSection.set('retry')" class="rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer" [class]="sectionBtnClass('retry')">
                    {{ i18n.bi('Global Retry Rules', 'গ্লোবাল রিট্রাই রুল') }}
                  </button>
                  <button type="button" (click)="settingsSection.set('packs')" class="rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer" [class]="sectionBtnClass('packs')">
                    {{ i18n.bi('Minute Packs', 'মিনিট প্যাক') }} ({{ editablePacks().length }})
                  </button>
                </div>

                <div class="hidden sm:flex items-center gap-2 text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
                  <span [class]="overview()?.platformSettings?.geminiConfigured ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'">
                    {{ overview()?.platformSettings?.geminiConfigured ? 'Gemini Ready' : 'Gemini Key Needed' }}
                  </span>
                  <span>·</span>
                  <span [class]="overview()?.platformSettings?.azureSpeechConfigured ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'">
                    @if (overview()?.platformSettings?.azureSpeechConfigured) {
                      Azure Ready ({{ overview()?.platformSettings?.azureSpeechRegion }})
                    } @else if (overview()?.platformSettings?.azureKeyFound && !overview()?.platformSettings?.azureRegionFound) {
                      Azure Region Needed
                    } @else if (!overview()?.platformSettings?.azureKeyFound && overview()?.platformSettings?.azureRegionFound) {
                      Azure Key Needed
                    } @else {
                      Azure Optional
                    }
                  </span>
                </div>
              </div>

              <!-- Scrollable Active Section Content -->
              <div class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                @if (settingsSection() === 'voice') {
                  <div class="space-y-4">
                    <div>
                      <h2 class="text-sm font-bold text-slate-950 dark:text-white">
                        {{ i18n.bi('Platform-Wide Bangla Voice Provider', 'প্ল্যাটফর্ম-ওয়াইড বাংলা ভয়েস প্রোভাইডার') }}
                      </h2>
                      <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                        {{ i18n.bi('Choose default Gemini Live audio or Azure Neural bn-BD voices. Automatic fallback to Gemini stays active.', 'ডিফল্ট জেমিনি লাইভ অথবা অ্যাজুর বাংলাদেশি বাংলা (bn-BD) বেছে নিন।') }}
                      </p>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        (click)="selectVoiceProvider('GEMINI')"
                        class="text-left rounded-xl border p-3.5 transition-all cursor-pointer"
                        [class]="
                          settingsForm.controls.activeVoiceProvider.value === 'GEMINI'
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/[0.06]'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1117] hover:border-slate-300'
                        "
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-bold text-slate-950 dark:text-white">Gemini Voice (Default)</span>
                          <span class="h-4 w-4 rounded-full border-2 flex items-center justify-center" [class]="settingsForm.controls.activeVoiceProvider.value === 'GEMINI' ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white' : 'border-slate-300 dark:border-white/30'">
                            @if (settingsForm.controls.activeVoiceProvider.value === 'GEMINI') {
                              <span class="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-950"></span>
                            }
                          </span>
                        </div>
                        <p class="mt-1 text-[11px] text-slate-500 dark:text-neutral-400">
                          {{ i18n.bi('Full-duplex real-time audio with instant barge-in & 8 Male/Female personas.', 'রিয়েল-টাইম ফুল-ডুপ্লেক্স বাংলা ভয়েস এবং ৮টি ফিমেল/মেইল কণ্ঠ।') }}
                        </p>
                      </button>

                      <button
                        type="button"
                        (click)="selectVoiceProvider('AZURE_BN_BD')"
                        class="text-left rounded-xl border p-3.5 transition-all cursor-pointer"
                        [class]="
                          settingsForm.controls.activeVoiceProvider.value === 'AZURE_BN_BD'
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/[0.06]'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1117] hover:border-slate-300'
                        "
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-bold text-slate-950 dark:text-white">Azure Neural (bn-BD)</span>
                          <span class="h-4 w-4 rounded-full border-2 flex items-center justify-center" [class]="settingsForm.controls.activeVoiceProvider.value === 'AZURE_BN_BD' ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white' : 'border-slate-300 dark:border-white/30'">
                            @if (settingsForm.controls.activeVoiceProvider.value === 'AZURE_BN_BD') {
                              <span class="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-950"></span>
                            }
                          </span>
                        </div>
                        <p class="mt-1 text-[11px] text-slate-500 dark:text-neutral-400">
                          {{ i18n.bi('Native Bangladeshi Nabanita & Pradeep neural voices paired with Gemini brain.', 'বাংলাদেশি নবনীতা ও প্রদীপ নিউরাল ভয়েস + জেমিনি ব্রেইন।') }}
                        </p>
                      </button>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label for="sa-azure-female" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Azure Female Voice</label>
                        <select id="sa-azure-female" formControlName="azureFemaleVoice" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white">
                          <option value="bn-BD-NabanitaNeural">bn-BD-NabanitaNeural · Nabanita (BD)</option>
                          <option value="bn-IN-TanishaaNeural">bn-IN-TanishaaNeural · Tanishaa (BN)</option>
                        </select>
                      </div>
                      <div>
                        <label for="sa-azure-male" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Azure Male Voice</label>
                        <select id="sa-azure-male" formControlName="azureMaleVoice" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white">
                          <option value="bn-BD-PradeepNeural">bn-BD-PradeepNeural · Pradeep (BD)</option>
                          <option value="bn-IN-BashkarNeural">bn-IN-BashkarNeural · Bashkar (BN)</option>
                        </select>
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
                      <span class="text-[11px] text-slate-500 dark:text-neutral-400">
                        {{ i18n.bi('Preview server-side Azure bn-BD audio synthesis:', 'সার্ভার থেকে অ্যাজুর বাংলা ভয়েস স্যাম্পল শুনুন:') }}
                      </span>
                      <div class="flex items-center gap-2">
                        <button type="button" (click)="testAzureVoice('FEMALE')" [disabled]="testingAzureGender() !== null" class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-neutral-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50">
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">volume_up</mat-icon>
                          <span>{{ testingAzureGender() === 'FEMALE' ? 'Testing...' : 'Test Female' }}</span>
                        </button>
                        <button type="button" (click)="testAzureVoice('MALE')" [disabled]="testingAzureGender() !== null" class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-neutral-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50">
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">volume_up</mat-icon>
                          <span>{{ testingAzureGender() === 'MALE' ? 'Testing...' : 'Test Male' }}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                } @else if (settingsSection() === 'sip_rates') {
                  <div class="space-y-4">
                    <div class="space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <h2 class="text-xs font-bold text-slate-950 dark:text-white">
                          {{ i18n.bi('Default Shared 096xx Number & Central BD IPTSP SIP Trunk', 'ডিফল্ট শেয়ার্ড 096xx নাম্বার ও সেন্ট্রাল SIP ট্রাংক') }}
                        </h2>
                        @if (overview()?.platformSettings?.hasDefaultSipPassword) {
                          <span class="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Secret stored ({{ overview()?.platformSettings?.maskedDefaultSipPassword }})
                          </span>
                        }
                      </div>

                      <div class="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label for="sa-sip-provider" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">IPTSP Provider</label>
                          <select id="sa-sip-provider" formControlName="defaultSipProvider" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                            @for (p of providers; track p.id) {
                              <option [value]="p.id">{{ p.label }}</option>
                            }
                          </select>
                        </div>
                        <div>
                          <label for="sa-sip-host" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">SIP Host / Proxy</label>
                          <input id="sa-sip-host" type="text" formControlName="defaultSipHost" placeholder="sip.brilliant.com.bd" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-sip-port" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Port & Transport</label>
                          <div class="flex gap-2">
                            <input id="sa-sip-port" type="number" formControlName="defaultSipPort" class="w-20 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                            <select formControlName="defaultSipTransport" aria-label="SIP Transport" class="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                              <option value="UDP">UDP</option>
                              <option value="TCP">TCP</option>
                              <option value="TLS">TLS</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div class="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label for="sa-sip-caller" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Shared 096xx Caller ID</label>
                          <input id="sa-sip-caller" type="text" formControlName="defaultSipCallerId" placeholder="09638000100" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-sip-user" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">SIP Username</label>
                          <input id="sa-sip-user" type="text" formControlName="defaultSipUsername" placeholder="ecomsentrix_sip" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-sip-pass" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">SIP Password (blank = keep)</label>
                          <input id="sa-sip-pass" type="password" formControlName="defaultSipPassword" placeholder="••••••••••••" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                        </div>
                      </div>
                    </div>

                    <div class="border-t border-slate-100 dark:border-white/10 pt-4 space-y-2.5">
                      <h3 class="text-xs font-bold text-slate-950 dark:text-white">
                        {{ i18n.bi('Voice Minute Rates & New Store Trial', 'ভয়েস মিনিট রেট ও ফ্রি ট্রায়াল') }}
                      </h3>
                      <div class="grid gap-3 sm:grid-cols-4">
                        <div>
                          <label for="sa-smart-rate" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Smart (৳/min)</label>
                          <input id="sa-smart-rate" type="number" step="0.5" formControlName="defaultSmartRateBdtPerMin" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-live-rate" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Live (৳/min)</label>
                          <input id="sa-live-rate" type="number" step="0.5" formControlName="defaultLiveRateBdtPerMin" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-live-mult" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Multiplier (1–5x)</label>
                          <input id="sa-live-mult" type="number" min="1" max="5" formControlName="liveSecondMultiplier" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label for="sa-trial-mins" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Trial (min)</label>
                          <input id="sa-trial-mins" type="number" min="0" max="180" formControlName="freeTrialMinutesForNewStore" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                        </div>
                      </div>
                    </div>
                  </div>
                } @else if (settingsSection() === 'retry') {
                  <div class="space-y-4">
                    <div>
                      <h2 class="text-sm font-bold text-slate-950 dark:text-white">
                        {{ i18n.bi('Global Call Automation & Retry Rules', 'গ্লোবাল কল অটোমেশন ও রিট্রাই রুলস') }}
                      </h2>
                      <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                        {{ i18n.bi('Applies centrally to all merchant stores. Store dashboards remain clean and non-technical.', 'সকল স্টোরের জন্য অটোমেটিক কল ও রিট্রাই শিডিউল এখান থেকে নিয়ন্ত্রিত হবে।') }}
                      </p>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2">
                      <label class="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1117] px-3.5 py-2.5 cursor-pointer">
                        <input type="checkbox" formControlName="autoCallNewCodOrders" class="h-4 w-4 accent-slate-900 dark:accent-white" />
                        <div>
                          <p class="text-xs font-semibold text-slate-900 dark:text-white">{{ i18n.bi('Auto-Call New COD Orders', 'নতুন COD অর্ডারে অটো কল') }}</p>
                          <p class="text-[10.5px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Dispatch confirmation call immediately on checkout', 'নতুন অর্ডার এলেই কনফার্মেশন কল যাবে') }}</p>
                        </div>
                      </label>
                      <label class="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1117] px-3.5 py-2.5 cursor-pointer">
                        <input type="checkbox" formControlName="multiDayEnabled" class="h-4 w-4 accent-slate-900 dark:accent-white" />
                        <div>
                          <p class="text-xs font-semibold text-slate-900 dark:text-white">{{ i18n.bi('Multi-Day Follow-Up Cadence', 'মাল্টি-ডে ফলো-আপ শিডিউল') }}</p>
                          <p class="text-[10.5px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Retry across morning & afternoon windows', 'সকাল ও বিকেলের স্লটে রিট্রাই চলবে') }}</p>
                        </div>
                      </label>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label for="sa-abandoned-min" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Abandoned Wait (m)</label>
                        <input id="sa-abandoned-min" type="number" min="2" max="120" formControlName="autoCallAbandonedMinutes" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-burst-att" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Burst Attempts</label>
                        <input id="sa-burst-att" type="number" min="1" max="5" formControlName="burstAttempts" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-burst-gap" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Burst Gap (m)</label>
                        <input id="sa-burst-gap" type="number" min="1" max="60" formControlName="burstGapMinutes" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-delayed-min" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Delayed Retry (m)</label>
                        <input id="sa-delayed-min" type="number" min="15" max="720" formControlName="delayedFollowupMinutes" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-5">
                      <div>
                        <label for="sa-multiday-days" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Retry Days</label>
                        <input id="sa-multiday-days" type="number" min="1" max="7" formControlName="multiDayWindowDays" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-morning-slots" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Morning Slots</label>
                        <input id="sa-morning-slots" type="number" min="0" max="4" formControlName="morningSlots" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-afternoon-slots" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Afternoon Slots</label>
                        <input id="sa-afternoon-slots" type="number" min="0" max="4" formControlName="afternoonSlots" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-callback-days" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Callback (d)</label>
                        <input id="sa-callback-days" type="number" min="1" max="15" formControlName="callbackDaysDefault" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-exhausted-action" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">On Exhausted</label>
                        <select id="sa-exhausted-action" formControlName="exhaustedAction" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <option value="AUTO_HOLD">Auto Hold</option>
                          <option value="AUTO_CANCEL">Auto Cancel</option>
                          <option value="INSTANT_CLOSE">Close Attempt</option>
                        </select>
                      </div>
                    </div>
                  </div>
                } @else {
                  <div class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <div>
                        <h2 class="text-sm font-bold text-slate-950 dark:text-white">{{ i18n.bi('Prepaid Voice Minute Packs', 'প্রিপেইড ভয়েস মিনিট প্যাকসমূহ') }}</h2>
                        <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Merchants purchase these minute packs directly from their Voice Wallet.', 'স্টোর অ্যাডমিনরা ওয়ালেট থেকে এই মিনিট প্যাকগুলো কিনতে পারবে।') }}</p>
                      </div>
                      <button type="button" (click)="addPack()" class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-neutral-200 hover:bg-slate-50 cursor-pointer">
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">add</mat-icon>
                        <span>{{ i18n.bi('Add Pack', 'প্যাক যোগ') }}</span>
                      </button>
                    </div>

                    <div class="space-y-2">
                      @for (pack of editablePacks(); track pack.id; let idx = $index) {
                        <div class="grid gap-2 sm:grid-cols-12 items-center rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/50 dark:bg-[#0f1117] p-2.5 text-xs">
                          <input type="text" [value]="pack.name" (input)="updatePackField(idx, 'name', $any($event.target).value)" placeholder="Pack Name (EN)" aria-label="Pack name" class="sm:col-span-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-2.5 py-1.5 font-semibold text-slate-900 dark:text-white" />
                          <input type="text" [value]="pack.nameBn" (input)="updatePackField(idx, 'nameBn', $any($event.target).value)" placeholder="বাংলা নাম" aria-label="Pack name Bangla" class="sm:col-span-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-2.5 py-1.5 text-slate-900 dark:text-white" />
                          <div class="sm:col-span-2 flex items-center gap-1">
                            <input type="number" [value]="pack.minutes" (input)="updatePackNumber(idx, 'minutes', $any($event.target).value)" aria-label="Pack minutes" class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-2 py-1.5 font-mono font-bold text-slate-900 dark:text-white" />
                            <span class="text-[10px] text-slate-500">m</span>
                          </div>
                          <div class="sm:col-span-2 flex items-center gap-1">
                            <span class="text-[10px] text-slate-500">৳</span>
                            <input type="number" [value]="pack.priceBdt" (input)="updatePackNumber(idx, 'priceBdt', $any($event.target).value)" aria-label="Pack price" class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-2 py-1.5 font-mono font-bold text-slate-900 dark:text-white" />
                          </div>
                          <div class="sm:col-span-2 flex items-center justify-end gap-2">
                            <label class="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-300 cursor-pointer">
                              <input type="checkbox" [checked]="pack.active" (change)="updatePackBool(idx, 'active', $any($event.target).checked)" class="h-3.5 w-3.5 accent-slate-900 dark:accent-white" />
                              <span>Active</span>
                            </label>
                            @if (editablePacks().length > 1) {
                              <button type="button" (click)="removePack(idx)" aria-label="Remove pack" class="text-rose-500 hover:text-rose-700 cursor-pointer">
                                <mat-icon class="!text-[16px] !w-4 !h-4">delete_outline</mat-icon>
                              </button>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>

              <!-- Sticky Action Footer -->
              <div class="shrink-0 flex items-center justify-between gap-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] px-4 py-3">
                <p class="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Shared Caller ID:', 'ডিফল্ট কলার আইডি:') }}
                  <span class="font-mono font-bold text-slate-900 dark:text-white">{{ settingsForm.controls.defaultSipCallerId.value || '09638000100' }}</span>
                </p>
                <button
                  type="submit"
                  [disabled]="saving()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 px-4 py-2 text-xs font-bold text-white dark:text-slate-950 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <mat-icon class="!text-[15px] !w-4 !h-4">save</mat-icon>
                  <span>{{ saving() ? i18n.bi('Saving...', 'সেভ হচ্ছে...') : i18n.bi('Save All Changes', 'সব পরিবর্তন সেভ করুন') }}</span>
                </button>
              </div>
            </form>

            <!-- Right 4 cols: Grant Minutes Card (Unified Primary Action, Zero Color Clash) -->
            <form
              [formGroup]="grantForm"
              (ngSubmit)="grantMinutes()"
              class="lg:col-span-4 flex flex-col justify-between min-h-0 overflow-y-auto rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] p-4 sm:p-5 gap-4"
            >
              <div class="space-y-3.5">
                <div>
                  <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                    {{ i18n.bi('Grant Bonus Voice Minutes', 'স্টোরে বোনাস মিনিট ক্রেডিট') }}
                  </h3>
                  <p class="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                    {{ i18n.bi('Credit promotional or manually paid minutes directly to a store wallet.', 'যেকোনো স্টোরে তাৎক্ষণিক ভয়েস মিনিট যোগ করুন।') }}
                  </p>
                </div>

                <div>
                  <label for="sa-grant-store" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Select Store</label>
                  <select id="sa-grant-store" formControlName="storeId" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                    @for (t of storeOptions(); track t.id) {
                      <option [value]="t.id">{{ t.name }} ({{ t.slug }})</option>
                    }
                  </select>
                </div>

                <div>
                  <label for="sa-grant-mins" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Minutes to Grant</label>
                  <input id="sa-grant-mins" type="number" min="1" max="50000" formControlName="minutes" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                </div>

                <div>
                  <label for="sa-grant-reason" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Audit Note</label>
                  <input id="sa-grant-reason" type="text" formControlName="reason" placeholder="Starter promo / manual top-up" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white" />
                </div>
              </div>

              <button
                type="submit"
                [disabled]="granting()"
                class="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-white dark:text-slate-950 transition-colors cursor-pointer disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">card_giftcard</mat-icon>
                <span>{{ granting() ? i18n.bi('Crediting...', 'যোগ হচ্ছে...') : i18n.bi('Credit Voice Minutes', 'মিনিট ক্রেডিট করুন') }}</span>
              </button>
            </form>
          </div>
        }

        <!-- TAB 2: DEDICATED 096xx NUMBER POOL & UNIFIED RIGHT WORKBENCH (FITS IN FIRST LOOK) -->
        @else if (activeTab() === 'numbers') {
          <div class="flex-1 min-h-0 grid gap-4 lg:grid-cols-12">
            <!-- Left 7 cols: Scrollable Inventory Table -->
            <div class="lg:col-span-7 flex flex-col min-h-0 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden">
              <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-3">
                <div class="flex items-center gap-2 min-w-0">
                  <h2 class="text-sm font-bold text-slate-950 dark:text-white truncate">
                    {{ i18n.bi('096xx Number Pool', '096xx নাম্বার পুল') }}
                  </h2>
                  <span class="text-[11px] font-mono text-slate-500 dark:text-neutral-400">
                    {{ filteredPoolNumbers().length }} / {{ overview()?.dedicatedNumbers?.length ?? 0 }}
                  </span>
                </div>

                <div class="flex items-center gap-2">
                  <input
                    type="text"
                    [value]="poolSearch()"
                    (input)="poolSearch.set($any($event.target).value)"
                    placeholder="Search 096xx..."
                    aria-label="Search 096xx pool"
                    class="w-36 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:outline-none"
                  />
                  <select
                    [value]="poolStatusFilter()"
                    (change)="poolStatusFilter.set($any($event.target).value)"
                    aria-label="Filter status"
                    class="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-neutral-200"
                  >
                    <option value="ALL">All</option>
                    <option value="AVAILABLE">Available</option>
                    <option value="ASSIGNED">Assigned</option>
                    <option value="RESERVED_PENDING">Pending</option>
                  </select>
                </div>
              </div>

              <div class="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-[#0f1117] text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 border-b border-slate-200/80 dark:border-white/10">
                    <tr>
                      <th class="py-2 px-3.5">096xx Number</th>
                      <th class="py-2 px-3">Tier</th>
                      <th class="py-2 px-3">Pricing</th>
                      <th class="py-2 px-3">Status</th>
                      <th class="py-2 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-white/8">
                    @for (num of filteredPoolNumbers(); track num.id) {
                      <tr class="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                        <td class="py-2 px-3.5 whitespace-nowrap">
                          <p class="font-mono font-bold text-slate-950 dark:text-white tabular-nums">{{ num.phoneNumber }}</p>
                          <p class="text-[10px] text-slate-500 dark:text-neutral-400">
                            {{ num.sipProvider || 'BRILLIANT' }} · {{ num.inboundCallbackEnabled ? 'Inbound AI' : 'Outbound' }}
                          </p>
                        </td>
                        <td class="py-2 px-3 whitespace-nowrap">
                          <p class="text-[11px] font-semibold" [class]="tierTextClass(num.tier)">{{ tierLabel(num.tier) }}</p>
                          @if (num.tagLabel) {
                            <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate max-w-[120px]">{{ num.tagLabel }}</p>
                          }
                        </td>
                        <td class="py-2 px-3 whitespace-nowrap font-mono tabular-nums">
                          <p class="font-semibold text-slate-900 dark:text-white">৳{{ num.setupPriceBdt | number }}</p>
                          <p class="text-[10px] text-slate-500 dark:text-neutral-400">৳{{ num.monthlyFeeBdt | number }}/mo</p>
                        </td>
                        <td class="py-2 px-3">
                          <p class="text-[10.5px] font-bold" [class]="numberStatusTextClass(num.status)">{{ num.status }}</p>
                          @if (num.assignedTenantId) {
                            <p class="text-[10px] text-slate-600 dark:text-neutral-300 truncate max-w-[130px]">
                              {{ num.assignedStoreName || resolveTenantLabel(num.assignedTenantId) }}
                            </p>
                          }
                        </td>
                        <td class="py-2 px-3.5 text-right whitespace-nowrap">
                          <div class="inline-flex items-center gap-1">
                            <button type="button" (click)="startEditNumber(num)" class="rounded-lg border border-slate-200 dark:border-white/15 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer">
                              Edit
                            </button>
                            @if (num.status !== 'ASSIGNED') {
                              <button type="button" (click)="deleteNumber(num)" [disabled]="deletingNumberId() === num.id" class="rounded-lg border border-rose-200 dark:border-rose-500/30 px-2 py-1 text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50">
                                Delete
                              </button>
                            }
                          </div>
                        </td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="5" class="py-10 text-center text-slate-500 dark:text-neutral-400">
                          No matching 096xx numbers found.
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Right 5 cols: Unified 2-Mode Workbench (Add/Edit 096xx | Assign/Refill Store) — ZERO VERTICAL OVERFLOW -->
            <div class="lg:col-span-5 flex flex-col min-h-0 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden">
              <div class="shrink-0 flex items-center gap-1 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-2">
                <button
                  type="button"
                  (click)="poolSidePanel.set('add_edit')"
                  class="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-colors cursor-pointer"
                  [class]="poolSidePanel() === 'add_edit' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950' : 'text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/[0.06]'"
                >
                  <mat-icon class="!text-[15px] !w-4 !h-4">{{ editingNumberId() ? 'edit' : 'add_circle' }}</mat-icon>
                  <span>{{ editingNumberId() ? i18n.bi('Edit 096xx', '096xx এডিট') : i18n.bi('Add 096xx Number', 'নতুন 096xx যোগ') }}</span>
                </button>
                <button
                  type="button"
                  (click)="poolSidePanel.set('assign')"
                  class="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-colors cursor-pointer"
                  [class]="poolSidePanel() === 'assign' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950' : 'text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/[0.06]'"
                >
                  <mat-icon class="!text-[15px] !w-4 !h-4">assignment_ind</mat-icon>
                  <span>{{ i18n.bi('Assign / Refill Store', 'স্টোরে অ্যাসাইন / রিফিল') }}</span>
                </button>
              </div>

              <div class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
                @if (poolSidePanel() === 'add_edit') {
                  <form [formGroup]="numberForm" (ngSubmit)="saveDedicatedNumber()" class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                        {{ i18n.bi('Add or update a 096xx number in the merchant marketplace pool.', 'মার্কেটপ্লেস পুলে নতুন 096xx নাম্বার যোগ বা আপডেট করুন।') }}
                      </p>
                      @if (editingNumberId()) {
                        <button type="button" (click)="resetNumberForm()" class="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer shrink-0">
                          Cancel
                        </button>
                      }
                    </div>

                    <div>
                      <label for="sa-num-phone" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">BD IP Phone (096xx)</label>
                      <input id="sa-num-phone" type="text" formControlName="phoneNumber" placeholder="09638-112233" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                    </div>

                    <div class="grid gap-3 grid-cols-2">
                      <div>
                        <label for="sa-num-tier" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Tier</label>
                        <select id="sa-num-tier" formControlName="tier" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <option value="BASIC">Basic</option>
                          <option value="PREMIUM">Premium</option>
                          <option value="VIP_GOLDEN">VIP Golden</option>
                        </select>
                      </div>
                      <div>
                        <label for="sa-num-tag" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Highlight Tag</label>
                        <input id="sa-num-tag" type="text" formControlName="tagLabel" placeholder="Easy Remember" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white" />
                      </div>
                    </div>

                    <div class="grid gap-3 grid-cols-2">
                      <div>
                        <label for="sa-num-setup" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Setup Fee (৳)</label>
                        <input id="sa-num-setup" type="number" min="0" formControlName="setupPriceBdt" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                      <div>
                        <label for="sa-num-monthly" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Monthly Fee (৳)</label>
                        <input id="sa-num-monthly" type="number" min="0" formControlName="monthlyFeeBdt" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                      </div>
                    </div>

                    <div class="grid gap-3 grid-cols-2">
                      <div>
                        <label for="sa-num-sip" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">IPTSP Provider</label>
                        <select id="sa-num-sip" formControlName="sipProvider" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                          @for (p of providers; track p.id) {
                            <option [value]="p.id">{{ p.id }}</option>
                          }
                        </select>
                      </div>
                      <div>
                        <label for="sa-num-sipuser" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">SIP Trunk Account</label>
                        <input id="sa-num-sipuser" type="text" formControlName="sipUsername" placeholder="optional" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                      </div>
                    </div>

                    <label class="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-neutral-300 cursor-pointer pt-0.5">
                      <input type="checkbox" formControlName="inboundCallbackEnabled" class="h-4 w-4 accent-slate-900 dark:accent-white" />
                      <span>{{ i18n.bi('Enable Inbound Customer Callback AI', 'ইনবাউন্ড কাস্টমার কলব্যাক AI চালু রাখুন') }}</span>
                    </label>

                    <button
                      type="submit"
                      [disabled]="savingNumber()"
                      class="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-white dark:text-slate-950 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">{{ editingNumberId() ? 'save' : 'add_circle' }}</mat-icon>
                      <span>{{ savingNumber() ? 'Saving...' : editingNumberId() ? 'Update 096xx Number' : 'Add to 096xx Pool' }}</span>
                    </button>
                  </form>
                } @else {
                  <form [formGroup]="assignForm" (ngSubmit)="applyStoreNumberAssignment()" class="space-y-3.5">
                    <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                      {{ i18n.bi('Directly assign or renew a dedicated 096xx line for any store, or revert them to the shared platform 096xx.', 'যেকোনো স্টোরে সরাসরি 096xx নাম্বার অ্যাসাইন বা রিনিউ করুন, অথবা ডিফল্ট শেয়ার্ড নাম্বারে ফিরিয়ে দিন।') }}
                    </p>

                    <div>
                      <label for="sa-assign-store" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Target Store</label>
                      <select id="sa-assign-store" formControlName="storeId" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                        @for (t of storeOptions(); track t.id) {
                          <option [value]="t.id">{{ t.name }} ({{ t.slug }})</option>
                        }
                      </select>
                    </div>

                    <div>
                      <label for="sa-assign-number" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Dedicated 096xx Number</label>
                      <select id="sa-assign-number" formControlName="numberId" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white">
                        <option value="">— Revert to Default Shared 096xx —</option>
                        @for (num of overview()?.dedicatedNumbers ?? []; track num.id) {
                          <option [value]="num.id">
                            {{ num.phoneNumber }} ({{ num.status }}{{ num.assignedStoreName ? ' · ' + num.assignedStoreName : '' }})
                          </option>
                        }
                      </select>
                    </div>

                    <div>
                      <label for="sa-assign-days" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Validity / Refill Duration</label>
                      <select id="sa-assign-days" formControlName="renewalDays" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <option [ngValue]="30">30 Days (1 Month)</option>
                        <option [ngValue]="90">90 Days (3 Months)</option>
                        <option [ngValue]="180">180 Days (6 Months)</option>
                        <option [ngValue]="365">365 Days (1 Year)</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      [disabled]="assigningStore()"
                      class="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-white dark:text-slate-950 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">published_with_changes</mat-icon>
                      <span>{{ assigningStore() ? 'Applying...' : 'Apply Store Assignment' }}</span>
                    </button>
                  </form>
                }
              </div>
            </div>
          </div>
        }

        <!-- TAB 3: BTRC KYC & PAYMENT VERIFICATION QUEUE -->
        @else if (activeTab() === 'kyc_orders') {
          <div class="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden">
            <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-3">
              <div>
                <h2 class="text-sm font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Dedicated 096xx KYC & Payment Queue', 'ডেডিকেটেড 096xx KYC ও পেমেন্ট কিউ') }}
                </h2>
                <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                  {{ i18n.bi('Verify NID, Trade License, and Send Money TrxID before provisioning dedicated numbers.', 'NID, ট্রেড লাইসেন্স এবং TrxID যাচাই করে নাম্বার অ্যাক্টিভ বা রিজেক্ট করুন।') }}
                </p>
              </div>
              <span class="text-xs font-mono font-semibold text-slate-500 dark:text-neutral-400">
                {{ sortedOrders().length }} requests
              </span>
            </div>

            <div class="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-[#0f1117] text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 border-b border-slate-200/80 dark:border-white/10">
                  <tr>
                    <th class="py-2.5 px-4">Store & Number</th>
                    <th class="py-2.5 px-3">BTRC KYC IDs</th>
                    <th class="py-2.5 px-3">Payment & TrxID</th>
                    <th class="py-2.5 px-3">Status</th>
                    <th class="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/8">
                  @for (ord of sortedOrders(); track ord.id) {
                    <tr class="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td class="py-2.5 px-4">
                        <p class="font-bold text-slate-950 dark:text-white">{{ ord.storeName }}</p>
                        <p class="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {{ ord.phoneNumber }}
                          <span class="ml-1 font-sans text-[10px] font-medium text-slate-500">· {{ tierLabel(ord.tier) }}</span>
                        </p>
                        <p class="text-[10px] text-slate-500 dark:text-neutral-400">{{ ord.createdAt | date:'short' }}</p>
                      </td>
                      <td class="py-2.5 px-3 font-mono text-[11px]">
                        <p class="text-slate-900 dark:text-white">NID: {{ ord.nidNumber }}</p>
                        <p class="text-slate-500 dark:text-neutral-400">TL: {{ ord.tradeLicenseNumber }}</p>
                      </td>
                      <td class="py-2.5 px-3 font-mono text-[11px]">
                        <p class="font-bold text-slate-950 dark:text-white">৳{{ ord.totalPaidBdt | number }} · {{ paymentMethodLabel(ord.paymentMethod) }}</p>
                        <p class="text-slate-500 dark:text-neutral-400">{{ ord.senderPhone }} · Trx: <span class="font-bold text-slate-900 dark:text-white">{{ ord.trxId }}</span></p>
                      </td>
                      <td class="py-2.5 px-3 whitespace-nowrap">
                        <span class="text-[11px] font-bold" [class]="orderStatusTextClass(ord.status)">{{ ord.status }}</span>
                        @if (ord.reviewNote) {
                          <p class="max-w-[180px] truncate text-[10px] text-slate-500 dark:text-neutral-400">{{ ord.reviewNote }}</p>
                        }
                      </td>
                      <td class="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          (click)="openOrderReviewModal(ord)"
                          class="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                          [class]="
                            ord.status === 'PENDING_REVIEW'
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 hover:opacity-90'
                              : 'border border-slate-200 dark:border-white/15 text-slate-700 dark:text-neutral-200 hover:bg-slate-100'
                          "
                        >
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">fact_check</mat-icon>
                          <span>{{ ord.status === 'PENDING_REVIEW' ? 'Inspect & Review' : 'View Docs' }}</span>
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="5" class="py-12 text-center text-slate-500 dark:text-neutral-400">
                        No dedicated 096xx number KYC requests submitted yet.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- TAB 4: STORE WALLETS -->
        @else if (activeTab() === 'wallets') {
          <div class="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden">
            <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-3">
              <h2 class="text-sm font-bold text-slate-950 dark:text-white">
                {{ i18n.bi('Per-Store Voice Wallets', 'স্টোরভিত্তিক ভয়েস মিনিট ওয়ালেট') }}
              </h2>
              <span class="text-[11px] font-mono text-slate-500 dark:text-neutral-400">{{ overview()?.wallets?.length ?? 0 }} stores</span>
            </div>

            <div class="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-[#0f1117] text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 border-b border-slate-200/80 dark:border-white/10">
                  <tr>
                    <th class="py-2.5 px-4">Store</th>
                    <th class="py-2.5 px-3">Remaining</th>
                    <th class="py-2.5 px-3">Purchased</th>
                    <th class="py-2.5 px-3">Used</th>
                    <th class="py-2.5 px-3">Calls</th>
                    <th class="py-2.5 px-4 text-right">Quick Top-Up</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/8 tabular-nums">
                  @for (w of overview()?.wallets ?? []; track w.tenantId) {
                    <tr class="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td class="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{{ resolveTenantLabel(w.tenantId) }}</td>
                      <td class="py-2.5 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">{{ (w.remainingSeconds / 60) | number:'1.1-1' }} min</td>
                      <td class="py-2.5 px-3 font-mono text-slate-700 dark:text-neutral-300">{{ w.totalPurchasedMinutes | number }} min</td>
                      <td class="py-2.5 px-3 font-mono text-slate-700 dark:text-neutral-300">{{ (w.totalUsedSeconds / 60) | number:'1.1-1' }} min</td>
                      <td class="py-2.5 px-3 text-slate-600 dark:text-neutral-300">{{ w.liveCallsCount }} Live · {{ w.smartCallsCount }} Smart</td>
                      <td class="py-2.5 px-4 text-right">
                        <button type="button" (click)="quickGrant60(w.tenantId)" class="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.06] hover:bg-slate-900 hover:text-white dark:hover:bg-white dark:hover:text-slate-950 px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-neutral-200 transition-colors cursor-pointer">
                          +60 min
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="py-10 text-center text-slate-500 dark:text-neutral-400">No store voice wallets initialized yet.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- TAB 5: GLOBAL CALL USAGE LEDGER -->
        @else {
          <div class="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] overflow-hidden">
            <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-3">
              <h2 class="text-sm font-bold text-slate-950 dark:text-white">
                {{ i18n.bi('Global AI Voice Call Usage Ledger', 'গ্লোবাল AI ভয়েস কল ব্যবহারের লেজার') }}
              </h2>
              <div class="flex items-center gap-2">
                <input
                  type="text"
                  [value]="ledgerSearch()"
                  (input)="ledgerSearch.set($any($event.target).value)"
                  placeholder="Search phone or store..."
                  aria-label="Search call ledger"
                  class="w-44 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div class="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-[#0f1117] text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 border-b border-slate-200/80 dark:border-white/10">
                  <tr>
                    <th class="py-2.5 px-4">Store & Customer</th>
                    <th class="py-2.5 px-3">Mode & Caller ID</th>
                    <th class="py-2.5 px-3">Outcome</th>
                    <th class="py-2.5 px-3">Duration / Billed</th>
                    <th class="py-2.5 px-4">Summary</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/8">
                  @for (log of filteredLedgerLogs(); track log.id) {
                    <tr class="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td class="py-2 px-4">
                        <p class="font-bold text-slate-900 dark:text-white">{{ resolveTenantLabel(log.tenantId) }}</p>
                        <p class="font-mono text-[10.5px] text-slate-500 dark:text-neutral-400">
                          {{ log.customerName }} · {{ log.customerPhone }}
                          @if (log.orderNumber) {
                            · #{{ log.orderNumber }}
                          }
                        </p>
                      </td>
                      <td class="py-2 px-3 whitespace-nowrap">
                        <p class="font-semibold text-slate-800 dark:text-neutral-200">
                          {{ log.mode }}
                          @if (log.callDirection === 'INBOUND_CALLBACK') {
                            <span class="ml-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">· INBOUND</span>
                          }
                        </p>
                        <p class="text-[10.5px] text-slate-500 dark:text-neutral-400 font-mono">
                          {{ log.callerIdNumber || 'Shared 096xx' }} · {{ log.voiceName }}
                        </p>
                      </td>
                      <td class="py-2 px-3 whitespace-nowrap">
                        <span
                          class="text-[11px] font-bold"
                          [class]="
                            log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : log.outcome === 'CANCELLED'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-300'
                          "
                        >
                          {{ log.outcome || log.status }}
                        </span>
                      </td>
                      <td class="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-neutral-300">
                        {{ log.durationSeconds }}s ({{ log.billedSeconds }}s)
                      </td>
                      <td class="py-2 px-4 max-w-xs truncate text-slate-600 dark:text-neutral-300">{{ log.summary }}</td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="5" class="py-10 text-center text-slate-500 dark:text-neutral-400">No AI Voice Call logs recorded yet.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </div>
    </div>

    <!-- KYC Document Inspector & Approve/Reject Modal -->
    @if (selectedOrder(); as ord) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <button
          type="button"
          aria-label="Close KYC review modal"
          (click)="closeOrderReviewModal()"
          class="fixed inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
        ></button>
        <div class="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] shadow-2xl">
          <div class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#141720] px-5 py-3.5">
            <div>
              <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                BTRC KYC & Payment Review · <span class="font-mono text-emerald-600 dark:text-emerald-400">{{ ord.phoneNumber }}</span>
              </h3>
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                Store: <strong>{{ ord.storeName }}</strong> · Submitted {{ ord.createdAt | date:'medium' }}
              </p>
            </div>
            <button
              type="button"
              (click)="closeOrderReviewModal()"
              aria-label="Close modal"
              class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
            </button>
          </div>

          <div class="p-5 space-y-4">
            <div class="grid gap-3 sm:grid-cols-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1117] p-3.5 text-xs">
              <div>
                <p class="text-[10.5px] font-semibold text-slate-500">NID Number</p>
                <p class="font-mono font-bold text-slate-950 dark:text-white">{{ ord.nidNumber }}</p>
              </div>
              <div>
                <p class="text-[10.5px] font-semibold text-slate-500">Trade License</p>
                <p class="font-mono font-bold text-slate-950 dark:text-white">{{ ord.tradeLicenseNumber }}</p>
              </div>
              <div>
                <p class="text-[10.5px] font-semibold text-slate-500">Payment ({{ paymentMethodLabel(ord.paymentMethod) }})</p>
                <p class="font-mono font-bold text-emerald-700 dark:text-emerald-400">৳{{ ord.totalPaidBdt | number }} · {{ ord.senderPhone }}</p>
              </div>
              <div>
                <p class="text-[10.5px] font-semibold text-slate-500">Transaction ID</p>
                <p class="font-mono font-bold text-slate-950 dark:text-white">{{ ord.trxId }}</p>
              </div>
            </div>

            <div class="grid gap-4 md:grid-cols-2">
              <div class="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">National ID (NID)</span>
                  <a [href]="ord.nidDocumentDataUrl" [download]="ord.nidFileName || 'nid-document'" class="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 underline">Download</a>
                </div>
                @if (isImageDataUrl(ord.nidDocumentDataUrl)) {
                  <img [src]="ord.nidDocumentDataUrl" alt="Merchant NID document" class="w-full h-52 object-contain rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10" />
                } @else if (isPdfDataUrl(ord.nidDocumentDataUrl)) {
                  <iframe [src]="safeDocUrl(ord.nidDocumentDataUrl)" title="NID PDF Preview" class="w-full h-52 rounded-lg border border-slate-200 dark:border-white/10"></iframe>
                } @else {
                  <p class="text-xs text-slate-500 py-8 text-center">Document attached ({{ ord.nidFileName || 'file' }}). Use Download above.</p>
                }
              </div>

              <div class="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">Trade License</span>
                  <a [href]="ord.tradeLicenseDocumentDataUrl" [download]="ord.tradeLicenseFileName || 'trade-license'" class="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 underline">Download</a>
                </div>
                @if (isImageDataUrl(ord.tradeLicenseDocumentDataUrl)) {
                  <img [src]="ord.tradeLicenseDocumentDataUrl" alt="Merchant Trade License document" class="w-full h-52 object-contain rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10" />
                } @else if (isPdfDataUrl(ord.tradeLicenseDocumentDataUrl)) {
                  <iframe [src]="safeDocUrl(ord.tradeLicenseDocumentDataUrl)" title="Trade License PDF Preview" class="w-full h-52 rounded-lg border border-slate-200 dark:border-white/10"></iframe>
                } @else {
                  <p class="text-xs text-slate-500 py-8 text-center">Document attached ({{ ord.tradeLicenseFileName || 'file' }}). Use Download above.</p>
                }
              </div>
            </div>

            @if (ord.status === 'PENDING_REVIEW') {
              <form [formGroup]="reviewForm" class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1117] p-4 space-y-3">
                <div class="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label for="sa-rev-sip" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">IPTSP Provider</label>
                    <select id="sa-rev-sip" formControlName="sipProvider" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                      @for (p of providers; track p.id) {
                        <option [value]="p.id">{{ p.label }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label for="sa-rev-user" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">SIP Trunk Username</label>
                    <input id="sa-rev-user" type="text" formControlName="sipUsername" placeholder="optional" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label for="sa-rev-days" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Initial Validity (Days)</label>
                    <input id="sa-rev-days" type="number" min="7" max="365" formControlName="renewalDays" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white" />
                  </div>
                </div>

                <div>
                  <label for="sa-rev-note" class="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">Review Note</label>
                  <input id="sa-rev-note" type="text" formControlName="reviewNote" placeholder="KYC & TrxID verified — dedicated 096xx number activated." class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141720] px-3 py-2 text-xs text-slate-900 dark:text-white" />
                </div>

                <div class="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    (click)="submitOrderDecision('REJECTED')"
                    [disabled]="reviewingOrder()"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 px-4 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">cancel</mat-icon>
                    <span>Reject & Release</span>
                  </button>
                  <button
                    type="button"
                    (click)="submitOrderDecision('APPROVED')"
                    [disabled]="reviewingOrder()"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">check_circle</mat-icon>
                    <span>{{ reviewingOrder() ? 'Processing...' : 'Approve & Provision' }}</span>
                  </button>
                </div>
              </form>
            } @else {
              <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1117] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="font-bold mr-2" [class]="orderStatusTextClass(ord.status)">{{ ord.status }}</span>
                  <span class="text-slate-600 dark:text-neutral-300">{{ ord.reviewNote || 'Reviewed by Super Admin' }}</span>
                </div>
                @if (ord.reviewedAt) {
                  <span class="text-[11px] text-slate-500">{{ ord.reviewedAt | date:'medium' }}</span>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class SuperAdminAiVoiceHubComponent implements OnInit {
  private readonly fb = inject(FirebaseService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly saasStore = inject(SaasStoreService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly i18n = inject(AdminI18nService);

  readonly providers: { id: IptspProviderId; label: string }[] = [
    { id: 'BRILLIANT', label: 'Brilliant Connect (09638)' },
    { id: 'AMBERIT', label: 'AmberIT IP Phone (09611)' },
    { id: 'AGNI', label: 'Agni Systems IPTSP' },
    { id: 'METRONET', label: 'MetroNet IPTSP' },
    { id: 'BTCL', label: 'BTCL Alaap (09696)' },
    { id: 'CUSTOM', label: 'Custom SIP Trunk' },
  ];

  readonly activeTab = signal<VoiceHubTab>('settings');
  readonly settingsSection = signal<SettingsSection>('voice');
  readonly poolSidePanel = signal<PoolSidePanel>('add_edit');
  readonly poolSearch = signal('');
  readonly poolStatusFilter = signal<'ALL' | 'AVAILABLE' | 'ASSIGNED' | 'RESERVED_PENDING'>('ALL');
  readonly ledgerSearch = signal('');

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly granting = signal(false);
  readonly savingNumber = signal(false);
  readonly deletingNumberId = signal<string | null>(null);
  readonly assigningStore = signal(false);
  readonly reviewingOrder = signal(false);
  readonly testingAzureGender = signal<'FEMALE' | 'MALE' | null>(null);
  readonly overview = signal<SuperAdminAiVoiceOverview | null>(null);
  readonly editablePacks = signal<AiCallMinutePack[]>([]);
  readonly editingNumberId = signal<string | null>(null);
  readonly selectedOrder = signal<DedicatedNumberOrder | null>(null);
  private testAudioEl: HTMLAudioElement | null = null;

  readonly storeOptions = computed(() => {
    const list = this.saasStore.allTenants();
    if (list.length > 0) return list;
    return [{ id: 'store_demo', name: 'Demo Store', slug: 'demo' }];
  });

  readonly filteredPoolNumbers = computed(() => {
    const list = this.overview()?.dedicatedNumbers ?? [];
    const status = this.poolStatusFilter();
    const q = this.poolSearch().trim().toLowerCase();
    return list.filter((item) => {
      if (status !== 'ALL' && item.status !== status) return false;
      if (!q) return true;
      return (
        item.phoneNumber.toLowerCase().includes(q) ||
        (item.tagLabel || '').toLowerCase().includes(q) ||
        (item.assignedStoreName || '').toLowerCase().includes(q)
      );
    });
  });

  readonly filteredLedgerLogs = computed(() => {
    const list = this.overview()?.recentLogs ?? [];
    const q = this.ledgerSearch().trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (l) =>
        l.customerPhone.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        this.resolveTenantLabel(l.tenantId).toLowerCase().includes(q) ||
        (l.orderNumber || '').toLowerCase().includes(q),
    );
  });

  readonly sortedOrders = computed(() => {
    const list = this.overview()?.dedicatedNumberOrders ?? [];
    return [...list].sort((a, b) => {
      if (a.status === 'PENDING_REVIEW' && b.status !== 'PENDING_REVIEW') return -1;
      if (a.status !== 'PENDING_REVIEW' && b.status === 'PENDING_REVIEW') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  });

  // Real-time data-driven SVG curves & bars computed from actual logs & totals
  readonly kpiCharts = computed(() => {
    const ov = this.overview();
    const logs = (ov?.recentLogs ?? []).slice(0, 24).reverse();
    const bucketCount = 6;
    const callBuckets = new Array<number>(bucketCount).fill(0);
    const confirmBuckets = new Array<number>(bucketCount).fill(0);
    const recBuckets = new Array<number>(bucketCount).fill(0);
    const secBuckets = new Array<number>(bucketCount).fill(0);

    if (logs.length > 0) {
      logs.forEach((log, idx) => {
        const b = Math.min(bucketCount - 1, Math.floor((idx * bucketCount) / logs.length));
        callBuckets[b] += 1;
        secBuckets[b] += Math.max(1, log.billedSeconds || log.durationSeconds || 1);
        if (log.outcome === 'CONFIRMED') confirmBuckets[b] += 1;
        if (log.outcome === 'RECOVERED') recBuckets[b] += 1;
      });
    }

    const maxSec = Math.max(1, ...secBuckets);
    const minuteBars = secBuckets.map((s) => Math.max(18, Math.round((s / maxSec) * 100)));
    const totalCalls = ov?.totals?.totalCalls ?? 0;
    const confirmed = ov?.totals?.confirmedOrdersCount ?? 0;
    const confirmRatePct = totalCalls > 0 ? Math.round((confirmed / totalCalls) * 100) : 0;
    const totalPool = ov?.dedicatedNumbers?.length ?? 0;
    const assigned = ov?.totals?.assignedNumbersCount ?? 0;
    const poolUsedPct = totalPool > 0 ? Math.round((assigned / totalPool) * 100) : 0;

    return {
      calls: buildSmoothAreaPath(callBuckets),
      confirmed: buildSmoothAreaPath(confirmBuckets),
      recovered: buildSmoothAreaPath(recBuckets),
      minuteBars,
      confirmRatePct,
      poolUsedPct,
    };
  });

  readonly settingsForm = this.formBuilder.nonNullable.group({
    activeVoiceProvider: ['GEMINI' as AiVoiceProvider],
    azureFemaleVoice: ['bn-BD-NabanitaNeural'],
    azureMaleVoice: ['bn-BD-PradeepNeural'],
    defaultSmartRateBdtPerMin: [2.5],
    defaultLiveRateBdtPerMin: [6.0],
    liveSecondMultiplier: [2],
    freeTrialMinutesForNewStore: [10],
    defaultSipProvider: ['BRILLIANT' as IptspProviderId],
    defaultSipHost: [''],
    defaultSipPort: [5060],
    defaultSipTransport: ['UDP' as 'UDP' | 'TCP' | 'TLS'],
    defaultSipCallerId: ['09638000100'],
    defaultSipUsername: [''],
    defaultSipPassword: [''],
    autoCallNewCodOrders: [true],
    autoCallAbandonedMinutes: [15],
    burstAttempts: [3],
    burstGapMinutes: [10],
    delayedFollowupMinutes: [120],
    multiDayEnabled: [true],
    multiDayWindowDays: [3],
    morningSlots: [1],
    afternoonSlots: [1],
    exhaustedAction: ['AUTO_HOLD' as AiCallExhaustedAction],
    callbackDaysDefault: [5],
  });

  readonly grantForm = this.formBuilder.nonNullable.group({
    storeId: ['store_demo'],
    minutes: [120],
    reason: ['Promotional bonus AI Voice minutes'],
  });

  readonly numberForm = this.formBuilder.nonNullable.group({
    phoneNumber: [''],
    tier: ['BASIC' as DedicatedNumberTier],
    tagLabel: [''],
    setupPriceBdt: [1500],
    monthlyFeeBdt: [600],
    sipProvider: ['BRILLIANT' as IptspProviderId],
    sipUsername: [''],
    inboundCallbackEnabled: [true],
  });

  readonly assignForm = this.formBuilder.nonNullable.group({
    storeId: ['store_demo'],
    numberId: [''],
    renewalDays: [30],
  });

  readonly reviewForm = this.formBuilder.nonNullable.group({
    sipProvider: ['BRILLIANT' as IptspProviderId],
    sipUsername: [''],
    renewalDays: [30],
    reviewNote: [''],
  });

  ngOnInit(): void {
    const firstTenant = this.storeOptions()[0];
    if (firstTenant) {
      this.grantForm.patchValue({ storeId: firstTenant.id });
      this.assignForm.patchValue({ storeId: firstTenant.id });
    }
    void this.loadOverview();
  }

  tabButtonClass(tab: VoiceHubTab): string {
    if (this.activeTab() === tab) {
      return 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs';
    }
    return 'text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white';
  }

  sectionBtnClass(sec: SettingsSection): string {
    if (this.settingsSection() === sec) {
      return 'bg-slate-900 text-white dark:bg-white dark:text-slate-950';
    }
    return 'text-slate-600 dark:text-neutral-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.08]';
  }

  tierLabel(tier: DedicatedNumberTier): string {
    if (tier === 'VIP_GOLDEN') return 'VIP Golden';
    if (tier === 'PREMIUM') return 'Premium';
    return 'Basic';
  }

  tierTextClass(tier: DedicatedNumberTier): string {
    if (tier === 'VIP_GOLDEN') return 'text-amber-700 dark:text-amber-300';
    if (tier === 'PREMIUM') return 'text-violet-700 dark:text-violet-300';
    return 'text-slate-700 dark:text-neutral-300';
  }

  numberStatusTextClass(status: DedicatedNumberItem['status']): string {
    if (status === 'AVAILABLE') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'ASSIGNED') return 'text-sky-700 dark:text-sky-400';
    if (status === 'RESERVED_PENDING') return 'text-amber-700 dark:text-amber-300';
    return 'text-rose-600 dark:text-rose-400';
  }

  orderStatusTextClass(status: DedicatedNumberOrder['status']): string {
    if (status === 'APPROVED') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'REJECTED') return 'text-rose-600 dark:text-rose-400';
    return 'text-amber-700 dark:text-amber-300';
  }

  paymentMethodLabel(method: DedicatedNumberOrder['paymentMethod']): string {
    if (method === 'NAGAD_SEND_MONEY') return 'Nagad';
    if (method === 'ROCKET_SEND_MONEY') return 'Rocket';
    return 'bKash';
  }

  isImageDataUrl(url: string): boolean {
    return typeof url === 'string' && url.startsWith('data:image/');
  }

  isPdfDataUrl(url: string): boolean {
    return typeof url === 'string' && url.startsWith('data:application/pdf');
  }

  safeDocUrl(url: string): SafeResourceUrl {
    const safe = this.isPdfDataUrl(url) ? url : 'about:blank';
    return this.sanitizer.bypassSecurityTrustResourceUrl(safe);
  }

  resolveTenantLabel(tenantId: string): string {
    const match = this.saasStore.allTenants().find((t) => t.id === tenantId);
    return match ? `${match.name} (${match.slug})` : tenantId;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = await this.fb.auth.currentUser?.getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  async loadOverview(): Promise<void> {
    this.loading.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch('/api/v1/super-admin/ai-calls/overview', { headers });
      if (!resp.ok) return;
      const data = (await resp.json()) as SuperAdminAiVoiceOverview;
      this.overview.set(data);
      const p = data.platformSettings;
      if (p) {
        const g = p.globalAutomationRule;
        const r = g?.retryRule;
        this.settingsForm.patchValue({
          activeVoiceProvider: p.activeVoiceProvider === 'AZURE_BN_BD' ? 'AZURE_BN_BD' : 'GEMINI',
          azureFemaleVoice: p.azureFemaleVoice || 'bn-BD-NabanitaNeural',
          azureMaleVoice: p.azureMaleVoice || 'bn-BD-PradeepNeural',
          defaultSmartRateBdtPerMin: Number(p.defaultSmartRateBdtPerMin ?? 2.5),
          defaultLiveRateBdtPerMin: Number(p.defaultLiveRateBdtPerMin ?? 6),
          liveSecondMultiplier: Number(p.liveSecondMultiplier ?? 2),
          freeTrialMinutesForNewStore: Number(p.freeTrialMinutesForNewStore ?? 10),
          defaultSipProvider: p.defaultSipProvider || 'BRILLIANT',
          defaultSipHost: p.defaultSipHost || '',
          defaultSipPort: Number(p.defaultSipPort ?? 5060),
          defaultSipTransport: p.defaultSipTransport || 'UDP',
          defaultSipCallerId: p.defaultSipCallerId || '09638000100',
          defaultSipUsername: p.defaultSipUsername || '',
          defaultSipPassword: '',
          autoCallNewCodOrders: g?.autoCallNewCodOrders !== false,
          autoCallAbandonedMinutes: Number(g?.autoCallAbandonedMinutes ?? 15),
          burstAttempts: Number(r?.burstAttempts ?? 3),
          burstGapMinutes: Number(r?.burstGapMinutes ?? 10),
          delayedFollowupMinutes: Number(r?.delayedFollowupMinutes ?? 120),
          multiDayEnabled: r?.multiDayEnabled !== false,
          multiDayWindowDays: Number(r?.multiDayWindowDays ?? 3),
          morningSlots: Number(r?.morningSlots ?? 1),
          afternoonSlots: Number(r?.afternoonSlots ?? 1),
          exhaustedAction: (r?.exhaustedAction || 'AUTO_HOLD') as AiCallExhaustedAction,
          callbackDaysDefault: Number(r?.callbackDaysDefault ?? 5),
        });
        this.editablePacks.set(Array.isArray(p.packs) ? p.packs.map((x) => ({ ...x })) : []);
      }
    } finally {
      this.loading.set(false);
    }
  }

  selectVoiceProvider(provider: AiVoiceProvider): void {
    this.settingsForm.patchValue({ activeVoiceProvider: provider });
  }

  async testAzureVoice(gender: 'FEMALE' | 'MALE'): Promise<void> {
    this.testingAzureGender.set(gender);
    try {
      const headers = await this.getAuthHeaders();
      const v = this.settingsForm.getRawValue();
      const resp = await fetch('/api/v1/super-admin/ai-calls/test-azure-voice', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          gender,
          femaleVoice: v.azureFemaleVoice,
          maleVoice: v.azureMaleVoice,
        }),
      });
      const data = (await resp.json()) as {
        audioWavBase64?: string;
        voiceUsed?: string;
        region?: string;
        error?: string;
      };
      if (!resp.ok || !data.audioWavBase64) {
        this.toast.show('Azure Voice Test', data.error || 'Could not test Azure voice.', 'danger');
        return;
      }
      if (this.testAudioEl) {
        this.testAudioEl.pause();
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioWavBase64}`);
      this.testAudioEl = audio;
      await audio.play();
      this.toast.show(
        'Azure Neural Active',
        `Playing ${data.voiceUsed || 'bn-BD'} (${data.region || 'azure'}).`,
        'success',
      );
    } catch (err) {
      this.toast.show(
        'Azure Voice Test',
        err instanceof Error ? err.message : 'Unable to play Azure test voice.',
        'danger',
      );
    } finally {
      this.testingAzureGender.set(null);
    }
  }

  addPack(): void {
    this.editablePacks.update((packs) => [
      ...packs,
      {
        id: `pack_custom_${Date.now().toString(36)}`,
        name: 'Custom Voice Pack',
        nameBn: 'কাস্টম ভয়েস প্যাক',
        minutes: 100,
        priceBdt: 350,
        active: true,
      },
    ]);
  }

  removePack(idx: number): void {
    this.editablePacks.update((packs) => packs.filter((_, i) => i !== idx));
  }

  updatePackField(idx: number, key: 'name' | 'nameBn', val: string): void {
    this.editablePacks.update((packs) =>
      packs.map((p, i) => (i === idx ? { ...p, [key]: val } : p)),
    );
  }

  updatePackNumber(idx: number, key: 'minutes' | 'priceBdt', raw: string): void {
    const num = Math.max(1, Math.round(Number(raw || 1)));
    this.editablePacks.update((packs) =>
      packs.map((p, i) => (i === idx ? { ...p, [key]: num } : p)),
    );
  }

  updatePackBool(idx: number, key: 'active', checked: boolean): void {
    this.editablePacks.update((packs) =>
      packs.map((p, i) => (i === idx ? { ...p, [key]: checked } : p)),
    );
  }

  async savePlatformSettings(): Promise<void> {
    this.saving.set(true);
    try {
      const v = this.settingsForm.getRawValue();
      const headers = await this.getAuthHeaders();
      const resp = await fetch('/api/v1/super-admin/ai-calls/settings', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          activeVoiceProvider: v.activeVoiceProvider,
          azureFemaleVoice: v.azureFemaleVoice,
          azureMaleVoice: v.azureMaleVoice,
          defaultSmartRateBdtPerMin: Number(v.defaultSmartRateBdtPerMin),
          defaultLiveRateBdtPerMin: Number(v.defaultLiveRateBdtPerMin),
          liveSecondMultiplier: Number(v.liveSecondMultiplier),
          freeTrialMinutesForNewStore: Number(v.freeTrialMinutesForNewStore),
          defaultSipProvider: v.defaultSipProvider,
          defaultSipHost: v.defaultSipHost.trim(),
          defaultSipPort: Number(v.defaultSipPort),
          defaultSipTransport: v.defaultSipTransport,
          defaultSipCallerId: v.defaultSipCallerId.trim(),
          defaultSipUsername: v.defaultSipUsername.trim(),
          ...(v.defaultSipPassword.trim() ? { defaultSipPassword: v.defaultSipPassword.trim() } : {}),
          globalAutomationRule: {
            autoCallNewCodOrders: Boolean(v.autoCallNewCodOrders),
            autoCallAbandonedMinutes: Number(v.autoCallAbandonedMinutes),
            retryRule: {
              burstAttempts: Number(v.burstAttempts),
              burstGapMinutes: Number(v.burstGapMinutes),
              delayedFollowupMinutes: Number(v.delayedFollowupMinutes),
              multiDayEnabled: Boolean(v.multiDayEnabled),
              multiDayWindowDays: Number(v.multiDayWindowDays),
              morningSlots: Number(v.morningSlots),
              afternoonSlots: Number(v.afternoonSlots),
              exhaustedAction: v.exhaustedAction,
              callbackDaysDefault: Number(v.callbackDaysDefault),
            },
          },
          packs: this.editablePacks(),
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: 'Failed to save AI Voice settings.' }));
        this.toast.show('Error', err.error || 'Could not update settings.', 'danger');
        return;
      }
      this.toast.show(
        'AI Voice Hub Saved',
        'Voice provider, central SIP trunk, global retry rules, and minute packs updated.',
        'success',
      );
      await this.loadOverview();
    } finally {
      this.saving.set(false);
    }
  }

  startEditNumber(item: DedicatedNumberItem): void {
    this.editingNumberId.set(item.id);
    this.poolSidePanel.set('add_edit');
    this.numberForm.patchValue({
      phoneNumber: item.phoneNumber,
      tier: item.tier,
      tagLabel: item.tagLabel || '',
      setupPriceBdt: item.setupPriceBdt,
      monthlyFeeBdt: item.monthlyFeeBdt,
      sipProvider: item.sipProvider || 'BRILLIANT',
      sipUsername: item.sipUsername || '',
      inboundCallbackEnabled: item.inboundCallbackEnabled,
    });
  }

  resetNumberForm(): void {
    this.editingNumberId.set(null);
    this.numberForm.reset({
      phoneNumber: '',
      tier: 'BASIC',
      tagLabel: '',
      setupPriceBdt: 1500,
      monthlyFeeBdt: 600,
      sipProvider: 'BRILLIANT',
      sipUsername: '',
      inboundCallbackEnabled: true,
    });
  }

  async saveDedicatedNumber(): Promise<void> {
    const v = this.numberForm.getRawValue();
    if (!v.phoneNumber.trim()) {
      this.toast.show('Validation', 'Please enter a valid 096xx phone number.', 'danger');
      return;
    }
    this.savingNumber.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const editId = this.editingNumberId();
      const url = editId
        ? `/api/v1/super-admin/ai-calls/dedicated-numbers/${encodeURIComponent(editId)}`
        : '/api/v1/super-admin/ai-calls/dedicated-numbers';
      const resp = await fetch(url, {
        method: editId ? 'PATCH' : 'POST',
        headers,
        body: JSON.stringify({
          phoneNumber: v.phoneNumber.trim(),
          tier: v.tier,
          tagLabel: v.tagLabel.trim() || undefined,
          setupPriceBdt: Number(v.setupPriceBdt),
          monthlyFeeBdt: Number(v.monthlyFeeBdt),
          sipProvider: v.sipProvider,
          sipUsername: v.sipUsername.trim() || undefined,
          inboundCallbackEnabled: Boolean(v.inboundCallbackEnabled),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        this.toast.show('Error', data.error || 'Could not save 096xx number.', 'danger');
        return;
      }
      this.toast.show(
        editId ? 'Number Updated' : '096xx Number Added',
        `${v.phoneNumber.trim()} saved to the dedicated number pool.`,
        'success',
      );
      this.resetNumberForm();
      await this.loadOverview();
    } finally {
      this.savingNumber.set(false);
    }
  }

  async deleteNumber(item: DedicatedNumberItem): Promise<void> {
    this.deletingNumberId.set(item.id);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(
        `/api/v1/super-admin/ai-calls/dedicated-numbers/${encodeURIComponent(item.id)}`,
        { method: 'DELETE', headers },
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        this.toast.show('Error', data.error || 'Could not remove number.', 'danger');
        return;
      }
      this.toast.show('Removed', `${item.phoneNumber} removed from pool.`, 'success');
      if (this.editingNumberId() === item.id) {
        this.resetNumberForm();
      }
      await this.loadOverview();
    } finally {
      this.deletingNumberId.set(null);
    }
  }

  async applyStoreNumberAssignment(): Promise<void> {
    const v = this.assignForm.getRawValue();
    if (!v.storeId) return;
    this.assigningStore.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const store = this.storeOptions().find((s) => s.id === v.storeId);
      const resp = await fetch(
        `/api/v1/super-admin/ai-calls/stores/${encodeURIComponent(v.storeId)}/assign-number`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            storeName: store?.name || v.storeId,
            numberId: v.numberId.trim() ? v.numberId.trim() : null,
            renewalDays: Number(v.renewalDays || 30),
            inboundCallbackEnabled: true,
          }),
        },
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        this.toast.show('Error', data.error || 'Could not update store assignment.', 'danger');
        return;
      }
      this.toast.show(
        'Store Number Updated',
        v.numberId.trim()
          ? `Dedicated 096xx provisioned for ${store?.name || v.storeId} (${v.renewalDays}d).`
          : `${store?.name || v.storeId} reverted to Default Shared 096xx.`,
        'success',
      );
      await this.loadOverview();
    } finally {
      this.assigningStore.set(false);
    }
  }

  openOrderReviewModal(order: DedicatedNumberOrder): void {
    this.selectedOrder.set(order);
    this.reviewForm.reset({
      sipProvider: this.overview()?.platformSettings?.defaultSipProvider || 'BRILLIANT',
      sipUsername: '',
      renewalDays: 30,
      reviewNote: order.reviewNote || '',
    });
  }

  closeOrderReviewModal(): void {
    this.selectedOrder.set(null);
  }

  async submitOrderDecision(decision: 'APPROVED' | 'REJECTED'): Promise<void> {
    const ord = this.selectedOrder();
    if (!ord) return;
    const v = this.reviewForm.getRawValue();
    this.reviewingOrder.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(
        `/api/v1/super-admin/ai-calls/dedicated-number-orders/${encodeURIComponent(ord.id)}/review`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            decision,
            reviewNote:
              v.reviewNote.trim() ||
              (decision === 'APPROVED'
                ? 'KYC & payment verified. Dedicated 096xx number activated.'
                : 'KYC or payment could not be verified. Please re-submit.'),
            sipProvider: v.sipProvider,
            sipUsername: v.sipUsername.trim() || undefined,
            renewalDays: Number(v.renewalDays || 30),
          }),
        },
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        this.toast.show('Error', data.error || 'Could not complete order review.', 'danger');
        return;
      }
      this.toast.show(
        decision === 'APPROVED' ? 'Dedicated Number Activated' : 'Order Rejected',
        decision === 'APPROVED'
          ? `${ord.phoneNumber} is now live for ${ord.storeName} with Inbound AI Callback enabled.`
          : `${ord.phoneNumber} released back to Available pool.`,
        decision === 'APPROVED' ? 'success' : 'warning',
      );
      this.closeOrderReviewModal();
      await this.loadOverview();
    } finally {
      this.reviewingOrder.set(false);
    }
  }

  async grantMinutes(): Promise<void> {
    const v = this.grantForm.getRawValue();
    if (!v.storeId) return;
    this.granting.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(
        `/api/v1/super-admin/ai-calls/stores/${encodeURIComponent(v.storeId)}/grant-minutes`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            minutes: Number(v.minutes),
            reason: v.reason.trim() || `Super Admin granted ${v.minutes} min`,
          }),
        },
      );
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        this.toast.show('Error', data.error || 'Could not grant minutes.', 'danger');
        return;
      }
      this.toast.show('Minutes Credited', `Granted +${v.minutes} min to ${this.resolveTenantLabel(v.storeId)}.`, 'success');
      await this.loadOverview();
    } finally {
      this.granting.set(false);
    }
  }

  async quickGrant60(tenantId: string): Promise<void> {
    this.grantForm.patchValue({
      storeId: tenantId,
      minutes: 60,
      reason: 'Quick +60 min grant from Super Admin Wallets',
    });
    await this.grantMinutes();
  }
}
