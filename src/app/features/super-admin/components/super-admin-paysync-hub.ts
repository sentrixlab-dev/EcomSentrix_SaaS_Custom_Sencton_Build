import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import * as QRCode from 'qrcode';
import { FirebaseService } from '../../../core/firebase/firebase.service';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { ToastService } from '../../../core/services/toast.service';
import { MfsBrandLogoComponent, type MfsChannel } from '../../../shared/payments/mfs-brand-logos';

type PoolTab = 'pool' | 'payouts' | 'sessions';

interface SuperAdminPaySyncOverview {
  stats?: {
    totalPoolVolumeBdt?: number;
    totalDirectVolumeBdt?: number;
    totalPlatformFeesEarnedBdt?: number;
    pendingPayoutCount?: number;
    pendingPayoutAmountBdt?: number;
    lockedTrxCount?: number;
  };
  payoutRequests?: {
    id: string;
    storeName: string;
    tenantId: string;
    amountBdt: number;
    destinationChannel: string;
    destinationAccount: string;
    accountHolderName: string;
    status: string;
    disbursementTrxId?: string;
  }[];
  wallets?: {
    tenantId: string;
    availableBalanceBdt: number;
    pendingPayoutBdt: number;
    totalGrossCollectedBdt: number;
    totalPlatformFeeBdt: number;
  }[];
  recentSessions?: {
    id: string;
    tenantId: string;
    channel: string;
    amount: number;
    invoiceNumber: string;
    routingMode: string;
    verifiedTrxId?: string;
    status: string;
  }[];
  recentWebhooks?: {
    id: string;
    outcome: string;
    routingScope: string;
    detail: string;
  }[];
}

@Component({
  selector: 'app-super-admin-paysync-hub',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe, MfsBrandLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            {{ i18n.bi('Central PaySync Pool & Merchant Settlements', 'সেন্ট্রাল PaySync পুল ও মার্চেন্ট সেটেলমেন্ট') }}
          </h1>
          <p class="text-xs text-slate-500 dark:text-neutral-400">
            {{
              i18n.bi(
                'Manage the global Mode B fallback MFS pool (bKash, Nagad, Rocket, Upay + optional Bangla QR), platform fee %, Central QR Pairing, and Merchant Payout approvals.',
                'সেন্ট্রাল মোড B ফলব্যাক MFS পুল (বিকাশ, নগদ, রকেট, উপায় + বাংলা QR), প্ল্যাটফর্ম ফি %, QR পেয়ারিং এবং মার্চেন্ট পেআউট অ্যাপ্রুভাল পরিচালনা করুন।'
              )
            }}
          </p>
        </div>

        <button
          type="button"
          (click)="loadOverview()"
          [disabled]="loading()"
          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4" [class.animate-spin]="loading()">refresh</mat-icon>
          <span>{{ i18n.bi('Refresh', 'রিফ্রেশ') }}</span>
        </button>
      </div>

      <!-- KPI Strip -->
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-4">
          <p class="text-[11px] font-bold text-slate-500">{{ i18n.bi('Pool Volume (Mode B)', 'পুল ভলিউম (মোড B)') }}</p>
          <p class="mt-1 text-xl font-black text-slate-950 dark:text-white tabular-nums">
            ৳{{ overview()?.stats?.totalPoolVolumeBdt ?? 0 | number }}
          </p>
        </div>
        <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-4">
          <p class="text-[11px] font-bold text-slate-500">{{ i18n.bi('Direct Volume (Mode A)', 'ডাইরেক্ট ভলিউম (মোড A)') }}</p>
          <p class="mt-1 text-xl font-black text-slate-950 dark:text-white tabular-nums">
            ৳{{ overview()?.stats?.totalDirectVolumeBdt ?? 0 | number }}
          </p>
        </div>
        <div class="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-4">
          <p class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">{{ i18n.bi('Platform Fees Earned', 'অর্জিত প্ল্যাটফর্ম ফি') }}</p>
          <p class="mt-1 text-xl font-black text-emerald-900 dark:text-white tabular-nums">
            ৳{{ overview()?.stats?.totalPlatformFeesEarnedBdt ?? 0 | number }}
          </p>
        </div>
        <div class="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 p-4">
          <p class="text-[11px] font-bold text-amber-700 dark:text-amber-300">{{ i18n.bi('Pending Payouts', 'পেন্ডিং পেআউট') }}</p>
          <p class="mt-1 text-xl font-black text-amber-900 dark:text-white tabular-nums">
            {{ overview()?.stats?.pendingPayoutCount ?? 0 }} (৳{{ overview()?.stats?.pendingPayoutAmountBdt ?? 0 | number }})
          </p>
        </div>
        <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-4">
          <p class="text-[11px] font-bold text-slate-500">{{ i18n.bi('Duplicate TrxID Locks', 'লকড TrxID সংখ্যা') }}</p>
          <p class="mt-1 text-xl font-black text-slate-950 dark:text-white tabular-nums">
            {{ overview()?.stats?.lockedTrxCount ?? 0 }}
          </p>
        </div>
      </div>

      <!-- Sub-Tabs -->
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          (click)="activeTab.set('pool')"
          class="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          [class.bg-slate-950]="activeTab() === 'pool'"
          [class.text-white]="activeTab() === 'pool'"
          [class.dark:bg-white]="activeTab() === 'pool'"
          [class.dark:text-slate-950]="activeTab() === 'pool'"
          [class.bg-white]="activeTab() !== 'pool'"
          [class.text-slate-700]="activeTab() !== 'pool'"
          [class.dark:bg-white/5]="activeTab() !== 'pool'"
          [class.dark:text-neutral-300]="activeTab() !== 'pool'"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4">hub</mat-icon>
          <span>{{ i18n.bi('Central Pool & Pairing QR', 'সেন্ট্রাল পুল ও QR') }}</span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('payouts')"
          class="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          [class.bg-slate-950]="activeTab() === 'payouts'"
          [class.text-white]="activeTab() === 'payouts'"
          [class.dark:bg-white]="activeTab() === 'payouts'"
          [class.dark:text-slate-950]="activeTab() === 'payouts'"
          [class.bg-white]="activeTab() !== 'payouts'"
          [class.text-slate-700]="activeTab() !== 'payouts'"
          [class.dark:bg-white/5]="activeTab() !== 'payouts'"
          [class.dark:text-neutral-300]="activeTab() !== 'payouts'"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4">account_balance</mat-icon>
          <span>{{ i18n.bi('Payout Queue & Wallets', 'পেআউট কিউ ও ওয়ালেট') }}</span>
        </button>

        <button
          type="button"
          (click)="activeTab.set('sessions')"
          class="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          [class.bg-slate-950]="activeTab() === 'sessions'"
          [class.text-white]="activeTab() === 'sessions'"
          [class.dark:bg-white]="activeTab() === 'sessions'"
          [class.dark:text-slate-950]="activeTab() === 'sessions'"
          [class.bg-white]="activeTab() !== 'sessions'"
          [class.text-slate-700]="activeTab() !== 'sessions'"
          [class.dark:bg-white/5]="activeTab() !== 'sessions'"
          [class.dark:text-neutral-300]="activeTab() !== 'sessions'"
        >
          <mat-icon class="!text-[16px] !w-4 !h-4">receipt_long</mat-icon>
          <span>{{ i18n.bi('Global Sessions & Webhooks', 'গ্লোবাল সেশন ও ওয়েবহুক') }}</span>
        </button>
      </div>

      @if (activeTab() === 'pool') {
        <div class="grid gap-6 lg:grid-cols-12 items-start">
          <form
            [formGroup]="poolForm"
            (ngSubmit)="savePoolConfig()"
            class="lg:col-span-8 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 space-y-5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-sm font-extrabold text-slate-950 dark:text-white">
                {{ i18n.bi('Mode B Central Platform Pool Configuration', 'মোড B সেন্ট্রাল প্ল্যাটফর্ম পুল কনফিগারেশন') }}
              </h2>
              <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-neutral-200 cursor-pointer">
                <input type="checkbox" formControlName="enabled" class="h-4 w-4 accent-emerald-600" />
                <span>{{ i18n.bi('Pool Fallback Enabled', 'পুল ফলব্যাক চালু') }}</span>
              </label>
            </div>

            <div class="grid gap-3 sm:grid-cols-3">
              <div>
                <label for="sa-pool-fee" class="block text-[11px] font-bold text-slate-600 dark:text-neutral-300 mb-1">Platform Fee (%)</label>
                <input
                  id="sa-pool-fee"
                  type="number"
                  step="0.1"
                  formControlName="platformFeePercent"
                  class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label for="sa-min-payout" class="block text-[11px] font-bold text-slate-600 dark:text-neutral-300 mb-1">Min Payout (BDT)</label>
                <input
                  id="sa-min-payout"
                  type="number"
                  formControlName="minPayoutBdt"
                  class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label for="sa-settlement-note" class="block text-[11px] font-bold text-slate-600 dark:text-neutral-300 mb-1">Settlement Note</label>
                <input
                  id="sa-settlement-note"
                  type="text"
                  formControlName="settlementScheduleNote"
                  class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              @for (ch of channels; track ch) {
                <div class="rounded-xl border border-slate-200 dark:border-white/10 p-3.5 space-y-2">
                  <div class="flex items-center justify-between">
                    <app-mfs-brand-logo [channel]="ch" variant="tab" />
                    <label class="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                      <input type="checkbox" [formControl]="getPoolEnabledControl(ch)" class="h-4 w-4 accent-emerald-600" />
                      <span>Active</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    [formControl]="getPoolNumberControl(ch)"
                    [placeholder]="ch === 'ROCKET' ? '017XXXXXXXXX (11/12 digits)' : '01XXXXXXXXX'"
                    class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
                  />
                  @if (ch === 'BANGLA_QR') {
                    <input
                      type="text"
                      formControlName="banglaQrPayload"
                      placeholder="Optional Central Bangla QR EMVCo Payload"
                      class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-2 text-[11px] text-slate-900 dark:text-white"
                    />
                  }
                </div>
              }
            </div>

            <button
              type="submit"
              [disabled]="saving()"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-white px-5 py-2.5 text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">save</mat-icon>
              <span>{{ saving() ? 'Saving...' : 'Save Central Pool Config' }}</span>
            </button>
          </form>

          <!-- Central Device QR & Triple-Mode Pairing -->
          <div class="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 flex flex-col items-center text-center space-y-3.5">
            <div class="space-y-1">
              <h3 class="text-xs font-extrabold text-slate-900 dark:text-white">
                {{ i18n.bi('Central Pool Device Pairing (Native & 3P)', 'সেন্ট্রাল পুল পেয়ারিং (নেটিভ ও থার্ড-পার্টি)') }}
              </h3>
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                {{ i18n.bi('Pair via Native Android App (1-Click / ZXing QR) or copy Universal SMS Forwarder URL.', 'অ্যান্ড্রয়েড অ্যাপে ১-ক্লিক / QR স্ক্যান করুন অথবা থার্ড-পার্টি SMS ফরওয়ার্ডার URL কপি করুন।') }}
              </p>
            </div>
            @if (centralQrDataUrl()) {
              <img
                [src]="centralQrDataUrl()"
                alt="Central Pool Pairing QR"
                class="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2"
                referrerpolicy="no-referrer"
              />
            } @else {
              <button
                type="button"
                (click)="loadCentralQr(false)"
                class="h-44 w-44 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <mat-icon>qr_code_2</mat-icon>
                <span>Reveal Pairing Credentials</span>
              </button>
            }
            @if (centralPairing()) {
              <div class="w-full space-y-2 text-left">
                <button
                  type="button"
                  (click)="triggerCentralNativePair()"
                  class="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">phonelink_ring</mat-icon>
                  <span>1-Click Pair Native App</span>
                </button>
                <div>
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] font-bold text-slate-500">HMAC Webhook (Native)</span>
                    <button
                      type="button"
                      (click)="copyCentralText(centralPairing()!.webhookUrl, 'HMAC Webhook URL')"
                      class="text-[10px] font-bold text-slate-700 dark:text-neutral-300 hover:underline cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                  <code class="mt-0.5 block w-full rounded-lg bg-slate-100 dark:bg-black/40 p-2 text-[10px] font-mono break-all text-slate-800 dark:text-emerald-300">
                    {{ centralPairing()!.webhookUrl }}
                  </code>
                </div>
                @if (centralPairing()!.universalWebhookUrl) {
                  <div>
                    <div class="flex items-center justify-between">
                      <span class="text-[10px] font-bold text-slate-500">Universal 3P SMS Forwarder URL</span>
                      <button
                        type="button"
                        (click)="copyCentralText(centralPairing()!.universalWebhookUrl!, 'Universal 3P Webhook URL')"
                        class="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                    <code class="mt-0.5 block w-full rounded-lg bg-slate-100 dark:bg-black/40 p-2 text-[10px] font-mono break-all text-slate-800 dark:text-amber-300">
                      {{ centralPairing()!.universalWebhookUrl }}
                    </code>
                  </div>
                }
              </div>
            }
            <button
              type="button"
              (click)="loadCentralQr(true)"
              class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">key</mat-icon>
              <span>Rotate Central Secret</span>
            </button>
          </div>
        </div>
      } @else if (activeTab() === 'payouts') {
        <div class="space-y-5">
          <!-- Payout Approval Queue -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 space-y-4">
            <h2 class="text-sm font-extrabold text-slate-950 dark:text-white">
              {{ i18n.bi('Merchant Payout Approval Queue', 'মার্চেন্ট পেআউট অ্যাপ্রুভাল কিউ') }}
            </h2>

            @if ((overview()?.payoutRequests?.length ?? 0) === 0) {
              <p class="text-xs text-slate-500">No merchant payout requests yet.</p>
            } @else {
              <div class="space-y-3">
                @for (p of overview()?.payoutRequests ?? []; track p.id) {
                  <div class="rounded-xl border border-slate-200 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div class="space-y-0.5">
                      <p class="text-xs font-extrabold text-slate-950 dark:text-white">
                        {{ p.storeName }} ({{ p.tenantId }}) — ৳{{ p.amountBdt | number }}
                      </p>
                      <p class="text-[11px] text-slate-600 dark:text-neutral-300 font-mono">
                        {{ p.destinationChannel }} · {{ p.destinationAccount }} · {{ p.accountHolderName }}
                      </p>
                    </div>

                    @if (p.status === 'PENDING') {
                      <div class="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          [value]="disbursementTrxMap()[p.id] || ''"
                          (input)="onDisbursementInput(p.id, $event)"
                          placeholder="Disbursement TrxID"
                          aria-label="Disbursement TrxID"
                          class="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0f1117] px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          (click)="reviewPayout(p.id, 'APPROVE')"
                          class="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          (click)="reviewPayout(p.id, 'REJECT')"
                          class="rounded-xl bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    } @else {
                      <span
                        class="rounded-full px-2.5 py-1 text-[11px] font-bold"
                        [class.bg-emerald-100]="p.status === 'APPROVED'"
                        [class.text-emerald-800]="p.status === 'APPROVED'"
                        [class.bg-rose-100]="p.status === 'REJECTED'"
                        [class.text-rose-800]="p.status === 'REJECTED'"
                      >
                        {{ p.status }} {{ p.disbursementTrxId ? '· ' + p.disbursementTrxId : '' }}
                      </span>
                    }
                  </div>
                }
              </div>
            }
          </div>

          <!-- Merchant Wallets Table -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 space-y-3">
            <h2 class="text-sm font-extrabold text-slate-950 dark:text-white">
              {{ i18n.bi('Merchant Settlement Wallets', 'মার্চেন্ট সেটেলমেন্ট ওয়ালেটসমূহ') }}
            </h2>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="text-[11px] text-slate-500 border-b border-slate-100 dark:border-white/10">
                  <tr>
                    <th class="py-2 pr-3">Tenant ID</th>
                    <th class="py-2 px-3">Available</th>
                    <th class="py-2 px-3">Pending Payout</th>
                    <th class="py-2 px-3">Gross Collected</th>
                    <th class="py-2 pl-3">Platform Fee</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/10 tabular-nums">
                  @for (w of overview()?.wallets ?? []; track w.tenantId) {
                    <tr>
                      <td class="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-white">{{ w.tenantId }}</td>
                      <td class="py-2.5 px-3 font-extrabold text-emerald-700 dark:text-emerald-400">৳{{ w.availableBalanceBdt | number }}</td>
                      <td class="py-2.5 px-3 font-bold text-amber-700 dark:text-amber-300">৳{{ w.pendingPayoutBdt | number }}</td>
                      <td class="py-2.5 px-3">৳{{ w.totalGrossCollectedBdt | number }}</td>
                      <td class="py-2.5 pl-3">৳{{ w.totalPlatformFeeBdt | number }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      } @else {
        <!-- Global Sessions & Webhook Security Audit -->
        <div class="grid gap-5 lg:grid-cols-2">
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 space-y-3">
            <h2 class="text-sm font-extrabold text-slate-950 dark:text-white">Recent Payment Sessions</h2>
            <div class="space-y-2 max-h-[460px] overflow-y-auto">
              @for (s of overview()?.recentSessions ?? []; track s.id) {
                <div class="rounded-xl border border-slate-100 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
                  <div class="min-w-0">
                    <p class="font-bold text-slate-900 dark:text-white truncate">
                      {{ s.tenantId }} · {{ s.channel }} · ৳{{ s.amount | number }}
                    </p>
                    <p class="text-[11px] font-mono text-slate-500">
                      {{ s.invoiceNumber }} · {{ s.routingMode }} · {{ s.verifiedTrxId || s.status }}
                    </p>
                  </div>
                  @if (s.status === 'PENDING' || s.status === 'MANUAL_REVIEW') {
                    <button
                      type="button"
                      (click)="simulateSession(s.id)"
                      class="shrink-0 rounded-lg bg-slate-950 dark:bg-white px-2.5 py-1 text-[10.5px] font-bold text-white dark:text-slate-950 cursor-pointer"
                    >
                      Simulate SMS
                    </button>
                  } @else {
                    <span class="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                      {{ s.status }}
                    </span>
                  }
                </div>
              }
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#171923] p-5 space-y-3">
            <h2 class="text-sm font-extrabold text-slate-950 dark:text-white">Hardened Webhook Security Audit</h2>
            <div class="space-y-2 max-h-[460px] overflow-y-auto">
              @for (w of overview()?.recentWebhooks ?? []; track w.id) {
                <div class="rounded-xl border border-slate-100 dark:border-white/10 p-3 text-xs space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono font-bold text-slate-900 dark:text-white">{{ w.outcome }}</span>
                    <span class="text-[10px] text-slate-500">{{ w.routingScope }}</span>
                  </div>
                  <p class="text-[11px] text-slate-600 dark:text-neutral-300">{{ w.detail }}</p>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SuperAdminPaySyncHubComponent implements OnInit {
  private readonly fb = inject(FirebaseService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  readonly i18n = inject(AdminI18nService);

  readonly channels: MfsChannel[] = ['BKASH', 'NAGAD', 'ROCKET', 'UPAY', 'BANGLA_QR'];
  readonly activeTab = signal<PoolTab>('pool');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly overview = signal<SuperAdminPaySyncOverview | null>(null);
  readonly centralPairing = signal<{
    webhookUrl: string;
    universalWebhookUrl?: string;
    secret: string;
    qrPayload: string;
    nativeBridgePayload?: string;
  } | null>(null);
  readonly centralQrDataUrl = signal<string>('');
  readonly disbursementTrxMap = signal<Record<string, string>>({});

  readonly poolForm = this.formBuilder.nonNullable.group({
    enabled: [true],
    platformFeePercent: [1.5],
    minPayoutBdt: [500],
    settlementScheduleNote: [''],
    banglaQrPayload: [''],
    bkashEnabled: [true],
    bkashNumber: [''],
    nagadEnabled: [true],
    nagadNumber: [''],
    rocketEnabled: [true],
    rocketNumber: [''],
    upayEnabled: [true],
    upayNumber: [''],
    banglaQrEnabled: [false],
    banglaQrNumber: [''],
  });

  ngOnInit(): void {
    void this.loadOverview();
  }

  getPoolEnabledControl(ch: MfsChannel): FormControl<boolean> {
    const map: Record<MfsChannel, FormControl<boolean>> = {
      BKASH: this.poolForm.controls.bkashEnabled,
      NAGAD: this.poolForm.controls.nagadEnabled,
      ROCKET: this.poolForm.controls.rocketEnabled,
      UPAY: this.poolForm.controls.upayEnabled,
      BANGLA_QR: this.poolForm.controls.banglaQrEnabled,
    };
    return map[ch];
  }

  getPoolNumberControl(ch: MfsChannel): FormControl<string> {
    const map: Record<MfsChannel, FormControl<string>> = {
      BKASH: this.poolForm.controls.bkashNumber,
      NAGAD: this.poolForm.controls.nagadNumber,
      ROCKET: this.poolForm.controls.rocketNumber,
      UPAY: this.poolForm.controls.upayNumber,
      BANGLA_QR: this.poolForm.controls.banglaQrNumber,
    };
    return map[ch];
  }

  setDisbursementTrx(payoutId: string, val: string): void {
    this.disbursementTrxMap.update((m) => ({ ...m, [payoutId]: val }));
  }

  onDisbursementInput(payoutId: string, event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.setDisbursementTrx(payoutId, target?.value || '');
  }

  copyCentralText(text: string, label: string): void {
    if (!text) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          this.toast.show('Copied', `${label} copied to clipboard.`, 'success');
        })
        .catch(() => undefined);
    }
  }

  triggerCentralNativePair(): void {
    const pairing = this.centralPairing();
    const payload = pairing?.nativeBridgePayload || pairing?.qrPayload;
    if (!payload) return;
    const win =
      typeof window !== 'undefined'
        ? (window as Window & { JsToNativeInterface?: { configurePaySync?: (json: string) => void } })
        : null;
    if (win && typeof win.JsToNativeInterface?.configurePaySync === 'function') {
      win.JsToNativeInterface.configurePaySync(payload);
      this.toast.show('Central Device Paired', 'KeepSessionService listener configured for Central Pool.', 'success');
      return;
    }
    this.toast.show('Open in Android Admin App', 'Open in Native Android App for 1-click pairing or scan the QR code.', 'warning');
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
      const resp = await fetch('/api/v1/payments/super-admin/overview', { headers });
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data.ok) return;
      this.overview.set(data);
      const p = data.poolConfig;
      if (p) {
        this.poolForm.patchValue({
          enabled: Boolean(p.enabled),
          platformFeePercent: Number(p.platformFeePercent ?? 1.5),
          minPayoutBdt: Number(p.minPayoutBdt ?? 500),
          settlementScheduleNote: p.settlementScheduleNote || '',
          banglaQrPayload: p.channels?.BANGLA_QR?.qrPayload || '',
          bkashEnabled: Boolean(p.channels?.BKASH?.enabled),
          bkashNumber: p.channels?.BKASH?.accountNumber || '',
          nagadEnabled: Boolean(p.channels?.NAGAD?.enabled),
          nagadNumber: p.channels?.NAGAD?.accountNumber || '',
          rocketEnabled: Boolean(p.channels?.ROCKET?.enabled),
          rocketNumber: p.channels?.ROCKET?.accountNumber || '',
          upayEnabled: Boolean(p.channels?.UPAY?.enabled),
          upayNumber: p.channels?.UPAY?.accountNumber || '',
          banglaQrEnabled: Boolean(p.channels?.BANGLA_QR?.enabled),
          banglaQrNumber: p.channels?.BANGLA_QR?.accountNumber || '',
        });
      }
    } finally {
      this.loading.set(false);
    }
  }

  async savePoolConfig(): Promise<void> {
    this.saving.set(true);
    try {
      const v = this.poolForm.getRawValue();
      const headers = await this.getAuthHeaders();
      const resp = await fetch('/api/v1/payments/super-admin/pool-config', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          enabled: v.enabled,
          platformFeePercent: Number(v.platformFeePercent),
          minPayoutBdt: Number(v.minPayoutBdt),
          settlementScheduleNote: v.settlementScheduleNote.trim(),
          channels: {
            BKASH: { enabled: v.bkashEnabled, accountNumber: v.bkashNumber.trim(), accountType: 'PERSONAL' },
            NAGAD: { enabled: v.nagadEnabled, accountNumber: v.nagadNumber.trim(), accountType: 'PERSONAL' },
            ROCKET: { enabled: v.rocketEnabled, accountNumber: v.rocketNumber.trim(), accountType: 'PERSONAL' },
            UPAY: { enabled: v.upayEnabled, accountNumber: v.upayNumber.trim(), accountType: 'PERSONAL' },
            BANGLA_QR: {
              enabled: v.banglaQrEnabled,
              accountNumber: v.banglaQrNumber.trim(),
              accountType: 'BANGLA_QR',
              qrPayload: v.banglaQrPayload.trim(),
            },
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        this.toast.show('Error', data.error || 'Could not update central pool.', 'danger');
        return;
      }
      this.toast.show('Central Pool Saved', 'Mode B fallback pool configuration updated.', 'success');
      await this.loadOverview();
    } finally {
      this.saving.set(false);
    }
  }

  async loadCentralQr(rotate: boolean): Promise<void> {
    const headers = await this.getAuthHeaders();
    const resp = await fetch('/api/v1/payments/super-admin/pairing-qr', {
      method: 'POST',
      headers,
      body: JSON.stringify({ rotate }),
    });
    const data = await resp.json();
    if (resp.ok && data.ok && data.pairing) {
      this.centralPairing.set(data.pairing);
      const qr = await QRCode.toDataURL(data.pairing.qrPayload, { width: 220, margin: 1 });
      this.centralQrDataUrl.set(qr);
      if (rotate) {
        this.toast.show('Central Secret Rotated', 'Re-scan QR on the central PaySync Android device.', 'success');
      }
    }
  }

  async reviewPayout(payoutId: string, action: 'APPROVE' | 'REJECT'): Promise<void> {
    const trx = (this.disbursementTrxMap()[payoutId] || '').trim();
    if (action === 'APPROVE' && trx.length < 5) {
      this.toast.show('Disbursement TrxID Required', 'Enter the MFS/Bank TrxID to approve settlement.', 'warning');
      return;
    }
    const headers = await this.getAuthHeaders();
    const resp = await fetch(`/api/v1/payments/super-admin/payouts/${encodeURIComponent(payoutId)}/review`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, disbursementTrxId: trx }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      this.toast.show('Error', data.error || 'Could not review payout.', 'danger');
      return;
    }
    this.toast.show('Payout Updated', `Payout marked ${data.payout?.status}.`, 'success');
    await this.loadOverview();
  }

  async simulateSession(sessionId: string): Promise<void> {
    const headers = await this.getAuthHeaders();
    const resp = await fetch('/api/v1/payments/paysync/simulate', {
      method: 'POST',
      headers,
      body: JSON.stringify({ sessionId }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      this.toast.show('Simulator Error', data.error || 'Failed.', 'danger');
      return;
    }
    this.toast.show('Simulated Webhook Verified', `TrxID: ${data.session?.verifiedTrxId}`, 'success');
    await this.loadOverview();
  }
}
