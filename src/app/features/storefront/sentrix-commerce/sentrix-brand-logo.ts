import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const AMAR_BAZAR_LOGO_URL = '/assets/aistudio/amar_bazar_adea233a.png';
const LEGACY_AMAR_BAZAR_LOGO_URL = '/assets/aistudio/amar_bazar-2_7f5654f2.png';

@Component({
  selector: 'app-sentrix-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isPanjabi()) {
      @if (logoUrl()) {
        <img
          [src]="logoUrl()"
          [alt]="brandName() || 'PANJABI'"
          [style.height.px]="logoHeight()"
          class="w-auto max-w-[190px] object-contain select-none"
          referrerpolicy="no-referrer"
        />
      } @else {
        <span
          class="inline-flex items-center font-extrabold uppercase tracking-[0.06em] leading-none select-none"
          style="font-family: 'Jost', sans-serif;"
          [style.font-size.px]="panjabiWordmarkSize()"
          [style.color]="forceWhite() ? '#FFFFFF' : (darkSurface() ? '#C59B56' : '#183D35')"
        >
          {{ brandName() || 'PANJABI' }}
        </span>
      }
    } @else if (usesAmarBazarLogoAsset()) {
      @if (!darkSurface() && !forceWhite()) {
        <img
          [src]="amarBazarLogoUrl"
          [alt]="brandName() || 'Amar Bazar'"
          [style.height.px]="amarBazarLogoHeight()"
          class="w-auto max-w-[205px] sm:max-w-[265px] object-contain mix-blend-multiply select-none"
        />
      } @else {
        <span class="inline-flex items-center rounded-lg bg-white px-2.5 py-1 shadow-xs">
          <img
            [src]="amarBazarLogoUrl"
            [alt]="brandName() || 'Amar Bazar'"
            [style.height.px]="Math.max(30, Math.round(amarBazarLogoHeight() * 0.9))"
            class="w-auto max-w-[185px] sm:max-w-[230px] object-contain select-none"
          />
        </span>
      }
    } @else if (isNexoraWordmark() && !logoUrl()) {
      @if (!darkSurface() && !forceWhite()) {
        <img
          src="/assets/aistudio/Nexora_Mart_Logo_with_Shopping_Cart_d5e1a373.png"
          [alt]="brandName()"
          [style.height.px]="nexoraLogoHeight()"
          class="w-auto max-w-[170px] sm:max-w-[225px] object-contain mix-blend-multiply select-none"
        />
      } @else {
        <span class="inline-flex flex-col items-start select-none leading-none">
          <svg
            viewBox="0 0 180 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            [style.height.px]="Math.max(11, Math.round(logoHeight() * 0.34))"
            class="w-auto mb-0.5"
            aria-hidden="true"
          >
            <path d="M6 25C36 18 58 17 78 17" [attr.stroke]="forceWhite() ? '#ffffff' : '#FF6900'" stroke-width="3.2" stroke-linecap="round" />
            <path d="M112 17C134 17 154 19 174 25" [attr.stroke]="forceWhite() ? '#ffffff' : '#FF6900'" stroke-width="3.2" stroke-linecap="round" />
            <path d="M84 4H90L93.5 18H109L112 8.5H91.5" [attr.stroke]="forceWhite() ? '#ffffff' : '#FF6900'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            <line x1="77" y1="10" x2="87" y2="10" [attr.stroke]="forceWhite() ? '#ffffff' : '#FF6900'" stroke-width="2.2" stroke-linecap="round" />
            <line x1="79" y1="14.5" x2="88" y2="14.5" [attr.stroke]="forceWhite() ? '#ffffff' : '#FF6900'" stroke-width="2.2" stroke-linecap="round" />
            <circle cx="95" cy="22" r="2.2" [attr.fill]="forceWhite() ? '#ffffff' : '#FF6900'" />
            <circle cx="107" cy="22" r="2.2" [attr.fill]="forceWhite() ? '#ffffff' : '#FF6900'" />
          </svg>
          <span
            class="inline-flex items-center font-extrabold uppercase tracking-[-0.03em] leading-none"
            [style.font-size.px]="Math.max(17, Math.round(logoHeight() * 0.56))"
          >
            <span [class]="forceWhite() ? 'text-white' : 'text-[#FF6900]'">{{ primaryWord() }}</span>
            @if (secondaryWord()) {
              <span class="ml-1 text-white">{{ secondaryWord() }}</span>
            }
          </span>
        </span>
      }
    } @else {
    <span class="inline-flex items-center gap-2.5 select-none">
      @if (brandDisplay() !== 'name') {
        @if (logoUrl()) {
          <img
            [src]="logoUrl()"
            [alt]="brandName()"
            [style.height.px]="logoHeight()"
            class="w-auto max-w-[180px] object-contain"
            referrerpolicy="no-referrer"
          />
        } @else {
          <!-- Sentrix Commerce Shopping Bag SVG Emblem -->
          <span
            class="inline-flex items-center justify-center rounded-xl shrink-0 shadow-xs"
            [style.width.px]="iconBoxSize()"
            [style.height.px]="iconBoxSize()"
            [style.background-color]="forceWhite() ? 'rgba(255,255,255,0.18)' : primaryColor()"
            [class.ring-1]="forceWhite()"
            [class.ring-white/30]="forceWhite()"
          >
            <svg
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              class="w-[68%] h-[68%]"
              aria-hidden="true"
            >
              <path
                d="M12 13V10.5C12 7.46 14.46 5 17.5 5H18.5C21.54 5 24 7.46 24 10.5V13"
                stroke="white"
                stroke-width="2.4"
                stroke-linecap="round"
              />
              <rect
                x="6"
                y="11.5"
                width="24"
                height="19.5"
                rx="4.5"
                fill="white"
                fill-opacity="0.16"
                stroke="white"
                stroke-width="2.2"
              />
              <path
                d="M21.2 17.6C20.5 16.7 19.3 16.3 17.9 16.3C16.1 16.3 14.9 17.1 14.9 18.3C14.9 19.5 16 20 18.2 20.4C20.5 20.9 22 21.7 22 23.6C22 25.6 20.3 26.8 17.8 26.8C15.9 26.8 14.4 26.1 13.5 25"
                stroke="white"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
        }
      }

      @if (brandDisplay() !== 'logo') {
        @if (inlineName()) {
          <span class="flex flex-col leading-tight text-left min-w-0">
            <span class="flex items-baseline gap-1 text-[17px] sm:text-[18px] font-extrabold tracking-tight truncate">
              <span [class]="forceWhite() || darkSurface() ? 'text-white' : 'text-slate-900'">
                {{ primaryWord() }}
              </span>
              @if (secondaryWord()) {
                <span [style.color]="forceWhite() ? '#ffffff' : primaryColor()">
                  {{ secondaryWord() }}
                </span>
              }
            </span>
            @if (tagline()) {
              <span
                class="text-[10.5px] font-medium truncate"
                [class]="forceWhite() ? 'text-white/85' : (darkSurface() ? 'text-slate-400' : 'text-slate-500')"
              >
                {{ tagline() }}
              </span>
            }
          </span>
        } @else {
          <span class="flex flex-col leading-none text-left">
            <span
              class="text-[17px] sm:text-[19px] font-extrabold tracking-tight"
              [class]="forceWhite() || darkSurface() ? 'text-white' : 'text-slate-900'"
            >
              {{ primaryWord() }}
            </span>
            @if (secondaryWord()) {
              <span
                class="text-[11px] font-bold tracking-tight mt-0.5"
                [style.color]="forceWhite() ? 'rgba(255,255,255,0.9)' : primaryColor()"
              >
                {{ secondaryWord() }}
              </span>
            }
          </span>
        }
      }
    </span>
    }
  `,
})
export class SentrixBrandLogo {
  readonly Math = Math;
  readonly amarBazarLogoUrl = AMAR_BAZAR_LOGO_URL;
  readonly brandName = input<string>('Sentrix Commerce');
  readonly logoUrl = input<string>('');
  readonly brandDisplay = input<'logo' | 'logo_and_name' | 'name'>('logo_and_name');
  readonly logoHeight = input<number>(38);
  readonly primaryColor = input<string>('#EE2B55');
  readonly darkSurface = input<boolean>(false);
  readonly inlineName = input<boolean>(false);
  readonly tagline = input<string>('');
  readonly forceWhite = input<boolean>(false);
  readonly isAmarBazar = input<boolean>(false);
  readonly isPanjabi = input<boolean>(false);

  readonly isNexoraWordmark = computed(() =>
    (this.brandName() || '').toUpperCase().includes('NEXORA'),
  );
  readonly isAmarBazarWordmark = computed(() => {
    const raw = (this.brandName() || '').trim();
    return this.isAmarBazar() || raw.toUpperCase().includes('AMAR') || raw.includes('আমার বাজার');
  });

  readonly usesAmarBazarLogoAsset = computed(() => {
    const customUrl = (this.logoUrl() || '').trim();
    if (customUrl === AMAR_BAZAR_LOGO_URL || customUrl === LEGACY_AMAR_BAZAR_LOGO_URL) return true;
    return this.isAmarBazarWordmark() && !customUrl;
  });

  readonly panjabiWordmarkSize = computed(() => Math.max(20, Math.round(this.logoHeight() * 0.86)));

  readonly amarBazarLogoHeight = computed(() => Math.max(36, Math.round(this.logoHeight() * 1.28)));

  readonly nexoraLogoHeight = computed(() => Math.max(38, Math.round(this.logoHeight() * 1.24)));

  readonly iconBoxSize = computed(() => Math.max(28, Math.min(54, this.logoHeight())));

  readonly primaryWord = computed(() => {
    const parts = (this.brandName() || 'Sentrix Commerce').trim().split(/\s+/);
    return parts[0] || 'Sentrix';
  });

  readonly secondaryWord = computed(() => {
    const parts = (this.brandName() || 'Sentrix Commerce').trim().split(/\s+/);
    return parts.slice(1).join(' ');
  });
}
