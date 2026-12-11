import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  FraudCheckResult,
  IncompleteOrder,
  OrderStatus,
  PixelIsolateEvent,
  StoreOrder,
} from '../../../core/models/saas.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  ManualOrderInput,
  OrderEditPatch,
  TenantAdminService,
} from '../services/tenant-admin.service';
import { BulkInvoiceModal } from './orders/bulk-invoice-modal';
import { CreateOrderModal } from './orders/create-order-modal';
import { OrderDetailEditModal } from './orders/order-detail-edit-modal';
import {
  LivePixelBadge,
  digitsOnlyPhone,
  formatOrderDateTime,
  netCodDue,
  parseOrderDate,
  resolveLivePixelBadge,
  whatsappUrlForBdPhone,
} from './orders/order-utils';

type DatePreset = 'ALL' | 'TODAY' | 'YESTERDAY' | '7D' | '30D' | 'CUSTOM';
type IncompleteFilter = 'ALL' | 'ABANDONED' | 'CONTACTED' | 'RECOVERED';

@Component({
  selector: 'app-admin-orders-page',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    DecimalPipe,
    RouterLink,
    OrderDetailEditModal,
    CreateOrderModal,
    BulkInvoiceModal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <!-- Top Action Bar (Strictly route-synced: no redundant All Orders / Incomplete switcher) -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-zinc-950">
            @if (isIncompleteRoute()) {
              {{ i18n.bi('Incomplete Orders', 'অসম্পূর্ণ অর্ডার') }}
              <span class="ml-1.5 font-mono text-xs font-medium text-zinc-500">
                ({{ tenantAdmin.incompleteOrders().length }})
              </span>
            } @else {
              {{ i18n.bi('Orders Management', 'অর্ডার ম্যানেজমেন্ট') }}
              <span class="ml-1.5 font-mono text-xs font-medium text-zinc-500">
                ({{ tenantAdmin.orders().length }})
              </span>
            }
          </h2>
          <p class="text-xs text-zinc-500">
            @if (isIncompleteRoute()) {
              {{ i18n.bi('Recover abandoned checkouts via WhatsApp, Call, or 1-click conversion.', 'হোয়াটসঅ্যাপ, কল বা ১-ক্লিক কনভার্শনের মাধ্যমে অসম্পূর্ণ অর্ডার রিকভার করুন।') }}
            } @else {
              {{ i18n.bi('Manage orders, courier bookings, advance verification, and bulk invoices.', 'অর্ডার, কুরিয়ার বুকিং, অ্যাডভান্স ভেরিফিকেশন ও বাল্ক ইনভয়েস পরিচালনা করুন।') }}
            }
          </p>
        </div>

        <div class="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <input
            type="search"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            [placeholder]="
              isIncompleteRoute()
                ? i18n.bi('Search phone, name, cart...', 'ফোন, নাম বা কার্ট খুঁজুন...')
                : i18n.bi('Search order #, phone, name, TrxID...', 'অর্ডার #, ফোন, নাম বা TrxID...')
            "
            class="flex-1 sm:w-56 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:border-zinc-950 focus:outline-none"
          />

          <button
            type="button"
            (click)="openCreateOrderModal(null)"
            class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
            <span>{{ i18n.bi('Create Order', 'অর্ডার তৈরি') }}</span>
          </button>

          @if (!isIncompleteRoute()) {
            <button
              type="button"
              (click)="exportCsv()"
              class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">download</mat-icon>
              <span>{{ i18n.bi('CSV', 'CSV') }}</span>
            </button>
          }
        </div>
      </div>

      @if (!isIncompleteRoute()) {
        <!-- Date Filter Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="inline-flex items-center gap-1 pr-1 text-[11px] font-medium text-zinc-500">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">calendar_today</mat-icon>
              <span>{{ i18n.bi('Date', 'তারিখ') }}:</span>
            </span>
            @for (preset of datePresets; track preset.key) {
              <button
                type="button"
                (click)="setDatePreset(preset.key)"
                class="rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors"
                [class]="
                  datePreset() === preset.key
                    ? 'bg-zinc-950 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                "
              >
                {{ i18n.bi(preset.label, preset.labelBn) }}
              </button>
            }
          </div>

          @if (datePreset() === 'CUSTOM') {
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <label class="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                <span>{{ i18n.bi('From', 'শুরু') }}</span>
                <input
                  type="date"
                  [value]="customDateFrom()"
                  (change)="customDateFrom.set($any($event.target).value)"
                  class="rounded-md border border-zinc-200 px-2 py-1 text-xs text-zinc-900"
                />
              </label>
              <label class="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                <span>{{ i18n.bi('To', 'শেষ') }}</span>
                <input
                  type="date"
                  [value]="customDateTo()"
                  (change)="customDateTo.set($any($event.target).value)"
                  class="rounded-md border border-zinc-200 px-2 py-1 text-xs text-zinc-900"
                />
              </label>
            </div>
          }
        </div>

        <!-- Status Filter Tabs (includes RETURN) -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          @for (tab of statusTabs; track tab.key) {
            <button
              type="button"
              (click)="statusFilter.set(tab.key)"
              class="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class]="
                statusFilter() === tab.key
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
              "
            >
              {{ i18n.bi(tab.label, tab.labelBn) }} ({{ countForTab(tab.key) }})
            </button>
          }
        </div>

        <!-- Sticky Bulk Action Bar -->
        @if (selectedCount() > 0) {
          <div class="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-zinc-900 bg-zinc-950 px-4 py-2.5 text-xs text-white shadow-md">
            <div class="flex items-center gap-2">
              <mat-icon class="!text-[16px] !w-4 !h-4 text-emerald-400">check_box</mat-icon>
              <span class="font-semibold">
                {{ selectedCount() }} {{ i18n.bi('orders selected', 'টি অর্ডার নির্বাচিত') }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <select
                [value]="bulkTargetStatus()"
                (change)="bulkTargetStatus.set($any($event.target).value)"
                class="rounded-lg border border-white/20 bg-zinc-900 px-2.5 py-1 text-xs text-white"
              >
                @for (st of editableStatuses; track st) {
                  <option [value]="st">{{ st }}</option>
                }
              </select>

              <button
                type="button"
                (click)="applyBulkStatus()"
                [disabled]="bulkWorking()"
                class="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-zinc-100 disabled:opacity-50"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">published_with_changes</mat-icon>
                <span>{{ i18n.bi('Apply Status', 'স্ট্যাটাস আপডেট') }}</span>
              </button>

              <button
                type="button"
                (click)="openBatchCourierModal()"
                [disabled]="bulkWorking()"
                class="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">local_shipping</mat-icon>
                <span>{{ i18n.bi('Batch Courier', 'ব্যাচ কুরিয়ার') }}</span>
              </button>

              <button
                type="button"
                (click)="openBulkInvoicePrint()"
                class="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">print</mat-icon>
                <span>{{ i18n.bi('Bulk Invoice', 'বাল্ক ইনভয়েস') }}</span>
              </button>

              <button
                type="button"
                (click)="clearSelection()"
                class="rounded-lg px-2 py-1 text-xs text-zinc-300 hover:text-white"
              >
                {{ i18n.bi('Clear', 'বাতিল') }}
              </button>
            </div>
          </div>
        }

        <!-- Orders Table (Desktop) & Cards (Mobile) -->
        @if (filteredOrders().length === 0) {
          <div class="rounded-xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
            {{ i18n.bi('No orders match your filter. Orders placed on your storefront or created manually appear here live.', 'ফিল্টারের সাথে মিলে যাওয়া কোনো অর্ডার নেই। স্টোর থেকে বা ম্যানুয়ালি অর্ডার তৈরি করলে এখানে দেখা যাবে।') }}
          </div>
        } @else {
          <!-- Desktop Table -->
          <div class="hidden md:block rounded-xl border border-zinc-200 bg-white overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <tr>
                    <th class="w-10 px-3 py-3">
                      <input
                        type="checkbox"
                        [checked]="allVisibleSelected()"
                        (change)="toggleSelectAllVisible($any($event.target).checked)"
                        aria-label="Select all visible orders"
                        class="h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                      />
                    </th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Order & Time', 'অর্ডার ও সময়') }}</th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Customer & Contact', 'কাস্টমার ও যোগাযোগ') }}</th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Fraud Rate', 'ফ্রড রেট') }}</th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Items & Payment', 'পণ্য ও পেমেন্ট') }}</th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Courier', 'কুরিয়ার') }}</th>
                    <th class="px-3 py-3 font-medium">{{ i18n.bi('Status', 'স্ট্যাটাস') }}</th>
                    <th class="px-3 py-3 font-medium text-right">{{ i18n.bi('Actions', 'অ্যাকশন') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-zinc-100">
                  @for (ord of filteredOrders(); track ord.id) {
                    <tr
                      class="hover:bg-zinc-50/70"
                      [class]="isSelected(ord.id) ? 'bg-zinc-100/70' : !ord.isRead ? 'bg-zinc-50/80' : ''"
                    >
                      <td class="px-3 py-3 align-top">
                        <input
                          type="checkbox"
                          [checked]="isSelected(ord.id)"
                          (change)="toggleOrderSelection(ord.id, $any($event.target).checked)"
                          [attr.aria-label]="'Select order ' + ord.orderNumber"
                          class="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                        />
                      </td>

                      <td class="px-3 py-3 align-top whitespace-nowrap">
                        <button
                          type="button"
                          (click)="openDetailModal(ord)"
                          class="font-mono font-semibold text-zinc-950 underline decoration-zinc-300 underline-offset-2 hover:text-emerald-700"
                        >
                          {{ ord.orderNumber }}
                        </button>
                        <p class="mt-0.5 text-[11px] text-zinc-500">
                          {{ formatDate(ord.createdAt).date }} · {{ formatDate(ord.createdAt).time }}
                        </p>
                        <p class="mt-0.5 text-[11px] font-medium" [class]="ord.isRepeatCustomer ? 'text-amber-700' : 'text-emerald-700'">
                          {{ ord.isRepeatCustomer ? i18n.bi('OLD ORDERS', 'পুরাতন কাস্টমার') + ' · ' + (ord.previousOrderCount || 1) : i18n.bi('NEW ORDER', 'নতুন অর্ডার') }}
                        </p>
                        @if (ord.isPreOrder) {
                          <p class="mt-0.5 font-mono text-[10px] text-blue-700">PRE-ORDER</p>
                        }
                      </td>

                      <td class="px-3 py-3 align-top">
                        <p class="font-semibold text-zinc-950">{{ ord.customerName }}</p>
                        <p class="font-mono text-zinc-700">{{ ord.customerPhone }}</p>
                        <p class="mt-0.5 max-w-[210px] truncate text-[11px] text-zinc-500">{{ ord.customerAddress }}</p>
                        @if (ord.adminCallNote) {
                          <p class="mt-1 inline-flex max-w-[220px] items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-900">
                            <mat-icon class="!text-[12px] !w-3 !h-3 shrink-0">sticky_note_2</mat-icon>
                            <span class="truncate">{{ ord.adminCallNote }}</span>
                          </p>
                        }
                        <div class="mt-1.5 flex items-center gap-3 text-[11px] font-medium">
                          <a
                            [href]="'tel:' + safePhone(ord.customerPhone)"
                            class="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-950"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                            <span>{{ i18n.bi('Call', 'কল') }}</span>
                          </a>
                          <a
                            [href]="waUrl(ord.customerPhone)"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chat</mat-icon>
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </td>

                      <td class="px-3 py-3 align-top">
                        <p
                          class="font-mono text-sm font-bold tabular-nums"
                          [class]="(ord.fraudSuccessRate ?? 100) < 65 ? 'text-red-600' : (ord.fraudSuccessRate ?? 100) < 82 ? 'text-amber-600' : 'text-emerald-700'"
                        >
                          {{ ord.fraudSuccessRate ?? 100 }}%
                        </p>
                        <button
                          type="button"
                          (click)="openFraudModal(ord)"
                          class="mt-1 text-[11px] font-medium text-zinc-600 underline decoration-zinc-300 hover:text-zinc-950"
                        >
                          {{ i18n.bi('Report', 'রিপোর্ট') }}
                        </button>
                      </td>

                      <td class="px-3 py-3 align-top">
                        <p class="font-mono font-semibold text-zinc-950 tabular-nums">৳{{ ord.grandTotal | number }}</p>
                        <p class="mt-0.5 text-[11px] text-zinc-500">
                          {{ ord.paymentMethod }} · {{ ord.paymentStatus }}
                        </p>
                        @if ((ord.advancePaid ?? 0) > 0 || ord.transactionId) {
                          <div class="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                            @if ((ord.advancePaid ?? 0) > 0) {
                              <span class="font-mono font-semibold text-emerald-700">
                                Adv ৳{{ ord.advancePaid | number }} · Due ৳{{ dueAmount(ord) | number }}
                              </span>
                            }
                            @if (ord.transactionId) {
                              <span class="font-mono text-zinc-600">({{ ord.transactionId }})</span>
                            }
                            <span
                              class="inline-flex items-center gap-0.5 font-semibold"
                              [class]="ord.advanceVerified ? 'text-emerald-700' : 'text-amber-700'"
                            >
                              <mat-icon class="!text-[12px] !w-3 !h-3">
                                {{ ord.advanceVerified ? 'verified' : 'pending' }}
                              </mat-icon>
                              <span>{{ ord.advanceVerified ? i18n.bi('Verified', 'ভেরিফায়েড') : i18n.bi('Unverified', 'পেন্ডিং') }}</span>
                            </span>
                          </div>
                        }
                        <p class="mt-0.5 text-[11px] text-zinc-500 truncate max-w-[180px]">
                          {{ ord.items[0]?.name }} {{ ord.items.length > 1 ? '+' + (ord.items.length - 1) : '' }}
                        </p>
                      </td>

                      <td class="px-3 py-3 align-top">
                        @if (ord.courierName) {
                          <p class="font-medium text-zinc-950">{{ ord.courierName }}</p>
                          <p class="font-mono text-[11px] text-zinc-500">{{ ord.trackingCode }}</p>
                        } @else if (ord.orderStatus !== 'CANCELLED' && ord.orderStatus !== 'RETURN') {
                          <button
                            type="button"
                            (click)="openCourierModal(ord)"
                            class="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">local_shipping</mat-icon>
                            <span>{{ i18n.bi('Book Parcel', 'পার্সেল বুক') }}</span>
                          </button>
                        } @else {
                          <span class="text-[11px] text-zinc-400">—</span>
                        }
                      </td>

                      <td class="px-3 py-3 align-top">
                        <select
                          [value]="ord.orderStatus"
                          [disabled]="ord.orderStatus === 'CANCELLED' || ord.orderStatus === 'RETURN'"
                          (change)="changeStatus(ord, $any($event.target).value)"
                          class="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-900 disabled:opacity-60"
                        >
                          @if (ord.orderStatus === 'SHIPPED') {
                            <option value="SHIPPED" disabled>SHIPPED (Legacy)</option>
                          }
                          @for (st of editableStatuses; track st) {
                            <option [value]="st">{{ st }}</option>
                          }
                        </select>
                        @if (pixelBadgeFor(ord); as badge) {
                          <p class="mt-1 text-[10px] font-medium" [class]="badge.toneClass">
                            {{ i18n.bi(badge.label, badge.labelBn) }}
                          </p>
                        }
                      </td>

                      <td class="px-3 py-3 align-top text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                          <a
                            [routerLink]="['/admin/ai-call-agent']"
                            [queryParams]="{ orderId: ord.id }"
                            class="inline-flex items-center gap-1 rounded border border-violet-200 bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">record_voice_over</mat-icon>
                            <span>{{ i18n.bi('AI Call', 'AI কল') }}</span>
                          </a>
                          <button
                            type="button"
                            (click)="openDetailModal(ord)"
                            class="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">edit_note</mat-icon>
                            <span>{{ i18n.bi('Edit', 'এডিট') }}</span>
                          </button>
                          <button
                            type="button"
                            (click)="openSingleInvoice(ord)"
                            class="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100"
                          >
                            <mat-icon class="!text-[14px] !w-3.5 !h-3.5">receipt_long</mat-icon>
                            <span>{{ i18n.bi('Invoice', 'ইনভয়েস') }}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- Mobile Order Cards (Full Desktop Parity) -->
          <div class="space-y-3 md:hidden">
            <div class="flex items-center justify-between px-1 text-xs text-zinc-600">
              <label class="inline-flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  [checked]="allVisibleSelected()"
                  (change)="toggleSelectAllVisible($any($event.target).checked)"
                  class="h-4 w-4 rounded border-zinc-300 text-zinc-950"
                />
                <span>{{ i18n.bi('Select all visible', 'সবগুলো নির্বাচন করুন') }} ({{ filteredOrders().length }})</span>
              </label>
            </div>

            @for (ord of filteredOrders(); track ord.id) {
              <div
                class="rounded-xl border bg-white p-4 text-xs space-y-3 transition-colors"
                [class]="isSelected(ord.id) ? 'border-zinc-950 bg-zinc-50/70' : 'border-zinc-200'"
              >
                <!-- Card Top Row: Checkbox + Order # + Date + Total -->
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      [checked]="isSelected(ord.id)"
                      (change)="toggleOrderSelection(ord.id, $any($event.target).checked)"
                      class="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-950 shrink-0"
                    />
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          (click)="openDetailModal(ord)"
                          class="font-mono font-bold text-zinc-950 underline decoration-zinc-300 underline-offset-2"
                        >
                          {{ ord.orderNumber }}
                        </button>
                        <span class="text-[11px] font-medium" [class]="ord.isRepeatCustomer ? 'text-amber-700' : 'text-emerald-700'">
                          {{ ord.isRepeatCustomer ? i18n.bi('Old', 'পুরাতন') + ' · ' + (ord.previousOrderCount || 1) : i18n.bi('New', 'নতুন') }}
                        </span>
                      </div>
                      <p class="mt-0.5 text-[11px] text-zinc-500">
                        {{ formatDate(ord.createdAt).date }} · {{ formatDate(ord.createdAt).time }}
                      </p>
                    </div>
                  </div>

                  <div class="text-right shrink-0">
                    <p class="font-mono font-bold text-zinc-950 tabular-nums">৳{{ ord.grandTotal | number }}</p>
                    <p class="text-[10px] text-zinc-500">{{ ord.paymentMethod }} · {{ ord.paymentStatus }}</p>
                  </div>
                </div>

                <!-- Customer Info + Fraud Score -->
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-semibold text-zinc-950 truncate">{{ ord.customerName }}</p>
                    <p class="font-mono text-zinc-700">{{ ord.customerPhone }}</p>
                    <p class="mt-0.5 text-[11px] text-zinc-500 line-clamp-2">{{ ord.customerAddress }}</p>
                  </div>
                  <button
                    type="button"
                    (click)="openFraudModal(ord)"
                    class="shrink-0 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-right"
                  >
                    <p
                      class="font-mono text-xs font-bold tabular-nums"
                      [class]="(ord.fraudSuccessRate ?? 100) < 65 ? 'text-red-600' : (ord.fraudSuccessRate ?? 100) < 82 ? 'text-amber-600' : 'text-emerald-700'"
                    >
                      {{ ord.fraudSuccessRate ?? 100 }}%
                    </p>
                    <p class="text-[10px] text-zinc-500">{{ i18n.bi('Fraud', 'ফ্রড') }}</p>
                  </button>
                </div>

                <!-- Items + Advance / TrxID + Admin Call Note -->
                <div class="space-y-1.5 rounded-lg bg-zinc-50 p-2.5 text-[11px]">
                  <p class="text-zinc-700 truncate">
                    <strong>{{ i18n.bi('Items', 'পণ্য') }}:</strong>
                    {{ ord.items[0]?.name }} {{ ord.items.length > 1 ? '+' + (ord.items.length - 1) + ' more' : '' }}
                  </p>
                  @if ((ord.advancePaid ?? 0) > 0 || ord.transactionId) {
                    <div class="flex flex-wrap items-center gap-1.5">
                      @if ((ord.advancePaid ?? 0) > 0) {
                        <span class="font-mono font-semibold text-emerald-700">
                          Adv ৳{{ ord.advancePaid | number }} · Due ৳{{ dueAmount(ord) | number }}
                        </span>
                      }
                      @if (ord.transactionId) {
                        <span class="font-mono text-zinc-600">TrxID: {{ ord.transactionId }}</span>
                      }
                      <span
                        class="inline-flex items-center gap-0.5 font-semibold"
                        [class]="ord.advanceVerified ? 'text-emerald-700' : 'text-amber-700'"
                      >
                        <mat-icon class="!text-[12px] !w-3 !h-3">
                          {{ ord.advanceVerified ? 'verified' : 'pending' }}
                        </mat-icon>
                        <span>{{ ord.advanceVerified ? i18n.bi('Verified', 'ভেরিফায়েড') : i18n.bi('Unverified', 'পেন্ডিং') }}</span>
                      </span>
                    </div>
                  }
                  @if (ord.courierName) {
                    <p class="text-zinc-700">
                      <strong>{{ ord.courierName }}:</strong>
                      <span class="font-mono ml-1">{{ ord.trackingCode }}</span>
                    </p>
                  }
                  @if (ord.adminCallNote) {
                    <p class="flex items-center gap-1 text-amber-900">
                      <mat-icon class="!text-[13px] !w-3.5 !h-3.5 shrink-0">sticky_note_2</mat-icon>
                      <span class="truncate">{{ ord.adminCallNote }}</span>
                    </p>
                  }
                </div>

                <!-- Status Select + Live Pixel Isolate Badge -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <select
                    [value]="ord.orderStatus"
                    [disabled]="ord.orderStatus === 'CANCELLED' || ord.orderStatus === 'RETURN'"
                    (change)="changeStatus(ord, $any($event.target).value)"
                    class="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 disabled:opacity-60"
                  >
                    @if (ord.orderStatus === 'SHIPPED') {
                      <option value="SHIPPED" disabled>SHIPPED (Legacy)</option>
                    }
                    @for (st of editableStatuses; track st) {
                      <option [value]="st">{{ st }}</option>
                    }
                  </select>

                  @if (pixelBadgeFor(ord); as badge) {
                    <span class="text-[11px] font-medium" [class]="badge.toneClass">
                      {{ i18n.bi(badge.label, badge.labelBn) }}
                    </span>
                  }
                </div>

                <!-- Full Mobile Action Bar (Call, WhatsApp, Book Parcel, Details/Edit, Invoice) -->
                <div class="flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2.5">
                  <a
                    [href]="'tel:' + safePhone(ord.customerPhone)"
                    class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                    <span>{{ i18n.bi('Call', 'কল') }}</span>
                  </a>

                  <a
                    [routerLink]="['/admin/ai-call-agent']"
                    [queryParams]="{ orderId: ord.id }"
                    class="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 font-semibold text-violet-800 hover:bg-violet-100"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">record_voice_over</mat-icon>
                    <span>{{ i18n.bi('AI Call', 'AI কল') }}</span>
                  </a>

                  <a
                    [href]="waUrl(ord.customerPhone)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chat</mat-icon>
                    <span>WhatsApp</span>
                  </a>

                  @if (!ord.courierName && ord.orderStatus !== 'CANCELLED' && ord.orderStatus !== 'RETURN') {
                    <button
                      type="button"
                      (click)="openCourierModal(ord)"
                      class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">local_shipping</mat-icon>
                      <span>{{ i18n.bi('Book Parcel', 'পার্সেল') }}</span>
                    </button>
                  }

                  <button
                    type="button"
                    (click)="openDetailModal(ord)"
                    class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">edit_note</mat-icon>
                    <span>{{ i18n.bi('Details', 'এডিট') }}</span>
                  </button>

                  <button
                    type="button"
                    (click)="openSingleInvoice(ord)"
                    class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">receipt_long</mat-icon>
                    <span>{{ i18n.bi('Invoice', 'ইনভয়েস') }}</span>
                  </button>
                </div>
              </div>
            }
          </div>
        }
      } @else {
        <!-- INCOMPLETE ORDERS UPGRADED VIEW -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          @for (tab of incompleteTabs; track tab.key) {
            <button
              type="button"
              (click)="incompleteFilter.set(tab.key)"
              class="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class]="
                incompleteFilter() === tab.key
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
              "
            >
              {{ i18n.bi(tab.label, tab.labelBn) }} ({{ countForIncompleteTab(tab.key) }})
            </button>
          }
        </div>

        <div class="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          @if (filteredIncompleteOrders().length === 0) {
            <p class="p-8 text-center text-xs text-zinc-500">
              {{ i18n.bi('No abandoned checkouts match this filter. When shoppers enter their phone at checkout without submitting, leads appear here live.', 'এই ফিল্টারে কোনো অসম্পূর্ণ চেকআউট নেই। ক্রেতা নাম্বার লিখে অর্ডার সাবমিট না করলে তা স্বয়ংক্রিয়ভাবে এখানে জমা হবে।') }}
            </p>
          } @else {
            <div class="divide-y divide-zinc-100">
              @for (inc of filteredIncompleteOrders(); track inc.id) {
                <div class="flex flex-col gap-3 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <p class="font-semibold text-zinc-950">
                        {{ inc.customerName || i18n.bi('Guest Shopper', 'অতিথি ক্রেতা') }}
                        · <span class="font-mono">{{ inc.customerPhone }}</span>
                      </p>
                      <span
                        class="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                        [class]="
                          inc.status === 'RECOVERED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inc.status === 'CONTACTED'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        "
                      >
                        {{ inc.status }}
                      </span>
                      <span class="text-[11px] text-zinc-400">
                        {{ formatDate(inc.createdAt).full }}
                      </span>
                    </div>
                    <p class="text-zinc-600">
                      {{ inc.cartSummary || i18n.bi('Checkout items', 'চেকআউট পণ্য') }}
                      · <strong class="font-mono text-zinc-900">Est. ৳{{ inc.estimatedTotal | number }}</strong>
                    </p>
                    @if (inc.customerAddress) {
                      <p class="text-[11px] text-zinc-500 truncate max-w-lg">{{ inc.customerAddress }}</p>
                    }
                    @if (inc.note) {
                      <p class="text-[11px] text-amber-800">{{ inc.note }}</p>
                    }
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    @if (inc.status !== 'RECOVERED') {
                      <button
                        type="button"
                        (click)="openCreateOrderModal(inc)"
                        class="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 font-medium text-white hover:bg-zinc-800"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">add_shopping_cart</mat-icon>
                        <span>{{ i18n.bi('Convert to Order', 'অর্ডারে কনভার্ট') }}</span>
                      </button>
                    }

                    @if (inc.status === 'ABANDONED') {
                      <button
                        type="button"
                        (click)="markIncomplete(inc, 'CONTACTED')"
                        class="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-medium text-blue-800 hover:bg-blue-100"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">phone_in_talk</mat-icon>
                        <span>{{ i18n.bi('Contacted', 'যোগাযোগ হয়েছে') }}</span>
                      </button>
                    }

                    @if (inc.status !== 'RECOVERED') {
                      <button
                        type="button"
                        (click)="markIncomplete(inc, 'RECOVERED')"
                        class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800 hover:bg-emerald-100"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">check_circle</mat-icon>
                        <span>{{ i18n.bi('Recovered', 'রিকভার্ড') }}</span>
                      </button>
                    }

                    <a
                      [routerLink]="['/admin/ai-call-agent']"
                      [queryParams]="{ incompleteId: inc.id }"
                      class="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 font-semibold text-violet-800 hover:bg-violet-100"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">record_voice_over</mat-icon>
                      <span>{{ i18n.bi('AI Recover Call', 'AI রিকভারি কল') }}</span>
                    </a>

                    <a
                      [href]="waUrl(inc.customerPhone)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chat</mat-icon>
                      <span>WhatsApp</span>
                    </a>

                    <a
                      [href]="'tel:' + safePhone(inc.customerPhone)"
                      class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">call</mat-icon>
                      <span>{{ i18n.bi('Call', 'কল') }}</span>
                    </a>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- ORDER DETAILS & SAFE EDIT MODAL -->
      @if (detailModalOrder(); as dOrd) {
        <app-order-detail-edit-modal
          [order]="dOrd"
          [products]="tenantAdmin.products()"
          [tenant]="saas.activeTenant()"
          [pixelBadge]="pixelBadgeFor(dOrd)"
          [saving]="detailSaving()"
          (closed)="detailModalOrder.set(null)"
          (saved)="saveOrderDetails(dOrd, $event)"
        />
      }

      <!-- + CREATE ORDER / CONVERT INCOMPLETE LEAD MODAL -->
      @if (createModalOpen()) {
        <app-create-order-modal
          [products]="tenantAdmin.products()"
          [tenant]="saas.activeTenant()"
          [prefillIncomplete]="convertingIncomplete()"
          [creating]="creatingOrder()"
          (closed)="closeCreateOrderModal()"
          (created)="submitManualOrder($event)"
        />
      }

      <!-- SINGLE / BULK INVOICE MODAL -->
      @if (invoiceOrders().length > 0) {
        <app-bulk-invoice-modal
          [orders]="invoiceOrders()"
          [tenant]="saas.activeTenant()"
          (closed)="invoiceOrders.set([])"
        />
      }

      <!-- FRAUD DETAILS MODAL -->
      @if (fraudModalOrder(); as fOrd) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close modal" (click)="fraudModalOrder.set(null)" class="fixed inset-0 bg-black/50"></button>
          <div role="dialog" aria-modal="true" class="relative z-10 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div class="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div>
                <h3 class="text-sm font-semibold text-zinc-950">Courier Fraud Report · {{ fOrd.customerPhone }}</h3>
                <p class="text-xs text-zinc-500">{{ fOrd.customerName }} ({{ fOrd.orderNumber }})</p>
              </div>
              <button type="button" (click)="fraudModalOrder.set(null)" class="text-zinc-400 hover:text-zinc-900">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <div class="mt-4 space-y-3 text-xs">
              @if (fraudLoading()) {
                <p class="text-zinc-500">{{ i18n.bi('Querying live Bangladesh courier parcel history...', 'লাইভ কুরিয়ার পার্সেল হিস্টোরি যাচাই করা হচ্ছে...') }}</p>
              } @else if (fraudResult(); as res) {
                <div class="flex items-center justify-between rounded-lg bg-zinc-50 border border-zinc-200 p-3">
                  <div>
                    <p class="text-zinc-500">{{ i18n.bi('Delivery Success Rate', 'ডেলিভারি সাকসেস রেট') }}</p>
                    <p class="font-mono text-2xl font-bold tabular-nums" [class]="res.successRate < 65 ? 'text-red-600' : 'text-emerald-700'">
                      {{ res.successRate }}%
                    </p>
                  </div>
                  <div class="text-right font-mono tabular-nums">
                    <p>Total: {{ res.totalParcels }}</p>
                    <p class="text-emerald-700">Delivered: {{ res.delivered }}</p>
                    <p class="text-red-600">Cancelled: {{ res.cancelled }}</p>
                  </div>
                </div>

                <div class="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                  @for (c of res.couriers; track c.name) {
                    <div class="flex items-center justify-between px-3 py-2">
                      <span class="font-medium text-zinc-900">{{ c.name }}</span>
                      <span class="font-mono tabular-nums text-zinc-600">
                        {{ c.delivered }}/{{ c.total }} ({{ c.successRate }}%)
                      </span>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- SINGLE COURIER BOOKING & LIVE TRACKING MODAL -->
      @if (courierModalOrder(); as cOrd) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close modal" (click)="courierModalOrder.set(null)" class="fixed inset-0 bg-black/50"></button>
          <div role="dialog" aria-modal="true" class="relative z-10 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl text-xs space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold text-zinc-950">
                  {{ i18n.bi('Courier Dispatch & Auto-Tracking', 'কুরিয়ার ডিসপ্যাচ ও অটো-ট্র্যাকিং') }} · {{ cOrd.orderNumber }}
                </h3>
                <p class="mt-0.5 text-[11px] text-zinc-500">
                  {{ cOrd.customerName }} · {{ cOrd.customerPhone }} · COD ৳{{ (cOrd.paymentStatus === 'PAID' ? 0 : Math.max(0, cOrd.grandTotal - (cOrd.advancePaid || 0))) | number }}
                </p>
              </div>
              <button type="button" (click)="courierModalOrder.set(null)" class="text-zinc-400 hover:text-zinc-900">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <form [formGroup]="courierForm" (ngSubmit)="submitCourier(cOrd)" class="space-y-3">
              <label class="block font-medium text-zinc-700">
                <span>{{ i18n.bi('Select Courier Partner', 'কুরিয়ার পার্টনার নির্বাচন করুন') }}</span>
                <select formControlName="courierName" class="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2">
                  <option value="Steadfast">Steadfast Courier</option>
                  <option value="Pathao">Pathao Courier</option>
                  <option value="RedX">RedX Logistics</option>
                </select>
              </label>

              <label class="block font-medium text-zinc-700">
                <span>{{ i18n.bi('Manual Tracking Code (Leave blank for Live/Sandbox API Booking)', 'ম্যানুয়াল ট্র্যাকিং কোড (API বুকিংয়ের জন্য খালি রাখুন)') }}</span>
                <input
                  formControlName="trackingCode"
                  placeholder="Auto-generated via Steadfast / Pathao / RedX API"
                  class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono placeholder:font-sans placeholder:text-zinc-400"
                />
              </label>

              <button
                type="submit"
                [disabled]="courierBusy()"
                class="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-950 py-2.5 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">local_shipping</mat-icon>
                <span>
                  {{
                    courierBusy()
                      ? i18n.bi('Booking Parcel...', 'বুক হচ্ছে...')
                      : i18n.bi('Book via Courier API & Notify Buyer', 'কুরিয়ার এপিআই-এ বুক করুন ও এসএমএস পাঠান')
                  }}
                </span>
              </button>
            </form>

            @if (cOrd.trackingCode) {
              <div class="border-t border-zinc-200 pt-3 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[11px] font-semibold text-zinc-900">
                      {{ i18n.bi('Active Consignment', 'সক্রিয় কনসাইনমেন্ট') }}: {{ cOrd.courierName }}
                    </p>
                    <p class="font-mono text-[11px] text-zinc-600">{{ cOrd.trackingCode }}</p>
                  </div>
                  <button
                    type="button"
                    [disabled]="courierBusy()"
                    (click)="syncLiveCourierStatus(cOrd)"
                    class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">sync</mat-icon>
                    <span>{{ i18n.bi('Sync Status', 'স্ট্যাটাস সিঙ্ক') }}</span>
                  </button>
                </div>

                <div class="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 space-y-2">
                  <p class="text-[11px] font-semibold text-amber-950">
                    {{ i18n.bi('Test Auto-Status Webhook Pipeline', 'অটো-স্ট্যাটাস ওয়েবহুক টেস্ট করুন') }}
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      [disabled]="courierBusy()"
                      (click)="simulateCourierStatus(cOrd, 'in_transit')"
                      class="rounded-md border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                      In Transit
                    </button>
                    <button
                      type="button"
                      [disabled]="courierBusy()"
                      (click)="simulateCourierStatus(cOrd, 'delivered')"
                      class="rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                    >
                      Delivered (+SMS &amp; Pixel)
                    </button>
                    <button
                      type="button"
                      [disabled]="courierBusy()"
                      (click)="simulateCourierStatus(cOrd, 'returned')"
                      class="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Returned (+Restock)
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- BATCH COURIER BOOKING MODAL -->
      @if (batchCourierModalOpen()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close modal" (click)="batchCourierModalOpen.set(false)" class="fixed inset-0 bg-black/50"></button>
          <div role="dialog" aria-modal="true" class="relative z-10 w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl text-xs">
            <h3 class="text-sm font-semibold text-zinc-950">
              {{ i18n.bi('Batch Courier Booking', 'ব্যাচ কুরিয়ার বুকিং') }} ({{ selectedCount() }})
            </h3>
            <p class="mt-1 text-zinc-500">
              {{
                i18n.bi(
                  'Unbooked active orders in your selection will be dispatched with auto-generated tracking codes. Already booked or cancelled/returned orders are skipped safely.',
                  'নির্বাচিত অ্যাক্টিভ ও আনবুকড অর্ডারগুলো অটো ট্র্যাকিং কোডসহ কুরিয়ারে পাঠানো হবে। ইতিমধ্যে বুকড বা বাতিল অর্ডার নিরাপদে স্কিপ হবে।'
                )
              }}
            </p>
            <form [formGroup]="batchCourierForm" (ngSubmit)="submitBatchCourier()" class="mt-4 space-y-3">
              <label class="block font-medium text-zinc-700">
                <span>{{ i18n.bi('Courier Partner', 'কুরিয়ার পার্টনার') }}</span>
                <select formControlName="courierName" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2">
                  <option value="Steadfast">Steadfast Courier</option>
                  <option value="Pathao">Pathao Courier</option>
                  <option value="RedX">RedX Logistics</option>
                </select>
              </label>
              <div class="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  (click)="batchCourierModalOpen.set(false)"
                  class="rounded-lg border border-zinc-200 px-3 py-1.5 font-medium text-zinc-700"
                >
                  {{ i18n.bi('Cancel', 'বাতিল') }}
                </button>
                <button
                  type="submit"
                  [disabled]="bulkWorking()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <mat-icon class="!text-[15px] !w-4 !h-4">local_shipping</mat-icon>
                  <span>{{ bulkWorking() ? i18n.bi('Booking...', 'বুক হচ্ছে...') : i18n.bi('Dispatch Batch', 'ব্যাচ পাঠান') }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminOrdersPage {
  readonly saas = inject(SaasStoreService);
  readonly tenantAdmin = inject(TenantAdminService);
  readonly i18n = inject(AdminI18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);

  // Strictly bound to route data (/admin/orders vs /admin/orders/incomplete)
  readonly isIncompleteRoute = toSignal(
    this.route.data.pipe(map((d) => Boolean(d['incomplete']))),
    { initialValue: Boolean(this.route.snapshot.data['incomplete']) },
  );

  // Filter & Search Signals
  readonly statusFilter = signal<string>('ALL');
  readonly searchQuery = signal<string>('');
  readonly datePreset = signal<DatePreset>('ALL');
  readonly customDateFrom = signal<string>('');
  readonly customDateTo = signal<string>('');
  readonly incompleteFilter = signal<IncompleteFilter>('ALL');

  // Bulk Selection & Action Signals
  readonly selectedOrderIds = signal<Set<string>>(new Set());
  readonly bulkTargetStatus = signal<OrderStatus>('CONFIRMED');
  readonly bulkWorking = signal<boolean>(false);
  readonly batchCourierModalOpen = signal<boolean>(false);

  // Modal Signals
  readonly detailModalOrder = signal<StoreOrder | null>(null);
  readonly detailSaving = signal<boolean>(false);
  readonly createModalOpen = signal<boolean>(false);
  readonly convertingIncomplete = signal<IncompleteOrder | null>(null);
  readonly creatingOrder = signal<boolean>(false);
  readonly fraudModalOrder = signal<StoreOrder | null>(null);
  readonly fraudLoading = signal(false);
  readonly fraudResult = signal<FraudCheckResult | null>(null);
  readonly courierModalOrder = signal<StoreOrder | null>(null);
  readonly courierBusy = signal<boolean>(false);
  readonly invoiceOrders = signal<StoreOrder[]>([]);
  readonly Math = Math;

  // Legacy 'SHIPPED' intentionally excluded from editable dropdown options
  readonly editableStatuses: OrderStatus[] = [
    'PENDING',
    'CONFIRMED',
    'PROCESSING',
    'SENT_TO_COURIER',
    'DELIVERED',
    'HOLD',
    'CANCELLED',
    'RETURN',
  ];

  readonly statusTabs = [
    { key: 'ALL', label: 'All', labelBn: 'সব' },
    { key: 'UNREAD', label: 'Unread', labelBn: 'নতুন' },
    { key: 'PENDING', label: 'Pending', labelBn: 'পেন্ডিং' },
    { key: 'CONFIRMED', label: 'Confirmed', labelBn: 'কনফার্মড' },
    { key: 'PROCESSING', label: 'Processing', labelBn: 'প্রসেসিং' },
    { key: 'SENT_TO_COURIER', label: 'Courier', labelBn: 'কুরিয়ারে' },
    { key: 'DELIVERED', label: 'Delivered', labelBn: 'ডেলিভার্ড' },
    { key: 'HOLD', label: 'Hold', labelBn: 'হোল্ড' },
    { key: 'CANCELLED', label: 'Cancelled', labelBn: 'বাতিল' },
    { key: 'RETURN', label: 'Return', labelBn: 'রিটার্ন' },
  ];

  readonly datePresets: { key: DatePreset; label: string; labelBn: string }[] = [
    { key: 'ALL', label: 'All Time', labelBn: 'সব সময়' },
    { key: 'TODAY', label: 'Today', labelBn: 'আজ' },
    { key: 'YESTERDAY', label: 'Yesterday', labelBn: 'গতকাল' },
    { key: '7D', label: 'Last 7d', labelBn: '৭ দিন' },
    { key: '30D', label: 'Last 30d', labelBn: '৩০ দিন' },
    { key: 'CUSTOM', label: 'Custom', labelBn: 'কাস্টম' },
  ];

  readonly incompleteTabs: { key: IncompleteFilter; label: string; labelBn: string }[] = [
    { key: 'ALL', label: 'All Leads', labelBn: 'সব লিড' },
    { key: 'ABANDONED', label: 'Abandoned', labelBn: 'অসম্পূর্ণ' },
    { key: 'CONTACTED', label: 'Contacted', labelBn: 'যোগাযোগ হয়েছে' },
    { key: 'RECOVERED', label: 'Recovered', labelBn: 'রিকভার্ড' },
  ];

  readonly courierForm = this.formBuilder.nonNullable.group({
    courierName: ['Steadfast'],
    trackingCode: [''],
  });

  readonly batchCourierForm = this.formBuilder.nonNullable.group({
    courierName: ['Steadfast'],
  });

  // Live Meta Pixel Isolate state (hidden when disabled)
  readonly isPixelIsolateEnabled = computed<boolean>(
    () =>
      this.tenantAdmin.pixelSettings()?.isolationEnabled ??
      this.saas.activeTenant()?.pixelPublicConfig?.isolateModeEnabled ??
      false,
  );

  readonly pixelEventsByOrderId = computed<Map<string, PixelIsolateEvent>>(() => {
    const mapByOrder = new Map<string, PixelIsolateEvent>();
    for (const evt of this.tenantAdmin.pixelEvents()) {
      if (evt.orderId && !mapByOrder.has(evt.orderId)) {
        mapByOrder.set(evt.orderId, evt);
      }
    }
    return mapByOrder;
  });

  readonly dateFilteredOrders = computed(() => {
    const preset = this.datePreset();
    const orders = this.tenantAdmin.orders();
    if (preset === 'ALL') return orders;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const msPerDay = 86_400_000;

    return orders.filter((o) => {
      const dt = parseOrderDate(o.createdAt);
      if (!dt) return false;
      const ts = dt.getTime();
      switch (preset) {
        case 'TODAY':
          return ts >= startOfToday;
        case 'YESTERDAY':
          return ts >= startOfToday - msPerDay && ts < startOfToday;
        case '7D':
          return ts >= startOfToday - 6 * msPerDay;
        case '30D':
          return ts >= startOfToday - 29 * msPerDay;
        case 'CUSTOM': {
          const from = this.customDateFrom();
          const to = this.customDateTo();
          if (from) {
            const fromTs = new Date(`${from}T00:00:00`).getTime();
            if (!Number.isNaN(fromTs) && ts < fromTs) return false;
          }
          if (to) {
            const toTs = new Date(`${to}T23:59:59.999`).getTime();
            if (!Number.isNaN(toTs) && ts > toTs) return false;
          }
          return true;
        }
        default:
          return true;
      }
    });
  });

  readonly filteredOrders = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const st = this.statusFilter();
    return this.dateFilteredOrders().filter((o) => {
      if (st === 'UNREAD' && o.isRead) return false;
      if (st !== 'ALL' && st !== 'UNREAD' && o.orderStatus !== st) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.customerAddress.toLowerCase().includes(q) ||
        (o.transactionId?.toLowerCase().includes(q) ?? false) ||
        (o.adminCallNote?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  readonly filteredIncompleteOrders = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const st = this.incompleteFilter();
    return this.tenantAdmin.incompleteOrders().filter((inc) => {
      if (st !== 'ALL' && inc.status !== st) return false;
      if (!q) return true;
      return (
        (inc.customerName?.toLowerCase().includes(q) ?? false) ||
        inc.customerPhone.includes(q) ||
        (inc.customerAddress?.toLowerCase().includes(q) ?? false) ||
        (inc.cartSummary?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  readonly selectedOrders = computed(() => {
    const ids = this.selectedOrderIds();
    return this.filteredOrders().filter((o) => ids.has(o.id));
  });

  readonly selectedCount = computed(() => this.selectedOrders().length);

  readonly allVisibleSelected = computed(() => {
    const visible = this.filteredOrders();
    if (visible.length === 0) return false;
    const ids = this.selectedOrderIds();
    return visible.every((o) => ids.has(o.id));
  });

  setDatePreset(preset: DatePreset): void {
    this.datePreset.set(preset);
  }

  countForTab(key: string): number {
    const all = this.dateFilteredOrders();
    if (key === 'ALL') return all.length;
    if (key === 'UNREAD') return all.filter((o) => !o.isRead).length;
    return all.filter((o) => o.orderStatus === key).length;
  }

  countForIncompleteTab(key: IncompleteFilter): number {
    const all = this.tenantAdmin.incompleteOrders();
    if (key === 'ALL') return all.length;
    return all.filter((i) => i.status === key).length;
  }

  formatDate(raw: unknown) {
    return formatOrderDateTime(raw);
  }

  safePhone(raw: string): string {
    return digitsOnlyPhone(raw);
  }

  waUrl(raw: string): string {
    return whatsappUrlForBdPhone(raw);
  }

  dueAmount(ord: StoreOrder): number {
    return netCodDue(ord);
  }

  pixelBadgeFor(ord: StoreOrder): LivePixelBadge | null {
    return resolveLivePixelBadge(ord, this.isPixelIsolateEnabled(), this.pixelEventsByOrderId());
  }

  isSelected(orderId: string): boolean {
    return this.selectedOrderIds().has(orderId);
  }

  toggleOrderSelection(orderId: string, checked: boolean): void {
    this.selectedOrderIds.update((prev) => {
      const next = new Set(prev);
      if (checked) next.add(orderId);
      else next.delete(orderId);
      return next;
    });
  }

  toggleSelectAllVisible(checked: boolean): void {
    if (!checked) {
      this.clearSelection();
      return;
    }
    const next = new Set<string>(this.filteredOrders().map((o) => o.id));
    this.selectedOrderIds.set(next);
  }

  clearSelection(): void {
    this.selectedOrderIds.set(new Set());
  }

  async changeStatus(ord: StoreOrder, status: OrderStatus): Promise<void> {
    try {
      await this.tenantAdmin.updateOrderStatus(ord, status);
      this.toast.show(
        `Order ${ord.orderNumber} → ${status}`,
        this.isPixelIsolateEnabled() && (status === 'CONFIRMED' || status === 'DELIVERED')
          ? 'Meta Pixel Isolate lifecycle synced.'
          : undefined,
        'success',
      );
    } catch (err) {
      this.toast.show(
        'Status update failed',
        err instanceof Error ? err.message : 'Please try again.',
        'danger',
      );
    }
  }

  async applyBulkStatus(): Promise<void> {
    const targets = this.selectedOrders();
    if (targets.length === 0) return;
    this.bulkWorking.set(true);
    try {
      const res = await this.tenantAdmin.bulkUpdateOrderStatus(targets, this.bulkTargetStatus());
      this.toast.show(
        `Bulk status → ${this.bulkTargetStatus()}`,
        `${res.updated} updated${res.skipped ? `, ${res.skipped} skipped (locked or unchanged)` : ''}.`,
        'success',
      );
      this.clearSelection();
    } catch (err) {
      this.toast.show(
        'Bulk update failed',
        err instanceof Error ? err.message : 'Some orders could not be updated.',
        'danger',
      );
    } finally {
      this.bulkWorking.set(false);
    }
  }

  openBatchCourierModal(): void {
    if (this.selectedCount() === 0) return;
    this.batchCourierModalOpen.set(true);
  }

  async submitBatchCourier(): Promise<void> {
    const targets = this.selectedOrders();
    if (targets.length === 0) return;
    const courierName = this.batchCourierForm.controls.courierName.value;
    this.bulkWorking.set(true);
    try {
      const res = await this.tenantAdmin.batchBookCourier(targets, courierName);
      this.batchCourierModalOpen.set(false);
      this.clearSelection();
      this.toast.show(
        `Batch Courier (${courierName} · ${res.modeLabel === 'LIVE' ? 'Live API' : 'Sandbox'})`,
        `${res.booked} booked${res.skipped ? `, ${res.skipped} skipped` : ''}. Buyer alerts queued.`,
        res.booked > 0 ? 'success' : 'warning',
      );
    } catch (err) {
      this.toast.show(
        'Batch courier failed',
        err instanceof Error ? err.message : 'Could not book batch.',
        'danger',
      );
    } finally {
      this.bulkWorking.set(false);
    }
  }

  openBulkInvoicePrint(): void {
    const targets = this.selectedOrders();
    if (targets.length === 0) return;
    this.invoiceOrders.set(targets);
  }

  openSingleInvoice(ord: StoreOrder): void {
    this.invoiceOrders.set([ord]);
  }

  openDetailModal(ord: StoreOrder): void {
    this.detailModalOrder.set(ord);
  }

  async saveOrderDetails(ord: StoreOrder, patch: OrderEditPatch): Promise<void> {
    this.detailSaving.set(true);
    try {
      const updated = await this.tenantAdmin.updateOrderDetails(ord, patch);
      this.detailModalOrder.set(null);
      this.toast.show(
        `Saved ${updated.orderNumber}`,
        'Order details, totals & call notes updated.',
        'success',
      );
    } catch (err) {
      this.toast.show(
        'Failed to save changes',
        err instanceof Error ? err.message : 'Please check inputs and try again.',
        'danger',
      );
    } finally {
      this.detailSaving.set(false);
    }
  }

  openCreateOrderModal(inc: IncompleteOrder | null): void {
    this.convertingIncomplete.set(inc);
    this.createModalOpen.set(true);
  }

  closeCreateOrderModal(): void {
    this.createModalOpen.set(false);
    this.convertingIncomplete.set(null);
  }

  async submitManualOrder(input: ManualOrderInput): Promise<void> {
    this.creatingOrder.set(true);
    try {
      const created = await this.tenantAdmin.createManualOrder(input);
      this.closeCreateOrderModal();
      this.toast.show(
        `Order ${created.orderNumber} created`,
        input.sourceIncompleteId
          ? 'Incomplete checkout marked as RECOVERED.'
          : `Total ৳${created.grandTotal} · ${created.orderStatus}`,
        'success',
      );
    } catch (err) {
      this.toast.show(
        'Could not create order',
        err instanceof Error ? err.message : 'Please check inputs.',
        'danger',
      );
    } finally {
      this.creatingOrder.set(false);
    }
  }

  async markIncomplete(inc: IncompleteOrder, status: IncompleteOrder['status']): Promise<void> {
    try {
      await this.tenantAdmin.updateIncompleteStatus(inc, status);
      this.toast.show(
        `Lead marked ${status}`,
        `${inc.customerName || inc.customerPhone}`,
        'success',
      );
    } catch (err) {
      this.toast.show(
        'Update failed',
        err instanceof Error ? err.message : 'Please try again.',
        'danger',
      );
    }
  }

  async openFraudModal(ord: StoreOrder): Promise<void> {
    this.fraudModalOrder.set(ord);
    this.fraudLoading.set(true);
    try {
      const res = await this.tenantAdmin.runFraudLookup(ord.customerPhone);
      this.fraudResult.set(res);
    } catch {
      this.toast.show('Fraud check failed', 'Could not fetch courier data.', 'warning');
    } finally {
      this.fraudLoading.set(false);
    }
  }

  openCourierModal(ord: StoreOrder): void {
    this.courierForm.patchValue({
      courierName: ord.courierName || 'Steadfast',
      trackingCode: '',
    });
    this.courierModalOrder.set(ord);
    void this.tenantAdmin.refreshCourierOverview(ord.tenantId);
  }

  async submitCourier(ord: StoreOrder): Promise<void> {
    if (this.courierBusy()) return;
    const v = this.courierForm.getRawValue();
    this.courierBusy.set(true);
    try {
      const parcel = await this.tenantAdmin.bookCourierSingle(ord, v.courierName, {
        manualTrackingCode: v.trackingCode.trim() || undefined,
      });
      this.courierModalOrder.set(null);
      if (parcel) {
        this.toast.show(
          `Booked via ${parcel.courierName} (${parcel.mode === 'LIVE' ? 'Live API' : 'Sandbox'})`,
          `Tracking: ${parcel.trackingCode} · Buyer alert queued.`,
          'success',
        );
      } else {
        this.toast.show('Dispatched to Courier', `${v.courierName} · ${v.trackingCode}`, 'success');
      }
    } catch (err) {
      this.toast.show(
        'Courier booking failed',
        err instanceof Error ? err.message : 'Please try again.',
        'danger',
      );
    } finally {
      this.courierBusy.set(false);
    }
  }

  async syncLiveCourierStatus(ord: StoreOrder): Promise<void> {
    if (this.courierBusy()) return;
    this.courierBusy.set(true);
    try {
      const res = await this.tenantAdmin.syncCourierParcelForOrder(ord);
      this.toast.show(
        `Courier Synced (${res.mappedStatus})`,
        `Latest provider status: ${res.rawStatus}`,
        'success',
      );
      if (res.mappedStatus === 'DELIVERED' || res.mappedStatus === 'RETURN') {
        this.courierModalOrder.set(null);
      }
    } catch (err) {
      this.toast.show(
        'Status sync failed',
        err instanceof Error ? err.message : 'Please try again.',
        'warning',
      );
    } finally {
      this.courierBusy.set(false);
    }
  }

  async simulateCourierStatus(ord: StoreOrder, status: 'in_transit' | 'delivered' | 'returned'): Promise<void> {
    if (this.courierBusy()) return;
    this.courierBusy.set(true);
    try {
      const res = await this.tenantAdmin.simulateCourierWebhookForOrder(ord, status);
      this.toast.show(
        `Webhook Applied → ${res.mappedStatus}`,
        `Order ${ord.orderNumber} updated & buyer tracking timeline refreshed.`,
        'success',
      );
      if (status === 'delivered' || status === 'returned') {
        this.courierModalOrder.set(null);
      }
    } catch (err) {
      this.toast.show(
        'Webhook simulation failed',
        err instanceof Error ? err.message : 'Book parcel first to test webhooks.',
        'warning',
      );
    } finally {
      this.courierBusy.set(false);
    }
  }

  private escapeCsvCell(raw: string): string {
    const trimmed = raw ?? '';
    const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
    return `"${neutralized.replace(/"/g, '""')}"`;
  }

  exportCsv(): void {
    const rows = [
      [
        'OrderNumber',
        'CreatedAt',
        'CustomerName',
        'Phone',
        'Address',
        'Status',
        'Payment',
        'AdvancePaid',
        'TrxID',
        'NetDue',
        'FraudRate',
        'GrandTotal',
        'CallNote',
      ].join(','),
      ...this.filteredOrders().map((o) =>
        [
          this.escapeCsvCell(o.orderNumber),
          this.escapeCsvCell(this.formatDate(o.createdAt).full),
          this.escapeCsvCell(o.customerName),
          this.escapeCsvCell(o.customerPhone),
          this.escapeCsvCell(o.customerAddress),
          this.escapeCsvCell(o.orderStatus),
          this.escapeCsvCell(`${o.paymentMethod}/${o.paymentStatus}`),
          o.advancePaid ?? 0,
          this.escapeCsvCell(o.transactionId ?? ''),
          this.dueAmount(o),
          `${o.fraudSuccessRate ?? 100}%`,
          o.grandTotal,
          this.escapeCsvCell(o.adminCallNote ?? ''),
        ].join(','),
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${this.saas.activeTenant()?.slug || 'store'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
