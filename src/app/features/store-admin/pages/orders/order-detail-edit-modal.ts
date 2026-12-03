import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  StoreOrder,
  StoreProduct,
  Tenant,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import { OrderEditPatch } from '../../services/tenant-admin.service';
import {
  LivePixelBadge,
  digitsOnlyPhone,
  formatOrderDateTime,
  whatsappUrlForBdPhone,
} from './order-utils';

@Component({
  selector: 'app-order-detail-edit-modal',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <button
        type="button"
        aria-label="Close modal"
        (click)="closed.emit()"
        class="fixed inset-0 bg-black/50"
      ></button>

      <div
        role="dialog"
        aria-modal="true"
        class="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl"
      >
        <!-- Header -->
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 px-5 py-4">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-mono text-base font-bold text-zinc-950">{{ order().orderNumber }}</h3>
              <span class="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-semibold text-zinc-800">
                {{ order().orderStatus }}
              </span>
              <span
                class="text-[11px] font-semibold"
                [class]="order().isRepeatCustomer ? 'text-amber-700' : 'text-emerald-700'"
              >
                {{
                  order().isRepeatCustomer
                    ? i18n.bi('Repeat Customer', 'পুরাতন কাস্টমার') + ' · ' + (order().previousOrderCount || 1)
                    : i18n.bi('New Order', 'নতুন অর্ডার')
                }}
              </span>
              @if (pixelBadge(); as badge) {
                <span class="text-[11px] font-medium" [class]="badge.toneClass">
                  · {{ i18n.bi(badge.label, badge.labelBn) }}
                </span>
              }
            </div>
            <p class="mt-0.5 text-xs text-zinc-500">
              {{ i18n.bi('Placed on', 'অর্ডারের সময়') }}: {{ formattedCreatedAt().full }}
              @if (order().courierName) {
                · {{ order().courierName }} ({{ order().trackingCode }})
              }
            </p>
          </div>

          <div class="flex items-center gap-2">
            <a
              [href]="'tel:' + safePhone()"
              class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">call</mat-icon>
              <span>{{ i18n.bi('Call', 'কল') }}</span>
            </a>
            <a
              [href]="waLink()"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">chat</mat-icon>
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Close"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <!-- Scrollable Form Body -->
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          @if (isTerminal()) {
            <div class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
              <mat-icon class="!text-[16px] !w-4 !h-4 mt-0.5 shrink-0">lock</mat-icon>
              <p>
                {{
                  i18n.bi(
                    'This order is locked because its status is ' + order().orderStatus + '. Line items and totals cannot be modified, but you can still update the Admin Call Note below.',
                    'এই অর্ডারটি ' + order().orderStatus + ' অবস্থায় লক করা আছে। পণ্য বা টাকার হিসাব পরিবর্তন করা যাবে না, তবে অ্যাডমিন কল নোট আপডেট করা যাবে।'
                  )
                }}
              </p>
            </div>
          }

          <!-- Customer & Shipping Details -->
          <div class="space-y-3">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {{ i18n.bi('Customer & Shipping Details', 'কাস্টমার ও ডেলিভারি তথ্য') }}
            </h4>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Customer Name', 'কাস্টমারের নাম') }}</span>
                <input
                  type="text"
                  formControlName="customerName"
                  [readonly]="isTerminal()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50 read-only:text-zinc-500"
                />
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Phone Number', 'ফোন নাম্বার') }}</span>
                <input
                  type="tel"
                  formControlName="customerPhone"
                  [readonly]="isTerminal()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50 read-only:text-zinc-500"
                />
              </label>

              <label class="block space-y-1 sm:col-span-2">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Full Delivery Address', 'সম্পূর্ণ ডেলিভারি ঠিকানা') }}</span>
                <textarea
                  rows="2"
                  formControlName="customerAddress"
                  [readonly]="isTerminal()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50 read-only:text-zinc-500"
                ></textarea>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Delivery Zone', 'ডেলিভারি জোন') }}</span>
                <select
                  formControlName="deliveryZone"
                  (change)="onZoneChanged()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500"
                >
                  <option value="INSIDE_DHAKA">{{ i18n.bi('Inside Dhaka', 'ঢাকার ভিতরে') }}</option>
                  <option value="OUTSIDE_DHAKA">{{ i18n.bi('Outside Dhaka', 'ঢাকার বাইরে') }}</option>
                </select>
              </label>

              <div class="grid grid-cols-2 gap-2">
                <label class="block space-y-1">
                  <span class="font-medium text-zinc-700">{{ i18n.bi('Delivery Charge (৳)', 'ডেলিভারি চার্জ (৳)') }}</span>
                  <input
                    type="number"
                    min="0"
                    formControlName="deliveryCharge"
                    [readonly]="isTerminal()"
                    class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50"
                  />
                </label>

                <label class="block space-y-1">
                  <span class="font-medium text-zinc-700">{{ i18n.bi('Discount (৳)', 'ডিসকাউন্ট (৳)') }}</span>
                  <input
                    type="number"
                    min="0"
                    formControlName="discount"
                    [readonly]="isTerminal()"
                    class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50"
                  />
                </label>
              </div>
            </div>
          </div>

          <!-- Line Items Safe Editor -->
          <div class="space-y-2.5 border-t border-zinc-200 pt-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {{ i18n.bi('Order Items', 'অর্ডারের পণ্যসমূহ') }} ({{ editableItems().length }})
                </h4>
                @if (!isTerminal() && isStockDeductedOrder()) {
                  <p class="mt-0.5 text-[11px] text-emerald-700">
                    {{
                      i18n.bi(
                        'Inventory stock deltas will sync automatically when you save item edits.',
                        'পণ্য বা পরিমাণ পরিবর্তন করে সেভ করলে স্টক স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।'
                      )
                    }}
                  </p>
                }
              </div>

              @if (!isTerminal() && products().length > 0) {
                <div class="flex items-center gap-1.5">
                  <select
                    [value]="selectedProductToAdd()"
                    (change)="selectedProductToAdd.set($any($event.target).value)"
                    class="max-w-[210px] rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                  >
                    <option value="">{{ i18n.bi('+ Add product from catalog...', '+ ক্যাটালগ থেকে পণ্য যোগ করুন...') }}</option>
                    @for (p of products(); track p.id) {
                      <option [value]="p.id">{{ p.name }} — ৳{{ p.salePrice }} ({{ p.stockQty }} in stock)</option>
                    }
                  </select>
                  <button
                    type="button"
                    (click)="addSelectedProduct()"
                    [disabled]="!selectedProductToAdd()"
                    class="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5">add</mat-icon>
                    <span>{{ i18n.bi('Add', 'যোগ') }}</span>
                  </button>
                </div>
              }
            </div>

            <div class="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              @for (item of editableItems(); track item.productId + '-' + $index) {
                <div class="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                  <div class="min-w-0 flex-1">
                    <p class="font-medium text-zinc-950 truncate">{{ item.name }}</p>
                    <p class="text-[11px] text-zinc-500">
                      ৳{{ item.unitSaleSnapshot | number }} {{ i18n.bi('each', 'প্রতি পিস') }}
                      @if (item.variantLabel) {
                        · {{ item.variantLabel }}
                      }
                    </p>
                  </div>

                  <div class="flex items-center gap-2">
                    @if (!isTerminal()) {
                      <div class="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50">
                        <button
                          type="button"
                          (click)="changeItemQty($index, -1)"
                          [disabled]="item.qty <= 1"
                          class="px-2 py-1 text-zinc-700 hover:bg-zinc-200 disabled:opacity-40"
                          aria-label="Decrease quantity"
                        >
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">remove</mat-icon>
                        </button>
                        <span class="min-w-[28px] text-center font-mono font-semibold tabular-nums text-zinc-950">
                          {{ item.qty }}
                        </span>
                        <button
                          type="button"
                          (click)="changeItemQty($index, 1)"
                          class="px-2 py-1 text-zinc-700 hover:bg-zinc-200"
                          aria-label="Increase quantity"
                        >
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">add</mat-icon>
                        </button>
                      </div>
                    } @else {
                      <span class="font-mono font-semibold text-zinc-700">x{{ item.qty }}</span>
                    }

                    <span class="min-w-[72px] text-right font-mono font-semibold tabular-nums text-zinc-950">
                      ৳{{ item.unitSaleSnapshot * item.qty | number }}
                    </span>

                    @if (!isTerminal()) {
                      <button
                        type="button"
                        (click)="removeItem($index)"
                        [disabled]="editableItems().length <= 1"
                        class="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        aria-label="Remove item"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">delete_outline</mat-icon>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Advance Payment & TrxID Verification -->
          <div class="space-y-3 border-t border-zinc-200 pt-4">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {{ i18n.bi('Payment, Advance & TrxID Verification', 'পেমেন্ট, অ্যাডভান্স ও TrxID ভেরিফিকেশন') }}
            </h4>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Payment Method', 'পেমেন্ট মেথড') }}</span>
                <select
                  formControlName="paymentMethod"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs disabled:bg-zinc-50"
                >
                  <option value="COD">COD</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="SSLCOMMERZ">SSLCommerz</option>
                </select>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Payment Status', 'পেমেন্ট স্ট্যাটাস') }}</span>
                <select
                  formControlName="paymentStatus"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs disabled:bg-zinc-50"
                >
                  <option value="UNPAID">UNPAID</option>
                  <option value="PARTIAL_ADVANCE">PARTIAL_ADVANCE</option>
                  <option value="PAID">PAID</option>
                </select>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Advance Paid (৳)', 'অ্যাডভান্স জমা (৳)') }}</span>
                <input
                  type="number"
                  min="0"
                  formControlName="advancePaid"
                  [readonly]="isTerminal()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50"
                />
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Transaction ID (TrxID)', 'ট্রানজেকশন আইডি (TrxID)') }}</span>
                <input
                  type="text"
                  formControlName="transactionId"
                  [readonly]="isTerminal()"
                  placeholder="e.g. BK98X42L"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs uppercase focus:border-zinc-950 focus:outline-none read-only:bg-zinc-50"
                />
              </label>
            </div>

            <label class="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-medium text-zinc-800">
              <input
                type="checkbox"
                formControlName="advanceVerified"
                class="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-600"
              />
              <mat-icon class="!text-[16px] !w-4 !h-4 text-emerald-700">verified</mat-icon>
              <span>{{ i18n.bi('Mark Advance / TrxID as Verified', 'অ্যাডভান্স / TrxID ভেরিফায়েড হিসেবে চিহ্নিত করুন') }}</span>
            </label>
          </div>

          <!-- Admin Call Notes -->
          <div class="space-y-2 border-t border-zinc-200 pt-4">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Admin Call Note (Internal)', 'অ্যাডমিন কল নোট (অভ্যন্তরীণ)') }}</span>
                <textarea
                  rows="2"
                  formControlName="adminCallNote"
                  [placeholder]="i18n.bi('e.g. Called customer, confirmed size L and afternoon delivery...', 'যেমন: কাস্টমারকে কল করা হয়েছে, সাইজ ও ডেলিভারি সময় কনফার্ম...')"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
                ></textarea>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Customer / Invoice Note', 'কাস্টমার / ইনভয়েস নোট') }}</span>
                <textarea
                  rows="2"
                  formControlName="note"
                  [placeholder]="i18n.bi('Optional note printed on delivery slip...', 'ডেলিভারি স্লিপে দেখানোর নোট...')"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
                ></textarea>
              </label>
            </div>
          </div>

          <!-- Live Financial Totals Summary -->
          <div class="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-5 text-center">
              <div>
                <p class="text-[11px] text-zinc-500">{{ i18n.bi('Subtotal', 'সাবটোটাল') }}</p>
                <p class="font-mono font-semibold tabular-nums text-zinc-900">৳{{ subtotalSale() | number }}</p>
              </div>
              <div>
                <p class="text-[11px] text-zinc-500">{{ i18n.bi('Delivery', 'ডেলিভারি') }}</p>
                <p class="font-mono font-semibold tabular-nums text-zinc-900">৳{{ liveDeliveryCharge() | number }}</p>
              </div>
              <div>
                <p class="text-[11px] text-zinc-500">{{ i18n.bi('Discount', 'ডিসকাউন্ট') }}</p>
                <p class="font-mono font-semibold tabular-nums text-red-600">-৳{{ liveDiscount() | number }}</p>
              </div>
              <div>
                <p class="text-[11px] text-zinc-500">{{ i18n.bi('Grand Total', 'সর্বমোট') }}</p>
                <p class="font-mono font-bold tabular-nums text-zinc-950">৳{{ liveGrandTotal() | number }}</p>
              </div>
              <div class="col-span-2 sm:col-span-1 rounded-lg bg-white border border-zinc-200 py-1">
                <p class="text-[11px] text-emerald-700 font-medium">{{ i18n.bi('Net COD Due', 'বাকি পাওনা') }}</p>
                <p class="font-mono font-bold tabular-nums text-emerald-800">৳{{ liveNetDue() | number }}</p>
              </div>
            </div>
          </div>

          <!-- Footer Actions -->
          <div class="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 pt-3">
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {{ i18n.bi('Cancel', 'বাতিল') }}
            </button>
            <button
              type="submit"
              [disabled]="saving() || form.invalid || editableItems().length === 0"
              class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">save</mat-icon>
              <span>{{ saving() ? i18n.bi('Saving...', 'সেভ হচ্ছে...') : i18n.bi('Save Changes', 'পরিবর্তন সেভ করুন') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class OrderDetailEditModal {
  readonly order = input.required<StoreOrder>();
  readonly products = input<StoreProduct[]>([]);
  readonly tenant = input<Tenant | null>(null);
  readonly pixelBadge = input<LivePixelBadge | null>(null);
  readonly saving = input<boolean>(false);

  readonly closed = output<void>();
  readonly saved = output<OrderEditPatch>();

  readonly i18n = inject(AdminI18nService);
  private readonly fb = inject(FormBuilder);

  readonly editableItems = signal<OrderItem[]>([]);
  readonly selectedProductToAdd = signal<string>('');
  private readonly formTick = signal(0);

  readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.maxLength(100)]],
    customerPhone: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(20)]],
    customerAddress: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(300)]],
    deliveryZone: ['INSIDE_DHAKA' as 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA'],
    deliveryCharge: [0, [Validators.min(0)]],
    discount: [0, [Validators.min(0)]],
    paymentMethod: ['COD' as PaymentMethod],
    paymentStatus: ['UNPAID' as PaymentStatus],
    advancePaid: [0, [Validators.min(0)]],
    transactionId: ['', [Validators.maxLength(80)]],
    advanceVerified: [false],
    adminCallNote: ['', [Validators.maxLength(500)]],
    note: ['', [Validators.maxLength(400)]],
  });

  readonly isTerminal = computed(() => {
    const st = this.order().orderStatus;
    return st === 'CANCELLED' || st === 'RETURN';
  });

  readonly isStockDeductedOrder = computed(() => {
    const st = this.order().orderStatus;
    return st !== 'PENDING' && st !== 'CANCELLED' && st !== 'RETURN';
  });

  readonly formattedCreatedAt = computed(() => formatOrderDateTime(this.order().createdAt));
  readonly safePhone = computed(() => digitsOnlyPhone(this.order().customerPhone));
  readonly waLink = computed(() => whatsappUrlForBdPhone(this.order().customerPhone));

  readonly subtotalSale = computed(() =>
    this.editableItems().reduce((sum, it) => sum + (Number(it.unitSaleSnapshot) || 0) * it.qty, 0),
  );

  readonly liveDeliveryCharge = computed(() => {
    this.formTick();
    return Math.max(0, Number(this.form.controls.deliveryCharge.value) || 0);
  });

  readonly liveDiscount = computed(() => {
    this.formTick();
    return Math.max(0, Number(this.form.controls.discount.value) || 0);
  });

  readonly liveGrandTotal = computed(() =>
    Math.max(0, this.subtotalSale() + this.liveDeliveryCharge() - this.liveDiscount()),
  );

  readonly liveNetDue = computed(() => {
    this.formTick();
    const advance = Math.max(0, Number(this.form.controls.advancePaid.value) || 0);
    return Math.max(0, this.liveGrandTotal() - advance);
  });

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.formTick.update((v) => v + 1);
    });

    effect(() => {
      const ord = this.order();
      const locked = ord.orderStatus === 'CANCELLED' || ord.orderStatus === 'RETURN';
      this.editableItems.set(ord.items.map((it) => ({ ...it })));
      this.form.reset(
        {
          customerName: ord.customerName,
          customerPhone: ord.customerPhone,
          customerAddress: ord.customerAddress,
          deliveryZone: ord.deliveryZone ?? 'INSIDE_DHAKA',
          deliveryCharge: ord.deliveryCharge ?? 0,
          discount: ord.discount ?? 0,
          paymentMethod: ord.paymentMethod,
          paymentStatus: ord.paymentStatus,
          advancePaid: ord.advancePaid ?? 0,
          transactionId: ord.transactionId ?? '',
          advanceVerified: Boolean(ord.advanceVerified),
          adminCallNote: ord.adminCallNote ?? '',
          note: ord.note ?? '',
        },
        { emitEvent: false },
      );

      if (locked) {
        this.form.controls.deliveryZone.disable({ emitEvent: false });
        this.form.controls.paymentMethod.disable({ emitEvent: false });
        this.form.controls.paymentStatus.disable({ emitEvent: false });
        this.form.controls.advanceVerified.disable({ emitEvent: false });
      } else {
        this.form.controls.deliveryZone.enable({ emitEvent: false });
        this.form.controls.paymentMethod.enable({ emitEvent: false });
        this.form.controls.paymentStatus.enable({ emitEvent: false });
        this.form.controls.advanceVerified.enable({ emitEvent: false });
      }
      this.formTick.update((v) => v + 1);
    });
  }

  onZoneChanged(): void {
    const t = this.tenant();
    if (!t || this.isTerminal()) return;
    const zone = this.form.controls.deliveryZone.value;
    const charge =
      zone === 'OUTSIDE_DHAKA'
        ? (t.deliveryConfig?.outsideDhakaCharge ?? 120)
        : (t.deliveryConfig?.insideDhakaCharge ?? 60);
    this.form.controls.deliveryCharge.setValue(charge);
  }

  addSelectedProduct(): void {
    const pid = this.selectedProductToAdd();
    if (!pid || this.isTerminal()) return;
    const prod = this.products().find((p) => p.id === pid);
    if (!prod) return;

    this.editableItems.update((items) => {
      const existingIdx = items.findIndex((it) => it.productId === prod.id && !it.variantLabel);
      if (existingIdx >= 0) {
        return items.map((it, i) => (i === existingIdx ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...items,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          qty: 1,
          unitCostSnapshot: prod.purchaseCost ?? 0,
          unitSaleSnapshot: prod.salePrice ?? 0,
          imageUrl: prod.desktopImage,
        },
      ];
    });
    this.selectedProductToAdd.set('');
  }

  changeItemQty(index: number, delta: number): void {
    if (this.isTerminal()) return;
    this.editableItems.update((items) =>
      items.map((it, i) => (i === index ? { ...it, qty: Math.max(1, Math.min(999, it.qty + delta)) } : it)),
    );
  }

  removeItem(index: number): void {
    if (this.isTerminal() || this.editableItems().length <= 1) return;
    this.editableItems.update((items) => items.filter((_, i) => i !== index));
  }

  onSubmit(): void {
    if (this.form.invalid || this.editableItems().length === 0) return;
    const v = this.form.getRawValue();
    if (this.isTerminal()) {
      this.saved.emit({
        adminCallNote: v.adminCallNote,
        note: v.note,
      });
      return;
    }

    this.saved.emit({
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      customerAddress: v.customerAddress,
      deliveryZone: v.deliveryZone,
      deliveryCharge: Math.max(0, Number(v.deliveryCharge) || 0),
      discount: Math.max(0, Number(v.discount) || 0),
      items: this.editableItems(),
      paymentMethod: v.paymentMethod,
      paymentStatus: v.paymentStatus,
      advancePaid: Math.max(0, Number(v.advancePaid) || 0),
      transactionId: v.transactionId,
      advanceVerified: v.advanceVerified,
      adminCallNote: v.adminCallNote,
      note: v.note,
    });
  }
}
