import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import * as QRCode from 'qrcode';
import { FirebaseService } from '../../core/firebase/firebase.service';
import { EcomsentrixBrandLogoComponent } from '../branding/ecomsentrix-brand-logo';
import { MFS_CHANNEL_THEMES, MfsBrandLogoComponent, type MfsChannel } from './mfs-brand-logos';

export interface PublicMfsChannelOptionClient {
  channel: MfsChannel;
  labelEn: string;
  labelBn: string;
  accountType: 'PERSONAL' | 'MERCHANT' | 'AGENT' | 'BANGLA_QR';
  routingMode: 'DIRECT_MERCHANT' | 'PLATFORM_POOL';
  receiverAccountMasked: string;
  qrPayload?: string;
  qrImageUrl?: string;
}

export interface PublicMerchantPaymentConfigClient {
  tenantId: string;
  enabled: boolean;
  activeMode: 'DIRECT_MERCHANT' | 'PLATFORM_POOL' | 'HYBRID';
  isDemoSandbox: boolean;
  branding: {
    storeName: string;
    logoUrl: string;
    websiteUrl: string;
    supportHotline: string;
    supportWhatsApp: string;
    verifiedBadge: boolean;
  };
  channels: PublicMfsChannelOptionClient[];
  sessionTtlSeconds: number;
}

export interface MfsPaymentSessionClient {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  orderId: string | null;
  purpose: 'ORDER_FULL' | 'COD_ADVANCE' | 'SUBSCRIPTION' | 'CUSTOM';
  channel: MfsChannel;
  routingMode: 'DIRECT_MERCHANT' | 'PLATFORM_POOL';
  amount: number;
  currency: 'BDT';
  receiverAccount: string;
  receiverAccountType: 'PERSONAL' | 'MERCHANT' | 'AGENT' | 'BANGLA_QR';
  qrPayload: string | null;
  qrImageUrl: string | null;
  senderPhoneDisplay: string;
  senderPhoneNormalized: string;
  customerName: string;
  referenceCode: string;
  status:
    | 'PENDING'
    | 'VERIFYING'
    | 'VERIFIED'
    | 'MANUAL_REVIEW'
    | 'EXPIRED'
    | 'CANCELLED'
    | 'REJECTED';
  verifiedTrxId: string | null;
  manualTrxId: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  expiresAt: string;
}

export interface MfsPaymentVerifiedEvent {
  sessionId: string;
  channel: MfsChannel;
  routingMode: 'DIRECT_MERCHANT' | 'PLATFORM_POOL';
  trxId: string;
  amount: number;
  purpose: 'ORDER_FULL' | 'COD_ADVANCE' | 'SUBSCRIPTION' | 'CUSTOM';
  verified: boolean;
  manualReview: boolean;
  senderPhone: string;
  invoiceNumber: string;
}

@Component({
  selector: 'app-mfs-payment-modal',
  imports: [ReactiveFormsModule, MatIconModule, MfsBrandLogoComponent, EcomsentrixBrandLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[120] flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-[3px] md:p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="isBn() ? 'পেমেন্ট গেটওয়ে' : 'Instant MFS Payment Gateway'"
      >
        <!-- Responsive Container: Uniform balanced width across every MFS channel -->
        <div
          class="relative w-full md:max-w-[444px] bg-white md:rounded-[26px] rounded-t-[26px] md:shadow-2xl shadow-xl overflow-hidden flex flex-col max-h-[96vh] md:max-h-[92vh]"
        >
          <!-- Dynamic Layered Top SVG Wave Header (Matches Reference Dual-Tone Wave Ribbon) -->
          <div class="relative pt-4 pb-5 px-4 md:px-5 shrink-0">
            <svg
              class="pointer-events-none absolute inset-x-0 top-0 w-full h-[146px]"
              viewBox="0 0 480 156"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <!-- Base white behind brand header -->
              <rect x="0" y="0" width="480" height="62" fill="#FFFFFF" />
              <!-- Signature bright secondary ribbon crest (e.g. Upay Golden-Yellow #FFD200 / Nagad Orange / bKash Pink) -->
              <path
                d="M0,48 C95,94 215,92 330,66 C395,52 442,36 480,26 L480,156 L0,156 Z"
                [attr.fill]="theme().waveTop2"
              />
              <!-- Primary vibrant brand wave layered cleanly below the bright ribbon -->
              <path
                d="M0,62 C110,104 245,100 370,66 C420,52 454,44 480,40 L480,156 L0,156 Z"
                [attr.fill]="theme().waveTop1"
              />
              <!-- Soft white bottom curve framing the body cleanly -->
              <path
                d="M0,142 C145,156 335,156 480,140 L480,156 L0,156 Z"
                fill="#FFFFFF"
              />
            </svg>

            <!-- Close button (top-right subtle) -->
            <button
              type="button"
              (click)="handleCancel()"
              class="absolute top-3 right-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/95 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors cursor-pointer focus:outline-none"
              [attr.aria-label]="isBn() ? 'বন্ধ করুন' : 'Close'"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
            </button>

            <!-- Top Brand Logo + | Payment (Fixed uniform height across all channels) -->
            <div class="relative z-10 h-10 flex items-center justify-center gap-3 pb-2">
              <app-mfs-brand-logo [channel]="selectedChannel()" variant="header" />
              <span class="h-6 w-[1.5px] bg-slate-300"></span>
              <span
                class="text-[20px] font-bold tracking-tight leading-none"
                [style.color]="theme().primary"
              >
                Payment
              </span>
            </div>

            <!-- White-Label Merchant Summary Card -->
            <div
              class="relative z-10 bg-white rounded-2xl shadow-[0_6px_24px_rgba(15,23,42,0.10)] border px-3.5 py-3 flex items-center justify-between gap-3"
              [style.border-color]="theme().borderTint"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <div
                  class="h-11 w-11 rounded-xl shrink-0 flex items-center justify-center overflow-hidden border"
                  [style.background-color]="theme().softBg"
                  [style.border-color]="theme().borderTint"
                >
                  @if (merchantBranding().logoUrl) {
                    <img
                      [src]="merchantBranding().logoUrl"
                      [alt]="merchantBranding().storeName"
                      class="h-full w-full object-cover"
                      referrerpolicy="no-referrer"
                    />
                  } @else {
                    <mat-icon
                      class="!text-[24px] !w-[24px] !h-[24px]"
                      [style.color]="theme().primary"
                    >
                      storefront
                    </mat-icon>
                  }
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-1">
                    <p class="text-[14px] md:text-[15px] font-extrabold text-slate-900 truncate">
                      {{ merchantBranding().storeName }}
                    </p>
                    @if (merchantBranding().verifiedBadge) {
                      <mat-icon
                        class="!text-[15px] !w-[15px] !h-[15px] shrink-0"
                        [style.color]="theme().primary"
                      >
                        verified
                      </mat-icon>
                    }
                  </div>
                  <p class="text-[11px] text-slate-500 truncate">
                    {{ isBn() ? 'সাইট :' : 'Site :' }} {{ displayWebsiteUrl() }}
                  </p>
                </div>
              </div>

              <div class="text-right shrink-0 pl-2.5 border-l border-slate-100">
                <p class="text-[10.5px] font-semibold text-slate-500">
                  {{
                    purpose() === 'COD_ADVANCE'
                      ? isBn()
                        ? 'অগ্রিম ডেলিভারি চার্জ'
                        : 'Advance Delivery'
                      : isBn()
                        ? 'পেমেন্ট পরিমাণ'
                        : 'Payment Amount'
                  }}
                </p>
                <p
                  class="text-[20px] md:text-[22px] font-black tracking-tight leading-tight tabular-nums"
                  [style.color]="theme().primary"
                >
                  ৳{{ formatAmount(amount()) }}
                </p>
              </div>
            </div>
          </div>

          <!-- Scrollable Body -->
          <div class="flex-1 overflow-y-auto px-4 md:px-6 pb-3 space-y-3.5">
            @if (loadingConfig()) {
              <div class="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <mat-icon class="animate-spin !text-[28px] !w-[28px] !h-[28px]" [style.color]="theme().primary">
                  progress_activity
                </mat-icon>
                <p class="text-xs font-medium">
                  {{ isBn() ? 'পেমেন্ট গেটওয়ে প্রস্তুত হচ্ছে...' : 'Loading instant MFS gateway...' }}
                </p>
              </div>
            } @else if (step() === 'STEP_1') {
              <!-- Section Divider: Select Payment Method -->
              <div class="flex items-center gap-3 pt-0.5">
                <span class="h-px flex-1 bg-slate-200"></span>
                <span class="text-[13px] font-bold text-slate-800">
                  {{ isBn() ? 'পেমেন্ট মাধ্যম নির্বাচন করুন' : 'Select Payment Method' }}
                </span>
                <span class="h-px flex-1 bg-slate-200"></span>
              </div>

              <!-- Channel Selector Strip (Strict uniform fixed height & clean brand active border across all 5 channels) -->
              <div
                class="grid"
                [class.grid-cols-4]="availableChannels().length <= 4"
                [class.gap-2]="availableChannels().length <= 4"
                [class.grid-cols-5]="availableChannels().length >= 5"
                [class.gap-1.5]="availableChannels().length >= 5"
              >
                @for (opt of availableChannels(); track opt.channel) {
                  <button
                    type="button"
                    (click)="selectChannel(opt.channel)"
                    class="relative h-[56px] rounded-xl bg-white flex items-center justify-center px-1 transition-all cursor-pointer focus:outline-none"
                    [class.shadow-md]="selectedChannel() === opt.channel"
                    [class.shadow-xs]="selectedChannel() !== opt.channel"
                    [style.border]="
                      selectedChannel() === opt.channel
                        ? '2px solid ' + getTheme(opt.channel).primary
                        : '1px solid #E2E8F0'
                    "
                    [style.background-color]="
                      selectedChannel() === opt.channel ? getTheme(opt.channel).softBg : '#FFFFFF'
                    "
                  >
                    <app-mfs-brand-logo [channel]="opt.channel" variant="tab" />

                    @if (selectedChannel() === opt.channel) {
                      <span
                        class="absolute -top-2 -right-1.5 h-[18px] w-[18px] rounded-full text-white flex items-center justify-center shadow-sm"
                        [style.background-color]="getTheme(opt.channel).primary"
                      >
                        <mat-icon class="!text-[12px] !w-[12px] !h-[12px]">check</mat-icon>
                      </span>
                      <span
                        class="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45"
                        [style.background-color]="getTheme(opt.channel).primary"
                      ></span>
                    }
                  </button>
                }
              </div>

              <!-- Vibrant Channel-Themed Action Card (Uniform fixed rhythm across every channel — zero height jump) -->
              <div
                class="rounded-2xl p-4 text-white shadow-md space-y-3"
                [style.background]="theme().panelGradient"
              >
                @if (selectedChannel() === 'BANGLA_QR') {
                  <div class="text-center h-6 flex items-center justify-center">
                    <h3 class="text-[15px] font-extrabold tracking-tight">
                      {{ isBn() ? 'Bangla QR দিয়ে পেমেন্ট করুন' : 'Pay with Bangla QR' }}
                    </h3>
                  </div>

                  <div class="h-12 rounded-xl bg-white/95 text-slate-900 px-3 flex items-center gap-3 shadow-xs">
                    <app-mfs-brand-logo channel="BANGLA_QR" variant="tab" />
                    <div class="h-7 w-px bg-emerald-200 shrink-0"></div>
                    <p class="text-[11.5px] font-semibold text-slate-700 leading-snug truncate">
                      {{
                        isBn()
                          ? 'পরবর্তী ধাপে যেকোনো ব্যাংক/MFS অ্যাপে QR স্ক্যান করুন'
                          : 'Scan Bangla QR on the next step from any bank/MFS app'
                      }}
                    </p>
                  </div>
                } @else {
                  <div class="text-center h-6 flex items-center justify-center">
                    <h3 class="text-[15px] font-extrabold tracking-tight">
                      {{
                        isBn()
                          ? 'আপনার ' + theme().labelBn + ' অ্যাকাউন্ট নম্বর দিন'
                          : 'Enter Your ' + theme().labelEn + ' Account Number'
                      }}
                    </h3>
                  </div>

                  <!-- Prefilled Sender Mobile Input with fixed 48px height & 1-Click Edit -->
                  <div class="relative h-12 flex items-center bg-white rounded-xl px-3 shadow-inner">
                    <span
                      class="h-7 w-7 rounded-full flex items-center justify-center shrink-0 mr-2.5"
                      [style.background-color]="theme().softBg"
                    >
                      <mat-icon
                        class="!text-[16px] !w-[16px] !h-[16px]"
                        [style.color]="theme().primary"
                      >
                        call
                      </mat-icon>
                    </span>
                    <input
                      type="tel"
                      [formControl]="senderPhoneControl"
                      [attr.maxlength]="selectedChannel() === 'ROCKET' ? 12 : 11"
                      [placeholder]="
                        selectedChannel() === 'ROCKET' ? '01XXXXXXXXXX (11 or 12 digits)' : 'e.g. 01XXXXXXXXX'
                      "
                      class="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none tracking-wide tabular-nums"
                    />
                    @if (senderPhoneControl.value) {
                      <button
                        type="button"
                        (click)="clearPhoneInput()"
                        class="ml-1.5 inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
                        [title]="isBn() ? 'নম্বর পরিবর্তন করুন' : 'Change number'"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">edit</mat-icon>
                        <span>{{ isBn() ? 'বদলান' : 'Edit' }}</span>
                      </button>
                    }
                  </div>
                }

                <!-- Uniform 3-Row Payment Details Table (Clean, readable, matches reference mockup on all viewports) -->
                <div class="rounded-xl bg-white/15 backdrop-blur-[2px] border border-white/25 p-2.5 space-y-2">
                  <div class="flex items-center gap-1.5 text-[11.5px] font-semibold text-white/95 px-0.5">
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">info</mat-icon>
                    <span>
                      {{
                        isBn()
                          ? 'নিচের তথ্য নিশ্চিত করে পেমেন্ট করুন'
                          : 'Confirm payment details below'
                      }}
                    </span>
                  </div>

                  <div class="rounded-lg bg-white/95 text-slate-800 divide-y divide-slate-200/80 overflow-hidden shadow-xs">
                    <div class="flex items-center justify-between px-3 py-2 text-[12.5px]">
                      <span class="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px]" [style.color]="theme().primary">storefront</mat-icon>
                        {{ isBn() ? 'মার্চেন্ট' : 'Merchant' }}
                      </span>
                      <span class="font-bold text-slate-950 truncate max-w-[200px]">
                        {{ merchantBranding().storeName }}
                      </span>
                    </div>
                    <div class="flex items-center justify-between px-3 py-2 text-[12.5px]">
                      <span class="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px]" [style.color]="theme().primary">receipt_long</mat-icon>
                        {{ isBn() ? 'ইনভয়েস নং' : 'Invoice No' }}
                      </span>
                      <span class="font-bold text-slate-950 tabular-nums">{{ effectiveInvoiceNo() }}</span>
                    </div>
                    <div class="flex items-center justify-between px-3 py-2 text-[12.5px]">
                      <span class="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px]" [style.color]="theme().primary">payments</mat-icon>
                        {{ isBn() ? 'পেমেন্ট পরিমাণ' : 'Payment Amount' }}
                      </span>
                      <span class="font-extrabold text-slate-950 tabular-nums">৳{{ formatAmount(amount()) }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Store-Scoped Terms & Refund Policy Checkbox -->
              <label class="flex items-start gap-2.5 cursor-pointer select-none px-0.5">
                <input
                  type="checkbox"
                  [formControl]="termsControl"
                  class="mt-0.5 h-4 w-4 rounded border-slate-300 cursor-pointer shrink-0"
                  [style.accent-color]="theme().primary"
                />
                <span class="text-[12px] text-slate-700 leading-snug">
                  @if (isBn()) {
                    আমি <strong class="text-slate-900">{{ merchantBranding().storeName }}</strong>-এর
                    <span class="underline font-semibold">পেমেন্ট ও রিফান্ড নীতিমালা</span> পড়েছি এবং সম্মত আছি।
                  } @else {
                    I agree to <strong class="text-slate-900">{{ merchantBranding().storeName }}</strong>'s
                    <span class="underline font-semibold">Payment & Refund Policy</span>.
                  }
                </span>
              </label>

              @if (errorMsg()) {
                <div class="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-rose-700 text-[12px] font-semibold">
                  <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0 mt-0.5">error_outline</mat-icon>
                  <span>{{ errorMsg() }}</span>
                </div>
              }

              <!-- Responsive Action Buttons: Stacked on mobile, side-by-side Cancel / Pay Now on desktop -->
              <div class="flex flex-col-reverse md:grid md:grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  (click)="handleCancel()"
                  class="w-full h-11 rounded-full font-bold text-[14px] bg-white border-[1.5px] transition-colors hover:bg-slate-50 cursor-pointer flex items-center justify-center gap-1.5"
                  [style.border-color]="theme().primary"
                  [style.color]="theme().primaryDark"
                >
                  {{ isBn() ? 'বাতিল করুন' : 'Cancel' }}
                </button>

                <button
                  type="button"
                  [disabled]="creatingSession()"
                  (click)="proceedToStep2()"
                  class="w-full h-11 rounded-full font-extrabold text-[14.5px] transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                  [style.background]="theme().ctaGradient"
                  [style.color]="theme().ctaTextColor"
                  [style.box-shadow]="theme().ctaShadow"
                >
                  @if (creatingSession()) {
                    <mat-icon class="animate-spin !text-[18px] !w-[18px] !h-[18px]">progress_activity</mat-icon>
                    <span>{{ isBn() ? 'সেশন তৈরি হচ্ছে...' : 'Starting Session...' }}</span>
                  } @else {
                    <span>
                      {{
                        selectedChannel() === 'BANGLA_QR'
                          ? isBn()
                            ? 'QR কোড দেখুন'
                            : 'Show Bangla QR'
                          : isBn()
                            ? 'পেমেন্ট করুন'
                            : 'Pay Now'
                      }}
                    </span>
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
                  }
                </button>
              </div>
            } @else if (step() === 'STEP_2' && activeSession(); as sess) {
              <!-- =============================================================== -->
              <!-- STEP 2: SEND MONEY / QR + AUTO-VERIFY POLLING + MANUAL TRX FALLBACK -->
              <!-- =============================================================== -->
              <div class="space-y-3">
                <!-- Session Status & 10:00 TTL Bar -->
                <div class="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    (click)="backToStep1()"
                    class="inline-flex items-center gap-1 text-[12px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_back</mat-icon>
                    <span>{{ isBn() ? 'মাধ্যম বদলান' : 'Change Method' }}</span>
                  </button>

                  <div class="flex items-center gap-2">
                    <span
                      class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold tabular-nums"
                      [class.bg-amber-50]="remainingSeconds() > 60"
                      [class.text-amber-700]="remainingSeconds() > 60"
                      [class.bg-rose-50]="remainingSeconds() <= 60"
                      [class.text-rose-700]="remainingSeconds() <= 60"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">timer</mat-icon>
                      {{ formattedCountdown() }}
                    </span>
                  </div>
                </div>

                @if (sess.status === 'VERIFIED') {
                  <!-- Verified Success Panel -->
                  <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-2.5">
                    <div class="mx-auto h-14 w-14 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md">
                      <mat-icon class="!text-[32px] !w-[32px] !h-[32px]">check_circle</mat-icon>
                    </div>
                    <h3 class="text-[17px] font-black text-emerald-900">
                      {{ isBn() ? 'পেমেন্ট সফলভাবে ভেরিফাই হয়েছে!' : 'Payment Verified Instantly!' }}
                    </h3>
                    <p class="text-[12.5px] text-emerald-800">
                      {{ isBn() ? 'আপনার অর্ডারটি কনফার্ম করা হচ্ছে...' : 'Finalizing your order now...' }}
                    </p>
                    <div class="inline-flex flex-wrap items-center justify-center gap-2 pt-1 text-[12px] font-bold text-emerald-900">
                      <span class="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 tabular-nums">
                        TrxID: {{ sess.verifiedTrxId }}
                      </span>
                      <span class="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 tabular-nums">
                        ৳{{ formatAmount(sess.amount) }}
                      </span>
                    </div>
                    <div class="pt-2">
                      <button
                        type="button"
                        (click)="emitVerifiedNow()"
                        class="w-full h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[14px] shadow-sm transition-colors cursor-pointer"
                      >
                        {{ isBn() ? 'অর্ডার সম্পন্ন করুন' : 'Complete Order Now' }}
                      </button>
                    </div>
                  </div>
                } @else if (sess.status === 'EXPIRED') {
                  <!-- Session Expired Panel -->
                  <div class="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-center space-y-3">
                    <mat-icon class="!text-[36px] !w-[36px] !h-[36px] text-rose-500">schedule</mat-icon>
                    <h3 class="text-[15px] font-extrabold text-rose-900">
                      {{ isBn() ? 'পেমেন্ট সেশনের সময় শেষ হয়ে গেছে' : 'Payment Session Expired' }}
                    </h3>
                    <p class="text-[12px] text-rose-700">
                      {{
                        isBn()
                          ? 'অনুগ্রহ করে নতুন সেশন শুরু করুন। ইতিমধ্যে টাকা পাঠিয়ে থাকলে নিচে TrxID দিয়ে জমা দিন।'
                          : 'Please start a fresh payment session to continue.'
                      }}
                    </p>
                    <button
                      type="button"
                      (click)="backToStep1()"
                      class="w-full h-10 rounded-full text-white font-bold text-[13px] cursor-pointer"
                      [style.background]="theme().ctaGradient"
                      [style.color]="theme().ctaTextColor"
                    >
                      {{ isBn() ? 'আবার চেষ্টা করুন' : 'Try Again' }}
                    </button>
                  </div>
                } @else {
                  <!-- Send Money / QR Instructions Card -->
                  <div
                    class="rounded-2xl p-4 text-white space-y-3 shadow-md"
                    [style.background]="theme().panelGradient"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <div>
                        <p class="text-[11px] uppercase tracking-wider font-bold text-white/80">
                          {{
                            sess.channel === 'BANGLA_QR'
                              ? isBn()
                                ? 'ধাপ ২ — QR স্ক্যান করুন'
                                : 'Step 2 — Scan Bangla QR'
                              : isBn()
                                ? 'ধাপ ২ — সেন্ড মানি করুন'
                                : 'Step 2 — Send Money (' + theme().dialCode + ' / App)'
                          }}
                        </p>
                        <h3 class="text-[15px] font-extrabold leading-snug">
                          {{
                            sess.channel === 'BANGLA_QR'
                              ? isBn()
                                ? 'অ্যাপ দিয়ে QR কোড স্ক্যান করে পে করুন'
                                : 'Scan QR from any MFS / Bank app'
                              : isBn()
                                ? theme().labelBn + ' অ্যাপ থেকে নিচের নম্বরে সেন্ড মানি করুন'
                                : 'Send Money via ' + theme().labelEn + ' App to the number below'
                          }}
                        </h3>
                      </div>
                      <span class="px-2 py-0.5 rounded-md bg-white/20 text-[10px] font-bold uppercase shrink-0">
                        {{
                          previewSandbox()
                            ? sess.routingMode === 'DIRECT_MERCHANT'
                              ? 'Direct'
                              : 'Central Pool'
                            : sess.receiverAccountType === 'PERSONAL'
                              ? 'Personal'
                              : sess.receiverAccountType
                        }}
                      </span>
                    </div>

                    @if (sess.channel === 'BANGLA_QR') {
                      <div class="rounded-xl bg-white p-3.5 text-slate-900 flex flex-col items-center gap-2">
                        @if (banglaQrDataUrl()) {
                          <img
                            [src]="banglaQrDataUrl()"
                            alt="Bangla QR Code"
                            class="h-44 w-44 rounded-lg border border-emerald-200 p-1 bg-white"
                            referrerpolicy="no-referrer"
                          />
                        } @else if (sess.qrImageUrl) {
                          <img
                            [src]="sess.qrImageUrl"
                            alt="Bangla QR Code"
                            class="h-44 w-44 object-contain rounded-lg border border-emerald-200 p-1 bg-white"
                            referrerpolicy="no-referrer"
                          />
                        }
                        <p class="text-[11.5px] font-semibold text-slate-600 text-center">
                          {{ isBn() ? 'পরিমাণ:' : 'Amount:' }}
                          <strong class="text-slate-900">৳{{ formatAmount(sess.amount) }}</strong> •
                          {{ isBn() ? 'রেফারেন্স:' : 'Ref:' }}
                          <strong class="text-emerald-700 tabular-nums">{{ sess.referenceCode }}</strong>
                        </p>
                      </div>
                    } @else {
                      <!-- Receiver Number + Amount + Reference Copy Rows -->
                      <div class="rounded-xl bg-white text-slate-900 divide-y divide-slate-100 overflow-hidden shadow-xs">
                        <div class="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p class="text-[10.5px] font-semibold text-slate-500">
                              {{ isBn() ? theme().labelBn + ' নম্বর (Personal)' : theme().labelEn + ' Number (Personal)' }}
                            </p>
                            <p class="text-[17px] font-black tracking-wide text-slate-900 tabular-nums">
                              {{ sess.receiverAccount }}
                            </p>
                          </div>
                          <button
                            type="button"
                            (click)="copyText(sess.receiverAccount, 'number')"
                            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11.5px] font-extrabold transition-colors cursor-pointer"
                            [style.background-color]="theme().softBg"
                            [style.color]="theme().primary"
                          >
                            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">
                              {{ copiedKey() === 'number' ? 'check' : 'content_copy' }}
                            </mat-icon>
                            <span>{{ copiedKey() === 'number' ? (isBn() ? 'কপি হয়েছে' : 'Copied') : (isBn() ? 'কপি' : 'Copy') }}</span>
                          </button>
                        </div>

                        <div class="grid grid-cols-2 divide-x divide-slate-100">
                          <div class="px-3.5 py-2.5 flex items-center justify-between gap-1.5">
                            <div>
                              <p class="text-[10px] font-semibold text-slate-500">
                                {{ isBn() ? 'সঠিক পরিমাণ' : 'Exact Amount' }}
                              </p>
                              <p class="text-[15px] font-black tabular-nums" [style.color]="theme().primary">
                                ৳{{ formatAmount(sess.amount) }}
                              </p>
                            </div>
                            <button
                              type="button"
                              (click)="copyText('' + sess.amount, 'amount')"
                              class="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                              [title]="isBn() ? 'পরিমাণ কপি করুন' : 'Copy amount'"
                            >
                              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">
                                {{ copiedKey() === 'amount' ? 'check' : 'content_copy' }}
                              </mat-icon>
                            </button>
                          </div>

                          <div class="px-3.5 py-2.5 flex items-center justify-between gap-1.5">
                            <div>
                              <p class="text-[10px] font-semibold text-slate-500">
                                {{ isBn() ? 'রেফারেন্স কোড' : 'Ref Code' }}
                              </p>
                              <p class="text-[15px] font-black text-slate-900 tabular-nums">
                                {{ sess.referenceCode }}
                              </p>
                            </div>
                            <button
                              type="button"
                              (click)="copyText(sess.referenceCode, 'ref')"
                              class="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                              [title]="isBn() ? 'রেফারেন্স কপি করুন' : 'Copy reference'"
                            >
                              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">
                                {{ copiedKey() === 'ref' ? 'check' : 'content_copy' }}
                              </mat-icon>
                            </button>
                          </div>
                        </div>
                      </div>
                    }

                    <p class="text-[11.5px] text-white/90 leading-relaxed">
                      {{
                        isBn()
                          ? 'টাকা পাঠানোর ২–৪ সেকেন্ডের মধ্যে পেমেন্ট অটোমেটিক ভেরিফাই হয়ে আপনার অর্ডার কনফার্ম হয়ে যাবে।'
                          : 'Once you send the exact amount, PaySync auto-verifies your payment within 2–4 seconds.'
                      }}
                    </p>
                  </div>

                  <!-- Live Auto-Verifying Status Strip (Zero-TrxID Experience) -->
                  <div
                    class="rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2.5"
                    [style.background-color]="theme().softBg"
                    [style.border-color]="theme().borderTint"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <mat-icon
                        class="animate-spin !text-[20px] !w-[20px] !h-[20px] shrink-0"
                        [style.color]="theme().primary"
                      >
                        autorenew
                      </mat-icon>
                      <div class="min-w-0">
                        <p class="text-[12.5px] font-extrabold text-slate-900 leading-tight">
                          {{
                            sess.status === 'MANUAL_REVIEW'
                              ? isBn()
                                ? 'ভেরিফিকেশন চেক করা হচ্ছে...'
                                : 'Checking confirmation...'
                              : isBn()
                                ? 'পেমেন্ট অটো ভেরিফাই হচ্ছে (কোনো TrxID লাগবে না)'
                                : 'Auto-verifying payment (no TrxID needed)'
                          }}
                        </p>
                        <p class="text-[11px] text-slate-600 truncate">
                          {{
                            isBn()
                              ? 'সেন্ডার নম্বর: ' + (sess.senderPhoneDisplay || 'Bangla QR') + ' · ২–৪ সেকেন্ডে অটো কনফার্ম'
                              : 'Sender: ' + (sess.senderPhoneDisplay || 'Bangla QR') + ' · Confirms in 2–4s'
                          }}
                        </p>
                      </div>
                    </div>
                  </div>

                  @if (errorMsg()) {
                    <div class="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-rose-700 text-[12px] font-semibold">
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0 mt-0.5">error_outline</mat-icon>
                      <span>{{ errorMsg() }}</span>
                    </div>
                  }

                  <!-- Sandbox / Test Mode Instant Simulation Card (Prominent above Verify button when Test Mode or Preview is active) -->
                  @if (canSimulateSandbox()) {
                    <div class="rounded-xl border border-dashed border-amber-400 bg-amber-50/95 p-3 flex items-center justify-between gap-2.5">
                      <div class="min-w-0">
                        <p class="text-[11.5px] font-extrabold text-amber-950 flex items-center gap-1">
                          <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-amber-600">science</mat-icon>
                          <span>{{ isBn() ? 'টেস্ট / স্যান্ডবক্স মোড চালু আছে' : 'Test / Sandbox Mode Active' }}</span>
                        </p>
                        <p class="text-[10.5px] text-amber-800 leading-snug">
                          {{
                            isBn()
                              ? 'আসল টাকা পাঠাতে হবে না — নিচের বাটনে ক্লিক করলেই অটো-ভেরিফাই টেস্ট হয়ে যাবে।'
                              : 'No real money needed — click Simulate Paid to test instant auto-verification.'
                          }}
                        </p>
                      </div>
                      <button
                        type="button"
                        [disabled]="simulating()"
                        (click)="triggerDemoSimulation()"
                        class="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-extrabold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">bolt</mat-icon>
                        <span>
                          {{
                            simulating()
                              ? isBn()
                                ? 'ভেরিফাই হচ্ছে...'
                                : 'Simulating...'
                              : isBn()
                                ? 'টেস্ট পেমেন্ট করুন'
                                : 'Simulate Paid'
                          }}
                        </span>
                      </button>
                    </div>
                  }

                  <!-- Instant "I've Sent Money" Recheck Button -->
                  <button
                    type="button"
                    [disabled]="checkingNow()"
                    (click)="checkPaymentNow()"
                    class="w-full h-11 rounded-full font-extrabold text-[14px] transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                    [style.background]="theme().ctaGradient"
                    [style.color]="theme().ctaTextColor"
                    [style.box-shadow]="theme().ctaShadow"
                  >
                    @if (checkingNow()) {
                      <mat-icon class="animate-spin !text-[18px] !w-[18px] !h-[18px]">progress_activity</mat-icon>
                      <span>{{ isBn() ? 'পেমেন্ট চেক করা হচ্ছে...' : 'Checking Payment...' }}</span>
                    } @else {
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">verified</mat-icon>
                      <span>{{ isBn() ? 'সেন্ড মানি করেছি — অটো চেক করুন' : 'I Have Sent Money — Verify Now' }}</span>
                    }
                  </button>

                  @if (recheckHint()) {
                    <p class="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-center text-[11.5px] font-semibold text-slate-700">
                      {{ recheckHint() }}
                    </p>
                  }

                  <!-- Emergency Delayed-SMS Fallback (Hidden by default until 90s elapsed) -->
                  @if (showDelayedFallbackLink() || showManualTrx()) {
                    <div class="pt-1 text-center">
                      @if (!showManualTrx()) {
                        <button
                          type="button"
                          (click)="showManualTrx.set(true)"
                          class="text-[11px] font-semibold text-slate-400 hover:text-slate-700 underline underline-offset-2 cursor-pointer"
                        >
                          {{
                            isBn()
                              ? 'অপারেটর SMS দেরি হচ্ছে? বিকল্প ভেরিফিকেশন ব্যবহার করুন'
                              : 'Carrier SMS delayed? Use backup verification'
                          }}
                        </button>
                      } @else {
                        <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-left">
                          <div class="flex items-center justify-between">
                            <span class="text-[11px] font-bold text-slate-700">
                              {{ isBn() ? 'বিকল্প TrxID ভেরিফিকেশন' : 'Backup TrxID Verification' }}
                            </span>
                            <button
                              type="button"
                              (click)="showManualTrx.set(false)"
                              class="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              {{ isBn() ? 'লুকান' : 'Hide' }}
                            </button>
                          </div>
                          <div class="flex gap-2">
                            <input
                              type="text"
                              [formControl]="manualTrxControl"
                              maxlength="32"
                              [placeholder]="isBn() ? 'যেমন: BKA9X2M7Q1' : 'e.g. BKA9X2M7Q1'"
                              class="flex-1 h-10 rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-bold uppercase tracking-wider text-slate-900 focus:outline-none focus:border-slate-900"
                            />
                            <button
                              type="button"
                              [disabled]="submittingTrx()"
                              (click)="submitManualTrx()"
                              class="px-4 h-10 rounded-xl text-[12.5px] font-extrabold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                              [style.background]="theme().ctaGradient"
                              [style.color]="theme().ctaTextColor"
                            >
                              {{ submittingTrx() ? '...' : (isBn() ? 'যাচাই করুন' : 'Verify') }}
                            </button>
                          </div>

                          @if (sess.status === 'MANUAL_REVIEW' && sess.manualTrxId) {
                            <div class="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11.5px] text-amber-900 flex flex-col gap-2">
                              <p class="font-semibold">
                                {{
                                  isBn()
                                    ? 'TrxID (' + sess.manualTrxId + ') সংরক্ষিত হয়েছে। অর্ডারটি এখনই কনফার্ম করতে পারেন।'
                                    : 'TrxID (' + sess.manualTrxId + ') saved. You can submit your order now.'
                                }}
                              </p>
                              <button
                                type="button"
                                (click)="continueWithManualReview()"
                                class="self-start inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11.5px] font-bold cursor-pointer"
                              >
                                <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">check</mat-icon>
                                <span>{{ isBn() ? 'অর্ডার জমা দিন' : 'Submit Order' }}</span>
                              </button>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                }
              </div>
            }
          </div>

          <!-- Footer: Store Support Hotline + Subtle Powered By Ecomsentrix + Bottom SVG Wave -->
          <div class="relative pt-2.5 pb-6 px-4 md:px-6 text-center shrink-0 bg-white">
            <div class="flex items-center justify-center gap-2 text-[12px] text-slate-600 mb-2.5">
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]" [style.color]="theme().primary">
                support_agent
              </mat-icon>
              <span>{{ isBn() ? 'সাহায্যের জন্য:' : 'Need help?' }}</span>
              <a
                [href]="'tel:' + merchantBranding().supportHotline"
                class="inline-flex items-center px-2.5 py-0.5 rounded-full border text-[12px] font-extrabold tabular-nums transition-colors hover:opacity-80"
                [style.border-color]="theme().primary"
                [style.color]="theme().primary"
              >
                {{ merchantBranding().supportHotline }}
              </a>
            </div>

            <div class="h-px bg-slate-100 max-w-[260px] mx-auto mb-2"></div>

            <!-- Subtle, refined Powered by + official eComSentrix transparent brand lockup -->
            <div class="relative z-10 inline-flex items-center justify-center gap-1.5 text-[10.5px] text-slate-400 font-medium">
              <span>Powered by</span>
              <app-ecomsentrix-brand-logo variant="lockup" surface="light" size="xs" />
            </div>

            <!-- Signature Dual-Tone Bottom SVG Wave (Matches Reference Mockup) -->
            <svg
              class="pointer-events-none absolute inset-x-0 bottom-0 w-full h-[34px]"
              viewBox="0 0 480 42"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,12 C110,36 270,38 480,6 L480,42 L0,42 Z"
                [attr.fill]="theme().waveTop2"
              />
              <path
                d="M0,22 C135,44 300,40 480,18 L480,42 L0,42 Z"
                [attr.fill]="theme().waveTop1"
              />
            </svg>
          </div>
        </div>
      </div>
    }
  `,
})
export class MfsPaymentModalComponent implements OnDestroy {
  private readonly fb = inject(FirebaseService);

  readonly open = input<boolean>(false);
  readonly tenantId = input.required<string>();
  readonly amount = input.required<number>();
  readonly invoiceNumber = input<string>('');
  readonly purpose = input<'ORDER_FULL' | 'COD_ADVANCE' | 'SUBSCRIPTION' | 'CUSTOM'>('ORDER_FULL');
  readonly initialChannel = input<MfsChannel>('BKASH');
  readonly prefillPhone = input<string>('');
  readonly customerName = input<string>('');
  readonly language = input<'EN' | 'BN'>('BN');
  readonly storeNameHint = input<string>('');
  readonly storeLogoHint = input<string>('');
  readonly storeWebsiteHint = input<string>('');
  readonly storeHotlineHint = input<string>('');
  readonly previewSandbox = input<boolean>(false);

  readonly cancelled = output<void>();
  readonly paymentVerified = output<MfsPaymentVerifiedEvent>();

  readonly loadingConfig = signal<boolean>(false);
  readonly publicConfig = signal<PublicMerchantPaymentConfigClient | null>(null);
  readonly selectedChannel = signal<MfsChannel>('BKASH');
  readonly step = signal<'STEP_1' | 'STEP_2'>('STEP_1');
  readonly creatingSession = signal<boolean>(false);
  readonly activeSession = signal<MfsPaymentSessionClient | null>(null);
  readonly remainingSeconds = signal<number>(600);
  readonly showManualTrx = signal<boolean>(false);
  readonly submittingTrx = signal<boolean>(false);
  readonly checkingNow = signal<boolean>(false);
  readonly recheckHint = signal<string>('');
  readonly simulating = signal<boolean>(false);
  readonly errorMsg = signal<string>('');
  readonly copiedKey = signal<string>('');
  readonly banglaQrDataUrl = signal<string>('');

  readonly senderPhoneControl = new FormControl<string>('', { nonNullable: true });
  readonly termsControl = new FormControl<boolean>(true, { nonNullable: true });
  readonly manualTrxControl = new FormControl<string>('', { nonNullable: true });

  readonly isBn = computed(() => this.language() === 'BN');
  readonly theme = computed(() => MFS_CHANNEL_THEMES[this.selectedChannel()]);

  readonly availableChannels = computed<PublicMfsChannelOptionClient[]>(() => {
    const cfg = this.publicConfig();
    if (cfg && cfg.channels.length > 0) return cfg.channels;
    return [
      {
        channel: 'BKASH',
        labelEn: 'bKash',
        labelBn: 'বিকাশ',
        accountType: 'PERSONAL',
        routingMode: 'PLATFORM_POOL',
        receiverAccountMasked: '0170****654',
      },
      {
        channel: 'NAGAD',
        labelEn: 'Nagad',
        labelBn: 'নগদ',
        accountType: 'PERSONAL',
        routingMode: 'PLATFORM_POOL',
        receiverAccountMasked: '0180****654',
      },
      {
        channel: 'ROCKET',
        labelEn: 'Rocket',
        labelBn: 'রকেট',
        accountType: 'PERSONAL',
        routingMode: 'PLATFORM_POOL',
        receiverAccountMasked: '0170****549',
      },
      {
        channel: 'UPAY',
        labelEn: 'Upay',
        labelBn: 'উপায়',
        accountType: 'PERSONAL',
        routingMode: 'PLATFORM_POOL',
        receiverAccountMasked: '0190****654',
      },
      {
        channel: 'BANGLA_QR',
        labelEn: 'Bangla QR',
        labelBn: 'বাংলা QR',
        accountType: 'BANGLA_QR',
        routingMode: 'PLATFORM_POOL',
        receiverAccountMasked: '0170****654',
      },
    ];
  });

  readonly merchantBranding = computed(() => {
    const cfg = this.publicConfig();
    return {
      storeName: this.storeNameHint().trim() || cfg?.branding.storeName || 'Store Checkout',
      logoUrl: this.storeLogoHint().trim() || cfg?.branding.logoUrl || '',
      websiteUrl: this.storeWebsiteHint().trim() || cfg?.branding.websiteUrl || '',
      supportHotline: this.storeHotlineHint().trim() || cfg?.branding.supportHotline || '01700-000000',
      verifiedBadge: cfg?.branding.verifiedBadge ?? true,
    };
  });

  readonly displayWebsiteUrl = computed(() => {
    const raw = this.merchantBranding().websiteUrl.trim();
    if (!raw) return 'ecomsentrix.com';
    return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  });

  readonly effectiveInvoiceNo = computed(() => {
    const inv = this.invoiceNumber().trim();
    if (inv) return inv;
    return this.activeSession()?.invoiceNumber || this.fallbackInvoiceNo;
  });

  readonly canSimulateSandbox = computed(() => {
    const cfg = this.publicConfig();
    return Boolean(cfg?.isDemoSandbox) || this.previewSandbox();
  });

  readonly formattedCountdown = computed(() => {
    const secs = Math.max(0, this.remainingSeconds());
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  });

  readonly showDelayedFallbackLink = computed(() => {
    const total = this.publicConfig()?.sessionTtlSeconds ?? 600;
    return total - this.remainingSeconds() >= 90;
  });

  private readonly fallbackInvoiceNo = String(Math.floor(10000000 + Math.random() * 89999999));
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private autoEmitTimer: ReturnType<typeof setTimeout> | null = null;
  private emittedSessionId: string | null = null;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const tId = this.tenantId();
      if (isOpen && tId) {
        this.resetModalState();
        void this.loadPublicConfig(tId);
      } else if (!isOpen) {
        this.clearTimers();
      }
    });
  }

  ngOnDestroy(): void {
    this.clearTimers();
  }

  getTheme(ch: MfsChannel) {
    return MFS_CHANNEL_THEMES[ch];
  }

  formatAmount(val: number): string {
    return Math.round(Number(val || 0)).toLocaleString('en-US');
  }

  selectChannel(ch: MfsChannel): void {
    this.selectedChannel.set(ch);
    this.errorMsg.set('');
  }

  clearPhoneInput(): void {
    this.senderPhoneControl.setValue('');
    this.errorMsg.set('');
  }

  private resetModalState(): void {
    this.clearTimers();
    this.step.set('STEP_1');
    this.activeSession.set(null);
    this.errorMsg.set('');
    this.showManualTrx.set(false);
    this.manualTrxControl.setValue('');
    this.termsControl.setValue(true);
    this.emittedSessionId = null;
    this.banglaQrDataUrl.set('');
    this.selectedChannel.set(this.initialChannel() || 'BKASH');

    const cleanedPhone = this.prefillPhone().replace(/\D/g, '');
    const normalized =
      cleanedPhone.startsWith('8801') && (cleanedPhone.length === 13 || cleanedPhone.length === 14)
        ? cleanedPhone.slice(2)
        : cleanedPhone;
    this.senderPhoneControl.setValue(normalized);
  }

  private async loadPublicConfig(tenantId: string): Promise<void> {
    this.loadingConfig.set(true);
    try {
      const params = new URLSearchParams();
      if (this.storeNameHint()) params.set('storeName', this.storeNameHint());
      if (this.storeLogoHint()) params.set('logoUrl', this.storeLogoHint());
      if (this.storeWebsiteHint()) params.set('websiteUrl', this.storeWebsiteHint());
      if (this.storeHotlineHint()) params.set('supportHotline', this.storeHotlineHint());

      const resp = await fetch(`/api/v1/payments/public-config/${encodeURIComponent(tenantId)}?${params.toString()}`);
      if (resp.ok) {
        const data = (await resp.json()) as { ok: boolean; config?: PublicMerchantPaymentConfigClient };
        if (data.ok && data.config) {
          this.publicConfig.set(data.config);
          const hasInitial = data.config.channels.some((c) => c.channel === this.selectedChannel());
          if (!hasInitial && data.config.channels.length > 0) {
            this.selectedChannel.set(data.config.channels[0].channel);
          }
        }
      }
    } catch {
      // Fallback gracefully to default 4-channel view
    } finally {
      this.loadingConfig.set(false);
    }
  }

  async proceedToStep2(): Promise<void> {
    this.errorMsg.set('');
    if (!this.termsControl.value) {
      this.errorMsg.set(
        this.isBn()
          ? 'এগিয়ে যেতে অনুগ্রহ করে পেমেন্ট ও রিফান্ড নীতিমালায় সম্মতি দিন।'
          : 'Please agree to the store Payment & Refund Policy to continue.',
      );
      return;
    }

    const ch = this.selectedChannel();
    const rawPhone = this.senderPhoneControl.value.replace(/\D/g, '');
    if (ch !== 'BANGLA_QR') {
      const isRocket = ch === 'ROCKET';
      const valid = isRocket ? /^01[3-9]\d{8,9}$/.test(rawPhone) : /^01[3-9]\d{8}$/.test(rawPhone);
      if (!valid) {
        this.errorMsg.set(
          isRocket
            ? this.isBn()
              ? 'সঠিক ১১ বা ১২ ডিজিটের রকেট অ্যাকাউন্ট নম্বর দিন (যেমন: 017XXXXXXXX)।'
              : 'Enter a valid 11 or 12-digit Rocket number (e.g. 017XXXXXXXX).'
            : this.isBn()
              ? `সঠিক ১১ ডিজিটের ${this.theme().labelBn} নম্বর দিন (যেমন: 017XXXXXXXX)।`
              : `Enter a valid 11-digit ${this.theme().labelEn} number (e.g. 017XXXXXXXX).`,
        );
        return;
      }
    }

    this.creatingSession.set(true);
    try {
      const resp = await fetch('/api/v1/payments/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: this.tenantId(),
          channel: ch,
          amount: this.amount(),
          senderPhone: rawPhone,
          customerName: this.customerName(),
          invoiceNumber: this.effectiveInvoiceNo(),
          purpose: this.purpose(),
          brandingHints: {
            storeName: this.storeNameHint(),
            logoUrl: this.storeLogoHint(),
            websiteUrl: this.storeWebsiteHint(),
            supportHotline: this.storeHotlineHint(),
          },
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        session?: MfsPaymentSessionClient;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.session) {
        this.errorMsg.set(data.error || 'Could not start payment session.');
        return;
      }

      this.activeSession.set(data.session);
      this.step.set('STEP_2');
      this.startCountdownAndPolling(data.session);

      if (data.session.channel === 'BANGLA_QR' && data.session.qrPayload) {
        try {
          const qrUrl = await QRCode.toDataURL(data.session.qrPayload, {
            width: 240,
            margin: 1,
            color: { dark: '#065A1F', light: '#FFFFFF' },
          });
          this.banglaQrDataUrl.set(qrUrl);
        } catch {
          this.banglaQrDataUrl.set('');
        }
      }
    } catch {
      this.errorMsg.set(
        this.isBn()
          ? 'সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Network error starting payment session. Please retry.',
      );
    } finally {
      this.creatingSession.set(false);
    }
  }

  private startCountdownAndPolling(session: MfsPaymentSessionClient): void {
    this.clearTimers();
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000));
      this.remainingSeconds.set(diff);
      if (diff <= 0 && this.activeSession()?.status === 'PENDING') {
        this.activeSession.update((s) => (s ? { ...s, status: 'EXPIRED' } : s));
        this.clearTimers();
      }
    };
    updateRemaining();
    this.countdownTimer = setInterval(updateRemaining, 1000);

    this.pollTimer = setInterval(() => {
      void this.pollSessionStatus(session.id);
    }, 2500);
  }

  private async pollSessionStatus(sessionId: string): Promise<void> {
    try {
      const resp = await fetch(`/api/v1/payments/sessions/${encodeURIComponent(sessionId)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok?: boolean;
        session?: MfsPaymentSessionClient;
        remainingSeconds?: number;
      };
      if (!data.ok || !data.session) return;

      this.activeSession.set(data.session);
      if (typeof data.remainingSeconds === 'number') {
        this.remainingSeconds.set(data.remainingSeconds);
      }

      if (data.session.status === 'VERIFIED') {
        this.clearTimers();
        this.autoEmitTimer = setTimeout(() => {
          this.emitVerifiedNow();
        }, 1100);
      } else if (data.session.status === 'EXPIRED' || data.session.status === 'CANCELLED') {
        this.clearTimers();
      }
    } catch {
      // Transient polling glitch ignored; next tick retries
    }
  }

  async checkPaymentNow(): Promise<void> {
    const sess = this.activeSession();
    if (!sess || this.checkingNow()) return;
    this.checkingNow.set(true);
    this.recheckHint.set('');
    try {
      await this.pollSessionStatus(sess.id);
      if (this.activeSession()?.status !== 'VERIFIED') {
        if (this.canSimulateSandbox()) {
          this.recheckHint.set(
            this.isBn()
              ? 'টেস্ট মোডে আসল SMS লাগবে না — পেমেন্ট কনফার্ম টেস্ট করতে উপরের "টেস্ট পেমেন্ট করুন (Simulate Paid)" বাটনে ক্লিক করুন।'
              : 'In Test Mode, no real SMS is sent — click the "Simulate Paid" button above to test instant verification.',
          );
        } else {
          this.recheckHint.set(
            this.isBn()
              ? 'SMS কনফার্মেশনের জন্য অপেক্ষা করা হচ্ছে... টাকা পাঠালে ২–৪ সেকেন্ডেই অটো ভেরিফাই হবে।'
              : 'Waiting for MFS confirmation SMS... Once sent, it verifies automatically in 2–4 seconds.',
          );
        }
      }
    } finally {
      this.checkingNow.set(false);
    }
  }

  async submitManualTrx(): Promise<void> {
    const sess = this.activeSession();
    if (!sess) return;
    const trx = this.manualTrxControl.value.trim();
    if (trx.length < 6) {
      this.errorMsg.set(
        this.isBn()
          ? 'কমপক্ষে ৬ অক্ষরের সঠিক TrxID লিখুন।'
          : 'Please enter a valid TrxID (at least 6 characters).',
      );
      return;
    }

    this.errorMsg.set('');
    this.submittingTrx.set(true);
    try {
      const resp = await fetch(`/api/v1/payments/sessions/${encodeURIComponent(sess.id)}/manual-trx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trxId: trx }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        autoMatched?: boolean;
        session?: MfsPaymentSessionClient;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.session) {
        this.errorMsg.set(data.error || 'Could not verify Transaction ID.');
        return;
      }

      this.activeSession.set(data.session);
      if (data.session.status === 'VERIFIED') {
        this.clearTimers();
        this.autoEmitTimer = setTimeout(() => {
          this.emitVerifiedNow();
        }, 1000);
      }
    } catch {
      this.errorMsg.set('Network error submitting TrxID.');
    } finally {
      this.submittingTrx.set(false);
    }
  }

  private async getOptionalAuthHeaders(): Promise<Record<string, string>> {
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

  async triggerDemoSimulation(): Promise<void> {
    const sess = this.activeSession();
    if (!sess) return;
    this.simulating.set(true);
    this.errorMsg.set('');
    this.recheckHint.set('');
    try {
      const headers = await this.getOptionalAuthHeaders();
      const resp = await fetch('/api/v1/payments/paysync/simulate', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ sessionId: sess.id }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        session?: MfsPaymentSessionClient;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.session) {
        this.errorMsg.set(data.error || 'Simulation failed.');
        return;
      }
      this.activeSession.set(data.session);
      if (data.session.status === 'VERIFIED') {
        this.clearTimers();
        this.autoEmitTimer = setTimeout(() => {
          this.emitVerifiedNow();
        }, 1100);
      }
    } catch {
      this.errorMsg.set('Could not trigger PaySync demo simulation.');
    } finally {
      this.simulating.set(false);
    }
  }

  emitVerifiedNow(): void {
    const sess = this.activeSession();
    if (!sess || sess.status !== 'VERIFIED' || !sess.verifiedTrxId) return;
    if (this.emittedSessionId === sess.id) return;
    this.emittedSessionId = sess.id;
    this.clearTimers();
    this.paymentVerified.emit({
      sessionId: sess.id,
      channel: sess.channel,
      routingMode: sess.routingMode,
      trxId: sess.verifiedTrxId,
      amount: sess.amount,
      purpose: sess.purpose,
      verified: true,
      manualReview: false,
      senderPhone: sess.senderPhoneDisplay,
      invoiceNumber: sess.invoiceNumber,
    });
  }

  continueWithManualReview(): void {
    const sess = this.activeSession();
    if (!sess || !sess.manualTrxId) return;
    if (this.emittedSessionId === sess.id) return;
    this.emittedSessionId = sess.id;
    this.clearTimers();
    this.paymentVerified.emit({
      sessionId: sess.id,
      channel: sess.channel,
      routingMode: sess.routingMode,
      trxId: sess.manualTrxId,
      amount: sess.amount,
      purpose: sess.purpose,
      verified: false,
      manualReview: true,
      senderPhone: sess.senderPhoneDisplay,
      invoiceNumber: sess.invoiceNumber,
    });
  }

  backToStep1(): void {
    const sess = this.activeSession();
    if (sess && sess.status === 'PENDING') {
      void fetch(`/api/v1/payments/sessions/${encodeURIComponent(sess.id)}/cancel`, {
        method: 'POST',
      }).catch(() => undefined);
    }
    this.clearTimers();
    this.activeSession.set(null);
    this.step.set('STEP_1');
    this.errorMsg.set('');
  }

  handleCancel(): void {
    const sess = this.activeSession();
    if (sess && sess.status === 'PENDING') {
      void fetch(`/api/v1/payments/sessions/${encodeURIComponent(sess.id)}/cancel`, {
        method: 'POST',
      }).catch(() => undefined);
    }
    this.clearTimers();
    this.cancelled.emit();
  }

  async copyText(value: string, key: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.copiedKey.set(key);
      setTimeout(() => {
        if (this.copiedKey() === key) this.copiedKey.set('');
      }, 1800);
    } catch {
      // Clipboard unavailable in some sandboxed frames
    }
  }

  private clearTimers(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.autoEmitTimer) {
      clearTimeout(this.autoEmitTimer);
      this.autoEmitTimer = null;
    }
  }
}
