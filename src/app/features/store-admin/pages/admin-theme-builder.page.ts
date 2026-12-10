import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { FirebaseService, OperationType } from '../../../core/firebase/firebase.service';
import { StoreThemeConfig, sanitizeId } from '../../../core/models/saas.models';
import {
  StorefrontPageView,
  TEMPLATE_CATALOG_CARDS,
  TemplateCatalogCard,
  ThemeBuilderConfig,
  createAmarBazarPresetConfig,
  createNexoraMartPresetConfig,
  createPanjabiPresetConfig,
  mergeBuilderConfig,
} from '../../../core/models/theme-builder.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { FontEngineService, PRESET_FONTS } from '../../../core/services/font-engine.service';
import { DEFAULT_THEME_CONFIG, SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import { TenantAdminService } from '../services/tenant-admin.service';
import {
  PREVIEW_FALLBACK_CATEGORIES,
  PREVIEW_FALLBACK_PRODUCTS,
  ThemeCustomizerShell,
} from './theme-builder/theme-customizer-shell';

type CardPreviewView = 'home' | 'category' | 'product';

@Component({
  selector: 'app-admin-theme-builder-page',
  imports: [MatIconModule, ThemeCustomizerShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      @if (selectedDetailTemplate(); as detailTpl) {
        @let detailState = getTemplateState(detailTpl);
        @let detailActive = detailState === 'unlocked' && builderDraft().templateId === detailTpl.id;
        <!-- ==================== SINGLE TEMPLATE DETAIL & LIVE PREVIEW VIEW ==================== -->
        <div class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <button
                type="button"
                (click)="closeTemplateDetail()"
                class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11141C] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">arrow_back</mat-icon>
                <span>{{ i18n.bi('Back to Templates', 'টেমপ্লেট তালিকায় ফিরুন') }}</span>
              </button>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <h1 class="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                    {{ i18n.bi(detailTpl.name, detailTpl.nameBn) }}
                  </h1>
                  @if (detailActive) {
                    <span class="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                      {{ i18n.bi('Active', 'চালু') }}
                    </span>
                  } @else if (detailState === 'locked') {
                    <span class="inline-flex items-center gap-1 rounded-md bg-orange-500/12 px-2 py-0.5 text-[11px] font-bold text-[#EA580C]">
                      <mat-icon class="!text-[12px] !w-3 !h-3">lock</mat-icon>
                      {{ i18n.bi('Premium', 'প্রিমিয়াম') }}
                    </span>
                  }
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ i18n.bi(detailTpl.categoryLabel, detailTpl.categoryLabelBn) }}
                </p>
              </div>
            </div>
          </div>

          <!-- Framed Hero Showcase Card -->
          <div class="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#11141C] p-3.5 sm:p-4 shadow-xs">
            @if (detailTpl.mockupImage) {
              <div class="relative overflow-hidden rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50 dark:bg-black/30">
                <img
                  [src]="detailTpl.mockupImage"
                  [alt]="detailTpl.name"
                  class="w-full max-h-[520px] object-cover object-top"
                />
                @if (detailState === 'locked' && detailTpl.price) {
                  <div class="absolute bottom-4 right-0 flex items-center gap-2 rounded-l-lg bg-gradient-to-r from-[#EA580C] to-[#F37700] px-4 py-2 text-white shadow-lg">
                    @if (detailTpl.regularPrice) {
                      <span class="text-xs line-through opacity-80">৳{{ detailTpl.regularPrice }}</span>
                    }
                    <span class="text-base font-extrabold">৳{{ detailTpl.price }}</span>
                  </div>
                }
              </div>
            } @else {
              <div
                class="relative overflow-hidden rounded-lg p-4 sm:p-6 flex items-center justify-center"
                [style.background]="'linear-gradient(135deg, ' + detailTpl.surfacePreviewColor + ' 0%, #FFFFFF 55%, ' + detailTpl.surfacePreviewColor + ' 100%)'"
              >
                <div class="w-full max-w-4xl overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-lg">
                  <img
                    [src]="detailTpl.thumbnailImage"
                    [alt]="detailTpl.name"
                    referrerpolicy="no-referrer"
                    class="w-full max-h-[440px] object-cover object-top"
                  />
                </div>

                @if (detailState === 'locked' && detailTpl.price) {
                  <div class="absolute bottom-4 right-0 flex items-center gap-2 rounded-l-lg bg-gradient-to-r from-[#EA580C] to-[#F37700] px-4 py-2 text-white shadow-lg">
                    @if (detailTpl.regularPrice) {
                      <span class="text-xs line-through opacity-80">৳{{ detailTpl.regularPrice }}</span>
                    }
                    <span class="text-base font-extrabold">৳{{ detailTpl.price }}</span>
                  </div>
                }
              </div>
            }

            <!-- 2-Button Action Row Directly Below Preview -->
            <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              @if (saas.activeTenant(); as tenant) {
                <a
                  [href]="'/store/' + tenant.slug + '?template=' + detailTpl.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] px-4 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">visibility</mat-icon>
                  <span>{{ i18n.bi('Live Demo', 'লাইভ ডেমো') }}</span>
                </a>
              }
              @if (detailState === 'unlocked') {
                <button
                  type="button"
                  (click)="customizeTemplate(detailTpl)"
                  class="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#F37700] px-4 text-sm font-bold text-white shadow-sm hover:brightness-105 transition"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">tune</mat-icon>
                  <span>{{ i18n.bi('Customize', 'কাস্টমাইজ') }}</span>
                </button>
              } @else {
                <button
                  type="button"
                  (click)="requestTemplateUnlock(detailTpl)"
                  class="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#F37700] px-4 text-sm font-bold text-white shadow-sm hover:brightness-105 transition"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">lock_open</mat-icon>
                  <span>{{ i18n.bi('Unlock Template · ৳' + (detailTpl.price || 0), 'আনলক করুন · ৳' + (detailTpl.price || 0)) }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Compact Features Overview -->
          <div class="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#11141C] px-4 py-3.5 space-y-2.5">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {{ i18n.bi('Overview', 'সংক্ষিপ্ত বিবরণ') }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ i18n.bi(detailTpl.description, detailTpl.descriptionBn) }}
              </p>
            </div>
            @if (detailTpl.highlights?.length) {
              <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 dark:border-white/10 pt-2.5">
                @for (item of (i18n.lang() === 'BN' ? (detailTpl.highlightsBn || detailTpl.highlights!) : detailTpl.highlights!); track item) {
                  <span class="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <mat-icon class="!text-[15px] !w-4 !h-4 text-[#F37700] shrink-0">check_circle</mat-icon>
                    <span>{{ item }}</span>
                  </span>
                }
              </div>
            }
          </div>
        </div>
      } @else {
        <!-- ==================== 3-STATE READY-MADE TEMPLATES CATALOG GRID ==================== -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          @for (tpl of templates; track tpl.id) {
            @let state = getTemplateState(tpl);
            @let isActive = state === 'unlocked' && builderDraft().templateId === tpl.id;
            @let accent = isActive ? activePrimaryColor() : tpl.primaryPreviewColor;
            <article
              class="group flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-[#11141C] transition-all hover:shadow-md"
              [class]="
                isActive
                  ? 'border-[#F37700] ring-2 ring-[#F37700]/20'
                  : 'border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
              "
            >
              <!-- Clean Framed Storefront Website Mockup Area -->
              <div
                role="button"
                tabindex="0"
                (click)="onTemplateCardClick(tpl)"
                (keydown.enter)="onTemplateCardClick(tpl)"
                (keydown.space)="$event.preventDefault(); onTemplateCardClick(tpl)"
                class="relative aspect-[5/4] w-full overflow-hidden flex items-center justify-center cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F37700]"
                [class]="tpl.mockupImage ? 'bg-slate-100 dark:bg-black/30' : 'p-3 sm:p-3.5'"
                [style.background]="tpl.mockupImage ? null : 'linear-gradient(135deg, ' + tpl.primaryPreviewColor + '22 0%, ' + tpl.surfacePreviewColor + ' 50%, ' + tpl.primaryPreviewColor + '30 100%)'"
              >
                @if (tpl.mockupImage) {
                  <img
                    [src]="tpl.mockupImage"
                    [alt]="tpl.name"
                    loading="lazy"
                    class="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                } @else {
                  <!-- Framed Mini Storefront Page -->
                  <div class="h-full w-full overflow-hidden rounded-lg border border-black/10 bg-white shadow-md flex flex-col transition-transform duration-300 group-hover:scale-[1.02]">
                    <!-- Mini Top Utility Bar -->
                    <div
                      class="h-2.5 w-full px-2 flex items-center justify-between text-[5px] text-white shrink-0"
                      [style.background-color]="tpl.id === 'nexora-mart' ? '#000000' : tpl.secondaryPreviewColor"
                    >
                      <span class="opacity-85 truncate">01700-000000</span>
                      <span class="opacity-85">Track Order</span>
                    </div>
                    <!-- Mini Navbar -->
                    <div class="h-4 w-full px-2 border-b border-slate-100 bg-white flex items-center justify-between gap-1.5 shrink-0">
                      <span class="text-[6.5px] font-black uppercase tracking-tight truncate" [style.color]="tpl.primaryPreviewColor">
                        {{ tpl.name }}
                      </span>
                      <div class="flex items-center gap-1.5 text-[5px] text-slate-500 font-semibold">
                        <span>Home</span>
                        <span>Shop</span>
                        <span>Categories</span>
                      </div>
                      <div class="h-2 w-8 rounded-sm bg-slate-100 border border-slate-200"></div>
                    </div>
                    <!-- Mini Split Hero -->
                    <div class="grid grid-cols-12 gap-1.5 p-1.5 shrink-0">
                      <div class="col-span-8 relative h-14 rounded overflow-hidden bg-slate-900">
                        <img
                          [src]="tpl.thumbnailImage"
                          [alt]="tpl.name"
                          loading="lazy"
                          referrerpolicy="no-referrer"
                          class="h-full w-full object-cover opacity-85"
                        />
                        <div class="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent p-1.5 flex flex-col justify-center">
                          <span class="text-[6.5px] font-extrabold text-white leading-tight line-clamp-1">{{ tpl.heroHeadline }}</span>
                          <span
                            class="mt-1 inline-block w-fit rounded-full px-1.5 py-0.5 text-[4.5px] font-bold text-white"
                            [style.background-color]="tpl.primaryPreviewColor"
                          >
                            Shop Now
                          </span>
                        </div>
                      </div>
                      <div
                        class="col-span-4 h-14 rounded p-1.5 flex flex-col justify-between border border-black/5"
                        [style.background-color]="tpl.surfacePreviewColor"
                      >
                        <span class="text-[5.5px] font-extrabold text-slate-900 leading-tight line-clamp-2">{{ tpl.categoryLabel }}</span>
                        <span class="inline-block w-fit rounded bg-[#191A1A] px-1 py-0.5 text-[4.5px] font-bold text-white">Explore</span>
                      </div>
                    </div>
                    <!-- Mini Circular Categories -->
                    <div class="px-2 py-0.5 flex items-center justify-center gap-2 shrink-0">
                      @for (c of [1, 2, 3, 4, 5]; track c) {
                        <span class="h-3.5 w-3.5 rounded-full border border-slate-200 bg-slate-50"></span>
                      }
                    </div>
                    <!-- Mini Signature Section Bar + 4 Product Cards -->
                    <div class="px-1.5 pb-1.5 flex-1 flex flex-col gap-1 min-h-0">
                      <div
                        class="h-3 rounded px-1.5 flex items-center justify-between text-[5.5px] font-bold text-white shrink-0"
                        [style.background-color]="tpl.primaryPreviewColor"
                      >
                        <span>Latest Products</span>
                        <span class="rounded bg-[#FEFAC5] text-black px-1 text-[4.5px]">All</span>
                      </div>
                      <div class="grid grid-cols-4 gap-1 flex-1 min-h-0">
                        @for (item of [1, 2, 3, 4]; track item) {
                          <div class="rounded border border-slate-200/80 bg-white p-1 flex flex-col justify-between">
                            <div class="flex-1 rounded-xs bg-slate-100"></div>
                            <div class="mt-0.5 h-1 w-3/4 rounded bg-slate-200"></div>
                            <div class="mt-0.5 h-1.5 w-full rounded-xs" [style.background-color]="tpl.primaryPreviewColor"></div>
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                }

                @if (state === 'coming_soon') {
                  <!-- Coming Soon Badge (No price, No lock) -->
                  <span class="absolute top-4 right-4 z-10 inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xs shadow-xs">
                    <mat-icon class="!text-[12px] !w-3 !h-3">schedule</mat-icon>
                    <span>{{ i18n.bi('Coming Soon', 'শীঘ্রই আসছে') }}</span>
                  </span>
                }

                @if (state === 'locked') {
                  <!-- Bottom-Right Ribbon Price Badge -->
                  @if (tpl.price) {
                    <div class="absolute bottom-4 right-0 z-10 flex items-center gap-1.5 rounded-l-md bg-gradient-to-r from-[#EA580C] to-[#F37700] px-3 py-1.5 text-white shadow-md">
                      @if (tpl.regularPrice) {
                        <span class="text-[11px] line-through opacity-75 font-medium">৳{{ tpl.regularPrice }}</span>
                      }
                      <span class="text-xs font-extrabold tracking-tight">৳{{ tpl.price }}</span>
                    </div>
                  }

                  <!-- Hover Translucent Lock Overlay -->
                  <div class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-slate-950/45 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity">
                    <div class="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 border border-white/30 text-white backdrop-blur-md shadow-lg">
                      <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">lock</mat-icon>
                    </div>
                    <span class="text-[11px] font-bold uppercase tracking-wider text-white">
                      {{ i18n.bi('Unlock Template', 'টেমপ্লেট আনলক করুন') }}
                    </span>
                  </div>
                } @else if (state === 'unlocked') {
                  <!-- Hover Preview Overlay for Unlocked Templates -->
                  <div class="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/25 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span class="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-lg">
                      <mat-icon class="!text-[15px] !w-4 !h-4">visibility</mat-icon>
                      <span>{{ i18n.bi('View Details', 'বিস্তারিত দেখুন') }}</span>
                    </span>
                  </div>
                }
              </div>

              <!-- Card Footer (All buttons strictly rounded-lg = 8px to match Admin Sidebar) -->
              <div class="flex flex-1 flex-col justify-between p-3.5 gap-3">
                <div class="space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <h2 class="text-[13.5px] font-extrabold tracking-tight text-slate-950 dark:text-white truncate">
                        {{ i18n.bi(tpl.name, tpl.nameBn) }}
                      </h2>
                      @if (isActive) {
                        <span class="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/12 dark:bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                          <span>{{ i18n.bi('Active', 'চালু') }}</span>
                        </span>
                      }
                    </div>
                    <span
                      class="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-slate-100 dark:ring-white/10"
                      [style.background-color]="accent"
                    ></span>
                  </div>
                  <p class="text-[11.5px] leading-snug text-slate-500 dark:text-slate-400 line-clamp-1">
                    {{ i18n.bi(tpl.categoryLabel, tpl.categoryLabelBn) }}
                  </p>
                </div>

                <!-- Action Buttons (rounded-lg) -->
                <div class="flex items-center gap-2">
                  @if (state === 'unlocked') {
                    <button
                      type="button"
                      (click)="openTemplateDetail(tpl)"
                      class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">visibility</mat-icon>
                      <span>{{ i18n.bi('Preview', 'প্রিভিউ') }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="customizeTemplate(tpl)"
                      class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F37700] px-3 text-xs font-bold text-white shadow-xs hover:bg-[#dc6b00] transition-colors"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">tune</mat-icon>
                      <span class="truncate">{{ i18n.bi('Customize', 'কাস্টমাইজ') }}</span>
                    </button>
                  } @else if (state === 'locked') {
                    <button
                      type="button"
                      (click)="openTemplateDetail(tpl)"
                      class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">visibility</mat-icon>
                      <span>{{ i18n.bi('Preview', 'প্রিভিউ') }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="openTemplateDetail(tpl)"
                      class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white/10 px-3 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">lock</mat-icon>
                      <span class="truncate">{{ i18n.bi('Unlock · ৳' + (tpl.price || 0), 'আনলক · ৳' + (tpl.price || 0)) }}</span>
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="onTemplateCardClick(tpl)"
                      class="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5">schedule</mat-icon>
                      <span>{{ i18n.bi('Coming Soon', 'শীঘ্রই আসছে') }}</span>
                    </button>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      }

      <!-- ==================== COMING SOON POPUP MODAL ==================== -->
      @if (comingSoonModalTpl(); as soonTpl) {
        <div
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          (keydown.escape)="comingSoonModalTpl.set(null)"
          class="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close modal"
            (click)="comingSoonModalTpl.set(null)"
            class="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          ></button>
          <div
            class="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141C] p-5 shadow-2xl space-y-4"
          >
            <div class="relative overflow-hidden rounded-lg border border-slate-100 dark:border-white/10">
              <img
                [src]="soonTpl.mockupImage || soonTpl.thumbnailImage"
                [alt]="soonTpl.name"
                class="aspect-[5/4] w-full object-cover object-top"
              />
              <span class="absolute top-3 right-3 rounded-md bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold">
                {{ i18n.bi('Coming Soon', 'শীঘ্রই আসছে') }}
              </span>
            </div>
            <div class="space-y-1.5">
              <h3 class="text-base font-extrabold text-slate-900 dark:text-white">
                {{ i18n.bi(soonTpl.name, soonTpl.nameBn) }}
              </h3>
              <p class="text-xs font-medium text-[#F37700]">
                {{ i18n.bi(soonTpl.categoryLabel, soonTpl.categoryLabelBn) }}
              </p>
              <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
                {{ i18n.bi(soonTpl.description, soonTpl.descriptionBn) }}
              </p>
            </div>
            <button
              type="button"
              (click)="comingSoonModalTpl.set(null)"
              class="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#F37700] hover:bg-[#dc6b00] text-xs font-bold text-white transition-colors"
            >
              {{ i18n.bi('Got it', 'ঠিক আছে') }}
            </button>
          </div>
        </div>
      }

      <!-- ==================== FULL-SCREEN LIVE THEME CUSTOMIZER (WITH BUILT-IN FONT ENGINE) ==================== -->
      @if (customizerOpen()) {
        <app-theme-customizer-shell
          [tenant]="saas.activeTenant()"
          [config]="builderDraft()"
          [categories]="tenantAdmin.categories()"
          [products]="tenantAdmin.products()"
          [saveStatus]="draftSaveStatus()"
          [publishing]="publishing()"
          [storeFontEn]="storeFontEn()"
          [storeFontBn]="storeFontBn()"
          [enFonts]="enFonts()"
          [bnFonts]="bnFonts()"
          [savingFonts]="savingFonts()"
          (configChange)="onDraftConfigChange($event)"
          (fontsChange)="onCustomizerFontsChange($event)"
          (saveFontsRequested)="saveFontsOnly()"
          (addCustomFontRequested)="addCustomFontFromCustomizer($event)"
          (publishRequested)="publishBuilderConfig()"
          (discardRequested)="discardBuilderDraft()"
          (closeRequested)="closeCustomizer()"
        />
      }
    </div>
  `,
})
export class AdminThemeBuilderPage implements AfterViewInit, OnDestroy {
  readonly saas = inject(SaasStoreService);
  readonly i18n = inject(AdminI18nService);
  readonly tenantAdmin = inject(TenantAdminService);
  private readonly fbService = inject(FirebaseService);
  private readonly fonts = inject(FontEngineService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly formBuilder = inject(FormBuilder);

  readonly sentrixMiniViewport = viewChild<ElementRef<HTMLElement>>('sentrixMiniViewport');

  readonly templates: TemplateCatalogCard[] = TEMPLATE_CATALOG_CARDS;
  readonly sentrixPreviewTab = signal<CardPreviewView>('home');
  readonly miniPreviewScale = signal<number>(0.22);
  readonly customizerOpen = signal<boolean>(false);
  readonly selectedDetailTemplate = signal<TemplateCatalogCard | null>(null);
  readonly comingSoonModalTpl = signal<TemplateCatalogCard | null>(null);
  readonly builderDraft = signal<ThemeBuilderConfig>(mergeBuilderConfig(undefined));
  readonly draftSaveStatus = signal<'idle' | 'saving' | 'saved'>('saved');
  readonly publishing = signal<boolean>(false);
  readonly savingFonts = signal<boolean>(false);

  readonly storeFontEn = signal<string>('Plus Jakarta Sans');
  readonly storeFontBn = signal<string>('Hind Siliguri');

  readonly previewCheckoutForm = this.formBuilder.group({
    customerName: [''],
    customerPhone: [''],
    customerAddress: [''],
    deliveryZone: ['INSIDE_DHAKA'],
    paymentMethod: ['COD'],
    note: [''],
  });

  readonly sentrixPreviewPage = computed<StorefrontPageView>(() => {
    const t = this.sentrixPreviewTab();
    return t === 'category' ? 'catalog' : t;
  });

  readonly previewCategories = computed(() => {
    const live = this.tenantAdmin.categories();
    return live.length > 0 ? live : PREVIEW_FALLBACK_CATEGORIES;
  });

  readonly previewProducts = computed(() => {
    const live = this.tenantAdmin.products();
    return live.length > 0 ? live : PREVIEW_FALLBACK_PRODUCTS;
  });

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private initializedForTenantId = '';

  readonly allFonts = computed(() => {
    const map = new Map<string, { id: string; familyName: string; language: 'EN' | 'BN' }>();
    for (const f of [...PRESET_FONTS, ...this.saas.customFonts()]) {
      map.set(`${f.language}_${f.familyName}`, f);
    }
    return Array.from(map.values());
  });

  readonly enFonts = computed(() => this.allFonts().filter((f) => f.language === 'EN'));
  readonly bnFonts = computed(() => this.allFonts().filter((f) => f.language === 'BN'));

  readonly activePrimaryColor = computed(
    () => this.builderDraft().themeSettings.colours.primary || '#EE2B55',
  );

  constructor() {
    effect(() => {
      const t = this.saas.activeTenant();
      if (!t || this.initializedForTenantId === t.id) return;
      this.initializedForTenantId = t.id;
      const cfg = t.themeConfig ?? DEFAULT_THEME_CONFIG;
      const merged = mergeBuilderConfig(cfg.builderDraft ?? cfg.builder, {
        storeName: t.name || 'Sentrix Commerce',
        hotline: t.chatWidgetConfig?.whatsappNumber || '+880 1700-000000',
        checkoutLanguage: cfg.checkoutLanguage,
      });
      this.builderDraft.set(merged);
      const en = t.storeFontEn || 'Plus Jakarta Sans';
      const bn = t.storeFontBn || 'Hind Siliguri';
      this.storeFontEn.set(en);
      this.storeFontBn.set(bn);
      this.fonts.applyStoreFonts(en, bn, this.saas.customFonts());
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const host = this.sentrixMiniViewport()?.nativeElement;
    if (!host) return;

    const updateScale = (width: number) => {
      if (width > 20) {
        this.miniPreviewScale.set(Math.min(0.45, Math.max(0.11, width / 1280)));
      }
    };
    updateScale(host.clientWidth);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w) updateScale(w);
      });
      this.resizeObserver.observe(host);
    }
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.tenantAdmin.fullscreenCustomizerOpen.set(false);
  }

  getTemplateState(tpl: TemplateCatalogCard): 'unlocked' | 'locked' | 'coming_soon' {
    if (!tpl.available) return 'coming_soon';
    const pkgId = this.saas.activeTenant()?.packageId ?? 'starter';
    if (!tpl.includedInPackages?.length) return 'unlocked';
    return tpl.includedInPackages.includes(pkgId) ? 'unlocked' : 'locked';
  }

  onTemplateCardClick(tpl: TemplateCatalogCard): void {
    const state = this.getTemplateState(tpl);
    if (state === 'coming_soon') {
      this.comingSoonModalTpl.set(tpl);
      return;
    }
    this.openTemplateDetail(tpl);
  }

  openTemplateDetail(tpl: TemplateCatalogCard): void {
    this.selectedDetailTemplate.set(tpl);
  }

  closeTemplateDetail(): void {
    this.selectedDetailTemplate.set(null);
  }

  customizeTemplate(tpl: TemplateCatalogCard): void {
    if (tpl.id === 'amar-bazar' && this.builderDraft().templateId !== 'amar-bazar') {
      const t = this.saas.activeTenant();
      const preset = createAmarBazarPresetConfig({
        storeName: t?.name || 'Amar Bazar',
        hotline: t?.chatWidgetConfig?.whatsappNumber || '01700-000000',
        checkoutLanguage: this.builderDraft().themeSettings.storeSettings.defaultLanguage,
      });
      this.onDraftConfigChange(preset);
    } else if (tpl.id === 'panjabi' && this.builderDraft().templateId !== 'panjabi') {
      const t = this.saas.activeTenant();
      const preset = createPanjabiPresetConfig({
        storeName: t?.name || 'PANJABI',
        hotline: t?.chatWidgetConfig?.whatsappNumber || '01700-000000',
        checkoutLanguage: this.builderDraft().themeSettings.storeSettings.defaultLanguage,
      });
      this.onDraftConfigChange(preset);
    } else if (tpl.id === 'nexora-mart' && this.builderDraft().templateId !== 'nexora-mart') {
      const t = this.saas.activeTenant();
      const preset = createNexoraMartPresetConfig({
        storeName: t?.name || 'Nexora Mart',
        hotline: t?.chatWidgetConfig?.whatsappNumber || '01700-000000',
        checkoutLanguage: this.builderDraft().themeSettings.storeSettings.defaultLanguage,
      });
      this.onDraftConfigChange(preset);
    } else if (this.builderDraft().templateId !== tpl.id) {
      this.onDraftConfigChange({
        ...this.builderDraft(),
        templateId: tpl.id,
        templateName: tpl.name,
      });
    }
    this.openCustomizer();
  }

  requestTemplateUnlock(tpl: TemplateCatalogCard): void {
    this.toast.show(
      this.i18n.bi('Unlock Template', 'টেমপ্লেট আনলক করুন'),
      this.i18n.bi(
        `Upgrade your package or unlock "${tpl.name}" (৳${tpl.price || 0}) from Billing.`,
        `বিলিং থেকে আপনার প্যাকেজ আপগ্রেড করে "${tpl.nameBn}" (৳${tpl.price || 0}) আনলক করুন।`,
      ),
    );
  }

  openCustomizer(): void {
    this.fonts.applyStoreFonts(this.storeFontEn(), this.storeFontBn(), this.saas.customFonts());
    this.customizerOpen.set(true);
    this.tenantAdmin.fullscreenCustomizerOpen.set(true);
  }

  closeCustomizer(): void {
    this.customizerOpen.set(false);
    this.tenantAdmin.fullscreenCustomizerOpen.set(false);
  }

  onDraftConfigChange(next: ThemeBuilderConfig): void {
    this.builderDraft.set(next);
    this.draftSaveStatus.set('saving');
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      void this.persistDraftOnly(next);
    }, 900);
  }

  onCustomizerFontsChange(pair: { en: string; bn: string }): void {
    this.storeFontEn.set(pair.en);
    this.storeFontBn.set(pair.bn);
    this.fonts.applyStoreFonts(pair.en, pair.bn, this.saas.customFonts());
    this.draftSaveStatus.set('saving');
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      void this.persistDraftOnly(this.builderDraft());
    }, 700);
  }

  private async persistDraftOnly(draftCfg: ThemeBuilderConfig): Promise<void> {
    const t = this.saas.activeTenant();
    if (!t) return;
    try {
      const current = t.themeConfig ?? DEFAULT_THEME_CONFIG;
      const nextStoreCfg: StoreThemeConfig = {
        ...current,
        builderDraft: draftCfg,
      };
      await this.tenantAdmin.updateTenantThemeConfig(nextStoreCfg, this.storeFontEn(), this.storeFontBn());
      this.draftSaveStatus.set('saved');
    } catch {
      this.draftSaveStatus.set('idle');
    }
  }

  async publishBuilderConfig(): Promise<void> {
    const t = this.saas.activeTenant();
    if (!t) return;
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    this.publishing.set(true);
    try {
      const draft = this.builderDraft();
      const current = t.themeConfig ?? DEFAULT_THEME_CONFIG;
      const en = this.storeFontEn();
      const bn = this.storeFontBn();
      const nextStoreCfg: StoreThemeConfig = {
        ...current,
        accentColor: draft.themeSettings.colours.primary || current.accentColor,
        checkoutLanguage: draft.themeSettings.storeSettings.defaultLanguage || current.checkoutLanguage,
        announcementText: draft.sections.announcementBar.content.message || current.announcementText,
        heroTitle: draft.sections.hero.content.title || current.heroTitle,
        heroSubtitle: draft.sections.hero.content.subtitle || current.heroSubtitle,
        heroCtaText: draft.sections.hero.content.buttonText || current.heroCtaText,
        heroImageUrl: draft.sections.hero.content.bgImage || current.heroImageUrl,
        builder: draft,
        builderDraft: draft,
      };
      await this.tenantAdmin.updateTenantThemeConfig(nextStoreCfg, en, bn);
      this.fonts.applyStoreFonts(en, bn, this.saas.customFonts());
      this.draftSaveStatus.set('saved');
      this.toast.show(
        this.i18n.bi('Template Published Live', 'টেম্পলেট লাইভ পাবলিশ হয়েছে'),
        this.i18n.bi(
          'Your Sentrix Commerce storefront changes are now live for customers.',
          'আপনার সেন্ট্রিক্স কমার্স স্টোরের সব পরিবর্তন এখন লাইভ হয়েছে।',
        ),
        'success',
      );
    } catch (err) {
      this.toast.show(
        this.i18n.bi('Publish Failed', 'পাবলিশ ব্যর্থ হয়েছে'),
        err instanceof Error ? err.message : 'Unable to publish template.',
        'danger',
      );
    } finally {
      this.publishing.set(false);
    }
  }

  async discardBuilderDraft(): Promise<void> {
    const t = this.saas.activeTenant();
    if (!t) return;
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    const published = mergeBuilderConfig(t.themeConfig?.builder, {
      storeName: t.name || 'Sentrix Commerce',
      hotline: t.chatWidgetConfig?.whatsappNumber || '+880 1700-000000',
    });
    this.builderDraft.set(published);
    await this.persistDraftOnly(published);
    this.toast.show(
      this.i18n.bi('Draft Discarded', 'ড্রাফট বাতিল হয়েছে'),
      this.i18n.bi('Reverted to last published template version.', 'সর্বশেষ পাবলিশ করা ভার্সনে ফিরিয়ে আনা হয়েছে।'),
      'default',
    );
  }

  async saveFontsOnly(): Promise<void> {
    const t = this.saas.activeTenant();
    if (!t) return;
    this.savingFonts.set(true);
    try {
      const en = this.storeFontEn();
      const bn = this.storeFontBn();
      const current = t.themeConfig ?? DEFAULT_THEME_CONFIG;
      await this.tenantAdmin.updateTenantThemeConfig(current, en, bn);
      this.fonts.applyStoreFonts(en, bn, this.saas.customFonts());
      this.toast.show(
        this.i18n.bi('Fonts Updated', 'ফন্ট আপডেট হয়েছে'),
        `${en} + ${bn}`,
        'success',
      );
    } finally {
      this.savingFonts.set(false);
    }
  }

  async addCustomFontFromCustomizer(payload: {
    familyName: string;
    language: 'EN' | 'BN';
    fontUrl: string;
  }): Promise<void> {
    const tenant = this.saas.activeTenant();
    const user = this.fbService.currentUser();
    const familyName = payload.familyName.trim();
    const fontUrl = payload.fontUrl.trim();
    if (!tenant || !user || !familyName || !fontUrl) return;
    const id = `font_${sanitizeId(familyName)}_${Date.now().toString().slice(-4)}`;

    if (!this.fbService.isFirebaseNativeAuth()) {
      this.saas.customFonts.update((list) => [
        ...list,
        {
          id,
          scope: 'STORE',
          tenantId: tenant.id,
          ownerUid: user.uid,
          language: payload.language,
          familyName,
          sourceType: 'WOFF2_URL',
          fontUrl,
          active: true,
        },
      ]);
      if (payload.language === 'EN') {
        this.storeFontEn.set(familyName);
      } else {
        this.storeFontBn.set(familyName);
      }
      this.fonts.applyStoreFonts(this.storeFontEn(), this.storeFontBn(), this.saas.customFonts());
      this.toast.show(
        this.i18n.bi('Custom font added', 'কাস্টম ফন্ট যোগ হয়েছে'),
        `${familyName}`,
        'success',
      );
      return;
    }

    await this.fbService.setDocData(
      'customFonts',
      id,
      {
        id,
        scope: 'STORE',
        tenantId: tenant.id,
        ownerUid: user.uid,
        language: payload.language,
        familyName,
        sourceType: 'WOFF2_URL',
        fontUrl,
        active: true,
        createdAt: this.fbService.serverTime(),
      },
      OperationType.CREATE,
    );
    await this.saas.refreshPublicCatalog();
    if (payload.language === 'EN') {
      this.storeFontEn.set(familyName);
    } else {
      this.storeFontBn.set(familyName);
    }
    this.fonts.applyStoreFonts(this.storeFontEn(), this.storeFontBn(), this.saas.customFonts());
    this.toast.show(
      this.i18n.bi('Custom font added', 'কাস্টম ফন্ট যোগ হয়েছে'),
      `${familyName}`,
      'success',
    );
  }
}
