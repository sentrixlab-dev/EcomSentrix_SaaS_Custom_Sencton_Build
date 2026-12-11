import { DOCUMENT, DecimalPipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { where } from 'firebase/firestore';
import { combineLatest, map } from 'rxjs';
import { FirebaseService } from '../../core/firebase/firebase.service';
import { OrderStatus, Tenant, normalizeBdPhone } from '../../core/models/saas.models';
import { FontEngineService } from '../../core/services/font-engine.service';
import { SaasStoreService } from '../../core/services/saas-store.service';
import { applyClientSeo } from '../../core/utils/seo.util';

interface TrackedOrderItem {
  name: string;
  variantLabel?: string;
  qty: number;
  unitSaleSnapshot: number;
  imageUrl?: string;
}

interface CourierTimelineStep {
  status: string;
  label: string;
  note?: string;
  provider?: string;
  timestamp: string;
}

interface TrackedOrderResult {
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentMethod: string;
  paymentStatus: string;
  deliveryZone: string;
  courierName: string;
  trackingCode: string;
  courierRawStatus?: string;
  courierTimeline?: CourierTimelineStep[];
  maskedName: string;
  maskedPhone: string;
  customerAddress: string;
  subtotalSaleSnapshot: number;
  deliveryCharge: number;
  discount: number;
  advancePaid: number;
  grandTotal: number;
  itemsSummary: string;
  items: TrackedOrderItem[];
  createdAt: string;
  updatedAt: string;
}

const PROGRESS_MILESTONES: { key: OrderStatus; icon: string; labelEn: string; labelBn: string }[] = [
  { key: 'PENDING', icon: 'receipt_long', labelEn: 'Order Placed', labelBn: 'অর্ডার গৃহীত' },
  { key: 'CONFIRMED', icon: 'verified', labelEn: 'Confirmed', labelBn: 'কনফার্মড' },
  { key: 'PROCESSING', icon: 'inventory_2', labelEn: 'Packed', labelBn: 'প্যাকিং সম্পন্ন' },
  { key: 'SENT_TO_COURIER', icon: 'local_shipping', labelEn: 'With Courier', labelBn: 'কুরিয়ারে প্রেরিত' },
  { key: 'DELIVERED', icon: 'home', labelEn: 'Delivered', labelBn: 'ডেলিভারি সম্পন্ন' },
];

@Component({
  selector: 'app-storefront-track-order-page',
  imports: [ReactiveFormsModule, RouterLink, MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="min-h-screen bg-[#fafaf9] text-zinc-950 flex flex-col"
      [style.font-family]="storeFontStack()"
      [style.--brand-primary]="accentColor()"
      [style.--brand-accent]="accentColor()"
      [style.--color-primary]="accentColor()"
      [style.--color-ring]="accentColor()"
    >
      @if (storeLoading()) {
        <div class="mx-auto w-full max-w-4xl px-4 py-12 space-y-4">
          <div class="h-10 w-52 animate-pulse rounded-lg bg-zinc-200"></div>
          <div class="h-64 animate-pulse rounded-2xl bg-zinc-200"></div>
        </div>
      } @else if (!tenant()) {
        <div class="mx-auto max-w-md px-6 py-24 text-center space-y-4">
          <mat-icon class="!text-[40px] text-zinc-400">store_mall_directory</mat-icon>
          <h1 class="text-xl font-bold text-zinc-950">
            {{ isBn() ? 'স্টোর পাওয়া যায়নি' : 'Store not found' }}
          </h1>
          <p class="text-xs text-zinc-500">
            {{ storeLoadError() || 'The requested storefront could not be reached right now.' }}
          </p>
          <div class="flex items-center justify-center gap-3">
            @if (storeLoadError()) {
              <button
                type="button"
                (click)="retryLoadStore()"
                class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">refresh</mat-icon>
                <span>{{ isBn() ? 'পুনরায় চেষ্টা করুন' : 'Retry' }}</span>
              </button>
            }
            <a routerLink="/" class="inline-block rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white">
              {{ isBn() ? 'হোম পেজ' : 'Back Home' }}
            </a>
          </div>
        </div>
      } @else {
        @let t = tenant()!;
        <!-- Clean 3-Zone Header -->
        <header class="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
          <div class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <a
              [routerLink]="['/store', storeSlug()]"
              class="text-base sm:text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
            >
              {{ t.name }}
            </a>

            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                (click)="toggleLanguage()"
                class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 whitespace-nowrap"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">translate</mat-icon>
                <span>{{ isBn() ? 'EN' : 'বাংলা' }}</span>
              </button>
              <a
                [routerLink]="['/store', storeSlug()]"
                class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
                [style.background-color]="accentColor()"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">storefront</mat-icon>
                <span>{{ isBn() ? 'শপ দেখুন' : 'Shop Store' }}</span>
              </a>
            </div>
          </div>
        </header>

        <main class="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 space-y-6">
          <!-- Hero Lookup Form Card -->
          <section class="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-8 shadow-2xs space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {{ t.name }} · {{ isBn() ? 'লাইভ অর্ডার ট্র্যাকার' : 'Live Parcel & Order Tracker' }}
                </p>
                <h1 class="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
                  {{ isBn() ? 'আপনার অর্ডার ট্র্যাক করুন' : 'Track Your Order Status' }}
                </h1>
                <p class="mt-1 text-xs sm:text-sm text-zinc-600">
                  {{
                    isBn()
                      ? 'আপনার অর্ডার নম্বর (যেমন ORD-12345) ও ১১ ডিজিটের মোবাইল নম্বর দিয়ে বর্তমান ডেলিভারি অবস্থা জানুন।'
                      : 'Enter your Order Number (e.g. ORD-12345) and 11-digit mobile number to view dispatch and courier updates.'
                  }}
                </p>
              </div>

              @if (storeSlug() === 'demo') {
                <button
                  type="button"
                  (click)="lookupDemoSample()"
                  [disabled]="searching()"
                  class="inline-flex items-center gap-1.5 self-start rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4" [style.color]="accentColor()">auto_awesome</mat-icon>
                  <span>{{ isBn() ? 'স্যাম্পল দেখুন (ORD-DEMO01)' : 'Try Sample (ORD-DEMO01)' }}</span>
                </button>
              }
            </div>

            <form [formGroup]="trackForm" (ngSubmit)="submitTrack()" class="grid gap-3.5 sm:grid-cols-12 items-end text-xs">
              <label class="sm:col-span-5 block font-semibold text-zinc-800">
                <span>{{ isBn() ? 'অর্ডার নম্বর *' : 'Order Number *' }}</span>
                <input
                  type="text"
                  formControlName="orderNumber"
                  [placeholder]="storeSlug() === 'demo' ? 'ORD-DEMO01' : 'e.g. ORD-12345'"
                  class="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 font-mono text-sm uppercase text-zinc-950 placeholder:normal-case placeholder:font-sans placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                />
              </label>

              <label class="sm:col-span-4 block font-semibold text-zinc-800">
                <span>{{ isBn() ? 'মোবাইল নম্বর (ঐচ্ছিক যাচাই)' : 'Mobile Number (For Verification)' }}</span>
                <input
                  type="tel"
                  formControlName="phone"
                  placeholder="017XXXXXXXX"
                  class="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 font-mono text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                />
              </label>

              <div class="sm:col-span-3">
                <button
                  type="submit"
                  [disabled]="searching()"
                  class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-xs font-bold text-white shadow-xs hover:opacity-90 disabled:opacity-55 whitespace-nowrap"
                  [style.background-color]="accentColor()"
                >
                  <mat-icon class="!text-[17px] !w-4 !h-4">search</mat-icon>
                  <span>{{ searching() ? (isBn() ? 'খোঁজা হচ্ছে...' : 'Checking...') : (isBn() ? 'ট্র্যাক করুন' : 'Track Order') }}</span>
                </button>
              </div>
            </form>

            @if (searchError(); as err) {
              <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                <div class="flex items-center gap-2 min-w-0">
                  <mat-icon class="!text-[18px] !w-5 !h-5 text-red-600 shrink-0">error_outline</mat-icon>
                  <span>{{ err }}</span>
                </div>
                <button
                  type="button"
                  (click)="submitTrack()"
                  class="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 shrink-0"
                >
                  <mat-icon class="!text-[14px] !w-3.5 !h-3.5">refresh</mat-icon>
                  <span>{{ isBn() ? 'আবার চেষ্টা করুন' : 'Retry' }}</span>
                </button>
              </div>
            }
          </section>

          <!-- Results List -->
          @if (trackedOrders().length > 0) {
            <div class="space-y-5">
              @for (ord of trackedOrders(); track ord.orderNumber) {
                <article class="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7 space-y-6 shadow-2xs">
                  <!-- Top Summary Row -->
                  <div class="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4">
                    <div class="space-y-1">
                      <p class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        {{ isBn() ? 'অর্ডার আইডি' : 'Order Reference' }}
                      </p>
                      <div class="flex flex-wrap items-center gap-2.5">
                        <span class="font-mono text-xl font-extrabold text-zinc-950 tabular-nums">{{ ord.orderNumber }}</span>
                        <span
                          class="inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          [class]="statusBadgeClass(ord.orderStatus)"
                        >
                          {{ formatOrderStatus(ord.orderStatus) }}
                        </span>
                      </div>
                      @if (ord.createdAt) {
                        <p class="text-xs text-zinc-500">
                          {{ isBn() ? 'অর্ডারের সময়:' : 'Placed:' }} {{ formatDateDisplay(ord.createdAt) }}
                        </p>
                      }
                    </div>

                    <div class="text-left sm:text-right space-y-1">
                      <p class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        {{ isBn() ? 'প্রদেয় মূল্য' : 'Order Total' }}
                      </p>
                      <p class="font-mono text-xl font-extrabold text-zinc-950 tabular-nums">
                        {{ currencySymbol() }}{{ ord.grandTotal | number }}
                      </p>
                      <p class="text-[11px] font-semibold text-zinc-600">
                        {{ ord.paymentMethod }} · {{ formatPaymentStatus(ord.paymentStatus) }}
                      </p>
                    </div>
                  </div>

                  <!-- Exception Banner for HOLD / CANCELLED / RETURN -->
                  @if (ord.orderStatus === 'HOLD' || ord.orderStatus === 'CANCELLED' || ord.orderStatus === 'RETURN') {
                    <div
                      class="flex items-start gap-3 rounded-xl border p-4 text-xs"
                      [class]="
                        ord.orderStatus === 'HOLD'
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900'
                      "
                    >
                      <mat-icon class="!text-[20px] !w-5 !h-5 shrink-0">
                        {{ ord.orderStatus === 'HOLD' ? 'pause_circle_outline' : 'info' }}
                      </mat-icon>
                      <div class="space-y-1">
                        <p class="font-bold">{{ exceptionTitle(ord.orderStatus) }}</p>
                        <p class="opacity-90 leading-relaxed">{{ exceptionBody(ord.orderStatus) }}</p>
                      </div>
                    </div>
                  }

                  <!-- 5-Step Delivery Progress Timeline -->
                  @if (ord.orderStatus !== 'CANCELLED' && ord.orderStatus !== 'RETURN') {
                    <div class="pt-1">
                      <div class="grid grid-cols-5 gap-2 text-center">
                        @for (step of milestones; track step.key; let idx = $index) {
                          @let currentStep = milestoneIndex(ord.orderStatus);
                          @let reached = currentStep >= idx;
                          <div class="flex flex-col items-center gap-1.5">
                            <span
                              class="flex h-9 w-9 items-center justify-center rounded-full border transition-colors"
                              [class]="
                                reached
                                  ? 'border-transparent text-white shadow-xs'
                                  : 'border-zinc-200 bg-zinc-100 text-zinc-400'
                              "
                              [style.background-color]="reached ? accentColor() : ''"
                            >
                              <mat-icon class="!text-[17px] !w-4 !h-4">{{ step.icon }}</mat-icon>
                            </span>
                            <span
                              class="text-[10px] sm:text-[11px] font-semibold leading-tight"
                              [class]="reached ? 'text-zinc-950' : 'text-zinc-400'"
                            >
                              {{ isBn() ? step.labelBn : step.labelEn }}
                            </span>
                          </div>
                        }
                      </div>
                    </div>
                  }

                  <!-- Courier + Customer Details Grid -->
                  <div class="grid gap-4 sm:grid-cols-2">
                    <div class="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-2 text-xs">
                      <p class="font-bold text-zinc-900 flex items-center gap-1.5">
                        <mat-icon class="!text-[16px] !w-4 !h-4" [style.color]="accentColor()">local_shipping</mat-icon>
                        <span>{{ isBn() ? 'কুরিয়ার ও ট্র্যাকিং তথ্য' : 'Courier & Consignment' }}</span>
                      </p>
                      @if (ord.courierName || ord.trackingCode) {
                        <div class="space-y-1 text-zinc-700">
                          <p>
                            <span class="text-zinc-500">{{ isBn() ? 'কুরিয়ার:' : 'Partner:' }}</span>
                            <strong class="ml-1 text-zinc-950">{{ ord.courierName || 'Standard Courier' }}</strong>
                          </p>
                          @if (ord.trackingCode) {
                            <div class="flex flex-wrap items-center gap-2 pt-0.5">
                              <span class="text-zinc-500">{{ isBn() ? 'ট্র্যাকিং কোড:' : 'Tracking ID:' }}</span>
                              <span class="font-mono font-bold text-zinc-950">{{ ord.trackingCode }}</span>
                              <button
                                type="button"
                                (click)="copyCode(ord.trackingCode)"
                                class="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100"
                              >
                                <mat-icon class="!text-[13px] !w-3.5 !h-3.5">{{ copiedTracking() === ord.trackingCode ? 'done' : 'content_copy' }}</mat-icon>
                                <span>{{ copiedTracking() === ord.trackingCode ? (isBn() ? 'কপি হয়েছে' : 'Copied') : (isBn() ? 'কপি' : 'Copy') }}</span>
                              </button>
                            </div>
                          }
                        </div>
                      } @else {
                        <p class="text-zinc-500 leading-relaxed">
                          {{
                            isBn()
                              ? 'অর্ডার কনফার্ম ও প্যাকিং শেষ হলে কুরিয়ার ট্র্যাকিং কোড এখানে যুক্ত হবে।'
                              : 'Courier tracking code will appear here once dispatch is booked.'
                          }}
                        </p>
                      }
                    </div>

                    <div class="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-2 text-xs">
                      <p class="font-bold text-zinc-900 flex items-center gap-1.5">
                        <mat-icon class="!text-[16px] !w-4 !h-4" [style.color]="accentColor()">person_pin_circle</mat-icon>
                        <span>{{ isBn() ? 'প্রাপক ও ডেলিভারি এরিয়া' : 'Recipient & Zone' }}</span>
                      </p>
                      <div class="space-y-1 text-zinc-700">
                        <p class="font-semibold text-zinc-950">
                          {{ ord.maskedName }} · <span class="font-mono">{{ ord.maskedPhone }}</span>
                        </p>
                        @if (ord.customerAddress) {
                          <p class="text-zinc-600 leading-relaxed">{{ ord.customerAddress }}</p>
                        }
                        <p class="text-zinc-500">
                          {{ ord.deliveryZone === 'INSIDE_DHAKA' ? (isBn() ? 'ঢাকার ভিতরে' : 'Inside Dhaka') : (isBn() ? 'ঢাকার বাইরে' : 'Outside Dhaka') }}
                        </p>
                      </div>
                    </div>
                  </div>

                  <!-- Live Courier Webhook Activity Feed -->
                  @if (ord.courierTimeline && ord.courierTimeline.length > 0) {
                    <div class="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-3 text-xs">
                      <div class="flex items-center justify-between gap-2">
                        <p class="font-bold text-zinc-900 flex items-center gap-1.5">
                          <mat-icon class="!text-[16px] !w-4 !h-4" [style.color]="accentColor()">timeline</mat-icon>
                          <span>{{ isBn() ? 'লাইভ কুরিয়ার আপডেট' : 'Live Courier Updates' }}</span>
                        </p>
                        @if (ord.courierRawStatus) {
                          <span class="rounded-md bg-white border border-zinc-200 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-zinc-700">
                            {{ ord.courierRawStatus }}
                          </span>
                        }
                      </div>
                      <ol class="space-y-2.5 border-l-2 border-zinc-200 pl-3.5">
                        @for (ev of ord.courierTimeline; track ev.timestamp + ev.status + $index) {
                          <li class="relative">
                            <span
                              class="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white"
                              [style.background-color]="$index === 0 ? accentColor() : '#a1a1aa'"
                            ></span>
                            <div class="flex flex-wrap items-baseline justify-between gap-2">
                              <span class="font-semibold text-zinc-900">{{ ev.label }}</span>
                              <span class="font-mono text-[10px] text-zinc-500">{{ formatDateDisplay(ev.timestamp) }}</span>
                            </div>
                            @if (ev.note) {
                              <p class="text-[11px] text-zinc-600 mt-0.5">{{ ev.note }}</p>
                            }
                          </li>
                        }
                      </ol>
                    </div>
                  }

                  <!-- Ordered Items & Payment Breakdown -->
                  <div class="space-y-3 border-t border-zinc-100 pt-4 text-xs">
                    <p class="font-bold text-zinc-900">{{ isBn() ? 'অর্ডারকৃত পণ্য ও হিসাব' : 'Items & Payment Summary' }}</p>

                    @if (ord.items.length > 0) {
                      <div class="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 px-4">
                        @for (it of ord.items; track it.name + (it.variantLabel || '') + $index) {
                          <div class="flex items-center justify-between gap-3 py-3">
                            <div class="flex items-center gap-3 min-w-0">
                              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 overflow-hidden">
                                @if (it.imageUrl) {
                                  <img [src]="it.imageUrl" [alt]="it.name" referrerpolicy="no-referrer" class="h-full w-full object-cover" />
                                } @else {
                                  <mat-icon class="!text-[18px] text-zinc-400">inventory_2</mat-icon>
                                }
                              </div>
                              <div class="min-w-0">
                                <p class="font-semibold text-zinc-950 truncate">{{ it.name }}</p>
                                <p class="text-[11px] text-zinc-500 font-mono tabular-nums">
                                  {{ it.variantLabel ? it.variantLabel + ' · ' : '' }}Qty: {{ it.qty }} × {{ currencySymbol() }}{{ it.unitSaleSnapshot | number }}
                                </p>
                              </div>
                            </div>
                            <span class="font-mono font-bold text-zinc-950 tabular-nums shrink-0">
                              {{ currencySymbol() }}{{ (it.unitSaleSnapshot * it.qty) | number }}
                            </span>
                          </div>
                        }
                      </div>
                    } @else if (ord.itemsSummary) {
                      <div class="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-zinc-700">
                        {{ ord.itemsSummary }}
                      </div>
                    }

                    <div class="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-1.5 font-mono tabular-nums">
                      <div class="flex justify-between text-zinc-600">
                        <span class="font-sans">{{ isBn() ? 'পণ্যের মূল্য' : 'Subtotal' }}</span>
                        <span>{{ currencySymbol() }}{{ ord.subtotalSaleSnapshot | number }}</span>
                      </div>
                      <div class="flex justify-between text-zinc-600">
                        <span class="font-sans">{{ isBn() ? 'ডেলিভারি চার্জ' : 'Delivery Charge' }}</span>
                        <span>{{ ord.deliveryCharge === 0 ? (isBn() ? 'ফ্রি' : 'Free') : (currencySymbol() + (ord.deliveryCharge | number)) }}</span>
                      </div>
                      @if (ord.discount > 0) {
                        <div class="flex justify-between text-emerald-700">
                          <span class="font-sans">{{ isBn() ? 'ডিসকাউন্ট' : 'Discount' }}</span>
                          <span>-{{ currencySymbol() }}{{ ord.discount | number }}</span>
                        </div>
                      }
                      @if (ord.advancePaid > 0) {
                        <div class="flex justify-between text-emerald-700">
                          <span class="font-sans">{{ isBn() ? 'অগ্রিম পরিশোধিত' : 'Advance Paid' }}</span>
                          <span>-{{ currencySymbol() }}{{ ord.advancePaid | number }}</span>
                        </div>
                      }
                      <div class="flex justify-between border-t border-zinc-200 pt-2 text-sm font-extrabold text-zinc-950">
                        <span class="font-sans">{{ isBn() ? 'কুরিয়ারে প্রদেয় (COD Due)' : 'Net Cash on Delivery Due' }}</span>
                        <span [style.color]="accentColor()">{{ currencySymbol() }}{{ netDue(ord) | number }}</span>
                      </div>
                    </div>
                  </div>
                </article>
              }
            </div>
          } @else if (searchedOnce() && !searching() && !searchError()) {
            <div class="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-xs text-zinc-500">
              {{ isBn() ? 'কোনো অর্ডার খুঁজে পাওয়া যায়নি।' : 'No matching orders found.' }}
            </div>
          }
        </main>

        <footer class="border-t border-zinc-200 bg-white py-6 text-center text-xs text-zinc-500">
          © {{ t.name }} · {{ isBn() ? 'নিরাপদ ক্যাশ অন ডেলিভারি ও লাইভ কুরিয়ার ট্র্যাকিং' : 'Verified Cash on Delivery & Live Parcel Tracking' }}
        </footer>
      }
    </div>
  `,
})
export class StorefrontTrackOrderPage {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FirebaseService);
  private readonly fonts = inject(FontEngineService);
  private readonly saas = inject(SaasStoreService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly titleSvc = inject(Title);
  private readonly metaSvc = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly routeParams = toSignal(
    combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
      map(([params, qp]) => ({
        slug: params.get('slug') || '',
        order: (qp.get('order') || '').trim().toUpperCase(),
        phone: (qp.get('phone') || '').trim(),
      })),
    ),
    { initialValue: { slug: '', order: '', phone: '' } },
  );

  readonly storeSlug = computed(() => this.routeParams().slug);
  readonly queryOrderNumber = computed(() => this.routeParams().order);
  readonly queryPhone = computed(() => this.routeParams().phone);

  readonly storeLoading = signal(true);
  readonly storeLoadError = signal<string | null>(null);
  readonly tenant = signal<Tenant | null>(null);
  readonly langOverride = signal<'EN' | 'BN' | null>(null);

  readonly searching = signal(false);
  readonly searchedOnce = signal(false);
  readonly searchError = signal<string | null>(null);
  readonly trackedOrders = signal<TrackedOrderResult[]>([]);
  readonly copiedTracking = signal<string | null>(null);

  readonly milestones = PROGRESS_MILESTONES;

  readonly trackForm = this.formBuilder.nonNullable.group({
    orderNumber: ['', [Validators.maxLength(40)]],
    phone: ['', [Validators.maxLength(20)]],
  });

  readonly isBn = computed(() => {
    const ov = this.langOverride();
    if (ov) return ov === 'BN';
    return this.tenant()?.themeConfig?.checkoutLanguage === 'BN';
  });

  readonly accentColor = computed(() => this.tenant()?.themeConfig?.accentColor || '#18181b');
  readonly currencySymbol = computed(() => this.tenant()?.currencySymbol || '৳');

  readonly storeFontStack = computed(() => {
    const t = this.tenant();
    const en = t?.storeFontEn || 'Plus Jakarta Sans';
    const bn = t?.storeFontBn || 'Hind Siliguri';
    return `'${en}', '${bn}', system-ui, sans-serif`;
  });

  private autoLookedUpKey = '';

  constructor() {
    effect(() => {
      const slug = this.storeSlug();
      if (this.fb.authReady() && slug) {
        void this.loadStore(slug);
      }
    });

    effect(() => {
      const slug = this.storeSlug();
      const t = this.tenant();
      const orderNum = this.queryOrderNumber();
      const qPhone = this.queryPhone();
      if (!t || (!orderNum && !qPhone)) return;
      const key = `${slug}::${orderNum}::${qPhone}`;
      if (this.autoLookedUpKey === key) return;
      this.autoLookedUpKey = key;
      this.trackForm.patchValue({
        ...(orderNum ? { orderNumber: orderNum } : {}),
        ...(qPhone ? { phone: qPhone } : {}),
      });
      if (this.isBrowser) {
        void this.submitTrack();
      }
    });

    effect(() => {
      const t = this.tenant();
      if (!t) return;
      applyClientSeo(this.titleSvc, this.metaSvc, this.doc, this.isBrowser, {
        title: `Track Your Order · ${t.name}`,
        description: `Check real-time parcel status, courier consignment code, and Cash on Delivery summary from ${t.name}.`,
        imageUrl: t.themeConfig?.heroImageUrl || t.orderSettings?.shopProfile?.logoUrl,
        type: 'website',
      });
    });
  }

  toggleLanguage(): void {
    this.langOverride.set(this.isBn() ? 'EN' : 'BN');
  }

  retryLoadStore(): void {
    const slug = this.storeSlug();
    if (slug) {
      void this.loadStore(slug);
    }
  }

  private async loadStore(slug: string): Promise<void> {
    this.storeLoading.set(true);
    this.storeLoadError.set(null);
    let firestoreErrored = false;
    try {
      let fsStore: Tenant | null = null;
      if (slug.toLowerCase() !== 'demo') {
        try {
          const matched = await Promise.race([
            this.fb.listDocs<Tenant>(
              'tenants',
              where('slug', '==', slug),
              where('active', '==', true),
            ),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('FIRESTORE_TIMEOUT')), 8000),
            ),
          ]);
          fsStore = matched.find((t) => t.active) ?? matched[0] ?? null;
        } catch {
          firestoreErrored = true;
          fsStore = null;
        }
      }
      if (fsStore) {
        this.tenant.set(fsStore);
        this.fonts.applyStoreFonts(
          fsStore.storeFontEn || 'Plus Jakarta Sans',
          fsStore.storeFontBn || 'Hind Siliguri',
          this.saas.customFonts(),
        );
        return;
      }

      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
      try {
        const resp = await fetch(`/api/v1/storefront/stores/${encodeURIComponent(slug)}`, {
          signal: ctrl?.signal,
        });
        if (!resp.ok) {
          this.tenant.set(null);
          if (firestoreErrored || resp.status >= 500) {
            this.storeLoadError.set(
              this.isBn()
                ? 'সার্ভারের সাথে সংযোগ করতে সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
                : 'Unable to reach storefront server right now. Please retry.',
            );
          }
          return;
        }
        const data = (await resp.json()) as { store?: Tenant };
        if (!data.store) {
          this.tenant.set(null);
          return;
        }
        this.tenant.set(data.store);
        this.fonts.applyStoreFonts(
          data.store.storeFontEn || 'Plus Jakarta Sans',
          data.store.storeFontBn || 'Hind Siliguri',
          this.saas.customFonts(),
        );
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch {
      this.tenant.set(null);
      this.storeLoadError.set(
        this.isBn()
          ? 'সার্ভারের সাথে সংযোগ করতে সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Unable to reach storefront server right now. Please retry.',
      );
    } finally {
      this.storeLoading.set(false);
    }
  }

  lookupDemoSample(): void {
    this.trackForm.patchValue({ orderNumber: 'ORD-DEMO01', phone: '' });
    void this.submitTrack();
  }

  async submitTrack(): Promise<void> {
    const slug = this.storeSlug();
    if (!slug || this.searching()) return;

    const raw = this.trackForm.getRawValue();
    const orderNumber = raw.orderNumber.trim().toUpperCase();
    const cleanPhone = raw.phone.trim() ? normalizeBdPhone(raw.phone) : '';

    if (!orderNumber && cleanPhone.length < 10) {
      this.searchError.set(
        this.isBn()
          ? 'অর্ডার নম্বর (যেমন ORD-12345) অথবা ১১ ডিজিটের মোবাইল নম্বর লিখুন।'
          : 'Enter an Order Number (e.g. ORD-12345) or an 11-digit mobile number.',
      );
      return;
    }

    this.searching.set(true);
    this.searchedOnce.set(true);
    this.searchError.set(null);

    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    try {
      const resp = await fetch(`/api/v1/storefront/stores/${encodeURIComponent(slug)}/track-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl?.signal,
        body: JSON.stringify({
          orderNumber,
          phone: cleanPhone,
        }),
      });
      const data = (await resp.json()) as {
        orders?: TrackedOrderResult[];
        error?: string;
      };
      if (!resp.ok) {
        this.trackedOrders.set([]);
        this.searchError.set(
          data.error ||
            (this.isBn()
              ? 'কোনো অর্ডার পাওয়া যায়নি। অর্ডার নম্বর ও মোবাইল নম্বর যাচাই করুন।'
              : 'No matching order found. Please check your Order Number and mobile number.'),
        );
        return;
      }
      this.trackedOrders.set(data.orders ?? []);
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      this.trackedOrders.set([]);
      this.searchError.set(
        aborted
          ? this.isBn()
            ? 'সার্ভার থেকে সাড়া পেতে দেরি হচ্ছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Request timed out while checking parcel status. Please retry.'
          : this.isBn()
            ? 'নেটওয়ার্ক সমস্যার কারণে অর্ডার ট্র্যাক করা যায়নি।'
            : 'Unable to reach tracking server. Please check your connection and retry.',
      );
    } finally {
      if (timer) clearTimeout(timer);
      this.searching.set(false);
    }
  }

  milestoneIndex(status: OrderStatus): number {
    if (status === 'DELIVERED') return 4;
    if (status === 'SENT_TO_COURIER' || status === 'SHIPPED') return 3;
    if (status === 'PROCESSING') return 2;
    if (status === 'CONFIRMED') return 1;
    return 0;
  }

  formatOrderStatus(status: OrderStatus): string {
    if (this.isBn()) {
      switch (status) {
        case 'PENDING':
          return 'অর্ডার পেন্ডিং';
        case 'CONFIRMED':
          return 'অর্ডার কনফার্মড';
        case 'PROCESSING':
          return 'প্যাকিং চলছে';
        case 'SHIPPED':
        case 'SENT_TO_COURIER':
          return 'কুরিয়ারে পাঠানো হয়েছে';
        case 'DELIVERED':
          return 'ডেলিভারি সম্পন্ন';
        case 'HOLD':
          return 'হোল্ডে রয়েছে';
        case 'CANCELLED':
          return 'বাতিল হয়েছে';
        case 'RETURN':
          return 'রিটার্ন হয়েছে';
      }
    }
    return status.replace(/_/g, ' ');
  }

  statusBadgeClass(status: OrderStatus): string {
    if (status === 'DELIVERED') return 'bg-emerald-100 text-emerald-800';
    if (status === 'SENT_TO_COURIER' || status === 'SHIPPED') return 'bg-blue-100 text-blue-800';
    if (status === 'CONFIRMED' || status === 'PROCESSING') return 'bg-indigo-100 text-indigo-800';
    if (status === 'HOLD') return 'bg-amber-100 text-amber-800';
    if (status === 'CANCELLED' || status === 'RETURN') return 'bg-rose-100 text-rose-800';
    return 'bg-zinc-100 text-zinc-800';
  }

  exceptionTitle(status: OrderStatus): string {
    if (status === 'HOLD') {
      return this.isBn() ? 'অর্ডারটি সাময়িকভাবে হোল্ডে আছে' : 'Order Temporarily On Hold';
    }
    if (status === 'CANCELLED') {
      return this.isBn() ? 'অর্ডারটি বাতিল করা হয়েছে' : 'Order Cancelled';
    }
    return this.isBn() ? 'পার্সেলটি রিটার্ন করা হয়েছে' : 'Parcel Returned to Merchant';
  }

  exceptionBody(status: OrderStatus): string {
    if (status === 'HOLD') {
      return this.isBn()
        ? 'ভেরিফিকেশন বা ঠিকানা নিশ্চিতকরণের জন্য আমাদের প্রতিনিধি শীঘ্রই কল করবেন।'
        : 'Our order confirmation team will contact you shortly to verify delivery details.';
    }
    if (status === 'CANCELLED') {
      return this.isBn()
        ? 'কোনো প্রশ্ন থাকলে অনুগ্রহ করে স্টোরের কাস্টমার সাপোর্টে যোগাযোগ করুন।'
        : 'Please reach out to store support if you wish to re-order or have questions.';
    }
    return this.isBn()
      ? 'পার্সেলটি ডেলিভারি করা সম্ভব না হওয়ায় রিটার্ন এসেছে। নতুন করে অর্ডার করতে স্টোরের সাথে যোগাযোগ করুন।'
      : 'The courier was unable to complete delivery and returned the parcel to the merchant.';
  }

  formatPaymentStatus(ps: string): string {
    if (this.isBn()) {
      if (ps === 'PAID') return 'সম্পূর্ণ পরিশোধিত';
      if (ps === 'PARTIAL_ADVANCE') return 'আংশিক অগ্রিম পরিশোধিত';
      return 'ক্যাশ অন ডেলিভারি';
    }
    if (ps === 'PAID') return 'Paid';
    if (ps === 'PARTIAL_ADVANCE') return 'Partial Advance';
    return 'Unpaid (COD)';
  }

  netDue(ord: TrackedOrderResult): number {
    if (ord.paymentStatus === 'PAID') return 0;
    return Math.max(0, Number(ord.grandTotal || 0) - Number(ord.advancePaid || 0));
  }

  formatDateDisplay(raw: string): string {
    const ms = Date.parse(raw);
    if (!Number.isFinite(ms)) return raw;
    return new Date(ms).toLocaleString(this.isBn() ? 'bn-BD' : 'en-BD', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  copyCode(code: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => undefined);
    }
    this.copiedTracking.set(code);
    setTimeout(() => {
      if (this.copiedTracking() === code) {
        this.copiedTracking.set(null);
      }
    }, 1800);
  }
}
