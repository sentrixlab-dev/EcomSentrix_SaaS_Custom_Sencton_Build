import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  DedicatedNumberItem,
  DedicatedNumberPaymentMethod,
  DedicatedNumberTier,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import { SaasStoreService } from '../../../../core/services/saas-store.service';
import { ToastService } from '../../../../core/services/toast.service';
import { AiCallAgentService } from '../../services/ai-call-agent.service';

@Component({
  selector: 'app-dedicated-numbers-panel',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5 text-xs">
      <!-- TOP ACTIVE CALLER ID IDENTITY CARD -->
      <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-5">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-start gap-3.5 min-w-0">
            <div
              class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
              [class]="
                callerIdentity()?.mode === 'DEDICATED_BRAND'
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
              "
            >
              <mat-icon class="!text-[24px] !w-6 !h-6">
                {{ callerIdentity()?.mode === 'DEDICATED_BRAND' ? 'verified_user' : 'settings_phone' }}
              </mat-icon>
            </div>
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  {{
                    callerIdentity()?.mode === 'DEDICATED_BRAND'
                      ? i18n.bi('Active Dedicated Brand Number', 'সক্রিয় ডেডিকেটেড ব্র্যান্ড নাম্বার')
                      : i18n.bi('Active Platform Default Shared Number', 'সক্রিয় ডিফল্ট শেয়ার্ড নাম্বার')
                  }}
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold"
                  [class]="
                    callerIdentity()?.mode === 'DEDICATED_BRAND'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                  "
                >
                  <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
                  {{
                    callerIdentity()?.mode === 'DEDICATED_BRAND'
                      ? i18n.bi('Exclusive Brand Caller ID', 'এক্সক্লুসিভ ব্র্যান্ড আইডি')
                      : i18n.bi('Ready Out-of-the-Box', 'ডিফল্ট চালু আছে')
                  }}
                </span>
                @if (callerIdentity()?.inboundCallbackEnabled) {
                  <span class="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300">
                    <mat-icon class="!text-[12px] !w-3 !h-3">phone_callback</mat-icon>
                    {{ i18n.bi('Inbound AI Callback Active', 'ইনবাউন্ড কলব্যাক AI চালু') }}
                  </span>
                }
              </div>

              <div class="flex flex-wrap items-baseline gap-3">
                <p class="font-mono text-2xl font-bold tracking-wide text-slate-950 dark:text-white tabular-nums">
                  {{ format096(callerIdentity()?.activeCallerId || '09638-100200') }}
                </p>
                @if (callerIdentity()?.dedicatedNumber?.renewalDueAt; as due) {
                  <span class="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    {{ i18n.bi('Renewal due:', 'রিনিউয়াল তারিখ:') }}
                    <strong class="font-mono text-slate-800 dark:text-neutral-200">{{ due | date: 'mediumDate' }}</strong>
                  </span>
                }
              </div>

              <p class="text-[11px] text-slate-500 dark:text-neutral-400 max-w-2xl">
                @if (callerIdentity()?.mode === 'DEDICATED_BRAND') {
                  {{
                    i18n.bi(
                      'All outbound AI calls show your store’s exclusive 096xx number. When customers call back this number, your AI Voice Agent answers automatically with your store context.',
                      'আপনার সব আউটবাউন্ড AI কল এই নিজস্ব 096xx নাম্বার থেকে যাবে। কাস্টমার এই নাম্বারে কল ব্যাক করলে আপনার AI এজেন্ট অটো রিসিভ করে কথা বলবে।'
                    )
                  }}
                } @else {
                  {{
                    i18n.bi(
                      'Your AI Call Agents can call customers immediately using our managed platform 096xx line—no SIP setup required. Upgrade to a Dedicated 096xx Number below for your own exclusive brand identity and 24/7 Inbound Customer Callback AI.',
                      'কোনো টেকনিক্যাল সেটআপ ছাড়াই আমাদের ডিফল্ট 096xx নাম্বার থেকে আপনার AI কল শুরু করতে পারবেন। নিজস্ব ব্র্যান্ড নাম্বার ও কাস্টমার কলব্যাক AI চালু করতে নিচ থেকে একটি ডেডিকেটেড 096xx নাম্বার অর্ডার করুন।'
                    )
                  }}
                }
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            @if (callerIdentity()?.mode === 'DEDICATED_BRAND') {
              <button
                type="button"
                (click)="testInboundCallback.emit()"
                class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">phone_callback</mat-icon>
                <span>{{ i18n.bi('Test Inbound Callback AI', 'ইনবাউন্ড কলব্যাক টেস্ট করুন') }}</span>
              </button>
            }
            <button
              type="button"
              (click)="aiCall.loadDedicatedNumbers()"
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
              <span>{{ i18n.bi('Refresh Pool', 'রিফ্রেশ') }}</span>
            </button>
          </div>
        </div>

        <!-- PENDING KYC / PAYMENT VERIFICATION NOTICE -->
        @if (callerIdentity()?.pendingOrder; as pending) {
          <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-300/80 bg-amber-50/80 dark:border-amber-500/35 dark:bg-amber-500/10 px-4 py-3">
            <div class="flex items-start gap-3 min-w-0">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">hourglass_top</mat-icon>
              <div class="min-w-0 space-y-0.5">
                <p class="font-bold text-amber-950 dark:text-amber-200">
                  {{ i18n.bi('Number Reserved — Pending KYC & Payment Verification', 'নাম্বার রিজার্ভ হয়েছে — KYC ও পেমেন্ট ভেরিফিকেশন চলছে') }}
                </p>
                <p class="text-[11px] text-amber-900/90 dark:text-amber-200/85">
                  <span class="font-mono font-bold">{{ format096(pending.phoneNumber) }}</span>
                  · {{ tierLabel(pending.tier) }}
                  · TrxID: <span class="font-mono font-semibold">{{ pending.trxId }}</span>
                  · ৳{{ pending.totalPaidBdt | number }}
                  — {{ i18n.bi('Locked exclusively for your store while Super Admin verifies your NID, Trade License, and TrxID.', 'সুপার অ্যাডমিন আপনার NID, ট্রেড লাইসেন্স ও TrxID যাচাই করা পর্যন্ত নাম্বারটি শুধু আপনার স্টোরের জন্য লক থাকবে।') }}
                </p>
              </div>
            </div>
            <span class="inline-flex items-center gap-1 rounded-lg bg-amber-600/15 border border-amber-500/30 px-2.5 py-1 text-[10px] font-bold text-amber-900 dark:text-amber-200 whitespace-nowrap shrink-0">
              {{ i18n.bi('Pending Review', 'রিভিউ চলছে') }}
            </span>
          </div>
        } @else if (callerIdentity()?.latestOrder?.status === 'REJECTED') {
          <div class="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/80 dark:border-rose-500/30 dark:bg-rose-500/10 px-4 py-3">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-rose-600 dark:text-rose-400 shrink-0 mt-0.5">error_outline</mat-icon>
            <div class="text-[11px] text-rose-900 dark:text-rose-200">
              <p class="font-bold">
                {{ i18n.bi('Previous Dedicated Number Request Rejected', 'পূর্ববর্তী ডেডিকেটেড নাম্বার রিকোয়েস্ট বাতিল হয়েছে') }}
                ({{ format096(callerIdentity()!.latestOrder!.phoneNumber) }})
              </p>
              @if (callerIdentity()?.latestOrder?.reviewNote) {
                <p class="mt-0.5">{{ i18n.bi('Reason:', 'কারণ:') }} {{ callerIdentity()!.latestOrder!.reviewNote }}</p>
              }
              <p class="mt-0.5 text-rose-700 dark:text-rose-300">
                {{ i18n.bi('You can choose a number below and re-submit with valid NID, Trade License, and TrxID.', 'আপনি নিচ থেকে আবার সঠিক NID, ট্রেড লাইসেন্স ও TrxID দিয়ে আবেদন করতে পারবেন।') }}
              </p>
            </div>
          </div>
        }
      </div>

      <!-- HIGHLIGHTED SCROLLABLE 096xx NUMBER MARKETPLACE -->
      <div class="rounded-2xl border-2 border-emerald-500/25 dark:border-emerald-400/20 bg-white dark:bg-neutral-900 shadow-sm overflow-hidden">
        <!-- Marketplace Header + Tier Filters + Search -->
        <div class="border-b border-slate-200 dark:border-white/10 bg-gradient-to-r from-emerald-50/70 via-white to-blue-50/50 dark:from-emerald-950/30 dark:via-neutral-900 dark:to-blue-950/20 px-5 py-4">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-base font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Available 096xx Dedicated Numbers', 'উপলব্ধ 096xx ডেডিকেটেড নাম্বারসমূহ') }}
                </h2>
                <span class="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums">
                  {{ filteredNumbers().length }}
                </span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                {{
                  i18n.bi(
                    'Pick a Basic, Premium, or VIP Golden 096xx brand number. Ordering reserves it instantly for your store only.',
                    'আপনার ব্র্যান্ডের জন্য Basic, Premium অথবা VIP Golden 096xx নাম্বার বেছে নিন। অর্ডার করার সাথে সাথেই নাম্বারটি শুধু আপনার স্টোরের জন্য সংরক্ষিত হয়ে যাবে।'
                  )
                }}
              </p>
            </div>

            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <!-- Tier Segmented Tabs -->
              <div class="inline-flex rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 p-1">
                @for (t of tierTabs; track t.id) {
                  <button
                    type="button"
                    (click)="tierFilter.set(t.id)"
                    class="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
                    [class]="
                      tierFilter() === t.id
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-white/10'
                    "
                  >
                    {{ i18n.bi(t.en, t.bn) }}
                  </button>
                }
              </div>

              <!-- Digit Search -->
              <div class="relative w-full sm:w-52">
                <mat-icon class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[16px] !w-4 !h-4 text-slate-400">
                  search
                </mat-icon>
                <input
                  type="text"
                  [value]="numberSearch()"
                  (input)="numberSearch.set($any($event.target).value)"
                  [placeholder]="i18n.bi('Search digits e.g. 7777...', 'ডিজিট খুঁজুন যেমন 7777...')"
                  class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Scrollable Highlighted Number Pool Table -->
        <div class="max-h-[460px] overflow-y-auto overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="sticky top-0 z-10 bg-slate-50/95 dark:bg-neutral-950/95 backdrop-blur-xs border-b border-slate-200 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              <tr>
                <th class="px-5 py-3">{{ i18n.bi('096xx Number', '096xx নাম্বার') }}</th>
                <th class="px-4 py-3">{{ i18n.bi('Category / Tier', 'ক্যাটাগরি') }}</th>
                <th class="px-4 py-3">{{ i18n.bi('Inbound AI', 'ইনবাউন্ড AI') }}</th>
                <th class="px-4 py-3 text-right">{{ i18n.bi('Setup + 1st Month', 'সেটআপ + মাসিক') }}</th>
                <th class="px-5 py-3 text-right">{{ i18n.bi('Action', 'অ্যাকশন') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-white/8">
              @for (item of filteredNumbers(); track item.id) {
                <tr class="hover:bg-emerald-50/35 dark:hover:bg-emerald-500/[0.06] transition-colors">
                  <td class="px-5 py-3.5">
                    <div class="flex items-center gap-3">
                      <div
                        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        [class]="tierIconBoxClass(item.tier)"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                          {{ item.tier === 'VIP_GOLDEN' ? 'workspace_premium' : item.tier === 'PREMIUM' ? 'stars' : 'dialer_sip' }}
                        </mat-icon>
                      </div>
                      <div>
                        <p class="font-mono text-sm font-bold tracking-wide text-slate-950 dark:text-white tabular-nums">
                          {{ format096(item.phoneNumber) }}
                        </p>
                        @if (item.notes) {
                          <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ item.notes }}</p>
                        }
                      </div>
                    </div>
                  </td>

                  <td class="px-4 py-3.5">
                    <span
                      class="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-bold whitespace-nowrap"
                      [class]="tierBadgeClass(item.tier)"
                    >
                      {{ item.tagLabel || tierLabel(item.tier) }}
                    </span>
                  </td>

                  <td class="px-4 py-3.5">
                    <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">check_circle</mat-icon>
                      {{ i18n.bi('2-Way Outbound + Callback', 'আউটবাউন্ড + কলব্যাক') }}
                    </span>
                  </td>

                  <td class="px-4 py-3.5 text-right">
                    <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                      ৳{{ item.setupPriceBdt + item.monthlyFeeBdt | number }}
                    </p>
                    <p class="font-mono text-[10px] text-slate-500 dark:text-neutral-400 tabular-nums">
                      {{ i18n.bi('Setup', 'সেটআপ') }} ৳{{ item.setupPriceBdt | number }} + ৳{{ item.monthlyFeeBdt | number }}/{{ i18n.bi('mo', 'মাস') }}
                    </p>
                  </td>

                  <td class="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      (click)="openOrderModal(item)"
                      [disabled]="!!callerIdentity()?.pendingOrder"
                      class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">shopping_bag</mat-icon>
                      <span>{{ i18n.bi('Order Number', 'অর্ডার করুন') }}</span>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="px-5 py-12 text-center text-slate-500 dark:text-neutral-400">
                    <mat-icon class="!text-[28px] !w-7 !h-7 text-slate-300 dark:text-neutral-600 mx-auto mb-2">
                      phone_disabled
                    </mat-icon>
                    <p class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('No available 096xx numbers match your filter.', 'আপনার ফিল্টার অনুযায়ী কোনো ফ্রি 096xx নাম্বার পাওয়া যায়নি।') }}
                    </p>
                    <p class="mt-1 text-[11px]">
                      {{ i18n.bi('Try switching category filter or contact platform support for custom VIP numbers.', 'অন্য ক্যাটাগরি দেখুন অথবা কাস্টম VIP নাম্বারের জন্য সাপোর্টে যোগাযোগ করুন।') }}
                    </p>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- ORDER & BTRC KYC VERIFICATION MODAL -->
      @if (selectedNumber(); as num) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div class="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-2xl">
            <div class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 px-6 py-4">
              <div>
                <h3 class="text-base font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Order Dedicated 096xx Number & BTRC KYC', 'ডেডিকেটেড 096xx নাম্বার অর্ডার ও KYC ভেরিফিকেশন') }}
                </h3>
                <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                  {{ i18n.bi('Submit NID, Trade License, and Send Money TrxID to lock this number exclusively for your store.', 'NID, ট্রেড লাইসেন্স ও Send Money TrxID জমা দিয়ে নাম্বারটি আপনার স্টোরের জন্য লক করুন।') }}
                </p>
              </div>
              <button
                type="button"
                (click)="closeOrderModal()"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <form [formGroup]="orderForm" (ngSubmit)="submitOrder()" class="p-6 space-y-5">
              <!-- Selected Number Summary Strip -->
              <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 p-4">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                      {{ format096(num.phoneNumber) }}
                    </span>
                    <span
                      class="rounded-md border px-2 py-0.5 text-[10px] font-bold"
                      [class]="tierBadgeClass(num.tier)"
                    >
                      {{ num.tagLabel || tierLabel(num.tier) }}
                    </span>
                  </div>
                  <p class="mt-0.5 text-[11px] text-slate-600 dark:text-neutral-300">
                    {{ i18n.bi('Setup Fee:', 'সেটআপ ফি:') }} ৳{{ num.setupPriceBdt | number }}
                    + {{ i18n.bi('1st Month Renewal:', '১ম মাসের ফি:') }} ৳{{ num.monthlyFeeBdt | number }}
                  </p>
                </div>
                <div class="text-right">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {{ i18n.bi('Total Payable Now', 'মোট পরিশোধযোগ্য') }}
                  </p>
                  <p class="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    ৳{{ num.setupPriceBdt + num.monthlyFeeBdt | number }}
                  </p>
                </div>
              </div>

              <!-- STEP 1: BTRC KYC DOCUMENTS -->
              <div class="space-y-3">
                <p class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-mono text-[10px]">1</span>
                  <span>{{ i18n.bi('BTRC KYC Verification Documents (Required)', 'BTRC রেজিস্ট্রেশন ডকুমেন্ট (বাধ্যতামূলক)') }}</span>
                </p>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label class="block space-y-1">
                    <span class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Owner NID Number', 'মালিকের NID নাম্বার') }} *
                    </span>
                    <input
                      type="text"
                      formControlName="nidNumber"
                      placeholder="e.g. 19942612345678901"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>

                  <div class="space-y-1">
                    <span class="block font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Upload NID Copy (Image / PDF)', 'NID কার্ডের কপি আপলোড') }} *
                    </span>
                    <label
                      class="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed px-3 py-2 transition-colors"
                      [class]="
                        nidDocumentDataUrl()
                          ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-white/20 hover:border-emerald-500 text-slate-600 dark:text-neutral-300'
                      "
                    >
                      <span class="truncate text-[11px] font-medium">
                        {{ nidFileName() || i18n.bi('Choose NID Photo or PDF...', 'NID ছবি বা PDF সিলেক্ট করুন...') }}
                      </span>
                      <mat-icon class="!text-[16px] !w-4 !h-4 shrink-0">
                        {{ nidDocumentDataUrl() ? 'check_circle' : 'upload_file' }}
                      </mat-icon>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        class="hidden"
                        (change)="onFileSelected($event, 'nid')"
                      />
                    </label>
                  </div>

                  <label class="block space-y-1">
                    <span class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Business Trade License Number', 'ট্রেড লাইসেন্স নাম্বার') }} *
                    </span>
                    <input
                      type="text"
                      formControlName="tradeLicenseNumber"
                      placeholder="e.g. TRAD/DNCC/041928/2025"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>

                  <div class="space-y-1">
                    <span class="block font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Upload Trade License (Image / PDF)', 'ট্রেড লাইসেন্স আপলোড') }} *
                    </span>
                    <label
                      class="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed px-3 py-2 transition-colors"
                      [class]="
                        tradeDocumentDataUrl()
                          ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-white/20 hover:border-emerald-500 text-slate-600 dark:text-neutral-300'
                      "
                    >
                      <span class="truncate text-[11px] font-medium">
                        {{ tradeFileName() || i18n.bi('Choose Trade License Photo/PDF...', 'ট্রেড লাইসেন্স ছবি/PDF সিলেক্ট করুন...') }}
                      </span>
                      <mat-icon class="!text-[16px] !w-4 !h-4 shrink-0">
                        {{ tradeDocumentDataUrl() ? 'check_circle' : 'upload_file' }}
                      </mat-icon>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        class="hidden"
                        (change)="onFileSelected($event, 'trade')"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <!-- STEP 2: MANUAL SEND MONEY PAYMENT -->
              <div class="space-y-3 border-t border-slate-200 dark:border-white/10 pt-4">
                <p class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-mono text-[10px]">2</span>
                  <span>{{ i18n.bi('Send Money Payment Verification', 'Send Money পেমেন্ট ভেরিফিকেশন') }}</span>
                </p>

                <!-- Platform Send Money Numbers -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div class="flex items-center justify-between gap-2 rounded-xl border border-pink-200 bg-pink-50/60 dark:border-pink-500/30 dark:bg-pink-500/10 px-3.5 py-2.5">
                    <div>
                      <p class="text-[10px] font-bold uppercase tracking-wider text-pink-700 dark:text-pink-300">
                        bKash Personal (Send Money)
                      </p>
                      <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                        {{ bkashNumber() }}
                      </p>
                    </div>
                    <button
                      type="button"
                      (click)="copyNumber(bkashNumber(), 'bKash')"
                      class="rounded-lg border border-pink-300/70 bg-white/80 dark:bg-white/10 px-2.5 py-1 text-[10px] font-bold text-pink-700 dark:text-pink-200 hover:bg-white"
                    >
                      {{ i18n.bi('Copy', 'কপি') }}
                    </button>
                  </div>

                  <div class="flex items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/60 dark:border-orange-500/30 dark:bg-orange-500/10 px-3.5 py-2.5">
                    <div>
                      <p class="text-[10px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                        Nagad Personal (Send Money)
                      </p>
                      <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                        {{ nagadNumber() }}
                      </p>
                    </div>
                    <button
                      type="button"
                      (click)="copyNumber(nagadNumber(), 'Nagad')"
                      class="rounded-lg border border-orange-300/70 bg-white/80 dark:bg-white/10 px-2.5 py-1 text-[10px] font-bold text-orange-700 dark:text-orange-200 hover:bg-white"
                    >
                      {{ i18n.bi('Copy', 'কপি') }}
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label class="block space-y-1">
                    <span class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Payment Method', 'পেমেন্ট মাধ্যম') }}
                    </span>
                    <select
                      formControlName="paymentMethod"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 text-slate-950 dark:text-white"
                    >
                      <option value="BKASH_SEND_MONEY">bKash Send Money</option>
                      <option value="NAGAD_SEND_MONEY">Nagad Send Money</option>
                      <option value="ROCKET_SEND_MONEY">Rocket Send Money</option>
                    </select>
                  </label>

                  <label class="block space-y-1">
                    <span class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Sender Phone Number', 'যে নাম্বার থেকে পাঠিয়েছেন') }} *
                    </span>
                    <input
                      type="text"
                      formControlName="senderPhone"
                      placeholder="017XXXXXXXX"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>

                  <label class="block space-y-1">
                    <span class="font-semibold text-slate-700 dark:text-neutral-300">
                      {{ i18n.bi('Transaction ID (TrxID)', 'ট্রানজেকশন আইডি (TrxID)') }} *
                    </span>
                    <input
                      type="text"
                      formControlName="trxId"
                      placeholder="e.g. BK9X7A2M4P"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono uppercase text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              @if (orderError()) {
                <div class="rounded-xl border border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10 px-3.5 py-2.5 text-[11px] font-medium text-rose-700 dark:text-rose-200">
                  {{ orderError() }}
                </div>
              }

              <div class="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
                <button
                  type="button"
                  (click)="closeOrderModal()"
                  class="rounded-xl border border-slate-200 dark:border-white/15 px-4 py-2.5 font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
                >
                  {{ i18n.bi('Cancel', 'বাতিল') }}
                </button>
                <button
                  type="submit"
                  [disabled]="orderForm.invalid || !nidDocumentDataUrl() || !tradeDocumentDataUrl() || aiCall.submittingNumberOrder()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 font-bold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">verified</mat-icon>
                  <span>
                    {{
                      aiCall.submittingNumberOrder()
                        ? i18n.bi('Reserving Number...', 'রিজার্ভ হচ্ছে...')
                        : i18n.bi('Submit KYC & Lock Number', 'KYC জমা দিন ও নাম্বার লক করুন')
                    }}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class DedicatedNumbersPanelComponent {
  readonly aiCall = inject(AiCallAgentService);
  readonly i18n = inject(AdminI18nService);
  private readonly saas = inject(SaasStoreService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly testInboundCallback = output<void>();

  readonly tierFilter = signal<'ALL' | DedicatedNumberTier>('ALL');
  readonly numberSearch = signal<string>('');
  readonly selectedNumber = signal<DedicatedNumberItem | null>(null);
  readonly nidDocumentDataUrl = signal<string>('');
  readonly nidFileName = signal<string>('');
  readonly tradeDocumentDataUrl = signal<string>('');
  readonly tradeFileName = signal<string>('');
  readonly orderError = signal<string | null>(null);

  readonly tierTabs: { id: 'ALL' | DedicatedNumberTier; en: string; bn: string }[] = [
    { id: 'ALL', en: 'All', bn: 'সব' },
    { id: 'BASIC', en: 'Basic', bn: 'বেসিক' },
    { id: 'PREMIUM', en: 'Premium', bn: 'প্রিমিয়াম' },
    { id: 'VIP_GOLDEN', en: 'VIP Golden', bn: 'VIP গোল্ডেন' },
  ];

  readonly orderForm = this.fb.nonNullable.group({
    nidNumber: ['', [Validators.required, Validators.minLength(8)]],
    tradeLicenseNumber: ['', [Validators.required, Validators.minLength(4)]],
    paymentMethod: ['BKASH_SEND_MONEY' as DedicatedNumberPaymentMethod],
    senderPhone: ['', [Validators.required, Validators.minLength(10)]],
    trxId: ['', [Validators.required, Validators.minLength(5)]],
  });

  readonly callerIdentity = computed(() => this.aiCall.callerIdentity());

  readonly bkashNumber = computed(
    () => this.saas.platformSettings()?.manualBkashNumber || '01700-000000',
  );

  readonly nagadNumber = computed(
    () => this.saas.platformSettings()?.manualNagadNumber || '01800-000000',
  );

  readonly filteredNumbers = computed(() => {
    const tier = this.tierFilter();
    const q = this.numberSearch().trim().toLowerCase();
    const digitsQ = q.replace(/\D/g, '');
    return this.aiCall.availableNumbers().filter((item) => {
      if (tier !== 'ALL' && item.tier !== tier) return false;
      if (!q) return true;
      if (item.phoneNumber.toLowerCase().includes(q)) return true;
      if (digitsQ && item.phoneNumber.replace(/\D/g, '').includes(digitsQ)) return true;
      if ((item.tagLabel || '').toLowerCase().includes(q)) return true;
      if ((item.notes || '').toLowerCase().includes(q)) return true;
      return false;
    });
  });

  openOrderModal(item: DedicatedNumberItem): void {
    this.selectedNumber.set(item);
    this.orderError.set(null);
    this.nidDocumentDataUrl.set('');
    this.nidFileName.set('');
    this.tradeDocumentDataUrl.set('');
    this.tradeFileName.set('');
    this.orderForm.reset({
      nidNumber: '',
      tradeLicenseNumber: '',
      paymentMethod: 'BKASH_SEND_MONEY',
      senderPhone:
        this.saas.activeTenant()?.orderSettings?.shopProfile?.phoneNumber ||
        this.saas.activeTenant()?.chatWidgetConfig?.whatsappNumber ||
        '',
      trxId: '',
    });
  }

  closeOrderModal(): void {
    this.selectedNumber.set(null);
    this.orderError.set(null);
  }

  async onFileSelected(ev: Event, kind: 'nid' | 'trade'): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.orderError.set(null);
    try {
      const dataUrl = await this.encodeAndCompressKycFile(file);
      if (kind === 'nid') {
        this.nidDocumentDataUrl.set(dataUrl);
        this.nidFileName.set(file.name);
      } else {
        this.tradeDocumentDataUrl.set(dataUrl);
        this.tradeFileName.set(file.name);
      }
    } catch (err) {
      this.orderError.set(err instanceof Error ? err.message : 'Unable to read selected document.');
    } finally {
      input.value = '';
    }
  }

  async submitOrder(): Promise<void> {
    const num = this.selectedNumber();
    if (!num || this.orderForm.invalid) return;
    if (!this.nidDocumentDataUrl() || !this.tradeDocumentDataUrl()) {
      this.orderError.set(
        this.i18n.bi(
          'Please upload both NID and Business Trade License documents.',
          'অনুগ্রহ করে NID এবং ট্রেড লাইসেন্স—দুটি ডকুমেন্টই আপলোড করুন।',
        ),
      );
      return;
    }

    this.orderError.set(null);
    const raw = this.orderForm.getRawValue();
    try {
      await this.aiCall.submitDedicatedNumberOrder({
        numberId: num.id,
        nidNumber: raw.nidNumber.trim(),
        nidDocumentDataUrl: this.nidDocumentDataUrl(),
        nidFileName: this.nidFileName() || 'nid-document',
        tradeLicenseNumber: raw.tradeLicenseNumber.trim(),
        tradeLicenseDocumentDataUrl: this.tradeDocumentDataUrl(),
        tradeLicenseFileName: this.tradeFileName() || 'trade-license',
        paymentMethod: raw.paymentMethod,
        senderPhone: raw.senderPhone.trim(),
        trxId: raw.trxId.trim().toUpperCase(),
        ownerPhone:
          this.saas.activeTenant()?.orderSettings?.shopProfile?.phoneNumber || raw.senderPhone.trim(),
      });
      this.closeOrderModal();
    } catch (err) {
      this.orderError.set(err instanceof Error ? err.message : 'Unable to submit request.');
    }
  }

  copyNumber(num: string, label: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(num);
      this.toast.show(`${label} Number Copied`, num, 'success');
    }
  }

  format096(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('096')) {
      return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    return raw || '09638-100200';
  }

  tierLabel(tier: DedicatedNumberTier): string {
    if (tier === 'VIP_GOLDEN') return 'VIP Golden';
    if (tier === 'PREMIUM') return 'Premium';
    return 'Basic';
  }

  tierBadgeClass(tier: DedicatedNumberTier): string {
    if (tier === 'VIP_GOLDEN') {
      return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300';
    }
    if (tier === 'PREMIUM') {
      return 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-300';
    }
    return 'border-slate-200 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-neutral-200';
  }

  tierIconBoxClass(tier: DedicatedNumberTier): string {
    if (tier === 'VIP_GOLDEN') {
      return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300';
    }
    if (tier === 'PREMIUM') {
      return 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300';
    }
    return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300';
  }

  private async encodeAndCompressKycFile(file: File): Promise<string> {
    if (file.size > 4_000_000) {
      throw new Error('File must be under 4 MB.');
    }
    if (file.type === 'application/pdf') {
      if (file.size > 1_100_000) {
        throw new Error('PDF file must be under 1 MB (or upload a clear photo/screenshot instead).');
      }
      return this.readAsDataUrl(file);
    }
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select a JPG, PNG, WebP image or PDF document.');
    }
    const rawDataUrl = await this.readAsDataUrl(file);
    if (rawDataUrl.length <= 450_000) {
      return rawDataUrl;
    }
    // Downscale & compress large camera photos to compact crisp JPEG for fast KYC review
    return new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  }

  private readAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }
}
