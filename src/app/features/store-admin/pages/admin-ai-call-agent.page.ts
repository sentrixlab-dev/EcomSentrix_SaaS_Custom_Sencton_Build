import { DatePipe, DecimalPipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AiCallAgentProfile,
  AiCallCampaign,
  AiCallCampaignStatus,
  AiCallCampaignTargetType,
  AiCallLog,
  AiCallMode,
} from '../../../core/models/saas.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import { AiCallAgentService, LiveCallContextInput } from '../services/ai-call-agent.service';
import { TenantAdminService } from '../services/tenant-admin.service';
import { AgentEditorModalComponent } from './ai-call-agent/agent-editor-modal.component';
import { CampaignModalComponent } from './ai-call-agent/campaign-modal.component';
import { DedicatedNumbersPanelComponent } from './ai-call-agent/dedicated-numbers-panel.component';
import { LiveCallDialerComponent } from './ai-call-agent/live-call-dialer.component';

type WorkspaceTab = 'dashboard' | 'agents' | 'history' | 'campaigns' | 'numbers';
type HistoryFilter = 'ALL' | 'RECORDED' | 'CONFIRMED' | 'FOLLOW_UP' | 'NOT_CONFIRMED' | 'CALLBACK';

function buildDashboardAreaCurve(
  values: number[],
  width = 76,
  height = 30,
): { line: string; area: string; endX: number; endY: number } {
  const safe = values.length >= 2 ? values : [0, 0, 0, 0, 0, 0, 0];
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
  selector: 'app-admin-ai-call-agent-page',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    RouterLink,
    DecimalPipe,
    DatePipe,
    LiveCallDialerComponent,
    AgentEditorModalComponent,
    CampaignModalComponent,
    DedicatedNumbersPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-3.5 text-xs">
      <!-- COMPACT TOP HEADER + TABS -->
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex items-center gap-3 min-w-0">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f37700] to-[#d95816] text-white shadow-xs">
            <mat-icon class="!text-[20px] !w-5 !h-5">phone_in_talk</mat-icon>
          </div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-baseline gap-2">
              <h1 class="text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                {{ i18n.bi('AI Call Agent', 'AI কল এজেন্ট') }}
              </h1>
              <span class="text-[11px] font-medium text-slate-500 dark:text-neutral-400 hidden sm:inline">
                · {{ i18n.bi('Human-like Bangla Voice AI for Order Confirmation', 'মানুষের মতো বাংলায় অর্ডার কনফার্মেশন ভয়েস AI') }}
              </span>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <!-- Compact Voice Wallet -->
          <div class="flex items-center gap-2.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-white dark:bg-[#141720] px-3 py-1.5">
            <div>
              <p class="text-[9.5px] font-medium text-slate-500 dark:text-neutral-400 leading-none">
                {{ i18n.bi('Voice Wallet', 'ভয়েস ব্যালেন্স') }}
              </p>
              <p class="mt-0.5 font-mono text-xs font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                {{ aiCall.remainingMinutesFormatted() }}
              </p>
            </div>
            <button
              type="button"
              (click)="packModalOpen.set(true)"
              class="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              {{ i18n.bi('Buy Minutes', 'মিনিট কিনুন') }}
            </button>
          </div>

          <button
            type="button"
            (click)="openCreateAgentModal()"
            class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
            <span>{{ i18n.bi('Add New Agent', 'নতুন এজেন্ট') }}</span>
          </button>
        </div>
      </div>

      <!-- Optional Preview Mode Unlock Notice (Only shown on Starter plans without ai_call_agent) -->
      @if (!isModuleUnlocked()) {
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-300/70 bg-amber-50/75 dark:border-amber-500/30 dark:bg-amber-500/10 px-3.5 py-2">
          <p class="text-[11px] font-medium text-amber-950 dark:text-amber-200">
            <strong>{{ i18n.bi('Preview Mode:', 'প্রিভিউ মোড:') }}</strong>
            {{ i18n.bi('Test live Bangla AI calls now. Unlock in Feature Hub for automated SIP dispatch.', 'এখনই লাইভ কল টেস্ট করুন। অটোমেটেড কলের জন্য ফিচার হাব থেকে আনলক করুন।') }}
          </p>
          <a
            routerLink="/admin/feature-hub"
            class="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-white px-3 py-1.5 text-[10.5px] font-bold text-white dark:text-slate-950 hover:opacity-90 shrink-0 whitespace-nowrap"
          >
            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">lock_open</mat-icon>
            <span>{{ i18n.bi('Unlock in Feature Hub', 'ফিচার হাবে আনলক করুন') }}</span>
          </a>
        </div>
      }

      <!-- 5-TAB SEGMENTED BAR -->
      <div class="flex items-center justify-between gap-3">
        <div class="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-1 overflow-x-auto max-w-full">
          @for (t of tabs; track t.id) {
            <button
              type="button"
              (click)="activeTab.set(t.id)"
              class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              [class]="
                activeTab() === t.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white'
              "
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">{{ t.icon }}</mat-icon>
              <span>{{ i18n.bi(t.labelEn, t.labelBn) }}</span>
            </button>
          }
        </div>
      </div>

      <!-- ================================================================= -->
      <!-- TAB 1: EXECUTIVE DASHBOARD (FIRST-LOOK FIT + REAL-TIME KPI CHARTS)-->
      <!-- ================================================================= -->
      @if (activeTab() === 'dashboard') {
        <!-- 5 REAL-TIME DATA-DRIVEN KPI CARDS -->
        <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
          <!-- Total Calls -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
              </div>
              <div class="min-w-0">
                <div class="flex items-baseline gap-1.5">
                  <p class="font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                    {{ kpiStats().totalCalls }}
                  </p>
                  <span class="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    +{{ kpiStats().todayCalls }} {{ i18n.bi('today', 'আজ') }}
                  </span>
                </div>
                <p class="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Total Calls', 'মোট কল') }}
                </p>
              </div>
            </div>
            <svg class="hidden sm:block h-8 w-[72px] shrink-0" viewBox="0 0 76 30" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="st-kpi-total" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.34" />
                  <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="kpiTrends().total.area" fill="url(#st-kpi-total)" />
              <path [attr.d]="kpiTrends().total.line" stroke="#3b82f6" stroke-width="1.9" stroke-linecap="round" />
              <circle [attr.cx]="kpiTrends().total.endX" [attr.cy]="kpiTrends().total.endY" r="2.6" fill="#3b82f6" />
            </svg>
          </div>

          <!-- Confirmed Orders -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">check</mat-icon>
              </div>
              <div class="min-w-0">
                <div class="flex items-baseline gap-1.5">
                  <p class="font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                    {{ kpiStats().confirmedCount }}
                  </p>
                  <span class="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {{ i18n.bi('Verified', 'ভেরিফাইড') }}
                  </span>
                </div>
                <p class="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Confirmed Orders', 'কনফার্ম অর্ডার') }}
                </p>
              </div>
            </div>
            <svg class="hidden sm:block h-8 w-[72px] shrink-0" viewBox="0 0 76 30" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="st-kpi-confirm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="0.34" />
                  <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="kpiTrends().confirmed.area" fill="url(#st-kpi-confirm)" />
              <path [attr.d]="kpiTrends().confirmed.line" stroke="#10b981" stroke-width="1.9" stroke-linecap="round" />
              <circle [attr.cx]="kpiTrends().confirmed.endX" [attr.cy]="kpiTrends().confirmed.endY" r="2.6" fill="#10b981" />
            </svg>
          </div>

          <!-- Follow-ups -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">swap_horiz</mat-icon>
              </div>
              <div class="min-w-0">
                <div class="flex items-baseline gap-1.5">
                  <p class="font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                    {{ kpiStats().followUpCount }}
                  </p>
                  <span class="text-[10px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                    {{ pendingRetryCount() }} {{ i18n.bi('retry', 'রিট্রাই') }}
                  </span>
                </div>
                <p class="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Follow-ups', 'ফলোআপ') }}
                </p>
              </div>
            </div>
            <svg class="hidden sm:block h-8 w-[72px] shrink-0" viewBox="0 0 76 30" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="st-kpi-follow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.34" />
                  <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="kpiTrends().followUp.area" fill="url(#st-kpi-follow)" />
              <path [attr.d]="kpiTrends().followUp.line" stroke="#f59e0b" stroke-width="1.9" stroke-linecap="round" />
              <circle [attr.cx]="kpiTrends().followUp.endX" [attr.cy]="kpiTrends().followUp.endY" r="2.6" fill="#f59e0b" />
            </svg>
          </div>

          <!-- Not Confirmed -->
          <div class="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </div>
              <div class="min-w-0">
                <div class="flex items-baseline gap-1.5">
                  <p class="font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                    {{ kpiStats().notConfirmedCount }}
                  </p>
                  <span class="text-[10px] font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                    {{ i18n.bi('Cancelled', 'বাতিল') }}
                  </span>
                </div>
                <p class="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Not Confirmed', 'কনফার্ম হয়নি') }}
                </p>
              </div>
            </div>
            <svg class="hidden sm:block h-8 w-[72px] shrink-0" viewBox="0 0 76 30" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="st-kpi-cancel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.30" />
                  <stop offset="100%" stop-color="#f43f5e" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="kpiTrends().cancelled.area" fill="url(#st-kpi-cancel)" />
              <path [attr.d]="kpiTrends().cancelled.line" stroke="#f43f5e" stroke-width="1.9" stroke-linecap="round" />
              <circle [attr.cx]="kpiTrends().cancelled.endX" [attr.cy]="kpiTrends().cancelled.endY" r="2.6" fill="#f43f5e" />
            </svg>
          </div>

          <!-- Success Rate (Live Radial Progress Ring) -->
          <div class="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] px-3.5 py-3 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">track_changes</mat-icon>
              </div>
              <div class="min-w-0">
                <p class="font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                  {{ kpiStats().successRate !== null ? kpiStats().successRate + '%' : '—' }}
                </p>
                <p class="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                  {{ i18n.bi('Success Rate', 'সাকসেস রেট') }}
                </p>
              </div>
            </div>
            <svg class="hidden sm:block h-9 w-9 shrink-0 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="3.2" class="text-slate-100 dark:text-white/10" />
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="#8b5cf6"
                stroke-width="3.2"
                stroke-linecap="round"
                [attr.stroke-dasharray]="kpiTrends().ringCircumference"
                [attr.stroke-dashoffset]="kpiTrends().ringDashOffset"
              />
            </svg>
          </div>
        </div>

        <!-- =============================================================== -->
        <!-- PAIRED 2-COLUMN WORKSPACE (FLUSH BOTTOM ALIGNMENT, ZERO VOID)   -->
        <!-- =============================================================== -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
          <!-- LEFT COLUMN (7/12): MY CALL AGENTS (flex-1) + QUICK ACTIONS FLUSH AT BOTTOM -->
          <div class="xl:col-span-7 flex flex-col gap-3.5">
            <!-- MY CALL AGENTS CARD -->
            <div class="flex-1 flex flex-col rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] p-4 space-y-3">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 class="text-sm font-bold text-slate-950 dark:text-white leading-tight">
                    {{ i18n.bi('My Call Agents', 'আমার কল এজেন্টসমূহ') }}
                    <span class="font-normal text-slate-400">({{ aiCall.agents().length }})</span>
                  </h2>
                  <p class="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {{ i18n.bi('Select an agent to test in the Live Call Simulator or customize.', 'যেকোনো এজেন্ট সিলেক্ট করে ডানপাশে লাইভ কল টেস্ট করুন।') }}
                  </p>
                </div>

                <div class="relative w-full sm:w-48">
                  <mat-icon class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 !text-[15px] !w-4 !h-4 text-slate-400">
                    search
                  </mat-icon>
                  <input
                    type="text"
                    [value]="agentSearch()"
                    (input)="agentSearch.set($any($event.target).value)"
                    [placeholder]="i18n.bi('Search agent...', 'এজেন্ট খুঁজুন...')"
                    class="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-[#0f1117] pl-8 pr-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-slate-400 focus:bg-white dark:focus:bg-[#0f1117] focus:outline-none"
                  />
                </div>
              </div>

              <!-- Agent Rows (Natural flex fill + internal scroll when > 5 agents) -->
              <div class="space-y-2 flex-1 min-h-[248px] max-h-[348px] overflow-y-auto pr-0.5">
                @for (agent of filteredAgents(); track agent.id) {
                  <div
                    role="button"
                    tabindex="0"
                    (click)="selectAgent(agent)"
                    (keydown.enter)="selectAgent(agent)"
                    (keydown.space)="selectAgent(agent); $event.preventDefault()"
                    class="group flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border px-3 py-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                    [class]="
                      selectedAgent()?.id === agent.id
                        ? 'border-amber-300 bg-amber-50/55 dark:border-amber-500/45 dark:bg-amber-500/10'
                        : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20'
                    "
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        [class]="agentToneBgClass(agent.accentTone)"
                      >
                        <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">{{ agentModeIcon(agent.mode) }}</mat-icon>
                      </div>
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <p class="text-xs font-bold text-slate-950 dark:text-white truncate">
                            {{ agent.name }}
                          </p>
                          @if (agent.isPrimary) {
                            <span class="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              · {{ i18n.bi('Primary', 'প্রাইমারি') }}
                            </span>
                          }
                        </div>
                        <p class="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                          {{ agent.description }}
                        </p>
                      </div>
                    </div>

                    <div class="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-10 sm:pl-0">
                      <button
                        type="button"
                        (click)="toggleAgentActive(agent, $event)"
                        class="inline-flex items-center gap-1 text-[10.5px] font-semibold whitespace-nowrap transition-opacity hover:opacity-80 cursor-pointer"
                        [class]="agent.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-neutral-500'"
                      >
                        <span class="h-1.5 w-1.5 rounded-full" [class]="agent.active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-neutral-600'"></span>
                        <span>{{ agent.active ? i18n.bi('Active', 'চালু') : i18n.bi('Off', 'বন্ধ') }}</span>
                      </button>

                      <div class="text-right min-w-[46px]">
                        <p class="font-mono text-xs font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                          {{ agentStatsMap().get(agent.id)?.callsToday ?? 0 }}
                        </p>
                        <p class="mt-0.5 text-[9.5px] text-slate-400">{{ i18n.bi('Today', 'আজ') }}</p>
                      </div>

                      <div class="text-right min-w-[42px]">
                        <p class="font-mono text-xs font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                          {{
                            agentStatsMap().get(agent.id)?.successRate !== null &&
                            agentStatsMap().get(agent.id)?.successRate !== undefined
                              ? agentStatsMap().get(agent.id)?.successRate + '%'
                              : '—'
                          }}
                        </p>
                        <p class="mt-0.5 text-[9.5px] text-slate-400">{{ i18n.bi('Success', 'সফল') }}</p>
                      </div>

                      <button
                        type="button"
                        (click)="openEditAgentModal(agent, $event)"
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                        [title]="i18n.bi('Configure Agent', 'এজেন্ট এডিট করুন')"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">more_vert</mat-icon>
                      </button>
                    </div>
                  </div>
                } @empty {
                  <div class="rounded-xl border border-dashed border-slate-200 dark:border-white/15 py-6 text-center text-slate-500">
                    {{ i18n.bi('No agents match your search.', 'কোনো এজেন্ট পাওয়া যায়নি।') }}
                  </div>
                }
              </div>
            </div>

            <!-- QUICK ACTIONS (ANCHORED FLUSH AT BOTTOM OF LEFT COLUMN) -->
            <div class="shrink-0 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-amber-500">bolt</mat-icon>
                  <h2 class="text-xs font-bold text-slate-950 dark:text-white">
                    {{ i18n.bi('Quick Actions', 'কুইক অ্যাকশন') }}
                  </h2>
                </div>
                <span class="text-[10.5px] text-slate-500 dark:text-neutral-400">
                  {{ i18n.bi('One-click AI call shortcuts', 'দ্রুত অ্যাকশন') }}
                </span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  (click)="openCreateAgentModal()"
                  class="group flex items-center gap-2.5 rounded-xl border border-slate-200/85 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2.5 text-left hover:border-slate-300 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100/80 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">add_circle_outline</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[11.5px] font-bold text-slate-900 dark:text-white truncate">
                      {{ i18n.bi('New Agent', 'নতুন এজেন্ট') }}
                    </p>
                    <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                      {{ i18n.bi('Voice persona', 'ভয়েস সেটআপ') }}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  (click)="campaignModalOpen.set(true)"
                  class="group flex items-center gap-2.5 rounded-xl border border-slate-200/85 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2.5 text-left hover:border-slate-300 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100/80 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">campaign</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[11.5px] font-bold text-slate-900 dark:text-white truncate">
                      {{ i18n.bi('Campaign', 'ক্যাম্পেইন') }}
                    </p>
                    <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                      {{ i18n.bi('Bulk order calls', 'বাল্ক কল') }}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  (click)="manualDialModalOpen.set(true)"
                  class="group flex items-center gap-2.5 rounded-xl border border-slate-200/85 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2.5 text-left hover:border-slate-300 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100/80 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">call</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[11.5px] font-bold text-slate-900 dark:text-white truncate">
                      {{ i18n.bi('Manual Call', 'ম্যানুয়াল কল') }}
                    </p>
                    <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                      {{ i18n.bi('Dial any number', 'কল দিন') }}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  (click)="activeTab.set('numbers')"
                  class="group flex items-center gap-2.5 rounded-xl border border-slate-200/85 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2.5 text-left hover:border-slate-300 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">dialer_sip</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[11.5px] font-bold text-slate-900 dark:text-white truncate">
                      {{ i18n.bi('096xx Line', '096xx নাম্বার') }}
                    </p>
                    <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                      {{ i18n.bi('Own brand ID', 'ব্র্যান্ড লাইন') }}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN (5/12): LIVE CALL SIMULATOR + RECENT CALLS & RECORDINGS -->
          <div class="xl:col-span-5 flex flex-col gap-3.5">
            <app-live-call-dialer
              class="block shrink-0"
              [activeAgent]="selectedAgent()"
              [targetContext]="activeSimulatorTarget()"
              [orders]="tenantAdmin.orders()"
              [incompleteOrders]="tenantAdmin.incompleteOrders()"
              [selectedOrderId]="selectedOrderId()"
              [selectedIncompleteId]="selectedIncompleteId()"
              (orderSelected)="onSelectOrder($event)"
              (incompleteSelected)="onSelectIncomplete($event)"
              (openManualDial)="manualDialModalOpen.set(true)"
              (simulateNoAnswer)="onSimulateNoAnswer()"
              (callError)="onDialerError($event)"
              (inspectRecording)="openCallInspector($event, true)"
            />

            <!-- BOUNDED INTERNAL-SCROLL RECENT CALLS & RECORDINGS -->
            <div class="flex-1 flex flex-col rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#141720] p-4 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-slate-600 dark:text-neutral-300">headset_mic</mat-icon>
                  <h2 class="text-xs font-bold text-slate-950 dark:text-white">
                    {{ i18n.bi('Recent Calls & Recordings', 'সাম্প্রতিক কল ও রেকর্ডিং') }}
                  </h2>
                </div>
                <button
                  type="button"
                  (click)="activeTab.set('history')"
                  class="text-[10.5px] font-semibold text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white hover:underline whitespace-nowrap cursor-pointer"
                >
                  {{ i18n.bi('View All →', 'সব দেখুন →') }}
                </button>
              </div>

              @if (recentCallLogs().length > 0) {
                <div class="flex-1 divide-y divide-slate-100 dark:divide-white/8 min-h-[130px] max-h-[168px] overflow-y-auto pr-1">
                  @for (log of recentCallLogs(); track log.id; let idx = $index) {
                    <div
                      class="flex w-full items-center justify-between gap-2 py-2 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] rounded-lg px-1.5 -mx-1.5 transition-colors"
                    >
                      <button
                        type="button"
                        (click)="openCallInspector(log, false)"
                        class="flex flex-1 items-center gap-2.5 min-w-0 text-left cursor-pointer"
                      >
                        <div
                          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                          [class]="recentCallIconBoxClass(idx)"
                        >
                          <mat-icon class="!text-[15px] !w-4 !h-4">{{ outcomeIcon(log) }}</mat-icon>
                        </div>
                        <div class="min-w-0">
                          <p class="font-mono text-[11.5px] font-bold text-slate-900 dark:text-white truncate tabular-nums leading-tight">
                            {{ formatBdPhone(log.customerPhone) }}
                          </p>
                          <p class="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                            {{ log.customerName }} · {{ log.agentName || modeLabel(log.mode) }}
                          </p>
                        </div>
                      </button>

                      <div class="flex items-center gap-1.5 shrink-0">
                        @if (log.hasRecording) {
                          <button
                            type="button"
                            (click)="toggleInlineRecordingPlay(log, $event)"
                            class="inline-flex h-6 w-6 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 transition-colors cursor-pointer"
                            [title]="
                              activePlayingLogId() === log.id && isAudioPlaying()
                                ? i18n.bi('Pause Recording', 'পজ করুন')
                                : i18n.bi('Play Call Recording Proof', 'কল রেকর্ডিং শুনুন')
                            "
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">
                              {{
                                aiCall.loadingRecordingLogId() === log.id
                                  ? 'hourglass_top'
                                  : activePlayingLogId() === log.id && isAudioPlaying()
                                    ? 'pause'
                                    : 'play_arrow'
                              }}
                            </mat-icon>
                          </button>
                        }
                        <span class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap" [class]="outcomeBadgeClass(log)">
                          {{ outcomeDisplayLabel(log) }}
                        </span>
                        <span class="font-mono text-[9.5px] text-slate-400 tabular-nums whitespace-nowrap">
                          {{ log.createdAt | date: 'shortTime' }}
                        </span>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <div class="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-white/15 px-4 py-5 text-center space-y-1">
                  <p class="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                    {{ i18n.bi('No calls recorded yet', 'এখনো কোনো কল রেকর্ড হয়নি') }}
                  </p>
                  <p class="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {{ i18n.bi('Press the green call button above to test a live Bangla AI call.', 'উপরের সবুজ কল বাটন চেপে প্রথম লাইভ বাংলা AI কল টেস্ট করুন।') }}
                  </p>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ================================================================= -->
      <!-- TAB 2: AGENTS MANAGEMENT STUDIO                                   -->
      <!-- ================================================================= -->
      @if (activeTab() === 'agents') {
        <div class="space-y-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                {{ i18n.bi('AI Voice Agents Directory', 'AI ভয়েস এজেন্ট ডিরেক্টরি') }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-neutral-400">
                {{ i18n.bi('Create specialized agents with custom Bangla voices, scripts, and discount limits.', 'প্রতিটি কাজের জন্য আলাদা ভয়েস, বাংলা স্ক্রিপ্ট ও ডিসকাউন্ট লিমিটসহ এজেন্ট তৈরি করুন।') }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 p-1">
                @for (f of ['ALL', 'ACTIVE', 'INACTIVE']; track f) {
                  <button
                    type="button"
                    (click)="agentStatusFilter.set($any(f))"
                    class="rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors"
                    [class]="
                      agentStatusFilter() === f
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-neutral-300'
                    "
                  >
                    {{ f === 'ALL' ? i18n.bi('All', 'সব') : f === 'ACTIVE' ? i18n.bi('Active', 'চালু') : i18n.bi('Inactive', 'বন্ধ') }}
                  </button>
                }
              </div>
              <button
                type="button"
                (click)="storeFaqModalOpen.set(true)"
                class="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10 whitespace-nowrap"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">menu_book</mat-icon>
                <span>{{ i18n.bi('Store FAQ', 'স্টোর FAQ') }}</span>
              </button>
              <button
                type="button"
                (click)="openCreateAgentModal()"
                class="inline-flex items-center gap-1 rounded-xl bg-[#f37700] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#dc6b00] whitespace-nowrap"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                <span>{{ i18n.bi('New Agent', 'নতুন এজেন্ট') }}</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            @for (agent of agentsTabList(); track agent.id) {
              <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-5 flex flex-col justify-between gap-4">
                <div class="space-y-3">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                        [class]="agentToneBgClass(agent.accentTone)"
                      >
                        <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">{{ agentModeIcon(agent.mode) }}</mat-icon>
                      </div>
                      <div class="min-w-0">
                        <div class="flex items-center gap-2">
                          <h3 class="text-sm font-bold text-slate-950 dark:text-white truncate">{{ agent.name }}</h3>
                          @if (agent.isPrimary) {
                            <span class="text-[10px] font-semibold text-amber-700 dark:text-amber-300">· Primary</span>
                          }
                        </div>
                        <p class="text-[11px] text-slate-500 dark:text-neutral-400">
                          {{ agent.personaName }} · {{ agent.voiceName }} · {{ agent.voiceTier === 'ULTRA_HUMAN_LIVE' ? 'Ultra-Human Live' : 'Smart Low-Cost' }}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      (click)="toggleAgentActive(agent, $event)"
                      class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                      [class]="
                        agent.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-neutral-400'
                      "
                    >
                      {{ agent.active ? i18n.bi('Active', 'চালু') : i18n.bi('Inactive', 'বন্ধ') }}
                    </button>
                  </div>

                  <p class="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                    {{ agent.description }}
                  </p>

                  <div class="grid grid-cols-3 gap-2 border-t border-b border-slate-100 dark:border-white/8 py-2.5 text-center">
                    <div>
                      <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                        {{ agentStatsMap().get(agent.id)?.callsToday ?? 0 }}
                      </p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Calls Today', 'আজকের কল') }}</p>
                    </div>
                    <div>
                      <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                        {{ agentStatsMap().get(agent.id)?.totalCalls ?? 0 }}
                      </p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Total Calls', 'মোট কল') }}</p>
                    </div>
                    <div>
                      <p class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                        {{
                          agentStatsMap().get(agent.id)?.successRate !== null &&
                          agentStatsMap().get(agent.id)?.successRate !== undefined
                            ? agentStatsMap().get(agent.id)?.successRate + '%'
                            : '—'
                        }}
                      </p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Success Rate', 'সাকসেস রেট') }}</p>
                    </div>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      (click)="testAgentOnDashboard(agent)"
                      class="inline-flex items-center gap-1 rounded-xl bg-slate-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950 hover:opacity-90"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                      <span>{{ i18n.bi('Test Voice Call', 'ভয়েস কল টেস্ট') }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="openEditAgentModal(agent, $event)"
                      class="rounded-xl border border-slate-200 dark:border-white/15 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
                    >
                      {{ i18n.bi('Edit Script & Voice', 'এডিট করুন') }}
                    </button>
                  </div>

                  @if (aiCall.agents().length > 1) {
                    <button
                      type="button"
                      (click)="onDeleteAgent(agent)"
                      class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                      [title]="i18n.bi('Delete Agent', 'ডিলিট করুন')"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">delete_outline</mat-icon>
                    </button>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ================================================================= -->
      <!-- TAB 3: CALL HISTORY & ANALYTICS REPORTS                           -->
      <!-- ================================================================= -->
      @if (activeTab() === 'history') {
        <div class="space-y-4">
          <!-- Report Summary Bar -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4">
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Total Talk Duration', 'মোট কথোপকথনের সময়') }}</p>
              <p class="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {{ totalTalkMinutesFormatted() }}
              </p>
            </div>
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4">
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Confirmed + Recovered', 'কনফার্ম + রিকভার্ড') }}</p>
              <p class="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {{ kpiStats().confirmedCount }}
              </p>
            </div>
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4">
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Scheduled Retries', 'শিডিউলড রিট্রাই') }}</p>
              <div class="mt-1 flex items-center justify-between gap-2">
                <p class="font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {{ pendingRetryCount() }}
                </p>
                @if (pendingRetryCount() > 0) {
                  <button
                    type="button"
                    (click)="aiCall.processScheduledRetries(true)"
                    class="rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
                  >
                    {{ i18n.bi('Process Now', 'এখন চালান') }}
                  </button>
                }
              </div>
            </div>
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4">
              <p class="text-[11px] text-slate-500 dark:text-neutral-400">{{ i18n.bi('Recorded Audio Proofs', 'অডিও কল রেকর্ডিং প্রুফ') }}</p>
              <p class="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                {{ recordedCallsCount() }}
              </p>
            </div>
          </div>

          <!-- Search + Filter Bar -->
          <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 overflow-hidden">
            <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-slate-200 dark:border-white/10 p-4">
              <div class="flex flex-wrap items-center gap-1.5">
                @for (f of historyFilters; track f.id) {
                  <button
                    type="button"
                    (click)="historyFilter.set(f.id)"
                    class="rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
                    [class]="
                      historyFilter() === f.id
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-white/10'
                    "
                  >
                    {{ i18n.bi(f.en, f.bn) }}
                  </button>
                }
              </div>

              <div class="relative w-full md:w-64">
                <mat-icon class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[16px] !w-4 !h-4 text-slate-400">
                  search
                </mat-icon>
                <input
                  type="text"
                  [value]="historySearch()"
                  (input)="historySearch.set($any($event.target).value)"
                  [placeholder]="i18n.bi('Search phone, customer, order...', 'নাম্বার বা অর্ডার খুঁজুন...')"
                  class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-neutral-950 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#032679] focus:outline-none"
                />
              </div>
            </div>

            <!-- Table -->
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    <th class="px-4 py-3">{{ i18n.bi('Customer & Phone', 'কাস্টমার ও নাম্বার') }}</th>
                    <th class="px-4 py-3">{{ i18n.bi('Agent & Engine', 'এজেন্ট ও ইঞ্জিন') }}</th>
                    <th class="px-4 py-3">{{ i18n.bi('Outcome', 'ফলাফল') }}</th>
                    <th class="px-4 py-3">{{ i18n.bi('Summary / Retry', 'সারাংশ / রিট্রাই') }}</th>
                    <th class="px-4 py-3 text-right">{{ i18n.bi('Duration', 'সময়কাল') }}</th>
                    <th class="px-4 py-3 text-right">{{ i18n.bi('Time', 'সময়') }}</th>
                    <th class="px-4 py-3 text-right">{{ i18n.bi('Recording & Proof', 'রেকর্ডিং ও প্রুফ') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/8">
                  @for (log of filteredHistoryLogs(); track log.id) {
                    <tr class="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors">
                      <td class="px-4 py-3">
                        <p class="font-semibold text-slate-900 dark:text-white">{{ log.customerName }}</p>
                        <p class="font-mono text-[11px] text-slate-500 tabular-nums">
                          {{ formatBdPhone(log.customerPhone) }}
                          @if (log.orderNumber) {
                            · {{ log.orderNumber }}
                          }
                        </p>
                      </td>
                      <td class="px-4 py-3">
                        <p class="font-medium text-slate-800 dark:text-neutral-200">
                          {{ log.agentName || modeLabel(log.mode) }}
                        </p>
                        <p class="text-[10px] text-slate-500">
                          {{ log.voiceName }} · {{ log.voiceTier === 'ULTRA_HUMAN_LIVE' ? 'Live Audio' : 'Smart TTS' }}
                        </p>
                      </td>
                      <td class="px-4 py-3">
                        <span class="text-xs font-semibold" [class]="outcomeTextClass(log)">
                          {{ outcomeDisplayLabel(log) }}
                        </span>
                      </td>
                      <td class="px-4 py-3 max-w-xs">
                        <p class="text-[11px] text-slate-600 dark:text-neutral-300 truncate">{{ log.summary }}</p>
                        @if (log.nextRetryLabel && log.status === 'SCHEDULED_RETRY') {
                          <p class="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            {{ log.nextRetryLabel }}
                          </p>
                        }
                      </td>
                      <td class="px-4 py-3 text-right font-mono text-xs text-slate-700 dark:text-neutral-200 tabular-nums">
                        {{ log.durationSeconds }}s
                      </td>
                      <td class="px-4 py-3 text-right font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                        {{ log.createdAt | date: 'MMM d, h:mm a' }}
                      </td>
                      <td class="px-4 py-3 text-right">
                        <div class="inline-flex items-center justify-end gap-1.5">
                          @if (log.hasRecording) {
                            <button
                              type="button"
                              (click)="toggleInlineRecordingPlay(log, $event)"
                              class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 whitespace-nowrap transition-colors"
                              [title]="i18n.bi('Play recorded call audio', 'কল রেকর্ডিং শুনুন')"
                            >
                              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">
                                {{
                                  aiCall.loadingRecordingLogId() === log.id
                                    ? 'hourglass_top'
                                    : activePlayingLogId() === log.id && isAudioPlaying()
                                      ? 'pause'
                                      : 'play_arrow'
                                }}
                              </mat-icon>
                              <span>
                                {{
                                  activePlayingLogId() === log.id && isAudioPlaying()
                                    ? i18n.bi('Pause', 'পজ')
                                    : i18n.bi('Play', 'শুনুন')
                                }}
                              </span>
                            </button>
                            <button
                              type="button"
                              (click)="aiCall.downloadCallRecording(log)"
                              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/15 text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              [title]="i18n.bi('Download Recording Proof', 'রেকর্ডিং ডাউনলোড করুন')"
                            >
                              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">download</mat-icon>
                            </button>
                          }
                          <button
                            type="button"
                            (click)="openCallInspector(log, false)"
                            class="rounded-lg border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap"
                          >
                            {{ i18n.bi('Proof', 'বিস্তারিত') }}
                          </button>
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="7" class="px-4 py-10 text-center text-slate-500">
                        {{ i18n.bi('No call records match the current filter.', 'এই ফিল্টারে কোনো কল রেকর্ড পাওয়া যায়নি।') }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- ================================================================= -->
      <!-- TAB 4: BULK VOICE CAMPAIGNS                                       -->
      <!-- ================================================================= -->
      @if (activeTab() === 'campaigns') {
        <div class="space-y-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                {{ i18n.bi('Bulk AI Voice Campaigns', 'বাল্ক AI ভয়েস ক্যাম্পেইন') }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-neutral-400">
                {{
                  i18n.bi(
                    'Batch-call pending COD orders, abandoned checkouts, or repeat buyers and track live confirmation progress.',
                    'পেন্ডিং অর্ডার, অসম্পূর্ণ কার্ট বা রিপিট কাস্টমারদের ব্যাচ কল পরিচালনা করুন এবং লাইভ প্রগ্রেস দেখুন।'
                  )
                }}
              </p>
            </div>
            <button
              type="button"
              (click)="campaignModalOpen.set(true)"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#f37700] px-4 py-2 text-xs font-semibold text-white hover:bg-[#dc6b00] whitespace-nowrap"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
              <span>{{ i18n.bi('Create Campaign', 'নতুন ক্যাম্পেইন') }}</span>
            </button>
          </div>

          <!-- Store Audience Availability Strip -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4 flex items-center justify-between">
              <div>
                <p class="text-[11px] text-slate-500">{{ i18n.bi('Pending COD Orders Queue', 'পেন্ডিং COD অর্ডার') }}</p>
                <p class="mt-0.5 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                  {{ pendingCodOrders().length }}
                </p>
              </div>
              <mat-icon class="text-blue-500">inventory_2</mat-icon>
            </div>
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4 flex items-center justify-between">
              <div>
                <p class="text-[11px] text-slate-500">{{ i18n.bi('Abandoned Cart Leads', 'অসম্পূর্ণ কার্ট লিড') }}</p>
                <p class="mt-0.5 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                  {{ tenantAdmin.incompleteOrders().length }}
                </p>
              </div>
              <mat-icon class="text-violet-500">remove_shopping_cart</mat-icon>
            </div>
            <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-4 flex items-center justify-between">
              <div>
                <p class="text-[11px] text-slate-500">{{ i18n.bi('Delivered Buyers (Re-order)', 'ডেলিভারড কাস্টমার (রি-অর্ডার)') }}</p>
                <p class="mt-0.5 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                  {{ deliveredOrders().length }}
                </p>
              </div>
              <mat-icon class="text-emerald-500">autorenew</mat-icon>
            </div>
          </div>

          @if (aiCall.campaigns().length > 0) {
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              @for (camp of aiCall.campaigns(); track camp.id) {
                <div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-neutral-900 p-5 space-y-4">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <h3 class="text-sm font-bold text-slate-950 dark:text-white truncate">{{ camp.name }}</h3>
                      <p class="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                        {{ camp.agentName }} · {{ campaignTargetLabel(camp.targetType) }} · {{ camp.scheduledLabel || 'Immediate' }}
                      </p>
                    </div>
                    <span
                      class="text-[11px] font-semibold shrink-0"
                      [class]="
                        camp.status === 'ACTIVE'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : camp.status === 'COMPLETED'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-amber-600 dark:text-amber-400'
                      "
                    >
                      {{ camp.status }}
                    </span>
                  </div>

                  <!-- Progress Bar -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between text-[11px]">
                      <span class="text-slate-500">{{ i18n.bi('Progress', 'অগ্রগতি') }}</span>
                      <span class="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {{ camp.completedCalls }} / {{ camp.totalTargets }}
                      </span>
                    </div>
                    <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        class="h-full rounded-full bg-gradient-to-r from-[#032679] to-[#f37700] transition-all"
                        [style.width.%]="campaignProgressPercent(camp)"
                      ></div>
                    </div>
                  </div>

                  <div class="grid grid-cols-3 gap-2 text-center border-t border-b border-slate-100 dark:border-white/8 py-2.5">
                    <div>
                      <p class="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{{ camp.confirmedCount }}</p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Confirmed', 'কনফার্ম') }}</p>
                    </div>
                    <div>
                      <p class="font-mono text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">{{ camp.followUpCount }}</p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Follow-up', 'ফলোআপ') }}</p>
                    </div>
                    <div>
                      <p class="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">{{ camp.notConfirmedCount }}</p>
                      <p class="text-[10px] text-slate-500">{{ i18n.bi('Not Confirmed', 'বাতিল') }}</p>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        (click)="callNextCampaignTarget(camp)"
                        class="inline-flex items-center gap-1 rounded-xl bg-slate-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950 hover:opacity-90"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                        <span>{{ i18n.bi('Call Next Target Live', 'পরবর্তী কল চালান') }}</span>
                      </button>

                      @if (camp.status === 'ACTIVE') {
                        <button
                          type="button"
                          (click)="aiCall.updateCampaignStatus(camp.id, 'PAUSED')"
                          class="rounded-xl border border-slate-200 dark:border-white/15 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
                        >
                          {{ i18n.bi('Pause', 'পজ করুন') }}
                        </button>
                      } @else if (camp.status !== 'COMPLETED') {
                        <button
                          type="button"
                          (click)="aiCall.updateCampaignStatus(camp.id, 'ACTIVE')"
                          class="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          {{ i18n.bi('Resume', 'চালু করুন') }}
                        </button>
                      }
                    </div>

                    <button
                      type="button"
                      (click)="aiCall.deleteCampaign(camp.id)"
                      class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">delete_outline</mat-icon>
                    </button>
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="rounded-2xl border border-dashed border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 p-10 text-center space-y-3">
              <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                <mat-icon class="!text-[24px] !w-6 !h-6">campaign</mat-icon>
              </div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                {{ i18n.bi('No Voice Campaigns Yet', 'এখনো কোনো ভয়েস ক্যাম্পেইন তৈরি হয়নি') }}
              </h3>
              <p class="mx-auto max-w-md text-xs text-slate-500 dark:text-neutral-400">
                {{ i18n.bi('Create your first bulk campaign to automatically dial pending COD orders or recover abandoned carts.', 'আপনার পেন্ডিং অর্ডার কনফার্ম বা ইনকমপ্লিট কার্ট রিকভার করতে প্রথম ক্যাম্পেইন চালু করুন।') }}
              </p>
              <button
                type="button"
                (click)="campaignModalOpen.set(true)"
                class="inline-flex items-center gap-1.5 rounded-xl bg-[#f37700] px-4 py-2 text-xs font-semibold text-white hover:bg-[#dc6b00]"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                <span>{{ i18n.bi('Create First Campaign', 'প্রথম ক্যাম্পেইন তৈরি করুন') }}</span>
              </button>
            </div>
          }
        </div>
      }

      <!-- ================================================================= -->
      <!-- TAB 5: DEDICATED 096xx NUMBERS MARKETPLACE & BTRC KYC FLOW        -->
      <!-- ================================================================= -->
      @if (activeTab() === 'numbers') {
        <app-dedicated-numbers-panel (testInboundCallback)="onTestInboundCallback()" />
      }

      <!-- ================================================================= -->
      <!-- MODALS                                                            -->
      <!-- ================================================================= -->
      @if (agentModalOpen()) {
        <app-agent-editor-modal
          [editingAgent]="editingAgent()"
          (saved)="onSaveAgent($event)"
          (closed)="agentModalOpen.set(false)"
        />
      }

      @if (campaignModalOpen()) {
        <app-campaign-modal
          [agents]="aiCall.agents()"
          [pendingOrdersCount]="pendingCodOrders().length"
          [incompleteCartsCount]="tenantAdmin.incompleteOrders().length"
          [deliveredOrdersCount]="deliveredOrders().length"
          (created)="onCreateCampaign($event)"
          (closed)="campaignModalOpen.set(false)"
        />
      }

      <!-- LIGHTWEIGHT STORE FAQ KNOWLEDGE MODAL (NON-TECHNICAL) -->
      @if (storeFaqModalOpen()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div class="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
            <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-4">
              <div>
                <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Store Delivery & Return FAQ', 'স্টোরের ডেলিভারি ও রিটার্ন FAQ') }}
                </h3>
                <p class="text-[11px] text-slate-500">
                  {{ i18n.bi('Your AI Call Agents use this knowledge to answer customer questions accurately.', 'কাস্টমারের প্রশ্নের সঠিক উত্তর দিতে আপনার সব AI এজেন্ট এই তথ্য ব্যবহার করবে।') }}
                </p>
              </div>
              <button
                type="button"
                (click)="storeFaqModalOpen.set(false)"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <form [formGroup]="faqForm" (ngSubmit)="saveStoreFaq()" class="p-5 space-y-4">
              <textarea
                rows="5"
                formControlName="storeFaqNotes"
                placeholder="e.g. Dhaka delivery 70 Tk (24-48h), outside Dhaka 130 Tk (2-4 days). 7-day easy size exchange."
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-xs text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
              ></textarea>
              <div class="flex items-center justify-end gap-2">
                <button
                  type="button"
                  (click)="storeFaqModalOpen.set(false)"
                  class="rounded-xl border border-slate-200 dark:border-white/15 px-4 py-2 font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
                >
                  {{ i18n.bi('Cancel', 'বাতিল') }}
                </button>
                <button
                  type="submit"
                  [disabled]="aiCall.savingConfig()"
                  class="rounded-xl bg-[#032679] px-5 py-2 font-semibold text-white hover:opacity-95 disabled:opacity-50"
                >
                  {{ aiCall.savingConfig() ? i18n.bi('Saving...', 'সেভ হচ্ছে...') : i18n.bi('Save FAQ', 'সেভ করুন') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- MANUAL "CALL A NUMBER" DIALER MODAL -->
      @if (manualDialModalOpen()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div class="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
            <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-4">
              <div>
                <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Call a Number', 'যেকোনো নাম্বারে AI কল করুন') }}
                </h3>
                <p class="text-[11px] text-slate-500">
                  {{ i18n.bi('Enter customer details to launch a direct live call or virtual incoming ring.', 'কাস্টমারের তথ্য দিয়ে সরাসরি লাইভ কল বা ভার্চুয়াল রিং শুরু করুন।') }}
                </p>
              </div>
              <button
                type="button"
                (click)="manualDialModalOpen.set(false)"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <form [formGroup]="manualDialForm" class="p-5 space-y-3.5 text-xs">
              <div class="grid grid-cols-2 gap-3">
                <label class="block space-y-1">
                  <span class="font-semibold text-slate-700 dark:text-neutral-300">{{ i18n.bi('Customer Name', 'কাস্টমারের নাম') }}</span>
                  <input type="text" formControlName="customerName" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2" />
                </label>
                <label class="block space-y-1">
                  <span class="font-semibold text-slate-700 dark:text-neutral-300">{{ i18n.bi('Phone Number', 'মোবাইল নাম্বার') }}</span>
                  <input type="text" formControlName="customerPhone" placeholder="01711223344" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono" />
                </label>
              </div>

              <div class="grid grid-cols-3 gap-3">
                <label class="col-span-2 block space-y-1">
                  <span class="font-semibold text-slate-700 dark:text-neutral-300">{{ i18n.bi('Product / Context', 'প্রোডাক্ট / বিবরণ') }}</span>
                  <input type="text" formControlName="itemsSummary" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2" />
                </label>
                <label class="block space-y-1">
                  <span class="font-semibold text-slate-700 dark:text-neutral-300">{{ i18n.bi('Total (৳)', 'মোট (৳)') }}</span>
                  <input type="number" formControlName="grandTotal" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2 font-mono tabular-nums" />
                </label>
              </div>

              <label class="block space-y-1">
                <span class="font-semibold text-slate-700 dark:text-neutral-300">{{ i18n.bi('Delivery Address', 'ডেলিভারি ঠিকানা') }}</span>
                <input type="text" formControlName="customerAddress" class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2" />
              </label>

              <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
                <button
                  type="button"
                  (click)="launchManualDial(true)"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 px-3.5 py-2 font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/10"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">ring_volume</mat-icon>
                  <span>{{ i18n.bi('Virtual Ring Test', 'ইনকামিং রিং') }}</span>
                </button>
                <button
                  type="button"
                  (click)="launchManualDial(false)"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">call</mat-icon>
                  <span>{{ i18n.bi('Call Now Live', 'এখনই কল করুন') }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- BUY VOICE MINUTE PACKS MODAL -->
      @if (packModalOpen()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div class="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
            <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-4">
              <div>
                <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                  {{ i18n.bi('Top Up AI Voice Minutes', 'AI ভয়েস মিনিট টপ-আপ') }}
                </h3>
                <p class="text-[11px] text-slate-500">
                  {{ i18n.bi('Current Wallet Balance:', 'বর্তমান ব্যালেন্স:') }}
                  <span class="font-mono font-bold text-slate-900 dark:text-white">{{ aiCall.remainingMinutesFormatted() }}</span>
                </p>
              </div>
              <button
                type="button"
                (click)="packModalOpen.set(false)"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <div class="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              @for (pack of aiCall.packs(); track pack.id) {
                <div
                  class="rounded-xl border p-4 flex flex-col justify-between gap-3"
                  [class]="
                    pack.popular
                      ? 'border-[#f37700] bg-amber-50/40 dark:bg-amber-500/10'
                      : 'border-slate-200 dark:border-white/12'
                  "
                >
                  <div>
                    <p class="font-bold text-slate-950 dark:text-white">{{ i18n.bi(pack.name, pack.nameBn) }}</p>
                    <p class="mt-1 font-mono text-xl font-bold text-slate-950 dark:text-white tabular-nums">
                      ৳{{ pack.priceBdt | number }}
                    </p>
                    <p class="text-[10px] text-slate-500">{{ pack.minutes }} {{ i18n.bi('mins', 'মিনিট') }}</p>
                  </div>
                  <button
                    type="button"
                    (click)="buyPack(pack.id)"
                    class="w-full rounded-lg bg-[#032679] py-2 text-[11px] font-semibold text-white hover:opacity-95"
                  >
                    {{ i18n.bi('Activate', 'চালু করুন') }}
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- CALL RECORDING PROOF & TRANSCRIPT INSPECTOR MODAL -->
      @if (inspectingLog(); as log) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div class="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
            <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-4">
              <div class="min-w-0">
                <h3 class="text-sm font-bold text-slate-950 dark:text-white truncate">
                  {{ log.customerName }} · <span class="font-mono">{{ formatBdPhone(log.customerPhone) }}</span>
                </h3>
                <p class="text-[11px] text-slate-500">
                  {{ log.agentName || modeLabel(log.mode) }} · {{ outcomeDisplayLabel(log) }} · {{ log.durationSeconds }}s
                  @if (log.orderNumber) {
                    · {{ log.orderNumber }}
                  }
                </p>
              </div>
              <button
                type="button"
                (click)="closeCallInspector()"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-3.5">
              <!-- AUDIO CALL RECORDING PROOF PLAYER -->
              @if (log.hasRecording) {
                <div class="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70 dark:from-emerald-950/50 dark:via-neutral-900 dark:to-teal-950/40 p-4 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">graphic_eq</mat-icon>
                      </div>
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-slate-950 dark:text-white truncate">
                          {{ i18n.bi('Call Recording Audio Proof', 'লাইভ কল রেকর্ডিং প্রুফ') }}
                        </p>
                        <p class="text-[10px] text-slate-600 dark:text-neutral-300 truncate">
                          {{ i18n.bi('Both Customer & AI voices recorded automatically', 'কাস্টমার ও AI এজেন্ট—দুই পক্ষের কথোপকথন রেকর্ড আছে') }}
                        </p>
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        (click)="cyclePlaybackSpeed()"
                        class="rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 px-2 py-1 font-mono text-[10px] font-bold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
                        [title]="i18n.bi('Change playback speed', 'প্লেব্যাক স্পিড পরিবর্তন করুন')"
                      >
                        {{ playbackRate() }}x
                      </button>
                      <button
                        type="button"
                        (click)="aiCall.downloadCallRecording(log)"
                        class="inline-flex items-center gap-1 rounded-lg bg-slate-950 dark:bg-white px-2.5 py-1 text-[10px] font-semibold text-white dark:text-slate-950 hover:opacity-90 whitespace-nowrap"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">download</mat-icon>
                        <span>{{ i18n.bi('Download Proof', 'ডাউনলোড') }}</span>
                      </button>
                    </div>
                  </div>

                  <!-- Player Transport Bar -->
                  <div class="flex items-center gap-3">
                    <button
                      type="button"
                      (click)="toggleInlineRecordingPlay(log)"
                      class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs hover:bg-emerald-500 transition-colors"
                      [title]="
                        activePlayingLogId() === log.id && isAudioPlaying()
                          ? i18n.bi('Pause', 'পজ করুন')
                          : i18n.bi('Play Recording', 'রেকর্ডিং শুনুন')
                      "
                    >
                      <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">
                        {{
                          aiCall.loadingRecordingLogId() === log.id
                            ? 'hourglass_top'
                            : activePlayingLogId() === log.id && isAudioPlaying()
                              ? 'pause'
                              : 'play_arrow'
                        }}
                      </mat-icon>
                    </button>

                    <div class="flex-1 min-w-0 space-y-1">
                      <input
                        type="range"
                        min="0"
                        [max]="activePlayingLogId() === log.id && audioDuration() > 0 ? audioDuration() : (log.recordingDurationSeconds || log.durationSeconds || 1)"
                        step="0.1"
                        [value]="activePlayingLogId() === log.id ? audioCurrentTime() : 0"
                        (input)="onSeekRecording(log, $any($event.target).value)"
                        class="w-full h-1.5 accent-emerald-600 cursor-pointer"
                      />
                      <div class="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-neutral-400 tabular-nums">
                        <span>
                          {{ formatSecondsMmSs(activePlayingLogId() === log.id ? audioCurrentTime() : 0) }}
                          /
                          {{
                            formatSecondsMmSs(
                              activePlayingLogId() === log.id && audioDuration() > 0
                                ? audioDuration()
                                : (log.recordingDurationSeconds || log.durationSeconds || 0)
                            )
                          }}
                        </span>
                        <span>
                          {{ formatAudioMeta(log) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              } @else {
                <div class="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-slate-500 dark:text-neutral-400">
                  <mat-icon class="!text-[16px] !w-4 !h-4 shrink-0 text-slate-400">mic_off</mat-icon>
                  <span>
                    {{
                      i18n.bi(
                        'No audio file stored for this older/unanswered call. All new Live & Azure calls automatically save full audio recordings.',
                        'এই পুরোনো বা আন-অ্যান্সার্ড কলের অডিও ফাইল নেই। এখন থেকে প্রতিটি নতুন লাইভ ও আজহার কলের অডিও অটো রেকর্ড হয়ে এখানে সেভ থাকবে।'
                      )
                    }}
                  </span>
                </div>
              }

              <p class="rounded-xl bg-slate-50 dark:bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-700 dark:text-neutral-200">
                <span class="font-semibold">{{ i18n.bi('Summary:', 'সারাংশ:') }}</span> {{ log.summary }}
              </p>

              @for (line of log.transcript; track $index) {
                @if (line.role === 'SYSTEM') {
                  <p class="text-center text-[10px] text-slate-400 py-1">{{ line.text }}</p>
                } @else if (line.role === 'AI') {
                  <div class="flex justify-start">
                    <div class="max-w-[85%] rounded-xl rounded-tl-sm bg-slate-100 dark:bg-white/10 px-3.5 py-2 text-xs text-slate-900 dark:text-white">
                      <span class="block text-[9px] font-semibold text-blue-600 dark:text-blue-300 mb-0.5">AI Agent</span>
                      {{ line.text }}
                    </div>
                  </div>
                } @else {
                  <div class="flex justify-end">
                    <div class="max-w-[85%] rounded-xl rounded-tr-sm bg-[#032679] px-3.5 py-2 text-xs text-white">
                      <span class="block text-[9px] font-semibold text-blue-200 mb-0.5">{{ log.customerName }}</span>
                      {{ line.text }}
                    </div>
                  </div>
                }
              } @empty {
                <p class="py-6 text-center text-xs text-slate-400">
                  {{ i18n.bi('No spoken transcript lines stored for this call.', 'এই কলের কোনো ট্রান্সক্রিপ্ট নেই।') }}
                </p>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminAiCallAgentPage implements OnDestroy {
  readonly aiCall = inject(AiCallAgentService);
  readonly tenantAdmin = inject(TenantAdminService);
  readonly saas = inject(SaasStoreService);
  readonly i18n = inject(AdminI18nService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly dialerRef = viewChild(LiveCallDialerComponent);

  readonly activeTab = signal<WorkspaceTab>('dashboard');
  readonly agentSearch = signal<string>('');
  readonly agentStatusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  readonly historyFilter = signal<HistoryFilter>('ALL');
  readonly historySearch = signal<string>('');

  readonly selectedAgentId = signal<string>('');
  readonly selectedOrderId = signal<string>('');
  readonly selectedIncompleteId = signal<string>('');
  readonly customTargetContext = signal<LiveCallContextInput | null>(null);

  readonly agentModalOpen = signal<boolean>(false);
  readonly editingAgent = signal<AiCallAgentProfile | null>(null);
  readonly campaignModalOpen = signal<boolean>(false);
  readonly manualDialModalOpen = signal<boolean>(false);
  readonly packModalOpen = signal<boolean>(false);
  readonly storeFaqModalOpen = signal<boolean>(false);
  readonly inspectingLog = signal<AiCallLog | null>(null);

  // Audio Call Recording Proof Player state
  readonly activePlayingLogId = signal<string | null>(null);
  readonly isAudioPlaying = signal<boolean>(false);
  readonly audioCurrentTime = signal<number>(0);
  readonly audioDuration = signal<number>(0);
  readonly playbackRate = signal<number>(1);
  private recordingAudioEl: HTMLAudioElement | null = null;

  readonly tabs: { id: WorkspaceTab; icon: string; labelEn: string; labelBn: string }[] = [
    { id: 'dashboard', icon: 'home', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড' },
    { id: 'agents', icon: 'group', labelEn: 'Agents', labelBn: 'এজেন্টসমূহ' },
    { id: 'history', icon: 'graphic_eq', labelEn: 'Call History & Recordings', labelBn: 'কল হিস্ট্রি ও রেকর্ডিং' },
    { id: 'campaigns', icon: 'campaign', labelEn: 'Campaigns', labelBn: 'ক্যাম্পেইন' },
    { id: 'numbers', icon: 'dialer_sip', labelEn: 'Dedicated Numbers', labelBn: 'ডেডিকেটেড নাম্বার' },
  ];

  readonly historyFilters: { id: HistoryFilter; en: string; bn: string }[] = [
    { id: 'ALL', en: 'All Calls', bn: 'সব কল' },
    { id: 'RECORDED', en: 'Recorded Proof', bn: 'রেকর্ডেড কল' },
    { id: 'CONFIRMED', en: 'Confirmed', bn: 'কনফার্ম' },
    { id: 'FOLLOW_UP', en: 'Follow-ups', bn: 'ফলোআপ' },
    { id: 'NOT_CONFIRMED', en: 'Not Confirmed', bn: 'কনফার্ম হয়নি' },
    { id: 'CALLBACK', en: 'Callbacks', bn: 'কলব্যাক' },
  ];

  readonly manualDialForm = this.fb.nonNullable.group({
    customerName: ['Tanvir Ahmed', Validators.required],
    customerPhone: ['01711223344', Validators.required],
    itemsSummary: ['Dhakai Combed Cotton Panjabi — Midnight Navy x1'],
    grandTotal: [2210],
    customerAddress: ['House 14, Road 6, Dhanmondi, Dhaka'],
  });

  readonly faqForm = this.fb.nonNullable.group({
    storeFaqNotes: [''],
  });

  readonly isModuleUnlocked = computed(() => {
    const t = this.saas.activeTenant();
    if (!t || this.saas.catalogLoading() || this.saas.packages().length === 0) return true;
    return this.saas.hasFeature('ai_call_agent');
  });

  readonly selectedAgent = computed<AiCallAgentProfile | null>(() => {
    const list = this.aiCall.agents();
    if (list.length === 0) return null;
    const chosenId = this.selectedAgentId();
    return (
      (chosenId ? list.find((a) => a.id === chosenId) : null) ??
      list.find((a) => a.isPrimary) ??
      list[0]
    );
  });

  readonly filteredAgents = computed(() => {
    const q = this.agentSearch().trim().toLowerCase();
    const list = this.aiCall.agents();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.personaName.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q),
    );
  });

  readonly agentsTabList = computed(() => {
    const f = this.agentStatusFilter();
    const list = this.aiCall.agents();
    if (f === 'ACTIVE') return list.filter((a) => a.active);
    if (f === 'INACTIVE') return list.filter((a) => !a.active);
    return list;
  });

  // Real call logs excluding synthetic wallet top-up ledger entries
  readonly realCallLogs = computed(() =>
    this.aiCall.logs().filter((l) => !l.id.startsWith('call_topup_')),
  );

  readonly recentCallLogs = computed(() => this.realCallLogs().slice(0, 12));

  readonly pendingRetryCount = computed(
    () => this.realCallLogs().filter((l) => l.status === 'SCHEDULED_RETRY').length,
  );

  readonly pendingCodOrders = computed(() =>
    this.tenantAdmin.orders().filter((o) => o.orderStatus === 'PENDING' || o.orderStatus === 'HOLD'),
  );

  readonly deliveredOrders = computed(() =>
    this.tenantAdmin.orders().filter((o) => o.orderStatus === 'DELIVERED'),
  );

  readonly kpiStats = computed(() => {
    const logs = this.realCallLogs();
    const todayKey = new Date().toISOString().slice(0, 10);
    let todayCalls = 0;
    let confirmedCount = 0;
    let followUpCount = 0;
    let notConfirmedCount = 0;

    for (const log of logs) {
      if (log.createdAt?.slice(0, 10) === todayKey) todayCalls++;
      if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED') {
        confirmedCount++;
      } else if (log.outcome === 'CANCELLED') {
        notConfirmedCount++;
      } else if (
        log.status === 'SCHEDULED_RETRY' ||
        log.outcome === 'HOLD' ||
        log.outcome === 'CALLBACK_SCHEDULED' ||
        log.outcome === 'NO_ANSWER' ||
        log.outcome === 'BUSY'
      ) {
        followUpCount++;
      }
    }

    const decided = confirmedCount + notConfirmedCount + followUpCount;
    const successRate = decided > 0 ? Math.round((confirmedCount / decided) * 100) : null;

    return {
      totalCalls: logs.length,
      todayCalls,
      confirmedCount,
      followUpCount,
      notConfirmedCount,
      successRate,
    };
  });

  readonly kpiTrends = computed(() => {
    const logs = this.realCallLogs().slice(0, 28).reverse();
    const buckets = 7;
    const total = new Array<number>(buckets).fill(0);
    const confirmed = new Array<number>(buckets).fill(0);
    const followUp = new Array<number>(buckets).fill(0);
    const cancelled = new Array<number>(buckets).fill(0);

    if (logs.length > 0) {
      logs.forEach((log, idx) => {
        const b = Math.min(buckets - 1, Math.floor((idx * buckets) / logs.length));
        total[b] += 1;
        if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED') {
          confirmed[b] += 1;
        } else if (log.outcome === 'CANCELLED') {
          cancelled[b] += 1;
        } else if (
          log.status === 'SCHEDULED_RETRY' ||
          log.outcome === 'HOLD' ||
          log.outcome === 'CALLBACK_SCHEDULED' ||
          log.outcome === 'NO_ANSWER' ||
          log.outcome === 'BUSY'
        ) {
          followUp[b] += 1;
        }
      });
    }

    const rate = this.kpiStats().successRate ?? 0;
    const ringCircumference = Number((2 * Math.PI * 14).toFixed(2));
    const ringDashOffset = Number((ringCircumference * (1 - rate / 100)).toFixed(2));

    return {
      total: buildDashboardAreaCurve(total),
      confirmed: buildDashboardAreaCurve(confirmed),
      followUp: buildDashboardAreaCurve(followUp),
      cancelled: buildDashboardAreaCurve(cancelled),
      ringCircumference,
      ringDashOffset,
    };
  });

  readonly agentStatsMap = computed(() => {
    const map = new Map<string, { callsToday: number; totalCalls: number; successRate: number | null }>();
    const todayKey = new Date().toISOString().slice(0, 10);
    const logs = this.realCallLogs();

    for (const agent of this.aiCall.agents()) {
      const matched = logs.filter(
        (l) => l.agentId === agent.id || (!l.agentId && l.mode === agent.mode),
      );
      const callsToday = matched.filter((l) => l.createdAt?.slice(0, 10) === todayKey).length;
      const confirmed = matched.filter((l) => l.outcome === 'CONFIRMED' || l.outcome === 'RECOVERED').length;
      const decided = matched.filter(
        (l) =>
          l.outcome === 'CONFIRMED' ||
          l.outcome === 'RECOVERED' ||
          l.outcome === 'CANCELLED' ||
          l.outcome === 'HOLD' ||
          l.outcome === 'NO_ANSWER',
      ).length;
      map.set(agent.id, {
        callsToday,
        totalCalls: matched.length,
        successRate: decided > 0 ? Math.round((confirmed / decided) * 100) : null,
      });
    }
    return map;
  });

  readonly totalTalkMinutesFormatted = computed(() => {
    const totalSec = this.realCallLogs().reduce((acc, l) => acc + (l.durationSeconds || 0), 0);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  });

  readonly recordedCallsCount = computed(
    () => this.realCallLogs().filter((l) => Boolean(l.hasRecording)).length,
  );

  readonly filteredHistoryLogs = computed(() => {
    const f = this.historyFilter();
    const q = this.historySearch().trim().toLowerCase();
    return this.realCallLogs().filter((log) => {
      if (f === 'RECORDED' && !log.hasRecording) return false;
      if (f === 'CONFIRMED' && log.outcome !== 'CONFIRMED' && log.outcome !== 'RECOVERED') return false;
      if (
        f === 'FOLLOW_UP' &&
        log.status !== 'SCHEDULED_RETRY' &&
        log.outcome !== 'HOLD' &&
        log.outcome !== 'NO_ANSWER' &&
        log.outcome !== 'BUSY'
      ) {
        return false;
      }
      if (f === 'NOT_CONFIRMED' && log.outcome !== 'CANCELLED') return false;
      if (f === 'CALLBACK' && log.outcome !== 'CALLBACK_SCHEDULED') return false;
      if (!q) return true;
      return (
        log.customerName.toLowerCase().includes(q) ||
        log.customerPhone.toLowerCase().includes(q) ||
        (log.orderNumber ?? '').toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q)
      );
    });
  });

  readonly activeSimulatorTarget = computed<LiveCallContextInput>(() => {
    const custom = this.customTargetContext();
    const ag = this.selectedAgent();
    if (custom) {
      return {
        ...custom,
        agentId: custom.agentId || ag?.id,
        agentName: custom.agentName || ag?.name,
        mode: custom.mode || ag?.mode || 'ORDER_CONFIRM',
      };
    }

    const incId = this.selectedIncompleteId();
    if (incId) {
      const inc = this.tenantAdmin.incompleteOrders().find((i) => i.id === incId);
      if (inc) {
        return {
          ...this.aiCall.buildIncompleteContext(inc),
          agentId: ag?.id,
          agentName: ag?.name,
        };
      }
    }

    const ordId = this.selectedOrderId();
    const ord = ordId
      ? this.tenantAdmin.orders().find((o) => o.id === ordId)
      : this.pendingCodOrders()[0] ?? this.tenantAdmin.orders()[0];
    if (ord) {
      return {
        ...this.aiCall.buildOrderContext(ord, ag?.mode || 'ORDER_CONFIRM'),
        agentId: ag?.id,
        agentName: ag?.name,
      };
    }

    return {
      agentId: ag?.id,
      agentName: ag?.name,
      mode: ag?.mode || 'ORDER_CONFIRM',
      orderNumber: 'ORD-1001',
      customerName: 'Tanvir Ahmed',
      customerPhone: '01711223344',
      customerAddress: 'House 14, Road 6, Dhanmondi, Dhaka',
      itemsSummary: 'Dhakai Combed Cotton Panjabi — Midnight Navy x1',
      grandTotal: 2210,
      paymentMethod: 'COD',
    };
  });

  private lastLoadedTenantId = '';

  constructor() {
    effect(() => {
      const tenantId = this.saas.activeTenant()?.id ?? '';
      if (tenantId && tenantId !== this.lastLoadedTenantId) {
        this.lastLoadedTenantId = tenantId;
        void this.aiCall.loadWorkspace(tenantId);
      }
    });

    effect(() => {
      const cfg = this.aiCall.config();
      if (!cfg) return;
      this.faqForm.patchValue(
        { storeFaqNotes: cfg.storeFaqNotes || '' },
        { emitEvent: false },
      );
    });

    // Support deep-link from /admin/orders (?orderId=...&mode=... or ?incompleteId=...)
    this.route.queryParamMap.subscribe((params) => {
      const orderId = params.get('orderId');
      const incId = params.get('incompleteId');
      const mode = params.get('mode') as AiCallMode | null;
      if (orderId) {
        this.selectedOrderId.set(orderId);
        this.selectedIncompleteId.set('');
        this.customTargetContext.set(null);
        this.activeTab.set('dashboard');
      } else if (incId) {
        this.selectedIncompleteId.set(incId);
        this.selectedOrderId.set('');
        this.customTargetContext.set(null);
        this.activeTab.set('dashboard');
      }
      if (mode) {
        const match = this.aiCall.agents().find((a) => a.mode === mode);
        if (match) this.selectedAgentId.set(match.id);
      }
    });
  }

  selectAgent(agent: AiCallAgentProfile): void {
    this.selectedAgentId.set(agent.id);
    this.customTargetContext.set(null);
  }

  openCreateAgentModal(): void {
    this.editingAgent.set(null);
    this.agentModalOpen.set(true);
  }

  openEditAgentModal(agent: AiCallAgentProfile, ev: Event): void {
    ev.stopPropagation();
    this.editingAgent.set(agent);
    this.agentModalOpen.set(true);
  }

  async toggleAgentActive(agent: AiCallAgentProfile, ev: Event): Promise<void> {
    ev.stopPropagation();
    try {
      await this.aiCall.saveAgent({ id: agent.id, active: !agent.active });
    } catch (err) {
      this.toast.show('Update Failed', err instanceof Error ? err.message : 'Unable to toggle status', 'danger');
    }
  }

  async onSaveAgent(payload: Partial<AiCallAgentProfile> & { id?: string }): Promise<void> {
    try {
      const saved = await this.aiCall.saveAgent(payload);
      if (saved) {
        this.selectedAgentId.set(saved.id);
      }
      this.agentModalOpen.set(false);
    } catch (err) {
      this.toast.show('Save Failed', err instanceof Error ? err.message : 'Could not save agent.', 'danger');
    }
  }

  async onDeleteAgent(agent: AiCallAgentProfile): Promise<void> {
    try {
      await this.aiCall.deleteAgent(agent.id);
    } catch (err) {
      this.toast.show('Delete Failed', err instanceof Error ? err.message : 'Unable to delete agent.', 'danger');
    }
  }

  testAgentOnDashboard(agent: AiCallAgentProfile): void {
    this.selectedAgentId.set(agent.id);
    this.customTargetContext.set(null);
    this.activeTab.set('dashboard');
    setTimeout(() => {
      void this.dialerRef()?.onPrimaryCallPress();
    }, 60);
  }

  onSelectOrder(orderId: string): void {
    this.selectedOrderId.set(orderId);
    this.selectedIncompleteId.set('');
    this.customTargetContext.set(null);
  }

  onSelectIncomplete(incId: string): void {
    this.selectedIncompleteId.set(incId);
    this.selectedOrderId.set('');
    this.customTargetContext.set(null);
  }

  async onSimulateNoAnswer(): Promise<void> {
    try {
      await this.aiCall.simulateMissedOrBusyCall(this.activeSimulatorTarget(), 'NO_ANSWER', 1);
    } catch (err) {
      this.toast.show('Retry Simulation Error', err instanceof Error ? err.message : 'Unable to log retry.', 'danger');
    }
  }

  onDialerError(msg: string): void {
    this.toast.show('AI Call Engine', msg, 'danger');
  }

  async launchManualDial(asVirtualRing: boolean): Promise<void> {
    if (this.manualDialForm.invalid) return;
    const raw = this.manualDialForm.getRawValue();
    const ag = this.selectedAgent();
    const ctx: LiveCallContextInput = {
      agentId: ag?.id,
      agentName: ag?.name,
      mode: ag?.mode || 'ORDER_CONFIRM',
      customerName: raw.customerName.trim(),
      customerPhone: raw.customerPhone.trim(),
      itemsSummary: raw.itemsSummary.trim(),
      grandTotal: Number(raw.grandTotal) || 0,
      customerAddress: raw.customerAddress.trim(),
      paymentMethod: 'COD',
    };
    this.customTargetContext.set(ctx);
    this.manualDialModalOpen.set(false);
    this.activeTab.set('dashboard');

    setTimeout(() => {
      if (asVirtualRing) {
        this.dialerRef()?.onRingVirtualPress();
      } else {
        void this.dialerRef()?.onPrimaryCallPress();
      }
    }, 60);
  }

  async onCreateCampaign(payload: {
    name: string;
    agentId: string;
    targetType: AiCallCampaignTargetType;
    totalTargets: number;
    customPhones?: string[];
    scheduledLabel?: string;
    status?: AiCallCampaignStatus;
  }): Promise<void> {
    try {
      await this.aiCall.createCampaign(payload);
      this.campaignModalOpen.set(false);
      this.activeTab.set('campaigns');
    } catch (err) {
      this.toast.show('Campaign Error', err instanceof Error ? err.message : 'Unable to create campaign.', 'danger');
    }
  }

  callNextCampaignTarget(camp: AiCallCampaign): void {
    const ag = this.aiCall.agents().find((a) => a.id === camp.agentId) ?? this.selectedAgent();
    if (ag) this.selectedAgentId.set(ag.id);

    let ctx: LiveCallContextInput | null = null;
    if (camp.targetType === 'PENDING_ORDERS') {
      const ord = this.pendingCodOrders()[camp.completedCalls % Math.max(1, this.pendingCodOrders().length)];
      if (ord) {
        ctx = {
          ...this.aiCall.buildOrderContext(ord, camp.mode),
          agentId: ag?.id,
          agentName: ag?.name,
          campaignId: camp.id,
        };
      }
    } else if (camp.targetType === 'INCOMPLETE_CARTS') {
      const inc =
        this.tenantAdmin.incompleteOrders()[
          camp.completedCalls % Math.max(1, this.tenantAdmin.incompleteOrders().length)
        ];
      if (inc) {
        ctx = {
          ...this.aiCall.buildIncompleteContext(inc),
          agentId: ag?.id,
          agentName: ag?.name,
          campaignId: camp.id,
        };
      }
    } else if (camp.targetType === 'REORDER_CUSTOMERS') {
      const ord = this.deliveredOrders()[camp.completedCalls % Math.max(1, this.deliveredOrders().length)];
      if (ord) {
        ctx = {
          ...this.aiCall.buildOrderContext(ord, 'MARKETING_REORDER'),
          agentId: ag?.id,
          agentName: ag?.name,
          campaignId: camp.id,
        };
      }
    } else if (camp.customPhones?.length) {
      const phone = camp.customPhones[camp.completedCalls % camp.customPhones.length];
      ctx = {
        agentId: ag?.id,
        agentName: ag?.name,
        campaignId: camp.id,
        mode: camp.mode,
        customerName: 'Campaign Contact',
        customerPhone: phone,
        itemsSummary: camp.name,
        paymentMethod: 'COD',
      };
    }

    if (!ctx) {
      this.toast.show('No Targets Available', 'Add matching store orders or custom phone numbers first.', 'default');
      return;
    }

    this.customTargetContext.set(ctx);
    this.activeTab.set('dashboard');
    setTimeout(() => {
      void this.dialerRef()?.onPrimaryCallPress();
    }, 60);
  }

  async saveStoreFaq(): Promise<void> {
    const raw = this.faqForm.getRawValue();
    try {
      await this.aiCall.saveConfig({
        storeFaqNotes: raw.storeFaqNotes,
      });
      this.storeFaqModalOpen.set(false);
    } catch (err) {
      this.toast.show('Save Failed', err instanceof Error ? err.message : 'Unable to save FAQ.', 'danger');
    }
  }

  onTestInboundCallback(): void {
    this.activeTab.set('dashboard');
    setTimeout(() => {
      this.dialerRef()?.startInboundCallbackTest();
    }, 80);
  }

  async buyPack(packId: string): Promise<void> {
    try {
      await this.aiCall.purchaseMinutePack(packId);
      this.packModalOpen.set(false);
    } catch (err) {
      this.toast.show('Top-up Error', err instanceof Error ? err.message : 'Unable to activate pack.', 'danger');
    }
  }

  agentToneBgClass(tone: AiCallAgentProfile['accentTone']): string {
    switch (tone) {
      case 'blue':
        return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400';
      case 'violet':
        return 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400';
      case 'rose':
        return 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400';
      case 'emerald':
        return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400';
      case 'amber':
        return 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400';
      default:
        return 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300';
    }
  }

  agentModeIcon(mode: AiCallMode): string {
    switch (mode) {
      case 'ORDER_CONFIRM':
        return 'call';
      case 'INCOMPLETE_RECOVERY':
        return 'phone_callback';
      case 'MARKETING_REORDER':
        return 'campaign';
      case 'SUPPORT_COMPLAINT':
        return 'support_agent';
    }
  }

  modeLabel(mode: AiCallMode): string {
    switch (mode) {
      case 'ORDER_CONFIRM':
        return 'Order Confirmation';
      case 'INCOMPLETE_RECOVERY':
        return 'Order Follow-up';
      case 'MARKETING_REORDER':
        return 'Re-order & Promo';
      case 'SUPPORT_COMPLAINT':
        return 'Customer Support';
    }
  }

  campaignTargetLabel(t: AiCallCampaignTargetType): string {
    switch (t) {
      case 'PENDING_ORDERS':
        return 'Pending COD Orders';
      case 'INCOMPLETE_CARTS':
        return 'Abandoned Carts';
      case 'REORDER_CUSTOMERS':
        return 'Delivered Buyers';
      case 'CUSTOM_NUMBERS':
        return 'Custom Numbers';
    }
  }

  campaignProgressPercent(c: AiCallCampaign): number {
    if (!c.totalTargets || c.totalTargets <= 0) return 0;
    return Math.min(100, Math.round((c.completedCalls / c.totalTargets) * 100));
  }

  formatBdPhone(raw: string): string {
    const clean = String(raw || '').trim();
    if (!clean) return '—';
    const digits = clean.replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('01')) {
      return `+880 ${digits.slice(1, 5)}-${digits.slice(5)}`;
    }
    if (digits.length === 13 && digits.startsWith('8801')) {
      return `+880 ${digits.slice(3, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 11 && digits.startsWith('096')) {
      return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    return clean;
  }

  outcomeDisplayLabel(log: AiCallLog): string {
    if (log.outcome === 'CONFIRMED') return this.i18n.bi('Order Confirmed', 'অর্ডার কনফার্ম');
    if (log.outcome === 'RECOVERED') return this.i18n.bi('Cart Recovered', 'কার্ট রিকভার্ড');
    if (log.outcome === 'CANCELLED') return this.i18n.bi('Not Confirmed', 'কনফার্ম হয়নি');
    if (log.outcome === 'HOLD' || log.status === 'SCHEDULED_RETRY' || log.outcome === 'NO_ANSWER' || log.outcome === 'BUSY') {
      return this.i18n.bi('Follow-up', 'ফলোআপ');
    }
    if (log.outcome === 'CALLBACK_SCHEDULED') return this.i18n.bi('Callback', 'কলব্যাক');
    return this.i18n.bi('Completed', 'সম্পন্ন');
  }

  outcomeTextClass(log: AiCallLog): string {
    if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED') {
      return 'text-emerald-600 dark:text-emerald-400';
    }
    if (log.outcome === 'CANCELLED') {
      return 'text-rose-600 dark:text-rose-400';
    }
    if (log.status === 'SCHEDULED_RETRY' || log.outcome === 'HOLD' || log.outcome === 'CALLBACK_SCHEDULED') {
      return 'text-blue-600 dark:text-blue-400';
    }
    return 'text-slate-600 dark:text-neutral-300';
  }

  recentCallIconBoxClass(index: number): string {
    const palette = [
      'bg-blue-50 text-blue-600 border-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25',
      'bg-emerald-50 text-emerald-600 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
      'bg-violet-50 text-violet-600 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
      'bg-amber-50 text-amber-600 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
      'bg-rose-50 text-rose-600 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
      'bg-teal-50 text-teal-600 border-teal-200/70 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/25',
    ];
    return palette[index % palette.length];
  }

  outcomeBadgeClass(log: AiCallLog): string {
    if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED' || log.outcome === 'COMPLETED') {
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    }
    if (log.outcome === 'CANCELLED') {
      return 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300';
    }
    if (log.status === 'SCHEDULED_RETRY' || log.outcome === 'HOLD' || log.outcome === 'CALLBACK_SCHEDULED') {
      return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
    }
    return 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-300';
  }

  outcomeIconWrapClass(log: AiCallLog): string {
    if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED') {
      return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400';
    }
    if (log.outcome === 'CANCELLED') {
      return 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400';
    }
    return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400';
  }

  outcomeIcon(log: AiCallLog): string {
    if (log.callDirection === 'INBOUND_CALLBACK') return 'phone_callback';
    if (log.outcome === 'CONFIRMED' || log.outcome === 'RECOVERED') return 'phone_forwarded';
    if (log.outcome === 'CANCELLED') return 'phone_missed';
    return 'call';
  }

  openCallInspector(log: AiCallLog, autoPlay = false): void {
    this.inspectingLog.set(log);
    if (autoPlay && log.hasRecording) {
      void this.toggleInlineRecordingPlay(log);
    }
  }

  closeCallInspector(): void {
    this.inspectingLog.set(null);
  }

  async toggleInlineRecordingPlay(log: AiCallLog, ev?: Event): Promise<void> {
    ev?.stopPropagation();
    if (!isPlatformBrowser(this.platformId) || !log.hasRecording) return;

    if (this.activePlayingLogId() === log.id && this.recordingAudioEl) {
      if (this.recordingAudioEl.paused) {
        try {
          await this.recordingAudioEl.play();
          this.isAudioPlaying.set(true);
        } catch {
          this.isAudioPlaying.set(false);
        }
      } else {
        this.recordingAudioEl.pause();
        this.isAudioPlaying.set(false);
      }
      return;
    }

    this.stopRecordingPlayback();
    const rec = await this.aiCall.getCallRecordingObjectUrl(log.id);
    if (!rec) {
      this.toast.show(
        this.i18n.bi('Recording Not Found', 'রেকর্ডিং পাওয়া যায়নি'),
        this.i18n.bi('Audio file could not be loaded for this call.', 'এই কলের অডিও ফাইল লোড করা যায়নি।'),
        'default',
      );
      return;
    }

    const audio = new Audio(rec.url);
    audio.playbackRate = this.playbackRate();
    this.recordingAudioEl = audio;
    this.activePlayingLogId.set(log.id);
    this.audioCurrentTime.set(0);
    this.audioDuration.set(log.recordingDurationSeconds || log.durationSeconds || 0);

    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        this.audioDuration.set(audio.duration);
      }
    };
    audio.ontimeupdate = () => {
      this.audioCurrentTime.set(audio.currentTime || 0);
    };
    audio.onended = () => {
      this.isAudioPlaying.set(false);
      this.audioCurrentTime.set(0);
    };
    audio.onerror = () => {
      this.isAudioPlaying.set(false);
    };

    try {
      await audio.play();
      this.isAudioPlaying.set(true);
    } catch {
      this.isAudioPlaying.set(false);
    }
  }

  onSeekRecording(log: AiCallLog, rawValue: string): void {
    const sec = Number(rawValue);
    if (!Number.isFinite(sec)) return;
    if (this.activePlayingLogId() === log.id && this.recordingAudioEl) {
      this.recordingAudioEl.currentTime = Math.max(0, sec);
      this.audioCurrentTime.set(sec);
    }
  }

  cyclePlaybackSpeed(): void {
    const speeds = [1, 1.25, 1.5, 2];
    const idx = speeds.indexOf(this.playbackRate());
    const next = speeds[(idx + 1) % speeds.length];
    this.playbackRate.set(next);
    if (this.recordingAudioEl) {
      this.recordingAudioEl.playbackRate = next;
    }
  }

  formatSecondsMmSs(rawSec: number): string {
    const safe = Number.isFinite(rawSec) && rawSec > 0 ? Math.floor(rawSec) : 0;
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  formatAudioMeta(log: AiCallLog): string {
    const fmt = (log.recordingMimeType || 'audio/wav').includes('webm')
      ? 'WEBM'
      : (log.recordingMimeType || '').includes('mp4')
        ? 'M4A'
        : 'WAV';
    const bytes = log.recordingSizeBytes || 0;
    if (bytes >= 1_048_576) {
      return `${fmt} · ${(bytes / 1_048_576).toFixed(1)} MB`;
    }
    if (bytes > 0) {
      return `${fmt} · ${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return fmt;
  }

  private stopRecordingPlayback(): void {
    if (this.recordingAudioEl) {
      try {
        this.recordingAudioEl.pause();
        this.recordingAudioEl.src = '';
      } catch {
        // Ignore
      }
      this.recordingAudioEl = null;
    }
    this.isAudioPlaying.set(false);
    this.audioCurrentTime.set(0);
    this.audioDuration.set(0);
    this.activePlayingLogId.set(null);
  }

  ngOnDestroy(): void {
    this.stopRecordingPlayback();
  }
}
