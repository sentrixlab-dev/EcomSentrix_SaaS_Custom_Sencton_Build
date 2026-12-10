import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { StoreProduct } from '../../../core/models/saas.models';

@Component({
  selector: 'app-sentrix-product-card',
  imports: [MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'panjabi' && layout() === 'grid') {
      <!-- Panjabi Minimal Ethnic Fashion Card (4:5 Portrait Model Frame) -->
      <article class="group relative flex flex-col bg-white">
        <div class="relative aspect-[4/5] w-full overflow-hidden bg-[#F5F4F1]">
          @if (discountPercent() > 0) {
            <span class="pointer-events-none absolute top-2 left-2 z-10 rounded-[2px] border border-red-300 bg-white/95 px-2 py-0.5 text-[10.5px] font-bold text-[#DC2626] tabular-nums">
              -{{ discountPercent() }}%
            </span>
          }
          <button
            type="button"
            (click)="viewProduct.emit(product())"
            class="block h-full w-full focus:outline-none"
          >
            @if (product().desktopImage && !imgBroken()) {
              <img
                [src]="product().desktopImage"
                [alt]="product().name"
                loading="lazy"
                decoding="async"
                (error)="imgBroken.set(true)"
                class="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                referrerpolicy="no-referrer"
              />
            } @else {
              <div class="flex h-full w-full items-center justify-center text-slate-300">
                <mat-icon class="!text-[40px] !w-10 !h-10">checkroom</mat-icon>
              </div>
            }
          </button>
          <button
            type="button"
            (click)="$event.stopPropagation(); addToCart.emit(product())"
            [attr.aria-label]="isBn() ? 'কার্টে যোগ করুন' : 'Quick Add to Cart'"
            class="absolute bottom-2.5 right-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#183D35] border border-slate-200/80 shadow-sm opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 hover:bg-[#183D35] hover:text-white hover:border-[#183D35] transition-all"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">add_shopping_cart</mat-icon>
          </button>
        </div>

        <div class="mt-2.5 flex flex-col text-left">
          <button
            type="button"
            (click)="viewProduct.emit(product())"
            class="text-left text-[11.5px] sm:text-[12.5px] font-bold uppercase tracking-wide leading-[1.32] text-[#111827] hover:text-[#183D35] line-clamp-2 min-h-[2.6em] transition-colors"
            [title]="product().name"
          >
            {{ product().name }}
          </button>
          <div class="mt-1 flex items-baseline gap-1.5 tabular-nums text-[13px]">
            @if (hasStrikePrice()) {
              <span class="text-slate-400 line-through font-medium">
                {{ product().regularPrice | number:'1.0-0' }}{{ currency() }}
              </span>
            }
            <span class="font-extrabold text-[#111827]">
              {{ effectivePrice() | number:'1.0-0' }}{{ currency() }}
            </span>
          </div>
        </div>
      </article>
    } @else if (variant() === 'amar-bazar' && layout() === 'grid') {
      <!-- Amar Bazar Clean Card: Green/Orange Badge + Hover-Orange Add to Cart -->
      <article class="group relative flex flex-col rounded-[7px] border border-slate-200/80 bg-white p-2.5 sm:p-3 transition-all duration-200 hover:shadow-md">
        @if (discountPercent() > 0) {
          <span class="absolute top-2.5 left-2.5 z-10 rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
            {{ discountPercent() }}% OFF
          </span>
        } @else {
          <span class="absolute top-2.5 left-2.5 z-10 rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white">
            Organic
          </span>
        }
        <button
          type="button"
          (click)="viewProduct.emit(product())"
          class="relative aspect-square w-full overflow-hidden rounded-[6px] bg-white flex items-center justify-center p-2"
        >
          @if (product().desktopImage && !imgBroken()) {
            <img
              [src]="product().desktopImage"
              [alt]="product().name"
              loading="lazy"
              decoding="async"
              (error)="imgBroken.set(true)"
              class="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
              referrerpolicy="no-referrer"
            />
          } @else {
            <mat-icon class="!text-[34px] !w-9 !h-9 text-slate-300">eco</mat-icon>
          }
        </button>

        <div class="mt-2 flex flex-1 flex-col">
          <button
            type="button"
            (click)="viewProduct.emit(product())"
            class="text-left text-[12.5px] sm:text-[13px] font-semibold leading-snug text-[#111827] hover:text-[#F48721] line-clamp-2 min-h-[2.45em] transition-colors"
          >
            {{ product().name }}
          </button>

          <div class="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span class="text-[14px] font-extrabold text-[#F48721]">
              {{ effectivePrice() | number:'1.0-0' }}{{ currency() }}
            </span>
            @if (hasStrikePrice()) {
              <span class="text-[11px] text-slate-400 line-through">
                {{ product().regularPrice | number:'1.0-0' }}{{ currency() }}
              </span>
            }
          </div>

          <button
            type="button"
            (click)="addToCart.emit(product())"
            class="mt-auto pt-2.5 w-full"
          >
            <span class="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[5px] border border-slate-300 bg-white px-2 text-[11px] font-semibold text-[#111827] transition-colors hover:border-[#F48721] hover:bg-[#F48721] hover:text-white group-hover:border-[#F48721]/60">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">shopping_cart</mat-icon>
              <span>{{ isBn() ? 'কার্টে যোগ করুন' : 'Add to Cart' }}</span>
            </span>
          </button>
        </div>
      </article>
    } @else if (variant() === 'nexora' && layout() === 'grid') {
      <!-- Nexora Mart Tri-Tone Product Card -->
      <article
        class="group relative flex flex-col rounded-[8px] border border-slate-200/90 bg-white p-2.5 sm:p-3 transition-all duration-200 hover:shadow-md"
        [style.--card-primary]="primaryColor() || '#FF6900'"
      >
        @if (discountPercent() > 0) {
          <span class="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 rounded bg-[#CC0000] px-1.5 sm:px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
            {{ discountPercent() }}% OFF
          </span>
        }
        <button
          type="button"
          (click)="viewProduct.emit(product())"
          class="relative aspect-square w-full overflow-hidden rounded-[6px] bg-white flex items-center justify-center p-1.5 sm:p-2"
        >
          @if (product().desktopImage && !imgBroken()) {
            <img
              [src]="product().desktopImage"
              [alt]="product().name"
              loading="lazy"
              decoding="async"
              (error)="imgBroken.set(true)"
              class="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
              referrerpolicy="no-referrer"
            />
          } @else {
            <mat-icon class="!text-[34px] !w-9 !h-9 text-slate-300">inventory_2</mat-icon>
          }
        </button>

        <div class="mt-2 sm:mt-2.5 flex flex-1 flex-col">
          <button
            type="button"
            (click)="viewProduct.emit(product())"
            class="text-left text-[12.5px] sm:text-[13px] font-semibold leading-snug text-[#111827] hover:text-[var(--card-primary)] line-clamp-2 min-h-[2.45em] transition-colors"
          >
            {{ product().name }}
          </button>

          <div class="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span class="text-[14.5px] sm:text-[15px] font-extrabold text-[var(--card-primary)]">
              {{ effectivePrice() | number:'1.0-0' }}{{ currency() }}
            </span>
            @if (hasStrikePrice()) {
              <span class="text-[11px] text-slate-400 line-through">
                {{ product().regularPrice | number:'1.0-0' }}{{ currency() }}
              </span>
            }
          </div>

          <div
            [class]="
              mobileView()
                ? 'mt-auto pt-2.5 grid grid-cols-1 gap-1.5'
                : 'mt-auto pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5'
            "
          >
            <button
              type="button"
              (click)="addToCart.emit(product())"
              class="inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] border border-slate-300 bg-white px-2 text-[11px] font-semibold text-[#111827] hover:bg-[var(--card-primary)] hover:border-[var(--card-primary)] hover:text-white active:bg-[var(--card-primary)] active:border-[var(--card-primary)] active:text-white transition-colors"
            >
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5 shrink-0">shopping_cart</mat-icon>
              <span class="truncate">{{ isBn() ? 'কার্টে যোগ' : 'Add to Cart' }}</span>
            </button>
            <button
              type="button"
              (click)="buyNow.emit(product())"
              class="inline-flex h-8 items-center justify-center gap-1 rounded-[4px] bg-[var(--card-primary)] hover:brightness-95 px-2 text-[11.5px] font-bold text-white transition-all"
            >
              <mat-icon [class]="mobileView() ? '!text-[14px] !w-3.5 !h-3.5 shrink-0' : 'sm:hidden !text-[14px] !w-3.5 !h-3.5 shrink-0'">payments</mat-icon>
              <span class="whitespace-nowrap">{{ isBn() ? 'কিনুন' : 'Buy' }}</span>
            </button>
          </div>
        </div>
      </article>
    } @else if (layout() === 'list') {
      <!-- Horizontal List Card (Category Page List View) -->
      <article
        class="group relative flex flex-col sm:flex-row gap-4 rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5"
        [class]="
          darkMode()
            ? 'border-white/10 bg-[#151821] hover:border-white/20 hover:shadow-lg hover:shadow-black/30'
            : 'border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-md'
        "
      >
        <button
          type="button"
          (click)="viewProduct.emit(product())"
          class="relative w-full sm:w-48 aspect-[4/3] shrink-0 overflow-hidden rounded-xl flex items-center justify-center"
          [class]="darkMode() ? 'bg-white/[0.04]' : 'bg-slate-100/80'"
        >
          @if (discountPercent() > 0) {
            <span
              class="absolute top-2 left-2 z-10 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white tabular-nums shadow-xs"
              [style.background-color]="primaryColor()"
            >
              {{ discountPercent() }}% OFF
            </span>
          }
          @if (product().desktopImage && !imgBroken()) {
            <img
              [src]="product().desktopImage"
              [alt]="product().name"
              loading="lazy"
              decoding="async"
              (error)="imgBroken.set(true)"
              class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              referrerpolicy="no-referrer"
            />
          } @else {
            <div class="flex flex-col items-center justify-center gap-1 text-slate-400">
              <mat-icon class="!text-[34px] !w-9 !h-9 opacity-50">inventory_2</mat-icon>
              <span class="text-[10px] font-medium truncate max-w-[120px]">{{ product().categoryName || 'Item' }}</span>
            </div>
          }
        </button>

        <div class="flex flex-1 flex-col justify-between min-w-0 py-0.5">
          <div>
            <div class="flex items-start justify-between gap-2">
              <button
                type="button"
                (click)="viewProduct.emit(product())"
                class="text-left text-sm sm:text-base font-bold transition-colors hover:underline line-clamp-2"
                [class]="darkMode() ? 'text-white' : 'text-slate-900'"
              >
                {{ product().name }}
              </button>
              <button
                type="button"
                (click)="toggleWishlist.emit(product().id)"
                [attr.aria-label]="isBn() ? 'উইশলিস্ট' : 'Toggle wishlist'"
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors"
                [class]="
                  wishlisted()
                    ? 'border-transparent text-white'
                    : darkMode()
                      ? 'border-white/10 text-slate-300 hover:bg-white/10'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                "
                [style.background-color]="wishlisted() ? primaryColor() : ''"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">{{ wishlisted() ? 'favorite' : 'favorite_border' }}</mat-icon>
              </button>
            </div>

            <div class="mt-1.5 flex items-center gap-1.5 text-xs tabular-nums">
              <span class="inline-flex items-center gap-0.5 font-bold text-amber-500">
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">star</mat-icon>
                <span>{{ ratingAvg() }}</span>
              </span>
              <span [class]="darkMode() ? 'text-slate-400' : 'text-slate-500'">
                ({{ soldCount() }} {{ isBn() ? 'বিক্রিত' : 'Sold' }})
              </span>
            </div>

            @if (product().description) {
              <p
                class="mt-2 text-xs leading-relaxed line-clamp-2"
                [class]="darkMode() ? 'text-slate-400' : 'text-slate-600'"
              >
                {{ product().description }}
              </p>
            }
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-baseline gap-2 tabular-nums">
              <span class="text-base sm:text-lg font-extrabold" [style.color]="primaryColor()">
                {{ currency() }}{{ effectivePrice() | number }}
              </span>
              @if (hasStrikePrice()) {
                <span class="text-xs line-through" [class]="darkMode() ? 'text-slate-500' : 'text-slate-400'">
                  {{ currency() }}{{ product().regularPrice | number }}
                </span>
              }
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="addToCart.emit(product())"
                [attr.aria-label]="isBn() ? 'কার্টে যোগ করুন' : 'Add to cart'"
                class="inline-flex h-9 w-10 items-center justify-center rounded-xl border transition-all hover:scale-[1.03]"
                [class]="
                  darkMode()
                    ? 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/12 hover:text-white'
                    : 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 hover:text-slate-950'
                "
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">shopping_cart</mat-icon>
              </button>
              @if (showBuyNow()) {
                <button
                  type="button"
                  (click)="buyNow.emit(product())"
                  class="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                  [style.background-color]="primaryColor()"
                >
                  <span>{{ isBn() ? 'এখনই কিনুন' : 'Buy Now' }}</span>
                  <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                </button>
              }
            </div>
          </div>
        </div>
      </article>
    } @else {
      <!-- Refined E-Commerce Vertical Card (Matches Desktop & Mobile Reference Design) -->
      <article
        class="group relative flex h-full flex-col justify-between rounded-2xl border transition-all duration-200 hover:-translate-y-0.5"
        [class]="
          (variant() === 'flash' ? 'p-3' : 'p-2.5') +
          ' ' +
          (darkMode()
            ? 'border-white/10 bg-[#151821] hover:border-white/20 hover:shadow-lg hover:shadow-black/30'
            : 'border-slate-200/80 bg-white shadow-2xs hover:border-slate-300 hover:shadow-md')
        "
      >
        <div>
          <!-- Image Container (4:3 Clean Full-Bleed Rounded Frame) -->
          <div
            class="relative aspect-[4/3] w-full overflow-hidden rounded-xl flex items-center justify-center"
            [class]="darkMode() ? 'bg-white/[0.04]' : 'bg-slate-100/80'"
          >
            @if (discountPercent() > 0) {
              <span
                class="absolute top-2 left-2 z-10 rounded-full px-2 py-0.5 text-[10px] font-bold text-white tabular-nums shadow-xs"
                [style.background-color]="primaryColor()"
              >
                {{ discountPercent() }}% OFF
              </span>
            }

            <button
              type="button"
              (click)="toggleWishlist.emit(product().id)"
              [attr.aria-label]="isBn() ? 'উইশলিস্ট' : 'Toggle wishlist'"
              class="absolute top-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border shadow-2xs transition-all"
              [class]="
                wishlisted()
                  ? 'border-transparent text-white'
                  : darkMode()
                    ? 'border-white/15 bg-black/55 text-slate-200 hover:bg-black/75'
                    : 'border-slate-200/80 bg-white/95 text-slate-600 hover:text-slate-900'
              "
              [style.background-color]="wishlisted() ? primaryColor() : ''"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">
                {{ wishlisted() ? 'favorite' : 'favorite_border' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="viewProduct.emit(product())"
              class="flex h-full w-full items-center justify-center focus:outline-none"
            >
              @if (product().desktopImage && !imgBroken()) {
                <img
                  [src]="product().desktopImage"
                  [alt]="product().name"
                  loading="lazy"
                  decoding="async"
                  (error)="imgBroken.set(true)"
                  class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  referrerpolicy="no-referrer"
                />
              } @else {
                <div class="flex flex-col items-center justify-center gap-1 text-slate-400">
                  <mat-icon class="!text-[34px] !w-9 !h-9 opacity-45">inventory_2</mat-icon>
                  <span class="text-[10px] font-medium truncate max-w-[90px]">{{ product().categoryName || 'Product' }}</span>
                </div>
              }
            </button>
          </div>

          <!-- Title (Clean 2-Line Aligned) -->
          <button
            type="button"
            (click)="viewProduct.emit(product())"
            class="mt-2.5 block w-full text-left font-bold leading-snug line-clamp-2 transition-colors hover:underline"
            [class]="
              (variant() === 'flash' ? 'text-[13px] min-h-[2.45em]' : 'text-[12px] sm:text-[12.5px] min-h-[2.45em]') +
              ' ' +
              (darkMode() ? 'text-slate-100' : 'text-slate-900')
            "
            [title]="product().name"
          >
            {{ product().name }}
          </button>

          <!-- Star Rating + Sold Count -->
          <div class="mt-1.5 flex items-center gap-1 text-[11px] tabular-nums">
            <span class="inline-flex items-center gap-0.5 font-bold text-amber-500">
              <mat-icon class="!text-[13px] !w-3.5 !h-3.5">star</mat-icon>
              <span>{{ ratingAvg() }}</span>
            </span>
            <span [class]="darkMode() ? 'text-slate-400' : 'text-slate-500'">
              ({{ soldCount() }} {{ isBn() ? 'বিক্রিত' : 'Sold' }})
            </span>
          </div>

          <!-- Price Line -->
          <div class="mt-1 flex items-baseline gap-1.5 tabular-nums">
            <span
              class="font-extrabold"
              [class]="variant() === 'flash' ? 'text-[15px]' : 'text-[14px]'"
              [style.color]="primaryColor()"
            >
              {{ currency() }}{{ effectivePrice() | number }}
            </span>
            @if (hasStrikePrice()) {
              <span class="text-[11px] line-through" [class]="darkMode() ? 'text-slate-500' : 'text-slate-400'">
                {{ currency() }}{{ product().regularPrice | number }}
              </span>
            }
          </div>
        </div>

        <!-- Unified Bottom Action Row (Cart Icon + Buy Now →) -->
        <div class="mt-2.5 flex items-center gap-1.5">
          <button
            type="button"
            (click)="addToCart.emit(product())"
            [attr.aria-label]="isBn() ? 'কার্টে যোগ করুন' : 'Add to cart'"
            class="flex shrink-0 items-center justify-center rounded-lg border transition-all hover:scale-[1.04]"
            [class]="
              (variant() === 'flash' ? 'h-9 w-10' : 'h-8 w-9') +
              ' ' +
              (darkMode()
                ? 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/12 hover:text-white'
                : 'border-slate-200/90 bg-slate-100/90 text-slate-700 hover:bg-slate-200 hover:text-slate-950')
            "
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">shopping_cart</mat-icon>
          </button>

          @if (showBuyNow()) {
            <button
              type="button"
              (click)="buyNow.emit(product())"
              class="flex flex-1 items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
              [class]="variant() === 'flash' ? 'h-9' : 'h-8'"
              [style.background-color]="primaryColor()"
            >
              <span>{{ isBn() ? 'এখনই কিনুন' : 'Buy Now' }}</span>
              @if (variant() === 'flash' || showArrowOnBuy()) {
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">arrow_forward</mat-icon>
              }
            </button>
          } @else {
            <button
              type="button"
              (click)="addToCart.emit(product())"
              class="flex flex-1 items-center justify-center rounded-lg px-2 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
              [class]="variant() === 'flash' ? 'h-9' : 'h-8'"
              [style.background-color]="primaryColor()"
            >
              {{ isBn() ? 'কার্টে যোগ' : 'Add to Cart' }}
            </button>
          }
        </div>
      </article>
    }
  `,
})
export class SentrixProductCard {
  readonly product = input.required<StoreProduct>();
  readonly overridePrice = input<number | null>(null);
  readonly currency = input<string>('৳');
  readonly primaryColor = input<string>('#EE2B55');
  readonly darkMode = input<boolean>(false);
  readonly isBn = input<boolean>(false);
  readonly showBuyNow = input<boolean>(true);
  readonly showArrowOnBuy = input<boolean>(false);
  readonly mobileView = input<boolean>(false);
  readonly variant = input<'standard' | 'flash' | 'nexora' | 'amar-bazar' | 'panjabi'>('standard');
  readonly layout = input<'grid' | 'list'>('grid');
  readonly ratingAvg = input<number>(4.8);
  readonly ratingCount = input<number>(3);
  readonly soldCount = input<number>(152);
  readonly wishlisted = input<boolean>(false);

  readonly viewProduct = output<StoreProduct>();
  readonly addToCart = output<StoreProduct>();
  readonly buyNow = output<StoreProduct>();
  readonly toggleWishlist = output<string>();

  readonly imgBroken = signal(false);

  readonly effectivePrice = computed(() => {
    const ov = this.overridePrice();
    if (ov !== null && ov > 0) return ov;
    const p = this.product();
    return p.salePrice > 0 ? p.salePrice : p.regularPrice;
  });

  readonly hasStrikePrice = computed(() => {
    const p = this.product();
    return p.regularPrice > this.effectivePrice();
  });

  readonly discountPercent = computed(() => {
    const p = this.product();
    const eff = this.effectivePrice();
    if (p.regularPrice <= eff || p.regularPrice <= 0) return 0;
    return Math.round(((p.regularPrice - eff) / p.regularPrice) * 100);
  });
}
