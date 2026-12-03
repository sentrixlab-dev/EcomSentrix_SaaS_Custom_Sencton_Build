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
  IncompleteOrder,
  OrderItem,
  PaymentMethod,
  StoreProduct,
  Tenant,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import { ManualOrderInput } from '../../services/tenant-admin.service';

@Component({
  selector: 'app-create-order-modal',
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
        class="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div>
            <h3 class="text-sm font-bold text-zinc-950">
              @if (prefillIncomplete()) {
                {{ i18n.bi('Convert Incomplete Lead to Order', 'অসম্পূর্ণ লিড থেকে অর্ডার তৈরি') }}
              } @else {
                {{ i18n.bi('Create Manual Order', 'ম্যানুয়াল অর্ডার তৈরি করুন') }}
              }
            </h3>
            <p class="mt-0.5 text-xs text-zinc-500">
              {{
                i18n.bi(
                  'Phone, WhatsApp, or Facebook inbox order entry with auto total & stock sync.',
                  'ফোন, হোয়াটসঅ্যাপ বা ফেসবুক ইনবক্স অর্ডার এন্ট্রি — স্বয়ংক্রিয় টোটাল ও স্টক সিঙ্কসহ।'
                )
              }}
            </p>
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close"
          >
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          @if (prefillIncomplete(); as inc) {
            <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-900">
              <p class="font-semibold">
                {{ i18n.bi('Converting Abandoned Cart', 'অসম্পূর্ণ কার্ট কনভার্ট হচ্ছে') }} · {{ inc.customerPhone }}
              </p>
              @if (inc.cartSummary) {
                <p class="mt-0.5 text-[11px] text-emerald-800">{{ inc.cartSummary }}</p>
              }
            </div>
          }

          <!-- Step 1: Product Picker -->
          <div class="space-y-2.5">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {{ i18n.bi('1. Select Products', '১. পণ্য নির্বাচন করুন') }}
            </h4>

            <div class="flex flex-wrap items-center gap-2">
              <select
                [value]="selectedProductId()"
                (change)="selectedProductId.set($any($event.target).value)"
                class="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900"
              >
                <option value="">{{ i18n.bi('Choose a product from your store...', 'স্টোর থেকে একটি পণ্য বেছে নিন...') }}</option>
                @for (p of activeProducts(); track p.id) {
                  <option [value]="p.id">{{ p.name }} — ৳{{ p.salePrice }} (Stock: {{ p.stockQty }})</option>
                }
              </select>
              <button
                type="button"
                (click)="addProduct()"
                [disabled]="!selectedProductId()"
                class="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
              >
                <mat-icon class="!text-[15px] !w-4 !h-4">add_shopping_cart</mat-icon>
                <span>{{ i18n.bi('Add Item', 'যোগ করুন') }}</span>
              </button>
            </div>

            @if (selectedItems().length === 0) {
              <div class="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-5 text-center text-zinc-500">
                {{ i18n.bi('Add at least 1 product to build this order.', 'অর্ডার তৈরি করতে অন্তত ১টি পণ্য যোগ করুন।') }}
              </div>
            } @else {
              <div class="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                @for (it of selectedItems(); track it.productId + '-' + $index) {
                  <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div class="min-w-0 flex-1">
                      <p class="font-medium text-zinc-950 truncate">{{ it.name }}</p>
                      <p class="text-[11px] text-zinc-500">৳{{ it.unitSaleSnapshot | number }} {{ i18n.bi('unit', 'প্রতি পিস') }}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <div class="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50">
                        <button
                          type="button"
                          (click)="adjustQty($index, -1)"
                          [disabled]="it.qty <= 1"
                          class="px-2 py-1 text-zinc-700 hover:bg-zinc-200 disabled:opacity-40"
                        >
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">remove</mat-icon>
                        </button>
                        <span class="min-w-[26px] text-center font-mono font-semibold tabular-nums">{{ it.qty }}</span>
                        <button
                          type="button"
                          (click)="adjustQty($index, 1)"
                          class="px-2 py-1 text-zinc-700 hover:bg-zinc-200"
                        >
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">add</mat-icon>
                        </button>
                      </div>
                      <span class="min-w-[68px] text-right font-mono font-semibold tabular-nums">
                        ৳{{ it.unitSaleSnapshot * it.qty | number }}
                      </span>
                      <button
                        type="button"
                        (click)="removeItem($index)"
                        class="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">delete_outline</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <!-- Step 2: Customer Information -->
          <div class="space-y-3 border-t border-zinc-200 pt-4">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {{ i18n.bi('2. Customer & Delivery', '২. কাস্টমার ও ডেলিভারি') }}
            </h4>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Customer Name *', 'কাস্টমারের নাম *') }}</span>
                <input
                  type="text"
                  formControlName="customerName"
                  [placeholder]="i18n.bi('Full name', 'পূর্ণ নাম')"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-zinc-950 focus:outline-none"
                />
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Phone (BD 11 Digits) *', 'ফোন নাম্বার (১১ ডিজিট) *') }}</span>
                <input
                  type="tel"
                  formControlName="customerPhone"
                  placeholder="017XXXXXXXX"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs focus:border-zinc-950 focus:outline-none"
                />
              </label>

              <label class="block space-y-1 sm:col-span-2">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Full Address *', 'সম্পূর্ণ ঠিকানা *') }}</span>
                <textarea
                  rows="2"
                  formControlName="customerAddress"
                  [placeholder]="i18n.bi('House, Road, Area, Thana, District', 'বাসা, রোড, এলাকা, থানা, জেলা')"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-zinc-950 focus:outline-none"
                ></textarea>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Delivery Zone', 'ডেলিভারি জোন') }}</span>
                <select
                  formControlName="deliveryZone"
                  (change)="applyZoneCharge()"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="INSIDE_DHAKA">{{ i18n.bi('Inside Dhaka', 'ঢাকার ভিতরে') }}</option>
                  <option value="OUTSIDE_DHAKA">{{ i18n.bi('Outside Dhaka', 'ঢাকার বাইরে') }}</option>
                </select>
              </label>

              <div class="grid grid-cols-2 gap-2">
                <label class="block space-y-1">
                  <span class="font-medium text-zinc-700">{{ i18n.bi('Delivery (৳)', 'ডেলিভারি (৳)') }}</span>
                  <input
                    type="number"
                    min="0"
                    formControlName="deliveryCharge"
                    class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </label>

                <label class="block space-y-1">
                  <span class="font-medium text-zinc-700">{{ i18n.bi('Discount (৳)', 'ডিসকাউন্ট (৳)') }}</span>
                  <input
                    type="number"
                    min="0"
                    formControlName="discount"
                    class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </label>
              </div>
            </div>
          </div>

          <!-- Step 3: Payment, Advance / TrxID & Status -->
          <div class="space-y-3 border-t border-zinc-200 pt-4">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {{ i18n.bi('3. Payment, Advance & Initial Status', '৩. পেমেন্ট, অ্যাডভান্স ও স্ট্যাটাস') }}
            </h4>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Initial Status', 'শুরুর স্ট্যাটাস') }}</span>
                <select
                  formControlName="orderStatus"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                </select>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Method', 'মেথড') }}</span>
                <select
                  formControlName="paymentMethod"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="COD">COD</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="SSLCOMMERZ">SSLCommerz</option>
                </select>
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('Advance Paid (৳)', 'অ্যাডভান্স (৳)') }}</span>
                <input
                  type="number"
                  min="0"
                  formControlName="advancePaid"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs tabular-nums"
                />
              </label>

              <label class="block space-y-1">
                <span class="font-medium text-zinc-700">{{ i18n.bi('TrxID (Optional)', 'TrxID (ঐচ্ছিক)') }}</span>
                <input
                  type="text"
                  formControlName="transactionId"
                  placeholder="e.g. NG82K91A"
                  class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs uppercase"
                />
              </label>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3">
              <label class="inline-flex items-center gap-2 font-medium text-zinc-800">
                <input
                  type="checkbox"
                  formControlName="advanceVerified"
                  class="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{{ i18n.bi('Advance / TrxID verified', 'অ্যাডভান্স / TrxID ভেরিফায়েড') }}</span>
              </label>
            </div>

            <label class="block space-y-1">
              <span class="font-medium text-zinc-700">{{ i18n.bi('Admin Call Note', 'অ্যাডমিন কল নোট') }}</span>
              <textarea
                rows="2"
                formControlName="adminCallNote"
                [placeholder]="i18n.bi('Optional call summary or delivery instruction...', 'কল নোট বা ডেলিভারি নির্দেশনা...')"
                class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-zinc-950 focus:outline-none"
              ></textarea>
            </label>
          </div>

          <!-- Totals Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
            <div class="space-y-0.5">
              <p class="text-[11px] text-zinc-500">
                {{ i18n.bi('Subtotal', 'সাবটোটাল') }} ৳{{ subtotal() | number }} + {{ i18n.bi('Delivery', 'ডেলিভারি') }} ৳{{ liveDelivery() | number }} - {{ i18n.bi('Discount', 'ডিসকাউন্ট') }} ৳{{ liveDiscount() | number }}
              </p>
              <p class="text-sm font-bold text-zinc-950 font-mono tabular-nums">
                {{ i18n.bi('Grand Total', 'সর্বমোট') }}: ৳{{ grandTotal() | number }}
              </p>
            </div>
            <div class="text-right">
              <p class="text-[11px] font-medium text-emerald-700">{{ i18n.bi('Net COD Due', 'বাকি পাওনা') }}</p>
              <p class="font-mono text-base font-bold tabular-nums text-emerald-800">৳{{ netDue() | number }}</p>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 border-t border-zinc-200 pt-3">
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {{ i18n.bi('Cancel', 'বাতিল') }}
            </button>
            <button
              type="submit"
              [disabled]="creating() || form.invalid || selectedItems().length === 0"
              class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">check_circle</mat-icon>
              <span>{{ creating() ? i18n.bi('Creating...', 'তৈরি হচ্ছে...') : i18n.bi('Create Order', 'অর্ডার তৈরি করুন') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class CreateOrderModal {
  readonly products = input<StoreProduct[]>([]);
  readonly tenant = input<Tenant | null>(null);
  readonly prefillIncomplete = input<IncompleteOrder | null>(null);
  readonly creating = input<boolean>(false);

  readonly closed = output<void>();
  readonly created = output<ManualOrderInput>();

  readonly i18n = inject(AdminI18nService);
  private readonly fb = inject(FormBuilder);

  readonly selectedProductId = signal<string>('');
  readonly selectedItems = signal<OrderItem[]>([]);
  private readonly formTick = signal(0);

  readonly activeProducts = computed(() =>
    this.products().filter((p) => p.status !== 'INACTIVE'),
  );

  readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.maxLength(100)]],
    customerPhone: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(20)]],
    customerAddress: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(300)]],
    deliveryZone: ['INSIDE_DHAKA' as 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA'],
    deliveryCharge: [60, [Validators.min(0)]],
    discount: [0, [Validators.min(0)]],
    orderStatus: ['CONFIRMED' as 'PENDING' | 'CONFIRMED'],
    paymentMethod: ['COD' as PaymentMethod],
    advancePaid: [0, [Validators.min(0)]],
    transactionId: ['', [Validators.maxLength(80)]],
    advanceVerified: [false],
    adminCallNote: ['', [Validators.maxLength(500)]],
  });

  readonly subtotal = computed(() =>
    this.selectedItems().reduce((sum, it) => sum + (Number(it.unitSaleSnapshot) || 0) * it.qty, 0),
  );
  readonly liveDelivery = computed(() => {
    this.formTick();
    return Math.max(0, Number(this.form.controls.deliveryCharge.value) || 0);
  });
  readonly liveDiscount = computed(() => {
    this.formTick();
    return Math.max(0, Number(this.form.controls.discount.value) || 0);
  });
  readonly grandTotal = computed(() =>
    Math.max(0, this.subtotal() + this.liveDelivery() - this.liveDiscount()),
  );
  readonly netDue = computed(() => {
    this.formTick();
    const adv = Math.max(0, Number(this.form.controls.advancePaid.value) || 0);
    return Math.max(0, this.grandTotal() - adv);
  });

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.formTick.update((v) => v + 1);
    });

    effect(() => {
      const t = this.tenant();
      const inc = this.prefillIncomplete();
      const defaultInside = t?.deliveryConfig?.insideDhakaCharge ?? 60;
      this.form.patchValue(
        {
          customerName: inc?.customerName ?? '',
          customerPhone: inc?.customerPhone ?? '',
          customerAddress: inc?.customerAddress ?? '',
          deliveryZone: 'INSIDE_DHAKA',
          deliveryCharge: defaultInside,
          adminCallNote: inc?.note ? inc.note : inc?.cartSummary ? `Recovered lead: ${inc.cartSummary}` : '',
        },
        { emitEvent: false },
      );
      this.formTick.update((v) => v + 1);
    });
  }

  applyZoneCharge(): void {
    const t = this.tenant();
    const zone = this.form.controls.deliveryZone.value;
    const charge =
      zone === 'OUTSIDE_DHAKA'
        ? (t?.deliveryConfig?.outsideDhakaCharge ?? 120)
        : (t?.deliveryConfig?.insideDhakaCharge ?? 60);
    this.form.controls.deliveryCharge.setValue(charge);
  }

  addProduct(): void {
    const pid = this.selectedProductId();
    if (!pid) return;
    const prod = this.products().find((p) => p.id === pid);
    if (!prod) return;

    this.selectedItems.update((items) => {
      const idx = items.findIndex((it) => it.productId === prod.id);
      if (idx >= 0) {
        return items.map((it, i) => (i === idx ? { ...it, qty: it.qty + 1 } : it));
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
    this.selectedProductId.set('');
  }

  adjustQty(index: number, delta: number): void {
    this.selectedItems.update((items) =>
      items.map((it, i) => (i === index ? { ...it, qty: Math.max(1, Math.min(999, it.qty + delta)) } : it)),
    );
  }

  removeItem(index: number): void {
    this.selectedItems.update((items) => items.filter((_, i) => i !== index));
  }

  onSubmit(): void {
    if (this.form.invalid || this.selectedItems().length === 0) return;
    const v = this.form.getRawValue();
    this.created.emit({
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      customerAddress: v.customerAddress,
      deliveryZone: v.deliveryZone,
      deliveryCharge: Math.max(0, Number(v.deliveryCharge) || 0),
      discount: Math.max(0, Number(v.discount) || 0),
      items: this.selectedItems(),
      paymentMethod: v.paymentMethod,
      advancePaid: Math.max(0, Number(v.advancePaid) || 0),
      transactionId: v.transactionId.trim() || undefined,
      advanceVerified: v.advanceVerified,
      orderStatus: v.orderStatus,
      adminCallNote: v.adminCallNote.trim() || undefined,
      sourceIncompleteId: this.prefillIncomplete()?.id,
    });
  }
}
