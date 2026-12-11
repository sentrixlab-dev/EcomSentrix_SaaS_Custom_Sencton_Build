import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import * as QRCode from 'qrcode';
import { FirebaseService } from '../../../core/firebase/firebase.service';
import type { Tenant } from '../../../core/models/saas.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { ToastService } from '../../../core/services/toast.service';
import { MfsBrandLogoComponent, type MfsChannel } from '../../../shared/payments/mfs-brand-logos';
import { MfsPaymentModalComponent } from '../../../shared/payments/mfs-payment-modal';

interface ChannelFormRow {
  channel: MfsChannel;
  labelEn: string;
  labelBn: string;
  accent: string;
  placeholder: string;
  helperEn: string;
  helperBn: string;
}

const MERCHANT_CHANNEL_ROWS: ChannelFormRow[] = [
  {
    channel: 'BKASH',
    labelEn: 'bKash Personal',
    labelBn: 'বিকাশ পার্সোনাল',
    accent: '#E2136E',
    placeholder: '017XXXXXXXX',
    helperEn: '11-digit bKash Personal number',
    helperBn: '১১ ডিজিটের বিকাশ পার্সোনাল নম্বর',
  },
  {
    channel: 'NAGAD',
    labelEn: 'Nagad Personal',
    labelBn: 'নগদ পার্সোনাল',
    accent: '#EC1C24',
    placeholder: '018XXXXXXXX',
    helperEn: '11-digit Nagad Personal number',
    helperBn: '১১ ডিজিটের নগদ পার্সোনাল নম্বর',
  },
  {
    channel: 'ROCKET',
    labelEn: 'Rocket Personal',
    labelBn: 'রকেট পার্সোনাল',
    accent: '#8C1D82',
    placeholder: '017XXXXXXXXX',
    helperEn: '11 or 12-digit Rocket number (check digit supported)',
    helperBn: '১১ বা ১২ ডিজিটের রকেট নম্বর',
  },
  {
    channel: 'UPAY',
    labelEn: 'Upay Personal',
    labelBn: 'উপায় পার্সোনাল',
    accent: '#0054A6',
    placeholder: '019XXXXXXXX',
    helperEn: '11-digit Upay Personal number',
    helperBn: '১১ ডিজিটের উপায় পার্সোনাল নম্বর',
  },
  {
    channel: 'BANGLA_QR',
    labelEn: 'Bangla QR (Optional)',
    labelBn: 'বাংলা QR (ঐচ্ছিক)',
    accent: '#0E7C2F',
    placeholder: 'Account / Merchant ID',
    helperEn: 'Interoperable Bangla QR account + EMVCo payload',
    helperBn: 'বাংলা QR অ্যাকাউন্ট ও EMVCo পেলোড',
  },
];

type HubTab = 'channels' | 'pairing' | 'wallet';
type PairingOption = 'native' | 'third_party' | 'pool';

interface NativePaySyncBridge {
  configurePaySync?: (payloadJson: string) => void;
}

interface WindowWithPaySync extends Window {
  JsToNativeInterface?: NativePaySyncBridge;
}

interface PairingInfoPayload {
  webhookUrl: string;
  universalWebhookUrl?: string;
  secret: string;
  qrPayload: string;
  nativeBridgePayload?: string;
}

interface MerchantPaySyncOverview {
  config?: {
    routingPreference?: 'AUTO_FALLBACK' | 'DIRECT_ONLY' | 'PLATFORM_POOL_ONLY';
    sandboxMode?: boolean;
    devicePairingSecretMasked?: string;
    branding?: {
      storeName?: string;
      logoUrl?: string;
      websiteUrl?: string;
      supportHotline?: string;
    };
    channels?: Record<
      string,
      { enabled?: boolean; accountNumber?: string; qrPayload?: string } | undefined
    >;
  };
  publicPreview?: {
    activeMode?: 'DIRECT_MERCHANT' | 'PLATFORM_POOL' | 'HYBRID';
  };
  platformPoolStatus?: {
    platformFeePercent?: number;
    minPayoutBdt?: number;
  };
  wallet?: {
    availableBalanceBdt?: number;
    pendingPayoutBdt?: number;
    totalGrossCollectedBdt?: number;
    totalSettledOutBdt?: number;
  };
  payoutRequests?: {
    id: string;
    destinationChannel: string;
    destinationAccount: string;
    amountBdt: number;
    status: string;
    disbursementTrxId?: string;
  }[];
  sessions?: {
    id: string;
    invoiceNumber: string;
    channel: string;
    purpose: string;
    senderPhoneDisplay?: string;
    referenceCode: string;
    amount: number;
    routingMode: string;
    status: string;
    verifiedTrxId?: string;
    manualTrxId?: string;
  }[];
}

const KOTLIN_BRIDGE_SNIPPET = `@JavascriptInterface
fun configurePaySync(configJson: String) {
    val cfg = JSONObject(configJson)
    // Persist webhookUrl, secret, tenantId & allowlistedSenders in EncryptedSharedPreferences
    PaySyncPrefs.save(context, cfg)
    // Start/refresh KeepSessionService notification + SMS listener
    KeepSessionService.refreshPaySync(context)
    webView.post {
        webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('paysync:paired', { detail: { ok: true } }))",
            null
        )
    }
}`;

const THIRD_PARTY_BODY_TEMPLATE = '{"sender":"%from%","message":"%text%"}';

@Component({
  selector: 'app-paysync-merchant-hub',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe, MfsBrandLogoComponent, MfsPaymentModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] shadow-sm overflow-hidden">
      <!-- Top Triple-Mode Header -->
      <div class="p-5 sm:p-6 border-b border-slate-200/80 dark:border-white/10 bg-gradient-to-r from-slate-50 via-white to-slate-50/70 dark:from-white/[0.03] dark:via-transparent dark:to-white/[0.02]">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-1.5 min-w-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 shrink-0">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">qr_code_scanner</mat-icon>
              </span>
              <h2 class="text-base sm:text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
                {{ i18n.bi('5-in-1 Personal MFS & Bangla QR Auto-Verify Gateway (PaySync)', '৫-ইন-১ পার্সোনাল MFS ও বাংলা QR অটো-ভেরিফাই গেটওয়ে (PaySync)') }}
              </h2>
              <span
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold"
                [class.border-emerald-200]="activeRoutingMode() === 'DIRECT_MERCHANT'"
                [class.bg-emerald-50]="activeRoutingMode() === 'DIRECT_MERCHANT'"
                [class.text-emerald-800]="activeRoutingMode() === 'DIRECT_MERCHANT'"
                [class.border-indigo-200]="activeRoutingMode() === 'HYBRID'"
                [class.bg-indigo-50]="activeRoutingMode() === 'HYBRID'"
                [class.text-indigo-800]="activeRoutingMode() === 'HYBRID'"
                [class.border-amber-200]="activeRoutingMode() === 'PLATFORM_POOL'"
                [class.bg-amber-50]="activeRoutingMode() === 'PLATFORM_POOL'"
                [class.text-amber-800]="activeRoutingMode() === 'PLATFORM_POOL'"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">verified</mat-icon>
                @if (activeRoutingMode() === 'DIRECT_MERCHANT') {
                  {{ i18n.bi('Direct Merchant (0% Fee)', 'নিজস্ব নম্বর (০% ফি)') }}
                } @else if (activeRoutingMode() === 'HYBRID') {
                  {{ i18n.bi('Hybrid: Direct + Platform Pool', 'হাইব্রিড: নিজস্ব + প্ল্যাটফর্ম পুল') }}
                } @else {
                  {{ i18n.bi('Central Platform Pool Active', 'সেন্ট্রাল প্ল্যাটফর্ম পুল চালু') }}
                }
              </span>
            </div>
            <p class="text-xs text-slate-600 dark:text-neutral-400 max-w-3xl leading-relaxed">
              {{
                i18n.bi(
                  'Customers send money without typing TrxID — payments auto-verify in 2–4 seconds via Native Android Admin App, Third-Party SMS Forwarder, or Ecomsentrix Central Pool.',
                  'কাস্টমারকে কোনো TrxID লিখতে হবে না — নেটিভ অ্যান্ড্রয়েড অ্যাডমিন অ্যাপ, থার্ড-পার্টি SMS ফরওয়ার্ডার অথবা সেন্ট্রাল প্ল্যাটফর্ম পুল দিয়ে ২–৪ সেকেন্ডেই পেমেন্ট অটো-ভেরিফাই হবে।'
                )
              }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <!-- Per-Store Test / Sandbox Mode Switch -->
            <button
              type="button"
              (click)="toggleSandboxMode()"
              [disabled]="togglingSandbox()"
              class="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              [class.border-amber-400]="sandboxMode()"
              [class.bg-amber-50]="sandboxMode()"
              [class.text-amber-900]="sandboxMode()"
              [class.dark:bg-amber-500/15]="sandboxMode()"
              [class.dark:text-amber-200]="sandboxMode()"
              [class.border-slate-200]="!sandboxMode()"
              [class.dark:border-white/15]="!sandboxMode()"
              [class.bg-white]="!sandboxMode()"
              [class.dark:bg-white/[0.06]]="!sandboxMode()"
              [class.text-slate-700]="!sandboxMode()"
              [class.dark:text-neutral-200]="!sandboxMode()"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4" [class.text-amber-600]="sandboxMode()" [class.text-slate-400]="!sandboxMode()">
                science
              </mat-icon>
              <span>{{ i18n.bi('Test Mode', 'টেস্ট মোড') }}:</span>
              <span
                class="rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide"
                [class.bg-amber-500]="sandboxMode()"
                [class.text-white]="sandboxMode()"
                [class.bg-slate-200]="!sandboxMode()"
                [class.text-slate-600]="!sandboxMode()"
                [class.dark:bg-white/10]="!sandboxMode()"
                [class.dark:text-neutral-300]="!sandboxMode()"
              >
                {{ sandboxMode() ? i18n.bi('ON', 'চালু') : i18n.bi('OFF', 'বন্ধ') }}
              </span>
            </button>

            <button
              type="button"
              (click)="previewModalOpen.set(true)"
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4 text-[#E2136E]">visibility</mat-icon>
              <span>{{ i18n.bi('Preview Checkout', 'প্রিভিউ দেখুন') }}</span>
            </button>

            <button
              type="button"
              (click)="loadOverview()"
              [disabled]="loading()"
              [attr.aria-label]="i18n.bi('Refresh', 'রিফ্রেশ')"
              class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] text-slate-600 dark:text-neutral-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]" [class.animate-spin]="loading()">refresh</mat-icon>
            </button>
          </div>
        </div>

        @if (loadError()) {
          <div class="mt-4 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900 dark:text-rose-200">
            <div class="flex items-center gap-2">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-rose-600 shrink-0">error_outline</mat-icon>
              <span>{{ loadError() }}</span>
            </div>
            <button
              type="button"
              (click)="loadOverview(true)"
              class="rounded-lg border border-rose-300 bg-white dark:bg-rose-950/60 px-2.5 py-1 text-[11px] font-bold text-rose-800 dark:text-rose-100 hover:bg-rose-100 cursor-pointer shrink-0"
            >
              {{ i18n.bi('Retry', 'আবার চেষ্টা করুন') }}
            </button>
          </div>
        }

        @if (sandboxMode()) {
          <div class="mt-4 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
            <div class="flex items-center gap-2">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-amber-600 shrink-0">science</mat-icon>
              <span>
                <strong>{{ i18n.bi('Test / Sandbox Mode is ON:', 'টেস্ট / স্যান্ডবক্স মোড চালু আছে:') }}</strong>
                {{
                  i18n.bi(
                    'Storefront checkout now shows a 1-click "Simulate Test Payment" button so you can test the full order flow without sending real money. Turn OFF before going live.',
                    'এখন স্টোরফ্রন্টে অর্ডার করার সময় আসল টাকা ছাড়াই ১ ক্লিকে "টেস্ট পেমেন্ট করুন" বাটন দিয়ে পুরো অর্ডার ফ্লো চেক করতে পারবেন। লাইভ করার আগে এটি বন্ধ করে দিন।'
                  )
                }}
              </span>
            </div>
            <button
              type="button"
              (click)="toggleSandboxMode()"
              class="rounded-lg border border-amber-400/80 bg-white dark:bg-amber-950/60 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:text-amber-100 hover:bg-amber-100 cursor-pointer shrink-0"
            >
              {{ i18n.bi('Turn OFF', 'বন্ধ করুন') }}
            </button>
          </div>
        }

        <!-- 3 Clean Navigation Tabs -->
        <div class="mt-5 flex flex-wrap gap-1.5 border-t border-slate-200/70 dark:border-white/10 pt-4">
          <button
            type="button"
            (click)="activeTab.set('channels')"
            class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer"
            [class.bg-slate-950]="activeTab() === 'channels'"
            [class.text-white]="activeTab() === 'channels'"
            [class.dark:bg-white]="activeTab() === 'channels'"
            [class.dark:text-slate-950]="activeTab() === 'channels'"
            [class.text-slate-600]="activeTab() !== 'channels'"
            [class.hover:bg-slate-100]="activeTab() !== 'channels'"
            [class.dark:text-neutral-300]="activeTab() !== 'channels'"
            [class.dark:hover:bg-white/5]="activeTab() !== 'channels'"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">dialpad</mat-icon>
            <span>{{ i18n.bi('MFS Numbers', 'MFS নম্বর') }}</span>
          </button>

          <button
            type="button"
            (click)="openPairingTab()"
            class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer"
            [class.bg-slate-950]="activeTab() === 'pairing'"
            [class.text-white]="activeTab() === 'pairing'"
            [class.dark:bg-white]="activeTab() === 'pairing'"
            [class.dark:text-slate-950]="activeTab() === 'pairing'"
            [class.text-slate-600]="activeTab() !== 'pairing'"
            [class.hover:bg-slate-100]="activeTab() !== 'pairing'"
            [class.dark:text-neutral-300]="activeTab() !== 'pairing'"
            [class.dark:hover:bg-white/5]="activeTab() !== 'pairing'"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">devices</mat-icon>
            <span>{{ i18n.bi('App Connect (3 Options)', 'অ্যাপ কানেক্ট (৩ অপশন)') }}</span>
          </button>

          <button
            type="button"
            (click)="activeTab.set('wallet')"
            class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer"
            [class.bg-slate-950]="activeTab() === 'wallet'"
            [class.text-white]="activeTab() === 'wallet'"
            [class.dark:bg-white]="activeTab() === 'wallet'"
            [class.dark:text-slate-950]="activeTab() === 'wallet'"
            [class.text-slate-600]="activeTab() !== 'wallet'"
            [class.hover:bg-slate-100]="activeTab() !== 'wallet'"
            [class.dark:text-neutral-300]="activeTab() !== 'wallet'"
            [class.dark:hover:bg-white/5]="activeTab() !== 'wallet'"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">account_balance_wallet</mat-icon>
            <span class="tabular-nums">
              {{ i18n.bi('Wallet & Activity', 'ওয়ালেট ও হিস্ট্রি') }}
              @if (walletBalance() > 0) {
                (৳{{ walletBalance() | number }})
              }
            </span>
          </button>
        </div>
      </div>

      <!-- BODY -->
      <div class="p-5 sm:p-6">
        @if (activeTab() === 'channels') {
          <form [formGroup]="configForm" (ngSubmit)="saveMerchantConfig()" class="space-y-6">
            <!-- Per-Channel Independent Number Management -->
            <div class="space-y-4">
              <div class="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 class="text-sm font-extrabold text-slate-950 dark:text-white">
                    {{ i18n.bi('Per-Channel Personal MFS Numbers (Independent & Editable Anytime)', 'প্রতিটি চ্যানেলের আলাদা পার্সোনাল MFS নম্বর (যেকোনো সময় পরিবর্তনযোগ্য)') }}
                  </h3>
                  <p class="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    {{
                      i18n.bi(
                        'Set a separate number for each gateway, or use the quick-fill helper below if all 4 MFS share one number. Click "Change Number" anytime to update a single channel.',
                        'প্রতিটি গেটওয়ের জন্য আলাদা আলাদা নম্বর দিন অথবা নিচের কুইক-ফিল দিয়ে একসাথে সবগুলোতে একই নম্বর বসিয়ে পরে প্রয়োজনমতো যেকোনো চ্যানেলের "নম্বর পরিবর্তন করুন" দিয়ে বদলাতে পারবেন।'
                      )
                    }}
                  </p>
                </div>
              </div>

              <!-- Optional Quick-Fill Helper (Apply 1 Number to All 4 MFS Channels) -->
              <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div class="flex items-center gap-2 min-w-0 sm:max-w-xs">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-slate-500 shrink-0">auto_fix_high</mat-icon>
                  <label for="paysync-bulk-number" class="text-xs font-bold text-slate-800 dark:text-neutral-200">
                    {{ i18n.bi('Same number for all 4 MFS? (Optional)', 'সবগুলো MFS-এ একই নম্বর? (ঐচ্ছিক)') }}
                  </label>
                </div>
                <div class="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    id="paysync-bulk-number"
                    type="text"
                    inputmode="numeric"
                    [value]="bulkNumberInput()"
                    (input)="onBulkNumberInput($event)"
                    placeholder="017XXXXXXXX"
                    class="flex-1 min-w-[160px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums"
                  />
                  <button
                    type="button"
                    [disabled]="savingConfig()"
                    (click)="applyBulkNumberToAllMfs()"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 dark:bg-white px-3.5 py-2 text-xs font-bold text-white dark:text-slate-950 hover:opacity-90 transition-opacity cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">{{ savingConfig() ? 'hourglass_top' : 'done_all' }}</mat-icon>
                    <span>
                      {{
                        savingConfig()
                          ? i18n.bi('Saving...', 'সেভ হচ্ছে...')
                          : i18n.bi('Apply & Save to bKash, Nagad, Rocket & Upay', 'বিকাশ, নগদ, রকেট ও উপায়ে বসিয়ে সেভ করুন')
                      }}
                    </span>
                  </button>
                </div>
              </div>

              <!-- 5 Dedicated Independent Channel Cards -->
              <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                @for (row of channelRows; track row.channel) {
                  <div
                    class="rounded-xl border p-4 space-y-3 transition-colors"
                    [class.border-slate-900]="editingChannel() === row.channel"
                    [class.dark:border-white]="editingChannel() === row.channel"
                    [class.bg-white]="editingChannel() === row.channel"
                    [class.dark:bg-white/[0.04]]="editingChannel() === row.channel"
                    [class.border-slate-200]="editingChannel() !== row.channel"
                    [class.dark:border-white/10]="editingChannel() !== row.channel"
                    [class.bg-white]="editingChannel() !== row.channel"
                    [class.dark:bg-white/[0.02]]="editingChannel() !== row.channel"
                  >
                    <!-- Card Top Row: Logo + Title + Active Toggle -->
                    <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <app-mfs-brand-logo [channel]="row.channel" variant="tab" />
                        <div class="min-w-0">
                          <p class="text-xs font-extrabold text-slate-950 dark:text-white truncate">
                            {{ i18n.bi(row.labelEn, row.labelBn) }}
                          </p>
                          <p class="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                            {{ i18n.bi(row.helperEn, row.helperBn) }}
                          </p>
                        </div>
                      </div>

                      <label
                        [attr.for]="'paysync-en-' + row.channel"
                        class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-neutral-200 cursor-pointer shrink-0"
                      >
                        <input
                          [id]="'paysync-en-' + row.channel"
                          type="checkbox"
                          [formControl]="getChannelEnabledControl(row.channel)"
                          (change)="onChannelDirectToggle(row.channel)"
                          class="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                        />
                        <span>{{ i18n.bi('Direct', 'চালু') }}</span>
                      </label>
                    </div>

                    <!-- Saved Display View vs Inline Edit View -->
                    @if (hasSavedNumber(row.channel) && editingChannel() !== row.channel) {
                      <div class="space-y-2.5">
                        <div class="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#0f1117] px-3 py-2.5">
                          <div class="min-w-0">
                            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-neutral-400">
                              {{ i18n.bi('Active Receiving Number', 'সেভ করা নম্বর') }}
                            </p>
                            <p class="text-sm font-mono font-extrabold text-slate-950 dark:text-white tabular-nums truncate">
                              {{ getChannelNumberControl(row.channel).value }}
                            </p>
                          </div>
                          <button
                            type="button"
                            (click)="startEditingChannel(row.channel)"
                            class="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">edit</mat-icon>
                            <span>{{ i18n.bi('Change Number', 'নম্বর পরিবর্তন') }}</span>
                          </button>
                        </div>

                        @if (row.channel === 'BANGLA_QR' && configForm.controls.banglaQrPayload.value) {
                          <p class="text-[10.5px] font-mono text-slate-500 dark:text-neutral-400 truncate">
                            QR: {{ configForm.controls.banglaQrPayload.value }}
                          </p>
                        }
                      </div>
                    } @else {
                      <div class="space-y-2.5">
                        <div>
                          <label
                            [attr.for]="'paysync-num-' + row.channel"
                            class="block text-[10.5px] font-bold text-slate-600 dark:text-neutral-300 mb-1"
                          >
                            {{ i18n.bi('Personal Number / Account', 'পার্সোনাল নম্বর / অ্যাকাউন্ট') }}
                          </label>
                          <div class="flex items-center gap-2">
                            <input
                              [id]="'paysync-num-' + row.channel"
                              type="text"
                              [formControl]="getChannelNumberControl(row.channel)"
                              [placeholder]="row.placeholder"
                              class="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-950 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/20 dark:focus:ring-white/20"
                            />
                            @if (editingChannel() !== row.channel && row.channel !== 'BANGLA_QR') {
                              <button
                                type="button"
                                (click)="saveSingleChannel(row.channel)"
                                [disabled]="savingConfig() || !hasTypedChannelValue(row.channel)"
                                class="inline-flex items-center gap-1 rounded-lg bg-slate-950 dark:bg-white px-3 py-2 text-[11px] font-bold text-white dark:text-slate-950 hover:opacity-90 transition-opacity cursor-pointer shrink-0 disabled:opacity-40"
                              >
                                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">check</mat-icon>
                                <span>{{ i18n.bi('Save', 'সেভ') }}</span>
                              </button>
                            }
                          </div>
                        </div>

                        @if (row.channel === 'BANGLA_QR') {
                          <div>
                            <label
                              for="paysync-bangla-qr-payload"
                              class="block text-[10.5px] font-bold text-slate-600 dark:text-neutral-300 mb-1"
                            >
                              {{ i18n.bi('Bangla QR EMVCo Payload / Image URL', 'বাংলা QR পেলোড বা ইমেজ URL') }}
                            </label>
                            <input
                              id="paysync-bangla-qr-payload"
                              type="text"
                              formControlName="banglaQrPayload"
                              [placeholder]="i18n.bi('EMVCo payload string or image URL', 'EMVCo পেলোড অথবা ইমেজ URL')"
                              class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-[11px] text-slate-900 dark:text-white"
                            />
                          </div>
                        }

                        @if (editingChannel() === row.channel || row.channel === 'BANGLA_QR') {
                          <div class="flex items-center justify-end gap-2 pt-0.5">
                            @if (editingChannel() === row.channel) {
                              <button
                                type="button"
                                (click)="clearSingleChannel(row.channel)"
                                [disabled]="savingConfig()"
                                class="mr-auto rounded-lg border border-rose-200 dark:border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                              >
                                {{ i18n.bi('Use Pool', 'রিমুভ') }}
                              </button>
                              <button
                                type="button"
                                (click)="cancelEditingChannel(row.channel)"
                                class="rounded-lg border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                              >
                                {{ i18n.bi('Cancel', 'বাতিল') }}
                              </button>
                            }
                            <button
                              type="button"
                              (click)="saveSingleChannel(row.channel)"
                              [disabled]="savingConfig() || (editingChannel() !== row.channel && !hasTypedChannelValue(row.channel))"
                              class="inline-flex items-center gap-1 rounded-lg bg-slate-950 dark:bg-white px-3 py-1.5 text-[11px] font-bold text-white dark:text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-40"
                            >
                              <mat-icon class="!text-[13px] !w-3.5 !h-3.5">check</mat-icon>
                              <span>{{ i18n.bi('Save Number', 'সেভ করুন') }}</span>
                            </button>
                          </div>
                        }
                      </div>
                    }

                    <!-- Status Footer Line -->
                    <p
                      class="text-[11px] font-medium flex items-center gap-1.5"
                      [class.text-emerald-700]="isChannelDirectActive(row.channel)"
                      [class.dark:text-emerald-400]="isChannelDirectActive(row.channel)"
                      [class.text-slate-500]="!isChannelDirectActive(row.channel)"
                      [class.dark:text-neutral-400]="!isChannelDirectActive(row.channel)"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">
                        {{ isChannelDirectActive(row.channel) ? 'check_circle' : 'swap_horiz' }}
                      </mat-icon>
                      <span>
                        {{
                          isChannelDirectActive(row.channel)
                            ? i18n.bi('Direct Mode Active (0% Fee)', 'নিজস্ব নম্বর চালু (০% ফি)')
                            : i18n.bi('Auto-Fallback via Central Platform Pool', 'সেন্ট্রাল প্ল্যাটফর্ম পুল দিয়ে অটো-চালু')
                        }}
                      </span>
                    </p>
                  </div>
                }
              </div>
            </div>

            <!-- Collapsible Routing Mode & White-Label Branding Accordion (Collapsed by Default) -->
            <div class="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-50/40 dark:bg-white/[0.02]">
              <button
                type="button"
                (click)="showBrandingAccordion.set(!showBrandingAccordion())"
                class="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/70 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-slate-500 shrink-0">tune</mat-icon>
                  <div class="min-w-0">
                    <p class="text-xs font-extrabold text-slate-900 dark:text-white">
                      {{ i18n.bi('Routing Mode & Checkout Branding (Optional)', 'রাউটিং মোড ও চেকআউট ব্র্যান্ডিং (ঐচ্ছিক)') }}
                    </p>
                    <p class="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                      {{ i18n.bi('Change Auto Hybrid / Direct Only routing or customize store name, hotline & logo on the payment popup.', 'অটো হাইব্রিড বা নিজস্ব মোড পরিবর্তন করুন অথবা পেমেন্ট পপআপে স্টোরের নাম, হটলাইন ও লোগো কাস্টমাইজ করুন।') }}
                    </p>
                  </div>
                </div>
                <mat-icon class="!text-[20px] !w-5 !h-5 text-slate-500 shrink-0">
                  {{ showBrandingAccordion() ? 'expand_less' : 'expand_more' }}
                </mat-icon>
              </button>

              @if (showBrandingAccordion()) {
                <div class="p-4 pt-3 border-t border-slate-200/80 dark:border-white/10 grid gap-4 lg:grid-cols-2 bg-white dark:bg-[#14161f]">
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-2.5 bg-slate-50/60 dark:bg-white/[0.02]">
                    <label for="paysync-routing-pref" class="block text-xs font-extrabold text-slate-900 dark:text-white">
                      {{ i18n.bi('Routing Mode Preference', 'পেমেন্ট রাউটিং মোড') }}
                    </label>
                    <select
                      id="paysync-routing-pref"
                      formControlName="routingPreference"
                      class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      <option value="AUTO_FALLBACK">
                        {{ i18n.bi('Auto Hybrid — My enabled numbers first, fallback to Platform Pool (Recommended)', 'অটো হাইব্রিড — নিজস্ব নম্বর আগে, ফাঁকা থাকলে প্ল্যাটফর্ম পুল (রেকমেন্ডেড)') }}
                      </option>
                      <option value="DIRECT_ONLY">
                        {{ i18n.bi('Direct Only — My Personal Numbers Only (0% Fee)', 'শুধু নিজস্ব নম্বর (০% ফি)') }}
                      </option>
                      <option value="PLATFORM_POOL_ONLY">
                        {{ i18n.bi('Central Pool Only — Always use Platform Pool & Settlement Wallet', 'শুধু সেন্ট্রাল প্ল্যাটফর্ম পুল ও ওয়ালেট') }}
                      </option>
                    </select>
                    <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                      {{
                        i18n.bi(
                          'Platform Pool fee: ' + (overview()?.platformPoolStatus?.platformFeePercent ?? 1.5) + '% only on fallback transactions. Direct personal numbers have 0% fee.',
                          'প্ল্যাটফর্ম পুল ফি: ' + (overview()?.platformPoolStatus?.platformFeePercent ?? 1.5) + '% (শুধু সেন্ট্রাল পুল লেনদেনে)। নিজস্ব নম্বরে কোনো ফি নেই।'
                        )
                      }}
                    </p>
                  </div>

                  <!-- White-Label Store Branding Card -->
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3 bg-slate-50/60 dark:bg-white/[0.02]">
                    <p class="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <mat-icon class="!text-[16px] !w-4 !h-4 text-emerald-600">palette</mat-icon>
                      {{ i18n.bi('White-Label Checkout Branding', 'হোয়াইট-লেবেল চেকআউট ব্র্যান্ডিং') }}
                    </p>
                    <div class="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label for="paysync-brand-name" class="sr-only">Store Display Name</label>
                        <input
                          id="paysync-brand-name"
                          type="text"
                          formControlName="storeName"
                          [placeholder]="i18n.bi('Store Display Name', 'স্টোরের নাম')"
                          class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label for="paysync-brand-hotline" class="sr-only">Store Support Hotline</label>
                        <input
                          id="paysync-brand-hotline"
                          type="text"
                          formControlName="supportHotline"
                          [placeholder]="i18n.bi('Store Support Hotline (e.g. 017XXXXXXXX)', 'সাপোর্ট হটলাইন নম্বর')"
                          class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label for="paysync-brand-website" class="sr-only">Store Website</label>
                        <input
                          id="paysync-brand-website"
                          type="text"
                          formControlName="websiteUrl"
                          [placeholder]="i18n.bi('Store Website / Domain', 'ওয়েবসাইট ডোমেইন')"
                          class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label for="paysync-brand-logo" class="sr-only">Store Logo URL</label>
                        <input
                          id="paysync-brand-logo"
                          type="url"
                          formControlName="logoUrl"
                          [placeholder]="i18n.bi('Store Logo URL (optional)', 'স্টোর লোগো URL (ঐচ্ছিক)')"
                          class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/10">
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                {{ i18n.bi('All changes apply immediately to Sentrix Checkout, Classic Storefront & Landing Funnels.', 'সেভ করার সাথে সাথে স্টোরফ্রন্ট ও ল্যান্ডিং পেজ চেকআউটে আপডেট হবে।') }}
              </p>
              <button
                type="submit"
                [disabled]="savingConfig()"
                class="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-white px-5 py-2.5 text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">{{ savingConfig() ? 'hourglass_top' : 'save' }}</mat-icon>
                <span>{{ savingConfig() ? i18n.bi('Saving...', 'সেভ হচ্ছে...') : i18n.bi('Save All Numbers & Branding', 'সব নম্বর ও সেটিংস সংরক্ষণ করুন') }}</span>
              </button>
            </div>
          </form>
        } @else if (activeTab() === 'pairing') {
          <div class="space-y-6">
            <!-- Triple-Mode Option Switcher (3 Clear Choices) -->
            <div class="grid gap-3 md:grid-cols-3">
              <button
                type="button"
                (click)="pairingOption.set('native')"
                class="rounded-xl border p-4 text-left transition-all cursor-pointer space-y-1.5"
                [class.border-slate-950]="pairingOption() === 'native'"
                [class.bg-slate-950]="pairingOption() === 'native'"
                [class.text-white]="pairingOption() === 'native'"
                [class.dark:border-white]="pairingOption() === 'native'"
                [class.dark:bg-white]="pairingOption() === 'native'"
                [class.dark:text-slate-950]="pairingOption() === 'native'"
                [class.border-slate-200]="pairingOption() !== 'native'"
                [class.dark:border-white/10]="pairingOption() !== 'native'"
                [class.bg-white]="pairingOption() !== 'native'"
                [class.dark:bg-white/[0.02]]="pairingOption() !== 'native'"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10.5px] font-extrabold uppercase tracking-wider opacity-75">
                    {{ i18n.bi('Option 1 · Recommended', 'অপশন ১ · রেকমেন্ডেড') }}
                  </span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">smartphone</mat-icon>
                </div>
                <p class="text-sm font-extrabold">
                  {{ i18n.bi('In-House Native Android App', 'নিজস্ব অ্যান্ড্রয়েড অ্যাডমিন অ্যাপ') }}
                </p>
                <p class="text-[11px] opacity-80 leading-relaxed">
                  {{ i18n.bi('1-Click JsToNativeInterface pair or ZXing QR scan. 0% fee direct receipt.', '১-ক্লিক অটো পেয়ার অথবা QR স্ক্যান। ০% ফিতে সরাসরি নিজস্ব নম্বরে টাকা।') }}
                </p>
              </button>

              <button
                type="button"
                (click)="pairingOption.set('third_party')"
                class="rounded-xl border p-4 text-left transition-all cursor-pointer space-y-1.5"
                [class.border-slate-950]="pairingOption() === 'third_party'"
                [class.bg-slate-950]="pairingOption() === 'third_party'"
                [class.text-white]="pairingOption() === 'third_party'"
                [class.dark:border-white]="pairingOption() === 'third_party'"
                [class.dark:bg-white]="pairingOption() === 'third_party'"
                [class.dark:text-slate-950]="pairingOption() === 'third_party'"
                [class.border-slate-200]="pairingOption() !== 'third_party'"
                [class.dark:border-white/10]="pairingOption() !== 'third_party'"
                [class.bg-white]="pairingOption() !== 'third_party'"
                [class.dark:bg-white/[0.02]]="pairingOption() !== 'third_party'"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10.5px] font-extrabold uppercase tracking-wider opacity-75">
                    {{ i18n.bi('Option 2 · Flexible', 'অপশন ২ · থার্ড-পার্টি অ্যাপ') }}
                  </span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">webhook</mat-icon>
                </div>
                <p class="text-sm font-extrabold">
                  {{ i18n.bi('Third-Party SMS Forwarder', 'থার্ড-পার্টি SMS ফরওয়ার্ডার') }}
                </p>
                <p class="text-[11px] opacity-80 leading-relaxed">
                  {{ i18n.bi('Use SMS Forwarder, MacroDroid, or Tasker with your universal webhook URL.', 'SMS Forwarder, MacroDroid বা Tasker দিয়ে ইউনিভার্সাল ওয়েবহুক সেটআপ।') }}
                </p>
              </button>

              <button
                type="button"
                (click)="pairingOption.set('pool')"
                class="rounded-xl border p-4 text-left transition-all cursor-pointer space-y-1.5"
                [class.border-slate-950]="pairingOption() === 'pool'"
                [class.bg-slate-950]="pairingOption() === 'pool'"
                [class.text-white]="pairingOption() === 'pool'"
                [class.dark:border-white]="pairingOption() === 'pool'"
                [class.dark:bg-white]="pairingOption() === 'pool'"
                [class.dark:text-slate-950]="pairingOption() === 'pool'"
                [class.border-slate-200]="pairingOption() !== 'pool'"
                [class.dark:border-white/10]="pairingOption() !== 'pool'"
                [class.bg-white]="pairingOption() !== 'pool'"
                [class.dark:bg-white/[0.02]]="pairingOption() !== 'pool'"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10.5px] font-extrabold uppercase tracking-wider opacity-75">
                    {{ i18n.bi('Option 3 · Zero Setup', 'অপশন ৩ · কোনো অ্যাপ লাগবে না') }}
                  </span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">hub</mat-icon>
                </div>
                <p class="text-sm font-extrabold">
                  {{ i18n.bi('Central Platform Pool', 'সেন্ট্রাল প্ল্যাটফর্ম পুল') }}
                </p>
                <p class="text-[11px] opacity-80 leading-relaxed">
                  {{ i18n.bi('No phone or app needed. Auto-credited to your Settlement Wallet.', 'কোনো অ্যাপ ছাড়াই অটো-ভেরিফাই ও সেটেলমেন্ট ওয়ালেটে টাকা জমা হবে।') }}
                </p>
              </button>
            </div>

            <!-- OPTION 1: IN-HOUSE NATIVE ANDROID WEBVIEW ADMIN APP -->
            @if (pairingOption() === 'native') {
              <div class="grid gap-6 lg:grid-cols-12 items-start">
                <!-- QR + 1-Click Native Bridge Card -->
                <div class="lg:col-span-5 rounded-xl border border-slate-200 dark:border-white/10 p-5 flex flex-col items-center text-center space-y-4 bg-slate-50/70 dark:bg-white/[0.02]">
                  <div class="space-y-1">
                    <p class="text-sm font-extrabold text-slate-950 dark:text-white">
                      {{ i18n.bi('Native Android WebView App Pairing', 'নেটিভ অ্যান্ড্রয়েড অ্যাডমিন অ্যাপ পেয়ারিং') }}
                    </p>
                    <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                      {{ i18n.bi('Tap 1-Click Pair inside the Android App, or scan this QR with ZXing Scanner.', 'অ্যান্ড্রয়েড অ্যাপের ভেতর ১-ক্লিক পেয়ার চাপুন অথবা ZXing QR স্ক্যানার দিয়ে স্ক্যান করুন।') }}
                    </p>
                  </div>

                  <button
                    type="button"
                    (click)="triggerOneClickNativePair()"
                    [disabled]="loadingQr() || !pairingInfo()"
                    class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">phonelink_ring</mat-icon>
                    <span>
                      {{
                        hasNativeBridge()
                          ? i18n.bi('1-Click Connect This Phone Now', '১-ক্লিকে এই ফোনে অটো-কানেক্ট করুন')
                          : i18n.bi('1-Click Pair (Via Android Admin App)', '১-ক্লিক পেয়ার (অ্যান্ড্রয়েড অ্যাডমিন অ্যাপে)')
                      }}
                    </span>
                  </button>

                  @if (pairingQrDataUrl()) {
                    <img
                      [src]="pairingQrDataUrl()"
                      alt="Merchant PaySync Pairing QR"
                      class="h-48 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                      referrerpolicy="no-referrer"
                    />
                  } @else {
                    <div class="h-48 w-48 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                      {{ i18n.bi('Loading QR...', 'QR লোড হচ্ছে...') }}
                    </div>
                  }

                  <button
                    type="button"
                    (click)="loadPairingQr(true)"
                    [disabled]="loadingQr()"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">key</mat-icon>
                    <span>{{ i18n.bi('Rotate HMAC Secret', 'নতুন HMAC সিক্রেট জেনারেট করুন') }}</span>
                  </button>
                </div>

                <!-- Native Endpoint + Kotlin Bridge Developer Contract -->
                <div class="lg:col-span-7 space-y-4">
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
                    <h3 class="text-xs font-extrabold text-slate-950 dark:text-white">
                      {{ i18n.bi('Hardened HMAC Webhook Credentials', 'সুরক্ষিত HMAC ওয়েবহুক তথ্য') }}
                    </h3>
                    <div class="space-y-2.5 text-xs">
                      <div>
                        <div class="flex items-center justify-between">
                          <span class="text-[11px] font-semibold text-slate-500">HMAC Webhook URL (POST)</span>
                          <button
                            type="button"
                            (click)="copyText(pairingInfo()?.webhookUrl || '', 'Webhook URL')"
                            class="text-[11px] font-bold text-slate-700 dark:text-neutral-300 hover:underline cursor-pointer"
                          >
                            {{ i18n.bi('Copy', 'কপি') }}
                          </button>
                        </div>
                        <code class="mt-1 block rounded-lg bg-slate-100 dark:bg-black/40 px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-emerald-300 break-all">
                          {{ pairingInfo()?.webhookUrl || '/api/v1/payments/mfs-webhook' }}
                        </code>
                      </div>
                      <div>
                        <div class="flex items-center justify-between">
                          <span class="text-[11px] font-semibold text-slate-500">HMAC-SHA256 Secret</span>
                          <button
                            type="button"
                            (click)="copyText(pairingInfo()?.secret || '', 'HMAC Secret')"
                            class="text-[11px] font-bold text-slate-700 dark:text-neutral-300 hover:underline cursor-pointer"
                          >
                            {{ i18n.bi('Copy', 'কপি') }}
                          </button>
                        </div>
                        <code class="mt-1 block rounded-lg bg-slate-100 dark:bg-black/40 px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-amber-300 break-all">
                          {{ pairingInfo()?.secret || overview()?.config?.devicePairingSecretMasked || '••••••••' }}
                        </code>
                      </div>
                    </div>

                    <div class="pt-1 border-t border-slate-100 dark:border-white/10">
                      <p class="text-[11px] text-slate-600 dark:text-neutral-400">
                        {{
                          i18n.bi(
                            'Verified via HMAC-SHA256 signature, ±5 min replay guard, official MFS sender allowlist, and atomic single-use TrxID Lock.',
                            'HMAC-SHA256 সিগনেচার, ±৫ মিনিট রিপ্লে গার্ড, অফিশিয়াল MFS সেন্ডার অ্যালাউলিস্ট এবং ডুপ্লিকেট TrxID লক দ্বারা সুরক্ষিত।'
                          )
                        }}
                      </p>
                    </div>
                  </div>

                  <!-- Collapsible Kotlin JsToNativeInterface Spec -->
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                    <button
                      type="button"
                      (click)="showKotlinSpec.set(!showKotlinSpec())"
                      class="w-full flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-white/[0.03] text-left cursor-pointer"
                    >
                      <span class="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-slate-600 dark:text-neutral-300">code</mat-icon>
                        <span>{{ i18n.bi('Android Kotlin Bridge Contract (JsToNativeInterface + KeepSessionService)', 'অ্যান্ড্রয়েড Kotlin ব্রিজ স্পেক (JsToNativeInterface)') }}</span>
                      </span>
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-slate-500">
                        {{ showKotlinSpec() ? 'expand_less' : 'expand_more' }}
                      </mat-icon>
                    </button>

                    @if (showKotlinSpec()) {
                      <div class="p-4 space-y-3 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1117]">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                            Kotlin @JavascriptInterface Handler
                          </span>
                          <button
                            type="button"
                            (click)="copyText(kotlinBridgeSnippet, 'Kotlin Bridge Snippet')"
                            class="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <mat-icon class="!text-[13px] !w-3.5 !h-3.5">content_copy</mat-icon>
                            <span>{{ i18n.bi('Copy Kotlin', 'কপি করুন') }}</span>
                          </button>
                        </div>
                        <pre class="rounded-lg bg-slate-950 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">{{ kotlinBridgeSnippet }}</pre>

                        @if (pairingInfo()?.nativeBridgePayload) {
                          <div class="flex items-center justify-between gap-2 pt-1">
                            <span class="text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                              Bridge JSON Payload (v2)
                            </span>
                            <button
                              type="button"
                              (click)="copyText(pairingInfo()!.nativeBridgePayload!, 'Bridge Payload JSON')"
                              class="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <mat-icon class="!text-[13px] !w-3.5 !h-3.5">content_copy</mat-icon>
                              <span>{{ i18n.bi('Copy JSON', 'JSON কপি') }}</span>
                            </button>
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              </div>
            } @else if (pairingOption() === 'third_party') {
              <!-- OPTION 2: THIRD-PARTY SMS FORWARDER APP -->
              <div class="rounded-xl border border-slate-200 dark:border-white/10 p-5 space-y-5 bg-white dark:bg-white/[0.02]">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="space-y-1">
                    <h3 class="text-sm font-extrabold text-slate-950 dark:text-white">
                      {{ i18n.bi('Third-Party SMS Forwarder Setup (SMS Forwarder / MacroDroid / Tasker)', 'থার্ড-পার্টি SMS ফরওয়ার্ডার সেটআপ (SMS Forwarder / MacroDroid / Tasker)') }}
                    </h3>
                    <p class="text-xs text-slate-600 dark:text-neutral-400">
                      {{
                        i18n.bi(
                          'Prefer using an existing Play Store SMS Forwarder app? Paste the Universal Webhook URL and JSON template below — the server automatically validates your secret, official MFS sender, and Duplicate TrxID Lock.',
                          'আপনি চাইলে প্লে-স্টোরের যেকোনো SMS Forwarder বা MacroDroid অ্যাপ ব্যবহার করতে পারেন। নিচের ইউনিভার্সাল ওয়েবহুক URL ও JSON টেমপ্লেট বসালেই অটো-ভেরিফাই কাজ করবে।'
                        )
                      }}
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="loadPairingQr(true)"
                    [disabled]="loadingQr()"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">refresh</mat-icon>
                    <span>{{ i18n.bi('Rotate Token URL', 'টোকেন রিসেট করুন') }}</span>
                  </button>
                </div>

                <div class="grid gap-4 lg:grid-cols-2">
                  <div class="space-y-3">
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-[11px] font-bold text-slate-700 dark:text-neutral-300">
                          1. Universal Webhook URL (HTTP POST)
                        </span>
                        <button
                          type="button"
                          (click)="copyText(pairingInfo()?.universalWebhookUrl || '', 'Universal Webhook URL')"
                          class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          <mat-icon class="!text-[13px] !w-3.5 !h-3.5">content_copy</mat-icon>
                          <span>{{ i18n.bi('Copy URL', 'URL কপি করুন') }}</span>
                        </button>
                      </div>
                      <code class="block rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/40 px-3 py-2.5 font-mono text-[11px] text-slate-900 dark:text-emerald-300 break-all">
                        {{ pairingInfo()?.universalWebhookUrl || i18n.bi('Generating universal URL...', 'URL লোড হচ্ছে...') }}
                      </code>
                    </div>

                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-[11px] font-bold text-slate-700 dark:text-neutral-300">
                          2. JSON Request Body Template (Content-Type: application/json)
                        </span>
                        <button
                          type="button"
                          (click)="copyText(thirdPartyBodyTemplate, 'JSON Body Template')"
                          class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          <mat-icon class="!text-[13px] !w-3.5 !h-3.5">content_copy</mat-icon>
                          <span>{{ i18n.bi('Copy JSON', 'JSON কপি করুন') }}</span>
                        </button>
                      </div>
                      <code class="block rounded-lg border border-slate-200 dark:border-white/10 bg-slate-950 text-slate-100 px-3 py-2.5 font-mono text-[11px] break-all">
                        {{ thirdPartyBodyTemplate }}
                      </code>
                      <p class="mt-1 text-[10.5px] text-slate-500 dark:text-neutral-400">
                        {{ i18n.bi('Also accepts keys: from/address/phone/title and smsBody/text/body/msg/content.', 'অন্যান্য অ্যাপের ফিল্ড যেমন from, text, body, msg বা content-ও অটোমেটিক সাপোর্ট করে।') }}
                      </p>
                    </div>
                  </div>

                  <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-4 space-y-3">
                    <p class="text-xs font-extrabold text-slate-900 dark:text-white">
                      {{ i18n.bi('3. Filter Only Official MFS Senders', '৩. শুধু অফিশিয়াল MFS সেন্ডার ফিল্টার করুন') }}
                    </p>
                    <p class="text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                      {{
                        i18n.bi(
                          'Configure your SMS Forwarder rule to forward incoming messages ONLY from these official sender IDs (non-official personal numbers are automatically blocked by the server):',
                          'SMS Forwarder অ্যাপে শুধু নিচের অফিশিয়াল সেন্ডার ID গুলো ফরওয়ার্ড রুল হিসেবে যুক্ত করুন (অন্য কোনো ব্যক্তিগত নম্বরের ভুয়া SMS সার্ভার থেকে অটোমেটিক ব্লক হবে):'
                        )
                      }}
                    </p>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      @for (sender of allowlistedSenders; track sender) {
                        <div class="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1117] px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-800 dark:text-emerald-300">
                          {{ sender }}
                        </div>
                      }
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <!-- OPTION 3: CENTRAL PLATFORM POOL (ZERO APP NEEDED) -->
              <div class="rounded-xl border border-slate-200 dark:border-white/10 p-5 space-y-4 bg-white dark:bg-white/[0.02]">
                <div class="flex flex-wrap items-start justify-between gap-4">
                  <div class="space-y-1.5 max-w-2xl">
                    <h3 class="text-sm font-extrabold text-slate-950 dark:text-white">
                      {{ i18n.bi('Central Platform Pool (No Phone or App Required)', 'সেন্ট্রাল প্ল্যাটফর্ম পুল (কোনো ফোন বা অ্যাপ লাগবে না)') }}
                    </h3>
                    <p class="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                      {{
                        i18n.bi(
                          'Start accepting instant auto-verified bKash, Nagad, Rocket & Upay payments immediately using Ecomsentrix Central Pool numbers. Net funds are credited directly into your Settlement Wallet for payout anytime.',
                          'কোনো আলাদা মোবাইল বা অ্যাপ ছাড়াই এখনই বিকাশ, নগদ, রকেট ও উপায়ে অটো-ভেরিফাই পেমেন্ট গ্রহণ করুন। প্রতিটি পেমেন্ট ভেরিফাই হওয়ার সাথে সাথে আপনার সেটেলমেন্ট ওয়ালেটে টাকা জমা হবে এবং আপনি যেকোনো সময় উত্তোলন করতে পারবেন।'
                        )
                      }}
                    </p>
                  </div>
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] px-4 py-3 text-right shrink-0">
                    <p class="text-[10.5px] font-bold text-slate-500 dark:text-neutral-400">
                      {{ i18n.bi('Platform Pool Fee', 'প্ল্যাটফর্ম পুল ফি') }}
                    </p>
                    <p class="text-xl font-black text-slate-950 dark:text-white tabular-nums">
                      {{ overview()?.platformPoolStatus?.platformFeePercent ?? 1.5 }}%
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    (click)="switchRoutingModeQuick('PLATFORM_POOL_ONLY')"
                    [disabled]="savingConfig()"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-white px-4 py-2 text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">hub</mat-icon>
                    <span>{{ i18n.bi('Use Central Pool Only', 'শুধু সেন্ট্রাল পুল চালু করুন') }}</span>
                  </button>

                  <button
                    type="button"
                    (click)="switchRoutingModeQuick('AUTO_FALLBACK')"
                    [disabled]="savingConfig()"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-xs font-bold text-slate-800 dark:text-white hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">swap_horiz</mat-icon>
                    <span>{{ i18n.bi('Use Auto Hybrid Fallback', 'অটো হাইব্রিড চালু করুন') }}</span>
                  </button>

                  <button
                    type="button"
                    (click)="activeTab.set('wallet')"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">account_balance_wallet</mat-icon>
                    <span>{{ i18n.bi('Open Settlement Wallet', 'সেটেলমেন্ট ওয়ালেট দেখুন') }}</span>
                  </button>
                </div>
              </div>
            }
          </div>
        } @else if (activeTab() === 'wallet') {
          <div class="space-y-6">
            <!-- Wallet KPI Row -->
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-4">
                <p class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">{{ i18n.bi('Available Balance', 'উত্তোলনযোগ্য ব্যালেন্স') }}</p>
                <p class="mt-1 text-2xl font-black text-emerald-950 dark:text-white tabular-nums">
                  ৳{{ overview()?.wallet?.availableBalanceBdt ?? 0 | number }}
                </p>
              </div>
              <div class="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4">
                <p class="text-[11px] font-bold text-amber-700 dark:text-amber-300">{{ i18n.bi('Pending Payout', 'পেন্ডিং পেআউট') }}</p>
                <p class="mt-1 text-2xl font-black text-amber-950 dark:text-white tabular-nums">
                  ৳{{ overview()?.wallet?.pendingPayoutBdt ?? 0 | number }}
                </p>
              </div>
              <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4">
                <p class="text-[11px] font-bold text-slate-600 dark:text-neutral-400">{{ i18n.bi('Total Pool Collected', 'মোট পুল কালেকশন') }}</p>
                <p class="mt-1 text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                  ৳{{ overview()?.wallet?.totalGrossCollectedBdt ?? 0 | number }}
                </p>
              </div>
              <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4">
                <p class="text-[11px] font-bold text-slate-600 dark:text-neutral-400">{{ i18n.bi('Total Settled Out', 'মোট উত্তোলিত') }}</p>
                <p class="mt-1 text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                  ৳{{ overview()?.wallet?.totalSettledOutBdt ?? 0 | number }}
                </p>
              </div>
            </div>

            <!-- Request Payout Form -->
            <form
              [formGroup]="payoutForm"
              (ngSubmit)="submitPayoutRequest()"
              class="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3 bg-slate-50/60 dark:bg-white/[0.02]"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-xs font-extrabold text-slate-900 dark:text-white">
                  {{ i18n.bi('Request Settlement Payout', 'পেআউট রিকোয়েস্ট পাঠান') }}
                </h3>
                <span class="text-[11px] text-slate-500 tabular-nums">
                  {{ i18n.bi('Min payout: ৳' + (overview()?.platformPoolStatus?.minPayoutBdt ?? 500), 'সর্বনিম্ন উত্তোলন: ৳' + (overview()?.platformPoolStatus?.minPayoutBdt ?? 500)) }}
                </span>
              </div>
              <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label for="payout-amount-bdt" class="sr-only">Amount BDT</label>
                  <input
                    id="payout-amount-bdt"
                    type="number"
                    formControlName="amountBdt"
                    [placeholder]="i18n.bi('Amount (BDT)', 'পরিমাণ (টাকা)')"
                    class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label for="payout-channel" class="sr-only">Destination Channel</label>
                  <select
                    id="payout-channel"
                    formControlName="destinationChannel"
                    class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="ROCKET">Rocket</option>
                    <option value="UPAY">Upay</option>
                    <option value="BANK">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label for="payout-account" class="sr-only">Destination Account</label>
                  <input
                    id="payout-account"
                    type="text"
                    formControlName="destinationAccount"
                    [placeholder]="i18n.bi('Account / MFS Number', 'অ্যাকাউন্ট / MFS নম্বর')"
                    class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label for="payout-holder" class="sr-only">Account Holder Name</label>
                  <input
                    id="payout-holder"
                    type="text"
                    formControlName="accountHolderName"
                    [placeholder]="i18n.bi('Account Holder Name', 'অ্যাকাউন্ট হোল্ডারের নাম')"
                    class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                [disabled]="requestingPayout()"
                class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">send</mat-icon>
                <span>{{ requestingPayout() ? i18n.bi('Submitting...', 'পাঠানো হচ্ছে...') : i18n.bi('Submit Payout Request', 'পেআউট রিকোয়েস্ট জমা দিন') }}</span>
              </button>
            </form>

            <!-- Recent Payout Requests -->
            @if ((overview()?.payoutRequests?.length ?? 0) > 0) {
              <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                <table class="w-full text-left text-xs">
                  <thead class="bg-slate-50 dark:bg-white/[0.04] text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                    <tr>
                      <th class="px-3.5 py-2.5">{{ i18n.bi('Destination', 'মাধ্যম') }}</th>
                      <th class="px-3.5 py-2.5">{{ i18n.bi('Amount', 'পরিমাণ') }}</th>
                      <th class="px-3.5 py-2.5">{{ i18n.bi('Status', 'স্ট্যাটাস') }}</th>
                      <th class="px-3.5 py-2.5">{{ i18n.bi('Disbursement TrxID', 'TrxID') }}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-white/10">
                    @for (p of overview()?.payoutRequests ?? []; track p.id) {
                      <tr>
                        <td class="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {{ p.destinationChannel }} · <span class="font-mono">{{ p.destinationAccount }}</span>
                        </td>
                        <td class="px-3.5 py-2.5 font-black tabular-nums">৳{{ p.amountBdt | number }}</td>
                        <td class="px-3.5 py-2.5">
                          <span
                            class="inline-flex rounded-md px-2 py-0.5 text-[10.5px] font-bold"
                            [class.bg-amber-100]="p.status === 'PENDING'"
                            [class.text-amber-800]="p.status === 'PENDING'"
                            [class.bg-emerald-100]="p.status === 'APPROVED'"
                            [class.text-emerald-800]="p.status === 'APPROVED'"
                            [class.bg-rose-100]="p.status === 'REJECTED'"
                            [class.text-rose-800]="p.status === 'REJECTED'"
                          >
                            {{ p.status }}
                          </span>
                        </td>
                        <td class="px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-neutral-300">
                          {{ p.disbursementTrxId || '—' }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            <!-- Live MFS Sessions & Simulator (Unified inside Wallet & Activity Tab) -->
            <div class="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 class="text-xs font-extrabold text-slate-900 dark:text-white">
                    {{ i18n.bi('Recent Auto-Verify Payment Sessions', 'সাম্প্রতিক অটো-ভেরিফাই পেমেন্ট সেশন') }}
                  </h3>
                  <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                    {{ i18n.bi('Simulate incoming MFS SMS in 1 click or approve backup manual submissions.', 'পেন্ডিং সেশন ১ ক্লিকে সিমুলেট করুন অথবা ব্যাকআপ রিকোয়েস্ট অ্যাপ্রুভ করুন।') }}
                  </p>
                </div>
              </div>

              @if ((overview()?.sessions?.length ?? 0) === 0) {
                <div class="rounded-xl border border-dashed border-slate-200 dark:border-white/15 p-6 text-center text-xs text-slate-500">
                  {{ i18n.bi('No MFS payment sessions yet. Turn ON Test Mode or click "Preview Checkout" above to test.', 'এখনো কোনো MFS পেমেন্ট সেশন তৈরি হয়নি। উপরের "টেস্ট মোড" চালু করে অথবা "প্রিভিউ দেখুন" বাটনে ক্লিক করে টেস্ট করুন।') }}
                </div>
              } @else {
                <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 dark:bg-white/[0.04] text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                      <tr>
                        <th class="px-3 py-2.5">Invoice / Channel</th>
                        <th class="px-3 py-2.5">Sender / Ref</th>
                        <th class="px-3 py-2.5">Amount / Mode</th>
                        <th class="px-3 py-2.5">Status / TrxID</th>
                        <th class="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-white/10">
                      @for (s of overview()?.sessions ?? []; track s.id) {
                        <tr>
                          <td class="px-3 py-2.5">
                            <p class="font-bold text-slate-900 dark:text-white">{{ s.invoiceNumber }}</p>
                            <p class="text-[10.5px] font-semibold text-slate-500">{{ s.channel }} · {{ s.purpose }}</p>
                          </td>
                          <td class="px-3 py-2.5 font-mono text-[11px]">
                            <p class="text-slate-800 dark:text-neutral-200">{{ s.senderPhoneDisplay || 'Bangla QR' }}</p>
                            <p class="text-[10px] text-slate-500">Ref: {{ s.referenceCode }}</p>
                          </td>
                          <td class="px-3 py-2.5">
                            <p class="font-black tabular-nums text-slate-900 dark:text-white">৳{{ s.amount | number }}</p>
                            <p class="text-[10px] font-semibold text-slate-500">{{ s.routingMode === 'DIRECT_MERCHANT' ? 'Direct (0%)' : 'Platform Pool' }}</p>
                          </td>
                          <td class="px-3 py-2.5">
                            <span
                              class="inline-flex rounded-md px-2 py-0.5 text-[10px] font-extrabold"
                              [class.bg-emerald-100]="s.status === 'VERIFIED'"
                              [class.text-emerald-800]="s.status === 'VERIFIED'"
                              [class.bg-amber-100]="s.status === 'PENDING' || s.status === 'MANUAL_REVIEW'"
                              [class.text-amber-800]="s.status === 'PENDING' || s.status === 'MANUAL_REVIEW'"
                              [class.bg-slate-100]="s.status === 'EXPIRED' || s.status === 'CANCELLED'"
                              [class.text-slate-600]="s.status === 'EXPIRED' || s.status === 'CANCELLED'"
                            >
                              {{ s.status }}
                            </span>
                            @if (s.verifiedTrxId || s.manualTrxId) {
                              <p class="mt-0.5 font-mono text-[10.5px] text-slate-700 dark:text-neutral-300">
                                {{ s.verifiedTrxId || s.manualTrxId }}
                              </p>
                            }
                          </td>
                          <td class="px-3 py-2.5 text-right">
                            <div class="inline-flex items-center gap-1.5">
                              @if (s.status === 'PENDING' || s.status === 'MANUAL_REVIEW') {
                                <button
                                  type="button"
                                  (click)="simulateSession(s.id)"
                                  class="rounded-lg bg-slate-950 dark:bg-white px-2.5 py-1 text-[10.5px] font-bold text-white dark:text-slate-950 hover:opacity-85 cursor-pointer"
                                >
                                  Simulate SMS
                                </button>
                                <button
                                  type="button"
                                  (click)="reviewSession(s.id, 'APPROVE')"
                                  class="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  Approve
                                </button>
                              }
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          </div>
        }
      </div>

      <!-- Interactive Live Checkout Preview Modal (Always Sandbox-Enabled for Admin Testing) -->
      <app-mfs-payment-modal
        [open]="previewModalOpen()"
        [tenantId]="tenant().id"
        [amount]="2500"
        [invoiceNumber]="'PREVIEW-2500'"
        [purpose]="'ORDER_FULL'"
        [initialChannel]="'BKASH'"
        [prefillPhone]="'01712345678'"
        [customerName]="'Preview Customer'"
        [language]="i18n.lang()"
        [previewSandbox]="true"
        [storeNameHint]="effectiveStoreNameHint()"
        [storeLogoHint]="configForm.controls.logoUrl.value || tenant().orderSettings?.shopProfile?.logoUrl || ''"
        [storeWebsiteHint]="configForm.controls.websiteUrl.value || tenant().customDomain || tenant().slug + '.ecomsentrix.com'"
        [storeHotlineHint]="effectiveHotlineHint()"
        (cancelled)="previewModalOpen.set(false)"
        (paymentVerified)="onPreviewVerified($event)"
      />
    </section>
  `,
})
export class PaySyncMerchantHubComponent {
  readonly tenant = input.required<Tenant>();

  private readonly fb = inject(FirebaseService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly i18n = inject(AdminI18nService);

  readonly channelRows = MERCHANT_CHANNEL_ROWS;
  readonly allowlistedSenders = ['bKash', '16247', 'NAGAD', '16167', '16216 (Rocket)', 'Upay', '16268'];
  readonly kotlinBridgeSnippet = KOTLIN_BRIDGE_SNIPPET;
  readonly thirdPartyBodyTemplate = THIRD_PARTY_BODY_TEMPLATE;

  readonly activeTab = signal<HubTab>('channels');
  readonly pairingOption = signal<PairingOption>('native');
  readonly showKotlinSpec = signal(false);
  readonly showBrandingAccordion = signal(false);
  readonly sandboxMode = signal(false);
  readonly togglingSandbox = signal(false);
  readonly editingChannel = signal<MfsChannel | null>(null);
  readonly bulkNumberInput = signal('');
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly savingConfig = signal(false);
  readonly loadingQr = signal(false);
  readonly requestingPayout = signal(false);
  readonly previewModalOpen = signal(false);
  readonly overview = signal<MerchantPaySyncOverview | null>(null);
  readonly pairingInfo = signal<PairingInfoPayload | null>(null);
  readonly pairingQrDataUrl = signal<string>('');
  private readonly formTick = signal(0);
  private loadedTenantId = '';
  private readonly savedChannelNumbers = signal<Record<MfsChannel, string>>({
    BKASH: '',
    NAGAD: '',
    ROCKET: '',
    UPAY: '',
    BANGLA_QR: '',
  });

  readonly activeRoutingMode = computed<'DIRECT_MERCHANT' | 'PLATFORM_POOL' | 'HYBRID'>(() => {
    return this.overview()?.publicPreview?.activeMode || 'PLATFORM_POOL';
  });

  readonly walletBalance = computed<number>(() => Number(this.overview()?.wallet?.availableBalanceBdt ?? 0));

  readonly configForm = this.formBuilder.nonNullable.group({
    routingPreference: ['AUTO_FALLBACK' as 'AUTO_FALLBACK' | 'DIRECT_ONLY' | 'PLATFORM_POOL_ONLY'],
    storeName: [''],
    logoUrl: [''],
    websiteUrl: [''],
    supportHotline: [''],
    banglaQrPayload: [''],
    bkashEnabled: [false],
    bkashNumber: [''],
    nagadEnabled: [false],
    nagadNumber: [''],
    rocketEnabled: [false],
    rocketNumber: [''],
    upayEnabled: [false],
    upayNumber: [''],
    banglaQrEnabled: [false],
    banglaQrNumber: [''],
  });

  readonly payoutForm = this.formBuilder.nonNullable.group({
    amountBdt: [500, [Validators.required, Validators.min(100)]],
    destinationChannel: ['BKASH' as 'BKASH' | 'NAGAD' | 'ROCKET' | 'UPAY' | 'BANK'],
    destinationAccount: ['', [Validators.required, Validators.minLength(6)]],
    accountHolderName: ['', [Validators.required, Validators.minLength(2)]],
  });

  constructor() {
    this.configForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formTick.update((n) => n + 1);
    });

    effect(() => {
      const t = this.tenant();
      const ready = this.fb.authReady();
      const signedIn = this.fb.isSignedIn();
      if (ready && signedIn && t?.id && t.id !== this.loadedTenantId) {
        this.loadedTenantId = t.id;
        void this.loadOverview(true);
      }
    });
  }

  effectiveStoreNameHint(): string {
    this.formTick();
    const t = this.tenant();
    const formName = this.configForm.controls.storeName.value.trim();
    if (formName && formName !== t.id) return formName;
    return t.name || t.id;
  }

  effectiveHotlineHint(): string {
    this.formTick();
    const t = this.tenant();
    const formHotline = this.configForm.controls.supportHotline.value.trim();
    if (formHotline && formHotline !== '01700-000000') return formHotline;
    return t.orderSettings?.shopProfile?.phoneNumber || t.chatWidgetConfig?.whatsappNumber || formHotline || '';
  }

  hasNativeBridge(): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as WindowWithPaySync;
    return typeof win.JsToNativeInterface?.configurePaySync === 'function';
  }

  hasSavedNumber(ch: MfsChannel): boolean {
    return this.savedChannelNumbers()[ch].trim().length > 0;
  }

  hasTypedChannelValue(ch: MfsChannel): boolean {
    this.formTick();
    const num = this.getChannelNumberControl(ch).value.trim();
    if (ch === 'BANGLA_QR') {
      return num.length > 0 || this.configForm.controls.banglaQrPayload.value.trim().length > 0;
    }
    return num.length > 0;
  }

  isChannelDirectActive(ch: MfsChannel): boolean {
    this.formTick();
    const enabled = this.getChannelEnabledControl(ch).value;
    if (!enabled) return false;
    const num = this.getChannelNumberControl(ch).value.trim();
    if (ch === 'BANGLA_QR') {
      return num.length > 0 || this.configForm.controls.banglaQrPayload.value.trim().length > 0;
    }
    return this.cleanBdMfsNumber(num, ch).valid;
  }

  private cleanBdMfsNumber(raw: string, ch: MfsChannel): { valid: boolean; cleaned: string; errorEn: string; errorBn: string } {
    if (ch === 'BANGLA_QR') {
      const trimmed = raw.trim();
      const hasPayload = this.configForm.controls.banglaQrPayload.value.trim().length > 0;
      if (!trimmed && !hasPayload) {
        return {
          valid: false,
          cleaned: '',
          errorEn: 'Enter a Bangla QR Account/Merchant ID or EMVCo payload.',
          errorBn: 'বাংলা QR অ্যাকাউন্ট নম্বর অথবা EMVCo পেলোড দিন।',
        };
      }
      return { valid: true, cleaned: trimmed, errorEn: '', errorBn: '' };
    }
    let digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('8801') && (digits.length === 13 || digits.length === 14)) {
      digits = digits.slice(2);
    }
    if (ch === 'ROCKET') {
      if (/^01[3-9]\d{8,9}$/.test(digits)) {
        return { valid: true, cleaned: digits, errorEn: '', errorBn: '' };
      }
      return {
        valid: false,
        cleaned: digits,
        errorEn: 'Enter a valid 11 or 12-digit Rocket number (e.g. 017XXXXXXXX).',
        errorBn: 'সঠিক ১১ বা ১২ ডিজিটের রকেট নম্বর দিন (যেমন: 017XXXXXXXX)।',
      };
    }
    if (/^01[3-9]\d{8}$/.test(digits)) {
      return { valid: true, cleaned: digits, errorEn: '', errorBn: '' };
    }
    return {
      valid: false,
      cleaned: digits,
      errorEn: 'Enter a valid 11-digit BD mobile number (e.g. 017XXXXXXXX).',
      errorBn: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
    };
  }

  startEditingChannel(ch: MfsChannel): void {
    this.editingChannel.set(ch);
  }

  cancelEditingChannel(ch: MfsChannel): void {
    this.getChannelNumberControl(ch).setValue(this.savedChannelNumbers()[ch]);
    this.editingChannel.set(null);
    this.formTick.update((n) => n + 1);
  }

  async onChannelDirectToggle(ch: MfsChannel): Promise<void> {
    const enabled = this.getChannelEnabledControl(ch).value;
    const rawVal = this.getChannelNumberControl(ch).value.trim();
    if (enabled) {
      const check = this.cleanBdMfsNumber(rawVal, ch);
      if (!check.valid) {
        this.getChannelEnabledControl(ch).setValue(false);
        this.formTick.update((n) => n + 1);
        this.toast.show(
          this.i18n.bi('Add Number First', 'আগে নম্বর লিখুন'),
          this.i18n.bi(check.errorEn, check.errorBn),
          'warning',
        );
        return;
      }
      if (ch !== 'BANGLA_QR') {
        this.getChannelNumberControl(ch).setValue(check.cleaned);
      }
    }
    await this.saveMerchantConfig();
  }

  async saveSingleChannel(ch: MfsChannel): Promise<void> {
    const rawVal = this.getChannelNumberControl(ch).value.trim();
    if (rawVal.length === 0 && (ch !== 'BANGLA_QR' || !this.configForm.controls.banglaQrPayload.value.trim())) {
      this.getChannelEnabledControl(ch).setValue(false);
      this.editingChannel.set(null);
      await this.saveMerchantConfig();
      return;
    }
    const check = this.cleanBdMfsNumber(rawVal, ch);
    if (!check.valid) {
      this.toast.show(
        this.i18n.bi('Invalid Number', 'নম্বরটি সঠিক নয়'),
        this.i18n.bi(check.errorEn, check.errorBn),
        'warning',
      );
      return;
    }
    if (ch !== 'BANGLA_QR') {
      this.getChannelNumberControl(ch).setValue(check.cleaned);
    }
    this.getChannelEnabledControl(ch).setValue(true);
    this.editingChannel.set(null);
    await this.saveMerchantConfig();
  }

  async clearSingleChannel(ch: MfsChannel): Promise<void> {
    this.getChannelNumberControl(ch).setValue('');
    this.getChannelEnabledControl(ch).setValue(false);
    if (ch === 'BANGLA_QR') {
      this.configForm.controls.banglaQrPayload.setValue('');
    }
    this.editingChannel.set(null);
    await this.saveMerchantConfig();
  }

  onBulkNumberInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.bulkNumberInput.set(target?.value || '');
  }

  async applyBulkNumberToAllMfs(): Promise<void> {
    let cleaned = this.bulkNumberInput().replace(/\D/g, '');
    if (cleaned.startsWith('8801') && (cleaned.length === 13 || cleaned.length === 14)) {
      cleaned = cleaned.slice(2);
    }
    if (!/^01[3-9]\d{8,9}$/.test(cleaned)) {
      this.toast.show(
        this.i18n.bi('Invalid Mobile Number', 'সঠিক মোবাইল নম্বর দিন'),
        this.i18n.bi('Enter a valid 11-digit BD mobile number (e.g. 017XXXXXXXX).', 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন 017XXXXXXXX)।'),
        'warning',
      );
      return;
    }
    const base11 = cleaned.slice(0, 11);
    this.configForm.patchValue({
      bkashNumber: base11,
      bkashEnabled: true,
      nagadNumber: base11,
      nagadEnabled: true,
      rocketNumber: cleaned,
      rocketEnabled: true,
      upayNumber: base11,
      upayEnabled: true,
    });
    this.editingChannel.set(null);
    this.formTick.update((n) => n + 1);
    await this.saveMerchantConfig();
  }

  async switchRoutingModeQuick(mode: 'AUTO_FALLBACK' | 'DIRECT_ONLY' | 'PLATFORM_POOL_ONLY'): Promise<void> {
    this.configForm.controls.routingPreference.setValue(mode);
    await this.saveMerchantConfig();
  }

  triggerOneClickNativePair(): void {
    const payload = this.pairingInfo()?.nativeBridgePayload || this.pairingInfo()?.qrPayload;
    if (!payload) {
      this.toast.show(
        this.i18n.bi('Pairing Info Loading', 'পেয়ারিং ডেটা লোড হচ্ছে'),
        this.i18n.bi('Please wait a moment and try again.', 'একটু অপেক্ষা করে আবার চেষ্টা করুন।'),
        'warning',
      );
      return;
    }
    const win = typeof window !== 'undefined' ? (window as WindowWithPaySync) : null;
    if (win && typeof win.JsToNativeInterface?.configurePaySync === 'function') {
      try {
        win.JsToNativeInterface.configurePaySync(payload);
        this.toast.show(
          this.i18n.bi('Connected to Android App!', 'অ্যান্ড্রয়েড অ্যাপে কানেক্ট হয়েছে!'),
          this.i18n.bi('KeepSessionService PaySync listener is now active on this device.', 'এই ফোনের KeepSessionService অটো-ভেরিফাই লিসেনার চালু হয়েছে।'),
          'success',
        );
      } catch {
        this.toast.show(
          this.i18n.bi('Bridge Error', 'ব্রিজ ত্রুটি'),
          this.i18n.bi('Could not call JsToNativeInterface. Scan the QR code instead.', 'অটো-কানেক্ট করা যায়নি। নিচের QR কোডটি স্ক্যান করুন।'),
          'danger',
        );
      }
      return;
    }

    this.toast.show(
      this.i18n.bi('Open in Ecomsentrix Android App', 'অ্যান্ড্রয়েড অ্যাডমিন অ্যাপ থেকে খুলুন'),
      this.i18n.bi('You are on a web browser. Open this page inside your Native Android Admin App for 1-click pairing, or scan the QR below.', 'আপনি এখন ওয়েব ব্রাউজারে আছেন। ১-ক্লিক পেয়ার করতে অ্যান্ড্রয়েড অ্যাডমিন অ্যাপে খুলুন অথবা নিচের QR স্ক্যান করুন।'),
      'warning',
    );
  }

  copyText(text: string, label: string): void {
    if (!text) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          this.toast.show(
            this.i18n.bi('Copied', 'কপি হয়েছে'),
            this.i18n.bi(`${label} copied to clipboard.`, `${label} ক্লিপবোর্ডে কপি হয়েছে।`),
            'success',
          );
        })
        .catch(() => undefined);
    }
  }

  getChannelEnabledControl(ch: MfsChannel): FormControl<boolean> {
    const map: Record<MfsChannel, FormControl<boolean>> = {
      BKASH: this.configForm.controls.bkashEnabled,
      NAGAD: this.configForm.controls.nagadEnabled,
      ROCKET: this.configForm.controls.rocketEnabled,
      UPAY: this.configForm.controls.upayEnabled,
      BANGLA_QR: this.configForm.controls.banglaQrEnabled,
    };
    return map[ch];
  }

  getChannelNumberControl(ch: MfsChannel): FormControl<string> {
    const map: Record<MfsChannel, FormControl<string>> = {
      BKASH: this.configForm.controls.bkashNumber,
      NAGAD: this.configForm.controls.nagadNumber,
      ROCKET: this.configForm.controls.rocketNumber,
      UPAY: this.configForm.controls.upayNumber,
      BANGLA_QR: this.configForm.controls.banglaQrNumber,
    };
    return map[ch];
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const fbToken = await this.fb.auth.currentUser?.getIdToken();
      const token = fbToken || this.fb.authBearerToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch {
      const token = this.fb.authBearerToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  async loadOverview(forcePatchForm = false): Promise<void> {
    const t = this.tenant();
    if (!t?.id) return;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(`/api/v1/payments/merchant/${encodeURIComponent(t.id)}/overview`, {
        headers,
        credentials: 'same-origin',
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        this.loadError.set(
          data.error ||
            this.i18n.bi(
              'Could not load PaySync gateway settings. Please refresh or sign in again.',
              'PaySync সেটিংস লোড করা যায়নি। অনুগ্রহ করে রিফ্রেশ করুন।',
            ),
        );
        return;
      }
      this.overview.set(data);
      const cfg = data.config;
      if (cfg) {
        this.sandboxMode.set(Boolean(cfg.sandboxMode));
        const bkashNum = cfg.channels?.BKASH?.accountNumber || '';
        const nagadNum = cfg.channels?.NAGAD?.accountNumber || '';
        const rocketNum = cfg.channels?.ROCKET?.accountNumber || '';
        const upayNum = cfg.channels?.UPAY?.accountNumber || '';
        const banglaQrNum = cfg.channels?.BANGLA_QR?.accountNumber || '';

        this.savedChannelNumbers.set({
          BKASH: bkashNum,
          NAGAD: nagadNum,
          ROCKET: rocketNum,
          UPAY: upayNum,
          BANGLA_QR: banglaQrNum,
        });

        if (forcePatchForm || !this.configForm.dirty) {
          const resolvedName =
            cfg.branding?.storeName && cfg.branding.storeName !== t.id ? cfg.branding.storeName : t.name;
          const resolvedHotline =
            cfg.branding?.supportHotline && cfg.branding.supportHotline !== '01700-000000'
              ? cfg.branding.supportHotline
              : t.orderSettings?.shopProfile?.phoneNumber || '';

          this.configForm.patchValue({
            routingPreference: cfg.routingPreference || 'AUTO_FALLBACK',
            storeName: resolvedName,
            logoUrl: cfg.branding?.logoUrl || t.orderSettings?.shopProfile?.logoUrl || '',
            websiteUrl: cfg.branding?.websiteUrl || t.customDomain || `${t.slug}.ecomsentrix.com`,
            supportHotline: resolvedHotline,
            banglaQrPayload: cfg.channels?.BANGLA_QR?.qrPayload || '',
            bkashEnabled: Boolean(cfg.channels?.BKASH?.enabled),
            bkashNumber: bkashNum,
            nagadEnabled: Boolean(cfg.channels?.NAGAD?.enabled),
            nagadNumber: nagadNum,
            rocketEnabled: Boolean(cfg.channels?.ROCKET?.enabled),
            rocketNumber: rocketNum,
            upayEnabled: Boolean(cfg.channels?.UPAY?.enabled),
            upayNumber: upayNum,
            banglaQrEnabled: Boolean(cfg.channels?.BANGLA_QR?.enabled),
            banglaQrNumber: banglaQrNum,
          });
          this.configForm.markAsPristine();
          this.formTick.update((n) => n + 1);
        }
      }
    } catch {
      this.loadError.set(
        this.i18n.bi(
          'Network error loading PaySync settings.',
          'নেটওয়ার্ক সমস্যার কারণে PaySync সেটিংস লোড হয়নি।',
        ),
      );
    } finally {
      this.loading.set(false);
    }
  }

  async toggleSandboxMode(): Promise<void> {
    const t = this.tenant();
    if (!t?.id || this.togglingSandbox()) return;
    const nextValue = !this.sandboxMode();
    this.togglingSandbox.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(`/api/v1/payments/merchant/${encodeURIComponent(t.id)}/config`, {
        method: 'PUT',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ sandboxMode: nextValue }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        this.toast.show('Error', data.error || 'Could not toggle Test Mode.', 'danger');
        return;
      }
      this.sandboxMode.set(nextValue);
      this.toast.show(
        nextValue
          ? this.i18n.bi('Test / Sandbox Mode ON', 'টেস্ট / স্যান্ডবক্স মোড চালু')
          : this.i18n.bi('Test / Sandbox Mode OFF', 'টেস্ট / স্যান্ডবক্স মোড বন্ধ'),
        nextValue
          ? this.i18n.bi(
              'You can now complete test orders on your storefront in 1 click without sending real money.',
              'এখন স্টোরফ্রন্টে আসল টাকা ছাড়াই ১ ক্লিকে টেস্ট পেমেন্ট করে অর্ডার চেক করতে পারবেন।',
            )
          : this.i18n.bi(
              'Live production verification restored. Demo simulate button is now hidden on storefront.',
              'লাইভ প্রোডাকশন মোড চালু হয়েছে। স্টোরফ্রন্ট থেকে ডেমো সিমুলেট বাটন সরানো হয়েছে।',
            ),
        nextValue ? 'warning' : 'success',
      );
      await this.loadOverview(false);
    } finally {
      this.togglingSandbox.set(false);
    }
  }

  async saveMerchantConfig(): Promise<void> {
    const t = this.tenant();
    if (!t?.id) return;
    this.savingConfig.set(true);
    try {
      const v = this.configForm.getRawValue();
      const normalizeField = (raw: string, ch: MfsChannel): { num: string; enabled: boolean } | null => {
        const enabledCtrl = this.getChannelEnabledControl(ch).value;
        const trimmed = raw.trim();
        if (!trimmed) {
          if (ch === 'BANGLA_QR' && v.banglaQrPayload.trim()) {
            return { num: '', enabled: enabledCtrl };
          }
          return { num: '', enabled: false };
        }
        const check = this.cleanBdMfsNumber(trimmed, ch);
        if (!check.valid) {
          this.toast.show(
            this.i18n.bi(`Invalid ${ch} Number`, `${ch} নম্বর সঠিক নয়`),
            this.i18n.bi(check.errorEn, check.errorBn),
            'warning',
          );
          return null;
        }
        return { num: check.cleaned, enabled: enabledCtrl };
      };

      const bk = normalizeField(v.bkashNumber, 'BKASH');
      const ng = normalizeField(v.nagadNumber, 'NAGAD');
      const rk = normalizeField(v.rocketNumber, 'ROCKET');
      const up = normalizeField(v.upayNumber, 'UPAY');
      const bq = normalizeField(v.banglaQrNumber, 'BANGLA_QR');
      if (!bk || !ng || !rk || !up || !bq) {
        return;
      }

      const headers = await this.getAuthHeaders();
      const resp = await fetch(`/api/v1/payments/merchant/${encodeURIComponent(t.id)}/config`, {
        method: 'PUT',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          routingPreference: v.routingPreference,
          branding: {
            storeName: (v.storeName.trim() && v.storeName.trim() !== t.id ? v.storeName.trim() : t.name) || t.name,
            logoUrl: v.logoUrl.trim(),
            websiteUrl: v.websiteUrl.trim(),
            supportHotline: v.supportHotline.trim(),
            supportWhatsApp: v.supportHotline.trim(),
            verifiedBadge: true,
          },
          channels: {
            BKASH: { enabled: bk.enabled, accountNumber: bk.num, accountType: 'PERSONAL' },
            NAGAD: { enabled: ng.enabled, accountNumber: ng.num, accountType: 'PERSONAL' },
            ROCKET: { enabled: rk.enabled, accountNumber: rk.num, accountType: 'PERSONAL' },
            UPAY: { enabled: up.enabled, accountNumber: up.num, accountType: 'PERSONAL' },
            BANGLA_QR: {
              enabled: bq.enabled,
              accountNumber: bq.num,
              accountType: 'BANGLA_QR',
              qrPayload: v.banglaQrPayload.trim(),
            },
          },
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        this.toast.show(
          this.i18n.bi('Save Failed', 'সেভ হয়নি'),
          data.error || this.i18n.bi('Could not save PaySync settings.', 'PaySync সেটিংস সেভ করা যায়নি।'),
          'danger',
        );
        return;
      }
      this.editingChannel.set(null);
      this.toast.show(
        this.i18n.bi('PaySync Numbers Saved', 'MFS নম্বর সেভ হয়েছে'),
        this.i18n.bi('Your MFS numbers and gateway settings are now live on checkout.', 'আপনার MFS নম্বর ও সেটিংস এখন চেকআউটে লাইভ হয়ে গেছে।'),
        'success',
      );
      await this.loadOverview(true);
    } catch {
      this.toast.show(
        this.i18n.bi('Network Error', 'নেটওয়ার্ক ত্রুটি'),
        this.i18n.bi('Could not reach server. Please try again.', 'সার্ভারের সাথে সংযোগ হয়নি। আবার চেষ্টা করুন।'),
        'danger',
      );
    } finally {
      this.savingConfig.set(false);
    }
  }

  openPairingTab(): void {
    this.activeTab.set('pairing');
    if (!this.pairingInfo()) {
      void this.loadPairingQr(false);
    }
  }

  async loadPairingQr(rotate: boolean): Promise<void> {
    const t = this.tenant();
    if (!t?.id) return;
    this.loadingQr.set(true);
    try {
      const headers = await this.getAuthHeaders();
      const resp = await fetch(`/api/v1/payments/merchant/${encodeURIComponent(t.id)}/pairing-qr`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ rotate }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok && data.pairing) {
        this.pairingInfo.set(data.pairing);
        const qr = await QRCode.toDataURL(data.pairing.qrPayload, { width: 240, margin: 1 });
        this.pairingQrDataUrl.set(qr);
        if (rotate) {
          this.toast.show('Secret Rotated', 'New PaySync secret generated. Re-pair your Android app or update SMS Forwarder URL.', 'success');
        }
      } else {
        this.toast.show('Pairing Error', data.error || 'Could not load pairing QR.', 'danger');
      }
    } finally {
      this.loadingQr.set(false);
    }
  }

  async submitPayoutRequest(): Promise<void> {
    const t = this.tenant();
    if (!t?.id || this.payoutForm.invalid) return;
    this.requestingPayout.set(true);
    try {
      const v = this.payoutForm.getRawValue();
      const headers = await this.getAuthHeaders();
      const resp = await fetch(`/api/v1/payments/merchant/${encodeURIComponent(t.id)}/payouts`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify(v),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        this.toast.show('Payout Error', data.error || 'Could not submit payout request.', 'danger');
        return;
      }
      this.toast.show('Payout Requested', `৳${v.amountBdt} payout queued for Super Admin settlement.`, 'success');
      this.payoutForm.patchValue({ amountBdt: 500 });
      await this.loadOverview(false);
    } finally {
      this.requestingPayout.set(false);
    }
  }

  async simulateSession(sessionId: string): Promise<void> {
    const headers = await this.getAuthHeaders();
    const resp = await fetch('/api/v1/payments/paysync/simulate', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ sessionId }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      this.toast.show('Simulator Error', data.error || 'Simulation failed.', 'danger');
      return;
    }
    this.toast.show('Verified Instantly', `PaySync HMAC webhook matched TrxID ${data.session?.verifiedTrxId}`, 'success');
    await this.loadOverview(false);
  }

  async reviewSession(sessionId: string, action: 'APPROVE' | 'REJECT'): Promise<void> {
    const t = this.tenant();
    if (!t?.id) return;
    const headers = await this.getAuthHeaders();
    const resp = await fetch(
      `/api/v1/payments/merchant/${encodeURIComponent(t.id)}/sessions/${encodeURIComponent(sessionId)}/review`,
      {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ action }),
      },
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      this.toast.show('Action Failed', data.error || 'Could not update session.', 'danger');
      return;
    }
    this.toast.show('Session Updated', `Session marked ${data.session?.status}.`, 'success');
    await this.loadOverview(false);
  }

  onPreviewVerified(ev: { channel: string; trxId: string; amount: number }): void {
    this.previewModalOpen.set(false);
    this.toast.show('Preview Verified!', `${ev.channel} ৳${ev.amount} verified (TrxID: ${ev.trxId})`, 'success');
    void this.loadOverview(false);
  }
}
