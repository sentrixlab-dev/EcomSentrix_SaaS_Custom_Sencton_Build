import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import {
  AMARBAZAR_HERO_SLIDES,
  AMARBAZAR_PROMO_BANNERS,
} from '../../../core/models/amarbazar-demo-data';
import {
  PANJABI_FEATURED_IDS,
  PANJABI_HERO_SLIDES,
  PANJABI_SIZE_GUIDE,
} from '../../../core/models/panjabi-demo-data';
import {
  CustomerBroadcast,
  FraudCheckResult,
  PaymentMethod,
  ProductReview,
  ProductVariant,
  StoreCategory,
  StoreOffer,
  StoreProduct,
  Tenant,
  VisitorCampaign,
} from '../../../core/models/saas.models';
import {
  getBrowserPushPermission,
  requestBrowserPushPermission,
} from '../../../core/utils/push-sound.util';
import {
  BD_PAYMENT_METHODS,
  BuilderSectionId,
  DEFAULT_HOME_SECTION_ORDER,
  DeviceVisibility,
  HomeReorderableSectionId,
  LinkTarget,
  StorefrontPageView,
  ThemeBuilderConfig,
  ViewportMode,
  deriveFooterSurface,
  derivePrimarySoftSurface,
  getSectionDeviceVisibility,
  isSectionVisibleOnDevice,
  mixHexColors,
} from '../../../core/models/theme-builder.models';
import { SentrixAuthModals } from './sentrix-auth-modals';
import { SentrixBrandLogo } from './sentrix-brand-logo';
import { CanvasSectionQuickAction, SentrixCanvasSectionBar } from './sentrix-canvas-section-bar';
import {
  BdOnlineGatewayId,
  SentrixCartLine,
  SentrixCheckoutAndConfirm,
  SentrixConfirmedOrderView,
} from './sentrix-checkout-and-confirm';
import { SentrixCountdown } from './sentrix-countdown';
import { CustomerPortalTab, SentrixCustomerAuth } from './sentrix-customer-auth';
import { SentrixCustomerPortal } from './sentrix-customer-portal';
import { SentrixMobileDrawer } from './sentrix-mobile-drawer';
import { SentrixProductCard } from './sentrix-product-card';
import { StorefrontCampaignOverlay } from '../storefront-campaign-overlay';

@Component({
  selector: 'app-sentrix-commerce-storefront',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    MatIconModule,
    SentrixBrandLogo,
    SentrixCanvasSectionBar,
    SentrixProductCard,
    SentrixCheckoutAndConfirm,
    SentrixMobileDrawer,
    SentrixCountdown,
    SentrixAuthModals,
    SentrixCustomerPortal,
    StorefrontCampaignOverlay,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      @keyframes sentrix-marquee-left {
        0% { transform: translate3d(0, 0, 0); }
        100% { transform: translate3d(-50%, 0, 0); }
      }
      @keyframes sentrix-marquee-right {
        0% { transform: translate3d(-50%, 0, 0); }
        100% { transform: translate3d(0, 0, 0); }
      }
      .sentrix-ticker-track {
        display: flex;
        width: max-content;
        will-change: transform;
        animation: sentrix-marquee-left var(--ticker-speed, 28s) linear infinite;
      }
      .sentrix-ticker-track.dir-right {
        animation-name: sentrix-marquee-right;
      }
      .sentrix-ticker-track.pause-hover:hover {
        animation-play-state: paused;
      }
      .sentrix-auto-marquee {
        display: flex;
        width: max-content;
        will-change: transform;
        animation: sentrix-marquee-left var(--marquee-speed, 20s) linear infinite;
      }
      .sentrix-auto-marquee:hover,
      .sentrix-auto-marquee:active {
        animation-play-state: paused;
      }
      .sc-icon-hover {
        transition: color 0.18s ease, border-color 0.18s ease, background-color 0.18s ease, transform 0.18s ease;
      }
      .sc-icon-hover:hover {
        color: var(--sc-primary) !important;
        border-color: var(--sc-primary) !important;
        background-color: var(--sc-primary-soft) !important;
      }
      .builder-section-frame {
        position: relative;
        transition: outline-color 0.16s ease, box-shadow 0.16s ease;
      }
      @keyframes sc-header-stick {
        0% {
          transform: translateY(-14px);
          opacity: 0.92;
        }
        100% {
          transform: translateY(0);
          opacity: 1;
        }
      }
      .builder-section-frame.sc-sticky-header {
        position: sticky;
        top: 0;
        z-index: 35;
        transition: box-shadow 0.24s ease, border-color 0.24s ease, background-color 0.24s ease;
      }
      .builder-section-frame.sc-sticky-header.is-scrolled {
        box-shadow: 0 8px 24px -8px rgba(15, 23, 42, 0.14);
        animation: sc-header-stick 0.24s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .builder-section-frame.is-preview-clickable {
        cursor: pointer;
      }
      .builder-section-frame.is-preview-clickable:hover {
        outline: 2px dashed rgba(243, 119, 0, 0.78);
        outline-offset: -2px;
      }
      .builder-section-frame.is-preview-clickable:not(.is-selected)[data-builder-label]:hover::before {
        content: '✎ Edit ' attr(data-builder-label);
        position: absolute;
        top: 6px;
        left: 6px;
        z-index: 35;
        pointer-events: none;
        background: rgba(15, 23, 42, 0.88);
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
        line-height: 1;
        padding: 4px 8px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
        letter-spacing: 0.01em;
      }
      .builder-section-frame.is-selected {
        outline: 2.5px solid #f37700;
        outline-offset: -2px;
      }
    `,
  ],
  template: `
    <div
      class="min-h-screen flex flex-col transition-colors duration-200 storefront-typography"
      [class.dark]="effectiveDarkMode()"
      [style.background-color]="pageCanvasBg()"
      [style.color]="pageTextColor()"
      [style.--sc-primary]="primaryColor()"
      [style.--sc-primary-soft]="primarySoft()"
      [style.--sc-accent]="accentColor()"
    >
      <!-- ==================== 1. TOP UTILITY / ANNOUNCEMENT BAR (DESKTOP OR MOBILE-ENABLED) ==================== -->
      @if (cfg().sections.announcementBar.visible && isVisibleOnCurrentDevice('announcementBar') && !(isPanjabi() && isMobileView())) {
        <div
          class="builder-section-frame border-b text-[11px]"
          [class.is-preview-clickable]="previewMode()"
          [class.is-selected]="previewMode() && selectedSection() === 'announcementBar'"
          [class.border-white/10]="effectiveDarkMode()"
          [class.border-slate-200/75]="!effectiveDarkMode()"
          [style.background-color]="isPanjabi() ? '#183D35' : announcementBg()"
          [style.color]="isPanjabi() ? '#FFFFFF' : announcementText()"
          [style.font-size.px]="(isPanjabi() || isNexora() || isAmarBazar()) && !isMobileView() ? null : cfg().sections.announcementBar.style.fontSize"
          data-builder-section="announcementBar"
          data-builder-label="Announcement bar"
          tabindex="0"
          (click)="onPreviewSectionClick('announcementBar', $event)"
          (keydown.enter)="onPreviewSectionClick('announcementBar', $event)"
        >
          @if (previewMode() && selectedSection() === 'announcementBar') {
            <app-sentrix-canvas-section-bar
              label="Announcement bar"
              [deviceScope]="sectionDeviceScope('announcementBar')"
              (action)="emitSectionQuickAction('announcementBar', $event)"
            />
          }
          @if (isPanjabi()) {
            <div class="max-w-[1260px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 py-2.5 sm:py-3 text-[12px] font-medium text-white">
              <div class="flex items-center gap-2 tracking-wide uppercase">
                <svg viewBox="0 0 24 24" class="h-[19px] w-[19px] shrink-0 text-[#C59B56]" [style.color]="'#C59B56'" fill="currentColor" aria-hidden="true">
                  <path d="M1 8.5h3.2V10H1V8.5Zm1 3h2.2V13H2v-1.5Z"/>
                  <path d="M5 6a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v2.5h3.2a1 1 0 0 1 .78.37l2.2 2.75A1 1 0 0 1 22.4 12.2v3.3a1 1 0 0 1-1 1H20a2.5 2.5 0 0 1-5 0H11a2.5 2.5 0 0 1-5 0H5a1 1 0 0 1-1-1V6Zm11 4v2h4.2l-1.35-1.65A.5.5 0 0 0 18.46 10H16Z"/>
                  <circle cx="8.5" cy="16.5" r="2"/>
                  <circle cx="8.5" cy="16.5" r="0.8" fill="#183D35"/>
                  <circle cx="17.5" cy="16.5" r="2"/>
                  <circle cx="17.5" cy="16.5" r="0.8" fill="#183D35"/>
                </svg>
                <span>FREE DELIVERY ON ORDER OVER 2000TK</span>
              </div>
              <span class="hidden md:block h-4 w-px bg-white/25" aria-hidden="true"></span>
              <div class="flex items-center gap-3">
                <span class="inline-flex items-center gap-2 tracking-wide uppercase">
                  <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] shrink-0 text-[#C59B56]" [style.color]="'#C59B56'" fill="currentColor" aria-hidden="true">
                    <path d="M7.5 7.5C6.1 7.5 5 6.4 5 5s1.1-2.5 2.5-2.5c1.7 0 3.2 1.6 4.5 3.8 1.3-2.2 2.8-3.8 4.5-3.8C17.9 2.5 19 3.6 19 5s-1.1 2.5-2.5 2.5H7.5Zm0-1.6H11c-.9-1.3-2.1-2-3.3-2-.6 0-1.1.5-1.1 1s.4 1 .9 1Zm9 0c.5 0 .9-.4.9-1s-.5-1-1.1-1c-1.2 0-2.4.7-3.3 2h3.5Z"/>
                    <rect x="3" y="8" width="18" height="3.5" rx="0.8"/>
                    <rect x="11.1" y="8" width="1.8" height="3.5" fill="#183D35"/>
                    <path d="M4.5 12.6H11V21H5.8a1.3 1.3 0 0 1-1.3-1.3v-7.1Zm8.5 0h6.5v7.1a1.3 1.3 0 0 1-1.3 1.3H13v-8.4Z"/>
                  </svg>
                  <span>NEW EID COLLECTION IS LIVE</span>
                </span>
                <button
                  type="button"
                  (click)="openCatalog()"
                  class="inline-flex items-center gap-1 rounded-[2px] bg-[#C59B56] hover:bg-[#B38A46] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#183D35] transition-colors"
                >
                  <span>SHOP NOW</span>
                  <span>→</span>
                </button>
              </div>
              <span class="hidden md:block h-4 w-px bg-white/25" aria-hidden="true"></span>
              <a
                [href]="'tel:' + (cfg().sections.header.hotlineNumber || cfg().sections.footer.contactPhone || '01700-000000')"
                class="inline-flex items-center gap-2 font-semibold text-white hover:text-[#C59B56] transition-colors tabular-nums"
              >
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] shrink-0 text-[#C59B56]" [style.color]="'#C59B56'" fill="currentColor" aria-hidden="true">
                  <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2Z"/>
                </svg>
                <span>{{ cfg().sections.header.hotlineNumber || cfg().sections.footer.contactPhone || '01700-000000' }}</span>
              </a>
            </div>
          } @else if (isMobileView()) {
            <div class="w-full px-3 py-1.5 flex items-center justify-center gap-1.5 text-center text-[10.5px] font-semibold truncate">
              @if (cfg().sections.announcementBar.content.emoji) {
                <span>{{ cfg().sections.announcementBar.content.emoji }}</span>
              }
              <span class="truncate">{{ cfg().sections.announcementBar.content.message }}</span>
            </div>
          } @else if (isNexora() || isAmarBazar()) {
            <div [class]="containerClass() + ' flex items-center justify-between gap-4 py-2.5 text-[13.5px] font-medium leading-none'">
              <div class="flex items-center gap-2 text-white/95">
                <span>Need any help? Call: <strong class="font-semibold text-white">{{ cfg().sections.header.hotlineNumber || cfg().sections.footer.contactPhone || '01700-000000' }}</strong></span>
              </div>
              <div class="flex items-center gap-4 text-white/95">
                <button
                  type="button"
                  (click)="navigateTarget({ type: 'page', value: 'track-order' })"
                  class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#FF6900]">local_shipping</mat-icon>
                  <span>Track your order</span>
                </button>
                <span class="h-4 w-px bg-white/30" aria-hidden="true"></span>
                <div class="flex items-center gap-3">
                  <span>Follow us:</span>
                  <div class="flex items-center gap-3">
                    <a [href]="whatsappUrl()" target="_blank" rel="noopener noreferrer" aria-label="Facebook" class="text-white hover:text-[#FF6900] transition-colors inline-flex items-center justify-center">
                      <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-current" aria-hidden="true">
                        <path d="M12 2C6.477 2 2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.879V14.89h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.989C18.343 21.129 22 16.99 22 12c0-5.523-4.477-10-10-10Z" />
                      </svg>
                    </a>
                    <a [href]="messengerUrl()" target="_blank" rel="noopener noreferrer" aria-label="X" class="text-white hover:text-[#FF6900] transition-colors inline-flex items-center justify-center">
                      <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-current" aria-hidden="true">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117Z" />
                      </svg>
                    </a>
                    <a [href]="whatsappUrl()" target="_blank" rel="noopener noreferrer" aria-label="YouTube" class="text-white hover:text-[#FF6900] transition-colors inline-flex items-center justify-center">
                      <svg viewBox="0 0 24 24" class="h-[19px] w-[19px] fill-current" aria-hidden="true">
                        <path d="M21.582 6.186a2.506 2.506 0 0 0-1.768-1.768C18.254 4 12 4 12 4s-6.254 0-7.814.418A2.506 2.506 0 0 0 2.418 6.186C2 7.746 2 12 2 12s0 4.254.418 5.814a2.506 2.506 0 0 0 1.768 1.768C5.746 20 12 20 12 20s6.254 0 7.814-.418a2.506 2.506 0 0 0 1.768-1.768C22 16.254 22 12 22 12s0-4.254-.418-5.814ZM10 15.464V8.536L16 12l-6 3.464Z" />
                      </svg>
                    </a>
                    <a [href]="messengerUrl()" target="_blank" rel="noopener noreferrer" aria-label="Instagram" class="text-white hover:text-[#FF6900] transition-colors inline-flex items-center justify-center">
                      <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-current" aria-hidden="true">
                        <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.9a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          } @else {
            <div [class]="containerClass() + ' flex items-center justify-between gap-4 py-2'">
              <!-- Left Customizable Trust Utility Items -->
              <div class="flex items-center gap-3 min-w-0 truncate">
                @for (item of resolvedAnnouncementItems(); track item.id; let idx = $index) {
                  @if (idx > 0) {
                    <span class="hidden lg:inline opacity-25">|</span>
                  }
                  <span
                    class="items-center gap-1.5 whitespace-nowrap"
                    [class]="idx === 0 ? 'inline-flex font-semibold truncate' : 'hidden lg:inline-flex font-medium opacity-85'"
                  >
                    <mat-icon class="!text-[14px] !w-3.5 !h-3.5 shrink-0" [style.color]="primaryColor()">{{ item.icon || 'local_shipping' }}</mat-icon>
                    <span class="truncate">{{ item.text }}</span>
                  </span>
                }
              </div>

              <!-- Right Customizable Quick Links (Language & Dark Mode moved to Main Header!) -->
              @if (cfg().sections.announcementBar.advanced.showHotline && resolvedAnnouncementRightLinks().length > 0) {
                <div class="flex items-center gap-4 shrink-0">
                  @for (rl of resolvedAnnouncementRightLinks(); track rl.id) {
                    <button
                      type="button"
                      (click)="handleAnnouncementLink(rl.target)"
                      class="hidden md:inline-flex items-center gap-1 font-semibold opacity-85 hover:opacity-100 transition-opacity whitespace-nowrap"
                    >
                      <mat-icon class="!text-[14px] !w-3.5 !h-3.5" [style.color]="primaryColor()">{{ rl.icon || 'local_fire_department' }}</mat-icon>
                      <span>{{ rl.label }}</span>
                    </button>
                  }
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- ==================== 2. HEADER (DESKTOP 2-ROW / MOBILE APP BAR) ==================== -->
      @if (cfg().sections.header.visible && isVisibleOnCurrentDevice('header')) {
        <header
          class="builder-section-frame relative z-50 border-b backdrop-blur-md"
          [class.sc-sticky-header]="(!isAmarBazar() && !isPanjabi()) || isMobileView()"
          [class.is-scrolled]="headerScrolled()"
          [class.is-preview-clickable]="previewMode()"
          [class.is-selected]="previewMode() && selectedSection() === 'header'"
          [class.border-white/10]="effectiveDarkMode() && !isPanjabi()"
          [class.bg-[#0d1017]/95]="effectiveDarkMode() && !isPanjabi()"
          [class.border-slate-200/75]="!effectiveDarkMode() || isPanjabi()"
          [class.bg-white/95]="!effectiveDarkMode() && !isPanjabi()"
          [class.bg-white]="isPanjabi()"
          data-builder-section="header"
          data-builder-label="Header"
          tabindex="0"
          (click)="onPreviewSectionClick('header', $event)"
          (keydown.enter)="onPreviewSectionClick('header', $event)"
        >
          @if (previewMode() && selectedSection() === 'header') {
            <app-sentrix-canvas-section-bar
              label="Header & navigation"
              [deviceScope]="sectionDeviceScope('header')"
              (action)="emitSectionQuickAction('header', $event)"
            />
          }

          @if (isPanjabi() && isMobileView()) {
            <!-- ======== PANJABI MOBILE HEADER (CLEAN SINGLE APP BAR) ======== -->
            <div class="bg-white px-3.5 py-2.5 flex items-center justify-between border-b border-slate-100">
              <button
                type="button"
                (click)="mobileDrawerOpen.set(true)"
                [attr.aria-label]="isBn() ? 'মেনু খুলুন' : 'Open navigation menu'"
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#111827] hover:bg-slate-100"
              >
                <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16"/>
                </svg>
              </button>

              <button
                type="button"
                (click)="openHome()"
                aria-label="Go to Panjabi home"
                class="cursor-pointer focus:outline-none"
              >
                <app-sentrix-brand-logo
                  [brandName]="resolvedBrandName()"
                  [logoUrl]="cfg().sections.header.logoUrl"
                  [brandDisplay]="'name'"
                  [logoHeight]="30"
                  [primaryColor]="'#183D35'"
                  [darkSurface]="false"
                  [isPanjabi]="true"
                />
              </button>

              <div class="flex items-center gap-1.5 shrink-0 text-[#111827]">
                <button
                  type="button"
                  (click)="openCustomerPortal('profile')"
                  aria-label="Account"
                  class="flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
                >
                  <svg viewBox="0 0 24 24" class="h-[23px] w-[23px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                </button>
                <button
                  type="button"
                  (click)="cartDrawerOpen.set(true)"
                  aria-label="Open cart"
                  class="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
                >
                  <svg viewBox="0 0 24 24" class="h-[23px] w-[23px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="8" cy="21" r="1"/>
                    <circle cx="19" cy="21" r="1"/>
                    <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
                  </svg>
                  <span class="absolute -top-0.5 -right-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#183D35] px-1 text-[9.5px] font-bold text-white tabular-nums">
                    {{ cartCount() }}
                  </span>
                </button>
              </div>
            </div>
          } @else if (isPanjabi()) {
            <!-- ======== PANJABI DESKTOP ROW 2: LOGO + SEARCH BAR + ICONS ======== -->
            <div class="bg-white border-b border-slate-100 py-4">
              <div class="max-w-[1260px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-6">
                <button
                  type="button"
                  (click)="openHome()"
                  aria-label="Go to Panjabi homepage"
                  class="shrink-0 cursor-pointer focus:outline-none"
                >
                  <app-sentrix-brand-logo
                    [brandName]="resolvedBrandName()"
                    [logoUrl]="cfg().sections.header.logoUrl"
                    [brandDisplay]="'name'"
                    [logoHeight]="36"
                    [primaryColor]="'#183D35'"
                    [darkSurface]="false"
                    [isPanjabi]="true"
                  />
                </button>

                <div class="flex-1 max-w-[540px] flex items-center overflow-hidden rounded-[2px] border border-slate-300 bg-white">
                  <input
                    type="search"
                    [value]="searchQuery()"
                    (input)="onSearchInput($any($event.target).value)"
                    (keydown.enter)="openCatalog()"
                    placeholder="Search for Products..."
                    class="flex-1 min-w-0 h-11 bg-transparent px-4 text-[13px] text-[#111827] placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    (click)="openCatalog()"
                    aria-label="Search Products"
                    class="flex h-11 w-11 shrink-0 items-center justify-center bg-[#111827] text-white hover:bg-[#183D35] transition-colors"
                  >
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="8"/>
                      <path d="m21 21-4.3-4.3"/>
                    </svg>
                  </button>
                </div>

                <div class="flex items-center gap-4 shrink-0 text-[#111827]">
                  <button
                    type="button"
                    (click)="toggleWishlistFilter()"
                    aria-label="Wishlist"
                    class="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
                  >
                    <svg viewBox="0 0 24 24" class="h-[25px] w-[25px]" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                    </svg>
                    @if (wishlistIds().size > 0) {
                      <span class="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#183D35] px-1 text-[10px] font-bold text-white tabular-nums">
                        {{ wishlistIds().size }}
                      </span>
                    }
                  </button>
                  <button
                    type="button"
                    (click)="openCustomerPortal('profile')"
                    aria-label="Account"
                    class="flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
                  >
                    <svg viewBox="0 0 24 24" class="h-[25px] w-[25px]" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
                      <circle cx="12" cy="7" r="4"/>
                    </svg>
                  </button>
                  <button
                    type="button"
                    (click)="cartDrawerOpen.set(true)"
                    aria-label="Shopping Cart"
                    class="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
                  >
                    <svg viewBox="0 0 24 24" class="h-[25px] w-[25px]" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="8" cy="21" r="1"/>
                      <circle cx="19" cy="21" r="1"/>
                      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
                    </svg>
                    <span class="absolute -top-0.5 -right-0.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-[#C59B56] px-1 text-[10px] font-extrabold text-white tabular-nums">
                      {{ cartCount() }}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          } @else if (isAmarBazar() && isMobileView()) {
            <!-- ======== AMAR BAZAR MOBILE HEADER (REFERENCE IMAGE 5) ======== -->
            <div class="bg-white px-3 pt-2.5 pb-2.5 space-y-2.5 border-b border-slate-100">
              <div class="flex items-center justify-between gap-2">
                <button
                  type="button"
                  (click)="mobileDrawerOpen.set(true)"
                  [attr.aria-label]="isBn() ? 'মেনু খুলুন' : 'Open navigation menu'"
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100"
                >
                  <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                </button>

                <button
                  type="button"
                  (click)="openHome()"
                  [attr.aria-label]="isBn() ? 'হোম পেজে যান' : 'Go to homepage'"
                  class="cursor-pointer focus:outline-none"
                >
                  <app-sentrix-brand-logo
                    [brandName]="resolvedBrandName()"
                    [logoUrl]="cfg().sections.header.logoUrl"
                    [brandDisplay]="cfg().sections.header.brandDisplay"
                    [logoHeight]="32"
                    [primaryColor]="'#F48721'"
                    [darkSurface]="false"
                    [isAmarBazar]="isAmarBazar()"
                  />
                </button>

                <button
                  type="button"
                  (click)="cartDrawerOpen.set(true)"
                  [attr.aria-label]="isBn() ? 'কার্ট' : 'Open cart'"
                  class="relative flex h-9 w-9 shrink-0 items-center justify-center text-slate-800"
                >
                  <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                  <span class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F48721] px-1 text-[9.5px] font-bold text-white tabular-nums">
                    {{ cartCount() }}
                  </span>
                </button>
              </div>

              <div class="flex items-center overflow-hidden rounded-[6px] border border-slate-200 bg-[#F4F4F5] px-3 py-2">
                <input
                  type="search"
                  [value]="searchQuery()"
                  (input)="onSearchInput($any($event.target).value)"
                  (keydown.enter)="openCatalog()"
                  [placeholder]="isBn() ? 'পণ্য খুঁজুন...' : 'Search for Products...'"
                  class="flex-1 min-w-0 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  (click)="openCatalog()"
                  aria-label="Search"
                  class="ml-2 flex h-5 w-5 shrink-0 items-center justify-center text-slate-700"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </button>
              </div>
            </div>
          } @else if (isMobileView()) {
            <!-- ======== MOBILE APP HEADER (REFERENCE IMAGE 2) ======== -->
            <div class="px-3.5 pt-2.5 pb-2.5 space-y-2.5">
              <!-- Row 1: Hamburger + Brand Lockup + Wishlist / Cart / Theme -->
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    (click)="mobileDrawerOpen.set(true)"
                    [attr.aria-label]="isBn() ? 'মেনু খুলুন' : 'Open navigation menu'"
                    class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
                    [class]="effectiveDarkMode() ? 'text-slate-100 hover:bg-white/10' : 'text-slate-800 hover:bg-slate-100'"
                  >
                    <mat-icon class="!text-[23px] !w-6 !h-6">menu</mat-icon>
                  </button>

                  <button type="button" (click)="openHome()" class="min-w-0 cursor-pointer focus:outline-none">
                    <app-sentrix-brand-logo
                      [brandName]="resolvedBrandName()"
                      [logoUrl]="cfg().sections.header.logoUrl"
                      [brandDisplay]="cfg().sections.header.brandDisplay"
                      [logoHeight]="34"
                      [primaryColor]="primaryColor()"
                      [darkSurface]="effectiveDarkMode()"
                      [inlineName]="true"
                      [isAmarBazar]="isAmarBazar()"
                      [tagline]="isBn() ? 'বিশ্বস্ত অনলাইন শপ' : 'Your Trusted Online Store'"
                    />
                  </button>
                </div>

                <!-- Mobile Header Right Icons: Notifications + Cart + Light/Dark Mode -->
                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    (click)="openNotifDrawer()"
                    [attr.aria-label]="isBn() ? 'আপডেট ও অফার' : 'Store Updates & Offers'"
                    class="sc-icon-hover relative flex h-9 w-9 items-center justify-center rounded-full border"
                    [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.05] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">notifications_none</mat-icon>
                    @if (unreadBroadcastCount() > 0) {
                      <span
                        class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-bold text-white tabular-nums"
                        [style.background-color]="primaryColor()"
                      >
                        {{ unreadBroadcastCount() }}
                      </span>
                    }
                  </button>

                  <button
                    type="button"
                    (click)="cartDrawerOpen.set(true)"
                    [attr.aria-label]="isBn() ? 'কার্ট' : 'Open cart'"
                    class="sc-icon-hover relative flex h-9 w-9 items-center justify-center rounded-full border"
                    [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.05] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">shopping_cart</mat-icon>
                    <span
                      class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-bold text-white tabular-nums"
                      [style.background-color]="primaryColor()"
                    >
                      {{ cartCount() }}
                    </span>
                  </button>

                  <button
                    type="button"
                    (click)="toggleStoreThemeMode()"
                    [attr.aria-label]="effectiveDarkMode() ? 'Light mode' : 'Dark mode'"
                    class="sc-icon-hover flex h-9 w-9 items-center justify-center rounded-full border"
                    [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.06] text-amber-300' : 'border-slate-200/90 bg-white text-slate-700'"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                      {{ effectiveDarkMode() ? 'light_mode' : 'dark_mode' }}
                    </mat-icon>
                  </button>
                </div>
              </div>

              <!-- Row 2: Full-Width Pill Search Input with Right Primary Search Button -->
              <div
                class="flex items-center overflow-hidden rounded-full border shadow-2xs"
                [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200 bg-slate-50/90'"
              >
                <span class="pl-3.5 pr-1.5 flex items-center" [style.color]="primaryColor()">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">search</mat-icon>
                </span>
                <input
                  type="search"
                  [value]="searchQuery()"
                  (input)="onSearchInput($any($event.target).value)"
                  (keydown.enter)="openCatalog()"
                  [placeholder]="isBn() ? 'পণ্য, ব্র্যান্ড খুঁজুন...' : 'Search products, brands and more...'"
                  class="flex-1 min-w-0 bg-transparent py-2 pr-2 text-xs focus:outline-none"
                  [class]="effectiveDarkMode() ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'"
                />
                <button
                  type="button"
                  (click)="openCatalog()"
                  [attr.aria-label]="isBn() ? 'খুঁজুন' : 'Search'"
                  class="flex h-9 w-12 shrink-0 items-center justify-center text-white transition-opacity hover:opacity-90"
                  [style.background-color]="primaryColor()"
                >
                  <mat-icon class="!text-[19px] !w-5 !h-5">search</mat-icon>
                </button>
              </div>
            </div>
          } @else if (isAmarBazar()) {
            <!-- ======== AMAR BAZAR 2-ROW HEADER (WHITE TOP + SOLID BLACK NAV BAR) ======== -->
            <div class="bg-white">
              <div [class]="containerClass() + ' flex items-center justify-between gap-6 py-3.5'">
                <button
                  type="button"
                  (click)="openHome()"
                  [attr.aria-label]="isBn() ? 'হোম পেজে যান' : 'Go to homepage'"
                  class="shrink-0 cursor-pointer focus:outline-none"
                >
                  <app-sentrix-brand-logo
                    [brandName]="resolvedBrandName()"
                    [logoUrl]="cfg().sections.header.logoUrl"
                    [brandDisplay]="cfg().sections.header.brandDisplay"
                    [logoHeight]="42"
                    [primaryColor]="'#F48721'"
                    [darkSurface]="false"
                    [isAmarBazar]="isAmarBazar()"
                  />
                </button>

                <div class="flex-1 max-w-[540px]">
                  <div class="flex w-full items-center overflow-hidden rounded-[6px] border border-slate-200/90 bg-[#F4F4F5] px-4 py-2.5">
                    <input
                      type="search"
                      [value]="searchQuery()"
                      (input)="onSearchInput($any($event.target).value)"
                      (keydown.enter)="openCatalog()"
                      [placeholder]="isBn() ? 'অর্গানিক পণ্য খুঁজুন...' : 'Search for Products...'"
                      class="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      (click)="openCatalog()"
                      aria-label="Search"
                      class="ml-2 flex h-6 w-6 shrink-0 items-center justify-center text-slate-800 hover:text-[#F48721] transition-colors"
                    >
                      <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                    </button>
                  </div>
                </div>

                <div class="relative flex items-center gap-5 shrink-0 text-[11px] font-semibold text-slate-800">
                  <button
                    type="button"
                    (click)="navigateTarget({ type: 'page', value: 'track-order' })"
                    class="flex flex-col items-center gap-1 hover:text-[#F48721] transition-colors"
                  >
                    <svg class="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19l-6 2V7l5-1.7M15 19l6 2V7l-5-1.7M9 19v-7M15 19v-7"/><path d="M12 2a4 4 0 0 0-4 4c0 3 4 7 4 7s4-4 4-7a4 4 0 0 0-4-4z"/><circle cx="12" cy="6" r="1.3" fill="currentColor"/></svg>
                    <span>Track Order</span>
                  </button>
                  <button
                    type="button"
                    (click)="openCustomerPortal('profile')"
                    class="flex flex-col items-center gap-1 hover:text-[#F48721] transition-colors"
                  >
                    <svg class="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="9.5" r="3"/><path d="M7 18.8a6.5 6.5 0 0 1 10 0"/></svg>
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    (click)="cartDrawerOpen.set(true)"
                    class="relative flex flex-col items-center gap-1 hover:text-[#F48721] transition-colors"
                  >
                    <svg class="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                    <span>Cart</span>
                    <span class="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F48721] px-1 text-[9.5px] font-bold text-white tabular-nums">
                      {{ cartCount() }}
                    </span>
                  </button>
                  <div
                    class="relative pb-2 -mb-2"
                    (mouseenter)="amarBazarMoreOpen.set(true)"
                    (mouseleave)="amarBazarMoreOpen.set(false)"
                  >
                    <button
                      type="button"
                      (click)="amarBazarMoreOpen.set(!amarBazarMoreOpen())"
                      class="flex flex-col items-center gap-1 transition-colors"
                      [class]="amarBazarMoreOpen() ? 'text-[#F48721]' : 'hover:text-[#F48721]'"
                    >
                      <svg class="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                      <span>More</span>
                    </button>

                    @if (amarBazarMoreOpen()) {
                      <div class="absolute right-0 top-full z-[60] w-56 rounded-b-md border border-slate-100 bg-white py-1 shadow-2xl text-[12.5px] font-medium text-slate-800 divide-y divide-slate-100">
                        <button type="button" (click)="amarBazarMoreOpen.set(false); openHome()" class="flex w-full items-center gap-3 px-4 py-3 hover:bg-[#FBF9F5] hover:text-[#F48721] text-left transition-colors">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111827]">account_circle</mat-icon>
                          <span>About Us</span>
                        </button>
                        <button type="button" (click)="amarBazarMoreOpen.set(false); openCatalog()" class="flex w-full items-center gap-3 px-4 py-3 hover:bg-[#FBF9F5] hover:text-[#F48721] text-left transition-colors">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111827]">question_answer</mat-icon>
                          <span>Contact Us</span>
                        </button>
                        <button type="button" (click)="amarBazarMoreOpen.set(false); openHome()" class="flex w-full items-center gap-3 px-4 py-3 hover:bg-[#FBF9F5] hover:text-[#F48721] text-left transition-colors">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111827]">help_outline</mat-icon>
                          <span>FAQs</span>
                        </button>
                        <a [href]="'tel:' + (cfg().sections.footer.contactPhone || '01700000000')" class="flex w-full items-center gap-3 px-4 py-3 hover:bg-[#FBF9F5] hover:text-[#F48721] transition-colors">
                          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-[#22c55e] text-white">
                            <mat-icon class="!text-[13px] !w-3.5 !h-3.5">call</mat-icon>
                          </span>
                          <span>Call Us</span>
                        </a>
                        <a [href]="whatsappUrl()" target="_blank" rel="noopener noreferrer" class="flex w-full items-center gap-3 px-4 py-3 hover:bg-[#FBF9F5] hover:text-[#F48721] transition-colors">
                          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-[#22c55e] text-white">
                            <mat-icon class="!text-[13px] !w-3.5 !h-3.5">chat</mat-icon>
                          </span>
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    }
                  </div>
                </div>
              </div>

            </div>
          } @else if (isNexora()) {
            <!-- ======== NEXORA MART SINGLE-ROW DESKTOP HEADER ======== -->
            <div [class]="containerClass() + ' flex items-center justify-between gap-4 py-2.5'">
              <button type="button" (click)="openHome()" class="shrink-0 cursor-pointer focus:outline-none">
                <app-sentrix-brand-logo
                  [brandName]="resolvedBrandName()"
                  [logoUrl]="cfg().sections.header.logoUrl"
                  [brandDisplay]="cfg().sections.header.brandDisplay"
                  [logoHeight]="cfg().sections.header.logoHeight"
                  [primaryColor]="primaryColor()"
                  [darkSurface]="effectiveDarkMode()"
                  [isAmarBazar]="isAmarBazar()"
                />
              </button>

              <nav class="hidden lg:flex items-center gap-6 text-[13.5px] font-semibold">
                @for (link of cfg().sections.header.navLinks; track link.label; let idx = $index) {
                  <button
                    type="button"
                    (click)="navigateTarget(link.target)"
                    class="transition-colors whitespace-nowrap"
                    [class]="idx === 0 && activePage() === 'home' ? 'text-[#FF6900] font-bold' : (effectiveDarkMode() ? 'text-slate-200 hover:text-[#FF6900]' : 'text-slate-700 hover:text-[#FF6900]')"
                  >
                    {{ link.label }}
                  </button>
                }
              </nav>

              <div class="flex items-center gap-3 flex-1 max-w-md justify-end">
                <div class="flex w-full items-center overflow-hidden rounded-[5px] border border-slate-300 bg-white">
                  <input
                    type="search"
                    [value]="searchQuery()"
                    (input)="onSearchInput($any($event.target).value)"
                    (keydown.enter)="openCatalog()"
                    [placeholder]="isBn() ? 'পণ্য খুঁজুন...' : 'Search for Products...'"
                    class="flex-1 min-w-0 bg-transparent px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    (click)="openCatalog()"
                    [attr.aria-label]="isBn() ? 'খুঁজুন' : 'Search'"
                    class="flex h-8 w-10 shrink-0 items-center justify-center bg-[#191A1A] text-white hover:bg-black transition-colors"
                  >
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">search</mat-icon>
                  </button>
                </div>

                <button
                  type="button"
                  (click)="openCustomerPortal('profile')"
                  [attr.aria-label]="isBn() ? 'অ্যাকাউন্ট' : 'Account'"
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
                  [class]="effectiveDarkMode() ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'"
                >
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">account_circle</mat-icon>
                </button>

                <button
                  type="button"
                  (click)="cartDrawerOpen.set(true)"
                  [attr.aria-label]="isBn() ? 'কার্ট' : 'Cart'"
                  class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
                  [class]="effectiveDarkMode() ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'"
                >
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">shopping_cart</mat-icon>
                  @if (cartCount() > 0) {
                    <span class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF6900] px-1 text-[10px] font-bold text-white tabular-nums">
                      {{ cartCount() }}
                    </span>
                  }
                </button>
              </div>
            </div>
          } @else {
            <!-- ======== DESKTOP HEADER ROW 1: LOGO + PILL SEARCH + ICON CIRCLES (REF 1) ======== -->
            <div [class]="containerClass() + ' flex items-center justify-between gap-6 py-3'">
              <button
                type="button"
                (click)="openHome()"
                class="shrink-0 cursor-pointer focus:outline-none"
                [class.mx-auto]="cfg().sections.header.logoPosition === 'center'"
              >
                <app-sentrix-brand-logo
                  [brandName]="resolvedBrandName()"
                  [logoUrl]="cfg().sections.header.logoUrl"
                  [brandDisplay]="cfg().sections.header.brandDisplay"
                  [logoHeight]="cfg().sections.header.logoHeight"
                  [primaryColor]="primaryColor()"
                  [darkSurface]="effectiveDarkMode()"
                  [isAmarBazar]="isAmarBazar()"
                />
              </button>

              <!-- Center Rounded Pill Search Bar -->
              <div class="flex-1 max-w-xl">
                <div
                  class="flex w-full items-center overflow-hidden rounded-full border p-1 transition-colors"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] focus-within:border-white/30' : 'border-slate-200/90 bg-slate-50/90 focus-within:bg-white focus-within:border-slate-300'"
                >
                  <input
                    type="search"
                    [value]="searchQuery()"
                    (input)="onSearchInput($any($event.target).value)"
                    (keydown.enter)="openCatalog()"
                    [placeholder]="isBn() ? 'পণ্য, ব্র্যান্ড বা ক্যাটাগরি খুঁজুন...' : 'Search for products, brands and more...'"
                    class="flex-1 min-w-0 bg-transparent pl-4 pr-3 py-1.5 text-xs sm:text-sm focus:outline-none"
                    [class]="effectiveDarkMode() ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'"
                  />
                  <button
                    type="button"
                    (click)="openCatalog()"
                    [attr.aria-label]="isBn() ? 'খুঁজুন' : 'Search'"
                    class="flex h-8 w-12 shrink-0 items-center justify-center rounded-full text-white transition-opacity hover:opacity-90"
                    [style.background-color]="primaryColor()"
                  >
                    <mat-icon class="!text-[19px] !w-5 !h-5">search</mat-icon>
                  </button>
                </div>
              </div>

              <!-- Right Action Cluster: Language + Dark Mode + Wishlist + Cart + Customer Account -->
              <div class="flex items-center gap-2 shrink-0">
                @if (cfg().sections.header.showHotline && cfg().sections.header.hotlinePosition === 'header') {
                  <a
                    [href]="'tel:' + cfg().sections.header.hotlineNumber"
                    class="hidden xl:flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]' : 'border-slate-200 bg-white hover:bg-slate-50'"
                  >
                    <span
                      class="flex h-7 w-7 items-center justify-center rounded-lg"
                      [style.background-color]="primarySoft()"
                      [style.color]="primaryColor()"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">call</mat-icon>
                    </span>
                    <span class="leading-tight">
                      <span class="block text-[9.5px] font-semibold opacity-65">{{ cfg().sections.header.hotlineLabel }}</span>
                      <span class="block text-xs font-extrabold tabular-nums">{{ cfg().sections.header.hotlineNumber }}</span>
                    </span>
                  </a>
                }

                <!-- Language Switcher (Moved to Main Header for Permanent Visibility) -->
                <button
                  type="button"
                  (click)="toggleLanguage.emit()"
                  [title]="isBn() ? 'ভাষা পরিবর্তন করুন' : 'Switch Language'"
                  class="sc-icon-hover inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-[11.5px] font-bold whitespace-nowrap"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4 opacity-80">translate</mat-icon>
                  <span>{{ isBn() ? 'বাংলা' : 'EN' }}</span>
                </button>

                <!-- Dark / Light Mode Toggle (Moved to Main Header) -->
                <button
                  type="button"
                  (click)="toggleStoreThemeMode()"
                  [attr.aria-label]="effectiveDarkMode() ? 'Switch to light mode' : 'Switch to dark mode'"
                  [title]="effectiveDarkMode() ? (isBn() ? 'লাইট মোড' : 'Light Mode') : (isBn() ? 'ডার্ক মোড' : 'Dark Mode')"
                  class="sc-icon-hover flex h-10 w-10 items-center justify-center rounded-full border"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.06] text-amber-300' : 'border-slate-200/90 bg-white text-slate-700'"
                >
                  <mat-icon class="!text-[19px] !w-5 !h-5">
                    {{ effectiveDarkMode() ? 'light_mode' : 'dark_mode' }}
                  </mat-icon>
                </button>

                <!-- Store Updates & Offers Bell -->
                <button
                  type="button"
                  (click)="openNotifDrawer()"
                  [attr.aria-label]="isBn() ? 'আপডেট ও অফার' : 'Store Updates & Offers'"
                  [title]="isBn() ? 'আপডেট ও অফার' : 'Store Updates & Offers'"
                  class="sc-icon-hover relative flex h-10 w-10 items-center justify-center rounded-full border"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                >
                  <mat-icon class="!text-[19px] !w-5 !h-5">notifications_none</mat-icon>
                  @if (unreadBroadcastCount() > 0) {
                    <span
                      class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white tabular-nums"
                      [style.background-color]="primaryColor()"
                    >
                      {{ unreadBroadcastCount() }}
                    </span>
                  }
                </button>

                <!-- Wishlist -->
                <button
                  type="button"
                  (click)="toggleWishlistFilter()"
                  [attr.aria-label]="isBn() ? 'উইশলিস্ট' : 'Wishlist'"
                  class="sc-icon-hover relative flex h-10 w-10 items-center justify-center rounded-full border"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                >
                  <mat-icon class="!text-[19px] !w-5 !h-5">favorite_border</mat-icon>
                  <span
                    class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white tabular-nums"
                    [style.background-color]="primaryColor()"
                  >
                    {{ wishlistIds().size }}
                  </span>
                </button>

                <!-- Cart -->
                <button
                  type="button"
                  (click)="cartDrawerOpen.set(true)"
                  [attr.aria-label]="isBn() ? 'কার্ট দেখুন' : 'Open cart'"
                  class="sc-icon-hover relative flex h-10 w-10 items-center justify-center rounded-full border"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                >
                  <mat-icon class="!text-[19px] !w-5 !h-5">shopping_cart</mat-icon>
                  <span
                    class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white tabular-nums"
                    [style.background-color]="primaryColor()"
                  >
                    {{ cartCount() }}
                  </span>
                </button>

                <!-- Customer Account / Profile Dropdown -->
                <div class="relative">
                  @if (customerAuth.isLoggedIn()) {
                    <button
                      type="button"
                      (click)="accountDropdownOpen.set(!accountDropdownOpen())"
                      class="flex h-10 items-center gap-2 rounded-xl border px-2.5 text-left transition-all"
                      [class]="
                        accountDropdownOpen()
                          ? ''
                          : effectiveDarkMode()
                            ? 'border-white/15 bg-white/[0.04] hover:border-white/25'
                            : 'border-slate-200/90 bg-white hover:border-slate-300'
                      "
                      [style.background-color]="accountDropdownOpen() ? primarySoft() : ''"
                      [style.border-color]="accountDropdownOpen() ? primaryColor() : ''"
                    >
                      <span
                        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                        [style.background-color]="primaryColor()"
                      >
                        {{ customerAuth.initials() }}
                      </span>
                      <span class="hidden sm:block leading-tight max-w-[105px]">
                        <span class="block text-[11.5px] font-bold truncate" [style.color]="primaryColor()">
                          {{ customerAuth.displayName() }}
                        </span>
                        <span class="block text-[10px] opacity-65">
                          {{ isBn() ? 'আমার অ্যাকাউন্ট' : 'My Account' }}
                        </span>
                      </span>
                      <mat-icon class="!text-[16px] !w-4 !h-4 opacity-70">
                        {{ accountDropdownOpen() ? 'expand_less' : 'expand_more' }}
                      </mat-icon>
                    </button>

                    @if (accountDropdownOpen()) {
                      <div
                        class="absolute right-0 top-12 z-50 w-52 rounded-2xl border py-2 shadow-xl"
                        [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] text-slate-100' : 'border-slate-200/90 bg-white text-slate-800'"
                      >
                        <button
                          type="button"
                          (click)="openCustomerPortal('dashboard')"
                          class="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/[0.06]"
                        >
                          <mat-icon class="!text-[17px] !w-4 !h-4 opacity-75">grid_view</mat-icon>
                          <span>{{ isBn() ? 'ড্যাশবোর্ড' : 'Dashboard' }}</span>
                        </button>
                        <button
                          type="button"
                          (click)="openCustomerPortal('orders')"
                          class="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/[0.06]"
                        >
                          <mat-icon class="!text-[17px] !w-4 !h-4 opacity-75">inventory_2</mat-icon>
                          <span>{{ isBn() ? 'অর্ডার হিস্ট্রি' : 'Order History' }}</span>
                        </button>
                        <button
                          type="button"
                          (click)="openCustomerPortal('profile')"
                          class="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/[0.06]"
                        >
                          <mat-icon class="!text-[17px] !w-4 !h-4 opacity-75">person_outline</mat-icon>
                          <span>{{ isBn() ? 'আমার প্রোফাইল' : 'My Profile' }}</span>
                        </button>
                        <button
                          type="button"
                          (click)="openCustomerPortal('password')"
                          class="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/[0.06]"
                        >
                          <mat-icon class="!text-[17px] !w-4 !h-4 opacity-75">vpn_key</mat-icon>
                          <span>{{ isBn() ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password' }}</span>
                        </button>
                        <div class="my-1 border-t" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'"></div>
                        <button
                          type="button"
                          (click)="openAuthModal('logout')"
                          class="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-rose-500 transition-colors hover:bg-rose-500/10"
                        >
                          <mat-icon class="!text-[17px] !w-4 !h-4">logout</mat-icon>
                          <span>{{ isBn() ? 'লগআউট' : 'Log Out' }}</span>
                        </button>
                      </div>
                    }
                  } @else {
                    <button
                      type="button"
                      (click)="openAuthModal('login')"
                      [attr.aria-label]="isBn() ? 'লগইন / অ্যাকাউন্ট' : 'Sign In / Account'"
                      [title]="isBn() ? 'লগইন / সাইন আপ' : 'Sign In / Sign Up'"
                      class="sc-icon-hover flex h-10 w-10 items-center justify-center rounded-full border"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-200' : 'border-slate-200/90 bg-white text-slate-700'"
                    >
                      <mat-icon class="!text-[19px] !w-5 !h-5">person_outline</mat-icon>
                    </button>
                  }
                </div>
              </div>
            </div>

            <!-- ======== DESKTOP HEADER ROW 2: ALL CATEGORIES (SLEEK ROUNDED-XL) + NAV LINKS + HOTLINE ======== -->
            <div class="border-t" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
              <div [class]="containerClass() + ' flex items-center justify-between gap-4 py-2'">
                <div class="flex items-center gap-6 overflow-x-auto no-scrollbar">
                  @if (cfg().sections.header.showCategoriesDropdown) {
                    <div class="relative shrink-0">
                      <button
                        type="button"
                        (click)="catDropdownOpen.set(!catDropdownOpen())"
                        class="inline-flex items-center justify-between gap-4 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95 whitespace-nowrap"
                        [style.background-color]="cfg().sections.header.navBarColor || primaryColor()"
                      >
                        <span class="inline-flex items-center gap-2">
                          <mat-icon class="!text-[16px] !w-4 !h-4">grid_view</mat-icon>
                          <span>{{ cfg().sections.header.dropdownLabel || (isBn() ? 'সব ক্যাটাগরি' : 'All Categories') }}</span>
                        </span>
                        <mat-icon class="!text-[16px] !w-4 !h-4">expand_more</mat-icon>
                      </button>
                    </div>
                  }

                  <nav class="flex items-center gap-6 text-[13px] font-semibold whitespace-nowrap">
                    @for (nav of resolvedNavLinks(); track nav.label) {
                      <button
                        type="button"
                        (click)="navigateTarget(nav.target)"
                        class="relative py-1.5 transition-colors whitespace-nowrap shrink-0"
                        [class]="
                          isNavActive(nav.target)
                            ? ''
                            : effectiveDarkMode()
                              ? 'text-slate-300 hover:text-white'
                              : 'text-slate-700 hover:text-slate-950'
                        "
                        [style.color]="isNavActive(nav.target) ? primaryColor() : ''"
                      >
                        <span>{{ nav.label }}</span>
                        @if (isNavActive(nav.target)) {
                          <span
                            class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                            [style.background-color]="primaryColor()"
                          ></span>
                        }
                      </button>
                    }
                  </nav>
                </div>

                @if (cfg().sections.header.showHotline && (cfg().sections.header.hotlinePosition === 'main_nav' || cfg().sections.header.hotlinePosition === 'both')) {
                  <a
                    [href]="'tel:' + cfg().sections.header.hotlineNumber"
                    class="hidden lg:inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-1.5 transition-colors whitespace-nowrap shrink-0"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]' : 'border-slate-200/90 bg-white shadow-2xs hover:bg-slate-50'"
                  >
                    <span
                      class="flex h-7 w-7 items-center justify-center rounded-lg"
                      [style.background-color]="primarySoft()"
                      [style.color]="primaryColor()"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4">call</mat-icon>
                    </span>
                    <span class="leading-tight text-left">
                      <span class="block text-[9.5px] font-semibold opacity-65">{{ cfg().sections.header.hotlineLabel }}</span>
                      <span class="block text-xs font-extrabold tabular-nums" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                        {{ cfg().sections.header.hotlineNumber }}
                      </span>
                    </span>
                  </a>
                }
              </div>
            </div>

            <!-- Dropdown Popover for All Categories -->
            @if (catDropdownOpen()) {
              <div [class]="containerClass() + ' relative'">
                <div
                  class="absolute left-4 top-0 z-40 w-64 rounded-2xl border shadow-xl py-2"
                  [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200 bg-white'"
                >
                  @for (cat of categories().slice(0, 10); track cat.id) {
                    <button
                      type="button"
                      (click)="selectCategoryAndBrowse(cat.id)"
                      class="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium transition-colors"
                      [class]="effectiveDarkMode() ? 'text-slate-200 hover:bg-white/[0.06]' : 'text-slate-700 hover:bg-slate-50'"
                    >
                      <span class="flex items-center gap-2.5 min-w-0">
                        @if (cat.imageUrl) {
                          <img [src]="cat.imageUrl" [alt]="cat.name" class="h-6 w-6 rounded-full object-cover shrink-0" referrerpolicy="no-referrer" />
                        } @else {
                          <mat-icon class="!text-[15px] !w-4 !h-4 shrink-0" [style.color]="primaryColor()">category</mat-icon>
                        }
                        <span class="truncate">{{ cat.name }}</span>
                      </span>
                      <mat-icon class="!text-[15px] !w-4 !h-4 opacity-45 shrink-0">chevron_right</mat-icon>
                    </button>
                  }
                  <button
                    type="button"
                    (click)="selectCategoryAndBrowse('ALL')"
                    class="mt-1 flex w-full items-center gap-2 border-t px-4 py-2.5 text-xs font-bold"
                    [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'"
                    [style.color]="primaryColor()"
                  >
                    <mat-icon class="!text-[15px] !w-4 !h-4">grid_view</mat-icon>
                    <span>{{ isBn() ? 'সব ক্যাটাগরি দেখুন' : 'View All Categories' }}</span>
                  </button>
                </div>
              </div>
            }
          }
        </header>
      }

      @if (isPanjabi() && !isMobileView() && cfg().sections.header.visible && isVisibleOnCurrentDevice('header')) {
        <!-- Panjabi Row 3 Sticky Centered Menu Bar -->
        <nav aria-label="Panjabi Primary Navigation" class="sticky top-0 z-40 bg-white border-b border-slate-200/80 py-2.5 shadow-2xs">
          <div class="max-w-[1260px] mx-auto px-4 sm:px-6 flex items-center justify-center gap-7 text-[12.5px] font-bold tracking-wider text-[#111827]">
            <button
              type="button"
              (click)="openHome()"
              class="uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
              [class.text-[#C59B56]]="activePage() === 'home' && panjabiSubView() === 'none'"
            >
              HOME
            </button>
            <button
              type="button"
              (click)="openCatalog()"
              class="uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
              [class.text-[#183D35]]="activePage() === 'catalog' && panjabiSubView() === 'none'"
              [class.underline]="activePage() === 'catalog' && panjabiSubView() === 'none'"
              [class.underline-offset-4]="activePage() === 'catalog' && panjabiSubView() === 'none'"
            >
              SHOP
            </button>

            <div
              class="relative py-1 -my-1"
              (mouseenter)="panjabiDropdownOpen.set(true)"
              (mouseleave)="panjabiDropdownOpen.set(false)"
            >
              <button
                type="button"
                (click)="panjabiDropdownOpen.set(!panjabiDropdownOpen())"
                class="inline-flex items-center gap-0.5 uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
              >
                <span>PANJABI</span>
                <mat-icon class="!text-[16px] !w-4 !h-4">keyboard_arrow_down</mat-icon>
              </button>
              @if (panjabiDropdownOpen()) {
                <div class="absolute left-1/2 -translate-x-1/2 top-full z-[60] mt-1 w-56 rounded-[4px] border border-slate-200 bg-white py-1.5 shadow-xl text-left text-[12px] font-semibold text-[#111827]">
                  @for (catItem of panjabiDropdownItems; track catItem.slug) {
                    <button
                      type="button"
                      (click)="panjabiDropdownOpen.set(false); openPanjabiCategorySlug(catItem.slug)"
                      class="block w-full px-4 py-2 text-left hover:bg-[#183D35]/5 hover:text-[#183D35] transition-colors"
                    >
                      {{ catItem.label }}
                    </button>
                  }
                </div>
              }
            </div>

            <button
              type="button"
              (click)="openPanjabiOffers()"
              class="uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
              [class.text-[#670528]]="panjabiSubView() === 'offers'"
              [class.underline]="panjabiSubView() === 'offers'"
              [class.underline-offset-4]="panjabiSubView() === 'offers'"
            >
              OFFERS &amp; DEALS
            </button>
            <button
              type="button"
              (click)="navigateTarget({ type: 'page', value: 'track-order' })"
              class="uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
            >
              TRACK ORDER
            </button>
            <button
              type="button"
              (click)="openPanjabiContact()"
              class="uppercase whitespace-nowrap hover:text-[#183D35] transition-colors"
              [class.text-[#183D35]]="panjabiSubView() === 'contact'"
              [class.underline]="panjabiSubView() === 'contact'"
              [class.underline-offset-4]="panjabiSubView() === 'contact'"
            >
              CONTACT US
            </button>
          </div>
        </nav>
      }

      @if (isAmarBazar() && !isMobileView() && cfg().sections.header.visible && isVisibleOnCurrentDevice('header')) {
        <!-- Amar Bazar Sticky Black Navigation Bar (Only this bar stays sticky on scroll) -->
        <nav class="sticky top-0 z-30 bg-[#000000] text-white shadow-sm">
          <div [class]="containerClass() + ' flex items-center justify-start gap-6 lg:gap-7 overflow-x-auto no-scrollbar py-3 text-[13px] font-semibold'">
            <button type="button" (click)="openHome()" class="whitespace-nowrap hover:text-[#F48721] transition-colors" [class.text-[#F48721]]="activePage() === 'home'">Home</button>
            <button type="button" (click)="openCatalog()" class="whitespace-nowrap hover:text-[#F48721] transition-colors" [class.text-[#F48721]]="activePage() === 'catalog'">Shop</button>
            @for (cat of displayCategories(); track cat.id) {
              <button type="button" (click)="selectCategoryAndBrowse(cat.id)" class="whitespace-nowrap hover:text-[#F48721] transition-colors">
                {{ cat.name }}
              </button>
            }
            <button type="button" (click)="openHome()" class="whitespace-nowrap hover:text-[#F48721] transition-colors">Blogs</button>
          </div>
        </nav>
      }

      <!-- ==================== 3. OPTIONAL NEWS TICKER ==================== -->
      @if (cfg().sections.newsTicker.visible && isVisibleOnCurrentDevice('newsTicker') && cfg().sections.newsTicker.content.messages.length > 0 && activePage() === 'home') {
        <div
          class="builder-section-frame overflow-hidden py-2 text-xs font-semibold"
          [class.is-preview-clickable]="previewMode()"
          [class.is-selected]="previewMode() && selectedSection() === 'newsTicker'"
          [style.background-color]="cfg().sections.newsTicker.style.bgColor"
          [style.color]="cfg().sections.newsTicker.style.textColor"
          [style.--ticker-speed]="cfg().sections.newsTicker.style.speedSeconds + 's'"
          data-builder-section="newsTicker"
          data-builder-label="News ticker"
          tabindex="0"
          (click)="onPreviewSectionClick('newsTicker', $event)"
          (keydown.enter)="onPreviewSectionClick('newsTicker', $event)"
        >
          @if (previewMode() && selectedSection() === 'newsTicker') {
            <app-sentrix-canvas-section-bar
              label="News ticker"
              [deviceScope]="sectionDeviceScope('newsTicker')"
              (action)="emitSectionQuickAction('newsTicker', $event)"
            />
          }
          <div
            class="sentrix-ticker-track gap-10"
            [class.dir-right]="cfg().sections.newsTicker.advanced.direction === 'right'"
            [class.pause-hover]="cfg().sections.newsTicker.advanced.pauseOnHover"
          >
            @for (msg of tickerRepeatedMessages(); track $index) {
              <span class="whitespace-nowrap inline-flex items-center gap-2">{{ msg }}</span>
            }
          </div>
        </div>
      }

      <!-- ==================== MAIN STOREFRONT BODY ==================== -->
      <main [class]="isPanjabi() ? 'w-full flex-1 bg-white' : ((isMobileView() ? 'w-full px-3.5' : containerClass()) + ' flex-1 w-full')">
        @if (activePage() === 'home') {
          @if (isPanjabi()) {
            <!-- ======================================================== -->
            <!-- PANJABI DEDICATED HOMEPAGE (HERO + FEATURED + ALL TABBED) -->
            <!-- ======================================================== -->
            <div class="w-full bg-white pb-10 sm:pb-14">
              <!-- 1. Full-Width Hero Carousel -->
              <section class="relative w-full overflow-hidden bg-[#183D35]">
                <div [class]="isMobileView() ? 'relative h-[210px] w-full overflow-hidden' : 'relative h-[380px] sm:h-[460px] lg:h-[600px] w-full overflow-hidden'">
                  <div
                    class="flex h-full w-full transition-transform duration-500 ease-out"
                    [style.transform]="'translateX(-' + (panjabiHeroIndex() * 100) + '%)'"
                  >
                    @for (slide of panjabiHeroSlides; track slide.url) {
                      <button type="button" (click)="openCatalog()" class="w-full h-full shrink-0 focus:outline-none">
                        <img [src]="slide.url" [alt]="slide.alt" class="h-full w-full object-cover object-center" referrerpolicy="no-referrer" />
                      </button>
                    }
                  </div>

                  <button
                    type="button"
                    (click)="panjabiHeroIndex.set((panjabiHeroIndex() - 1 + panjabiHeroSlides.length) % panjabiHeroSlides.length)"
                    aria-label="Previous hero slide"
                    class="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/80 hover:bg-white text-[#111827] shadow-sm transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">chevron_left</mat-icon>
                  </button>
                  <button
                    type="button"
                    (click)="panjabiHeroIndex.set((panjabiHeroIndex() + 1) % panjabiHeroSlides.length)"
                    aria-label="Next hero slide"
                    class="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/80 hover:bg-white text-[#111827] shadow-sm transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">chevron_right</mat-icon>
                  </button>

                  <div class="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                    @for (slide of panjabiHeroSlides; track slide.url; let i = $index) {
                      <button
                        type="button"
                        (click)="panjabiHeroIndex.set(i)"
                        [attr.aria-label]="'Slide ' + (i + 1)"
                        class="h-2 rounded-full transition-all"
                        [class]="panjabiHeroIndex() === i ? 'w-6 bg-white' : 'w-2 bg-white/55 hover:bg-white/85'"
                      ></button>
                    }
                  </div>
                </div>
              </section>

              <!-- 2. FEATURED PANJABI -->
              <section class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
                <h2 class="text-center text-lg sm:text-xl font-extrabold uppercase tracking-[0.14em] text-[#111827] mb-6">
                  FEATURED PANJABI
                </h2>

                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4'">
                  @for (p of panjabiVisibleFeatured(); track p.id) {
                    <app-sentrix-product-card
                      [product]="p"
                      [variant]="'panjabi'"
                      [mobileView]="isMobileView()"
                      [currency]="currency()"
                      [primaryColor]="'#183D35'"
                      [darkMode]="false"
                      [isBn]="isBn()"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                    />
                  }
                </div>

                @if (panjabiFeaturedDotIndices().length > 1) {
                  <div class="mt-5 flex items-center justify-center gap-2">
                    @for (dotIdx of panjabiFeaturedDotIndices(); track dotIdx) {
                      <button
                        type="button"
                        (click)="panjabiFeaturedPage.set(dotIdx)"
                        [attr.aria-label]="'Featured page ' + (dotIdx + 1)"
                        class="h-2 w-2 rounded-full transition-colors"
                        [class]="panjabiFeaturedPage() === dotIdx ? 'bg-[#111827]' : 'bg-slate-300 hover:bg-slate-400'"
                      ></button>
                    }
                  </div>
                }
              </section>

              <!-- 3. ALL PANJABI (Centered Filter Tabs + 4-Col Desktop / 2-Col Mobile Grid) -->
              <section class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
                <h2 class="text-center text-lg sm:text-xl font-extrabold uppercase tracking-[0.14em] text-[#111827] mb-4">
                  ALL PANJABI
                </h2>

                <div class="flex flex-wrap items-center justify-center gap-4 sm:gap-7 border-b border-slate-100 pb-3 mb-7">
                  @for (tab of panjabiCollectionTabs; track tab.id) {
                    <button
                      type="button"
                      (click)="panjabiActiveTab.set(tab.id)"
                      class="pb-1.5 text-[11.5px] sm:text-[12.5px] uppercase tracking-wider transition-colors"
                      [class]="
                        panjabiActiveTab() === tab.id
                          ? 'border-b-2 border-[#111827] font-extrabold text-[#111827]'
                          : 'font-semibold text-slate-500 hover:text-[#111827]'
                      "
                    >
                      {{ tab.label }}
                    </button>
                  }
                </div>

                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5'">
                  @for (p of panjabiTabProducts(); track p.id) {
                    <app-sentrix-product-card
                      [product]="p"
                      [variant]="'panjabi'"
                      [mobileView]="isMobileView()"
                      [currency]="currency()"
                      [primaryColor]="'#183D35'"
                      [darkMode]="false"
                      [isBn]="isBn()"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                    />
                  }
                </div>
              </section>
            </div>
          } @else if (isAmarBazar()) {
            <!-- ======================================================== -->
            <!-- AMAR BAZAR DEDICATED 9-SECTION HOMEPAGE (MOBILE + DESKTOP) -->
            <!-- ======================================================== -->
            <div [class]="isMobileView() ? 'py-3 space-y-6' : 'py-4 space-y-8'">
              <!-- 1. Split Hero (70% 3-Slide Carousel / 30% Side Promo Banner) -->
              <section class="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                <div class="md:col-span-8 relative overflow-hidden rounded-[8px] border border-amber-100 bg-white h-[210px] sm:h-[300px] lg:h-[360px]">
                  <div
                    class="flex h-full w-full transition-transform duration-500 ease-out"
                    [style.transform]="'translateX(-' + (amarBazarHeroIndex() * 100) + '%)'"
                  >
                    @for (slide of amarBazarHeroSlides; track slide.url) {
                      <button type="button" (click)="openCatalog()" class="w-full h-full shrink-0 focus:outline-none">
                        <img [src]="slide.url" [alt]="slide.alt" class="h-full w-full object-cover" referrerpolicy="no-referrer" />
                      </button>
                    }
                  </div>
                  <div class="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                    @for (slide of amarBazarHeroSlides; track slide.url; let i = $index) {
                      <button
                        type="button"
                        (click)="amarBazarHeroIndex.set(i)"
                        [attr.aria-label]="'Slide ' + (i + 1)"
                        class="h-1.5 rounded-full transition-all"
                        [class]="amarBazarHeroIndex() === i ? 'w-5 bg-[#F48721]' : 'w-2 bg-white/75'"
                      ></button>
                    }
                  </div>
                </div>
                <button
                  type="button"
                  (click)="openCatalog()"
                  class="hidden md:block md:col-span-4 relative overflow-hidden rounded-[8px] border border-amber-100 bg-white h-[360px] group focus:outline-none"
                >
                  <img
                    src="https://amarbazar.borbila.net/wp-content/uploads/2026/09/5000.jpg"
                    alt="Organic Special"
                    class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    referrerpolicy="no-referrer"
                  />
                </button>
              </section>

              <!-- 2. Featured Categories (8-Col Desktop / 3-Col Mobile Strip with Larger Images & Orange Arrows) -->
              <section class="space-y-4">
                <h2 class="text-center text-lg sm:text-xl font-extrabold text-[#111827]">Featured Categories</h2>
                <div class="relative flex items-center">
                  <button
                    type="button"
                    (click)="openCatalog()"
                    aria-label="Previous"
                    class="flex -left-2.5 sm:-left-3.5 absolute z-10 h-7 w-7 items-center justify-center rounded-full bg-[#F48721] text-white shadow-sm hover:brightness-110"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">chevron_left</mat-icon>
                  </button>
                  <div [class]="isMobileView() ? 'w-full grid grid-cols-3 gap-2.5' : 'w-full grid grid-cols-4 md:grid-cols-8 gap-3'">
                    @for (cat of (isMobileView() ? displayCategories().slice(0, 3) : displayCategories().slice(0, 8)); track cat.id) {
                      <button
                        type="button"
                        (click)="selectCategoryAndBrowse(cat.id)"
                        class="group flex flex-col items-center gap-2 rounded-[7px] border border-slate-200/80 bg-white p-1.5 sm:p-2 shadow-2xs transition-all hover:border-[#F48721] hover:shadow-md"
                      >
                        <span class="w-full h-[92px] sm:h-[112px] overflow-hidden rounded-[5px] bg-white flex items-center justify-center">
                          @if (cat.imageUrl) {
                            <img [src]="cat.imageUrl" [alt]="cat.name" class="h-full w-full object-contain scale-105 group-hover:scale-110 transition-transform" referrerpolicy="no-referrer" />
                          } @else {
                            <mat-icon class="!text-[28px] text-[#F48721]">eco</mat-icon>
                          }
                        </span>
                        <span class="text-[11.5px] sm:text-xs font-bold text-[#111827] group-hover:text-[#F48721] line-clamp-1 text-center pb-0.5">{{ cat.name }}</span>
                      </button>
                    }
                  </div>
                  <button
                    type="button"
                    (click)="openCatalog()"
                    aria-label="Next"
                    class="flex -right-2.5 sm:-right-3.5 absolute z-10 h-7 w-7 items-center justify-center rounded-full bg-[#F48721] text-white shadow-sm hover:brightness-110"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">chevron_right</mat-icon>
                  </button>
                </div>
              </section>

              <!-- 3. Top Selling Products (2x2 Desktop Horizontal Cards / 2-Col Mobile Vertical Cards) -->
              <section class="space-y-4 sm:space-y-5">
                <h2 class="text-center text-lg sm:text-xl font-extrabold text-[#111827]">Top Selling Products</h2>
                @if (isMobileView()) {
                  <div class="grid grid-cols-2 gap-2.5">
                    @for (p of products().slice(0, 4); track p.id) {
                      <article class="relative flex flex-col rounded-[7px] border border-slate-200/80 bg-white p-2.5 shadow-2xs">
                        <span class="absolute top-2 right-2 z-10 rounded-[3px] bg-[#CC0000] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          ★ Best Selling
                        </span>
                        <button type="button" (click)="openProductDetail(p)" class="aspect-square w-full overflow-hidden rounded-[5px] bg-white p-1 flex items-center justify-center">
                          <img [src]="p.desktopImage" [alt]="p.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                        </button>
                        <button type="button" (click)="openProductDetail(p)" class="mt-2 text-left text-[12px] font-bold text-[#111827] line-clamp-2 min-h-[2.4em] leading-snug">
                          {{ p.name }}
                        </button>
                        <div class="mt-1 flex items-baseline gap-1.5 tabular-nums">
                          <span class="text-[13px] font-extrabold text-[#F48721]">{{ (p.salePrice > 0 ? p.salePrice : p.regularPrice) | number:'1.0-0' }}{{ currency() }}</span>
                          @if (p.regularPrice > (p.salePrice > 0 ? p.salePrice : p.regularPrice)) {
                            <span class="text-[10.5px] text-slate-400 line-through">{{ p.regularPrice | number:'1.0-0' }}{{ currency() }}</span>
                          }
                        </div>
                        <button type="button" (click)="addProductToCart.emit(p)" class="mt-2 inline-flex h-8 w-full items-center justify-center gap-1 rounded-[5px] border border-[#F48721] bg-white text-[11px] font-bold text-[#F48721] hover:bg-[#F48721] hover:text-white transition-colors">
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">shopping_cart</mat-icon>
                          <span>Add to Cart</span>
                        </button>
                      </article>
                    }
                  </div>
                } @else {
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    @for (p of products().slice(0, 4); track p.id) {
                      <article class="relative flex items-center gap-5 rounded-[8px] border border-slate-200/80 bg-white p-5 sm:p-6 min-h-[195px] shadow-2xs hover:shadow-md transition-shadow">
                        <span class="absolute top-3 right-3 rounded-[4px] bg-[#CC0000] px-2.5 py-1 text-[10.5px] font-bold text-white">
                          ★ Best Selling
                        </span>
                        <button type="button" (click)="openProductDetail(p)" class="h-32 w-32 sm:h-40 sm:w-40 shrink-0 rounded-[6px] bg-white p-1 flex items-center justify-center">
                          <img [src]="p.desktopImage" [alt]="p.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                        </button>
                        <div class="min-w-0 flex-1 space-y-2.5 pr-2">
                          <button type="button" (click)="openProductDetail(p)" class="text-left text-[15px] sm:text-[17px] font-bold text-[#111827] hover:text-[#F48721] line-clamp-2 leading-snug">
                            {{ p.name }}
                          </button>
                          <div class="flex items-baseline gap-2.5 tabular-nums">
                            <span class="text-[15px] sm:text-[16px] font-extrabold text-[#F48721]">{{ (p.salePrice > 0 ? p.salePrice : p.regularPrice) | number:'1.0-0' }}{{ currency() }}</span>
                            @if (p.regularPrice > (p.salePrice > 0 ? p.salePrice : p.regularPrice)) {
                              <span class="text-sm text-slate-400 line-through">{{ p.regularPrice | number:'1.0-0' }}{{ currency() }}</span>
                            }
                          </div>
                          <div class="flex flex-wrap items-center gap-2.5 pt-1">
                            <button type="button" (click)="addProductToCart.emit(p)" class="inline-flex h-10 items-center gap-1.5 rounded-[5px] border border-[#F48721] bg-white px-4 text-xs font-bold text-[#F48721] hover:bg-[#F48721] hover:text-white transition-colors">
                              <mat-icon class="!text-[16px] !w-4 !h-4">shopping_cart</mat-icon>
                              <span>Add to Cart</span>
                            </button>
                            <button type="button" (click)="handleBuyNow(p)" class="inline-flex h-10 items-center gap-1.5 rounded-[5px] bg-[#F48721] hover:bg-[#e07615] px-5 text-xs font-bold text-white transition-colors">
                              <mat-icon class="!text-[16px] !w-4 !h-4">shopping_bag</mat-icon>
                              <span>Buy Now</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    }
                  </div>
                }
              </section>

              <!-- 4. Organic Certified (5-Col Desktop / 2-Col Mobile + Dots) -->
              <section class="space-y-3.5">
                <div class="flex items-center justify-between border-b border-slate-200/80 pb-2">
                  <h2 class="text-sm sm:text-base font-extrabold text-[#111827]">Organic Certified</h2>
                  <button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1 rounded-[4px] bg-[#F48721] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#e07615]">
                    <span>View All</span>
                    <mat-icon class="!text-[13px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                  </button>
                </div>
                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5'">
                  @for (p of (isMobileView() ? products().slice(0, 2) : products().slice(0, 5)); track p.id) {
                    <app-sentrix-product-card
                      [product]="p"
                      [variant]="'amar-bazar'"
                      [mobileView]="isMobileView()"
                      [currency]="currency()"
                      [primaryColor]="'#F48721'"
                      [darkMode]="false"
                      [isBn]="isBn()"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                    />
                  }
                </div>
                @if (isMobileView()) {
                  <div class="flex items-center justify-center gap-1.5 pt-1">
                    <span class="h-1.5 w-4 rounded-full bg-[#F48721]"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                  </div>
                }
              </section>

              <!-- 5. Exclusive Combo Deals (Warm Peach Container) -->
              <section class="rounded-[10px] border border-orange-200/60 bg-[#FFF3EB] p-3.5 sm:p-5 space-y-4">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="flex h-6 w-6 items-center justify-center rounded bg-[#F48721] text-white">
                      <mat-icon class="!text-[15px] !w-4 !h-4">local_offer</mat-icon>
                    </span>
                    <h2 class="text-sm sm:text-base font-extrabold text-[#111827]">Exclusive Combo Deals</h2>
                  </div>
                  <button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1 rounded-[4px] bg-[#F48721] px-2.5 sm:px-3 py-1 text-[11px] font-bold text-white hover:bg-[#e07615]">
                    <span>View All Combos</span>
                    <mat-icon class="!text-[13px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                  </button>
                </div>
                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5'">
                  @for (p of (isMobileView() ? products().slice(5, 7) : products().slice(5, 10)); track p.id) {
                    <article class="group relative flex flex-col rounded-[7px] border border-orange-100 bg-white p-2.5 sm:p-3 transition-shadow hover:shadow-md">
                      <span class="absolute top-2.5 right-2.5 z-10 rounded bg-[#F48721] px-2 py-0.5 text-[10px] font-bold text-white">
                        Save ৳{{ p.regularPrice > p.salePrice ? (p.regularPrice - p.salePrice) : 100 }}
                      </span>
                      <button type="button" (click)="openProductDetail(p)" class="aspect-square w-full overflow-hidden rounded-[6px] bg-white p-2 flex items-center justify-center">
                        <img [src]="p.desktopImage" [alt]="p.name" class="h-full w-full object-contain group-hover:scale-105 transition-transform" referrerpolicy="no-referrer" />
                      </button>
                      <button type="button" (click)="openProductDetail(p)" class="mt-2 text-left text-[12.5px] font-semibold text-[#111827] hover:text-[#F48721] line-clamp-2 min-h-[2.45em]">
                        {{ p.name }}
                      </button>
                      <div class="mt-1 flex items-baseline gap-1.5 tabular-nums">
                        <span class="text-[14px] font-extrabold text-[#F48721]">{{ (p.salePrice > 0 ? p.salePrice : p.regularPrice) | number:'1.0-0' }}{{ currency() }}</span>
                        @if (p.regularPrice > p.salePrice) {
                          <span class="text-[11px] text-slate-400 line-through">{{ p.regularPrice | number:'1.0-0' }}{{ currency() }}</span>
                        }
                      </div>
                      <button type="button" (click)="handleBuyNow(p)" class="mt-auto pt-2.5 w-full">
                        <span class="inline-flex h-8 w-full items-center justify-center rounded-[5px] bg-[#F48721] hover:bg-[#e07615] text-[11px] font-bold text-white transition-colors">
                          Order Combo
                        </span>
                      </button>
                    </article>
                  }
                </div>
                @if (isMobileView()) {
                  <div class="flex items-center justify-center gap-1.5 pt-1">
                    <span class="h-1.5 w-4 rounded-full bg-[#F48721]"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-orange-200"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-orange-200"></span>
                  </div>
                }
              </section>

              <!-- 6. Full-Width Mid Promo Banner -->
              <section>
                <button type="button" (click)="openCatalog()" class="w-full overflow-hidden rounded-[8px] border border-slate-200/80 bg-white h-[140px] sm:h-[210px] block focus:outline-none">
                  <img
                    src="https://amarbazar.borbila.net/wp-content/uploads/2026/09/677777777.jpg"
                    alt="Amar Bazar Organic Banner"
                    class="h-full w-full object-cover"
                    referrerpolicy="no-referrer"
                  />
                </button>
              </section>

              <!-- 7. Cooking Essentials (5-Col Desktop / 2-Col Mobile + Dots) -->
              <section class="space-y-3.5">
                <div class="flex items-center justify-between border-b border-slate-200/80 pb-2">
                  <h2 class="text-sm sm:text-base font-extrabold text-[#111827]">Cooking Essentials</h2>
                  <button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1 rounded-[4px] bg-[#F48721] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#e07615]">
                    <span>View All</span>
                    <mat-icon class="!text-[13px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                  </button>
                </div>
                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5'">
                  @for (p of (isMobileView() ? products().slice(2, 4) : products().slice(2, 7)); track p.id) {
                    <app-sentrix-product-card
                      [product]="p"
                      [variant]="'amar-bazar'"
                      [mobileView]="isMobileView()"
                      [currency]="currency()"
                      [primaryColor]="'#F48721'"
                      [darkMode]="false"
                      [isBn]="isBn()"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                    />
                  }
                </div>
                @if (isMobileView()) {
                  <div class="flex items-center justify-center gap-1.5 pt-1">
                    <span class="h-1.5 w-4 rounded-full bg-[#F48721]"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                  </div>
                }
              </section>

              <!-- 8. Recent products (5-Col x 2-Row Grid + LOAD MORE) -->
              <section class="space-y-4">
                <div class="flex items-center justify-between border-b border-slate-200/80 pb-2">
                  <h2 class="text-sm sm:text-base font-extrabold text-[#111827]">Recent products</h2>
                  <button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1 rounded-[4px] bg-[#F48721] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#e07615]">
                    <span>View All</span>
                    <mat-icon class="!text-[13px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                  </button>
                </div>
                <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                  @for (p of products().slice(0, amarBazarRecentLimit()); track p.id) {
                    <app-sentrix-product-card
                      [product]="p"
                      [variant]="'amar-bazar'"
                      [currency]="currency()"
                      [primaryColor]="'#F48721'"
                      [darkMode]="false"
                      [isBn]="isBn()"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                    />
                  }
                </div>
                <div class="flex justify-center pt-1">
                  <button
                    type="button"
                    (click)="openCatalog()"
                    class="rounded-full border border-slate-400 bg-white px-7 py-1.5 text-xs font-bold uppercase tracking-wide text-[#111827] hover:border-[#F48721] hover:text-[#F48721] transition-colors"
                  >
                    LOAD MORE
                  </button>
                </div>
              </section>

              <!-- 9. Customer Reviews (3-Column Desktop / 1-Card Mobile Carousel) -->
              <section class="space-y-3 pt-2">
                <div class="relative">
                  <div [class]="isMobileView() ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 md:grid-cols-3 gap-4'">
                    @for (rev of (isMobileView() ? [
                      { name: 'Tasnim Rahman', role: 'Dhaka', text: 'সুক্কারি খেজুর ও মধু একদম খাঁটি ও ফ্রেশ ছিল। প্যাকেজিং এবং ডেলিভারি খুব দ্রুত হয়েছে।' }
                    ] : [
                      { name: 'Tasnim Rahman', role: 'Dhaka', text: 'সুক্কারি খেজুর ও মধু একদম খাঁটি ও ফ্রেশ ছিল। প্যাকেজিং এবং ডেলিভারি খুব দ্রুত হয়েছে।' },
                      { name: 'Mahmudul Hasan', role: 'Chattogram', text: 'অর্গানিক লাল চাল ও মসলা নিয়মিত নিচ্ছি। মান খুবই ভালো এবং দামও সাধ্যের মধ্যে।' },
                      { name: 'Nusrat Jahan', role: 'Sylhet', text: 'সরিষার তেল ও ঘি-এর ঘ্রাণ ও মান অসাধারণ। পরিবারের সবার জন্য নিরাপদ খাবার।' }
                    ]); track rev.name) {
                      <div class="rounded-[8px] border border-slate-200/80 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-0.5 text-[#F48721] text-sm">★★★★★</div>
                          <span class="text-2xl font-serif leading-none text-[#F48721]/60">&rdquo;</span>
                        </div>
                        <p class="text-xs leading-relaxed text-slate-600">{{ rev.text }}</p>
                        <div class="flex items-center gap-2.5 pt-1">
                          <span class="flex h-8 w-8 items-center justify-center rounded-full bg-[#F48721]/15 text-xs font-extrabold text-[#F48721]">
                            {{ rev.name[0] }}
                          </span>
                          <div>
                            <p class="text-xs font-bold text-[#111827]">{{ rev.name }}</p>
                            <p class="text-[10px] text-slate-400">{{ rev.role }}</p>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                </div>
                @if (isMobileView()) {
                  <div class="flex items-center justify-center gap-1.5">
                    <span class="h-1.5 w-4 rounded-full bg-[#F48721]"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
                  </div>
                }
              </section>
            </div>
          } @else {
          <!-- ======================================================== -->
          <!-- PAGE 1: SENTRIX COMMERCE HOMEPAGE (DESKTOP REF 1 + MOBILE REF 2) -->
          <!-- ======================================================== -->
          <div [class]="isMobileView() ? 'py-2.5 space-y-5' : 'py-5 space-y-9'">
            @for (secId of orderedHomeSections(); track secId) {
              @switch (secId) {
                <!-- ==================== 1. HERO BENTO ==================== -->
                @case ('hero') {
                  @if (cfg().sections.hero.visible && isVisibleOnCurrentDevice('hero')) {
                    <section
                      class="builder-section-frame"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'hero'"
                      data-builder-section="hero"
                      data-builder-label="Hero"
                      tabindex="0"
                      (click)="onPreviewSectionClick('hero', $event)"
                      (keydown.enter)="onPreviewSectionClick('hero', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'hero') {
                        <app-sentrix-canvas-section-bar
                          label="Hero"
                          [reorderable]="true"
                          [deviceScope]="sectionDeviceScope('hero')"
                          (action)="emitSectionQuickAction('hero', $event)"
                        />
                      }

                      @if (isAmarBazar()) {
                        <!-- Amar Bazar Full-Width 3-Slide Organic Grocery Hero Carousel -->
                        <div class="relative overflow-hidden rounded-[8px] border border-amber-100 bg-[#FBF9F5] aspect-[1896/829] md:aspect-auto md:min-h-[340px] lg:min-h-[380px]">
                          <div
                            class="flex h-full w-full transition-transform duration-500 ease-out"
                            [style.transform]="'translateX(-' + (amarBazarHeroIndex() * 100) + '%)'"
                          >
                            @for (slide of amarBazarHeroSlides; track slide.url) {
                              <button
                                type="button"
                                (click)="openCatalog()"
                                class="w-full h-full shrink-0 focus:outline-none"
                              >
                                <img
                                  [src]="slide.url"
                                  [alt]="slide.alt"
                                  class="h-full w-full object-cover"
                                  referrerpolicy="no-referrer"
                                />
                              </button>
                            }
                          </div>
                          <div class="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                            @for (slide of amarBazarHeroSlides; track slide.url; let i = $index) {
                              <button
                                type="button"
                                (click)="amarBazarHeroIndex.set(i)"
                                [attr.aria-label]="'Slide ' + (i + 1)"
                                class="h-1.5 rounded-full transition-all"
                                [class]="amarBazarHeroIndex() === i ? 'w-5 bg-[#F48721]' : 'w-2 bg-white/70 hover:bg-white'"
                              ></button>
                            }
                          </div>
                        </div>
                      } @else if (isNexora()) {
                        <!-- Nexora Mart Split Hero (Full 16:7 Slider on Mobile without Side Banner; 70% / 30% Split on Desktop) -->
                        <div [class]="isMobileView() ? 'grid grid-cols-1' : 'grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch'">
                          <div
                            [class]="
                              isMobileView()
                                ? 'relative overflow-hidden rounded-[12px] border border-orange-100 bg-[#FFF4EC] w-full aspect-[1896/829]'
                                : 'md:col-span-8 relative overflow-hidden rounded-[8px] border border-orange-100 bg-[#FFF4EC] aspect-[1896/829] md:aspect-auto md:min-h-[340px] lg:min-h-[380px]'
                            "
                          >
                            <div
                              class="flex h-full w-full transition-transform duration-500 ease-out"
                              [style.transform]="'translateX(-' + (nexoraHeroIndex() * 100) + '%)'"
                            >
                              @for (slide of nexoraHeroSlides; track slide.url) {
                                <button
                                  type="button"
                                  (click)="navigateTarget(cfg().sections.hero.content.buttonTarget)"
                                  [class]="isMobileView() ? 'w-full shrink-0 aspect-[1896/829] focus:outline-none' : 'w-full shrink-0 aspect-[1896/829] md:aspect-auto md:h-full focus:outline-none'"
                                >
                                  <img
                                    [src]="slide.url"
                                    [alt]="slide.alt"
                                    class="block h-full w-full object-cover"
                                    referrerpolicy="no-referrer"
                                  />
                                </button>
                              }
                            </div>
                            <!-- Slider Dot Indicators -->
                            <div class="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                              @for (slide of nexoraHeroSlides; track slide.url; let i = $index) {
                                <button
                                  type="button"
                                  (click)="nexoraHeroIndex.set(i)"
                                  [attr.aria-label]="'Slide ' + (i + 1)"
                                  class="h-1.5 rounded-full transition-all"
                                  [class]="nexoraHeroIndex() === i ? 'w-5 bg-white shadow-xs' : 'w-2 bg-white/55 hover:bg-white/80'"
                                ></button>
                              }
                            </div>
                          </div>

                          @if (!isMobileView()) {
                            <button
                              type="button"
                              (click)="openCatalog()"
                              class="hidden md:block md:col-span-4 relative overflow-hidden rounded-[8px] border border-slate-200/80 bg-white md:min-h-[340px] lg:min-h-[380px] text-left group focus:outline-none"
                            >
                              <img
                                src="https://kafelashop.borbila.net/wp-content/uploads/2026/11/Tech-Forward-Earbuds-Banner.png"
                                alt="Tech-Forward"
                                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
                                referrerpolicy="no-referrer"
                              />
                            </button>
                          }
                        </div>
                      } @else {
                      <div
                        class="grid gap-3.5 items-stretch"
                        [class]="isMobileView() ? 'grid-cols-1' : 'grid-cols-12'"
                      >
                        <!-- Main Hero Banner -->
                        <div
                          [class]="
                            isMobileView()
                              ? 'col-span-1'
                              : cfg().sections.hero.content.showSideBanners
                                ? 'col-span-12 lg:col-span-8'
                                : 'col-span-12'
                          "
                          class="relative overflow-hidden rounded-2xl flex items-center shadow-sm"
                          [style.min-height.px]="isMobileView() ? (cfg().sections.hero.advanced.mobileSectionHeight || 215) : (cfg().sections.hero.advanced.sectionHeight || 390)"
                        >
                          <img
                            [src]="resolvedHeroImage()"
                            [alt]="cfg().sections.hero.content.title"
                            fetchpriority="high"
                            decoding="async"
                            class="absolute inset-0 h-full w-full object-cover"
                            [style.object-position]="resolvedHeroObjectPosition()"
                            referrerpolicy="no-referrer"
                          />
                          <div
                            class="absolute inset-0"
                            [style.background-color]="cfg().sections.hero.style.overlayColor"
                            [style.opacity]="cfg().sections.hero.style.overlayOpacity / 100"
                          ></div>
                          <div class="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent"></div>

                          <div
                            class="relative z-10 w-full"
                            [class]="
                              (isMobileView() ? 'p-4 pb-8 space-y-2.5 max-w-[76%]' : 'p-8 sm:p-10 pb-11 space-y-4') +
                              ' ' +
                              (cfg().sections.hero.style.contentAlign === 'center'
                                ? 'text-center mx-auto flex flex-col items-center'
                                : cfg().sections.hero.style.contentAlign === 'right'
                                  ? 'text-right ml-auto flex flex-col items-end'
                                  : 'text-left')
                            "
                            [class.max-w-md]="!isMobileView() && cfg().sections.hero.style.textWidth === 'narrow'"
                            [class.max-w-lg]="!isMobileView() && cfg().sections.hero.style.textWidth === 'standard'"
                          >
                            @if (cfg().sections.hero.content.showBadge && cfg().sections.hero.content.badgeText) {
                              <span
                                class="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-xs"
                                [style.background-color]="cfg().sections.hero.style.badgeColor || primaryColor()"
                              >
                                <mat-icon class="!text-[13px] !w-3.5 !h-3.5">local_fire_department</mat-icon>
                                <span>{{ cfg().sections.hero.content.badgeText }}</span>
                              </span>
                            }

                            <h1
                              class="font-extrabold tracking-tight leading-[1.1] text-balance"
                              [style.color]="cfg().sections.hero.style.titleColor"
                              [style.font-size.px]="isMobileView() ? (cfg().sections.hero.style.mobileTitleSize || 23) : cfg().sections.hero.style.titleSize"
                              [style.text-shadow]="cfg().sections.hero.style.textShadow ? '0 2px 14px rgba(0,0,0,0.45)' : 'none'"
                            >
                              {{ cfg().sections.hero.content.title }}
                            </h1>

                            <p
                              class="leading-relaxed"
                              [class]="isMobileView() ? 'text-[11px] line-clamp-2' : 'text-xs sm:text-sm max-w-md'"
                              [style.color]="cfg().sections.hero.style.subtitleColor"
                            >
                              {{ cfg().sections.hero.content.subtitle }}
                            </p>

                            <div class="pt-0.5">
                              <button
                                type="button"
                                (click)="navigateTarget(cfg().sections.hero.content.buttonTarget)"
                                class="inline-flex items-center gap-1.5 rounded-xl font-bold text-white shadow-md transition-transform hover:scale-[1.02]"
                                [class]="isMobileView() ? 'px-4 py-1.5 text-[11.5px]' : 'px-6 py-2.5 text-xs sm:text-sm'"
                                [style.background-color]="heroButtonColor()"
                              >
                                @if (!isMobileView()) {
                                  <mat-icon class="!text-[17px] !w-4 !h-4">shopping_cart</mat-icon>
                                }
                                <span>{{ cfg().sections.hero.content.buttonText || (isBn() ? 'শপিং করুন' : 'Shop Now') }}</span>
                                @if (isMobileView()) {
                                  <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                                }
                              </button>
                            </div>
                          </div>

                          <!-- Carousel Pagination Dots -->
                          <div class="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                            <span class="h-1.5 w-5 rounded-full" [style.background-color]="primaryColor()"></span>
                            <span class="h-1.5 w-1.5 rounded-full bg-white/60"></span>
                            <span class="h-1.5 w-1.5 rounded-full bg-white/40"></span>
                          </div>
                        </div>

                        <!-- 2 Side Promo Banners -->
                        @if (cfg().sections.hero.content.showSideBanners && cfg().sections.hero.content.sideBanners.length > 0 && (!isMobileView() || cfg().sections.hero.content.showSideBannersOnMobile !== false)) {
                          <div
                            class="grid gap-3"
                            [class]="isMobileView() ? 'grid-cols-2' : 'col-span-12 lg:col-span-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-1'"
                          >
                            @for (sb of cfg().sections.hero.content.sideBanners.slice(0, 2); track sb.id) {
                              <button
                                type="button"
                                (click)="navigateTarget(sb.target)"
                                class="group relative overflow-hidden rounded-2xl border text-left flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                                [class]="
                                  (isMobileView() ? 'p-3 min-h-[118px]' : 'p-5 min-h-[185px]') +
                                  ' ' +
                                  (effectiveDarkMode() ? 'border-white/10' : 'border-slate-200/75')
                                "
                                [style.background-color]="effectiveDarkMode() ? '#171b26' : sb.bgTone"
                              >
                                <img
                                  [src]="sb.imageUrl"
                                  [alt]="sb.title"
                                  loading="lazy"
                                  decoding="async"
                                  class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  referrerpolicy="no-referrer"
                                />
                                <div
                                  class="absolute inset-0"
                                  [class]="effectiveDarkMode() ? 'bg-gradient-to-r from-[#0d1017]/92 via-[#0d1017]/72 to-transparent' : 'bg-gradient-to-r from-white/94 via-white/72 to-transparent'"
                                ></div>
                                <div class="relative z-10 space-y-1" [class]="isMobileView() ? 'max-w-[78%]' : 'max-w-[66%]'">
                                  <span
                                    class="inline-block font-extrabold uppercase tracking-wider"
                                    [class]="isMobileView() ? 'text-[8.5px]' : 'text-[10px]'"
                                    [style.color]="primaryColor()"
                                  >
                                    {{ sb.tag }}
                                  </span>
                                  <h3
                                    class="font-extrabold leading-tight"
                                    [class]="(isMobileView() ? 'text-[13px]' : 'text-lg') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                                  >
                                    {{ sb.title }}
                                  </h3>
                                  <p
                                    class="font-medium line-clamp-1"
                                    [class]="(isMobileView() ? 'text-[9.5px]' : 'text-xs') + ' ' + (effectiveDarkMode() ? 'text-slate-300' : 'text-slate-600')"
                                  >
                                    {{ sb.subtitle }}
                                  </p>
                                </div>
                                <div class="relative z-10 mt-2.5 flex flex-wrap items-center gap-1.5">
                                  <span
                                    class="rounded-lg font-extrabold text-white"
                                    [class]="isMobileView() ? 'px-2 py-0.5 text-[8.5px]' : 'px-2.5 py-0.5 text-[10px]'"
                                    [style.background-color]="primaryColor()"
                                  >
                                    {{ sb.discountBadge }}
                                  </span>
                                  <span
                                    class="inline-flex items-center gap-0.5 font-bold underline underline-offset-2"
                                    [class]="(isMobileView() ? 'text-[9.5px]' : 'text-xs') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                                  >
                                    <span>{{ sb.ctaLabel }}</span>
                                    <mat-icon class="!text-[12px] !w-3 !h-3">arrow_forward</mat-icon>
                                  </span>
                                </div>
                              </button>
                            }
                          </div>
                        }
                      </div>
                      }
                    </section>
                  }
                }

                <!-- ==================== 2. TRUST BADGES STRIP (MULTI-COLOR ICONS + SOFT BOTTOM SHADOW + MOBILE GPU MARQUEE) ==================== -->
                @case ('trustBadges') {
                  @if (cfg().sections.trustBadges.visible && isVisibleOnCurrentDevice('trustBadges') && cfg().sections.trustBadges.badges.length > 0) {
                    <section
                      class="builder-section-frame rounded-2xl border overflow-hidden"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'trustBadges'"
                      [class]="
                        (isMobileView() ? 'py-3' : 'px-3 py-3.5') +
                        ' ' +
                        (effectiveDarkMode()
                          ? 'border-white/10 bg-[#151821] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.55)]'
                          : 'border-slate-200/80 bg-white shadow-[0_10px_26px_-8px_rgba(15,23,42,0.10)]')
                      "
                      data-builder-section="trustBadges"
                      data-builder-label="Trust badges"
                      tabindex="0"
                      (click)="onPreviewSectionClick('trustBadges', $event)"
                      (keydown.enter)="onPreviewSectionClick('trustBadges', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'trustBadges') {
                        <app-sentrix-canvas-section-bar
                          label="Trust badges"
                          [reorderable]="true"
                          [deviceScope]="sectionDeviceScope('trustBadges')"
                          (action)="emitSectionQuickAction('trustBadges', $event)"
                        />
                      }

                      @if ((isNexora() || isAmarBazar()) && !isMobileView()) {
                        <!-- Nexora Mart / Amar Bazar 4-Column White Cards -->
                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 px-1">
                          @for (b of cfg().sections.trustBadges.badges.slice(0, 4); track b.id) {
                            <div class="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-white px-4 py-3">
                              <span
                                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white"
                                [class]="isAmarBazar() ? 'bg-[#F48721]' : 'bg-[#FF6900]'"
                              >
                                <mat-icon class="!text-[20px] !w-5 !h-5">{{ b.icon }}</mat-icon>
                              </span>
                              <div class="min-w-0">
                                <p class="text-[11px] font-extrabold uppercase tracking-wide text-[#111827] truncate">
                                  {{ b.title }}
                                </p>
                                <p class="text-[11px] text-slate-500 truncate">
                                  {{ b.subtitle }}
                                </p>
                              </div>
                            </div>
                          }
                        </div>
                      } @else if (isMobileView()) {
                        <!-- Mobile GPU Infinite Right-to-Left Auto-Marquee (No 3 bullet dots!) -->
                        <div class="overflow-hidden">
                          <div class="sentrix-auto-marquee items-center" style="--marquee-speed: 22s;">
                            @for (b of repeatedTrustBadges(); track $index; let idx = $index) {
                              @let palette = trustBadgePalette(idx % cfg().sections.trustBadges.badges.length);
                              <div
                                class="flex items-center gap-2 border-r px-3.5 shrink-0"
                                [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-200/80'"
                              >
                                <span
                                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                                  [style.background-color]="effectiveDarkMode() ? palette.darkBg : palette.lightBg"
                                  [style.color]="effectiveDarkMode() ? palette.darkFg : palette.lightFg"
                                >
                                  <mat-icon class="!text-[16px] !w-4 !h-4">{{ b.icon }}</mat-icon>
                                </span>
                                <div class="min-w-0">
                                  <p class="text-[11px] font-extrabold leading-tight whitespace-nowrap" [class]="effectiveDarkMode() ? 'text-slate-100' : 'text-slate-800'">
                                    {{ b.title }}
                                  </p>
                                  <p class="text-[9.5px] leading-tight whitespace-nowrap opacity-65">
                                    {{ b.subtitle }}
                                  </p>
                                </div>
                              </div>
                            }
                          </div>
                        </div>
                      } @else {
                        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x" [class]="effectiveDarkMode() ? 'divide-white/10' : 'divide-slate-200/75'">
                          @for (b of cfg().sections.trustBadges.badges; track b.id; let idx = $index) {
                            @let palette = trustBadgePalette(idx);
                            <div class="flex items-center justify-center gap-3 px-3 py-1.5">
                              <span
                                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                                [style.background-color]="effectiveDarkMode() ? palette.darkBg : palette.lightBg"
                                [style.color]="effectiveDarkMode() ? palette.darkFg : palette.lightFg"
                              >
                                <mat-icon class="!text-[19px] !w-5 !h-5">{{ b.icon }}</mat-icon>
                              </span>
                              <div class="min-w-0">
                                <p class="text-xs font-extrabold truncate" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                                  {{ b.title }}
                                </p>
                                <p class="text-[11px] truncate" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                                  {{ b.subtitle }}
                                </p>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </section>
                  }
                }

                <!-- ==================== 3. SHOP BY CATEGORIES (MOBILE AUTO-SLIDE WHEN > 4) ==================== -->
                @case ('categories') {
                  @if (cfg().sections.categories.visible && isVisibleOnCurrentDevice('categories') && displayCategories().length > 0) {
                    <section
                      class="builder-section-frame space-y-4"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'categories'"
                      data-builder-section="categories"
                      data-builder-label="Categories"
                      tabindex="0"
                      (click)="onPreviewSectionClick('categories', $event)"
                      (keydown.enter)="onPreviewSectionClick('categories', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'categories') {
                        <app-sentrix-canvas-section-bar
                          label="Categories"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('categories')"
                          (action)="emitSectionQuickAction('categories', $event)"
                        />
                      }
                      <div class="flex items-center justify-between gap-4">
                        <div>
                          <h2
                            class="font-extrabold tracking-tight"
                            [class]="(isMobileView() ? 'text-[16px]' : 'text-lg sm:text-xl') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                          >
                            {{ cfg().sections.sectionHeadings.categories.heading }}
                          </h2>
                          @if (cfg().sections.sectionHeadings.categories.subtitle) {
                            <p class="text-xs mt-0.5" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                              {{ cfg().sections.sectionHeadings.categories.subtitle }}
                            </p>
                          }
                        </div>
                        <button
                          type="button"
                          (click)="selectCategoryAndBrowse('ALL')"
                          class="inline-flex items-center gap-1 text-xs font-bold transition-colors hover:underline whitespace-nowrap"
                          [style.color]="primaryColor()"
                        >
                          <span>{{ cfg().sections.sectionHeadings.categories.linkLabel }}</span>
                          <mat-icon class="!text-[15px] !w-4 !h-4">{{ isMobileView() ? 'chevron_right' : 'arrow_forward' }}</mat-icon>
                        </button>
                      </div>

                      @if (isMobileView()) {
                        @if (displayCategories().length > 4) {
                          <!-- Mobile Smooth GPU Infinite Marquee when > 4 categories -->
                          <div class="overflow-hidden -mx-1 px-1">
                            <div class="sentrix-auto-marquee items-start gap-3" style="--marquee-speed: 24s;">
                              @for (cat of repeatedCategories(); track $index) {
                                <button
                                  type="button"
                                  (click)="selectCategoryAndBrowse(cat.id)"
                                  class="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center focus:outline-none"
                                >
                                  <span
                                    class="flex h-14 w-14 items-center justify-center rounded-full border p-1 shadow-2xs overflow-hidden transition-transform group-hover:scale-105"
                                    [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200/90 bg-white'"
                                  >
                                    @if (cat.imageUrl) {
                                      <img [src]="cat.imageUrl" [alt]="cat.name" loading="lazy" decoding="async" class="h-full w-full object-cover rounded-full" referrerpolicy="no-referrer" />
                                    } @else {
                                      <mat-icon class="!text-[22px] !w-6 !h-6" [style.color]="primaryColor()">category</mat-icon>
                                    }
                                  </span>
                                  <span class="text-[10.5px] font-semibold leading-tight line-clamp-1 w-full" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-700'">
                                    {{ cat.name }}
                                  </span>
                                </button>
                              }
                            </div>
                          </div>
                        } @else {
                          <!-- Static 5-Slot Row when <= 4 Categories -->
                          <div class="grid grid-cols-5 gap-2">
                            @for (cat of displayCategories(); track cat.id) {
                              <button
                                type="button"
                                (click)="selectCategoryAndBrowse(cat.id)"
                                class="group flex flex-col items-center gap-1.5 text-center focus:outline-none"
                              >
                                <span
                                  class="flex h-14 w-14 items-center justify-center rounded-full border p-1 shadow-2xs overflow-hidden transition-transform group-hover:scale-105"
                                  [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200/90 bg-white'"
                                >
                                  @if (cat.imageUrl) {
                                    <img [src]="cat.imageUrl" [alt]="cat.name" loading="lazy" decoding="async" class="h-full w-full object-cover rounded-full" referrerpolicy="no-referrer" />
                                  } @else {
                                    <mat-icon class="!text-[22px] !w-6 !h-6" [style.color]="primaryColor()">category</mat-icon>
                                  }
                                </span>
                                <span class="text-[10.5px] font-semibold leading-tight line-clamp-1" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-700'">
                                  {{ cat.name }}
                                </span>
                              </button>
                            }
                            <button
                              type="button"
                              (click)="selectCategoryAndBrowse('ALL')"
                              class="group flex flex-col items-center gap-1.5 text-center focus:outline-none"
                            >
                              <span
                                class="flex h-14 w-14 items-center justify-center rounded-full border p-1 shadow-2xs transition-transform group-hover:scale-105"
                                [style.background-color]="primarySoft()"
                                [class]="effectiveDarkMode() ? 'border-white/15' : 'border-black/[0.05]'"
                              >
                                <mat-icon class="!text-[24px] !w-6 !h-6" [style.color]="primaryColor()">grid_view</mat-icon>
                              </span>
                              <span class="text-[10.5px] font-semibold leading-tight" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-700'">
                                {{ isBn() ? 'আরও' : 'More' }}
                              </span>
                            </button>
                          </div>
                        }
                      } @else {
                        <!-- Desktop Circular Framed Rings -->
                        <div class="flex flex-wrap items-start gap-5 sm:gap-7">
                          @for (cat of displayCategories(); track cat.id) {
                            <button
                              type="button"
                              (click)="selectCategoryAndBrowse(cat.id)"
                              class="group flex w-[92px] sm:w-[104px] flex-col items-center gap-2.5 text-center focus:outline-none"
                            >
                              <span
                                class="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full border p-1.5 shadow-xs transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-md overflow-hidden"
                                [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] group-hover:border-white/30' : 'border-slate-200/90 bg-white'"
                              >
                                @if (cat.imageUrl) {
                                  <img [src]="cat.imageUrl" [alt]="cat.name" loading="lazy" decoding="async" class="h-full w-full object-cover rounded-full" referrerpolicy="no-referrer" />
                                } @else {
                                  <mat-icon class="!text-[30px] !w-8 !h-8" [style.color]="primaryColor()">category</mat-icon>
                                }
                              </span>
                              <span
                                class="text-xs font-bold leading-tight line-clamp-2"
                                [class]="effectiveDarkMode() ? 'text-slate-200 group-hover:text-white' : 'text-slate-800 group-hover:text-slate-950'"
                              >
                                {{ cat.name }}
                              </span>
                            </button>
                          }
                        </div>
                      }
                    </section>
                  }
                }

                <!-- ==================== 4. FLASH SALE (ISOLATED SENTRIX COUNTDOWN COMPONENT) ==================== -->
                @case ('flashSale') {
                  @if (cfg().sections.flashSale.visible && isVisibleOnCurrentDevice('flashSale')) {
                    <section
                      id="flash-sale"
                      class="builder-section-frame space-y-7"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'flashSale'"
                      data-builder-section="flashSale"
                      data-builder-label="Flash sale"
                      tabindex="0"
                      (click)="onPreviewSectionClick('flashSale', $event)"
                      (keydown.enter)="onPreviewSectionClick('flashSale', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'flashSale') {
                        <app-sentrix-canvas-section-bar
                          label="Flash sale"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('flashSale')"
                          (action)="emitSectionQuickAction('flashSale', $event)"
                        />
                      }

                      @if (isMobileView()) {
                        <div
                          class="relative overflow-hidden rounded-2xl px-4 py-4 text-white shadow-md"
                          [style.background]="'linear-gradient(115deg, ' + primaryColor() + ' 0%, ' + flashBannerDeepColor() + ' 55%, ' + primaryColor() + ' 100%)'"
                        >
                          <div class="relative z-10 flex items-center justify-between gap-3">
                            <div class="min-w-0 space-y-1">
                              <h2 class="inline-flex items-center gap-1 text-lg font-black tracking-tight leading-none">
                                <mat-icon class="!text-[19px] !w-5 !h-5 text-amber-300">bolt</mat-icon>
                                <span>{{ cfg().sections.flashSale.bannerTitle }}</span>
                              </h2>
                              <p class="text-[10.5px] text-white/90 line-clamp-1">
                                {{ cfg().sections.flashSale.bannerSubtitle }}
                              </p>
                            </div>

                            <app-sentrix-countdown
                              [endTime]="cfg().sections.flashSale.endTime"
                              [primaryColor]="primaryColor()"
                              [isBn]="isBn()"
                              variant="mobile_banner"
                            />
                          </div>

                          <div class="relative z-10 mt-3 flex justify-center">
                            <button
                              type="button"
                              (click)="openCatalogOnSale()"
                              class="inline-flex items-center gap-1 rounded-xl bg-white px-5 py-1.5 text-xs font-extrabold shadow-sm transition-transform hover:scale-[1.02]"
                              [style.color]="primaryColor()"
                            >
                              <span>{{ cfg().sections.flashSale.cardCtaLabel || (isBn() ? 'শপিং করুন' : 'Shop Now') }}</span>
                              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">arrow_forward</mat-icon>
                            </button>
                          </div>
                        </div>
                      } @else {
                        @if (cfg().sections.flashSale.showTopBanner) {
                          <div
                            class="relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-9 text-center text-white shadow-md"
                            [style.background]="'linear-gradient(110deg, ' + primaryColor() + ' 0%, ' + flashBannerDeepColor() + ' 55%, ' + primaryColor() + ' 100%)'"
                          >
                            <div class="relative z-10 mx-auto max-w-2xl space-y-2.5">
                              <h2 class="text-2xl sm:text-4xl font-black tracking-tight">
                                {{ cfg().sections.flashSale.bannerTitle }}
                              </h2>
                              <p class="text-xs sm:text-sm text-white/90">
                                {{ cfg().sections.flashSale.bannerSubtitle }}
                              </p>

                              <app-sentrix-countdown
                                [endTime]="cfg().sections.flashSale.endTime"
                                [primaryColor]="primaryColor()"
                                [isBn]="isBn()"
                                variant="desktop_banner"
                              />
                            </div>
                          </div>
                        }

                        @if (flashSaleProducts().length > 0) {
                          <div class="space-y-4">
                            <div class="flex items-center justify-between">
                              <h2 class="text-lg sm:text-xl font-extrabold tracking-tight" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                                {{ isBn() ? 'ফ্ল্যাশ সেল' : 'Flash Sale' }}
                              </h2>
                              <button
                                type="button"
                                (click)="openCatalogOnSale()"
                                class="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                                [style.color]="primaryColor()"
                              >
                                <span>{{ isBn() ? 'সব দেখুন' : 'View All' }}</span>
                                <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                              </button>
                            </div>

                            <div class="grid gap-4 grid-cols-12 items-stretch">
                              <div class="col-span-12 lg:col-span-3 relative overflow-hidden rounded-2xl bg-[#14151a] p-5 text-white flex flex-col justify-between min-h-[340px]">
                                <img
                                  [src]="cfg().sections.flashSale.cardBackdropImage"
                                  alt="Flash Sale"
                                  loading="lazy"
                                  decoding="async"
                                  class="absolute inset-0 h-full w-full object-cover opacity-45"
                                  referrerpolicy="no-referrer"
                                />
                                <div class="absolute inset-0 bg-gradient-to-b from-black/75 via-black/55 to-black/88"></div>

                                <div class="relative z-10 space-y-3">
                                  <span class="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-[10.5px] font-bold text-slate-900 shadow-xs">
                                    <mat-icon class="!text-[13px] !w-3.5 !h-3.5" [style.color]="primaryColor()">bolt</mat-icon>
                                    <span>{{ cfg().sections.flashSale.cardBadge }}</span>
                                  </span>
                                  <h3 class="text-2xl font-black tracking-tight leading-none">
                                    {{ cfg().sections.flashSale.cardTitle }}
                                  </h3>
                                  <p class="text-xs leading-relaxed text-white/80">
                                    {{ cfg().sections.flashSale.cardDescription }}
                                  </p>
                                </div>

                                <div class="relative z-10 mt-5 space-y-3.5">
                                  <app-sentrix-countdown
                                    [endTime]="cfg().sections.flashSale.endTime"
                                    [primaryColor]="primaryColor()"
                                    [isBn]="isBn()"
                                    variant="desktop_card"
                                  />

                                  <button
                                    type="button"
                                    (click)="openCatalogOnSale()"
                                    class="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-95 shadow-sm"
                                    [style.background-color]="primaryColor()"
                                  >
                                    <span>{{ cfg().sections.flashSale.cardCtaLabel }}</span>
                                    <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                                  </button>
                                </div>
                              </div>

                              <div class="col-span-12 lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                @for (entry of flashSaleProducts().slice(0, 3); track entry.product.id) {
                                  <app-sentrix-product-card
                                    [product]="entry.product"
                                    [overridePrice]="entry.dealPrice"
                                    [currency]="currency()"
                                    [primaryColor]="primaryColor()"
                                    [darkMode]="effectiveDarkMode()"
                                    [isBn]="isBn()"
                                    [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                                    variant="flash"
                                    [ratingAvg]="ratingFor(entry.product.id).avg"
                                    [ratingCount]="ratingFor(entry.product.id).count"
                                    [soldCount]="soldCountFor(entry.product)"
                                    [wishlisted]="wishlistIds().has(entry.product.id)"
                                    (viewProduct)="openProductDetail($event)"
                                    (addToCart)="addProductToCart.emit($event)"
                                    (buyNow)="handleBuyNow($event)"
                                    (toggleWishlist)="toggleWishlist($event)"
                                  />
                                }
                              </div>
                            </div>
                          </div>
                        }
                      }
                    </section>
                  }
                }

                <!-- ==================== 5. FEATURED / POPULAR PRODUCTS ==================== -->
                @case ('featuredProducts') {
                  @if (cfg().sections.featuredProducts.visible && isVisibleOnCurrentDevice('featuredProducts') && featuredList().length > 0) {
                    <section
                      id="popular-products"
                      class="builder-section-frame space-y-4"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'featuredProducts'"
                      data-builder-section="featuredProducts"
                      data-builder-label="Featured products"
                      tabindex="0"
                      (click)="onPreviewSectionClick('featuredProducts', $event)"
                      (keydown.enter)="onPreviewSectionClick('featuredProducts', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'featuredProducts') {
                        <app-sentrix-canvas-section-bar
                          label="Featured products"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('featuredProducts')"
                          (action)="emitSectionQuickAction('featuredProducts', $event)"
                        />
                      }
                      @if (isNexora() || isAmarBazar()) {
                        <!-- Nexora Mart / Amar Bazar Signature Header Bar + Category Filter Pills -->
                        <div
                          [class]="
                            isMobileView()
                              ? 'flex flex-col gap-2 rounded-[7px] px-2.5 py-2 text-white shadow-xs'
                              : 'flex flex-col md:flex-row md:items-center md:justify-between gap-2 rounded-[7px] px-2.5 md:px-4 py-2 md:py-2.5 text-white shadow-xs'
                          "
                          [style.background-color]="isAmarBazar() ? '#041F1E' : '#FF6900'"
                        >
                          <h2 [class]="isMobileView() ? 'text-[15px] font-bold tracking-tight text-white leading-tight' : 'text-[15px] md:text-lg font-bold tracking-tight text-white leading-tight'">
                            {{ cfg().sections.sectionHeadings.featured.heading || 'Latest Products' }}
                          </h2>
                          <div
                            [class]="
                              isMobileView()
                                ? 'flex flex-nowrap items-center gap-1 w-full'
                                : 'flex flex-nowrap md:flex-wrap items-center gap-1 md:gap-1.5 w-full md:w-auto'
                            "
                          >
                            <button
                              type="button"
                              (click)="nexoraActiveCategory.set('all')"
                              [class]="
                                (isMobileView()
                                  ? 'flex-auto min-w-0 truncate rounded-[5px] px-1.5 py-1 text-[10px] text-center whitespace-nowrap transition-colors'
                                  : 'flex-auto md:flex-none min-w-0 truncate rounded-[5px] md:rounded-[6px] px-1.5 md:px-3 py-1 text-[10px] md:text-[11px] text-center whitespace-nowrap transition-colors') +
                                ' ' +
                                (nexoraActiveCategory() === 'all' ? 'bg-[#FEFAC5] text-black font-bold' : 'bg-white text-black font-semibold hover:bg-white/90')
                              "
                            >
                              {{ isBn() ? 'সব পণ্য' : 'All Products' }}
                            </button>
                            @for (cat of categories().slice(0, 3); track cat.id) {
                              <button
                                type="button"
                                (click)="nexoraActiveCategory.set(cat.id)"
                                [class]="
                                  (isMobileView()
                                    ? 'flex-auto min-w-0 truncate rounded-[5px] px-1.5 py-1 text-[10px] text-center whitespace-nowrap transition-colors'
                                    : 'flex-auto md:flex-none min-w-0 truncate rounded-[5px] md:rounded-[6px] px-1.5 md:px-3 py-1 text-[10px] md:text-[11px] text-center whitespace-nowrap transition-colors') +
                                  ' ' +
                                  (nexoraActiveCategory() === cat.id ? 'bg-[#FEFAC5] text-black font-bold' : 'bg-white text-black font-semibold hover:bg-white/90')
                                "
                              >
                                {{ cat.name }}
                              </button>
                            }
                          </div>
                        </div>

                        <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5'">
                          @for (p of (isMobileView() ? nexoraFilteredProducts().slice(0, 4) : nexoraFilteredProducts().slice(0, 10)); track p.id) {
                            <app-sentrix-product-card
                              [product]="p"
                              [variant]="'nexora'"
                              [mobileView]="isMobileView()"
                              [currency]="currency()"
                              [primaryColor]="primaryColor()"
                              [darkMode]="effectiveDarkMode()"
                              [isBn]="isBn()"
                              [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                              [ratingAvg]="ratingFor(p.id).avg"
                              [ratingCount]="ratingFor(p.id).count"
                              [soldCount]="soldCountFor(p)"
                              [wishlisted]="wishlistIds().has(p.id)"
                              (viewProduct)="openProductDetail($event)"
                              (addToCart)="addProductToCart.emit($event)"
                              (buyNow)="handleBuyNow($event)"
                              (toggleWishlist)="toggleWishlist($event)"
                            />
                          }
                        </div>

                        <div class="flex justify-center pt-2">
                          <button
                            type="button"
                            (click)="openCatalog()"
                            class="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                          >
                            <span>{{ cfg().sections.sectionHeadings.featured.linkLabel || 'Browse All Product' }}</span>
                            <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                          </button>
                        </div>
                      } @else {
                      <div class="flex items-center justify-between gap-4">
                        <div>
                          <h2
                            class="font-extrabold tracking-tight"
                            [class]="(isMobileView() ? 'text-[16px]' : 'text-lg sm:text-xl') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                          >
                            {{ cfg().sections.sectionHeadings.featured.heading }}
                          </h2>
                          @if (!isMobileView() && cfg().sections.sectionHeadings.featured.subtitle) {
                            <p class="text-xs mt-0.5" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                              {{ cfg().sections.sectionHeadings.featured.subtitle }}
                            </p>
                          }
                        </div>
                        <button
                          type="button"
                          (click)="openCatalog()"
                          class="inline-flex items-center gap-1 text-xs font-bold hover:underline whitespace-nowrap"
                          [style.color]="primaryColor()"
                        >
                          <span>{{ cfg().sections.sectionHeadings.featured.linkLabel }}</span>
                          <mat-icon class="!text-[15px] !w-4 !h-4">{{ isMobileView() ? 'chevron_right' : 'arrow_forward' }}</mat-icon>
                        </button>
                      </div>

                      <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : desktopProductGridClass()">
                        @for (p of isMobileView() ? featuredList().slice(0, 4) : featuredList(); track p.id) {
                          <app-sentrix-product-card
                            [product]="p"
                            [currency]="currency()"
                            [primaryColor]="primaryColor()"
                            [darkMode]="effectiveDarkMode()"
                            [isBn]="isBn()"
                            [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                            [showArrowOnBuy]="isMobileView()"
                            [ratingAvg]="ratingFor(p.id).avg"
                            [ratingCount]="ratingFor(p.id).count"
                            [soldCount]="soldCountFor(p)"
                            [wishlisted]="wishlistIds().has(p.id)"
                            (viewProduct)="openProductDetail($event)"
                            (addToCart)="addProductToCart.emit($event)"
                            (buyNow)="handleBuyNow($event)"
                            (toggleWishlist)="toggleWishlist($event)"
                          />
                        }
                      </div>
                      }
                    </section>
                  }
                }

                <!-- ==================== 6. BEST DEAL / SALE ==================== -->
                @case ('sale') {
                  @if (cfg().sections.sale.visible && isVisibleOnCurrentDevice('sale') && saleList().length > 0) {
                    <section
                      id="best-deal"
                      class="builder-section-frame space-y-4"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'sale'"
                      data-builder-section="sale"
                      data-builder-label="Best Deals"
                      tabindex="0"
                      (click)="onPreviewSectionClick('sale', $event)"
                      (keydown.enter)="onPreviewSectionClick('sale', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'sale') {
                        <app-sentrix-canvas-section-bar
                          label="Sale & Best Deal"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('sale')"
                          (action)="emitSectionQuickAction('sale', $event)"
                        />
                      }
                      <div class="flex items-center justify-between gap-4">
                        <h2
                          class="font-extrabold tracking-tight"
                          [class]="(isMobileView() ? 'text-[16px]' : 'text-lg sm:text-xl') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                        >
                          {{ cfg().sections.sectionHeadings.bestDeal.heading }}
                        </h2>
                        <button
                          type="button"
                          (click)="openCatalogOnSale()"
                          class="inline-flex items-center gap-1 text-xs font-bold hover:underline whitespace-nowrap"
                          [style.color]="primaryColor()"
                        >
                          <span>{{ cfg().sections.sectionHeadings.bestDeal.linkLabel }}</span>
                          <mat-icon class="!text-[15px] !w-4 !h-4">{{ isMobileView() ? 'chevron_right' : 'arrow_forward' }}</mat-icon>
                        </button>
                      </div>

                      <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : desktopProductGridClass()">
                        @for (p of isMobileView() ? saleList().slice(0, 4) : saleList(); track p.id) {
                          <app-sentrix-product-card
                            [product]="p"
                            [currency]="currency()"
                            [primaryColor]="primaryColor()"
                            [darkMode]="effectiveDarkMode()"
                            [isBn]="isBn()"
                            [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                            [showArrowOnBuy]="isMobileView()"
                            [ratingAvg]="ratingFor(p.id).avg"
                            [ratingCount]="ratingFor(p.id).count"
                            [soldCount]="soldCountFor(p)"
                            [wishlisted]="wishlistIds().has(p.id)"
                            (viewProduct)="openProductDetail($event)"
                            (addToCart)="addProductToCart.emit($event)"
                            (buyNow)="handleBuyNow($event)"
                            (toggleWishlist)="toggleWishlist($event)"
                          />
                        }
                      </div>
                    </section>
                  }
                }

                <!-- ==================== 7. DEAL OF THE DAY ==================== -->
                @case ('dealOfTheDay') {
                  @if (cfg().sections.dealOfTheDay.visible && isVisibleOnCurrentDevice('dealOfTheDay') && dealProduct(); as dp) {
                    <section
                      class="builder-section-frame rounded-3xl border p-5 sm:p-8"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'dealOfTheDay'"
                      [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'"
                      [style.background-image]="cfg().sections.dealOfTheDay.bgStyle === 'gradient'
                        ? 'linear-gradient(120deg, ' + primarySoft() + ' 0%, transparent 65%)'
                        : ''"
                      data-builder-section="dealOfTheDay"
                      data-builder-label="Deal of the Day"
                      tabindex="0"
                      (click)="onPreviewSectionClick('dealOfTheDay', $event)"
                      (keydown.enter)="onPreviewSectionClick('dealOfTheDay', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'dealOfTheDay') {
                        <app-sentrix-canvas-section-bar
                          label="Deal of the Day"
                          [reorderable]="true"
                          [deviceScope]="sectionDeviceScope('dealOfTheDay')"
                          (action)="emitSectionQuickAction('dealOfTheDay', $event)"
                        />
                      }
                      <div class="grid gap-6 md:grid-cols-12 items-center">
                        <div class="md:col-span-5 flex items-center justify-center rounded-2xl p-5" [class]="effectiveDarkMode() ? 'bg-white/[0.04]' : 'bg-slate-50'">
                          @if (dp.desktopImage) {
                            <img [src]="dp.desktopImage" [alt]="dp.name" loading="lazy" decoding="async" class="h-52 w-full object-cover rounded-xl" referrerpolicy="no-referrer" />
                          } @else {
                            <mat-icon class="!text-[64px] text-slate-400">local_offer</mat-icon>
                          }
                        </div>
                        <div class="md:col-span-7 space-y-3">
                          <span
                            class="inline-block rounded-lg px-3 py-1 text-[11px] font-extrabold text-white"
                            [style.background-color]="primaryColor()"
                          >
                            {{ cfg().sections.dealOfTheDay.badgeText }}
                          </span>
                          <h2 class="text-xl sm:text-3xl font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                            {{ cfg().sections.dealOfTheDay.title || dp.name }}
                          </h2>
                          <p class="text-xs sm:text-sm" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-600'">
                            {{ cfg().sections.dealOfTheDay.subtitle }}
                          </p>
                          <div class="flex items-baseline gap-3 pt-1 tabular-nums">
                            <span class="text-2xl font-black" [style.color]="primaryColor()">{{ currency() }}{{ dp.salePrice | number }}</span>
                            @if (dp.regularPrice > dp.salePrice) {
                              <span class="text-sm line-through opacity-55">{{ currency() }}{{ dp.regularPrice | number }}</span>
                            }
                          </div>
                          <div class="flex flex-wrap gap-3 pt-2">
                            <button
                              type="button"
                              (click)="handleBuyNow(dp)"
                              class="rounded-xl px-6 py-2.5 text-xs sm:text-sm font-bold text-white"
                              [style.background-color]="primaryColor()"
                            >
                              {{ isBn() ? 'এখনই কিনুন' : 'Buy Now' }}
                            </button>
                            <button
                              type="button"
                              (click)="openProductDetail(dp)"
                              class="rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-semibold"
                              [class]="effectiveDarkMode() ? 'border-white/15 text-slate-200' : 'border-slate-200 text-slate-700'"
                            >
                              {{ isBn() ? 'বিস্তারিত দেখুন' : 'View Details' }}
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>
                  }
                }

                <!-- ==================== 8. SHOP BY CATEGORY ROWS ==================== -->
                @case ('shopByCategory') {
                  @if (cfg().sections.shopByCategory.visible && isVisibleOnCurrentDevice('shopByCategory') && (isNexora() || isAmarBazar() ? displayCategories().length > 0 : shopByCategoryRows().length > 0)) {
                    <section
                      class="builder-section-frame space-y-7"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'shopByCategory'"
                      data-builder-section="shopByCategory"
                      data-builder-label="Shop by Category"
                      tabindex="0"
                      (click)="onPreviewSectionClick('shopByCategory', $event)"
                      (keydown.enter)="onPreviewSectionClick('shopByCategory', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'shopByCategory') {
                        <app-sentrix-canvas-section-bar
                          label="Shop by Category"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('shopByCategory')"
                          (action)="emitSectionQuickAction('shopByCategory', $event)"
                        />
                      }
                      @if (isAmarBazar()) {
                        <!-- Amar Bazar Featured Categories Grid -->
                        <div class="space-y-5 text-center">
                          <div>
                            <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-[#041F1E]">
                              {{ cfg().sections.sectionHeadings.categories.heading || 'Featured Categories' }}
                            </h2>
                            <p class="text-xs text-slate-500 mt-1">
                              {{ cfg().sections.sectionHeadings.categories.subtitle || 'Explore pure organic essentials by category' }}
                            </p>
                          </div>
                          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                            @for (cat of displayCategories().slice(0, 12); track cat.id) {
                              <button
                                type="button"
                                (click)="selectCategoryAndBrowse(cat.id)"
                                class="group flex flex-col items-center gap-2.5 rounded-[8px] border border-slate-200/80 bg-white p-3.5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#F48721] hover:shadow-md focus:outline-none"
                              >
                                <span class="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center overflow-hidden rounded-[8px] bg-[#FBF9F5] p-1.5">
                                  @if (cat.imageUrl) {
                                    <img [src]="cat.imageUrl" [alt]="cat.name" class="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" referrerpolicy="no-referrer" />
                                  } @else {
                                    <mat-icon class="!text-[28px] !w-7 !h-7 text-[#F48721]">eco</mat-icon>
                                  }
                                </span>
                                <span class="text-xs font-bold text-[#111827] group-hover:text-[#F48721] transition-colors line-clamp-1">
                                  {{ cat.name }}
                                </span>
                              </button>
                            }
                          </div>
                        </div>
                      } @else if (isNexora()) {
                        <!-- Nexora Mart Auto-Sliding Circular Category Carousel (3-up on Mobile, 7-up on Desktop) -->
                        <div
                          [class]="isMobileView() ? 'space-y-4 text-center' : 'space-y-6 text-center'"
                          (mouseenter)="nexoraCatPaused.set(true)"
                          (mouseleave)="nexoraCatPaused.set(false)"
                          (touchstart)="onNexoraCatTouchStart()"
                          (touchend)="onNexoraCatTouchEnd()"
                        >
                          <div>
                            <h2 [class]="isMobileView() ? 'text-[18px] font-extrabold uppercase tracking-tight text-[#111827]' : 'text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#111827]'">
                              {{ cfg().sections.sectionHeadings.categories.heading || 'SHOP BY CATEGORY' }}
                            </h2>
                            <p [class]="isMobileView() ? 'text-[11px] text-slate-500 mt-0.5' : 'text-xs text-slate-500 mt-1'">
                              {{ cfg().sections.sectionHeadings.categories.subtitle || 'Discover our wide range of product categories' }}
                            </p>
                          </div>

                          @if (isMobileView()) {
                            <div class="relative flex items-center">
                              @if (displayCategories().length > 3) {
                                <button
                                  type="button"
                                  (click)="nexoraPrevCat()"
                                  aria-label="Previous categories"
                                  class="flex absolute left-0 top-[44px] -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-slate-400/90 bg-white/95 text-slate-800 shadow-sm active:scale-95 hover:border-[#FF6900] hover:text-[#FF6900] transition-colors"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chevron_left</mat-icon>
                                </button>
                              }

                              <div class="w-full overflow-hidden">
                                @if (displayCategories().length <= 3) {
                                  <div class="grid grid-cols-3 gap-2">
                                    @for (cat of displayCategories(); track cat.id) {
                                      <button
                                        type="button"
                                        (click)="selectCategoryAndBrowse(cat.id)"
                                        class="group flex flex-col items-center gap-2 focus:outline-none"
                                      >
                                        <span class="flex h-[88px] w-[88px] max-w-full aspect-square items-center justify-center overflow-hidden rounded-full border border-slate-200/90 bg-[#F9F8F6] p-1.5 shadow-2xs transition-transform duration-300 group-hover:scale-105 group-hover:border-[#FF6900]">
                                          @if (cat.imageUrl) {
                                            <img
                                              [src]="cat.imageUrl"
                                              [alt]="cat.name"
                                              class="h-full w-full object-cover rounded-full"
                                              referrerpolicy="no-referrer"
                                            />
                                          } @else {
                                            <mat-icon class="!text-[26px] !w-[26px] !h-[26px] text-slate-400">category</mat-icon>
                                          }
                                        </span>
                                        <span class="text-[11px] font-semibold text-slate-800 group-hover:text-[#FF6900] transition-colors line-clamp-1 px-1">
                                          {{ cat.name }}
                                        </span>
                                      </button>
                                    }
                                  </div>
                                } @else {
                                  <div
                                    class="flex w-full ease-out"
                                    [class.transition-transform]="nexoraCatTransition()"
                                    [class.duration-500]="nexoraCatTransition()"
                                    [style.transform]="'translateX(-' + (nexoraCatMobileIndex() * 100 / 3) + '%)'"
                                  >
                                    @for (cat of nexoraMobileCategoryTrack(); track cat.id + '-' + $index) {
                                      <button
                                        type="button"
                                        (click)="selectCategoryAndBrowse(cat.id)"
                                        class="basis-1/3 w-1/3 shrink-0 px-1.5 group flex flex-col items-center gap-2 focus:outline-none"
                                      >
                                        <span class="flex h-[88px] w-[88px] max-w-full aspect-square items-center justify-center overflow-hidden rounded-full border border-slate-200/90 bg-[#F9F8F6] p-1.5 shadow-2xs transition-transform duration-300 group-hover:scale-105 group-hover:border-[#FF6900]">
                                          @if (cat.imageUrl) {
                                            <img
                                              [src]="cat.imageUrl"
                                              [alt]="cat.name"
                                              class="h-full w-full object-cover rounded-full"
                                              referrerpolicy="no-referrer"
                                            />
                                          } @else {
                                            <mat-icon class="!text-[26px] !w-[26px] !h-[26px] text-slate-400">category</mat-icon>
                                          }
                                        </span>
                                        <span class="text-[11px] font-semibold text-slate-800 group-hover:text-[#FF6900] transition-colors line-clamp-1 px-0.5">
                                          {{ cat.name }}
                                        </span>
                                      </button>
                                    }
                                  </div>
                                }
                              </div>

                              @if (displayCategories().length > 3) {
                                <button
                                  type="button"
                                  (click)="nexoraNextCat()"
                                  aria-label="Next categories"
                                  class="flex absolute right-0 top-[44px] -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-slate-400/90 bg-white/95 text-slate-800 shadow-sm active:scale-95 hover:border-[#FF6900] hover:text-[#FF6900] transition-colors"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chevron_right</mat-icon>
                                </button>
                              }
                            </div>
                          } @else {
                            <div class="relative flex items-center">
                              @if (displayCategories().length > 7) {
                                <button
                                  type="button"
                                  (click)="nexoraPrevCat()"
                                  aria-label="Previous categories"
                                  class="hidden md:flex absolute left-0 z-10 h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-[#FF6900] hover:text-[#FF6900] transition-colors"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chevron_left</mat-icon>
                                </button>
                              }

                              <div class="w-full grid grid-cols-3 md:grid-cols-7 gap-3 md:gap-5 px-1 md:px-10 max-md:[&>*:nth-child(n+4)]:hidden">
                                @for (cat of nexoraVisibleCategories(); track cat.id) {
                                  <button
                                    type="button"
                                    (click)="selectCategoryAndBrowse(cat.id)"
                                    class="group flex flex-col items-center gap-2.5 focus:outline-none"
                                  >
                                    <span class="flex h-[88px] w-[88px] md:h-28 md:w-28 items-center justify-center overflow-hidden rounded-full border border-slate-200/80 bg-[#F9F8F6] p-1.5 shadow-2xs transition-all duration-300 group-hover:scale-105 group-hover:border-[#FF6900] group-hover:shadow-md">
                                      @if (cat.imageUrl) {
                                        <img
                                          [src]="cat.imageUrl"
                                          [alt]="cat.name"
                                          class="h-full w-full object-cover rounded-full transition-transform duration-300 group-hover:scale-105"
                                          referrerpolicy="no-referrer"
                                        />
                                      } @else {
                                        <mat-icon class="!text-[28px] !w-7 !h-7 text-slate-400">category</mat-icon>
                                      }
                                    </span>
                                    <span class="text-[11px] md:text-xs font-semibold text-slate-800 group-hover:text-[#FF6900] transition-colors line-clamp-1">
                                      {{ cat.name }}
                                    </span>
                                  </button>
                                }
                              </div>

                              @if (displayCategories().length > 7) {
                                <button
                                  type="button"
                                  (click)="nexoraNextCat()"
                                  aria-label="Next categories"
                                  class="hidden md:flex absolute right-0 z-10 h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-[#FF6900] hover:text-[#FF6900] transition-colors"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chevron_right</mat-icon>
                                </button>
                              }
                            </div>
                          }
                        </div>
                      } @else {
                      @for (row of shopByCategoryRows(); track row.category.id) {
                        <div class="space-y-3.5">
                          <div class="flex items-center justify-between">
                            <h3 class="text-base sm:text-lg font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                              {{ row.category.name }}
                            </h3>
                            <button
                              type="button"
                              (click)="selectCategoryAndBrowse(row.category.id)"
                              class="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                              [style.color]="primaryColor()"
                            >
                              <span>{{ isBn() ? 'সব দেখুন' : 'View All' }}</span>
                              <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                            </button>
                          </div>
                          <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : desktopProductGridClass()">
                            @for (p of row.items; track p.id) {
                              <app-sentrix-product-card
                                [product]="p"
                                [currency]="currency()"
                                [primaryColor]="primaryColor()"
                                [darkMode]="effectiveDarkMode()"
                                [isBn]="isBn()"
                                [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                                [ratingAvg]="ratingFor(p.id).avg"
                                [ratingCount]="ratingFor(p.id).count"
                                [soldCount]="soldCountFor(p)"
                                [wishlisted]="wishlistIds().has(p.id)"
                                (viewProduct)="openProductDetail($event)"
                                (addToCart)="addProductToCart.emit($event)"
                                (buyNow)="handleBuyNow($event)"
                                (toggleWishlist)="toggleWishlist($event)"
                              />
                            }
                          </div>
                        </div>
                      }
                      }
                    </section>
                  }
                }

                <!-- ==================== 9. NEW ARRIVALS ==================== -->
                @case ('newArrivals') {
                  @if (cfg().sections.newArrivals.visible && isVisibleOnCurrentDevice('newArrivals') && newArrivalsList().length > 0) {
                    <section
                      id="new-arrivals"
                      class="builder-section-frame space-y-4"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'newArrivals'"
                      data-builder-section="newArrivals"
                      data-builder-label="New arrivals"
                      tabindex="0"
                      (click)="onPreviewSectionClick('newArrivals', $event)"
                      (keydown.enter)="onPreviewSectionClick('newArrivals', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'newArrivals') {
                        <app-sentrix-canvas-section-bar
                          label="New arrivals"
                          [reorderable]="true"
                          [offsetTop]="true"
                          [deviceScope]="sectionDeviceScope('newArrivals')"
                          (action)="emitSectionQuickAction('newArrivals', $event)"
                        />
                      }
                      @if (isAmarBazar()) {
                        <!-- Amar Bazar 2-Column Organic Promo Banners -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                          @for (b of amarBazarPromoBanners; track b.url) {
                            <button
                              type="button"
                              (click)="openCatalog()"
                              class="relative overflow-hidden rounded-[8px] border border-amber-200/60 bg-white min-h-[170px] sm:min-h-[210px] group focus:outline-none"
                            >
                              <img
                                [src]="b.url"
                                [alt]="b.alt"
                                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
                                referrerpolicy="no-referrer"
                              />
                            </button>
                          }
                        </div>
                      } @else if (isNexora()) {
                        <!-- Nexora Mart 2-Column Split Promo Banners -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <button
                            type="button"
                            (click)="openCatalog()"
                            class="relative overflow-hidden rounded-[8px] border border-orange-200/60 bg-[#FF6900] min-h-[190px] sm:min-h-[220px] group focus:outline-none"
                          >
                            <img
                              src="https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_50_31-PM-1.png"
                              alt="Tech-Forward"
                              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
                              referrerpolicy="no-referrer"
                            />
                          </button>

                          <button
                            type="button"
                            (click)="openCatalog()"
                            class="relative overflow-hidden rounded-[8px] border border-slate-200/80 bg-[#F7F8FC] min-h-[190px] sm:min-h-[220px] group focus:outline-none"
                          >
                            <img
                              src="https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_50_32-PM-2.png"
                              alt="New 3 in 1 Wireless Charger"
                              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
                              referrerpolicy="no-referrer"
                            />
                          </button>
                        </div>
                      } @else {
                      <div class="flex items-center justify-between">
                        <div>
                          <h2 class="text-base sm:text-xl font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                            {{ cfg().sections.sectionHeadings.newArrivals.heading }}
                          </h2>
                          @if (cfg().sections.sectionHeadings.newArrivals.subtitle) {
                            <p class="text-xs mt-0.5 opacity-70">{{ cfg().sections.sectionHeadings.newArrivals.subtitle }}</p>
                          }
                        </div>
                        <button
                          type="button"
                          (click)="openCatalog()"
                          class="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                          [style.color]="primaryColor()"
                        >
                          <span>{{ cfg().sections.sectionHeadings.newArrivals.linkLabel }}</span>
                          <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                        </button>
                      </div>
                      <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : desktopProductGridClass()">
                        @for (p of newArrivalsList(); track p.id) {
                          <app-sentrix-product-card
                            [product]="p"
                            [currency]="currency()"
                            [primaryColor]="primaryColor()"
                            [darkMode]="effectiveDarkMode()"
                            [isBn]="isBn()"
                            [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                            [ratingAvg]="ratingFor(p.id).avg"
                            [ratingCount]="ratingFor(p.id).count"
                            [soldCount]="soldCountFor(p)"
                            [wishlisted]="wishlistIds().has(p.id)"
                            (viewProduct)="openProductDetail($event)"
                            (addToCart)="addProductToCart.emit($event)"
                            (buyNow)="handleBuyNow($event)"
                            (toggleWishlist)="toggleWishlist($event)"
                          />
                        }
                      </div>
                      }
                    </section>
                  }
                }

                <!-- ==================== 10. PROMO BANNER ==================== -->
                @case ('promoBanner') {
                  @if (cfg().sections.promoBanner.visible && isVisibleOnCurrentDevice('promoBanner')) {
                    <section
                      class="builder-section-frame rounded-3xl p-6 sm:p-9 text-white"
                      [class.is-preview-clickable]="previewMode()"
                      [class.is-selected]="previewMode() && selectedSection() === 'promoBanner'"
                      [style.background]="'linear-gradient(120deg, ' + primaryColor() + ' 0%, ' + flashBannerDeepColor() + ' 100%)'"
                      data-builder-section="promoBanner"
                      data-builder-label="Promo banner"
                      tabindex="0"
                      (click)="onPreviewSectionClick('promoBanner', $event)"
                      (keydown.enter)="onPreviewSectionClick('promoBanner', $event)"
                    >
                      @if (previewMode() && selectedSection() === 'promoBanner') {
                        <app-sentrix-canvas-section-bar
                          label="Promo banner"
                          [reorderable]="true"
                          [deviceScope]="sectionDeviceScope('promoBanner')"
                          (action)="emitSectionQuickAction('promoBanner', $event)"
                        />
                      }
                      <div class="grid gap-6 lg:grid-cols-12 items-center">
                        <div class="lg:col-span-6 space-y-3">
                          <span class="text-xs font-semibold uppercase tracking-wider text-white/85">
                            {{ cfg().sections.promoBanner.tagline }}
                          </span>
                          <h2 class="text-2xl sm:text-3xl font-extrabold">{{ cfg().sections.promoBanner.title }}</h2>
                          <p class="text-xs sm:text-sm text-white/90">{{ cfg().sections.promoBanner.description }}</p>
                          <button
                            type="button"
                            (click)="navigateTarget(cfg().sections.promoBanner.buttonTarget)"
                            class="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-xs font-bold shadow-sm transition-transform hover:scale-[1.02]"
                            [style.color]="primaryColor()"
                          >
                            <span>{{ cfg().sections.promoBanner.buttonLabel }}</span>
                            <mat-icon class="!text-[15px] !w-4 !h-4">arrow_forward</mat-icon>
                          </button>
                        </div>
                        <div class="lg:col-span-6 grid grid-cols-2 gap-3">
                          @for (hl of cfg().sections.promoBanner.highlights.slice(0, 4); track hl.id) {
                            <div class="rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 p-4">
                              <p class="text-sm font-bold">{{ hl.title }}</p>
                              <p class="mt-0.5 text-[11px] text-white/85">{{ hl.subtitle }}</p>
                            </div>
                          }
                        </div>
                      </div>
                    </section>
                  }
                }
              }
            }

            <!-- ==================== FEATURED COLLECTIONS ==================== -->
            @if (!isNexora() && !isAmarBazar() && displayCategories().length > 0) {
              <section id="featured-collections" class="space-y-4">
                <div class="flex items-center justify-between">
                  <h2
                    class="font-extrabold tracking-tight"
                    [class]="(isMobileView() ? 'text-[16px]' : 'text-lg sm:text-xl') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                  >
                    {{ isBn() ? 'ফিচার্ড কালেকশন' : 'Featured Collections' }}
                  </h2>
                  <button
                    type="button"
                    (click)="selectCategoryAndBrowse('ALL')"
                    class="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                    [style.color]="primaryColor()"
                  >
                    <span>{{ isBn() ? 'সব দেখুন' : 'View All' }}</span>
                    <mat-icon class="!text-[15px] !w-4 !h-4">{{ isMobileView() ? 'chevron_right' : 'arrow_forward' }}</mat-icon>
                  </button>
                </div>

                @if (isMobileView()) {
                  <div class="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                    @for (cat of displayCategories().slice(0, 6); track cat.id; let idx = $index) {
                      <button
                        type="button"
                        (click)="selectCategoryAndBrowse(cat.id)"
                        class="flex min-w-[162px] shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-transform active:scale-[0.98]"
                        [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-black/[0.04]'"
                        [style.background-color]="effectiveDarkMode() ? '' : collectionChipBg(idx)"
                      >
                        <span
                          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border p-0.5 overflow-hidden bg-white"
                          [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117]' : 'border-white shadow-2xs'"
                        >
                          @if (cat.imageUrl) {
                            <img [src]="cat.imageUrl" [alt]="cat.name" loading="lazy" decoding="async" class="h-full w-full object-cover rounded-full" referrerpolicy="no-referrer" />
                          } @else {
                            <mat-icon class="!text-[20px] !w-5 !h-5" [style.color]="primaryColor()">auto_awesome</mat-icon>
                          }
                        </span>
                        <span class="min-w-0">
                          <span class="block text-xs font-extrabold leading-tight line-clamp-2" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                            {{ cat.name }}
                          </span>
                          <span class="block text-[10px] mt-0.5 tabular-nums" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                            {{ countInCategory(cat.id) || 7 }} {{ isBn() ? 'টি পণ্য' : 'Products' }}
                          </span>
                        </span>
                      </button>
                    }
                  </div>
                } @else {
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    @for (cat of displayCategories().slice(0, 6); track cat.id) {
                      <div
                        class="flex items-center gap-4 rounded-2xl border p-4 transition-all hover:-translate-y-0.5"
                        [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821] hover:border-white/20' : 'border-slate-200/80 bg-white shadow-2xs hover:shadow-md'"
                      >
                        <span
                          class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border p-1 overflow-hidden"
                          [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.05]' : 'border-slate-200 bg-slate-50'"
                        >
                          @if (cat.imageUrl) {
                            <img [src]="cat.imageUrl" [alt]="cat.name" loading="lazy" decoding="async" class="h-full w-full object-cover rounded-full" referrerpolicy="no-referrer" />
                          } @else {
                            <mat-icon class="!text-[26px] !w-7 !h-7" [style.color]="primaryColor()">auto_awesome</mat-icon>
                          }
                        </span>

                        <div class="min-w-0 flex-1 space-y-1">
                          <div class="flex items-center gap-1 text-[11px] font-bold text-amber-500 tabular-nums">
                            <mat-icon class="!text-[13px] !w-3.5 !h-3.5">star</mat-icon>
                            <span>4.9</span>
                          </div>
                          <h3 class="text-sm font-extrabold truncate" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                            {{ cat.name }}
                          </h3>
                          <p class="text-[11px] tabular-nums" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                            {{ countInCategory(cat.id) || 7 }} {{ isBn() ? 'টি পণ্য' : 'Products' }}
                          </p>
                          <button
                            type="button"
                            (click)="selectCategoryAndBrowse(cat.id)"
                            class="mt-1.5 inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-1 text-[11px] font-bold transition-colors hover:opacity-85"
                            [style.border-color]="primaryColor()"
                            [style.color]="primaryColor()"
                          >
                            <span>{{ isBn() ? 'কালেকশন দেখুন' : 'Explore' }}</span>
                            <mat-icon class="!text-[13px] !w-3.5 !h-3.5">arrow_forward</mat-icon>
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }
              </section>
            }

            @if (!isNexora() && !isAmarBazar()) {
            <!-- ==================== JUST FOR YOU (DESKTOP + MOBILE) ==================== -->
            <section class="space-y-4">
              <div class="flex items-center justify-between gap-4">
                <h2
                  class="font-extrabold tracking-tight"
                  [class]="(isMobileView() ? 'text-[16px]' : 'text-lg sm:text-xl') + ' ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                >
                  {{ cfg().sections.sectionHeadings.justForYou.heading }}
                </h2>
                <button
                  type="button"
                  (click)="openCatalog()"
                  class="inline-flex items-center gap-1 text-xs font-bold hover:underline whitespace-nowrap"
                  [style.color]="primaryColor()"
                >
                  <span>{{ isBn() ? 'সব দেখুন' : 'View All' }}</span>
                  <mat-icon class="!text-[15px] !w-4 !h-4">{{ isMobileView() ? 'chevron_right' : 'arrow_forward' }}</mat-icon>
                </button>
              </div>

              <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : desktopProductGridClass()">
                @for (p of justForYouList(); track p.id) {
                  <app-sentrix-product-card
                    [product]="p"
                    [currency]="currency()"
                    [primaryColor]="primaryColor()"
                    [darkMode]="effectiveDarkMode()"
                    [isBn]="isBn()"
                    [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                    [showArrowOnBuy]="isMobileView()"
                    [ratingAvg]="ratingFor(p.id).avg"
                    [ratingCount]="ratingFor(p.id).count"
                    [soldCount]="soldCountFor(p)"
                    [wishlisted]="wishlistIds().has(p.id)"
                    (viewProduct)="openProductDetail($event)"
                    (addToCart)="addProductToCart.emit($event)"
                    (buyNow)="handleBuyNow($event)"
                    (toggleWishlist)="toggleWishlist($event)"
                  />
                }
              </div>

              @if (products().length > justForYouLimit()) {
                <div class="flex justify-center pt-2">
                  <button
                    type="button"
                    (click)="justForYouLimit.set(justForYouLimit() + 12)"
                    class="rounded-full border px-8 py-2.5 text-xs sm:text-sm font-bold transition-colors"
                    [style.border-color]="primaryColor()"
                    [style.color]="primaryColor()"
                  >
                    {{ cfg().sections.sectionHeadings.justForYou.linkLabel || (isBn() ? 'আরও পণ্য দেখুন' : 'Load More Products') }}
                  </button>
                </div>
              }
            </section>
            }
            </div>
          }
        } @else if (activePage() === 'categories') {
          <!-- ======================================================== -->
          <!-- DEDICATED CATEGORIES PAGE (SHOP BY CATEGORY) -->
          <!-- ======================================================== -->
          <div [class]="isPanjabi() ? (isMobileView() ? 'w-full px-3.5' : 'mx-auto w-full max-w-[1260px] px-4 sm:px-6') : ''">
            <section class="py-10 sm:py-14 space-y-10">
              <div class="text-center space-y-2 max-w-2xl mx-auto">
                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight" [class]="effectiveDarkMode() ? 'text-white' : 'text-[#111827]'">
                  {{ isBn() ? 'ক্যাটাগরি অনুযায়ী শপিং' : 'Shop by Category' }}
                </h1>
                <p class="text-xs sm:text-sm text-slate-500">
                  {{ isBn() ? 'আপনার পছন্দের ক্যাটাগরি বেছে নিন এবং সেরা পণ্যগুলো দেখুন' : 'Explore our carefully curated categories and find exactly what you are looking for' }}
                </p>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6 sm:gap-8">
                @for (cat of displayCategories(); track cat.id) {
                  <button
                    type="button"
                    (click)="selectCategoryAndBrowse(cat.id)"
                    class="group flex flex-col items-center gap-3 focus:outline-none"
                  >
                    <span class="flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#F9F9F9] p-3 shadow-xs transition-all group-hover:-translate-y-1 group-hover:border-[#FF6900] group-hover:shadow-md">
                      @if (cat.imageUrl) {
                        <img [src]="cat.imageUrl" [alt]="cat.name" class="h-full w-full object-contain rounded-full" referrerpolicy="no-referrer" />
                      } @else {
                        <mat-icon class="!text-[34px] !w-9 !h-9 text-slate-400">category</mat-icon>
                      }
                    </span>
                    <span class="text-xs sm:text-[13px] font-semibold text-slate-800 group-hover:text-[#FF6900] transition-colors text-center">
                      {{ cat.name }}
                    </span>
                  </button>
                }
              </div>
            </section>
          </div>
        } @else if (activePage() === 'catalog') {
          @if (isPanjabi()) {
            @if (panjabiSubView() === 'offers') {
              <!-- ======== PANJABI OFFERS & DEALS VIEW ======== -->
              <div class="w-full bg-white pb-12">
                <div class="w-full bg-[#670528] text-white py-8 sm:py-11 px-4 text-center">
                  <h1 class="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.14em]">
                    OFFERS &amp; DEALS
                  </h1>
                  <p class="mt-2 text-xs sm:text-sm text-white/85 uppercase tracking-wider">
                    EXCLUSIVE SAVINGS ON EMBROIDERED, FORMAL &amp; FESTIVE PANJABI
                  </p>
                </div>

                <div class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10 space-y-6">
                  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <p class="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#111827]">
                      {{ panjabiOfferProducts().length }} DISCOUNTED ITEMS AVAILABLE
                    </p>
                    <button
                      type="button"
                      (click)="openCatalog()"
                      class="text-xs font-bold uppercase tracking-wider text-[#183D35] hover:text-[#C59B56] transition-colors"
                    >
                      VIEW ALL PRODUCTS →
                    </button>
                  </div>

                  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
                    @for (p of panjabiOfferProducts(); track p.id) {
                      <app-sentrix-product-card
                        [product]="p"
                        [variant]="'panjabi'"
                        [mobileView]="isMobileView()"
                        [currency]="currency()"
                        [primaryColor]="'#183D35'"
                        [darkMode]="false"
                        [isBn]="isBn()"
                        (viewProduct)="openProductDetail($event)"
                        (addToCart)="addProductToCart.emit($event)"
                        (buyNow)="handleBuyNow($event)"
                      />
                    }
                  </div>
                </div>
              </div>
            } @else if (panjabiSubView() === 'contact') {
              <!-- ======== PANJABI CONTACT US VIEW ======== -->
              <div class="w-full bg-white pb-14">
                <div class="w-full bg-[#183D35] text-white py-8 sm:py-11 px-4 text-center">
                  <h1 class="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.14em]">
                    CONTACT US
                  </h1>
                  <p class="mt-2 text-xs sm:text-sm text-white/80 uppercase tracking-wider">
                    CUSTOMER CARE, SIZING GUIDANCE &amp; SHOWROOM SUPPORT
                  </p>
                </div>

                <div class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
                  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                    <div class="lg:col-span-5 space-y-3.5">
                      <div class="flex items-start gap-3.5 rounded-[4px] border border-slate-200 bg-white p-4">
                        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#183D35] text-[#C59B56]">
                          <mat-icon class="!text-[20px] !w-5 !h-5">call</mat-icon>
                        </span>
                        <div class="min-w-0">
                          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Call Support</p>
                          <a
                            [href]="'tel:' + (cfg().sections.footer.contactPhone || cfg().sections.header.hotlineNumber || '01700-000000')"
                            class="mt-0.5 block text-base font-extrabold text-[#111827] hover:text-[#183D35] tabular-nums"
                          >
                            {{ cfg().sections.footer.contactPhone || cfg().sections.header.hotlineNumber || '01700-000000' }}
                          </a>
                          <p class="mt-0.5 text-xs text-slate-500">Order assistance &amp; sizing consultation</p>
                        </div>
                      </div>

                      <div class="flex items-start gap-3.5 rounded-[4px] border border-slate-200 bg-white p-4">
                        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#183D35] text-[#C59B56]">
                          <mat-icon class="!text-[20px] !w-5 !h-5">mail</mat-icon>
                        </span>
                        <div class="min-w-0">
                          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email Us</p>
                          <a
                            [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@example.com')"
                            class="mt-0.5 block text-base font-extrabold text-[#111827] hover:text-[#183D35] break-all"
                          >
                            {{ cfg().sections.footer.contactEmail || 'support@example.com' }}
                          </a>
                          <p class="mt-0.5 text-xs text-slate-500">Replies within 24 business hours</p>
                        </div>
                      </div>

                      <div class="flex items-start gap-3.5 rounded-[4px] border border-slate-200 bg-white p-4">
                        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#183D35] text-[#C59B56]">
                          <mat-icon class="!text-[20px] !w-5 !h-5">schedule</mat-icon>
                        </span>
                        <div class="min-w-0">
                          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Support Hours</p>
                          <p class="mt-0.5 text-base font-extrabold text-[#111827]">Daily 9:00 AM – 10:00 PM</p>
                          <p class="mt-0.5 text-xs text-slate-500">Open 7 days a week including Friday</p>
                        </div>
                      </div>

                      <div class="flex items-start gap-3.5 rounded-[4px] border border-slate-200 bg-white p-4">
                        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#183D35] text-[#C59B56]">
                          <mat-icon class="!text-[20px] !w-5 !h-5">location_on</mat-icon>
                        </span>
                        <div class="min-w-0">
                          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Office Location</p>
                          <p class="mt-0.5 text-base font-extrabold text-[#111827]">
                            Dhaka, Bangladesh
                          </p>
                          <p class="mt-0.5 text-xs text-slate-500">Nationwide Cash on Delivery available</p>
                        </div>
                      </div>
                    </div>

                    <div class="lg:col-span-7 flex flex-col rounded-[4px] border border-slate-200 bg-white overflow-hidden">
                      <div class="flex items-center justify-between border-b border-slate-200 bg-[#F8F8F6] px-5 py-3.5">
                        <div class="flex items-center gap-2">
                          <mat-icon class="!text-[18px] !w-4 !h-4 text-[#183D35]">storefront</mat-icon>
                          <span class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                            PANJABI FLAGSHIP HUB — DHAKA
                          </span>
                        </div>
                        <span class="rounded-[2px] bg-[#183D35] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C59B56]">
                          OPEN TODAY
                        </span>
                      </div>

                      <div class="relative flex-1 min-h-[280px] bg-[#EFECE5] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                        <div class="pointer-events-none absolute inset-0 opacity-25 bg-[radial-gradient(#183D35_1px,transparent_1px)] [background-size:20px_20px]"></div>
                        <div class="relative z-10 max-w-md space-y-3 rounded-[4px] border border-slate-200 bg-white/95 p-6 shadow-sm">
                          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#183D35] text-[#C59B56]">
                            <mat-icon class="!text-[24px] !w-6 !h-6">pin_drop</mat-icon>
                          </div>
                          <h2 class="text-base font-extrabold uppercase tracking-wider text-[#111827]">
                            Dhaka, Bangladesh
                          </h2>
                          <p class="text-xs text-slate-600 leading-relaxed">
                            Same-day dispatch across Dhaka Metro and 48–72h nationwide courier delivery with cash-on-delivery verification.
                          </p>
                          <div class="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                            <a
                              [href]="panjabiWhatsappUrl()"
                              target="_blank"
                              rel="noopener noreferrer"
                              class="inline-flex items-center gap-1.5 rounded-[3px] bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors"
                            >
                              <mat-icon class="!text-[16px] !w-4 !h-4">chat</mat-icon>
                              <span>WhatsApp Support</span>
                            </a>
                            <a
                              [href]="'tel:' + (cfg().sections.footer.contactPhone || cfg().sections.header.hotlineNumber || '01700-000000')"
                              class="inline-flex items-center gap-1.5 rounded-[3px] bg-[#183D35] hover:bg-[#122F29] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors"
                            >
                              <mat-icon class="!text-[16px] !w-4 !h-4">call</mat-icon>
                              <span>Call Now</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <!-- ======== PANJABI SHOP PAGE (GOLD BANNER + SIDEBAR FILTERS + 3-COL GRID) ======== -->
              <div class="w-full bg-white pb-12">
                <div class="w-full bg-[#C59B56] text-white py-8 sm:py-11 px-4 text-center">
                  <h1 class="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.14em]">
                    {{ panjabiShopBannerTitle() }}
                  </h1>
                  <p class="mt-1.5 text-[11px] font-semibold uppercase tracking-widest text-white/90">
                    HOME / SHOP
                  </p>
                </div>

                <div class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-6 sm:pt-9">
                  <!-- Mobile Filter Toggle -->
                  <div class="lg:hidden flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
                    <p class="text-xs font-bold uppercase tracking-wider text-[#111827]">
                      {{ panjabiShopFilteredProducts().length }} Products
                    </p>
                    <button
                      type="button"
                      (click)="panjabiMobileFilterOpen.set(!panjabiMobileFilterOpen())"
                      class="inline-flex items-center gap-1.5 rounded-[3px] border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111827]"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4 text-[#183D35]">tune</mat-icon>
                      <span>{{ panjabiMobileFilterOpen() ? 'Hide Filters' : 'Filters' }}</span>
                    </button>
                  </div>

                  <div class="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
                    <!-- Left Filter Sidebar -->
                    <aside
                      [class]="(panjabiMobileFilterOpen() ? 'block' : 'hidden') + ' lg:block w-full lg:w-64 shrink-0 space-y-5 rounded-[4px] border border-slate-200 bg-white p-4'"
                    >
                      <!-- 1. Search Products -->
                      <div class="space-y-2">
                        <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                          Search Products
                        </h2>
                        <input
                          type="search"
                          [value]="panjabiShopSearch()"
                          (input)="panjabiShopSearch.set($any($event.target).value); panjabiCatalogLimit.set(12)"
                          placeholder="Search by name or color..."
                          class="w-full rounded-[3px] border border-slate-300 px-3 py-2 text-xs text-[#111827] placeholder:text-slate-400 focus:border-[#183D35] focus:outline-none"
                        />
                      </div>

                      <!-- 2. Categories -->
                      <div class="border-t border-slate-100 pt-4 space-y-2.5">
                        <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                          Categories
                        </h2>
                        <div class="space-y-1.5 text-xs">
                          <button
                            type="button"
                            (click)="panjabiSelectedCatSlug.set('all'); panjabiCatalogLimit.set(12)"
                            class="flex w-full items-center justify-between py-1 text-left transition-colors"
                            [class]="panjabiSelectedCatSlug() === 'all' ? 'font-extrabold text-[#183D35]' : 'text-slate-600 hover:text-[#111827]'"
                          >
                            <span class="flex items-center gap-2">
                              <span
                                class="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border"
                                [class]="panjabiSelectedCatSlug() === 'all' ? 'border-[#183D35] bg-[#183D35] text-white' : 'border-slate-300'"
                              >
                                @if (panjabiSelectedCatSlug() === 'all') {
                                  <mat-icon class="!text-[11px] !w-3 !h-3">check</mat-icon>
                                }
                              </span>
                              <span>All Panjabi</span>
                            </span>
                            <span class="text-slate-400 tabular-nums">({{ products().length }})</span>
                          </button>

                          @for (cat of panjabiShopCategories(); track cat.slug) {
                            <button
                              type="button"
                              (click)="panjabiSelectedCatSlug.set(cat.slug); panjabiCatalogLimit.set(12)"
                              class="flex w-full items-center justify-between py-1 text-left transition-colors"
                              [class]="panjabiSelectedCatSlug() === cat.slug ? 'font-extrabold text-[#183D35]' : 'text-slate-600 hover:text-[#111827]'"
                            >
                              <span class="flex items-center gap-2 min-w-0">
                                <span
                                  class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border"
                                  [class]="panjabiSelectedCatSlug() === cat.slug ? 'border-[#183D35] bg-[#183D35] text-white' : 'border-slate-300'"
                                >
                                  @if (panjabiSelectedCatSlug() === cat.slug) {
                                    <mat-icon class="!text-[11px] !w-3 !h-3">check</mat-icon>
                                  }
                                </span>
                                <span class="truncate">{{ cat.name }}</span>
                              </span>
                              <span class="text-slate-400 tabular-nums shrink-0">({{ cat.count }})</span>
                            </button>
                          }
                        </div>
                      </div>

                      <!-- 3. Filter by Size -->
                      <div class="border-t border-slate-100 pt-4 space-y-2.5">
                        <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                          Size
                        </h2>
                        <div class="flex flex-wrap gap-1.5">
                          @for (sz of ['all', 'S', 'M', 'L', 'XL', 'XXL']; track sz) {
                            <button
                              type="button"
                              (click)="panjabiSelectedSize.set(sz); panjabiCatalogLimit.set(12)"
                              class="min-w-[38px] rounded-[2px] border px-2.5 py-1 text-[11px] font-bold uppercase transition-colors"
                              [class]="
                                panjabiSelectedSize() === sz
                                  ? 'border-[#183D35] bg-[#183D35] text-white'
                                  : 'border-slate-300 bg-white text-[#111827] hover:border-[#183D35]'
                              "
                            >
                              {{ sz === 'all' ? 'All' : sz }}
                            </button>
                          }
                        </div>
                      </div>

                      <!-- 4. Price Range -->
                      <div class="border-t border-slate-100 pt-4 space-y-2.5">
                        <div class="flex items-center justify-between text-xs">
                          <h2 class="font-extrabold uppercase tracking-wider text-[#111827]">Price Range</h2>
                          <span class="font-bold text-[#183D35] tabular-nums">Up to {{ panjabiFilterMaxPrice() | number:'1.0-0' }}{{ currency() }}</span>
                        </div>
                        <input
                          type="range"
                          min="1500"
                          max="6000"
                          step="100"
                          [value]="panjabiFilterMaxPrice()"
                          (input)="panjabiFilterMaxPrice.set(+$any($event.target).value); panjabiCatalogLimit.set(12)"
                          class="w-full accent-[#183D35]"
                        />
                        <div class="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>1,500{{ currency() }}</span>
                          <span>6,000{{ currency() }}</span>
                        </div>
                      </div>

                      <!-- 5. Average Rating -->
                      <div class="border-t border-slate-100 pt-4 space-y-2">
                        <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                          Average Rating
                        </h2>
                        <div class="space-y-1 text-xs">
                          @for (rt of [{ val: 0, label: 'Any Rating' }, { val: 4.5, label: '4.5★ & above' }, { val: 4, label: '4.0★ & above' }]; track rt.val) {
                            <button
                              type="button"
                              (click)="panjabiFilterMinRating.set(rt.val); panjabiCatalogLimit.set(12)"
                              class="flex w-full items-center gap-2 py-1 text-left"
                              [class]="panjabiFilterMinRating() === rt.val ? 'font-bold text-[#183D35]' : 'text-slate-600'"
                            >
                              <span
                                class="h-3 w-3 rounded-full border flex items-center justify-center"
                                [class]="panjabiFilterMinRating() === rt.val ? 'border-[#183D35]' : 'border-slate-300'"
                              >
                                @if (panjabiFilterMinRating() === rt.val) {
                                  <span class="h-1.5 w-1.5 rounded-full bg-[#183D35]"></span>
                                }
                              </span>
                              <span>{{ rt.label }}</span>
                            </button>
                          }
                        </div>
                      </div>

                      <!-- 6. Stock Status -->
                      <div class="border-t border-slate-100 pt-4 space-y-2">
                        <h2 class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                          Stock Status
                        </h2>
                        <button
                          type="button"
                          (click)="panjabiFilterInStock.set(!panjabiFilterInStock()); panjabiCatalogLimit.set(12)"
                          class="flex items-center gap-2 text-xs font-medium text-slate-700"
                        >
                          <span
                            class="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border"
                            [class]="panjabiFilterInStock() ? 'border-[#183D35] bg-[#183D35] text-white' : 'border-slate-300'"
                          >
                            @if (panjabiFilterInStock()) {
                              <mat-icon class="!text-[11px] !w-3 !h-3">check</mat-icon>
                            }
                          </span>
                          <span>In Stock Only</span>
                        </button>
                      </div>

                      <!-- 7. Filter Buttons -->
                      <div class="border-t border-slate-100 pt-4 space-y-2">
                        <button
                          type="button"
                          (click)="panjabiMobileFilterOpen.set(false); panjabiCatalogLimit.set(12)"
                          class="w-full rounded-[3px] bg-[#183D35] hover:bg-[#122F29] py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors"
                        >
                          Apply Filter
                        </button>
                        <button
                          type="button"
                          (click)="resetPanjabiShopFilters()"
                          class="w-full rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 py-2 text-xs font-bold uppercase tracking-wider text-[#111827] transition-colors"
                        >
                          Reset All
                        </button>
                      </div>
                    </aside>

                    <!-- Right Product Grid -->
                    <div class="flex-1 min-w-0 space-y-6">
                      <div class="hidden lg:flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
                        <span>
                          Showing <strong class="text-[#111827]">{{ Math.min(panjabiCatalogLimit(), panjabiShopFilteredProducts().length) }}</strong>
                          of <strong class="text-[#111827]">{{ panjabiShopFilteredProducts().length }}</strong> results
                        </span>
                        @if (panjabiSelectedCatSlug() !== 'all' || panjabiSelectedSize() !== 'all' || panjabiShopSearch().trim()) {
                          <button
                            type="button"
                            (click)="resetPanjabiShopFilters()"
                            class="font-bold text-[#183D35] hover:text-[#C59B56]"
                          >
                            Clear active filters
                          </button>
                        }
                      </div>

                      @if (panjabiShopFilteredProducts().length === 0) {
                        <div class="rounded-[4px] border border-slate-200 bg-[#F9F9F7] py-14 px-4 text-center space-y-3">
                          <mat-icon class="!text-[40px] !w-10 !h-10 text-slate-300">checkroom</mat-icon>
                          <p class="text-sm font-bold text-[#111827]">No matching Panjabi found</p>
                          <button
                            type="button"
                            (click)="resetPanjabiShopFilters()"
                            class="rounded-[3px] bg-[#183D35] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white"
                          >
                            Reset All Filters
                          </button>
                        </div>
                      } @else {
                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
                          @for (p of panjabiShopFilteredProducts().slice(0, panjabiCatalogLimit()); track p.id) {
                            <app-sentrix-product-card
                              [product]="p"
                              [variant]="'panjabi'"
                              [mobileView]="isMobileView()"
                              [currency]="currency()"
                              [primaryColor]="'#183D35'"
                              [darkMode]="false"
                              [isBn]="isBn()"
                              (viewProduct)="openProductDetail($event)"
                              (addToCart)="addProductToCart.emit($event)"
                              (buyNow)="handleBuyNow($event)"
                            />
                          }
                        </div>

                        @if (panjabiShopFilteredProducts().length > panjabiCatalogLimit()) {
                          <div class="pt-4 text-center">
                            <button
                              type="button"
                              (click)="panjabiCatalogLimit.set(panjabiCatalogLimit() + 12)"
                              class="rounded-[3px] border border-[#183D35] bg-white hover:bg-[#183D35] hover:text-white px-8 py-2.5 text-xs font-bold uppercase tracking-wider text-[#183D35] transition-colors"
                            >
                              Load more products
                            </button>
                          </div>
                        }
                      }
                    </div>
                  </div>
                </div>
              </div>
            }
          } @else {
          <!-- ======================================================== -->
          <!-- PAGE 2: CATEGORY / ALL PRODUCTS PAGE (EXACT SCREENSHOT 2) -->
          <!-- ======================================================== -->
          <section [class]="isMobileView() ? 'py-3 space-y-3.5' : 'py-5 sm:py-7 space-y-5'">
            <!-- Breadcrumb -->
            <nav class="flex items-center gap-1.5 text-xs" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
              <button type="button" (click)="openHome()" class="inline-flex items-center gap-1 hover:underline">
                <mat-icon class="!text-[15px] !w-4 !h-4">home</mat-icon>
                <span>{{ isBn() ? 'হোম' : 'Home' }}</span>
              </button>
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chevron_right</mat-icon>
              <span class="font-semibold truncate" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                {{ activeCategoryTitle() }}
              </span>
            </nav>

            @if (isMobileView()) {
              <!-- ===== MOBILE CATALOG LAYOUT (COMPACT HEADER + FILTER CHIPS + 2-COL GRID + DRAWER) ===== -->
              <div class="space-y-3">
                <!-- Title + Filter Trigger + View Mode -->
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <h1 class="text-lg font-extrabold tracking-tight truncate" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                      {{ activeCategoryTitle() }}
                    </h1>
                    <p class="text-[11px] tabular-nums" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                      {{ filteredCatalogProducts().length }} {{ isBn() ? 'টি পণ্য পাওয়া গেছে' : 'products' }}
                    </p>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      (click)="mobileCatalogFilterOpen.set(true)"
                      class="inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] text-slate-200' : 'border-slate-200 bg-white text-slate-800'"
                    >
                      <mat-icon class="!text-[15px] !w-4 !h-4" [style.color]="primaryColor()">tune</mat-icon>
                      <span>{{ isBn() ? 'ফিল্টার' : 'Filter' }}</span>
                      @if (activeCatalogFilterCount() > 0) {
                        <span
                          class="flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-extrabold text-white tabular-nums"
                          [style.background-color]="primaryColor()"
                        >
                          {{ activeCatalogFilterCount() }}
                        </span>
                      }
                    </button>

                    <div
                      class="inline-flex items-center rounded-xl border p-0.5"
                      [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'"
                    >
                      <button
                        type="button"
                        (click)="catalogLayout.set('grid')"
                        [attr.aria-label]="'Grid view'"
                        class="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
                        [style.background-color]="catalogLayout() === 'grid' ? primarySoft() : ''"
                        [style.color]="catalogLayout() === 'grid' ? primaryColor() : ''"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">grid_view</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="catalogLayout.set('list')"
                        [attr.aria-label]="'List view'"
                        class="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
                        [style.background-color]="catalogLayout() === 'list' ? primarySoft() : ''"
                        [style.color]="catalogLayout() === 'list' ? primaryColor() : ''"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">view_list</mat-icon>
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Quick Horizontal Filter Chips -->
                <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                  <button
                    type="button"
                    (click)="selectCategoryAndBrowse('ALL')"
                    class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors"
                    [class]="
                      selectedCategoryIds().size === 0 && !filterOnSaleOnly() && !filterWishlistOnly()
                        ? 'text-white border-transparent'
                        : effectiveDarkMode()
                          ? 'border-white/15 bg-[#151821] text-slate-300'
                          : 'border-slate-200 bg-white text-slate-700'
                    "
                    [style.background-color]="selectedCategoryIds().size === 0 && !filterOnSaleOnly() && !filterWishlistOnly() ? primaryColor() : ''"
                  >
                    {{ isBn() ? 'সব' : 'All' }}
                  </button>

                  <button
                    type="button"
                    (click)="openCatalogOnSale()"
                    class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors"
                    [class]="
                      filterOnSaleOnly() && !filterWishlistOnly()
                        ? 'text-white border-transparent'
                        : effectiveDarkMode()
                          ? 'border-white/15 bg-[#151821] text-slate-300'
                          : 'border-slate-200 bg-white text-slate-700'
                    "
                    [style.background-color]="filterOnSaleOnly() && !filterWishlistOnly() ? primaryColor() : ''"
                  >
                    {{ isBn() ? 'অফার / ডিল' : 'On Sale' }}
                  </button>

                  <button
                    type="button"
                    (click)="filterInStockOnly.set(!filterInStockOnly()); catalogPage.set(1)"
                    class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors"
                    [class]="
                      filterInStockOnly()
                        ? 'text-white border-transparent'
                        : effectiveDarkMode()
                          ? 'border-white/15 bg-[#151821] text-slate-300'
                          : 'border-slate-200 bg-white text-slate-700'
                    "
                    [style.background-color]="filterInStockOnly() ? primaryColor() : ''"
                  >
                    {{ isBn() ? 'স্টকে আছে' : 'In Stock' }}
                  </button>

                  @for (cat of categories().slice(0, 8); track cat.id) {
                    <button
                      type="button"
                      (click)="toggleFilterCategory(cat.id)"
                      class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors"
                      [class]="
                        selectedCategoryIds().has(cat.id)
                          ? 'text-white border-transparent'
                          : effectiveDarkMode()
                            ? 'border-white/15 bg-[#151821] text-slate-300'
                            : 'border-slate-200 bg-white text-slate-700'
                      "
                      [style.background-color]="selectedCategoryIds().has(cat.id) ? primaryColor() : ''"
                    >
                      {{ cat.name }}
                    </button>
                  }
                </div>

                <!-- Compact Sort & Clear Bar -->
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 flex-1 min-w-0">
                    <span class="text-[11px] font-semibold shrink-0" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                      {{ isBn() ? 'সাজান:' : 'Sort:' }}
                    </span>
                    <select
                      aria-label="Sort products"
                      [value]="catalogSort()"
                      (change)="catalogSort.set($any($event.target).value)"
                      class="min-w-0 max-w-[175px] rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] text-white' : 'border-slate-200 bg-white text-slate-900'"
                    >
                      <option value="default">{{ isBn() ? 'ডিফল্ট' : 'Default' }}</option>
                      <option value="price_asc">{{ isBn() ? 'দাম: কম → বেশি' : 'Price: Low → High' }}</option>
                      <option value="price_desc">{{ isBn() ? 'দাম: বেশি → কম' : 'Price: High → Low' }}</option>
                      <option value="discount">{{ isBn() ? 'সর্বোচ্চ ছাড়' : 'Top Discount' }}</option>
                    </select>
                  </div>

                  @if (activeCatalogFilterCount() > 0) {
                    <button
                      type="button"
                      (click)="clearCatalogFilters()"
                      class="text-[11px] font-bold hover:underline shrink-0"
                      [style.color]="primaryColor()"
                    >
                      {{ isBn() ? 'রিসেট' : 'Clear All' }}
                    </button>
                  }
                </div>

                @if (paginatedCatalogProducts().length === 0) {
                  <div
                    class="rounded-2xl border p-8 text-center space-y-3"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'"
                  >
                    <mat-icon class="!text-[36px] opacity-40">
                      {{ filterWishlistOnly() ? 'favorite_border' : 'search_off' }}
                    </mat-icon>
                    <p class="text-xs font-bold">
                      {{ filterWishlistOnly()
                        ? (isBn() ? 'আপনার ফেভারিট তালিকা এখনো খালি' : 'No favorite products saved yet')
                        : (isBn() ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products found') }}
                    </p>
                    <button
                      type="button"
                      (click)="clearCatalogFilters()"
                      class="rounded-xl px-4 py-2 text-xs font-bold text-white"
                      [style.background-color]="primaryColor()"
                    >
                      {{ filterWishlistOnly()
                        ? (isBn() ? 'সব পণ্য দেখুন' : 'Browse All Products')
                        : (isBn() ? 'ফিল্টার রিসেট করুন' : 'Reset Filters') }}
                    </button>
                  </div>
                } @else {
                  <div [class]="catalogLayout() === 'list' ? 'grid grid-cols-1 gap-2.5' : 'grid grid-cols-2 gap-2.5'">
                    @for (p of paginatedCatalogProducts(); track p.id) {
                      <app-sentrix-product-card
                        [product]="p"
                        [currency]="currency()"
                        [primaryColor]="primaryColor()"
                        [darkMode]="effectiveDarkMode()"
                        [isBn]="isBn()"
                        [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                        [layout]="catalogLayout()"
                        [ratingAvg]="ratingFor(p.id).avg"
                        [ratingCount]="ratingFor(p.id).count"
                        [soldCount]="soldCountFor(p)"
                        [wishlisted]="wishlistIds().has(p.id)"
                        (viewProduct)="openProductDetail($event)"
                        (addToCart)="addProductToCart.emit($event)"
                        (buyNow)="handleBuyNow($event)"
                        (toggleWishlist)="toggleWishlist($event)"
                      />
                    }
                  </div>

                  <!-- Compact Pagination -->
                  @if (catalogPageNumbers().length > 1) {
                    <div class="flex items-center justify-center gap-1.5 pt-2 tabular-nums">
                      @for (pg of catalogPageNumbers(); track pg) {
                        <button
                          type="button"
                          (click)="catalogPage.set(pg)"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold transition-colors"
                          [class]="
                            catalogPage() === pg
                              ? 'text-white shadow-xs'
                              : effectiveDarkMode()
                                ? 'bg-white/[0.06] text-slate-300'
                                : 'bg-slate-100 text-slate-700'
                          "
                          [style.background-color]="catalogPage() === pg ? primaryColor() : ''"
                        >
                          {{ pg }}
                        </button>
                      }
                    </div>
                  }
                }
              </div>

              <!-- Mobile Filter Bottom Sheet Modal -->
              @if (mobileCatalogFilterOpen()) {
                <div class="fixed inset-0 z-50 flex items-end justify-center">
                  <button
                    type="button"
                    aria-label="Close filters"
                    (click)="mobileCatalogFilterOpen.set(false)"
                    class="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
                  ></button>
                  <div
                    class="relative z-10 flex max-h-[82vh] w-full flex-col rounded-t-3xl border-t shadow-2xl overflow-hidden"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-[#12151e] text-white' : 'border-slate-200 bg-white text-slate-900'"
                  >
                    <div class="flex items-center justify-between border-b px-4 py-3.5" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                      <h2 class="text-sm font-extrabold">{{ isBn() ? 'ফিল্টার ও সর্টিং' : 'Filter & Sort' }}</h2>
                      <button
                        type="button"
                        (click)="mobileCatalogFilterOpen.set(false)"
                        aria-label="Close"
                        class="flex h-8 w-8 items-center justify-center rounded-full"
                        [class]="effectiveDarkMode() ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-700'"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
                      </button>
                    </div>

                    <div class="flex-1 overflow-y-auto p-4 space-y-4">
                      <!-- Price Filter -->
                      <div class="space-y-2.5 border-b pb-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                        <div class="flex items-center justify-between text-xs font-bold">
                          <span>{{ isBn() ? 'সর্বোচ্চ মূল্য' : 'Max Price' }}</span>
                          <span class="tabular-nums" [style.color]="primaryColor()">{{ currency() }}{{ filterMaxPrice() | number }}</span>
                        </div>
                        <input
                          type="range"
                          aria-label="Maximum price"
                          min="0"
                          [max]="catalogMaxBound()"
                          [value]="filterMaxPrice()"
                          (input)="filterMaxPrice.set(+$any($event.target).value)"
                          class="w-full accent-current"
                          [style.color]="primaryColor()"
                        />
                        <div class="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            aria-label="Minimum price"
                            min="0"
                            [value]="filterMinPrice()"
                            (input)="filterMinPrice.set(+$any($event.target).value || 0)"
                            class="w-full rounded-lg border px-2.5 py-1.5 text-xs tabular-nums focus:outline-none"
                            [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                          />
                          <input
                            type="number"
                            aria-label="Maximum price input"
                            min="0"
                            [value]="filterMaxPrice()"
                            (input)="filterMaxPrice.set(+$any($event.target).value || catalogMaxBound())"
                            class="w-full rounded-lg border px-2.5 py-1.5 text-xs tabular-nums focus:outline-none"
                            [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                          />
                        </div>
                      </div>

                      <!-- Switches -->
                      <div class="space-y-3 border-b pb-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                        <div class="flex items-center justify-between text-xs font-semibold">
                          <span>{{ isBn() ? 'শুধু স্টকে আছে' : 'In Stock Only' }}</span>
                          <button
                            type="button"
                            role="switch"
                            [attr.aria-checked]="filterInStockOnly()"
                            [attr.aria-label]="isBn() ? 'শুধু স্টকে আছে' : 'In Stock Only'"
                            (click)="filterInStockOnly.set(!filterInStockOnly())"
                            class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                            [style.background-color]="filterInStockOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                          >
                            <span
                              class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                              [class.translate-x-4]="filterInStockOnly()"
                              [class.translate-x-1]="!filterInStockOnly()"
                            ></span>
                          </button>
                        </div>

                        <div class="flex items-center justify-between text-xs font-semibold">
                          <span>{{ isBn() ? 'ডিসকাউন্ট / সেল পণ্য' : 'On Sale Products' }}</span>
                          <button
                            type="button"
                            role="switch"
                            [attr.aria-checked]="filterOnSaleOnly()"
                            [attr.aria-label]="isBn() ? 'ডিসকাউন্ট / সেল পণ্য' : 'On Sale Products'"
                            (click)="toggleOnSaleSwitch()"
                            class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                            [style.background-color]="filterOnSaleOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                          >
                            <span
                              class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                              [class.translate-x-4]="filterOnSaleOnly()"
                              [class.translate-x-1]="!filterOnSaleOnly()"
                            ></span>
                          </button>
                        </div>

                        <div class="flex items-center justify-between text-xs font-semibold">
                          <span>{{ isBn() ? 'শুধু ফেভারিট' : 'Favorites Only' }}</span>
                          <button
                            type="button"
                            role="switch"
                            [attr.aria-checked]="filterWishlistOnly()"
                            [attr.aria-label]="isBn() ? 'শুধু ফেভারিট' : 'Favorites Only'"
                            (click)="toggleWishlistSwitch()"
                            class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                            [style.background-color]="filterWishlistOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                          >
                            <span
                              class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                              [class.translate-x-4]="filterWishlistOnly()"
                              [class.translate-x-1]="!filterWishlistOnly()"
                            ></span>
                          </button>
                        </div>
                      </div>

                      <!-- Categories -->
                      <div class="space-y-2">
                        <p class="text-xs font-bold">{{ isBn() ? 'ক্যাটাগরি' : 'Categories' }}</p>
                        <div class="grid grid-cols-2 gap-1.5">
                          @for (cat of categories(); track cat.id) {
                            <label
                              class="flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs cursor-pointer"
                              [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'"
                            >
                              <span class="flex items-center gap-1.5 min-w-0">
                                <input
                                  type="checkbox"
                                  [checked]="selectedCategoryIds().has(cat.id)"
                                  (change)="toggleFilterCategory(cat.id)"
                                  class="h-3.5 w-3.5 rounded accent-current"
                                  [style.color]="primaryColor()"
                                />
                                <span class="truncate">{{ cat.name }}</span>
                              </span>
                              <span class="text-[10px] opacity-60 tabular-nums">{{ countInCategory(cat.id) }}</span>
                            </label>
                          }
                        </div>
                      </div>
                    </div>

                    <div class="flex items-center gap-2 border-t p-3.5" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                      <button
                        type="button"
                        (click)="clearCatalogFilters()"
                        class="flex-1 rounded-xl border py-2.5 text-xs font-bold"
                        [class]="effectiveDarkMode() ? 'border-white/15 text-slate-200' : 'border-slate-200 text-slate-700'"
                      >
                        {{ isBn() ? 'রিসেট' : 'Reset' }}
                      </button>
                      <button
                        type="button"
                        (click)="catalogPage.set(1); mobileCatalogFilterOpen.set(false)"
                        class="flex-[1.5] rounded-xl py-2.5 text-xs font-bold text-white"
                        [style.background-color]="primaryColor()"
                      >
                        {{ isBn() ? 'দেখুন' : 'Show' }} ({{ filteredCatalogProducts().length }})
                      </button>
                    </div>
                  </div>
                </div>
              }
            } @else {
              <!-- ===== DESKTOP & TABLET CATALOG LAYOUT (12-COL SIDEBAR + PRODUCT GRID) ===== -->
              <div class="grid gap-6 lg:grid-cols-12 items-start">
                <!-- Left Filter Sidebar -->
                <aside
                  class="lg:col-span-3 rounded-2xl border p-4 sm:p-5 space-y-5"
                  [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200/90 bg-white'"
                >
                  <div class="flex items-center justify-between border-b pb-3" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                    <h2 class="text-sm font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                      {{ isBn() ? 'ফিল্টার করুন' : 'Filter By' }}
                    </h2>
                    <button
                      type="button"
                      (click)="clearCatalogFilters()"
                      class="text-xs font-bold hover:underline"
                      [style.color]="primaryColor()"
                    >
                      {{ isBn() ? 'রিসেট' : 'Clear All' }}
                    </button>
                  </div>

                  <!-- Product Price Filter -->
                  <div class="space-y-3 border-b pb-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                    <p class="text-xs font-bold" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-800'">
                      {{ isBn() ? 'পণ্যের মূল্য (৳)' : 'Product Price' }}
                    </p>
                    <input
                      type="range"
                      aria-label="Maximum product price"
                      min="0"
                      [max]="catalogMaxBound()"
                      [value]="filterMaxPrice()"
                      (input)="filterMaxPrice.set(+$any($event.target).value)"
                      class="w-full accent-current"
                      [style.color]="primaryColor()"
                    />
                    <div class="flex items-center gap-2">
                      <input
                        type="number"
                        aria-label="Minimum price"
                        min="0"
                        [value]="filterMinPrice()"
                        (input)="filterMinPrice.set(+$any($event.target).value || 0)"
                        class="w-20 rounded-lg border px-2 py-1.5 text-xs tabular-nums focus:outline-none"
                        [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                      />
                      <span class="text-xs opacity-60">{{ isBn() ? 'থেকে' : 'To' }}</span>
                      <input
                        type="number"
                        aria-label="Maximum price"
                        min="0"
                        [value]="filterMaxPrice()"
                        (input)="filterMaxPrice.set(+$any($event.target).value || catalogMaxBound())"
                        class="w-20 rounded-lg border px-2 py-1.5 text-xs tabular-nums focus:outline-none"
                        [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                      />
                      <button
                        type="button"
                        (click)="catalogPage.set(1)"
                        class="rounded-lg px-2.5 py-1.5 text-xs font-bold text-white shrink-0"
                        [style.background-color]="primaryColor()"
                      >
                        {{ isBn() ? 'সেট' : 'Apply' }}
                      </button>
                    </div>
                  </div>

                  <!-- Sort By -->
                  <div class="space-y-2 border-b pb-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                    <label for="sc-sort" class="block text-xs font-bold" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-800'">
                      {{ isBn() ? 'সাজান (Sort By)' : 'Sort By' }}
                    </label>
                    <select
                      id="sc-sort"
                      [value]="catalogSort()"
                      (change)="catalogSort.set($any($event.target).value)"
                      class="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                    >
                      <option value="default">{{ isBn() ? 'ডিফল্ট সর্টিং' : 'Default Sorting' }}</option>
                      <option value="price_asc">{{ isBn() ? 'দাম: কম থেকে বেশি' : 'Price: Low to High' }}</option>
                      <option value="price_desc">{{ isBn() ? 'দাম: বেশি থেকে কম' : 'Price: High to Low' }}</option>
                      <option value="discount">{{ isBn() ? 'সর্বোচ্চ ডিসকাউন্ট' : 'Biggest Discount' }}</option>
                    </select>
                  </div>

                  <!-- Toggle Switches (In Stock / On Sale / Wishlist Only) -->
                  <div class="space-y-3 border-b pb-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
                    <div class="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{{ isBn() ? 'শুধু স্টকে আছে' : 'In Stock Only' }}</span>
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="filterInStockOnly()"
                        [attr.aria-label]="isBn() ? 'শুধু স্টকে আছে' : 'In Stock Only'"
                        (click)="filterInStockOnly.set(!filterInStockOnly())"
                        class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                        [style.background-color]="filterInStockOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                      >
                        <span
                          class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                          [class.translate-x-4]="filterInStockOnly()"
                          [class.translate-x-1]="!filterInStockOnly()"
                        ></span>
                      </button>
                    </div>

                    <div class="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{{ isBn() ? 'ডিসকাউন্ট / সেল পণ্য' : 'On Sale Products' }}</span>
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="filterOnSaleOnly()"
                        [attr.aria-label]="isBn() ? 'ডিসকাউন্ট / সেল পণ্য' : 'On Sale Products'"
                        (click)="filterOnSaleOnly.set(!filterOnSaleOnly())"
                        class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                        [style.background-color]="filterOnSaleOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                      >
                        <span
                          class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                          [class.translate-x-4]="filterOnSaleOnly()"
                          [class.translate-x-1]="!filterOnSaleOnly()"
                        ></span>
                      </button>
                    </div>

                    <div class="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{{ isBn() ? 'আমার উইশলিস্ট' : 'Wishlist Only' }}</span>
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="filterWishlistOnly()"
                        [attr.aria-label]="isBn() ? 'আমার উইশলিস্ট' : 'Wishlist Only'"
                        (click)="filterWishlistOnly.set(!filterWishlistOnly())"
                        class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                        [style.background-color]="filterWishlistOnly() ? primaryColor() : (effectiveDarkMode() ? '#334155' : '#cbd5e1')"
                      >
                        <span
                          class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                          [class.translate-x-4]="filterWishlistOnly()"
                          [class.translate-x-1]="!filterWishlistOnly()"
                        ></span>
                      </button>
                    </div>
                  </div>

                  <!-- Categories Checklist -->
                  <div class="space-y-2.5">
                    <p class="text-xs font-bold" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-800'">
                      {{ isBn() ? 'ক্যাটাগরি' : 'Categories' }}
                    </p>
                    <div class="space-y-1.5">
                      @for (cat of visibleFilterCategories(); track cat.id) {
                        <label class="flex items-center justify-between gap-2 text-xs cursor-pointer py-1">
                          <span class="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              [checked]="selectedCategoryIds().has(cat.id)"
                              (change)="toggleFilterCategory(cat.id)"
                              class="h-3.5 w-3.5 rounded accent-current"
                              [style.color]="primaryColor()"
                            />
                            <span class="truncate" [class]="effectiveDarkMode() ? 'text-slate-300' : 'text-slate-700'">
                              {{ cat.name }}
                            </span>
                          </span>
                          <span class="text-[11px] tabular-nums opacity-55">{{ countInCategory(cat.id) }}</span>
                        </label>
                      }
                    </div>
                    @if (categories().length > 6) {
                      <button
                        type="button"
                        (click)="showAllFilterCats.set(!showAllFilterCats())"
                        class="text-xs font-bold hover:underline"
                        [style.color]="primaryColor()"
                      >
                        {{ showAllFilterCats() ? (isBn() ? 'কম দেখুন' : 'Show Less') : (isBn() ? 'আরও দেখুন' : 'View More') }}
                      </button>
                    }
                  </div>
                </aside>

                <!-- Right Main Product Listing -->
                <div class="lg:col-span-9 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 class="text-xl sm:text-2xl font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                        {{ activeCategoryTitle() }}
                      </h1>
                      <p class="text-xs mt-0.5 tabular-nums" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                        {{ filteredCatalogProducts().length }} {{ isBn() ? 'টি পণ্য পাওয়া গেছে' : 'products' }}
                      </p>
                    </div>

                    <!-- Grid / List View Switcher -->
                    <div
                      class="inline-flex items-center rounded-xl border p-1"
                      [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'"
                    >
                      <button
                        type="button"
                        (click)="catalogLayout.set('grid')"
                        [attr.aria-label]="'Grid view'"
                        class="flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
                        [style.background-color]="catalogLayout() === 'grid' ? primarySoft() : ''"
                        [style.color]="catalogLayout() === 'grid' ? primaryColor() : ''"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">grid_view</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="catalogLayout.set('list')"
                        [attr.aria-label]="'List view'"
                        class="flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
                        [style.background-color]="catalogLayout() === 'list' ? primarySoft() : ''"
                        [style.color]="catalogLayout() === 'list' ? primaryColor() : ''"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">view_list</mat-icon>
                      </button>
                    </div>
                  </div>

                  @if (paginatedCatalogProducts().length === 0) {
                    <div
                      class="rounded-2xl border p-12 text-center space-y-3"
                      [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'"
                    >
                      <mat-icon class="!text-[40px] opacity-40">search_off</mat-icon>
                      <p class="text-sm font-bold">{{ isBn() ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products found' }}</p>
                      <button
                        type="button"
                        (click)="clearCatalogFilters()"
                        class="rounded-xl px-4 py-2 text-xs font-bold text-white"
                        [style.background-color]="primaryColor()"
                      >
                        {{ isBn() ? 'ফিল্টার রিসেট করুন' : 'Reset Filters' }}
                      </button>
                    </div>
                  } @else {
                    <div
                      [class]="
                        catalogLayout() === 'list'
                          ? 'grid grid-cols-1 gap-4'
                          : isTabletView()
                            ? 'grid grid-cols-2 sm:grid-cols-3 gap-3.5'
                            : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4'
                      "
                    >
                      @for (p of paginatedCatalogProducts(); track p.id) {
                        <app-sentrix-product-card
                          [product]="p"
                          [currency]="currency()"
                          [primaryColor]="primaryColor()"
                          [darkMode]="effectiveDarkMode()"
                          [isBn]="isBn()"
                          [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                          [layout]="catalogLayout()"
                          [ratingAvg]="ratingFor(p.id).avg"
                          [ratingCount]="ratingFor(p.id).count"
                          [soldCount]="soldCountFor(p)"
                          [wishlisted]="wishlistIds().has(p.id)"
                          (viewProduct)="openProductDetail($event)"
                          (addToCart)="addProductToCart.emit($event)"
                          (buyNow)="handleBuyNow($event)"
                          (toggleWishlist)="toggleWishlist($event)"
                        />
                      }
                    </div>

                    <!-- Bottom Show [20] & Pagination -->
                    <div class="flex flex-wrap items-center justify-between gap-4 pt-3">
                      <div class="flex items-center gap-2 text-xs">
                        <span [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-600'">{{ isBn() ? 'দেখান' : 'Show' }}</span>
                        <select
                          aria-label="Products per page"
                          [value]="catalogPerPage()"
                          (change)="catalogPerPage.set(+$any($event.target).value); catalogPage.set(1)"
                          class="rounded-lg border px-2.5 py-1 text-xs font-semibold focus:outline-none"
                          [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821] text-white' : 'border-slate-200 bg-white text-slate-900'"
                        >
                          <option [value]="12">12</option>
                          <option [value]="20">20</option>
                          <option [value]="40">40</option>
                        </select>
                      </div>

                      <div class="flex items-center gap-1.5 tabular-nums">
                        @for (pg of catalogPageNumbers(); track pg) {
                          <button
                            type="button"
                            (click)="catalogPage.set(pg)"
                            class="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold transition-colors"
                            [class]="
                              catalogPage() === pg
                                ? 'text-white shadow-xs'
                                : effectiveDarkMode()
                                  ? 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            "
                            [style.background-color]="catalogPage() === pg ? primaryColor() : ''"
                          >
                            {{ pg }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </section>
          }
        } @else if (activePage() === 'product' && activeProduct(); as prod) {
          @if (isPanjabi()) {
            <!-- ======================================================== -->
            <!-- PANJABI DEDICATED SINGLE PRODUCT PAGE                    -->
            <!-- ======================================================== -->
            <div class="w-full bg-white py-5 sm:py-8">
              <div class="max-w-[1260px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
                <!-- Clean Breadcrumb -->
                <nav class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <button type="button" (click)="openHome()" class="hover:text-[#183D35] transition-colors">Home</button>
                  <span>/</span>
                  @if (prod.categoryName) {
                    <button type="button" (click)="openCatalog()" class="hover:text-[#183D35] transition-colors">{{ prod.categoryName }}</button>
                    <span>/</span>
                  }
                  <span class="font-semibold text-[#111827] truncate max-w-[260px] sm:max-w-md">{{ prod.name }}</span>
                </nav>

                <!-- Main 2-Col PDP Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
                  <!-- Left Gallery Column -->
                  <div class="lg:col-span-6 space-y-3">
                    <div
                      class="relative aspect-[4/5] w-full overflow-hidden bg-[#F5F4F1] group"
                      (mousemove)="onPdpImageMouseMove($event)"
                      (mouseleave)="pdpZoomActive.set(false)"
                    >
                      @if (pdpDiscountPct(prod) > 0) {
                        <span class="pointer-events-none absolute top-3 left-3 z-10 rounded-[2px] bg-[#183D35] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white tabular-nums">
                          SAVE {{ pdpDiscountPct(prod) }}%
                        </span>
                      }
                      <button
                        type="button"
                        (click)="pdpLightboxOpen.set(true)"
                        aria-label="Zoom image"
                        class="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#111827] shadow-sm hover:bg-[#183D35] hover:text-white transition-colors"
                      >
                        <mat-icon class="!text-[19px] !w-5 !h-5">search</mat-icon>
                      </button>
                      <img
                        [src]="pdpMainImage(prod)"
                        [alt]="prod.name"
                        class="h-full w-full object-cover object-top transition-transform duration-300"
                        [style.transform-origin]="pdpZoomOrigin()"
                        [style.transform]="pdpZoomActive() && !isMobileView() ? 'scale(1.55)' : 'scale(1)'"
                        referrerpolicy="no-referrer"
                      />
                    </div>

                    @if (pdpGalleryImages(prod).length > 1) {
                      <div class="grid grid-cols-3 gap-3 max-w-[360px]">
                        @for (thumb of pdpGalleryImages(prod).slice(0, 3); track $index) {
                          <button
                            type="button"
                            (click)="pdpSelectedThumbIdx.set($index)"
                            class="aspect-[4/5] overflow-hidden border-2 bg-[#F5F4F1] transition-all"
                            [class]="pdpSelectedThumbIdx() === $index ? 'border-[#183D35]' : 'border-transparent opacity-70 hover:opacity-100'"
                          >
                            <img [src]="thumb" [alt]="prod.name" class="h-full w-full object-cover object-top" referrerpolicy="no-referrer" />
                          </button>
                        }
                      </div>
                    }
                  </div>

                  <!-- Right Buy Box Column -->
                  <div class="lg:col-span-6 space-y-4">
                    <span class="inline-block rounded-[3px] bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#166534]">
                      {{ prod.stockQty > 0 ? 'In Stock' : 'Out of Stock' }}
                    </span>

                    <h1 class="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[#111827] leading-snug">
                      {{ prod.name }}
                    </h1>

                    <div class="flex flex-wrap items-baseline gap-2.5 tabular-nums">
                      @if (prod.regularPrice > pdpEffectivePrice(prod)) {
                        <span class="text-base text-slate-400 line-through">
                          {{ prod.regularPrice | number:'1.0-0' }}{{ currency() }}
                        </span>
                      }
                      <span class="text-xl sm:text-2xl font-extrabold text-[#111827]">
                        {{ pdpEffectivePrice(prod) | number:'1.0-0' }}{{ currency() }}
                      </span>
                      @if (pdpDiscountPct(prod) > 0) {
                        <span class="rounded-[2px] bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">
                          SAVE {{ pdpDiscountPct(prod) }}%
                        </span>
                      }
                    </div>

                    <!-- Size Selector -->
                    <div class="space-y-2 pt-1">
                      <p class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                        SIZE
                      </p>
                      <div class="flex flex-wrap gap-2">
                        @if (prod.variants && prod.variants.length > 0) {
                          @for (v of prod.variants; track v.sku) {
                            <button
                              type="button"
                              (click)="pdpSelectedVariant.set(v)"
                              class="min-w-[44px] h-9 rounded-[2px] border px-3 text-xs font-bold uppercase transition-colors"
                              [class]="
                                pdpSelectedVariant()?.sku === v.sku
                                  ? 'border-2 border-[#111827] bg-white text-[#111827]'
                                  : 'border-slate-300 bg-white text-slate-700 hover:border-[#111827]'
                              "
                            >
                              {{ v.size || v.color || v.sku }}
                            </button>
                          }
                        } @else {
                          @for (sz of ['S', 'M', 'L', 'XL', 'XXL']; track sz) {
                            <span class="inline-flex min-w-[44px] h-9 items-center justify-center rounded-[2px] border border-slate-300 px-3 text-xs font-bold text-[#111827]">
                              {{ sz }}
                            </span>
                          }
                        }
                      </div>
                    </div>

                    <!-- Qty + Add To Cart Row -->
                    <div class="flex items-stretch gap-2.5 pt-2">
                      <div class="inline-flex items-center border border-slate-300 bg-white h-11">
                        <button
                          type="button"
                          (click)="pdpQty.set(Math.max(1, pdpQty() - 1))"
                          aria-label="Decrease quantity"
                          class="flex h-full w-9 items-center justify-center text-sm font-bold text-[#111827] hover:bg-slate-100"
                        >
                          -
                        </button>
                        <span class="w-9 text-center text-sm font-bold text-[#111827] tabular-nums">{{ pdpQty() }}</span>
                        <button
                          type="button"
                          (click)="pdpQty.set(pdpQty() + 1)"
                          aria-label="Increase quantity"
                          class="flex h-full w-9 items-center justify-center text-sm font-bold text-[#111827] hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        (click)="addPdpToCart(prod, false)"
                        class="flex-1 h-11 bg-black hover:bg-[#111827] text-xs sm:text-sm font-bold uppercase tracking-wider text-white transition-colors"
                      >
                        ADD TO CART
                      </button>
                    </div>

                    <!-- Buy Now -->
                    <button
                      type="button"
                      (click)="addPdpToCart(prod, true)"
                      class="w-full h-11 bg-[#183D35] hover:bg-[#122F29] text-xs sm:text-sm font-bold uppercase tracking-wider text-white transition-colors"
                    >
                      BUY NOW
                    </button>

                    <!-- Order on WhatsApp -->
                    <a
                      [href]="panjabiWhatsappUrl()"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="flex w-full h-10 items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold uppercase tracking-wider text-white transition-colors"
                    >
                      <mat-icon class="!text-[17px] !w-4 !h-4">chat</mat-icon>
                      <span>ORDER ON WHATSAPP</span>
                    </a>

                    <!-- Mens Panjabi Size Guide Table -->
                    <div class="pt-2">
                      <div class="bg-[#111827] py-2 px-3 text-center text-xs font-extrabold uppercase tracking-[0.14em] text-white">
                        MENS PANJABI SIZE GUIDE
                      </div>
                      <table class="w-full border-collapse text-center text-xs border border-slate-200">
                        <thead>
                          <tr class="bg-slate-50 font-bold text-[#111827]">
                            <th class="border border-slate-200 py-2 px-2">Size</th>
                            @for (row of panjabiSizeGuide; track row.size) {
                              <th class="border border-slate-200 py-2 px-2">{{ row.size }}</th>
                            }
                          </tr>
                        </thead>
                        <tbody class="text-slate-700 tabular-nums">
                          <tr>
                            <td class="border border-slate-200 py-2 px-2 font-bold text-[#111827]">Chest</td>
                            @for (row of panjabiSizeGuide; track row.size) {
                              <td class="border border-slate-200 py-2 px-2">{{ row.chest }}</td>
                            }
                          </tr>
                          <tr>
                            <td class="border border-slate-200 py-2 px-2 font-bold text-[#111827]">Length</td>
                            @for (row of panjabiSizeGuide; track row.size) {
                              <td class="border border-slate-200 py-2 px-2">{{ row.length }}</td>
                            }
                          </tr>
                          <tr>
                            <td class="border border-slate-200 py-2 px-2 font-bold text-[#111827]">Sleeve</td>
                            @for (row of panjabiSizeGuide; track row.size) {
                              <td class="border border-slate-200 py-2 px-2">{{ row.sleeve }}</td>
                            }
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                <!-- Description / Additional Information / Reviews Tabs -->
                <div class="pt-4 space-y-5">
                  <div class="flex flex-wrap items-center justify-center gap-2 border-b border-slate-200 pb-4">
                    <button
                      type="button"
                      (click)="panjabiPdpTab.set('desc')"
                      class="rounded-[2px] px-5 py-2 text-xs font-bold transition-colors"
                      [class]="panjabiPdpTab() === 'desc' ? 'bg-[#111827] text-white' : 'border border-slate-200 bg-white text-[#111827] hover:bg-slate-50'"
                    >
                      Description
                    </button>
                    <button
                      type="button"
                      (click)="panjabiPdpTab.set('info')"
                      class="rounded-[2px] px-5 py-2 text-xs font-bold transition-colors"
                      [class]="panjabiPdpTab() === 'info' ? 'bg-[#111827] text-white' : 'border border-slate-200 bg-white text-[#111827] hover:bg-slate-50'"
                    >
                      Additional Information
                    </button>
                    <button
                      type="button"
                      (click)="panjabiPdpTab.set('reviews')"
                      class="rounded-[2px] px-5 py-2 text-xs font-bold transition-colors"
                      [class]="panjabiPdpTab() === 'reviews' ? 'bg-[#111827] text-white' : 'border border-slate-200 bg-white text-[#111827] hover:bg-slate-50'"
                    >
                      Reviews ({{ pdpReviews().length }})
                    </button>
                  </div>

                  @if (panjabiPdpTab() === 'desc') {
                    <div class="max-w-5xl space-y-3 text-xs sm:text-[13.5px] leading-relaxed text-slate-700">
                      <h2 class="text-base font-extrabold text-[#111827]">Description</h2>
                      <p class="whitespace-pre-line">{{ prod.description || 'Crafted from breathable pre-shrunk cotton blend for refined festive and everyday comfort.' }}</p>
                    </div>
                  } @else if (panjabiPdpTab() === 'info') {
                    <div class="max-w-3xl">
                      <h2 class="text-base font-extrabold text-[#111827] mb-3">Additional Information</h2>
                      <table class="w-full border-collapse border border-slate-200 text-xs sm:text-[13px]">
                        <tbody>
                          <tr class="border-b border-slate-200">
                            <th class="w-40 bg-slate-50 px-4 py-2.5 text-left font-bold text-[#111827]">SKU</th>
                            <td class="px-4 py-2.5 text-slate-700">{{ prod.sku || prod.id }}</td>
                          </tr>
                          <tr class="border-b border-slate-200">
                            <th class="bg-slate-50 px-4 py-2.5 text-left font-bold text-[#111827]">Category</th>
                            <td class="px-4 py-2.5 text-slate-700">{{ prod.categoryName || 'Panjabi' }}</td>
                          </tr>
                          <tr class="border-b border-slate-200">
                            <th class="bg-slate-50 px-4 py-2.5 text-left font-bold text-[#111827]">Available Sizes</th>
                            <td class="px-4 py-2.5 text-slate-700">{{ panjabiSizesList(prod) }}</td>
                          </tr>
                          <tr>
                            <th class="bg-slate-50 px-4 py-2.5 text-left font-bold text-[#111827]">Color</th>
                            <td class="px-4 py-2.5 text-slate-700">{{ panjabiColorLabel(prod) }}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div class="lg:col-span-7 space-y-3">
                        @if (pdpReviews().length === 0) {
                          <p class="text-xs sm:text-sm text-slate-500">There are no reviews yet. Be the first to review this Panjabi.</p>
                        } @else {
                          @for (rev of pdpReviews(); track rev.id) {
                            <div class="rounded-[4px] border border-slate-200 p-4 space-y-1">
                              <div class="flex items-center justify-between">
                                <p class="text-xs font-bold text-[#111827]">{{ rev.reviewerName }}</p>
                                <span class="text-[11px] text-[#C59B56] font-bold">★★★★★</span>
                              </div>
                              <p class="text-xs text-slate-600">{{ rev.comment }}</p>
                            </div>
                          }
                        }
                      </div>
                      <div class="lg:col-span-5 rounded-[4px] border border-slate-200 p-4 space-y-3">
                        <p class="text-xs font-extrabold uppercase tracking-wider text-[#111827]">Write a Review</p>
                        <input
                          type="text"
                          [value]="reviewName()"
                          (input)="reviewName.set($any($event.target).value)"
                          placeholder="Your name"
                          class="w-full rounded-[3px] border border-slate-300 px-3 py-2 text-xs focus:border-[#183D35] focus:outline-none"
                        />
                        <textarea
                          rows="3"
                          [value]="reviewComment()"
                          (input)="reviewComment.set($any($event.target).value)"
                          placeholder="Share your feedback on fabric, fit, and finish..."
                          class="w-full rounded-[3px] border border-slate-300 px-3 py-2 text-xs focus:border-[#183D35] focus:outline-none"
                        ></textarea>
                        <button
                          type="button"
                          (click)="onSubmitReview(prod)"
                          class="rounded-[3px] bg-[#183D35] hover:bg-[#122F29] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors"
                        >
                          Submit Review
                        </button>
                      </div>
                    </div>
                  }
                </div>

                <!-- RELATED PRODUCTS Bar + 4-Col Grid -->
                @if (relatedProducts().length > 0) {
                  <div class="pt-4 space-y-5">
                    <div class="flex items-center justify-between bg-[#183D35] px-4 sm:px-5 py-3 text-white">
                      <h2 class="text-sm sm:text-base font-extrabold uppercase tracking-wider">
                        RELATED PRODUCTS
                      </h2>
                      <button
                        type="button"
                        (click)="openCatalog()"
                        class="inline-flex items-center gap-1 rounded-[2px] bg-[#C59B56] hover:bg-[#B38A46] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#183D35] transition-colors"
                      >
                        <span>View All</span>
                        <span>→</span>
                      </button>
                    </div>

                    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                      @for (rp of relatedProducts(); track rp.id) {
                        <app-sentrix-product-card
                          [product]="rp"
                          [variant]="'panjabi'"
                          [mobileView]="isMobileView()"
                          [currency]="currency()"
                          [primaryColor]="'#183D35'"
                          [darkMode]="false"
                          [isBn]="isBn()"
                          (viewProduct)="openProductDetail($event)"
                          (addToCart)="addProductToCart.emit($event)"
                          (buyNow)="handleBuyNow($event)"
                        />
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
          } @else {
          <!-- ======================================================== -->
          <!-- PAGE 3: SINGLE PRODUCT DETAILS PAGE (EXACT SCREENSHOT 3) -->
          <!-- ======================================================== -->
          <section [class]="isMobileView() ? 'py-3 space-y-5' : 'py-5 sm:py-7 space-y-8'">
            @if (!isNexora() && !isAmarBazar()) {
              <!-- Breadcrumb (Standard Theme) -->
              <nav class="flex flex-wrap items-center gap-1.5 text-xs" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                <button type="button" (click)="openHome()" class="inline-flex items-center gap-1 hover:underline">
                  <mat-icon class="!text-[15px] !w-4 !h-4">home</mat-icon>
                  <span>{{ isBn() ? 'হোম' : 'Home' }}</span>
                </button>
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                @if (prod.categoryName) {
                  <button type="button" (click)="selectCategoryAndBrowse(prod.categoryId || 'ALL')" class="hover:underline">
                    {{ prod.categoryName }}
                  </button>
                  <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chevron_right</mat-icon>
                }
                <span class="font-semibold truncate max-w-[200px] sm:max-w-xs" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                  {{ prod.name }}
                </span>
              </nav>
            }

            @if (isNexora() || isAmarBazar()) {
              <!-- ==================== NEXORA MART / AMAR BAZAR SHARP SINGLE PRODUCT LAYOUT ==================== -->
              <div class="max-w-[1040px] mx-auto space-y-5 sm:space-y-6">
              <!-- Nexora Clean Slash Breadcrumb -->
              <nav class="flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-600 px-0.5">
                <button type="button" (click)="openHome()" class="hover:text-[#FF6900] transition-colors">
                  {{ isBn() ? 'হোম' : 'Home' }}
                </button>
                <span class="text-slate-400">/</span>
                @if (prod.categoryName) {
                  <button type="button" (click)="selectCategoryAndBrowse(prod.categoryId || 'ALL')" class="hover:text-[#FF6900] transition-colors">
                    {{ prod.categoryName }}
                  </button>
                  <span class="text-slate-400">/</span>
                }
                <span class="font-medium text-[#FF6900] truncate max-w-[220px] sm:max-w-md">
                  {{ prod.name }}
                </span>
              </nav>

              <div class="rounded-[8px] border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs">
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                  <!-- Left Gallery with Hover Zoom + Pan + Zoom Icon + Multi-Image Thumbnails -->
                  <div class="lg:col-span-5 space-y-2.5">
                    <div
                      role="button"
                      tabindex="0"
                      class="relative aspect-square w-full max-w-[400px] mx-auto lg:mx-0 overflow-hidden rounded-[8px] border border-slate-200 bg-white flex items-center justify-center p-5 select-none"
                      [class.cursor-zoom-in]="!isMobileView()"
                      (mouseenter)="!isMobileView() && pdpZoomActive.set(true)"
                      (mousemove)="onPdpImageMouseMove($event)"
                      (mouseleave)="pdpZoomActive.set(false); pdpZoomOrigin.set('50% 50%')"
                      (click)="isMobileView() && pdpLightboxOpen.set(true)"
                      (keydown.enter)="pdpLightboxOpen.set(true)"
                      (keydown.space)="$event.preventDefault(); pdpLightboxOpen.set(true)"
                    >
                      @if (isAmarBazar() && pdpDiscountPct(prod) > 0) {
                        <span class="absolute top-3 left-3 z-10 rounded-[4px] bg-[#F48721] px-2.5 py-1 text-[11px] font-extrabold text-white tabular-nums">
                          SAVE {{ pdpDiscountPct(prod) }}%
                        </span>
                      }
                      <button
                        type="button"
                        (click)="$event.stopPropagation(); pdpLightboxOpen.set(true)"
                        (mouseenter)="$event.stopPropagation(); pdpZoomActive.set(false)"
                        [attr.aria-label]="isBn() ? 'ছবি বড় করে দেখুন' : 'Zoom product image'"
                        class="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-xs ring-1 ring-slate-200/80 hover:bg-[#FF6900] hover:text-white hover:ring-[#FF6900] transition-colors"
                      >
                        <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">search</mat-icon>
                      </button>
                      @if (pdpMainImage(prod)) {
                        <img
                          [src]="pdpMainImage(prod)"
                          [alt]="prod.name"
                          [style.transform-origin]="pdpZoomOrigin()"
                          [style.transform]="pdpZoomActive() ? 'scale(2)' : 'scale(1)'"
                          class="h-full w-full object-contain transition-transform duration-150 ease-out will-change-transform pointer-events-none"
                          referrerpolicy="no-referrer"
                        />
                      } @else {
                        <mat-icon class="!text-[72px] opacity-30">inventory_2</mat-icon>
                      }
                    </div>

                    <!-- Small Thumbnails Below When Product Has Multiple Images -->
                    @if (pdpGalleryImages(prod).length > 1) {
                      <div class="flex flex-wrap items-center gap-2 max-w-[400px] mx-auto lg:mx-0">
                        @for (thumb of pdpGalleryImages(prod); track $index) {
                          <button
                            type="button"
                            (click)="pdpSelectedThumbIdx.set($index); pdpZoomActive.set(false); pdpZoomOrigin.set('50% 50%')"
                            [attr.aria-label]="'Product photo ' + ($index + 1)"
                            class="h-14 w-14 overflow-hidden rounded-[6px] border bg-white p-1 transition-all"
                            [class]="pdpSelectedThumbIdx() === $index ? 'border-[#FF6900] ring-1 ring-[#FF6900]/35' : 'border-slate-200 hover:border-slate-400'"
                          >
                            <img [src]="thumb" [alt]="prod.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                          </button>
                        }
                      </div>
                    }
                  </div>

                  <!-- Right Sharp Buy Box (Proportion-Matched Thicker Buttons) -->
                  <div class="lg:col-span-7 space-y-3.5 pt-0.5">
                    <span
                      class="inline-block rounded-[4px] border px-2.5 py-0.5 text-[11px] font-bold"
                      [class]="prod.stockQty > 0 ? 'border-emerald-200 bg-emerald-50 text-[#008A20]' : 'border-rose-200 bg-rose-50 text-[#CC0000]'"
                    >
                      {{ prod.stockQty > 0 ? (isBn() ? 'স্টকে আছে' : 'In Stock') : (isBn() ? 'স্টক শেষ' : 'Out of Stock') }}
                    </span>

                    <h1 class="text-xl sm:text-[22px] font-bold text-[#111827] leading-snug max-w-[520px]">
                      {{ prod.name }}
                    </h1>

                    <div class="flex items-baseline gap-2.5 tabular-nums">
                      <span class="text-xl sm:text-[22px] font-extrabold text-[#111827]">
                        {{ pdpEffectivePrice(prod) | number:'1.0-0' }}{{ currency() }}
                      </span>
                      @if (prod.regularPrice > pdpEffectivePrice(prod)) {
                        <span class="text-sm text-slate-400 line-through">
                          {{ prod.regularPrice | number:'1.0-0' }}{{ currency() }}
                        </span>
                      }
                    </div>

                    @if (prod.variants?.length) {
                      <div class="space-y-1.5 pt-1">
                        <p class="text-xs font-bold text-slate-700">{{ isBn() ? 'ভ্যারিয়েন্ট' : 'Options' }}</p>
                        <div class="flex flex-wrap gap-2">
                          @for (v of prod.variants; track v.sku) {
                            <button
                              type="button"
                              (click)="pdpSelectedVariant.set(v)"
                              class="rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition-colors"
                              [class]="pdpSelectedVariant()?.sku === v.sku ? 'border-[#FF6900] bg-[#FF6900]/10 text-[#FF6900]' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'"
                            >
                              {{ v.size }}{{ v.color ? ' · ' + v.color : '' }}
                            </button>
                          }
                        </div>
                      </div>
                    }

                    @if (isAmarBazar()) {
                      <!-- Amar Bazar Exact Single Product Buy Box (Screenshot 3) -->
                      <div class="w-full space-y-3 pt-2">
                        <!-- Row 1: Stepper + ADD TO CART + BUY NOW -->
                        <div class="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                          <div class="inline-flex h-11 items-center rounded-[5px] border border-slate-300 bg-white overflow-hidden shrink-0">
                            <button type="button" (click)="pdpQty.set(pdpQty() > 1 ? pdpQty() - 1 : 1)" class="flex h-full w-9 items-center justify-center text-base font-bold text-[#111827] hover:bg-slate-50">−</button>
                            <span class="w-9 text-center text-sm font-bold tabular-nums text-[#111827]">{{ pdpQty() }}</span>
                            <button type="button" (click)="pdpQty.set(pdpQty() + 1)" class="flex h-full w-9 items-center justify-center text-base font-bold text-[#111827] hover:bg-slate-50">+</button>
                          </div>

                          <button
                            type="button"
                            (click)="addPdpToCart(prod, false)"
                            class="inline-flex flex-1 h-11 items-center justify-center gap-1.5 rounded-[5px] bg-[#F48721] hover:bg-[#e07615] px-4 text-xs sm:text-[13px] font-extrabold uppercase tracking-wide text-white transition-colors whitespace-nowrap"
                          >
                            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">shopping_bag</mat-icon>
                            <span>{{ isBn() ? 'কার্টে যোগ করুন' : 'ADD TO CART' }}</span>
                          </button>

                          <button
                            type="button"
                            (click)="addPdpToCart(prod, true)"
                            class="inline-flex flex-1 h-11 items-center justify-center gap-1.5 rounded-[5px] bg-[#000000] hover:bg-[#191A1A] px-4 text-xs sm:text-[13px] font-extrabold uppercase tracking-wide text-white transition-colors whitespace-nowrap"
                          >
                            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">shopping_cart_checkout</mat-icon>
                            <span>{{ isBn() ? 'এখনই কিনুন' : 'BUY NOW' }}</span>
                          </button>
                        </div>

                        <!-- Row 2: Order On WhatsApp + Call For Order -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <a
                            [href]="whatsappUrl()"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="inline-flex h-10 items-center justify-center gap-1.5 rounded-[5px] bg-[#16A34A] hover:bg-[#15803D] px-4 text-xs font-bold text-white transition-colors"
                          >
                            <mat-icon class="!text-[16px] !w-4 !h-4">chat</mat-icon>
                            <span>Order On WhatsApp</span>
                          </a>
                          <a
                            [href]="'tel:' + (cfg().sections.footer.contactPhone || '01700000000')"
                            class="inline-flex h-10 items-center justify-center gap-1.5 rounded-[5px] bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 text-xs font-bold text-white transition-colors"
                          >
                            <mat-icon class="!text-[16px] !w-4 !h-4">call</mat-icon>
                            <span>Call For Order</span>
                          </a>
                        </div>
                      </div>
                    } @else {
                    <!-- Constrained Width & Thicker Height CTAs Matching Reference -->
                    <div class="w-full max-w-[430px] space-y-2.5 pt-1.5">
                      <div class="flex items-center gap-2.5">
                        <div
                          class="inline-flex h-12 items-center rounded-[5px] border bg-white overflow-hidden"
                          [style.border-color]="isAmarBazar() ? '#F48721' : '#FF6900'"
                        >
                          <button
                            type="button"
                            (click)="pdpQty.set(pdpQty() > 1 ? pdpQty() - 1 : 1)"
                            class="flex h-full w-9 items-center justify-center text-base font-bold text-[#111827] hover:bg-orange-50 transition-colors"
                          >
                            −
                          </button>
                          <span class="w-10 text-center text-sm font-bold tabular-nums text-[#111827]">{{ pdpQty() }}</span>
                          <button
                            type="button"
                            (click)="pdpQty.set(pdpQty() + 1)"
                            class="flex h-full w-9 items-center justify-center text-base font-bold text-[#111827] hover:bg-orange-50 transition-colors"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          (click)="addPdpToCart(prod, false)"
                          class="inline-flex flex-1 h-12 items-center justify-center gap-2 rounded-[5px] px-5 text-[14.5px] font-bold text-white transition-colors"
                          [class]="isAmarBazar() ? 'bg-[#F48721] hover:bg-[#e07615]' : 'bg-[#FF6900] hover:bg-[#E65000]'"
                        >
                          <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">shopping_cart</mat-icon>
                          <span>{{ isBn() ? 'কার্টে যোগ করুন' : 'Add To Cart' }}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        (click)="addPdpToCart(prod, true)"
                        class="inline-flex w-full h-12 items-center justify-center gap-2 rounded-[5px] px-5 text-[14.5px] font-bold text-white transition-colors"
                        [class]="isAmarBazar() ? 'bg-[#041F1E] hover:bg-black' : 'bg-[#000000] hover:bg-[#191A1A]'"
                      >
                        <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">payments</mat-icon>
                        <span>{{ isBn() ? 'অর্ডার করুন' : 'Order Now' }}</span>
                      </button>
                    </div>
                    }
                  </div>
                </div>
              </div>

              <!-- Sharp Tabs + White Content Box -->
              <div class="space-y-0">
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    (click)="pdpTab.set('desc')"
                    class="rounded-t-[4px] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
                    [class]="pdpTab() === 'desc' ? 'bg-[#041F1E] text-white' : 'bg-white border border-b-0 border-slate-200 text-[#111827] hover:bg-slate-50'"
                  >
                    {{ isBn() ? 'বিবরণ' : 'DESCRIPTION' }}
                  </button>
                  <button
                    type="button"
                    (click)="pdpTab.set('reviews')"
                    class="rounded-t-[4px] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
                    [class]="pdpTab() === 'reviews' ? 'bg-[#041F1E] text-white' : 'bg-white border border-b-0 border-slate-200 text-[#111827] hover:bg-slate-50'"
                  >
                    {{ isBn() ? 'রিভিউ' : 'REVIEWS' }} ({{ pdpReviews().length }})
                  </button>
                </div>
                <div class="rounded-b-[6px] rounded-tr-[6px] border border-slate-200 bg-white p-5 sm:p-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  @if (pdpTab() === 'desc') {
                    <p>{{ prod.description || (isBn() ? 'প্রিমিয়াম কোয়ালিটি পণ্য।' : 'Premium quality product crafted for everyday use.') }}</p>
                  } @else {
                    @if (pdpReviews().length === 0) {
                      <p class="text-slate-500">{{ isBn() ? 'এখনো কোনো রিভিউ নেই।' : 'There are no reviews yet.' }}</p>
                    } @else {
                      <div class="space-y-3">
                        @for (rev of pdpReviews(); track rev.id) {
                          <div class="border-b border-slate-100 pb-3 last:border-0">
                            <p class="font-bold text-[#111827]">{{ rev.reviewerName }}</p>
                            <p class="text-xs text-slate-600 mt-0.5">{{ rev.comment }}</p>
                          </div>
                        }
                      </div>
                    }
                  }
                </div>
              </div>

              <!-- Related Products -->
              @if (relatedProducts().length > 0) {
                @if (isAmarBazar()) {
                  <div class="space-y-4">
                    <div class="flex items-center justify-between">
                      <h2 class="text-lg sm:text-xl font-extrabold text-[#111827] tracking-tight">
                        {{ isBn() ? 'সম্পর্কিত পণ্য' : 'Related Products' }}
                      </h2>
                      <div class="flex items-center gap-2">
                        <button
                          type="button"
                          (click)="openCatalog()"
                          aria-label="Previous"
                          class="flex h-7 w-7 items-center justify-center rounded-full bg-[#F48721] text-white hover:brightness-110 transition-all"
                        >
                          <mat-icon class="!text-[16px] !w-4 !h-4">chevron_left</mat-icon>
                        </button>
                        <button
                          type="button"
                          (click)="openCatalog()"
                          aria-label="Next"
                          class="flex h-7 w-7 items-center justify-center rounded-full bg-[#F48721] text-white hover:brightness-110 transition-all"
                        >
                          <mat-icon class="!text-[16px] !w-4 !h-4">chevron_right</mat-icon>
                        </button>
                      </div>
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                      @for (rp of relatedProducts().slice(0, 4); track rp.id) {
                        <app-sentrix-product-card
                          [product]="rp"
                          [variant]="'amar-bazar'"
                          [mobileView]="isMobileView()"
                          [currency]="currency()"
                          [primaryColor]="'#F48721'"
                          [darkMode]="false"
                          [isBn]="isBn()"
                          (viewProduct)="openProductDetail($event)"
                          (addToCart)="addProductToCart.emit($event)"
                          (buyNow)="handleBuyNow($event)"
                        />
                      }
                    </div>
                  </div>
                } @else {
                  <div class="space-y-4">
                    <div class="flex items-center justify-between gap-2 rounded-[7px] bg-[#FF6900] px-4 py-2.5 text-white">
                      <h2 class="text-base sm:text-lg font-bold tracking-tight">
                        {{ isBn() ? 'সম্পর্কিত পণ্য' : 'Related products' }}
                      </h2>
                      <button
                        type="button"
                        (click)="openCatalog()"
                        class="inline-flex items-center gap-1 rounded-[5px] bg-white px-3 py-1 text-[11px] font-bold text-[#111827] hover:bg-white/90"
                      >
                        <span>{{ isBn() ? 'সব দেখুন' : 'View all' }}</span>
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">arrow_forward</mat-icon>
                      </button>
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                      @for (rp of relatedProducts(); track rp.id) {
                        <app-sentrix-product-card
                          [product]="rp"
                          [variant]="'nexora'"
                          [mobileView]="isMobileView()"
                          [currency]="currency()"
                          [primaryColor]="primaryColor()"
                          [darkMode]="effectiveDarkMode()"
                          [isBn]="isBn()"
                          [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                          [ratingAvg]="ratingFor(rp.id).avg"
                          [ratingCount]="ratingFor(rp.id).count"
                          [soldCount]="soldCountFor(rp)"
                          [wishlisted]="wishlistIds().has(rp.id)"
                          (viewProduct)="openProductDetail($event)"
                          (addToCart)="addProductToCart.emit($event)"
                          (buyNow)="handleBuyNow($event)"
                          (toggleWishlist)="toggleWishlist($event)"
                        />
                      }
                    </div>
                  </div>
                }
              }
              </div>
            } @else {
            <!-- 2-Column Product Hero -->
            <div [class]="isMobileView() ? 'grid grid-cols-1 gap-4 items-start' : 'grid gap-8 lg:grid-cols-12 items-start'">
              <!-- Left Image Gallery -->
              <div [class]="isMobileView() ? 'space-y-2.5' : 'lg:col-span-5 space-y-3'">
                <div
                  role="button"
                  tabindex="0"
                  class="relative aspect-square w-full overflow-hidden rounded-2xl border flex items-center justify-center select-none"
                  [class]="(isMobileView() ? 'p-3 ' : 'p-6 ') + (effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200/90 bg-white')"
                  [class.cursor-zoom-in]="!isMobileView()"
                  (mouseenter)="!isMobileView() && pdpZoomActive.set(true)"
                  (mousemove)="onPdpImageMouseMove($event)"
                  (mouseleave)="pdpZoomActive.set(false); pdpZoomOrigin.set('50% 50%')"
                  (click)="isMobileView() && pdpLightboxOpen.set(true)"
                  (keydown.enter)="pdpLightboxOpen.set(true)"
                  (keydown.space)="$event.preventDefault(); pdpLightboxOpen.set(true)"
                >
                  @if (pdpDiscountPct(prod) > 0) {
                    <span
                      class="absolute top-3 left-3 z-10 rounded-lg px-2.5 py-1 text-xs font-extrabold text-white tabular-nums"
                      [style.background-color]="primaryColor()"
                    >
                      {{ pdpDiscountPct(prod) }}% OFF
                    </span>
                  }
                  <button
                    type="button"
                    (click)="$event.stopPropagation(); pdpLightboxOpen.set(true)"
                    (mouseenter)="$event.stopPropagation(); pdpZoomActive.set(false)"
                    [attr.aria-label]="isBn() ? 'ছবি বড় করে দেখুন' : 'Zoom product image'"
                    class="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full shadow-xs transition-colors"
                    [class]="effectiveDarkMode() ? 'bg-black/60 text-white hover:bg-black/80' : 'bg-white/90 text-slate-800 ring-1 ring-slate-200/80 hover:bg-slate-100'"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">search</mat-icon>
                  </button>
                  @if (pdpMainImage(prod)) {
                    <img
                      [src]="pdpMainImage(prod)"
                      [alt]="prod.name"
                      [style.transform-origin]="pdpZoomOrigin()"
                      [style.transform]="pdpZoomActive() ? 'scale(2)' : 'scale(1)'"
                      class="h-full w-full object-contain transition-transform duration-150 ease-out will-change-transform pointer-events-none"
                      referrerpolicy="no-referrer"
                    />
                  } @else {
                    <mat-icon class="!text-[72px] opacity-30">inventory_2</mat-icon>
                  }
                </div>

                <!-- Thumbnails (When Product Has Multiple Images) -->
                @if (pdpGalleryImages(prod).length > 1) {
                  <div class="flex flex-wrap items-center gap-2.5">
                    @for (thumb of pdpGalleryImages(prod); track $index) {
                      <button
                        type="button"
                        (click)="pdpSelectedThumbIdx.set($index); pdpZoomActive.set(false); pdpZoomOrigin.set('50% 50%')"
                        class="h-16 w-16 overflow-hidden rounded-xl border p-1.5 transition-all"
                        [class]="effectiveDarkMode() ? 'bg-[#151821]' : 'bg-white'"
                        [style.border-color]="pdpSelectedThumbIdx() === $index ? primaryColor() : (effectiveDarkMode() ? 'rgba(255,255,255,0.12)' : '#e2e8f0')"
                      >
                        <img [src]="thumb" [alt]="prod.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                      </button>
                    }
                  </div>
                }
              </div>

              <!-- Right Contiguous Purchase Module -->
              <div [class]="isMobileView() ? 'space-y-4' : 'lg:col-span-7 space-y-5'">
                <div class="flex items-start justify-between gap-3">
                  <div class="space-y-1 min-w-0">
                    <span class="text-xs font-bold" [style.color]="primaryColor()">
                      {{ prod.categoryName || resolvedBrandName() }}
                    </span>
                    <h1
                      class="font-extrabold tracking-tight"
                      [class]="(isMobileView() ? 'text-lg leading-snug ' : 'text-xl sm:text-2xl lg:text-3xl ') + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')"
                    >
                      {{ prod.name }}
                    </h1>
                    @if (prod.description) {
                      <p class="text-xs sm:text-sm line-clamp-2" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                        {{ prod.description }}
                      </p>
                    }
                  </div>

                  <!-- Wishlist + Share Circular Buttons -->
                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      (click)="toggleWishlist(prod.id)"
                      [attr.aria-label]="isBn() ? 'উইশলিস্ট' : 'Wishlist'"
                      class="flex h-9 w-9 items-center justify-center rounded-full border transition-colors"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04]' : 'border-slate-200 bg-white'"
                      [style.color]="wishlistIds().has(prod.id) ? primaryColor() : ''"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                        {{ wishlistIds().has(prod.id) ? 'favorite' : 'favorite_border' }}
                      </mat-icon>
                    </button>
                    <button
                      type="button"
                      (click)="shareProduct(prod)"
                      [attr.aria-label]="isBn() ? 'শেয়ার করুন' : 'Share product'"
                      class="flex h-9 w-9 items-center justify-center rounded-full border transition-colors"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-white/[0.04] text-slate-300' : 'border-slate-200 bg-white text-slate-600'"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">share</mat-icon>
                    </button>
                  </div>
                </div>

                <!-- Stars + Reviews + Sold -->
                <div class="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <div class="flex items-center text-amber-500">
                    <mat-icon class="!text-[16px] !w-4 !h-4">star</mat-icon>
                    <mat-icon class="!text-[16px] !w-4 !h-4">star</mat-icon>
                    <mat-icon class="!text-[16px] !w-4 !h-4">star</mat-icon>
                    <mat-icon class="!text-[16px] !w-4 !h-4">star</mat-icon>
                    <mat-icon class="!text-[16px] !w-4 !h-4">star_half</mat-icon>
                  </div>
                  <span class="font-bold">{{ ratingFor(prod.id).avg }}</span>
                  <span class="opacity-55">|</span>
                  <span class="opacity-70">({{ pdpReviews().length }} {{ isBn() ? 'রিভিউ' : 'reviews' }})</span>
                  <span class="opacity-55">|</span>
                  <span class="opacity-70">{{ soldCountFor(prod) }}+ {{ isBn() ? 'বিক্রিত' : 'sold' }}</span>
                </div>

                <!-- Price Line -->
                <div class="flex items-baseline gap-3 border-y py-4 tabular-nums" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-200/80'">
                  <span class="text-2xl sm:text-3xl font-black" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-950'">
                    {{ currency() }}{{ pdpEffectivePrice(prod) | number }}
                  </span>
                  @if (prod.regularPrice > pdpEffectivePrice(prod)) {
                    <span class="text-base line-through" [class]="effectiveDarkMode() ? 'text-slate-500' : 'text-slate-400'">
                      {{ currency() }}{{ prod.regularPrice | number }}
                    </span>
                  }
                </div>

                <!-- Variants Selector (Size / Color) -->
                @if (prod.variants && prod.variants.length > 0) {
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="text-xs font-semibold w-16" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                      {{ isBn() ? 'ভ্যারিয়েন্ট:' : 'Size / Opt:' }}
                    </span>
                    <div class="flex flex-wrap gap-2">
                      @for (v of prod.variants; track v.sku) {
                        <button
                          type="button"
                          (click)="pdpSelectedVariant.set(v)"
                          class="rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-all"
                          [class]="
                            pdpSelectedVariant()?.sku === v.sku
                              ? ''
                              : effectiveDarkMode()
                                ? 'border-white/15 bg-white/[0.04] text-slate-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          "
                          [style.border-color]="pdpSelectedVariant()?.sku === v.sku ? primaryColor() : ''"
                          [style.color]="pdpSelectedVariant()?.sku === v.sku ? primaryColor() : ''"
                          [style.background-color]="pdpSelectedVariant()?.sku === v.sku ? primarySoft() : ''"
                        >
                          {{ v.size }}{{ v.color ? ' · ' + v.color : '' }}
                        </button>
                      }
                    </div>
                  </div>
                }

                <!-- Quantity Stepper + Stock Status -->
                <div class="flex items-center gap-4">
                  <span class="text-xs font-semibold w-16" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                    {{ isBn() ? 'পরিমাণ:' : 'Quantity:' }}
                  </span>
                  <div class="inline-flex items-center rounded-xl border" [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200 bg-white'">
                    <button
                      type="button"
                      (click)="pdpQty.set(pdpQty() > 1 ? pdpQty() - 1 : 1)"
                      class="flex h-9 w-9 items-center justify-center text-sm font-bold"
                    >
                      −
                    </button>
                    <span class="w-10 text-center text-sm font-bold tabular-nums">{{ pdpQty() }}</span>
                    <button
                      type="button"
                      (click)="pdpQty.set(pdpQty() + 1)"
                      class="flex h-9 w-9 items-center justify-center text-sm font-bold"
                    >
                      +
                    </button>
                  </div>
                  <span
                    class="text-xs font-bold"
                    [class]="prod.stockQty > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'"
                  >
                    {{ prod.stockQty > 0 ? (isBn() ? 'স্টকে আছে' : 'In Stock') : (isBn() ? 'স্টক শেষ' : 'Out of Stock') }}
                  </span>
                </div>

                <!-- Dual Primary CTAs: Solid Add to Cart + Outlined Buy Now -->
                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5 pt-1' : 'flex flex-wrap items-center gap-3 pt-1'">
                  <button
                    type="button"
                    (click)="addPdpToCart(prod, false)"
                    [class]="isMobileView()
                      ? 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95'
                      : 'inline-flex flex-1 sm:flex-none sm:min-w-[185px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95'"
                    [style.background-color]="primaryColor()"
                  >
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">shopping_bag</mat-icon>
                    <span>{{ isBn() ? 'কার্টে যোগ করুন' : 'Add to Cart' }}</span>
                  </button>

                  @if (cfg().themeSettings.storeSettings.showBuyNowButton) {
                    <button
                      type="button"
                      (click)="addPdpToCart(prod, true)"
                      [class]="isMobileView()
                        ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-bold transition-colors'
                        : 'inline-flex flex-1 sm:flex-none sm:min-w-[185px] items-center justify-center gap-2 rounded-xl border-2 px-6 py-2.5 text-xs sm:text-sm font-bold transition-colors'"
                      [style.border-color]="primaryColor()"
                      [style.color]="primaryColor()"
                    >
                      <span>{{ isBn() ? 'এখনই কিনুন' : 'Buy Now' }}</span>
                    </button>
                  }
                </div>

                <!-- Store Assurance Card (Single-Store Adaptation of Screenshot 3) -->
                <div
                  class="rounded-2xl border p-4 space-y-2.5"
                  [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200/90 bg-slate-50/70'"
                >
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                      <span
                        class="flex h-9 w-9 items-center justify-center rounded-xl text-white font-bold text-xs"
                        [style.background-color]="primaryColor()"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">verified</mat-icon>
                      </span>
                      <div>
                        <p class="text-[11px]" [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                          {{ isBn() ? 'অফিশিয়াল স্টোর' : 'Official Store' }}
                        </p>
                        <p class="text-xs sm:text-sm font-bold flex items-center gap-1" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                          <span>{{ resolvedBrandName() }}</span>
                          <mat-icon class="!text-[14px] !w-3.5 !h-3.5 text-blue-500">verified</mat-icon>
                        </p>
                      </div>
                    </div>
                    <span class="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                      <mat-icon class="!text-[15px] !w-4 !h-4">star</mat-icon>
                      <span>4.9</span>
                    </span>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-200/80'">
                    <button type="button" (click)="openCatalog()" class="font-bold hover:underline" [style.color]="primaryColor()">
                      {{ isBn() ? 'স্টোরের সব পণ্য দেখুন' : 'Visit Store' }}
                    </button>
                    <span [class]="effectiveDarkMode() ? 'text-slate-400' : 'text-slate-500'">
                      {{ isBn() ? 'সম্ভাব্য ডেলিভারি:' : 'Est. delivery:' }}
                      {{ tenant()?.deliveryConfig?.estimatedDaysInside || '1-3 days' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Tabs: Description | Reviews | Delivery & Return -->
            <div class="space-y-4">
              <div
                class="flex items-center border-b overflow-x-auto whitespace-nowrap [scrollbar-width:none]"
                [class]="(isMobileView() ? 'gap-4 ' : 'gap-6 ') + (effectiveDarkMode() ? 'border-white/10' : 'border-slate-200')"
              >
                <button
                  type="button"
                  (click)="pdpTab.set('desc')"
                  class="pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors"
                  [style.border-color]="pdpTab() === 'desc' ? primaryColor() : 'transparent'"
                  [style.color]="pdpTab() === 'desc' ? primaryColor() : ''"
                >
                  {{ isBn() ? 'বিস্তারিত বিবরণ' : 'Description' }}
                </button>
                <button
                  type="button"
                  (click)="pdpTab.set('reviews')"
                  class="pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors"
                  [style.border-color]="pdpTab() === 'reviews' ? primaryColor() : 'transparent'"
                  [style.color]="pdpTab() === 'reviews' ? primaryColor() : ''"
                >
                  {{ isBn() ? 'রিভিউ' : 'Reviews' }} ({{ pdpReviews().length }})
                </button>
                <button
                  type="button"
                  (click)="pdpTab.set('delivery')"
                  class="pb-3 text-xs sm:text-sm font-bold border-b-2 transition-colors"
                  [style.border-color]="pdpTab() === 'delivery' ? primaryColor() : 'transparent'"
                  [style.color]="pdpTab() === 'delivery' ? primaryColor() : ''"
                >
                  {{ isBn() ? 'ডেলিভারি ও রিটার্ন' : 'Delivery & Return' }}
                </button>
              </div>

              @if (pdpTab() === 'desc') {
                <div class="max-w-3xl space-y-3 text-xs sm:text-sm leading-relaxed" [class]="effectiveDarkMode() ? 'text-slate-300' : 'text-slate-600'">
                  <h3 class="text-sm font-extrabold" [class]="effectiveDarkMode() ? 'text-white' : 'text-slate-900'">
                    {{ isBn() ? 'পণ্যের সারসংক্ষেপ' : 'Summary' }}
                  </h3>
                  <p>
                    {{ prod.description || (isBn()
                      ? 'উচ্চমানের উপকরণ ও নিখুঁত ফিনিশিংয়ে তৈরি এই পণ্যটি দৈনন্দিন ব্যবহারের জন্য নির্ভরযোগ্য। সারা বাংলাদেশে দ্রুত ক্যাশ অন ডেলিভারি সুবিধা রয়েছে।'
                      : 'Crafted with premium materials and strict quality inspection for everyday reliability. Available with fast nationwide Cash on Delivery across Bangladesh.') }}
                  </p>
                </div>
              } @else if (pdpTab() === 'reviews') {
                <div [class]="isMobileView() ? 'grid grid-cols-1 gap-4' : 'grid gap-6 lg:grid-cols-12'">
                  <div [class]="isMobileView() ? 'space-y-3' : 'lg:col-span-7 space-y-3'">
                    @if (pdpReviews().length === 0) {
                      <p class="text-xs opacity-70">{{ isBn() ? 'এখনো কোনো রিভিউ নেই — প্রথম রিভিউ দিন!' : 'No reviews yet. Be the first to review this product!' }}</p>
                    } @else {
                      @for (rev of pdpReviews(); track rev.id) {
                        <div class="rounded-xl border p-4 space-y-1.5" [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'">
                          <div class="flex items-center justify-between">
                            <span class="text-xs font-bold">{{ rev.reviewerName }}</span>
                            <span class="text-xs font-bold text-amber-500">★ {{ rev.rating }}/5</span>
                          </div>
                          <p class="text-xs opacity-80">{{ rev.comment }}</p>
                        </div>
                      }
                    }
                  </div>
                  <div
                    class="rounded-2xl border p-4 space-y-3"
                    [class]="(isMobileView() ? '' : 'lg:col-span-5 ') + (effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white')"
                  >
                    <p class="text-xs font-bold">{{ isBn() ? 'আপনার রিভিউ লিখুন' : 'Write a Review' }}</p>
                    <input
                      type="text"
                      [value]="reviewName()"
                      (input)="reviewName.set($any($event.target).value)"
                      [placeholder]="isBn() ? 'আপনার নাম' : 'Your name'"
                      class="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                    />
                    <textarea
                      rows="3"
                      [value]="reviewComment()"
                      (input)="reviewComment.set($any($event.target).value)"
                      [placeholder]="isBn() ? 'পণ্যটি কেমন লেগেছে লিখুন...' : 'Share your experience...'"
                      class="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                      [class]="effectiveDarkMode() ? 'border-white/15 bg-[#0f1117] text-white' : 'border-slate-200 bg-slate-50 text-slate-900'"
                    ></textarea>
                    <button
                      type="button"
                      (click)="onSubmitReview(prod)"
                      class="rounded-xl px-4 py-2 text-xs font-bold text-white"
                      [style.background-color]="primaryColor()"
                    >
                      {{ isBn() ? 'রিভিউ জমা দিন' : 'Submit Review' }}
                    </button>
                  </div>
                </div>
              } @else {
                <div [class]="isMobileView() ? 'grid grid-cols-1 gap-3 text-xs' : 'grid gap-4 sm:grid-cols-2 max-w-3xl text-xs'">
                  <div class="rounded-xl border p-4 space-y-1" [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'">
                    <p class="font-bold">{{ isBn() ? 'ঢাকার ভেতরে ডেলিভারি' : 'Inside Dhaka Delivery' }}</p>
                    <p class="opacity-75">{{ currency() }}{{ tenant()?.deliveryConfig?.insideDhakaCharge ?? 60 }} · {{ tenant()?.deliveryConfig?.estimatedDaysInside || '1-2 Days' }}</p>
                  </div>
                  <div class="rounded-xl border p-4 space-y-1" [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200 bg-white'">
                    <p class="font-bold">{{ isBn() ? 'ঢাকার বাইরে ডেলিভারি' : 'Outside Dhaka Delivery' }}</p>
                    <p class="opacity-75">{{ currency() }}{{ tenant()?.deliveryConfig?.outsideDhakaCharge ?? 120 }} · {{ tenant()?.deliveryConfig?.estimatedDaysOutside || '2-5 Days' }}</p>
                  </div>
                </div>
              }
            </div>

            <!-- You May Also Like (4-Column Desktop / 2-Column Mobile Related Products Grid) -->
            @if (relatedProducts().length > 0) {
              <div class="space-y-3.5 pt-2">
                <div class="flex items-center justify-between">
                  <h2 [class]="(isMobileView() ? 'text-base ' : 'text-lg ') + 'font-extrabold ' + (effectiveDarkMode() ? 'text-white' : 'text-slate-900')">
                    {{ isBn() ? 'আপনার আরও পছন্দ হতে পারে' : 'You may also like' }}
                  </h2>
                  <button
                    type="button"
                    (click)="openCatalog()"
                    class="text-xs font-bold hover:underline"
                    [style.color]="primaryColor()"
                  >
                    {{ isBn() ? 'সব দেখুন' : 'View all' }}
                  </button>
                </div>
                <div [class]="isMobileView() ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-4 gap-4'">
                  @for (rp of relatedProducts(); track rp.id) {
                    <app-sentrix-product-card
                      [product]="rp"
                      [currency]="currency()"
                      [primaryColor]="primaryColor()"
                      [darkMode]="effectiveDarkMode()"
                      [isBn]="isBn()"
                      [showBuyNow]="cfg().themeSettings.storeSettings.showBuyNowButton"
                      [ratingAvg]="ratingFor(rp.id).avg"
                      [ratingCount]="ratingFor(rp.id).count"
                      [soldCount]="soldCountFor(rp)"
                      [wishlisted]="wishlistIds().has(rp.id)"
                      (viewProduct)="openProductDetail($event)"
                      (addToCart)="addProductToCart.emit($event)"
                      (buyNow)="handleBuyNow($event)"
                      (toggleWishlist)="toggleWishlist($event)"
                    />
                  }
                </div>
              </div>
            }
            }
          </section>
          }
        } @else if (activePage() === 'account') {
          <!-- ======================================================== -->
          <!-- PAGE 6: CUSTOMER ACCOUNT PORTAL (LAZY-LOADED VIA @DEFER) -->
          <!-- ======================================================== -->
          <div [class]="isPanjabi() ? (isMobileView() ? 'w-full px-3.5' : 'mx-auto w-full max-w-[1260px] px-4 sm:px-6') : ''">
            @defer {
              <app-sentrix-customer-portal
                [storeName]="resolvedBrandName()"
                [currency]="currency()"
                [primaryColor]="primaryColor()"
                [primarySoft]="primarySoft()"
                [darkMode]="effectiveDarkMode()"
                [isBn]="isBn()"
                [isMobileView]="isMobileView()"
                [initialTab]="activePortalTab()"
                [products]="products()"
                [wishlistIds]="wishlistIds()"
                [cart]="cart()"
                [cartCount]="cartCount()"
                (goHome)="openHome()"
                (openCheckout)="openCheckout()"
                (viewProduct)="openProductDetail($event)"
                (addToCart)="addProductToCart.emit($event)"
                (buyNow)="handleBuyNow($event)"
                (toggleWishlist)="toggleWishlist($event)"
                (logoutRequested)="openAuthModal('logout')"
              />
            } @placeholder {
              <div class="py-16 text-center space-y-2 opacity-70">
                <div class="mx-auto h-8 w-8 rounded-full border-2 border-current border-t-transparent animate-spin" [style.color]="primaryColor()"></div>
                <p class="text-xs font-semibold">{{ isBn() ? 'অ্যাকাউন্ট ড্যাশবোর্ড লোড হচ্ছে...' : 'Loading your account portal...' }}</p>
              </div>
            }
          </div>
        } @else {
          <!-- ======================================================== -->
          <!-- PAGE 4 (CHECKOUT) & PAGE 5 (ORDER CONFIRMED WELCOME)     -->
          <!-- ======================================================== -->
          <div [class]="isPanjabi() ? (isMobileView() ? 'w-full px-3.5' : 'mx-auto w-full max-w-[1260px] px-4 sm:px-6') : ''">
            <app-sentrix-checkout-and-confirm
              [mode]="activePage() === 'confirmed' ? 'confirmed' : 'checkout'"
              [tenant]="tenant()"
              [storeSlug]="storeSlug() || tenant()?.slug || ''"
              [storeName]="resolvedBrandName()"
              [hotline]="cfg().sections.header.hotlineNumber"
              [currency]="currency()"
              [primaryColor]="primaryColor()"
              [primarySoft]="primarySoft()"
              [darkMode]="effectiveDarkMode()"
              [isBn]="isBn()"
              [isMobileView]="isMobileView()"
              [cart]="cart()"
              [checkoutForm]="checkoutForm()"
              [subtotal]="cartSubtotal()"
              [deliveryCharge]="deliveryCharge()"
              [discountAmount]="discountAmount()"
              [grandTotal]="grandTotal()"
              [offers]="offers()"
              [appliedOffer]="appliedOffer()"
              [liveFraudResult]="liveFraudResult()"
              [codRestricted]="codRestricted()"
              [shieldBlockReason]="shieldBlockReason()"
              [submitting]="submittingOrder()"
              [customerEmail]="customerEmail()"
              [addressTag]="addressTag()"
              [selectedAreaId]="selectedAreaId()"
              [selectedGateway]="selectedGateway()"
              [trxReference]="trxReference()"
              [confirmedOrder]="confirmedOrderView()"
              [autoAccountCreated]="customerAuth.lastAutoAccountBanner()"
              (goHome)="openHome()"
              (goCatalog)="openCatalog()"
              (openDashboard)="openCustomerPortal('orders')"
              (qtyChange)="updateCartQty.emit($event)"
              (zoneChange)="checkoutZoneChange.emit($event)"
              (areaChange)="onCheckoutAreaChange($event)"
              (addressTagChange)="addressTag.set($event)"
              (customerEmailChange)="customerEmail.set($event)"
              (paymentMethodChange)="onCheckoutPaymentChange($event)"
              (trxReferenceChange)="onTrxReferenceChange($event)"
              (applyCoupon)="applyCoupon.emit($event)"
              (clearCoupon)="clearCoupon.emit()"
              (submitRequested)="submitOrderRequested.emit()"
            />
          </div>
        }
      </main>

      <!-- ==================== SIGNATURE SOFT-TINTED FOOTER (EXACT REF 1 LAYOUT) ==================== -->
      @if (cfg().sections.footer.visible && isVisibleOnCurrentDevice('footer')) {
        <footer
          id="store-footer"
          class="builder-section-frame relative mt-10 border-t overflow-hidden"
          [class.is-preview-clickable]="previewMode()"
          [class.is-selected]="previewMode() && selectedSection() === 'footer'"
          [class.pb-20]="isMobileView()"
          [class.border-white/10]="effectiveDarkMode() && !isPanjabi()"
          [class.border-black/5]="!effectiveDarkMode() || isPanjabi()"
          [style.background-color]="isPanjabi() ? '#183D35' : footerBgColor()"
          [style.color]="isPanjabi() ? '#E2E8F0' : (effectiveDarkMode() ? '#cbd5e1' : cfg().sections.footer.textColor)"
          data-builder-section="footer"
          data-builder-label="Footer"
          tabindex="0"
          (click)="onPreviewSectionClick('footer', $event)"
          (keydown.enter)="onPreviewSectionClick('footer', $event)"
        >
          @if (previewMode() && selectedSection() === 'footer') {
            <app-sentrix-canvas-section-bar
              label="Footer"
              [deviceScope]="sectionDeviceScope('footer')"
              (action)="emitSectionQuickAction('footer', $event)"
            />
          }

          @if (isPanjabi()) {
            <!-- ==================== PANJABI 4-COLUMN DARK GREEN FOOTER ==================== -->
            <div class="w-full text-white">
              <div class="max-w-[1260px] mx-auto px-4 sm:px-6 pt-10 pb-8">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-10">
                  <!-- Col 1: Brand + Social -->
                  <div class="col-span-2 lg:col-span-1 space-y-4">
                    <button
                      type="button"
                      (click)="openHome()"
                      aria-label="Go to Panjabi home"
                      class="inline-flex items-center cursor-pointer focus:outline-none"
                    >
                      <app-sentrix-brand-logo
                        [brandName]="resolvedBrandName()"
                        [logoUrl]="cfg().sections.footer.logoUrl || cfg().sections.header.logoUrl"
                        [brandDisplay]="'name'"
                        [logoHeight]="32"
                        [primaryColor]="'#C59B56'"
                        [darkSurface]="true"
                        [isPanjabi]="true"
                      />
                    </button>
                    <p class="text-[12.5px] leading-relaxed text-white/80">
                      Panjabi Is Your Premier Online Destination For Authentic Men&apos;s Ethnic Fashion In Bangladesh. We Bring You Timeless Craftsmanship, And Tailored Fits Designed For Every Celebration And Festive Moment.
                    </p>
                    <div class="space-y-2.5">
                      <p class="text-[13px] font-bold text-white">Subscribe us</p>
                      <div class="flex items-center gap-2.5">
                        <a
                          [href]="panjabiWhatsappUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Facebook"
                          class="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-white/90 hover:border-[#C59B56] hover:text-[#C59B56] transition-colors"
                        >
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current" aria-hidden="true">
                            <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.3l.7-3H13v-1.5c0-.28.22-.5.5-.5Z" />
                          </svg>
                        </a>
                        <a
                          [href]="panjabiWhatsappUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="X"
                          class="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-white/90 hover:border-[#C59B56] hover:text-[#C59B56] transition-colors"
                        >
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current" aria-hidden="true">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117Z" />
                          </svg>
                        </a>
                        <a
                          [href]="panjabiWhatsappUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="YouTube"
                          class="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-white/90 hover:border-[#C59B56] hover:text-[#C59B56] transition-colors"
                        >
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current" aria-hidden="true">
                            <path d="M21.582 6.186a2.506 2.506 0 0 0-1.768-1.768C18.254 4 12 4 12 4s-6.254 0-7.814.418A2.506 2.506 0 0 0 2.418 6.186C2 7.746 2 12 2 12s0 4.254.418 5.814a2.506 2.506 0 0 0 1.768 1.768C5.746 20 12 20 12 20s6.254 0 7.814-.418a2.506 2.506 0 0 0 1.768-1.768C22 16.254 22 12 22 12s0-4.254-.418-5.814ZM10 15.464V8.536L16 12l-6 3.464Z" />
                          </svg>
                        </a>
                        <a
                          [href]="panjabiWhatsappUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Instagram"
                          class="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-white/90 hover:border-[#C59B56] hover:text-[#C59B56] transition-colors"
                        >
                          <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current" aria-hidden="true">
                            <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.9a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" />
                          </svg>
                        </a>
                      </div>
                    </div>
                  </div>

                  <!-- Col 2: QUICK LINKS -->
                  <div class="space-y-3">
                    <h3 class="text-[13px] font-extrabold uppercase tracking-wider text-white">QUICK LINKS</h3>
                    <ul class="space-y-2 text-[12.5px] text-white/80">
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">Contact Us</button></li>
                      <li><button type="button" (click)="navigateTarget({ type: 'page', value: 'track-order' })" class="hover:text-[#C59B56] transition-colors">Track Order</button></li>
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">Return &amp; Exchange</button></li>
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">Shipping Information</button></li>
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">Terms &amp; Conditions</button></li>
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">Privacy Policy</button></li>
                    </ul>
                  </div>

                  <!-- Col 3: FOOTER MENU -->
                  <div class="space-y-3">
                    <h3 class="text-[13px] font-extrabold uppercase tracking-wider text-white">FOOTER MENU</h3>
                    <ul class="space-y-2 text-[12.5px] text-white/80">
                      <li><button type="button" (click)="openCatalog()" class="hover:text-[#C59B56] transition-colors">All Products</button></li>
                      <li><button type="button" (click)="openAuthModal('login')" class="hover:text-[#C59B56] transition-colors">Signup/Login</button></li>
                      <li><button type="button" (click)="openCustomerPortal('dashboard')" class="hover:text-[#C59B56] transition-colors">My Account</button></li>
                      <li><button type="button" (click)="openHome()" class="hover:text-[#C59B56] transition-colors">About Us</button></li>
                      <li><button type="button" (click)="openPanjabiOffers()" class="hover:text-[#C59B56] transition-colors">Offers &amp; Deals</button></li>
                      <li><button type="button" (click)="openPanjabiContact()" class="hover:text-[#C59B56] transition-colors">FAQs</button></li>
                    </ul>
                  </div>

                  <!-- Col 4: APP & CONTACT INFO -->
                  <div class="col-span-2 lg:col-span-1 space-y-3.5">
                    <h3 class="text-[13px] font-extrabold uppercase tracking-wider text-white">DOWNLOAD APP ON MOBILE:</h3>
                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        (click)="openCatalog()"
                        class="inline-flex items-center gap-2 rounded-[4px] border border-white/25 bg-black/80 px-3 py-1.5 text-left text-white hover:border-[#C59B56] transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-4 !h-4 text-[#34D399]">play_arrow</mat-icon>
                        <span class="leading-tight">
                          <span class="block text-[8px] uppercase opacity-75">GET IT ON</span>
                          <span class="block text-[11px] font-bold">Google Play</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        (click)="openCatalog()"
                        class="inline-flex items-center gap-2 rounded-[4px] border border-white/25 bg-black/80 px-3 py-1.5 text-left text-white hover:border-[#C59B56] transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-4 !h-4 text-white">phone_iphone</mat-icon>
                        <span class="leading-tight">
                          <span class="block text-[8px] opacity-75">Download on the</span>
                          <span class="block text-[11px] font-bold">App Store</span>
                        </span>
                      </button>
                    </div>

                    <div class="space-y-2 pt-1 text-[12.5px] text-white/85">
                      <p class="flex items-center gap-2">
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C59B56] shrink-0">home</mat-icon>
                        <span>Dhaka, Bangladesh</span>
                      </p>
                      <a
                        [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@example.com')"
                        class="flex items-center gap-2 hover:text-[#C59B56] transition-colors"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C59B56] shrink-0">mail</mat-icon>
                        <span>{{ cfg().sections.footer.contactEmail || 'support@example.com' }}</span>
                      </a>
                      <a
                        [href]="'tel:' + (cfg().sections.footer.contactPhone || cfg().sections.header.hotlineNumber || '01700-000000')"
                        class="flex items-center gap-2 hover:text-[#C59B56] transition-colors tabular-nums"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C59B56] shrink-0">call</mat-icon>
                        <span>{{ cfg().sections.footer.contactPhone || cfg().sections.header.hotlineNumber || '01700-000000' }}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Copyright Bar -->
              <div class="border-t border-white/10 bg-black/15">
                <div class="max-w-[1260px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-center">
                  <p class="text-[11.5px] sm:text-xs text-white/85 text-center">
                    © 2026 Panjabi. All rights reserved. &nbsp;|&nbsp; Powered by Sentrix Commerce
                  </p>
                </div>
              </div>
            </div>
          } @else if (isMobileView()) {
            <!-- ==================== COMPACT MOBILE FOOTER ==================== -->
            <div [class]="isAmarBazar() ? 'w-full bg-white text-slate-700 px-4 py-5 space-y-4' : 'w-full px-4 py-5 space-y-4'">
              <!-- Compact Brand + Socials Row -->
              @if (cfg().sections.footer.showCompanyInfo) {
                <div class="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    (click)="openHome()"
                    [attr.aria-label]="isBn() ? 'হোম পেজে যান' : 'Go to homepage'"
                    class="inline-flex items-center cursor-pointer focus:outline-none"
                  >
                    <app-sentrix-brand-logo
                      [brandName]="resolvedBrandName()"
                      [logoUrl]="cfg().sections.footer.logoUrl || cfg().sections.header.logoUrl"
                      [brandDisplay]="cfg().sections.header.brandDisplay"
                      [logoHeight]="30"
                      [primaryColor]="isAmarBazar() ? '#F48721' : primaryColor()"
                      [darkSurface]="isNexora() || (effectiveDarkMode() && !isAmarBazar())"
                      [inlineName]="true"
                      [isAmarBazar]="isAmarBazar()"
                    />
                  </button>
                  @if (cfg().sections.footer.showSocialLinks) {
                    <div class="flex items-center gap-1.5 shrink-0">
                      <a
                        [href]="whatsappUrl()"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="WhatsApp"
                        class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">chat</mat-icon>
                      </a>
                      <a
                        [href]="messengerUrl()"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Messenger"
                        class="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">forum</mat-icon>
                      </a>
                      <a
                        [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@sentrixcommerce.com')"
                        aria-label="Email"
                        class="flex h-7 w-7 items-center justify-center rounded-full"
                        [style.background-color]="primarySoft()"
                        [style.color]="primaryColor()"
                      >
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">mail</mat-icon>
                      </a>
                    </div>
                  }
                </div>

                @if (cfg().sections.footer.contactPhone) {
                  <div
                    class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                    [class]="isNexora() || (effectiveDarkMode() && !isAmarBazar()) ? 'border-white/10 bg-white/[0.06] text-slate-200' : 'border-black/[0.06] bg-white/80'"
                  >
                    <a
                      [href]="'tel:' + cfg().sections.footer.contactPhone"
                      class="inline-flex items-center gap-2 min-w-0"
                    >
                      <span
                        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                        [style.background-color]="primarySoft()"
                        [style.color]="primaryColor()"
                      >
                        <mat-icon class="!text-[15px] !w-4 !h-4">call</mat-icon>
                      </span>
                      <span class="min-w-0 leading-tight">
                        <span class="block text-[9.5px] font-semibold opacity-65">{{ cfg().sections.header.hotlineLabel || 'Hotline' }}</span>
                        <span
                          class="block text-xs font-extrabold tabular-nums truncate"
                          [style.color]="isNexora() || (effectiveDarkMode() && !isAmarBazar()) ? '#ffffff' : cfg().sections.footer.headingColor"
                        >
                          {{ cfg().sections.footer.contactPhone }}
                        </span>
                      </span>
                    </a>
                    @if (cfg().sections.footer.businessHours) {
                      <span class="text-[9.5px] opacity-65 text-right truncate max-w-[140px]">
                        {{ cfg().sections.footer.businessHours }}
                      </span>
                    }
                  </div>
                }
              }

              <!-- Clean 2-Column Essential Links Grid (Trimmed for Zero Vertical Bloat) -->
              <div class="grid grid-cols-2 gap-4 pt-0.5">
                @for (col of mobileCompactFooterColumns(); track col.id) {
                  <div class="space-y-1.5">
                    <h3
                      class="text-[11.5px] font-extrabold"
                      [style.color]="isNexora() || (effectiveDarkMode() && !isAmarBazar()) ? '#ffffff' : (isAmarBazar() ? '#041F1E' : cfg().sections.footer.headingColor)"
                    >
                      {{ col.title }}
                    </h3>
                    <ul class="space-y-1 text-[11px]">
                      @for (lnk of col.links; track lnk.label) {
                        <li>
                          <button
                            type="button"
                            (click)="navigateTarget(lnk.target)"
                            class="inline-flex items-center gap-1 opacity-85 hover:opacity-100 text-left leading-snug"
                          >
                            <mat-icon class="!text-[11px] !w-3 !h-3 opacity-65" [style.color]="primaryColor()">chevron_right</mat-icon>
                            <span class="truncate">{{ lnk.label }}</span>
                          </button>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>

              <!-- Side-by-Side Compact Quick Action Pills -->
              @if (cfg().sections.footer.showAppLinks) {
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    (click)="openCatalog()"
                    class="flex items-center gap-2 rounded-xl bg-slate-950 px-2.5 py-2 text-left text-white"
                  >
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">phone_iphone</mat-icon>
                    <span class="min-w-0 leading-tight">
                      <span class="block text-[8px] opacity-75">Web App</span>
                      <span class="block text-[10.5px] font-bold truncate">Instant Store</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    (click)="openCheckout()"
                    class="flex items-center gap-2 rounded-xl bg-slate-950 px-2.5 py-2 text-left text-white"
                  >
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">local_shipping</mat-icon>
                    <span class="min-w-0 leading-tight">
                      <span class="block text-[8px] opacity-75">Express COD</span>
                      <span class="block text-[10.5px] font-bold truncate">64 Districts</span>
                    </span>
                  </button>
                </div>
              }

              <!-- Compact Payment Strip + Single Copyright Line -->
              <div
                class="space-y-2.5 border-t pt-3.5"
                [class]="effectiveDarkMode() ? 'border-white/10' : 'border-black/[0.06]'"
              >
                @if (cfg().sections.footer.showPaymentMethods) {
                  @if (cfg().sections.footer.customPaymentImage) {
                    <img
                      [src]="cfg().sections.footer.customPaymentImage"
                      alt="Accepted Payment Methods"
                      loading="lazy"
                      decoding="async"
                      class="max-h-8 w-auto object-contain"
                      referrerpolicy="no-referrer"
                    />
                  } @else {
                    <div class="flex flex-wrap items-center gap-1">
                      @for (pm of activeFooterPaymentBadges(); track pm.id) {
                        <span
                          class="inline-flex items-center justify-center rounded border px-1.5 py-0.5 text-[9.5px] font-extrabold"
                          [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200/80 bg-white'"
                          [style.color]="pm.color"
                        >
                          {{ pm.short }}
                        </span>
                      }
                    </div>
                  }
                }
                <p class="text-[10px] opacity-75 leading-snug">
                  <span>{{ cfg().sections.footer.copyrightText }}</span>
                  @if (cfg().sections.footer.designerCredit) {
                    <span class="mx-1.5 opacity-45">|</span>
                    <span class="font-semibold">{{ cfg().sections.footer.designerCredit }}</span>
                  }
                </p>
              </div>
            </div>
          } @else if (isAmarBazar()) {
            <!-- ==================== AMAR BAZAR 4-COLUMN WHITE FOOTER + DARK FOREST BAR ==================== -->
            <div class="bg-white border-t border-slate-200 text-slate-700">
              <div [class]="containerClass() + ' py-8 sm:py-14'">
                <div class="grid grid-cols-2 lg:grid-cols-12 gap-6 lg:gap-8 lg:divide-x lg:divide-slate-200">
                  <!-- Col 1: Brand + Contact Info (Centered on mobile, left-aligned on desktop) -->
                  <div class="col-span-2 lg:col-span-4 space-y-3 lg:space-y-4 lg:pr-6 flex flex-col items-center text-center lg:items-start lg:text-left">
                    <button
                      type="button"
                      (click)="openHome()"
                      [attr.aria-label]="isBn() ? 'হোম পেজে যান' : 'Go to homepage'"
                      class="inline-flex items-center cursor-pointer focus:outline-none"
                    >
                      <app-sentrix-brand-logo
                        [brandName]="resolvedBrandName()"
                        [logoUrl]="cfg().sections.footer.logoUrl || cfg().sections.header.logoUrl"
                        [brandDisplay]="cfg().sections.header.brandDisplay"
                        [logoHeight]="36"
                        [primaryColor]="'#F48721'"
                        [darkSurface]="false"
                        [inlineName]="true"
                        [isAmarBazar]="isAmarBazar()"
                      />
                    </button>
                    <p class="text-xs leading-relaxed text-slate-600 max-w-sm">
                      {{ cfg().sections.footer.tagline }}
                    </p>
                    <div class="flex flex-col items-center lg:items-start space-y-2 pt-1 text-xs text-slate-700">
                      <div class="flex items-center lg:items-start gap-2">
                        <mat-icon class="!text-[17px] !w-4 !h-4 text-[#F48721] lg:mt-0.5 shrink-0">call</mat-icon>
                        <div class="text-left">
                          <p class="font-bold text-[#041F1E]">{{ cfg().sections.footer.contactPhone || '01700-000000' }}</p>
                          <p class="text-[11px] text-slate-500">{{ cfg().sections.footer.businessHours || '9:00 AM – 11:00 PM' }}</p>
                        </div>
                      </div>
                      <div class="flex items-center gap-2">
                        <mat-icon class="!text-[17px] !w-4 !h-4 text-[#F48721] shrink-0">mail</mat-icon>
                        <span>{{ cfg().sections.footer.contactEmail || 'support@example.com' }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <mat-icon class="!text-[17px] !w-4 !h-4 text-[#F48721] shrink-0">location_on</mat-icon>
                        <span>Dhaka, Bangladesh</span>
                      </div>
                    </div>
                  </div>

                  <!-- Col 2: Customer Service (Left column on mobile) -->
                  <div class="col-span-1 lg:col-span-3 space-y-3 lg:px-6">
                    <div>
                      <h4 class="text-sm font-bold text-[#041F1E]">Customer Service</h4>
                      <div class="mt-1.5 h-[2px] w-14 bg-[#F48721]"></div>
                    </div>
                    <ul class="space-y-2 text-xs text-slate-600">
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Contact Us</button></li>
                      <li><button type="button" (click)="navigateTarget({ type: 'page', value: 'track-order' })" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Track Order</button></li>
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Return &amp; Exchange</button></li>
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Shipping Information</button></li>
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Terms &amp; Conditions</button></li>
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Privacy Policy</button></li>
                    </ul>
                  </div>

                  <!-- Col 3: Useful Links (Right column on mobile) -->
                  <div class="col-span-1 lg:col-span-2 space-y-3 lg:px-6">
                    <div>
                      <h4 class="text-sm font-bold text-[#041F1E]">Useful Links</h4>
                      <div class="mt-1.5 h-[2px] w-14 bg-[#F48721]"></div>
                    </div>
                    <ul class="space-y-2 text-xs text-slate-600">
                      <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> All Products</button></li>
                      <li><button type="button" (click)="openCustomerPortal('profile')" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Signup/Login</button></li>
                      <li><button type="button" (click)="openCustomerPortal('profile')" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> My Account</button></li>
                      <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> About Us</button></li>
                      <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> Blogs</button></li>
                      <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#F48721] transition-colors"><span class="text-[#F48721]">&rsaquo;</span> FAQs</button></li>
                    </ul>
                  </div>

                  <!-- Col 4: Follow Us & Payment Gateways -->
                  <div class="col-span-2 lg:col-span-3 space-y-3 lg:pl-6">
                    <div>
                      <h4 class="text-sm font-bold text-[#041F1E]">Follow Us</h4>
                      <div class="mt-1.5 h-[2px] w-14 bg-[#F48721]"></div>
                    </div>
                    <p class="text-xs text-slate-500">Stay connected with us</p>
                    <div class="flex items-center gap-2 pt-0.5">
                      <a [href]="whatsappUrl()" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#F48721] text-white hover:brightness-110 transition">
                        <mat-icon class="!text-[16px] !w-4 !h-4">chat</mat-icon>
                      </a>
                      <a [href]="messengerUrl()" target="_blank" rel="noopener noreferrer" aria-label="Messenger" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#F48721] text-white hover:brightness-110 transition">
                        <mat-icon class="!text-[16px] !w-4 !h-4">forum</mat-icon>
                      </a>
                      <a [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@example.com')" aria-label="Email" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#F48721] text-white hover:brightness-110 transition">
                        <mat-icon class="!text-[16px] !w-4 !h-4">mail</mat-icon>
                      </a>
                    </div>
                    <div class="mt-3 rounded-[6px] border border-orange-200/70 bg-[#FFF9F4] p-2.5 space-y-1.5">
                      <p class="text-[10px] font-extrabold uppercase tracking-wider text-[#111827]">DOWNLOAD OUR APP</p>
                      <div class="flex flex-col gap-1.5">
                        <span class="inline-flex items-center gap-1.5 rounded bg-black px-2.5 py-1 text-[10px] font-bold text-white w-fit">▶ Google Play</span>
                        <span class="inline-flex items-center gap-1.5 rounded bg-black px-2.5 py-1 text-[10px] font-bold text-white w-fit"> App Store</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- We Accept & Our Delivery Partners Strip -->
                <div class="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 gap-4 items-start sm:items-center">
                  <div class="space-y-1.5">
                    <p class="text-[11px] font-bold text-[#041F1E]">We Accept</p>
                    <div class="flex flex-wrap items-center gap-1.5">
                      @for (pm of activeFooterPaymentBadges(); track pm.id) {
                        <span class="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-extrabold" [style.color]="pm.color">{{ pm.short }}</span>
                      }
                    </div>
                  </div>
                  <div class="space-y-1.5 text-right">
                    <p class="text-[11px] font-bold text-[#041F1E]">Our Delivery Partners</p>
                    <div class="flex flex-wrap items-center gap-1.5 justify-end text-[11px] font-extrabold text-slate-600">
                      <span class="rounded border border-slate-200 bg-[#FBF9F5] px-2.5 py-0.5">Pathao</span>
                      <span class="rounded border border-slate-200 bg-[#FBF9F5] px-2.5 py-0.5">Steadfast</span>
                      <span class="rounded border border-slate-200 bg-[#FBF9F5] px-2.5 py-0.5">REDX</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="bg-[#F48721] py-3 text-white">
                <div [class]="containerClass() + ' flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-semibold'">
                  <span>{{ cfg().sections.footer.copyrightText || '© 2026 Amar Bazar. All rights reserved.' }}</span>
                  <span>{{ cfg().sections.footer.designerCredit || 'Powered by Sentrix Commerce' }}</span>
                </div>
              </div>
            </div>
          } @else if (isNexora()) {
            <!-- ==================== NEXORA MART 4-COLUMN BLACK FOOTER ==================== -->
            <div [class]="containerClass() + ' py-16'">
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:divide-x lg:divide-white/10">
                <!-- Col 1: Brand + Contact Info -->
                <div class="lg:col-span-4 space-y-4 lg:pr-6">
                  <app-sentrix-brand-logo
                    [brandName]="resolvedBrandName()"
                    [logoUrl]="cfg().sections.footer.logoUrl || cfg().sections.header.logoUrl"
                    [brandDisplay]="cfg().sections.header.brandDisplay"
                    [logoHeight]="36"
                    [primaryColor]="'#FF6900'"
                    [darkSurface]="true"
                    [inlineName]="true"
                  />
                  <p class="text-xs leading-relaxed text-slate-300 max-w-sm">
                    {{ cfg().sections.footer.tagline }}
                  </p>
                  <div class="space-y-2.5 pt-1 text-xs text-slate-200">
                    <div class="flex items-start gap-2.5">
                      <mat-icon class="!text-[17px] !w-4 !h-4 text-[#FF6900] mt-0.5 shrink-0">call</mat-icon>
                      <div>
                        <p class="font-bold text-white">{{ cfg().sections.footer.contactPhone || '01700-000000' }}</p>
                        <p class="text-[11px] text-slate-400">{{ cfg().sections.footer.businessHours || '9:00 AM – 11:00 PM' }}</p>
                      </div>
                    </div>
                    <div class="flex items-center gap-2.5">
                      <mat-icon class="!text-[17px] !w-4 !h-4 text-[#FF6900] shrink-0">mail</mat-icon>
                      <span>{{ cfg().sections.footer.contactEmail || 'support@example.com' }}</span>
                    </div>
                    <div class="flex items-center gap-2.5">
                      <mat-icon class="!text-[17px] !w-4 !h-4 text-[#FF6900] shrink-0">location_on</mat-icon>
                      <span>Dhaka, Bangladesh</span>
                    </div>
                  </div>
                </div>

                <!-- Col 2: Customer Service -->
                <div class="lg:col-span-3 space-y-3 lg:px-6">
                  <div>
                    <h4 class="text-sm font-bold text-white">Customer Service</h4>
                    <div class="mt-1.5 h-[1.5px] w-16 bg-white/35"></div>
                  </div>
                  <ul class="space-y-2 text-xs text-slate-300">
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Contact Us</button></li>
                    <li><button type="button" (click)="navigateTarget({ type: 'page', value: 'track-order' })" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Track Order</button></li>
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Return &amp; Exchange</button></li>
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Shipping Information</button></li>
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Terms &amp; Conditions</button></li>
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Privacy Policy</button></li>
                  </ul>
                </div>

                <!-- Col 3: Useful Links -->
                <div class="lg:col-span-2 space-y-3 lg:px-6">
                  <div>
                    <h4 class="text-sm font-bold text-white">Useful Links</h4>
                    <div class="mt-1.5 h-[1.5px] w-16 bg-white/35"></div>
                  </div>
                  <ul class="space-y-2 text-xs text-slate-300">
                    <li><button type="button" (click)="openCatalog()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> All Products</button></li>
                    <li><button type="button" (click)="openCustomerPortal('profile')" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Signup/Login</button></li>
                    <li><button type="button" (click)="openCustomerPortal('profile')" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> My Account</button></li>
                    <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> About Us</button></li>
                    <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> Blogs</button></li>
                    <li><button type="button" (click)="openHome()" class="inline-flex items-center gap-1.5 hover:text-[#FF6900] transition-colors"><span class="text-[#FF6900]">&rsaquo;</span> FAQs</button></li>
                  </ul>
                </div>

                <!-- Col 4: Follow Us & Payment Gateways -->
                <div class="lg:col-span-3 space-y-3 lg:pl-6">
                  <div>
                    <h4 class="text-sm font-bold text-white">Follow Us</h4>
                    <div class="mt-1.5 h-[1.5px] w-16 bg-white/35"></div>
                  </div>
                  <p class="text-xs text-slate-400">Stay connected with us</p>
                  <div class="flex items-center gap-2 pt-0.5">
                    <a [href]="whatsappUrl()" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF6900] text-white hover:brightness-110 transition">
                      <mat-icon class="!text-[16px] !w-4 !h-4">chat</mat-icon>
                    </a>
                    <a [href]="messengerUrl()" target="_blank" rel="noopener noreferrer" aria-label="Messenger" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF6900] text-white hover:brightness-110 transition">
                      <mat-icon class="!text-[16px] !w-4 !h-4">forum</mat-icon>
                    </a>
                    <a [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@example.com')" aria-label="Email" class="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF6900] text-white hover:brightness-110 transition">
                      <mat-icon class="!text-[16px] !w-4 !h-4">mail</mat-icon>
                    </a>
                  </div>
                  <div class="pt-2">
                    <img
                      src="https://kafelashop.borbila.net/wp-content/uploads/2026/09/paywith_ssl.webp"
                      alt="Accepted Payment Gateways"
                      loading="lazy"
                      class="w-[175px] rounded-[4px] bg-white p-1 object-contain"
                      referrerpolicy="no-referrer"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div class="border-t border-white/10 py-3.5">
              <div [class]="containerClass() + ' flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400'">
                <span>{{ cfg().sections.footer.copyrightText || '© 2026 Nexora Mart. All rights reserved.' }}</span>
                <span>{{ cfg().sections.footer.designerCredit || 'Powered by Sentrix Commerce' }}</span>
              </div>
            </div>
          } @else {
            <!-- ==================== DESKTOP 6-COLUMN FOOTER ==================== -->
            <div [class]="containerClass() + ' py-10 space-y-7'">
              <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-6">
                <!-- Column 1: Brand Info & Socials -->
                @if (cfg().sections.footer.showCompanyInfo) {
                  <div class="space-y-3">
                    <button
                      type="button"
                      (click)="openHome()"
                      [attr.aria-label]="isBn() ? 'হোম পেজে যান' : 'Go to homepage'"
                      class="inline-flex items-center cursor-pointer focus:outline-none"
                    >
                      <app-sentrix-brand-logo
                        [brandName]="resolvedBrandName()"
                        [logoUrl]="cfg().sections.footer.logoUrl || cfg().sections.header.logoUrl"
                        [brandDisplay]="cfg().sections.header.brandDisplay"
                        [logoHeight]="cfg().sections.footer.logoHeight"
                        [primaryColor]="primaryColor()"
                        [darkSurface]="effectiveDarkMode()"
                        [inlineName]="true"
                        [isAmarBazar]="isAmarBazar()"
                      />
                    </button>
                    <p class="text-[11.5px] leading-relaxed opacity-80">
                      {{ cfg().sections.footer.tagline }}
                    </p>
                    @if (cfg().sections.footer.showSocialLinks) {
                      <div class="flex flex-wrap items-center gap-2 pt-0.5">
                        <a
                          [href]="whatsappUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="WhatsApp"
                          class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors"
                        >
                          <mat-icon class="!text-[15px] !w-4 !h-4">chat</mat-icon>
                        </a>
                        <a
                          [href]="messengerUrl()"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Messenger"
                          class="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500 hover:text-white transition-colors"
                        >
                          <mat-icon class="!text-[15px] !w-4 !h-4">forum</mat-icon>
                        </a>
                        <a
                          [href]="'mailto:' + (cfg().sections.footer.contactEmail || 'support@sentrixcommerce.com')"
                          aria-label="Email"
                          class="flex h-7 w-7 items-center justify-center rounded-full transition-colors"
                          [style.background-color]="primarySoft()"
                          [style.color]="primaryColor()"
                        >
                          <mat-icon class="!text-[15px] !w-4 !h-4">mail</mat-icon>
                        </a>
                      </div>
                    }
                  </div>

                  <!-- Column 2: Prominent Hotline & Business Hours (Ref 1) -->
                  <div class="space-y-2.5 lg:border-r lg:pr-4" [class]="effectiveDarkMode() ? 'lg:border-white/10' : 'lg:border-black/[0.06]'">
                    @if (cfg().sections.footer.contactPhone) {
                      <div class="flex items-start gap-2.5">
                        <span
                          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          [style.background-color]="primarySoft()"
                          [style.color]="primaryColor()"
                        >
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                        </span>
                        <div class="min-w-0">
                          <p class="text-[10.5px] font-semibold opacity-70">{{ cfg().sections.header.hotlineLabel || 'Hotline' }}</p>
                          <a
                            [href]="'tel:' + cfg().sections.footer.contactPhone"
                            class="block text-sm font-extrabold tabular-nums hover:underline"
                            [style.color]="effectiveDarkMode() ? '#ffffff' : cfg().sections.footer.headingColor"
                          >
                            {{ cfg().sections.footer.contactPhone }}
                          </a>
                        </div>
                      </div>
                    }
                    @if (cfg().sections.footer.businessHours) {
                      <p class="text-[11px] opacity-75 leading-snug">
                        {{ cfg().sections.footer.businessHours }}
                      </p>
                    }
                    @if (cfg().sections.footer.contactEmail) {
                      <p class="text-[11px] font-medium opacity-80 truncate">
                        {{ cfg().sections.footer.contactEmail }}
                      </p>
                    }
                  </div>
                }

                <!-- Columns 3–5: Dynamic Footer Navigation Links -->
                @for (col of cfg().sections.footer.columns.slice(0, 3); track col.id) {
                  <div class="space-y-2.5">
                    <h3
                      class="text-xs sm:text-[13px] font-extrabold"
                      [style.color]="effectiveDarkMode() ? '#ffffff' : cfg().sections.footer.headingColor"
                    >
                      {{ col.title }}
                    </h3>
                    <ul class="space-y-1.5 text-[11.5px]">
                      @for (lnk of col.links; track lnk.label) {
                        <li>
                          <button
                            type="button"
                            (click)="navigateTarget(lnk.target)"
                            class="inline-flex items-center gap-1 opacity-85 hover:opacity-100 hover:underline transition-opacity text-left"
                          >
                            <mat-icon class="!text-[12px] !w-3 !h-3 opacity-70" [style.color]="primaryColor()">chevron_right</mat-icon>
                            <span>{{ lnk.label }}</span>
                          </button>
                        </li>
                      }
                    </ul>
                  </div>
                }

                <!-- Column 6: Shop On The Go -->
                @if (cfg().sections.footer.showAppLinks) {
                  <div class="space-y-2.5">
                    <h3
                      class="text-xs sm:text-[13px] font-extrabold"
                      [style.color]="effectiveDarkMode() ? '#ffffff' : cfg().sections.footer.headingColor"
                    >
                      {{ isBn() ? 'মোবাইলে শপিং করুন' : 'Shop On The Go' }}
                    </h3>
                    <p class="text-[11px] opacity-80 leading-snug">
                      {{ isBn() ? 'যেকোনো মোবাইল থেকে দ্রুত অর্ডার ও ট্র্যাকিং করুন।' : 'Fast mobile shopping & real-time order updates across Bangladesh.' }}
                    </p>
                    <div class="flex flex-col gap-2 max-w-[155px]">
                      <button
                        type="button"
                        (click)="openCatalog()"
                        class="flex items-center gap-2 rounded-xl bg-slate-950 px-3 py-1.5 text-left text-white hover:bg-slate-800 transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">phone_iphone</mat-icon>
                        <span class="leading-tight">
                          <span class="block text-[8.5px] opacity-75">Web App</span>
                          <span class="block text-[11px] font-bold">Instant Store</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        (click)="openCheckout()"
                        class="flex items-center gap-2 rounded-xl bg-slate-950 px-3 py-1.5 text-left text-white hover:bg-slate-800 transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_shipping</mat-icon>
                        <span class="leading-tight">
                          <span class="block text-[8.5px] opacity-75">Express COD</span>
                          <span class="block text-[11px] font-bold">64 Districts</span>
                        </span>
                      </button>
                    </div>
                  </div>
                }
              </div>

              <!-- Bottom Split Row: Accepted Payment Methods Left | Copyright Right (Ref 1) -->
              <div
                class="flex flex-col md:flex-row md:items-end justify-between gap-4 border-t pt-5"
                [class]="effectiveDarkMode() ? 'border-white/10' : 'border-black/[0.06]'"
              >
                @if (cfg().sections.footer.showPaymentMethods) {
                  <div class="space-y-2">
                    <p
                      class="text-[11px] font-extrabold"
                      [style.color]="effectiveDarkMode() ? '#f8fafc' : cfg().sections.footer.headingColor"
                    >
                      {{ isBn() ? 'গ্রহণযোগ্য পেমেন্ট মেথড' : 'Accepted Payment Methods' }}
                    </p>
                    @if (cfg().sections.footer.customPaymentImage) {
                      <img
                        [src]="cfg().sections.footer.customPaymentImage"
                        alt="Accepted Payment Methods"
                        loading="lazy"
                        decoding="async"
                        class="max-h-10 w-auto object-contain"
                        referrerpolicy="no-referrer"
                      />
                    } @else {
                      <div class="flex flex-wrap items-center gap-1.5">
                        @for (pm of activeFooterPaymentBadges(); track pm.id) {
                          <span
                            class="inline-flex items-center justify-center rounded-md border px-2.5 py-1 text-[10px] font-extrabold shadow-2xs"
                            [class]="effectiveDarkMode() ? 'border-white/10 bg-[#151821]' : 'border-slate-200/80 bg-white'"
                            [style.color]="pm.color"
                          >
                            {{ pm.short }}
                          </span>
                        }
                      </div>
                    }
                  </div>
                }

                <div class="text-[11px] opacity-80 md:text-right">
                  <span>{{ cfg().sections.footer.copyrightText }}</span>
                  @if (cfg().sections.footer.designerCredit) {
                    <span class="mx-2 opacity-45">|</span>
                    <span class="font-semibold">{{ cfg().sections.footer.designerCredit }}</span>
                  }
                </div>
              </div>
            </div>
          }
        </footer>
      }

      <!-- ==================== MOBILE FIXED BOTTOM TAB BAR ==================== -->
      @if (isMobileView()) {
        @if (isPanjabi()) {
          <nav
            aria-label="Panjabi Mobile Bottom Navigation"
            class="fixed bottom-0 left-0 right-0 z-[45] overflow-visible border-t border-slate-200 bg-white shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
          >
            <div class="grid grid-cols-5 items-end px-1 pt-1.5 pb-2">
              <button
                type="button"
                (click)="cartDrawerOpen.set(false); mobileDrawerOpen.set(true)"
                class="flex flex-col items-center justify-end gap-1 py-0.5 text-[#3B4A5A] font-medium"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">menu</mat-icon>
                <span class="text-[10.5px] leading-none">Menu</span>
              </button>

              <button
                type="button"
                (click)="cartDrawerOpen.set(false); openCatalog()"
                class="flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [class]="!cartDrawerOpen() && activePage() === 'catalog' ? 'text-[#183D35] font-bold' : 'text-[#3B4A5A] font-medium'"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">storefront</mat-icon>
                <span class="text-[10.5px] leading-none">Shop</span>
              </button>

              <button
                type="button"
                (click)="cartDrawerOpen.set(false); openHome()"
                class="relative flex flex-col items-center justify-end py-0.5 transition-colors focus:outline-none"
                [class]="!cartDrawerOpen() && activePage() === 'home' ? 'text-[#183D35] font-bold' : 'text-[#3B4A5A] font-semibold'"
              >
                <span class="-mt-7 mb-1 flex h-[50px] w-[50px] items-center justify-center rounded-full border-[3.5px] border-white bg-[#183D35] text-white shadow-[0_4px_14px_rgba(24,61,53,0.28)]">
                  <mat-icon class="!text-[24px] !w-6 !h-6">home</mat-icon>
                </span>
                <span class="text-[10.5px] leading-none">Home</span>
              </button>

              <button
                type="button"
                (click)="cartDrawerOpen.set(!cartDrawerOpen())"
                class="relative flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [class]="cartDrawerOpen() || activePage() === 'checkout' ? 'text-[#183D35] font-bold' : 'text-[#3B4A5A] font-medium'"
              >
                <span class="relative inline-flex items-center justify-center">
                  <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">shopping_cart</mat-icon>
                  @if (cartCount() > 0) {
                    <span class="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C59B56] px-1 text-[9px] font-extrabold text-[#183D35] tabular-nums">
                      {{ cartCount() }}
                    </span>
                  }
                </span>
                <span class="text-[10.5px] leading-none">Cart</span>
              </button>

              <button
                type="button"
                (click)="cartDrawerOpen.set(false); customerAuth.isLoggedIn() ? openCustomerPortal('dashboard') : openAuthModal('login')"
                class="flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [class]="!cartDrawerOpen() && activePage() === 'account' ? 'text-[#183D35] font-bold' : 'text-[#3B4A5A] font-medium'"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">person_outline</mat-icon>
                <span class="text-[10.5px] leading-none">Account</span>
              </button>
            </div>
          </nav>
        } @else {
          <nav
            aria-label="Mobile Bottom Navigation"
            class="fixed bottom-0 left-0 right-0 z-[45] overflow-visible border-t backdrop-blur-md shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
            [class]="effectiveDarkMode() ? 'border-white/10 bg-[#0d1017]/95' : 'border-slate-200/90 bg-white/98'"
          >
            <div class="grid grid-cols-5 items-end px-1 pt-1.5 pb-2">
              <!-- 1. Categories -->
              <button
                type="button"
                (click)="cartDrawerOpen.set(false); openCategoriesPage()"
                class="flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [style.color]="!cartDrawerOpen() && activePage() === 'categories' ? primaryColor() : ''"
                [class]="!cartDrawerOpen() && activePage() === 'categories' ? 'font-bold' : (effectiveDarkMode() ? 'text-slate-300 font-medium' : 'text-[#3B4A5A] font-medium')"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">grid_view</mat-icon>
                <span class="text-[10.5px] leading-none">{{ isBn() ? 'ক্যাটাগরি' : 'Categories' }}</span>
              </button>

              <!-- 2. Shop -->
              <button
                type="button"
                (click)="cartDrawerOpen.set(false); openCatalog()"
                class="flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [style.color]="!cartDrawerOpen() && activePage() === 'catalog' ? primaryColor() : ''"
                [class]="!cartDrawerOpen() && activePage() === 'catalog' ? 'font-bold' : (effectiveDarkMode() ? 'text-slate-300 font-medium' : 'text-[#3B4A5A] font-medium')"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">storefront</mat-icon>
                <span class="text-[10.5px] leading-none">{{ isBn() ? 'শপ' : 'Shop' }}</span>
              </button>

              <!-- 3. Home (Center Elevated Large Circle) -->
              <button
                type="button"
                (click)="cartDrawerOpen.set(false); openHome()"
                class="relative flex flex-col items-center justify-end py-0.5 transition-colors focus:outline-none"
                [style.color]="!cartDrawerOpen() && activePage() === 'home' ? primaryColor() : ''"
                [class]="!cartDrawerOpen() && activePage() === 'home' ? 'font-bold' : (effectiveDarkMode() ? 'text-slate-300 font-semibold' : 'text-[#3B4A5A] font-semibold')"
              >
                <span
                  class="-mt-7 mb-1 flex h-[50px] w-[50px] items-center justify-center rounded-full border-[3.5px] text-white shadow-[0_4px_14px_rgba(15,23,42,0.2)] transition-transform active:scale-95"
                  [class]="effectiveDarkMode() ? 'border-[#0d1017]' : 'border-white'"
                  [style.background-color]="primaryColor()"
                >
                  <mat-icon class="!text-[25px] !w-6 !h-6">home</mat-icon>
                </span>
                <span class="text-[10.5px] leading-none">{{ isBn() ? 'হোম' : 'Home' }}</span>
              </button>

              <!-- 4. Cart -->
              <button
                type="button"
                (click)="cartDrawerOpen.set(!cartDrawerOpen())"
                class="relative flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [style.color]="cartDrawerOpen() || activePage() === 'checkout' ? primaryColor() : ''"
                [class]="cartDrawerOpen() || activePage() === 'checkout' ? 'font-bold' : (effectiveDarkMode() ? 'text-slate-300 font-medium' : 'text-[#3B4A5A] font-medium')"
              >
                <span class="relative inline-flex items-center justify-center">
                  <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">shopping_cart</mat-icon>
                  @if (cartCount() > 0) {
                    <span
                      class="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white tabular-nums shadow-xs"
                      [style.background-color]="primaryColor()"
                    >
                      {{ cartCount() }}
                    </span>
                  }
                </span>
                <span class="text-[10.5px] leading-none">{{ isBn() ? 'কার্ট' : 'Cart' }}</span>
              </button>

              <!-- 5. Account -->
              <button
                type="button"
                (click)="cartDrawerOpen.set(false); customerAuth.isLoggedIn() ? openCustomerPortal('dashboard') : openAuthModal('login')"
                class="flex flex-col items-center justify-end gap-1 py-0.5 transition-colors"
                [style.color]="!cartDrawerOpen() && activePage() === 'account' ? primaryColor() : ''"
                [class]="!cartDrawerOpen() && activePage() === 'account' ? 'font-bold' : (effectiveDarkMode() ? 'text-slate-300 font-medium' : 'text-[#3B4A5A] font-medium')"
              >
                <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">account_circle</mat-icon>
                <span class="text-[10.5px] leading-none">{{ isBn() ? 'অ্যাকাউন্ট' : 'Account' }}</span>
              </button>
            </div>
          </nav>
        }
      }

      <!-- ==================== MOBILE NAVIGATION DRAWER (EXACT REF 3) ==================== -->
      @if (mobileDrawerOpen()) {
        <app-sentrix-mobile-drawer
          [brandName]="resolvedBrandName()"
          [logoUrl]="cfg().sections.header.logoUrl"
          [isAmarBazar]="isAmarBazar()"
          [isPanjabi]="isPanjabi()"
          [storeSlug]="storeSlug()"
          [primaryColor]="primaryColor()"
          [primarySoft]="primarySoft()"
          [darkMode]="effectiveDarkMode()"
          [isBn]="isBn()"
          [activePage]="activePage()"
          [wishlistCount]="wishlistIds().size"
          [customerName]="customerAuth.isLoggedIn() ? customerAuth.displayName() : ''"
          [customerInitials]="customerAuth.initials()"
          (closed)="mobileDrawerOpen.set(false)"
          (toggleLanguage)="toggleLanguage.emit()"
          (toggleDarkMode)="toggleStoreThemeMode()"
          (navigateAction)="handleMobileDrawerAction($event)"
        />
      }

      <!-- ==================== RIGHT-EDGE FLOATING MINI-CART PILL ==================== -->
      @if (cfg().themeSettings.storeSettings.showFloatingCart && !previewMode() && !miniaturePreview() && (!isMobileView() || isPanjabi())) {
        @if (isPanjabi()) {
          <button
            type="button"
            (click)="cartDrawerOpen.set(true)"
            aria-label="Open shopping cart"
            [class]="(isMobileView() ? 'w-[62px]' : 'w-[70px]') + ' fixed right-0 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center overflow-hidden rounded-none border border-r-0 border-[#183D35] bg-white shadow-[0_6px_20px_rgba(0,0,0,0.16)] transition-transform hover:-translate-x-0.5'"
          >
            <span class="w-full flex flex-col items-center justify-center gap-1 bg-[#183D35] px-1.5 py-2 text-white">
              <svg viewBox="0 0 24 24" class="h-[21px] w-[21px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 4h2.5l2.1 9.4a1.2 1.2 0 0 0 1.17.94h9.46a1.2 1.2 0 0 0 1.16-.89L20.5 7H5.3"/>
                <path d="M8.5 9.8h8.2"/>
                <path d="M9.3 12.1h6.6"/>
                <circle cx="9.2" cy="18.2" r="1.4"/>
                <circle cx="16.4" cy="18.2" r="1.4"/>
                <circle cx="9.2" cy="18.2" r="0.35" fill="currentColor"/>
                <circle cx="16.4" cy="18.2" r="0.35" fill="currentColor"/>
              </svg>
              <span class="text-[11px] font-semibold leading-none tabular-nums">
                {{ cartCount() }} items
              </span>
            </span>
            <span class="w-full bg-white px-1 py-1.5 text-center text-[12.5px] font-extrabold text-[#183D35] tabular-nums leading-none">
              {{ cartSubtotal() | number:'1.0-0' }}{{ currency() }}
            </span>
          </button>
        } @else if (isNexora() || isAmarBazar()) {
          <button
            type="button"
            (click)="cartDrawerOpen.set(true)"
            class="fixed right-0 top-1/2 -translate-y-1/2 z-40 w-[68px] flex flex-col items-center overflow-hidden rounded-l-[8px] border-[1.5px] border-r-0 bg-white shadow-lg transition-transform hover:-translate-x-0.5"
            [style.border-color]="isAmarBazar() ? '#F48721' : '#FF6900'"
          >
            <span
              class="w-full flex flex-col items-center px-2 py-2.5 text-white"
              [style.background-color]="isAmarBazar() ? '#F48721' : '#FF6900'"
            >
              <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">shopping_bag</mat-icon>
              <span class="mt-1 text-[11px] font-bold leading-none tabular-nums">
                {{ cartCount() }} {{ isBn() ? 'টি' : 'Items' }}
              </span>
            </span>
            <span
              class="w-full bg-white px-1.5 py-2 text-[11.5px] font-extrabold tabular-nums leading-none"
              [style.color]="isAmarBazar() ? '#F48721' : '#FF6900'"
            >
              @if (isAmarBazar()) {
                {{ currency() }}{{ cartSubtotal() | number:'1.2-2' }}
              } @else {
                {{ cartSubtotal() | number }}{{ currency() }}
              }
            </span>
          </button>
        } @else {
          <button
            type="button"
            (click)="cartDrawerOpen.set(true)"
            class="fixed right-0 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center overflow-hidden rounded-l-xl border border-r-0 shadow-lg transition-transform hover:-translate-x-0.5"
            [class]="effectiveDarkMode() ? 'border-white/15 bg-[#151821]' : 'border-slate-200 bg-white'"
          >
            <span class="flex flex-col items-center px-2.5 py-2">
              <mat-icon class="!text-[19px] !w-5 !h-5" [style.color]="primaryColor()">shopping_bag</mat-icon>
              <span class="mt-0.5 text-[10px] font-bold tabular-nums" [class]="effectiveDarkMode() ? 'text-slate-200' : 'text-slate-700'">
                {{ cartCount() }} {{ isBn() ? 'টি' : 'items' }}
              </span>
            </span>
            <span
              class="w-full px-2.5 py-1 text-[10px] font-extrabold text-white tabular-nums"
              [style.background-color]="primaryColor()"
            >
              {{ currency() }}{{ cartSubtotal() | number }}
            </span>
          </button>
        }
      }

      <!-- ==================== FLOATING SOCIAL WIDGET (WHATSAPP / MESSENGER) ==================== -->
      @if (isPanjabi() && !miniaturePreview() && !previewMode()) {
        <div [class]="isMobileView() ? 'fixed left-3 bottom-[76px] z-40' : 'fixed left-5 bottom-5 z-40'">
          <a
            [href]="panjabiWhatsappUrl()"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp Support"
            class="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_4px_14px_rgba(37,211,102,0.45)] ring-2 ring-white/85 transition-transform hover:scale-105 active:scale-95"
          >
            <svg viewBox="0 0 24 24" class="h-6 w-6 fill-current" aria-hidden="true">
              <path d="M12.03 2C6.5 2 2 6.5 2 12.03c0 1.77.46 3.5 1.34 5.02L2 22l5.1-1.34a9.98 9.98 0 0 0 4.93 1.3h.01c5.52 0 10.02-4.5 10.02-10.03C22.06 6.5 17.56 2 12.03 2Zm5.84 14.23c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1.01-.33-1.74-.64-3.06-1.32-5.06-4.41-5.21-4.61-.15-.2-1.24-1.65-1.24-3.15 0-1.5.78-2.24 1.06-2.55.28-.3.61-.38.81-.38.2 0 .41.01.59.01.19 0 .44-.07.69.53.25.61.86 2.11.94 2.26.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.31-.13.62.18.3.8 1.32 1.72 2.14 1.18 1.05 2.18 1.38 2.48 1.53.31.15.49.13.67-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.69-.15.28.1 1.78.84 2.09.99.3.15.51.23.58.36.08.13.08.74-.17 1.44Z"/>
            </svg>
          </a>
        </div>

        @if (panjabiScrolledDown()) {
          <button
            type="button"
            (click)="scrollPageToTop()"
            aria-label="Scroll to top"
            [class]="(isMobileView() ? 'fixed right-3 bottom-[76px] z-40' : 'fixed right-5 bottom-5 z-40') + ' group flex h-12 w-12 items-center justify-center rounded-full bg-white/95 shadow-[0_4px_16px_rgba(24,61,53,0.22)] transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none'"
          >
            <svg viewBox="0 0 48 48" class="h-12 w-12 -rotate-90" aria-hidden="true">
              <circle
                cx="24"
                cy="24"
                r="21"
                fill="none"
                stroke="rgba(24,61,53,0.25)"
                stroke-width="2.2"
              />
              <circle
                cx="24"
                cy="24"
                r="21"
                fill="none"
                stroke="#D98A1A"
                stroke-width="2.4"
                stroke-linecap="round"
                [attr.stroke-dasharray]="131.95"
                [attr.stroke-dashoffset]="131.95 * (1 - panjabiScrollProgress())"
              />
            </svg>
            <span class="absolute flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#183D35] text-white transition-colors group-hover:bg-[#13312A]">
              <svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m18 15-6-6-6 6"/>
              </svg>
            </span>
          </button>
        }
      } @else if (cfg().themeSettings.socialWidget.enabled && !miniaturePreview() && !isMobileView() && (tenant()?.chatWidgetConfig?.whatsappNumber || tenant()?.chatWidgetConfig?.messengerPageId)) {
        <div
          class="fixed bottom-5 z-40 flex flex-col gap-2"
          [class]="cfg().themeSettings.socialWidget.position === 'bottom-left' ? 'left-5' : 'right-5'"
        >
          @if (tenant()?.chatWidgetConfig?.whatsappNumber) {
            <a
              [href]="whatsappUrl()"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Support"
              class="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_4px_14px_rgba(37,211,102,0.45)] ring-2 ring-white/85 transition-transform hover:scale-105 active:scale-95"
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6 fill-current" aria-hidden="true">
                <path d="M12.03 2C6.5 2 2 6.5 2 12.03c0 1.77.46 3.5 1.34 5.02L2 22l5.1-1.34a9.98 9.98 0 0 0 4.93 1.3h.01c5.52 0 10.02-4.5 10.02-10.03C22.06 6.5 17.56 2 12.03 2Zm5.84 14.23c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1.01-.33-1.74-.64-3.06-1.32-5.06-4.41-5.21-4.61-.15-.2-1.24-1.65-1.24-3.15 0-1.5.78-2.24 1.06-2.55.28-.3.61-.38.81-.38.2 0 .41.01.59.01.19 0 .44-.07.69.53.25.61.86 2.11.94 2.26.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.31-.13.62.18.3.8 1.32 1.72 2.14 1.18 1.05 2.18 1.38 2.48 1.53.31.15.49.13.67-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.69-.15.28.1 1.78.84 2.09.99.3.15.51.23.58.36.08.13.08.74-.17 1.44Z"/>
              </svg>
            </a>
          }
          @if (tenant()?.chatWidgetConfig?.messengerPageId) {
            <a
              [href]="messengerUrl()"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Messenger Support"
              class="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform hover:scale-105"
            >
              <mat-icon class="!text-[22px] !w-5 !h-5">forum</mat-icon>
            </a>
          }
        </div>
      }

      <!-- ==================== QUICK CART SLIDE-OVER DRAWER ==================== -->
      @if (cartDrawerOpen()) {
        <div [class]="isMobileView() ? 'fixed inset-0 z-[42] flex justify-end' : 'fixed inset-0 z-50 flex justify-end'">
          <button
            type="button"
            aria-label="Close cart drawer"
            (click)="cartDrawerOpen.set(false)"
            class="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          ></button>
          <aside
            class="relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl"
            [class.pb-[64px]]="isMobileView()"
            [class.border-white/10]="effectiveDarkMode()"
            [class.bg-[#12151e]]="effectiveDarkMode()"
            [class.text-white]="effectiveDarkMode()"
            [class.border-slate-200]="!effectiveDarkMode()"
            [class.bg-white]="!effectiveDarkMode()"
            [class.text-slate-900]="!effectiveDarkMode()"
          >
            <div class="flex items-center justify-between border-b px-5 py-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
              <div class="flex items-center gap-2">
                <mat-icon class="!text-[20px]" [style.color]="primaryColor()">shopping_bag</mat-icon>
                <h2 class="text-sm font-extrabold">
                  {{ isBn() ? 'শপিং ব্যাগ' : 'Shopping Cart' }} ({{ cartCount() }})
                </h2>
              </div>
              <button
                type="button"
                (click)="cartDrawerOpen.set(false)"
                aria-label="Close"
                class="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[19px]">close</mat-icon>
              </button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-3">
              @if (cart().length === 0) {
                <div class="py-16 text-center space-y-2 opacity-65">
                  <mat-icon class="!text-[40px]">remove_shopping_cart</mat-icon>
                  <p class="text-xs font-semibold">{{ isBn() ? 'কার্টে এখনো কোনো পণ্য নেই' : 'Your cart is empty' }}</p>
                </div>
              } @else {
                @for (line of cart(); track line.key) {
                  <div
                    class="flex items-center gap-3 rounded-xl border p-3"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/50'"
                  >
                    <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border p-1" [class]="effectiveDarkMode() ? 'border-white/10 bg-[#0d1017]' : 'border-slate-200 bg-white'">
                      @if (line.product.desktopImage) {
                        <img [src]="line.product.desktopImage" [alt]="line.product.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                      } @else {
                        <mat-icon class="!text-[20px] opacity-40">inventory_2</mat-icon>
                      }
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="text-xs font-bold truncate">{{ line.product.name }}</p>
                      <p class="text-xs font-extrabold tabular-nums mt-0.5" [style.color]="primaryColor()">
                        {{ currency() }}{{ line.unitPrice * line.qty | number }}
                      </p>
                      <div class="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="updateCartQty.emit({ key: line.key, delta: -1 })"
                          class="flex h-6 w-6 items-center justify-center rounded border text-xs font-bold"
                          [class]="effectiveDarkMode() ? 'border-white/15' : 'border-slate-200'"
                        >
                          −
                        </button>
                        <span class="w-6 text-center text-xs font-bold tabular-nums">{{ line.qty }}</span>
                        <button
                          type="button"
                          (click)="updateCartQty.emit({ key: line.key, delta: 1 })"
                          class="flex h-6 w-6 items-center justify-center rounded border text-xs font-bold"
                          [class]="effectiveDarkMode() ? 'border-white/15' : 'border-slate-200'"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                }
              }
            </div>

            @if (cart().length > 0) {
              <div
                class="border-t space-y-3"
                [class]="(isMobileView() ? 'px-5 pt-4 pb-5' : 'p-5') + ' ' + (effectiveDarkMode() ? 'border-white/10' : 'border-slate-100')"
              >
                <div class="flex items-center justify-between text-sm font-extrabold tabular-nums">
                  <span>{{ isBn() ? 'সাবটোটাল' : 'Subtotal' }}</span>
                  <span [style.color]="primaryColor()">{{ currency() }}{{ cartSubtotal() | number }}</span>
                </div>
                <button
                  type="button"
                  (click)="proceedToCheckoutFromDrawer()"
                  class="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-bold text-white transition-opacity hover:opacity-95"
                  [style.background-color]="primaryColor()"
                >
                  <span>{{ isBn() ? 'চেকআউট করুন' : 'Proceed to Checkout' }}</span>
                  <mat-icon class="!text-[17px] !w-4 !h-4">arrow_forward</mat-icon>
                </button>
              </div>
            }
          </aside>
        </div>
      }

      <!-- ==================== CUSTOMER UPDATES & PUSH NOTIFICATIONS DRAWER ==================== -->
      @if (notifDrawerOpen()) {
        <div class="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close notifications drawer"
            (click)="closeNotifDrawer()"
            class="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          ></button>
          <aside
            class="relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl"
            [class]="effectiveDarkMode() ? 'border-white/10 bg-[#12151e] text-white' : 'border-slate-200 bg-white text-slate-900'"
          >
            <div class="flex items-center justify-between border-b px-5 py-4" [class]="effectiveDarkMode() ? 'border-white/10' : 'border-slate-100'">
              <div class="flex items-center gap-2">
                <mat-icon class="!text-[20px]" [style.color]="primaryColor()">notifications_active</mat-icon>
                <h2 class="text-sm font-extrabold">
                  {{ isBn() ? 'স্টোর আপডেট ও অফার' : 'Store Updates & Offers' }}
                </h2>
              </div>
              <button
                type="button"
                (click)="closeNotifDrawer()"
                aria-label="Close notifications"
                class="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              >
                <mat-icon class="!text-[19px]">close</mat-icon>
              </button>
            </div>

            <!-- Browser Push Opt-In Strip -->
            <div class="border-b px-5 py-3 flex items-center justify-between gap-3 text-xs" [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.02]' : 'border-slate-100 bg-slate-50/70'">
              <div class="min-w-0">
                <p class="font-bold">{{ isBn() ? 'তাৎক্ষণিক ব্রাউজার পুশ' : 'Instant Offer Alerts' }}</p>
                <p class="text-[11px] opacity-70 truncate">
                  @if (browserPushStatus() === 'granted') {
                    {{ isBn() ? 'অ্যালার্ট চালু আছে' : 'Push alerts active on this browser' }}
                  } @else if (browserPushStatus() === 'denied') {
                    {{ isBn() ? 'ব্রাউজারে নোটিফিকেশন ব্লক করা' : 'Notifications blocked in browser settings' }}
                  } @else {
                    {{ isBn() ? 'নতুন ডিল ও ডিসকাউন্ট পান' : 'Get notified of flash deals & launches' }}
                  }
                </p>
              </div>
              @if (browserPushStatus() !== 'granted' && browserPushStatus() !== 'denied' && browserPushStatus() !== 'unsupported') {
                <button
                  type="button"
                  (click)="enableCustomerBrowserPush()"
                  class="shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                  [style.background-color]="primaryColor()"
                >
                  {{ isBn() ? 'চালু করুন' : 'Enable Push' }}
                </button>
              } @else if (browserPushStatus() === 'granted') {
                <span class="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                  <mat-icon class="!text-[13px] !w-3.5 !h-3.5">check_circle</mat-icon>
                  {{ isBn() ? 'চালু' : 'Active' }}
                </span>
              }
            </div>

            <!-- Broadcasts List -->
            <div class="flex-1 overflow-y-auto p-5 space-y-3">
              @if (customerBroadcasts().length === 0) {
                <div class="py-16 text-center space-y-2 opacity-65">
                  <mat-icon class="!text-[40px]">notifications_paused</mat-icon>
                  <p class="text-xs font-semibold">{{ isBn() ? 'এই মুহূর্তে কোনো নতুন আপডেট নেই' : 'No new store updates right now' }}</p>
                </div>
              } @else {
                @for (b of customerBroadcasts(); track b.id) {
                  <div
                    class="rounded-2xl border p-4 space-y-2"
                    [class]="effectiveDarkMode() ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200/90 bg-slate-50/60'"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <p class="text-xs sm:text-sm font-extrabold">{{ b.title }}</p>
                      @if (b.badgeText) {
                        <span
                          class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                          [style.background-color]="primaryColor()"
                        >
                          {{ b.badgeText }}
                        </span>
                      }
                    </div>
                    <p class="text-xs leading-relaxed opacity-85">{{ b.body }}</p>
                    @if (b.actionUrl || b.actionLabel) {
                      <button
                        type="button"
                        (click)="handleBroadcastCta(b)"
                        class="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                        [style.color]="primaryColor()"
                      >
                        <span>{{ b.actionLabel || (isBn() ? 'অফার দেখুন' : 'Shop Now') }}</span>
                        <mat-icon class="!text-[14px] !w-3.5 !h-3.5">arrow_forward</mat-icon>
                      </button>
                    }
                  </div>
                }
              }
            </div>
          </aside>
        </div>
      }

      <!-- ==================== PRODUCT IMAGE LIGHTBOX ZOOM MODAL ==================== -->
      @if (pdpLightboxOpen() && activeProduct(); as lbProd) {
        <div
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          class="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          (click)="pdpLightboxOpen.set(false)"
          (keydown.escape)="pdpLightboxOpen.set(false)"
        >
          <button
            type="button"
            (click)="pdpLightboxOpen.set(false)"
            aria-label="Close zoom preview"
            class="absolute top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">close</mat-icon>
          </button>

          <div
            role="document"
            tabindex="-1"
            class="relative flex max-h-[82vh] w-full max-w-2xl items-center justify-center rounded-xl bg-white p-4 sm:p-6 shadow-2xl"
            (click)="$event.stopPropagation()"
            (keydown)="$event.stopPropagation()"
          >
            @if (pdpGalleryImages(lbProd).length > 1) {
              <button
                type="button"
                (click)="stepPdpLightbox(-1)"
                aria-label="Previous image"
                class="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow ring-1 ring-slate-200 hover:bg-[#FF6900] hover:text-white transition-colors"
              >
                <mat-icon class="!text-[20px]">chevron_left</mat-icon>
              </button>
              <button
                type="button"
                (click)="stepPdpLightbox(1)"
                aria-label="Next image"
                class="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow ring-1 ring-slate-200 hover:bg-[#FF6900] hover:text-white transition-colors"
              >
                <mat-icon class="!text-[20px]">chevron_right</mat-icon>
              </button>
            }
            <img
              [src]="pdpMainImage(lbProd)"
              [alt]="lbProd.name"
              class="max-h-[70vh] w-auto max-w-full object-contain select-none"
              referrerpolicy="no-referrer"
            />
          </div>

          @if (pdpGalleryImages(lbProd).length > 1) {
            <div
              role="group"
              tabindex="-1"
              class="mt-3 flex items-center gap-2"
              (click)="$event.stopPropagation()"
              (keydown)="$event.stopPropagation()"
            >
              @for (thumb of pdpGalleryImages(lbProd); track $index) {
                <button
                  type="button"
                  (click)="pdpSelectedThumbIdx.set($index)"
                  class="h-14 w-14 overflow-hidden rounded-lg border-2 bg-white p-1 transition-all"
                  [class]="pdpSelectedThumbIdx() === $index ? 'border-[#FF6900] scale-105' : 'border-white/40 opacity-75 hover:opacity-100'"
                >
                  <img [src]="thumb" [alt]="lbProd.name" class="h-full w-full object-contain" referrerpolicy="no-referrer" />
                </button>
              }
            </div>
          }
        </div>
      }

      <!-- ==================== CUSTOMER AUTH MODALS (LAZY-LOADED VIA @DEFER) ==================== -->
      @if (authModalMode(); as modalMode) {
        @defer {
          <app-sentrix-auth-modals
            [mode]="modalMode"
            [primaryColor]="primaryColor()"
            [primarySoft]="primarySoft()"
            [darkMode]="effectiveDarkMode()"
            [isBn]="isBn()"
            [promptReason]="authPromptReason()"
            (closed)="authModalMode.set(null); authPromptReason.set(''); pendingWishlistProductId.set(null)"
            (authenticated)="onAuthSuccess()"
            (loggedOut)="onLoggedOut()"
          />
        }
      }

      <!-- ==================== VISITOR CAMPAIGNS OVERLAY ==================== -->
      @if (!previewMode() && !miniaturePreview() && campaigns().length > 0) {
        <app-storefront-campaign-overlay
          [campaigns]="campaigns()"
          [tenant]="tenant()"
          [currentPage]="activePage()"
          [currentPath]="'/store/' + storeSlug()"
          [isLoggedIn]="customerAuth.isLoggedIn()"
          [isBn]="isBn()"
          [previewDisabled]="previewMode() || miniaturePreview()"
          (applyCouponCode)="applyCoupon.emit($event)"
          (navigateAction)="handleCampaignNavigation($event)"
          (campaignShown)="campaignShown.emit($event)"
          (campaignClicked)="campaignClicked.emit($event)"
        />
      }
    </div>
  `,
})
export class SentrixCommerceStorefront implements OnInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  readonly customerAuth = inject(SentrixCustomerAuth);

  readonly tenant = input<Tenant | null>(null);
  readonly storeSlug = input<string>('');
  readonly initialProductId = input<string>('');
  readonly builderConfig = input.required<ThemeBuilderConfig>();
  readonly previewMode = input<boolean>(false);
  readonly miniaturePreview = input<boolean>(false);
  readonly categories = input<StoreCategory[]>([]);
  readonly products = input<StoreProduct[]>([]);
  readonly offers = input<StoreOffer[]>([]);
  readonly reviews = input<ProductReview[]>([]);
  readonly customerBroadcasts = input<CustomerBroadcast[]>([]);
  readonly campaigns = input<VisitorCampaign[]>([]);
  readonly productRatings = input<Record<string, { avg: number; count: number }>>({});

  readonly isBn = input<boolean>(false);
  readonly cart = input<SentrixCartLine[]>([]);
  readonly cartCount = input<number>(0);
  readonly cartSubtotal = input<number>(0);
  readonly deliveryCharge = input<number>(60);
  readonly discountAmount = input<number>(0);
  readonly grandTotal = input<number>(0);
  readonly appliedOffer = input<StoreOffer | null>(null);
  readonly checkoutForm = input.required<FormGroup>();
  readonly liveFraudResult = input<FraudCheckResult | null>(null);
  readonly codRestricted = input<boolean>(false);
  readonly shieldBlockReason = input<string | null>(null);
  readonly submittingOrder = input<boolean>(false);
  readonly lastSubmittedOrder = input<SentrixConfirmedOrderView | null>(null);
  readonly externalPage = input<StorefrontPageView | null>(null);
  readonly externalSelectedSection = input<BuilderSectionId | null>(null);
  readonly externalDarkMode = input<'light' | 'dark' | null>(null);
  readonly previewViewport = input<ViewportMode | null>(null);

  readonly toggleLanguage = output<void>();
  readonly addProductToCart = output<StoreProduct>();
  readonly addVariantToCart = output<{ product: StoreProduct; variant?: ProductVariant; qty: number }>();
  readonly updateCartQty = output<{ key: string; delta: number }>();
  readonly checkoutZoneChange = output<'INSIDE_DHAKA' | 'OUTSIDE_DHAKA'>();
  readonly checkoutPaymentChange = output<{ method: PaymentMethod; gatewayLabel: string; trxRef: string }>();
  readonly applyCoupon = output<string>();
  readonly clearCoupon = output<void>();
  readonly submitOrderRequested = output<void>();
  readonly submitReviewRequested = output<{ product: StoreProduct; name: string; comment: string }>();
  readonly sectionSelected = output<BuilderSectionId>();
  readonly sectionQuickAction = output<{ sectionId: BuilderSectionId; action: CanvasSectionQuickAction }>();
  readonly campaignShown = output<VisitorCampaign>();
  readonly campaignClicked = output<VisitorCampaign>();

  // Live preview override signals (updated via postMessage when inside 3-Pane Theme Customizer iframe)
  readonly Math = Math;
  private readonly liveConfigOverride = signal<ThemeBuilderConfig | null>(null);
  readonly selectedSection = signal<BuilderSectionId | null>(null);

  // Storefront page router state (5 complete pages!)
  readonly activePage = signal<StorefrontPageView>('home');
  readonly activeProduct = signal<StoreProduct | null>(null);

  // Light / Dark Mode override (initializes from Theme Builder defaultThemeMode)
  private readonly userThemeModeOverride = signal<'light' | 'dark' | null>(null);

  // Responsive viewport detection (supports both real mobile/tablet browsers AND Theme Customizer viewport switcher!)
  private readonly windowWidth = signal<number>(1280);
  readonly isMobileView = computed<boolean>(() => {
    const pv = this.previewViewport();
    if (pv) return pv === 'mobile';
    return this.windowWidth() < 768;
  });
  readonly isTabletView = computed<boolean>(() => {
    const pv = this.previewViewport();
    if (pv) return pv === 'tablet';
    const w = this.windowWidth();
    return w >= 768 && w < 1024;
  });
  readonly desktopProductGridClass = computed<string>(() =>
    this.isTabletView()
      ? 'grid grid-cols-2 sm:grid-cols-3 gap-3.5'
      : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4',
  );

  // Interactive UI State
  readonly searchQuery = signal('');
  readonly selectedCategoryId = signal<string>('ALL');
  readonly selectedCategoryIds = signal<Set<string>>(new Set());
  readonly filterMinPrice = signal<number>(0);
  readonly filterMaxPrice = signal<number>(50000);
  readonly filterInStockOnly = signal<boolean>(false);
  readonly filterOnSaleOnly = signal<boolean>(false);
  readonly filterWishlistOnly = signal<boolean>(false);
  readonly showAllFilterCats = signal<boolean>(false);
  readonly catalogSort = signal<'default' | 'price_asc' | 'price_desc' | 'discount'>('default');
  readonly catalogLayout = signal<'grid' | 'list'>('grid');
  readonly catalogPerPage = signal<number>(12);
  readonly catalogPage = signal<number>(1);
  readonly justForYouLimit = signal<number>(10);

  readonly catDropdownOpen = signal(false);
  readonly cartDrawerOpen = signal(false);
  readonly notifDrawerOpen = signal(false);
  readonly seenBroadcastIds = signal<Set<string>>(new Set());
  readonly browserPushStatus = signal<'default' | 'granted' | 'denied' | 'unsupported'>('default');
  readonly unreadBroadcastCount = computed(() =>
    this.customerBroadcasts().filter((b) => !this.seenBroadcastIds().has(b.id)).length,
  );
  readonly mobileDrawerOpen = signal(false);
  readonly mobileCatalogFilterOpen = signal(false);
  readonly wishlistIds = signal<Set<string>>(new Set());

  readonly activeCatalogFilterCount = computed<number>(() => {
    let count = this.selectedCategoryIds().size;
    if (this.filterInStockOnly()) count++;
    if (this.filterOnSaleOnly()) count++;
    if (this.filterWishlistOnly()) count++;
    if (this.filterMinPrice() > 0 || this.filterMaxPrice() < this.catalogMaxBound()) count++;
    if (this.catalogSort() !== 'default') count++;
    return count;
  });
  readonly accountDropdownOpen = signal(false);
  readonly activePortalTab = signal<CustomerPortalTab>('dashboard');
  readonly authModalMode = signal<'login' | 'signup' | 'logout' | null>(null);
  readonly authPromptReason = signal('');
  readonly pendingWishlistProductId = signal<string | null>(null);

  // PDP State
  readonly pdpSelectedThumbIdx = signal(0);
  readonly pdpZoomActive = signal(false);
  readonly pdpZoomOrigin = signal('50% 50%');
  readonly pdpLightboxOpen = signal(false);
  readonly pdpSelectedVariant = signal<ProductVariant | null>(null);
  readonly pdpQty = signal(1);
  readonly pdpTab = signal<'desc' | 'reviews' | 'delivery'>('desc');
  readonly reviewName = signal('');
  readonly reviewComment = signal('');

  // Checkout auxiliary UI state
  readonly customerEmail = signal('');
  readonly addressTag = signal<'HOME' | 'OFFICE' | 'OTHER'>('HOME');
  readonly selectedAreaId = signal('dhaka_metro');
  readonly selectedAreaLabel = signal('Dhaka City (Inside Dhaka)');
  readonly selectedGateway = signal<BdOnlineGatewayId>('BKASH');
  readonly selectedPaymentMethod = signal<PaymentMethod>('COD');
  readonly selectedPaymentLabel = signal('Cash on Delivery (COD)');
  readonly trxReference = signal('');

  readonly headerScrolled = signal<boolean>(false);

  private boundMessageHandler: ((ev: MessageEvent) => void) | null = null;
  private boundResizeHandler: (() => void) | null = null;
  private boundScrollHandler: (() => void) | null = null;

  readonly cfg = computed<ThemeBuilderConfig>(() => this.liveConfigOverride() ?? this.builderConfig());

  readonly effectiveDarkMode = computed<boolean>(() => {
    const ext = this.externalDarkMode();
    if (ext) return ext === 'dark';
    const ov = this.userThemeModeOverride();
    if (ov) return ov === 'dark';
    const mode = this.cfg().themeSettings.storeSettings.defaultThemeMode;
    if (mode === 'dark') return true;
    if (mode === 'auto' && isPlatformBrowser(this.platformId)) {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    }
    return false;
  });

  readonly isNexora = computed(() => this.cfg().templateId === 'nexora-mart');
  readonly isAmarBazar = computed(() => this.cfg().templateId === 'amar-bazar');
  readonly isPanjabi = computed(() => this.cfg().templateId === 'panjabi');
  readonly panjabiHeroSlides = PANJABI_HERO_SLIDES;
  readonly panjabiSizeGuide = PANJABI_SIZE_GUIDE;
  readonly panjabiHeroIndex = signal<number>(0);
  readonly panjabiFeaturedPage = signal<number>(0);
  readonly panjabiDropdownOpen = signal<boolean>(false);
  readonly panjabiSubView = signal<'none' | 'offers' | 'contact'>('none');
  readonly panjabiScrolledDown = signal<boolean>(false);
  readonly panjabiScrollProgress = signal<number>(0);
  readonly panjabiActiveTab = signal<string>('all');
  readonly panjabiShopSearch = signal<string>('');
  readonly panjabiSelectedCatSlug = signal<string>('all');
  readonly panjabiSelectedSize = signal<string>('all');
  readonly panjabiFilterMaxPrice = signal<number>(6000);
  readonly panjabiFilterMinRating = signal<number>(0);
  readonly panjabiFilterInStock = signal<boolean>(false);
  readonly panjabiCatalogLimit = signal<number>(12);
  readonly panjabiMobileFilterOpen = signal<boolean>(false);
  readonly panjabiPdpTab = signal<'desc' | 'info' | 'reviews'>('desc');
  readonly panjabiDropdownItems = [
    { slug: 'embroidered-panjabi', label: 'Embroidered Panjabi' },
    { slug: 'semi-formal-panjabi', label: 'Semi-Formal Panjabi' },
    { slug: 'formal-panjabi', label: 'Formal Panjabi' },
    { slug: 'printed-panjabi', label: 'Printed Panjabi' },
    { slug: 'casual-solid-panjabi', label: 'Casual & Solid Panjabi' },
  ];
  readonly panjabiCollectionTabs = [
    { id: 'all', label: 'ALL PANJABI' },
    { id: 'embroidered-panjabi', label: 'EMBROIDERED' },
    { id: 'formal-panjabi', label: 'FORMAL' },
    { id: 'printed-panjabi', label: 'PRINTED' },
    { id: 'semi-formal-panjabi', label: 'SEMI-FORMAL' },
  ];
  readonly panjabiFeaturedProducts = computed(() => {
    const all = this.products();
    const map = new Map(all.map((p) => [p.id, p]));
    const picked = PANJABI_FEATURED_IDS.map((id) => map.get(id)).filter((p): p is StoreProduct => Boolean(p));
    if (picked.length > 0) return picked;
    const tagged = all.filter((p) => (p.tags || []).includes('featured'));
    return tagged.length > 0 ? tagged.slice(0, 6) : all.slice(0, 6);
  });
  readonly panjabiFeaturedDotIndices = computed(() =>
    this.panjabiFeaturedProducts().map((_, i) => i),
  );
  readonly panjabiVisibleFeatured = computed(() => {
    const list = this.panjabiFeaturedProducts();
    if (list.length === 0) return [];
    const count = this.isMobileView() ? Math.min(2, list.length) : Math.min(5, list.length);
    const start = this.panjabiFeaturedPage() % list.length;
    const out: StoreProduct[] = [];
    for (let i = 0; i < count; i++) {
      out.push(list[(start + i) % list.length]);
    }
    return out;
  });
  readonly panjabiTabProducts = computed(() => {
    const tab = this.panjabiActiveTab();
    const all = this.products();
    if (tab === 'all') return all;
    const matched = all.filter((p) => (p.tags || []).includes(tab) || p.categoryId === `pj_cat_${tab.replace(/-/g, '_')}`);
    return matched.length > 0 ? matched : all;
  });
  readonly panjabiShopCategories = computed(() => {
    const allProds = this.products();
    return this.categories().map((cat) => {
      const slug = cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const count = allProds.filter((p) => p.categoryId === cat.id || (p.tags || []).includes(slug)).length;
      return { id: cat.id, name: cat.name, slug, count };
    });
  });
  readonly panjabiShopBannerTitle = computed(() => {
    const slug = this.panjabiSelectedCatSlug();
    if (slug === 'all') return 'ALL PRODUCTS';
    const found = this.panjabiShopCategories().find((c) => c.slug === slug);
    return found ? found.name.toUpperCase() : 'ALL PRODUCTS';
  });
  readonly panjabiShopFilteredProducts = computed(() => {
    const q = this.panjabiShopSearch().trim().toLowerCase();
    const slug = this.panjabiSelectedCatSlug();
    const size = this.panjabiSelectedSize();
    const maxP = this.panjabiFilterMaxPrice();
    const minR = this.panjabiFilterMinRating();
    const inStock = this.panjabiFilterInStock();

    return this.products().filter((p) => {
      const effPrice = p.salePrice > 0 ? p.salePrice : p.regularPrice;
      if (effPrice > maxP) return false;
      if (inStock && p.stockQty <= 0) return false;
      if (minR > 0 && this.ratingFor(p.id).avg < minR) return false;
      if (slug !== 'all') {
        const catId = `pj_cat_${slug.replace(/-/g, '_')}`;
        const matchesCat = p.categoryId === catId || (p.tags || []).includes(slug);
        if (!matchesCat) return false;
      }
      if (size !== 'all') {
        const hasSize = (p.variants || []).some((v) => (v.size || '').toUpperCase() === size.toUpperCase());
        if (!hasSize) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.categoryName || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });
  readonly panjabiOfferProducts = computed(() =>
    this.products().filter((p) => p.regularPrice > (p.salePrice > 0 ? p.salePrice : p.regularPrice)),
  );
  readonly panjabiWhatsappUrl = computed(() => {
    const raw =
      this.tenant()?.chatWidgetConfig?.whatsappNumber ||
      this.cfg().sections.header.hotlineNumber ||
      this.cfg().sections.footer.contactPhone ||
      '01700000000';
    const digits = raw.replace(/\D/g, '');
    const intl = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : digits || '8801700000000';
    return `https://wa.me/${intl}`;
  });
  readonly amarBazarHeroSlides = AMARBAZAR_HERO_SLIDES;
  readonly amarBazarPromoBanners = AMARBAZAR_PROMO_BANNERS;
  readonly amarBazarHeroIndex = signal<number>(0);
  readonly amarBazarMoreOpen = signal<boolean>(false);
  readonly amarBazarRecentLimit = signal<number>(10);
  readonly nexoraHeroSlides = [
    {
      url: 'https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_56_31-PM-1.png',
      alt: 'Luxury Attar Collection',
    },
    {
      url: 'https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_50_31-PM-1-1-1536x672.png',
      alt: 'Tech-Forward Audio',
    },
    {
      url: 'https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_56_32-PM-2.png',
      alt: 'Smart Watch Pro',
    },
  ];
  readonly nexoraHeroIndex = signal<number>(0);
  readonly nexoraCatOffset = signal<number>(0);
  readonly nexoraCatPaused = signal<boolean>(false);
  readonly nexoraCatMobileIndex = signal<number>(0);
  readonly nexoraCatTransition = signal<boolean>(true);
  readonly nexoraVisibleCategories = computed(() => {
    const cats = this.displayCategories();
    if (cats.length <= 7) return cats;
    const offset = this.nexoraCatOffset() % cats.length;
    const result = [];
    for (let i = 0; i < 7; i++) {
      result.push(cats[(offset + i) % cats.length]);
    }
    return result;
  });
  readonly nexoraMobileCategoryTrack = computed(() => {
    const cats = this.displayCategories();
    if (cats.length <= 3) return cats;
    return [...cats, ...cats.slice(0, 3)];
  });
  private nexoraAutoTimer: ReturnType<typeof setInterval> | null = null;
  private nexoraCatAutoTimer: ReturnType<typeof setInterval> | null = null;
  private nexoraCatWrapTimer: ReturnType<typeof setTimeout> | null = null;
  private nexoraCatTouchResumeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly nexoraActiveCategory = signal<string>('all');
  readonly nexoraFilteredProducts = computed(() => {
    const catId = this.nexoraActiveCategory();
    const list = this.featuredList();
    if (catId === 'all') return list;
    const filtered = list.filter((p) => p.categoryId === catId);
    return filtered.length > 0 ? filtered : list;
  });

  readonly primaryColor = computed(() => this.cfg().themeSettings.colours.primary || '#EE2B55');
  readonly accentColor = computed(() => this.cfg().themeSettings.colours.accent || this.primaryColor());
  readonly primarySoft = computed(() => derivePrimarySoftSurface(this.primaryColor(), this.effectiveDarkMode()));
  readonly flashBannerDeepColor = computed(() => mixHexColors(this.primaryColor(), '#111827', 0.42));

  readonly pageCanvasBg = computed(() => {
    if (this.effectiveDarkMode()) return '#0B0D13';
    return this.cfg().themeSettings.colours.background || '#FFFFFF';
  });

  readonly pageTextColor = computed(() => {
    if (this.effectiveDarkMode()) return '#F1F5F9';
    return this.cfg().themeSettings.colours.foreground || '#0F172A';
  });

  readonly announcementBg = computed(() => {
    const custom = this.cfg().sections.announcementBar.style.bgColor;
    if (this.effectiveDarkMode()) {
      return custom && custom.toLowerCase() !== '#ffffff' ? custom : '#12151E';
    }
    return custom || '#FFFFFF';
  });

  readonly announcementText = computed(() => {
    const custom = this.cfg().sections.announcementBar.style.textColor;
    if (this.effectiveDarkMode()) {
      return custom && custom.toLowerCase() !== '#475569' ? custom : '#CBD5E1';
    }
    return custom || '#475569';
  });

  readonly footerBgColor = computed(() =>
    deriveFooterSurface(
      this.primaryColor(),
      this.cfg().sections.footer.bgColor,
      this.cfg().sections.footer.darkBgColor,
      this.effectiveDarkMode(),
    ),
  );

  readonly containerClass = computed(() =>
    this.isAmarBazar()
      ? 'mx-auto w-full max-w-[1440px] px-4 sm:px-6'
      : this.isNexora()
        ? 'mx-auto w-full max-w-[1500px] px-4 sm:px-6'
        : this.cfg().themeSettings.layout.mode === 'full_width'
          ? 'w-full px-4 sm:px-8'
          : 'mx-auto w-full max-w-[1360px] px-4 sm:px-6',
  );

  readonly currency = computed(() => this.tenant()?.currencySymbol || '৳');

  readonly resolvedBrandName = computed(() => {
    const ov = this.cfg().sections.header.brandNameOverride?.trim();
    if (ov) return ov;
    return this.tenant()?.name || 'Sentrix Commerce';
  });

  readonly heroButtonColor = computed(() => {
    const style = this.cfg().sections.hero.style.buttonStyle;
    if (style === 'secondary') return this.cfg().themeSettings.colours.secondary || '#1E293B';
    if (style === 'accent') return this.accentColor();
    return this.primaryColor();
  });

  readonly resolvedNavLinks = computed(() => {
    const h = this.cfg().sections.header;
    if (h.useDbCategories && this.categories().length > 0) {
      return [
        { label: this.isBn() ? 'হোম' : 'Home', target: { type: 'page' as const, value: 'home' } },
        ...this.categories()
          .slice(0, 6)
          .map((c) => ({ label: c.name, target: { type: 'category' as const, value: c.id } })),
      ];
    }
    return h.navLinks;
  });

  readonly resolvedAnnouncementItems = computed(() => {
    const ab = this.cfg().sections.announcementBar.content;
    if (ab.utilityItems && ab.utilityItems.length > 0) return ab.utilityItems;
    return [
      { id: 'u1', icon: 'local_shipping', text: ab.message || (this.isBn() ? '৳১,৫০০+ অর্ডারে ফ্রি ডেলিভারি' : 'Free Delivery on orders over ৳1,500') },
      { id: 'u2', icon: 'verified_user', text: this.isBn() ? 'অথেনটিক পণ্য' : 'Authentic Products' },
      { id: 'u3', icon: 'autorenew', text: this.isBn() ? 'সহজ রিটার্ন' : 'Easy Returns' },
    ];
  });

  readonly resolvedAnnouncementRightLinks = computed(() => {
    const ab = this.cfg().sections.announcementBar.content;
    if (ab.rightLinks && ab.rightLinks.length > 0) return ab.rightLinks;
    return [
      { id: 'r_track', icon: 'local_shipping', label: this.isBn() ? 'অর্ডার ট্র্যাক' : 'Track Order', target: 'track-order' },
      { id: 'r1', icon: 'local_fire_department', label: this.isBn() ? 'ডেইলি ডিলস' : 'Daily Deals', target: '#flash-sale' },
      { id: 'r2', icon: 'help_outline', label: this.isBn() ? 'হেল্প সেন্টার' : 'Help Center', target: '#store-footer' },
    ];
  });

  readonly orderedHomeSections = computed<HomeReorderableSectionId[]>(() => {
    const raw = this.cfg().sectionOrder;
    const valid = new Set<HomeReorderableSectionId>(DEFAULT_HOME_SECTION_ORDER);
    const ordered: HomeReorderableSectionId[] = [];
    if (Array.isArray(raw)) {
      for (const id of raw) {
        if (valid.has(id) && !ordered.includes(id)) ordered.push(id);
      }
    }
    for (const fallbackId of DEFAULT_HOME_SECTION_ORDER) {
      if (!ordered.includes(fallbackId)) ordered.push(fallbackId);
    }
    return ordered;
  });

  readonly repeatedTrustBadges = computed(() => {
    const badges = this.cfg().sections.trustBadges.badges;
    return [...badges, ...badges];
  });

  readonly tickerRepeatedMessages = computed(() => {
    const msgs = this.cfg().sections.newsTicker.content.messages;
    return [...msgs, ...msgs];
  });

  readonly sidebarCategories = computed(() => this.categories().slice(0, 8));

  readonly displayCategories = computed(() => {
    const picked = this.cfg().sections.categories.categoryIds;
    const all = this.categories();
    if (!picked || picked.length === 0) return all.slice(0, 8);
    const map = new Map(all.map((c) => [c.id, c]));
    const resolved = picked.map((id) => map.get(id)).filter((c): c is StoreCategory => Boolean(c));
    return resolved.length > 0 ? resolved : all.slice(0, 8);
  });

  readonly repeatedCategories = computed(() => {
    const cats = this.displayCategories();
    return [...cats, ...cats];
  });

  readonly mobileCompactFooterColumns = computed(() => {
    const cols = this.cfg().sections.footer.columns;
    const shopCol = cols[0] ?? { id: 'shop', title: this.isBn() ? 'শপ' : 'Shop', links: [] };
    const helpLinks = [
      ...(cols[1]?.links ?? []).slice(0, 2),
      ...(cols[2]?.links ?? []).slice(0, 2),
    ].slice(0, 4);
    return [
      { id: shopCol.id, title: shopCol.title, links: shopCol.links.slice(0, 4) },
      {
        id: 'help_compact',
        title: this.isBn() ? 'সাপোর্ট ও নীতি' : 'Help & Policies',
        links: helpLinks.length > 0 ? helpLinks : (cols[1]?.links ?? []).slice(0, 4),
      },
    ];
  });

  readonly flashSaleProducts = computed<{ product: StoreProduct; dealPrice: number | null }[]>(() => {
    const items = this.cfg().sections.flashSale.items;
    const all = this.products();
    if (items && items.length > 0) {
      const map = new Map(all.map((p) => [p.id, p]));
      const out = items
        .map((it) => {
          const p = map.get(it.productId);
          return p ? { product: p, dealPrice: it.dealPrice > 0 ? it.dealPrice : null } : null;
        })
        .filter((x): x is { product: StoreProduct; dealPrice: number | null } => Boolean(x));
      if (out.length > 0) return out.slice(0, 6);
    }
    const discounted = all.filter((p) => p.regularPrice > p.salePrice);
    const fallback = discounted.length > 0 ? discounted : all;
    return fallback.slice(0, 6).map((product) => ({ product, dealPrice: null }));
  });

  readonly featuredList = computed(() => {
    const ids = this.cfg().sections.featuredProducts.productIds;
    const all = this.products();
    if (ids && ids.length > 0) {
      const map = new Map(all.map((p) => [p.id, p]));
      const resolved = ids.map((id) => map.get(id)).filter((p): p is StoreProduct => Boolean(p));
      if (resolved.length > 0) return resolved.slice(0, 10);
    }
    return all.slice(0, 6);
  });

  readonly saleList = computed(() => {
    const ids = this.cfg().sections.sale.productIds;
    const all = this.products();
    if (ids && ids.length > 0) {
      const map = new Map(all.map((p) => [p.id, p]));
      const resolved = ids.map((id) => map.get(id)).filter((p): p is StoreProduct => Boolean(p));
      if (resolved.length > 0) return resolved.slice(0, 10);
    }
    const discounted = all.filter((p) => p.regularPrice > p.salePrice);
    return (discounted.length > 0 ? discounted : all).slice(0, 6);
  });

  readonly newArrivalsList = computed(() => {
    const ids = this.cfg().sections.newArrivals.productIds;
    const all = this.products();
    if (ids && ids.length > 0) {
      const map = new Map(all.map((p) => [p.id, p]));
      const resolved = ids.map((id) => map.get(id)).filter((p): p is StoreProduct => Boolean(p));
      if (resolved.length > 0) return resolved.slice(0, 10);
    }
    return [...all].reverse().slice(0, 6);
  });

  readonly dealProduct = computed<StoreProduct | null>(() => {
    const pid = this.cfg().sections.dealOfTheDay.productId;
    const all = this.products();
    return all.find((p) => p.id === pid) ?? all[0] ?? null;
  });

  readonly shopByCategoryRows = computed(() => {
    const ids = this.cfg().sections.shopByCategory.categoryIds;
    const cats = this.categories();
    const chosenCats = ids.length > 0 ? cats.filter((c) => ids.includes(c.id)) : cats.slice(0, 2);
    return chosenCats
      .map((category) => ({
        category,
        items: this.products().filter((p) => p.categoryId === category.id).slice(0, 6),
      }))
      .filter((r) => r.items.length > 0);
  });

  readonly justForYouList = computed(() => this.products().slice(0, this.justForYouLimit()));

  readonly catalogMaxBound = computed(() => {
    const prices = this.products().map((p) => Math.max(p.regularPrice, p.salePrice));
    return Math.max(5000, ...prices);
  });

  readonly visibleFilterCategories = computed(() =>
    this.showAllFilterCats() ? this.categories() : this.categories().slice(0, 6),
  );

  readonly activeCategoryTitle = computed(() => {
    const chosen = this.selectedCategoryIds();
    if (chosen.size === 1) {
      const onlyId = Array.from(chosen)[0];
      const c = this.categories().find((x) => x.id === onlyId);
      if (c) return c.name;
    }
    if (this.filterWishlistOnly()) return this.isBn() ? 'আমার উইশলিস্ট' : 'My Wishlist';
    if (this.filterOnSaleOnly()) return this.isBn() ? 'সেল ও অফার পণ্য' : 'Flash Sale & Deals';
    return this.isBn() ? 'সকল পণ্য' : 'All Products';
  });

  readonly filteredCatalogProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const catSet = this.selectedCategoryIds();
    const minP = this.filterMinPrice();
    const maxP = this.filterMaxPrice();
    const inStock = this.filterInStockOnly();
    const onSale = this.filterOnSaleOnly();
    const wishOnly = this.filterWishlistOnly();
    const wishSet = this.wishlistIds();

    let list = this.products().filter((p) => {
      const price = p.salePrice > 0 ? p.salePrice : p.regularPrice;
      if (price < minP || price > maxP) return false;
      if (inStock && p.stockQty <= 0) return false;
      if (onSale && p.regularPrice <= p.salePrice) return false;
      if (wishOnly && !wishSet.has(p.id)) return false;
      if (catSet.size > 0 && (!p.categoryId || !catSet.has(p.categoryId))) return false;
      if (q) {
        const hay = `${p.name} ${p.categoryName || ''} ${p.sku || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sort = this.catalogSort();
    if (sort === 'price_asc') {
      list = [...list].sort((a, b) => a.salePrice - b.salePrice);
    } else if (sort === 'price_desc') {
      list = [...list].sort((a, b) => b.salePrice - a.salePrice);
    } else if (sort === 'discount') {
      list = [...list].sort((a, b) => (b.regularPrice - b.salePrice) - (a.regularPrice - a.salePrice));
    }
    return list;
  });

  readonly catalogPageCount = computed(() =>
    Math.max(1, Math.ceil(this.filteredCatalogProducts().length / this.catalogPerPage())),
  );

  readonly catalogPageNumbers = computed(() =>
    Array.from({ length: this.catalogPageCount() }, (_, i) => i + 1),
  );

  readonly paginatedCatalogProducts = computed(() => {
    const page = Math.min(this.catalogPage(), this.catalogPageCount());
    const start = (page - 1) * this.catalogPerPage();
    return this.filteredCatalogProducts().slice(start, start + this.catalogPerPage());
  });

  readonly pdpReviews = computed(() => {
    const prod = this.activeProduct();
    if (!prod) return [];
    return this.reviews().filter((r) => r.productId === prod.id);
  });

  readonly relatedProducts = computed(() => {
    const prod = this.activeProduct();
    if (!prod) return [];
    const sameCat = this.products().filter((p) => p.id !== prod.id && p.categoryId === prod.categoryId);
    const others = this.products().filter((p) => p.id !== prod.id && p.categoryId !== prod.categoryId);
    return [...sameCat, ...others].slice(0, 4);
  });

  readonly confirmedOrderView = computed<SentrixConfirmedOrderView | null>(() => {
    const real = this.lastSubmittedOrder();
    if (real) return real;
    // Preview fallback so merchants can inspect Page 5 inside Theme Builder!
    if (this.previewMode() && this.activePage() === 'confirmed') {
      const sample = this.products()[0];
      const price = sample ? sample.salePrice : 1490;
      const dc = this.tenant()?.deliveryConfig?.insideDhakaCharge ?? 60;
      return {
        orderNumber: 'ORD-84920',
        customerName: 'Tanvir Ahmed',
        customerPhone: '01712-345678',
        customerAddress: 'House 14, Road 7, Dhanmondi, Dhaka',
        areaLabel: 'Dhaka City (Inside Dhaka)',
        addressTag: 'HOME',
        paymentMethodLabel: 'Cash on Delivery (COD)',
        items: [
          {
            productId: sample?.id || 'demo',
            name: sample?.name || 'Premium Chronograph Watch',
            variantLabel: 'Standard',
            qty: 1,
            unitCostSnapshot: Math.round(price * 0.6),
            unitSaleSnapshot: price,
            imageUrl: sample?.desktopImage,
          },
        ],
        subtotal: price,
        deliveryCharge: dc,
        discount: 0,
        grandTotal: price + dc,
        placedAt: new Date().toLocaleString(),
        estimatedDelivery: '1–2 business days',
      };
    }
    return null;
  });

  readonly activeFooterPaymentBadges = computed(() => {
    const enabled = new Set(this.cfg().sections.footer.paymentMethods);
    const filtered = BD_PAYMENT_METHODS.filter((m) => enabled.has(m.id));
    return filtered.length > 0 ? filtered : BD_PAYMENT_METHODS.slice(0, 6);
  });

  readonly whatsappUrl = computed(() => {
    const num = (this.tenant()?.chatWidgetConfig?.whatsappNumber || this.cfg().sections.header.hotlineNumber || '').replace(/\D/g, '');
    return num ? `https://wa.me/${num}` : '#store-footer';
  });

  readonly messengerUrl = computed(() => {
    const pg = (this.tenant()?.chatWidgetConfig?.messengerPageId || '').trim();
    return pg ? `https://m.me/${pg}` : '#store-footer';
  });

  constructor() {
    // Initialize single-store customer session storage whenever store slug resolves
    effect(() => {
      const slug = this.storeSlug() || this.tenant()?.slug || 'sentrix-commerce';
      this.customerAuth.initForStore(slug);
      if (isPlatformBrowser(this.platformId)) {
        try {
          const raw = localStorage.getItem(`ecomsentrix_seen_broadcasts_${slug}`);
          const parsed = raw ? (JSON.parse(raw) as unknown) : [];
          if (Array.isArray(parsed)) {
            this.seenBroadcastIds.set(new Set(parsed.filter((x): x is string => typeof x === 'string')));
          } else {
            this.seenBroadcastIds.set(new Set());
          }
        } catch {
          this.seenBroadcastIds.set(new Set());
        }
      }
    });

    // Automatically attach/create customer account & switch to Page 5 (Order Confirmed) when a real order completes!
    effect(() => {
      const done = this.lastSubmittedOrder();
      if (done) {
        this.customerAuth.autoCreateOrAttachFromOrder(done);
        this.activePage.set('confirmed');
        this.cartDrawerOpen.set(false);
        this.scrollTop();
      }
    });

    // Keep max price filter aligned when products load
    effect(() => {
      const bound = this.catalogMaxBound();
      if (this.filterMaxPrice() < bound && this.filterMaxPrice() === 50000) {
        this.filterMaxPrice.set(bound);
      }
    });

    // Direct reactive sync when rendered inline inside ThemeCustomizerShell
    effect(() => {
      const page = this.externalPage();
      if (page) {
        if (page === 'product' && !this.activeProduct() && this.products().length > 0) {
          this.activeProduct.set(this.products()[0]);
        }
        this.activePage.set(page);
      }
    });

    effect(() => {
      const sec = this.externalSelectedSection();
      if (this.previewMode()) {
        this.selectedSection.set(sec);
      }
    });

    effect(() => {
      const pid = this.initialProductId();
      const prods = this.products();
      if (!pid || prods.length === 0 || this.previewMode()) return;
      const found = prods.find((p) => p.id === pid);
      if (found && this.activeProduct()?.id !== found.id) {
        this.openProductDetail(found);
      }
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.browserPushStatus.set(getBrowserPushPermission());

    if (!this.miniaturePreview()) {
      this.windowWidth.set(window.innerWidth);
      this.boundResizeHandler = () => this.windowWidth.set(window.innerWidth);
      window.addEventListener('resize', this.boundResizeHandler);

      const updateScrollSignals = (): void => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const scrolled = scrollTop > 44;
        if (this.headerScrolled() !== scrolled) {
          this.headerScrolled.set(scrolled);
        }
        const panjabiShowTop = scrollTop > 120;
        if (this.panjabiScrolledDown() !== panjabiShowTop) {
          this.panjabiScrolledDown.set(panjabiShowTop);
        }
        const docHeight = Math.max(
          document.documentElement.scrollHeight,
          document.body?.scrollHeight || 0,
        );
        const maxScroll = Math.max(0, docHeight - window.innerHeight);
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
        this.panjabiScrollProgress.set(progress);
      };
      updateScrollSignals();
      this.boundScrollHandler = updateScrollSignals;
      window.addEventListener('scroll', this.boundScrollHandler, { passive: true });

      this.nexoraAutoTimer = setInterval(() => {
        if (this.isPanjabi()) {
          this.panjabiHeroIndex.update((i) => (i + 1) % this.panjabiHeroSlides.length);
        }
        if (this.isAmarBazar()) {
          this.amarBazarHeroIndex.update((i) => (i + 1) % this.amarBazarHeroSlides.length);
        }
        if (!this.isNexora()) return;
        this.nexoraHeroIndex.update((i) => (i + 1) % this.nexoraHeroSlides.length);
      }, 4200);

      this.nexoraCatAutoTimer = setInterval(() => {
        if (!this.isNexora() || this.nexoraCatPaused()) return;
        const len = this.displayCategories().length;
        if (this.isMobileView()) {
          if (len > 3) this.nexoraNextCat();
        } else if (len > 7) {
          this.nexoraCatOffset.update((o) => (o + 1) % len);
        }
      }, 3000);
    }

    if (this.previewMode()) {
      this.boundMessageHandler = (ev: MessageEvent) => {
        if (ev.origin !== window.location.origin) return;
        const data = ev.data as {
          type?: string;
          config?: ThemeBuilderConfig;
          sectionId?: BuilderSectionId | null;
          page?: StorefrontPageView;
          darkMode?: 'light' | 'dark' | null;
        };
        if (!data || typeof data !== 'object') return;
        if (data.type === 'THEME_BUILDER_CONFIG_UPDATE' && data.config) {
          this.liveConfigOverride.set(data.config);
        } else if (data.type === 'THEME_BUILDER_SELECT_SECTION') {
          this.selectedSection.set(data.sectionId ?? null);
        } else if (data.type === 'THEME_BUILDER_SWITCH_PAGE' && data.page) {
          if (data.page === 'product' && !this.activeProduct() && this.products().length > 0) {
            this.activeProduct.set(this.products()[0]);
          }
          this.activePage.set(data.page);
          this.scrollTop();
        } else if (data.type === 'THEME_BUILDER_SET_DARK') {
          this.userThemeModeOverride.set(data.darkMode ?? null);
        }
      };
      window.addEventListener('message', this.boundMessageHandler);
      window.parent?.postMessage({ type: 'THEME_BUILDER_PREVIEW_READY' }, window.location.origin);
    }
  }

  ngOnDestroy(): void {
    if (this.nexoraAutoTimer) {
      clearInterval(this.nexoraAutoTimer);
      this.nexoraAutoTimer = null;
    }
    if (this.nexoraCatAutoTimer) {
      clearInterval(this.nexoraCatAutoTimer);
      this.nexoraCatAutoTimer = null;
    }
    if (this.nexoraCatWrapTimer) {
      clearTimeout(this.nexoraCatWrapTimer);
      this.nexoraCatWrapTimer = null;
    }
    if (this.nexoraCatTouchResumeTimer) {
      clearTimeout(this.nexoraCatTouchResumeTimer);
      this.nexoraCatTouchResumeTimer = null;
    }
    if (this.boundMessageHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('message', this.boundMessageHandler);
    }
    if (this.boundResizeHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('resize', this.boundResizeHandler);
    }
    if (this.boundScrollHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.boundScrollHandler);
    }
  }

  handleMobileDrawerAction(
    action:
      | 'home'
      | 'categories'
      | 'flash-sale'
      | 'best-deals'
      | 'collections'
      | 'new-arrivals'
      | 'popular'
      | 'account'
      | 'orders'
      | 'wishlist'
      | 'support',
  ): void {
    this.mobileDrawerOpen.set(false);
    switch (action) {
      case 'home':
        this.openHome();
        break;
      case 'categories':
        this.selectCategoryAndBrowse('ALL');
        break;
      case 'flash-sale':
        if (this.activePage() !== 'home') {
          this.openHome();
          setTimeout(() => this.scrollToSection('flash-sale'), 90);
        } else {
          this.scrollToSection('flash-sale');
        }
        break;
      case 'best-deals':
        this.openCatalogOnSale();
        break;
      case 'collections':
        if (this.activePage() !== 'home') {
          this.openHome();
          setTimeout(() => this.scrollToSection('featured-collections'), 90);
        } else {
          this.scrollToSection('featured-collections');
        }
        break;
      case 'new-arrivals':
        this.openCatalog();
        break;
      case 'popular':
        if (this.activePage() !== 'home') {
          this.openHome();
          setTimeout(() => this.scrollToSection('popular-products'), 90);
        } else {
          this.scrollToSection('popular-products');
        }
        break;
      case 'wishlist':
        this.toggleWishlistFilter();
        break;
      case 'account':
        this.openCustomerPortal('dashboard');
        break;
      case 'orders':
        this.openCustomerPortal('orders');
        break;
      case 'support':
        this.scrollToSection('store-footer');
        break;
    }
  }

  trustBadgePalette(index: number): { lightBg: string; lightFg: string; darkBg: string; darkFg: string } {
    const palettes = [
      { lightBg: '#F3E8FF', lightFg: '#7C3AED', darkBg: 'rgba(139, 92, 246, 0.16)', darkFg: '#C4B5FD' },
      { lightBg: '#DCFCE7', lightFg: '#16A34A', darkBg: 'rgba(34, 197, 94, 0.16)', darkFg: '#86EFAC' },
      { lightBg: '#FFEDD5', lightFg: '#EA580C', darkBg: 'rgba(249, 115, 22, 0.16)', darkFg: '#FDBA74' },
      { lightBg: '#CCFBF1', lightFg: '#0D9488', darkBg: 'rgba(20, 184, 166, 0.16)', darkFg: '#5EEAD4' },
      { lightBg: '#DBEAFE', lightFg: '#2563EB', darkBg: 'rgba(59, 130, 246, 0.16)', darkFg: '#93C5FD' },
    ];
    return palettes[index % palettes.length];
  }

  handleAnnouncementLink(target: string | LinkTarget): void {
    if (typeof target !== 'string') {
      this.navigateTarget(target);
      return;
    }
    const t = (target || '').trim();
    if (!t) return;
    if (t === 'track-order' || t === '/track-order' || t === '#track-order') {
      const slug = this.storeSlug() || this.tenant()?.slug || '';
      if (slug && !this.previewMode()) {
        void this.router.navigate(['/store', slug, 'track-order']);
      }
      return;
    }
    if (t.startsWith('#')) {
      const id = t.slice(1);
      if (this.activePage() !== 'home' && id !== 'store-footer') {
        this.activePage.set('home');
        setTimeout(() => this.scrollToSection(id), 90);
      } else {
        this.scrollToSection(id);
      }
      return;
    }
    if (t === 'catalog') {
      this.openCatalog();
    } else if (t === 'home') {
      this.openHome();
    } else if (t === 'checkout') {
      this.openCheckout();
    } else {
      this.openCatalogOnSale();
    }
  }

  openAuthModal(mode: 'login' | 'signup' | 'logout', reason = ''): void {
    this.accountDropdownOpen.set(false);
    this.mobileDrawerOpen.set(false);
    this.authPromptReason.set(reason);
    this.authModalMode.set(mode);
  }

  onAuthSuccess(): void {
    const pendingId = this.pendingWishlistProductId();
    this.authModalMode.set(null);
    this.authPromptReason.set('');
    this.pendingWishlistProductId.set(null);
    if (pendingId) {
      this.wishlistIds.update((prev) => {
        const next = new Set(prev);
        next.add(pendingId);
        return next;
      });
    }
  }

  onLoggedOut(): void {
    this.authModalMode.set(null);
    this.accountDropdownOpen.set(false);
    if (this.activePage() === 'account') {
      this.openHome();
    }
  }

  openCustomerPortal(tab: CustomerPortalTab): void {
    this.accountDropdownOpen.set(false);
    this.catDropdownOpen.set(false);
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    if (!this.customerAuth.isLoggedIn()) {
      this.openAuthModal(
        'login',
        this.isBn() ? 'আপনার অ্যাকাউন্ট দেখতে অনুগ্রহ করে লগইন করুন।' : 'Please sign in to access your customer dashboard.',
      );
      return;
    }
    this.activePortalTab.set(tab);
    this.activePage.set('account');
    this.scrollTop();
  }

  collectionChipBg(index: number): string {
    const palette = ['#EEF2FF', this.primarySoft(), '#FFF7ED', '#ECFDF5', '#F5F3FF', '#F0F9FF'];
    return palette[index % palette.length];
  }

  onPreviewSectionClick(sectionId: BuilderSectionId, ev: Event): void {
    if (!this.previewMode()) return;
    ev.stopPropagation();
    this.selectedSection.set(sectionId);
    this.sectionSelected.emit(sectionId);
    if (isPlatformBrowser(this.platformId)) {
      window.parent?.postMessage({ type: 'THEME_BUILDER_SECTION_CLICKED', sectionId }, window.location.origin);
    }
  }

  emitSectionQuickAction(sectionId: BuilderSectionId, action: CanvasSectionQuickAction): void {
    if (!this.previewMode()) return;
    this.sectionQuickAction.emit({ sectionId, action });
  }

  sectionDeviceScope(sectionId: BuilderSectionId): DeviceVisibility {
    return getSectionDeviceVisibility(this.cfg(), sectionId);
  }

  isVisibleOnCurrentDevice(sectionId: BuilderSectionId): boolean {
    return isSectionVisibleOnDevice(this.cfg(), sectionId, this.isMobileView());
  }

  resolvedHeroImage(): string {
    const hc = this.cfg().sections.hero.content;
    if (this.isMobileView() && hc.mobileBgImage) {
      return hc.mobileBgImage;
    }
    return hc.bgImage;
  }

  resolvedHeroObjectPosition(): string {
    const hc = this.cfg().sections.hero.content;
    if (this.isMobileView() && hc.mobileBgImage) {
      return `${hc.mobileFocalX ?? 55}% ${hc.mobileFocalY ?? 50}%`;
    }
    return `${hc.focalX}% ${hc.focalY}%`;
  }

  toggleStoreThemeMode(): void {
    this.userThemeModeOverride.set(this.effectiveDarkMode() ? 'light' : 'dark');
  }

  openHome(): void {
    this.catDropdownOpen.set(false);
    this.accountDropdownOpen.set(false);
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.amarBazarMoreOpen.set(false);
    this.activePage.set('home');
    this.scrollTop();
  }

  openCatalog(): void {
    this.catDropdownOpen.set(false);
    this.accountDropdownOpen.set(false);
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.mobileCatalogFilterOpen.set(false);
    this.activePage.set('catalog');
    this.catalogPage.set(1);
    this.scrollTop();
  }

  openPanjabiCategorySlug(slug: string): void {
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.panjabiSelectedCatSlug.set(slug || 'all');
    this.panjabiCatalogLimit.set(12);
    this.activePage.set('catalog');
    this.scrollTop();
  }

  openPanjabiOffers(): void {
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('offers');
    this.activePage.set('catalog');
    this.scrollTop();
  }

  openPanjabiContact(): void {
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('contact');
    this.activePage.set('catalog');
    this.scrollTop();
  }

  resetPanjabiShopFilters(): void {
    this.panjabiShopSearch.set('');
    this.searchQuery.set('');
    this.panjabiSelectedCatSlug.set('all');
    this.panjabiSelectedSize.set('all');
    this.panjabiFilterMaxPrice.set(6000);
    this.panjabiFilterMinRating.set(0);
    this.panjabiFilterInStock.set(false);
    this.panjabiCatalogLimit.set(12);
  }

  panjabiColorLabel(product: StoreProduct): string {
    const tag = (product.tags || []).find((t) => t.startsWith('color:'));
    if (tag) return tag.slice('color:'.length);
    return product.variants?.[0]?.color || 'Classic Shade';
  }

  panjabiSizesList(product: StoreProduct): string {
    const sizes = (product.variants || []).map((v) => v.size).filter((s): s is string => Boolean(s));
    return sizes.length > 0 ? sizes.join(', ') : 'S, M, L, XL, XXL';
  }

  scrollPageToTop(): void {
    this.scrollTop();
  }

  openCatalogOnSale(): void {
    this.selectedCategoryIds.set(new Set());
    this.filterOnSaleOnly.set(true);
    this.filterWishlistOnly.set(false);
    this.openCatalog();
  }

  toggleOnSaleSwitch(): void {
    const next = !this.filterOnSaleOnly();
    this.filterOnSaleOnly.set(next);
    if (next) this.filterWishlistOnly.set(false);
    this.catalogPage.set(1);
  }

  toggleWishlistSwitch(): void {
    const next = !this.filterWishlistOnly();
    this.filterWishlistOnly.set(next);
    if (next) this.filterOnSaleOnly.set(false);
    this.catalogPage.set(1);
  }

  openCheckout(): void {
    this.catDropdownOpen.set(false);
    this.accountDropdownOpen.set(false);
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.activePage.set('checkout');
    this.scrollTop();
  }

  openProductDetail(product: StoreProduct): void {
    this.catDropdownOpen.set(false);
    this.accountDropdownOpen.set(false);
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.customerAuth.trackRecentlyViewed(product.id);
    this.activeProduct.set(product);
    this.pdpSelectedThumbIdx.set(0);
    this.pdpZoomActive.set(false);
    this.pdpZoomOrigin.set('50% 50%');
    this.pdpLightboxOpen.set(false);
    this.pdpSelectedVariant.set(product.variants?.[0] ?? null);
    this.pdpQty.set(1);
    this.pdpTab.set('desc');
    this.panjabiPdpTab.set('desc');
    this.activePage.set('product');
    this.scrollTop();
  }

  selectCategoryAndBrowse(categoryId: string): void {
    this.catDropdownOpen.set(false);
    this.selectedCategoryId.set(categoryId);
    if (categoryId === 'ALL') {
      this.selectedCategoryIds.set(new Set());
    } else {
      this.selectedCategoryIds.set(new Set([categoryId]));
    }
    this.filterOnSaleOnly.set(false);
    this.filterWishlistOnly.set(false);
    this.openCatalog();
  }

  onHeaderCategorySelect(categoryId: string): void {
    this.selectedCategoryId.set(categoryId);
    if (categoryId === 'ALL') {
      this.selectedCategoryIds.set(new Set());
    } else {
      this.selectedCategoryIds.set(new Set([categoryId]));
    }
  }

  onSearchInput(val: string): void {
    this.searchQuery.set(val);
    this.panjabiShopSearch.set(val);
    if (val.trim().length > 0 && this.activePage() === 'home') {
      this.panjabiSubView.set('none');
      this.activePage.set('catalog');
      this.catalogPage.set(1);
      this.panjabiCatalogLimit.set(12);
    }
  }

  toggleFilterCategory(categoryId: string): void {
    this.selectedCategoryIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
    this.catalogPage.set(1);
  }

  clearCatalogFilters(): void {
    this.searchQuery.set('');
    this.selectedCategoryId.set('ALL');
    this.selectedCategoryIds.set(new Set());
    this.filterMinPrice.set(0);
    this.filterMaxPrice.set(this.catalogMaxBound());
    this.filterInStockOnly.set(false);
    this.filterOnSaleOnly.set(false);
    this.filterWishlistOnly.set(false);
    this.catalogSort.set('default');
    this.catalogPage.set(1);
  }

  toggleWishlist(productId: string): void {
    if (!this.previewMode() && !this.customerAuth.isLoggedIn()) {
      this.pendingWishlistProductId.set(productId);
      this.openAuthModal(
        'login',
        this.isBn() ? 'উইশলিস্টে সেভ করতে অনুগ্রহ করে লগইন করুন।' : 'Please sign in to save items to your wishlist.',
      );
      return;
    }
    this.wishlistIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }

  toggleWishlistFilter(): void {
    if (!this.previewMode() && !this.customerAuth.isLoggedIn()) {
      this.openAuthModal(
        'login',
        this.isBn() ? 'আপনার উইশলিস্ট দেখতে অনুগ্রহ করে লগইন করুন।' : 'Please sign in to view your saved wishlist.',
      );
      return;
    }
    if (this.customerAuth.isLoggedIn()) {
      this.openCustomerPortal('wishlist');
      return;
    }
    this.selectedCategoryIds.set(new Set());
    this.filterOnSaleOnly.set(false);
    this.filterWishlistOnly.set(true);
    this.openCatalog();
  }

  handleBuyNow(product: StoreProduct): void {
    this.addProductToCart.emit(product);
    this.openCheckout();
  }

  addPdpToCart(product: StoreProduct, goDirectCheckout: boolean): void {
    this.addVariantToCart.emit({
      product,
      variant: this.pdpSelectedVariant() ?? undefined,
      qty: this.pdpQty(),
    });
    if (goDirectCheckout) {
      this.openCheckout();
    } else {
      this.cartDrawerOpen.set(true);
    }
  }

  proceedToCheckoutFromDrawer(): void {
    this.cartDrawerOpen.set(false);
    this.openCheckout();
  }

  onCheckoutAreaChange(ev: { id: string; label: string; zone: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA' }): void {
    this.selectedAreaId.set(ev.id);
    this.selectedAreaLabel.set(ev.label);
  }

  onCheckoutPaymentChange(ev: { method: PaymentMethod; gatewayLabel: string; gatewayId?: BdOnlineGatewayId }): void {
    if (ev.gatewayId) this.selectedGateway.set(ev.gatewayId);
    this.selectedPaymentMethod.set(ev.method);
    this.selectedPaymentLabel.set(ev.gatewayLabel);
    this.checkoutPaymentChange.emit({
      method: ev.method,
      gatewayLabel: ev.gatewayLabel,
      trxRef: this.trxReference(),
    });
  }

  onTrxReferenceChange(trx: string): void {
    this.trxReference.set(trx);
    this.checkoutPaymentChange.emit({
      method: this.selectedPaymentMethod(),
      gatewayLabel: this.selectedPaymentLabel(),
      trxRef: trx,
    });
  }

  onSubmitReview(product: StoreProduct): void {
    const name = this.reviewName().trim();
    const comment = this.reviewComment().trim();
    if (!name || !comment) return;
    this.submitReviewRequested.emit({ product, name, comment });
    this.reviewName.set('');
    this.reviewComment.set('');
  }

  shareProduct(product: StoreProduct): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const url = window.location.href;
    if (navigator.share) {
      void navigator.share({ title: product.name, url }).catch(() => undefined);
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(url).catch(() => undefined);
    }
  }

  onNexoraCatTouchStart(): void {
    if (this.nexoraCatTouchResumeTimer) {
      clearTimeout(this.nexoraCatTouchResumeTimer);
      this.nexoraCatTouchResumeTimer = null;
    }
    this.nexoraCatPaused.set(true);
  }

  onNexoraCatTouchEnd(): void {
    if (this.nexoraCatTouchResumeTimer) {
      clearTimeout(this.nexoraCatTouchResumeTimer);
    }
    this.nexoraCatTouchResumeTimer = setTimeout(() => {
      this.nexoraCatPaused.set(false);
    }, 1800);
  }

  nexoraPrevCat(): void {
    const len = this.displayCategories().length;
    if (len <= 1) return;
    if (this.isMobileView()) {
      if (len <= 3) return;
      if (this.nexoraCatWrapTimer) {
        clearTimeout(this.nexoraCatWrapTimer);
        this.nexoraCatWrapTimer = null;
      }
      const cur = this.nexoraCatMobileIndex();
      if (cur <= 0) {
        this.nexoraCatTransition.set(false);
        this.nexoraCatMobileIndex.set(len);
        if (isPlatformBrowser(this.platformId)) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              this.nexoraCatTransition.set(true);
              this.nexoraCatMobileIndex.set(len - 1);
            });
          });
        }
      } else {
        this.nexoraCatTransition.set(true);
        this.nexoraCatMobileIndex.set(cur - 1);
      }
      return;
    }
    this.nexoraCatOffset.update((o) => (o - 1 + len) % len);
  }

  nexoraNextCat(): void {
    const len = this.displayCategories().length;
    if (len <= 1) return;
    if (this.isMobileView()) {
      if (len <= 3) return;
      if (this.nexoraCatWrapTimer) {
        clearTimeout(this.nexoraCatWrapTimer);
        this.nexoraCatWrapTimer = null;
      }
      const cur = this.nexoraCatMobileIndex();
      if (cur >= len) {
        this.nexoraCatTransition.set(false);
        this.nexoraCatMobileIndex.set(0);
        if (isPlatformBrowser(this.platformId)) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              this.nexoraCatTransition.set(true);
              this.nexoraCatMobileIndex.set(1);
            });
          });
        }
        return;
      }
      this.nexoraCatTransition.set(true);
      const next = cur + 1;
      this.nexoraCatMobileIndex.set(next);
      if (next >= len && isPlatformBrowser(this.platformId)) {
        this.nexoraCatWrapTimer = setTimeout(() => {
          this.nexoraCatTransition.set(false);
          this.nexoraCatMobileIndex.set(0);
        }, 520);
      }
      return;
    }
    this.nexoraCatOffset.update((o) => (o + 1) % len);
  }

  openCategoriesPage(): void {
    this.panjabiDropdownOpen.set(false);
    this.panjabiSubView.set('none');
    this.activePage.set('categories');
    this.scrollTop();
  }

  navigateTarget(target?: LinkTarget): void {
    if (!target) return;
    if (target.value === 'track-order' || target.value === '/track-order' || target.value === '#track-order') {
      const slug = this.storeSlug() || this.tenant()?.slug || '';
      if (slug && !this.previewMode()) {
        void this.router.navigate(['/store', slug, 'track-order']);
      }
      return;
    }
    if (target.type === 'page') {
      if (target.value === 'home') this.openHome();
      else if (target.value === 'categories') this.openCategoriesPage();
      else if (target.value === 'catalog') this.openCatalog();
      else if (target.value === 'checkout') this.openCheckout();
      else this.openCatalog();
      return;
    }
    if (target.type === 'category' && target.value) {
      this.selectCategoryAndBrowse(target.value);
      return;
    }
    if (target.type === 'product' && target.value) {
      const prod = this.products().find((p) => p.id === target.value);
      if (prod) this.openProductDetail(prod);
      return;
    }
    if (target.type === 'custom' && target.value?.startsWith('#')) {
      if (this.activePage() !== 'home') {
        this.activePage.set('home');
        setTimeout(() => this.scrollToSection(target.value.slice(1)), 80);
      } else {
        this.scrollToSection(target.value.slice(1));
      }
    }
  }

  isNavActive(target: LinkTarget): boolean {
    if (target.type === 'page' && target.value === this.activePage()) return true;
    return false;
  }

  scrollToSection(elId: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    document.getElementById(elId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private scrollTop(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  ratingFor(productId: string): { avg: number; count: number } {
    return this.productRatings()[productId] ?? { avg: 4.8, count: 3 };
  }

  soldCountFor(product: StoreProduct): number {
    const seed = product.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
    return 140 + (seed % 48);
  }

  countInCategory(categoryId: string): number {
    return this.products().filter((p) => p.categoryId === categoryId).length;
  }

  pdpEffectivePrice(product: StoreProduct): number {
    const v = this.pdpSelectedVariant();
    if (v && v.price > 0) return v.price;
    return product.salePrice > 0 ? product.salePrice : product.regularPrice;
  }

  pdpDiscountPct(product: StoreProduct): number {
    const eff = this.pdpEffectivePrice(product);
    if (product.regularPrice <= eff || product.regularPrice <= 0) return 0;
    return Math.round(((product.regularPrice - eff) / product.regularPrice) * 100);
  }

  pdpGalleryImages(product: StoreProduct): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    const add = (url?: string) => {
      const clean = (url || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    };
    add(product.desktopImage);
    for (const img of product.galleryImages ?? []) {
      add(img);
    }
    if (out.length === 0) {
      out.push('/src/assets/images/product_watch_chronograph_1795042506793.jpg');
    }
    return out;
  }

  pdpMainImage(product: StoreProduct): string {
    const imgs = this.pdpGalleryImages(product);
    return imgs[this.pdpSelectedThumbIdx()] ?? imgs[0] ?? '';
  }

  onPdpImageMouseMove(ev: MouseEvent): void {
    if (this.isMobileView()) return;
    const target = ev.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((ev.clientY - rect.top) / rect.height) * 100));
    this.pdpZoomOrigin.set(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
    if (!this.pdpZoomActive()) {
      this.pdpZoomActive.set(true);
    }
  }

  stepPdpLightbox(delta: number): void {
    const prod = this.activeProduct();
    if (!prod) return;
    const len = this.pdpGalleryImages(prod).length;
    if (len <= 1) return;
    this.pdpSelectedThumbIdx.update((idx) => (idx + delta + len) % len);
  }

  openNotifDrawer(): void {
    this.notifDrawerOpen.set(true);
    const allIds = this.customerBroadcasts().map((b) => b.id);
    if (allIds.length > 0) {
      const next = new Set(this.seenBroadcastIds());
      for (const id of allIds) next.add(id);
      this.seenBroadcastIds.set(next);
      if (isPlatformBrowser(this.platformId)) {
        const slug = this.storeSlug() || this.tenant()?.slug || 'sentrix-commerce';
        localStorage.setItem(
          `ecomsentrix_seen_broadcasts_${slug}`,
          JSON.stringify(Array.from(next).slice(-100)),
        );
      }
    }
  }

  closeNotifDrawer(): void {
    this.notifDrawerOpen.set(false);
  }

  async enableCustomerBrowserPush(): Promise<void> {
    const perm = await requestBrowserPushPermission();
    this.browserPushStatus.set(perm);
    if (this.customerAuth.isLoggedIn()) {
      this.customerAuth.updateProfile({ notifyApp: perm === 'granted' });
    }
  }

  handleBroadcastCta(b: CustomerBroadcast): void {
    this.notifDrawerOpen.set(false);
    const url = (b.actionUrl || '').trim();
    if (!url || url === '#deals' || url === 'catalog') {
      this.openCatalogOnSale();
      return;
    }
    if (url.startsWith('#')) {
      this.handleAnnouncementLink(url);
      return;
    }
    if (url === 'checkout') {
      this.openCheckout();
      return;
    }
    if (isPlatformBrowser(this.platformId) && /^https?:\/\//i.test(url)) {
      window.location.assign(url);
    } else {
      this.openCatalog();
    }
  }

  handleCampaignNavigation(target: string): void {
    const clean = (target || '').trim();
    if (!clean || clean === 'home' || clean === '/') {
      this.openHome();
      return;
    }
    if (clean === 'catalog' || clean === '/catalog') {
      this.openCatalog();
      return;
    }
    if (clean === 'deals' || clean === '/deals' || clean === 'offers') {
      this.openCatalogOnSale();
      return;
    }
    if (clean === 'checkout' || clean === '/checkout') {
      this.openCheckout();
      return;
    }
    if (clean === 'track-order' || clean === '/track-order' || clean === '#track-order') {
      const slug = this.storeSlug() || this.tenant()?.slug || '';
      if (slug && !this.previewMode()) {
        void this.router.navigate(['/store', slug, 'track-order']);
      }
      return;
    }
    if (clean.startsWith('product:')) {
      const prodId = clean.slice('product:'.length);
      const prod = this.products().find((p) => p.id === prodId);
      if (prod) this.openProductDetail(prod);
      else this.openCatalog();
      return;
    }
    if (clean.startsWith('category:')) {
      this.selectCategoryAndBrowse(clean.slice('category:'.length));
      return;
    }
    if (clean.startsWith('lp:')) {
      const lpSlug = clean.slice('lp:'.length);
      const slug = this.storeSlug() || this.tenant()?.slug || '';
      if (isPlatformBrowser(this.platformId) && slug && lpSlug) {
        window.location.assign(`/store/${encodeURIComponent(slug)}/lp/${encodeURIComponent(lpSlug)}`);
      }
      return;
    }
    if (clean.startsWith('#')) {
      this.handleAnnouncementLink(clean);
      return;
    }
    if (isPlatformBrowser(this.platformId) && /^https?:\/\//i.test(clean)) {
      window.location.assign(clean);
      return;
    }
    this.openCatalog();
  }
}
