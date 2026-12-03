import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { StoreOrder, Tenant } from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import { formatOrderDateTime, netCodDue } from './order-utils';

@Component({
  selector: 'app-bulk-invoice-modal',
  imports: [MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 print:static print:block print:p-0">
      <button
        type="button"
        aria-label="Close modal"
        (click)="closed.emit()"
        class="fixed inset-0 bg-black/50 print:hidden"
      ></button>

      <div
        role="dialog"
        aria-modal="true"
        class="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl print:max-h-none print:max-w-none print:border-0 print:shadow-none"
      >
        <!-- Sticky Modal Toolbar (Hidden in Print) -->
        <div class="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3 print:hidden">
          <div>
            <h3 class="text-sm font-bold text-zinc-950">
              @if (orders().length > 1) {
                {{ i18n.bi('Bulk Invoice Print Sheet', 'বাল্ক ইনভয়েস প্রিন্ট শিট') }} ({{ orders().length }})
              } @else {
                {{ i18n.bi('Invoice Preview', 'ইনভয়েস প্রিভিউ') }} · {{ orders()[0]?.orderNumber }}
              }
            </h3>
            <p class="text-[11px] text-zinc-500">
              {{ i18n.bi('Each invoice prints cleanly on its own page.', 'প্রতিটি ইনভয়েস আলাদা পেজে পরিষ্কারভাবে প্রিন্ট হবে।') }}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="printNow()"
              class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <mat-icon class="!text-[15px] !w-4 !h-4">print</mat-icon>
              <span>{{ orders().length > 1 ? i18n.bi('Print All', 'সব প্রিন্ট') + ' (' + orders().length + ')' : i18n.bi('Print Invoice', 'প্রিন্ট করুন') }}</span>
            </button>
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900"
              aria-label="Close"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <!-- Printable Invoice Pages -->
        <div class="flex-1 overflow-y-auto divide-y divide-dashed divide-zinc-300 px-5 py-4 print:overflow-visible print:divide-none print:p-0">
          @for (inv of orders(); track inv.id; let isLast = $last) {
            <article
              class="py-5 first:pt-1 last:pb-2 text-xs text-zinc-800"
              [class.print:break-after-page]="!isLast"
            >
              <div class="flex items-start justify-between border-b border-zinc-200 pb-3">
                <div>
                  <p class="text-base font-bold text-zinc-950">{{ tenant()?.name || 'Store Invoice' }}</p>
                  @if (tenant()?.orderSettings?.shopProfile?.phoneNumber) {
                    <p class="text-[11px] text-zinc-500">{{ tenant()?.orderSettings?.shopProfile?.phoneNumber }}</p>
                  }
                  <p class="mt-0.5 text-[11px] text-zinc-500">
                    {{ i18n.bi('Date', 'তারিখ') }}: {{ formatDate(inv.createdAt) }}
                  </p>
                </div>
                <div class="text-right">
                  <p class="font-mono text-sm font-bold text-zinc-950">{{ inv.orderNumber }}</p>
                  <p class="text-[11px] font-medium text-zinc-600">{{ inv.orderStatus }}</p>
                  @if (inv.courierName) {
                    <p class="mt-0.5 font-mono text-[11px] text-zinc-600">
                      {{ inv.courierName }} · {{ inv.trackingCode }}
                    </p>
                  }
                </div>
              </div>

              <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div class="space-y-0.5">
                  <p class="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                    {{ i18n.bi('Bill & Ship To', 'ক্রেতার তথ্য') }}
                  </p>
                  <p class="font-semibold text-zinc-950">{{ inv.customerName }}</p>
                  <p class="font-mono text-zinc-700">{{ inv.customerPhone }}</p>
                  <p class="text-zinc-600">{{ inv.customerAddress }}</p>
                </div>
                <div class="space-y-0.5 sm:text-right">
                  <p class="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                    {{ i18n.bi('Payment Summary', 'পেমেন্ট তথ্য') }}
                  </p>
                  <p class="font-medium text-zinc-900">{{ inv.paymentMethod }} · {{ inv.paymentStatus }}</p>
                  @if (inv.transactionId) {
                    <p class="font-mono text-[11px] text-zinc-600">
                      TrxID: {{ inv.transactionId }}
                      @if (inv.advanceVerified) {
                        <span class="font-semibold text-emerald-700"> (Verified)</span>
                      }
                    </p>
                  }
                </div>
              </div>

              <table class="mt-4 w-full border-t border-zinc-200">
                <thead class="border-b border-zinc-200 text-zinc-500">
                  <tr>
                    <th class="py-2 text-left font-medium">{{ i18n.bi('Item', 'পণ্য') }}</th>
                    <th class="py-2 text-right font-medium">{{ i18n.bi('Qty', 'পরিমাণ') }}</th>
                    <th class="py-2 text-right font-medium">{{ i18n.bi('Rate', 'দর') }}</th>
                    <th class="py-2 text-right font-medium">{{ i18n.bi('Amount', 'মোট') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-zinc-100">
                  @for (it of inv.items; track it.productId + '-' + $index) {
                    <tr>
                      <td class="py-2">
                        <span class="font-medium text-zinc-900">{{ it.name }}</span>
                        @if (it.variantLabel) {
                          <span class="ml-1 text-[11px] text-zinc-500">({{ it.variantLabel }})</span>
                        }
                      </td>
                      <td class="py-2 text-right font-mono tabular-nums">{{ it.qty }}</td>
                      <td class="py-2 text-right font-mono tabular-nums">৳{{ it.unitSaleSnapshot | number }}</td>
                      <td class="py-2 text-right font-mono tabular-nums">৳{{ it.unitSaleSnapshot * it.qty | number }}</td>
                    </tr>
                  }
                </tbody>
              </table>

              <div class="mt-3 ml-auto max-w-xs space-y-1 border-t border-zinc-200 pt-2.5">
                <div class="flex justify-between text-zinc-600">
                  <span>{{ i18n.bi('Subtotal', 'সাবটোটাল') }}</span>
                  <span class="font-mono tabular-nums">৳{{ inv.subtotalSaleSnapshot | number }}</span>
                </div>
                <div class="flex justify-between text-zinc-600">
                  <span>{{ i18n.bi('Delivery Charge', 'ডেলিভারি চার্জ') }}</span>
                  <span class="font-mono tabular-nums">৳{{ inv.deliveryCharge | number }}</span>
                </div>
                @if ((inv.discount ?? 0) > 0) {
                  <div class="flex justify-between text-red-600">
                    <span>{{ i18n.bi('Discount', 'ডিসকাউন্ট') }}</span>
                    <span class="font-mono tabular-nums">-৳{{ inv.discount | number }}</span>
                  </div>
                }
                <div class="flex justify-between border-t border-zinc-200 pt-1.5 text-sm font-bold text-zinc-950">
                  <span>{{ i18n.bi('Grand Total', 'সর্বমোট') }}</span>
                  <span class="font-mono tabular-nums">৳{{ inv.grandTotal | number }}</span>
                </div>
                @if ((inv.advancePaid ?? 0) > 0) {
                  <div class="flex justify-between text-emerald-700 font-medium">
                    <span>{{ i18n.bi('Advance Paid', 'অ্যাডভান্স জমা') }}</span>
                    <span class="font-mono tabular-nums">-৳{{ inv.advancePaid | number }}</span>
                  </div>
                  <div class="flex justify-between rounded-md bg-zinc-100 px-2 py-1 text-sm font-bold text-zinc-950">
                    <span>{{ i18n.bi('Net Payable (COD)', 'ক্যাশ অন ডেলিভারি বাকি') }}</span>
                    <span class="font-mono tabular-nums">৳{{ dueAmount(inv) | number }}</span>
                  </div>
                }
              </div>

              @if (inv.note) {
                <p class="mt-3 rounded-lg bg-zinc-50 px-3 py-1.5 text-[11px] text-zinc-600">
                  <strong>{{ i18n.bi('Note', 'নোট') }}:</strong> {{ inv.note }}
                </p>
              }
              @if (tenant()?.invoiceSettings?.footerNote) {
                <p class="mt-3 text-[11px] text-zinc-500">{{ tenant()?.invoiceSettings?.footerNote }}</p>
              }
            </article>
          }
        </div>
      </div>
    </div>
  `,
})
export class BulkInvoiceModal {
  readonly orders = input.required<StoreOrder[]>();
  readonly tenant = input<Tenant | null>(null);
  readonly closed = output<void>();

  readonly i18n = inject(AdminI18nService);

  formatDate(raw: unknown): string {
    return formatOrderDateTime(raw).full;
  }

  dueAmount(order: StoreOrder): number {
    return netCodDue(order);
  }

  printNow(): void {
    window.print();
  }
}
