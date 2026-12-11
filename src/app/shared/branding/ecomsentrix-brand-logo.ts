import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export const ECOMSENTRIX_LOGO_MONOGRAM = '/assets/aistudio/main-letter-final_18cf51aa.png';
export const ECOMSENTRIX_LOGO_WORDMARK_LIGHT = '/assets/aistudio/new-tex-light_c9f9717b.png';
export const ECOMSENTRIX_LOGO_WORDMARK_DARK = '/assets/aistudio/new-tex-drk_b0e06c2c.png';

export type EcomsentrixLogoVariant = 'lockup' | 'monogram' | 'wordmark';
export type EcomsentrixLogoSurface = 'auto' | 'light' | 'dark';
export type EcomsentrixLogoSize = 'xs' | 'sm' | 'sidebar' | 'header' | 'md' | 'lg';

@Component({
  selector: 'app-ecomsentrix-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex items-center shrink-0 select-none',
  },
  template: `
    <span [class]="'inline-flex items-center shrink-0 ' + gapClass()">
      @if (variant() === 'lockup' || variant() === 'monogram') {
        <img
          [src]="monogramSrc"
          [alt]="variant() === 'monogram' ? 'eComSentrix' : ''"
          [attr.aria-hidden]="variant() === 'lockup' ? 'true' : null"
          decoding="async"
          draggable="false"
          [class]="'object-contain shrink-0 block ' + monogramClass()"
        />
      }

      @if (variant() === 'lockup' || variant() === 'wordmark') {
        @if (surface() === 'light') {
          <img
            [src]="wordmarkLightSrc"
            alt="eComSentrix"
            decoding="async"
            draggable="false"
            [class]="'w-auto object-contain shrink-0 block ' + wordmarkClass()"
          />
        } @else if (surface() === 'dark') {
          <img
            [src]="wordmarkDarkSrc"
            alt="eComSentrix"
            decoding="async"
            draggable="false"
            [class]="'w-auto object-contain shrink-0 block ' + wordmarkClass()"
          />
        } @else {
          <img
            [src]="wordmarkLightSrc"
            alt="eComSentrix"
            decoding="async"
            draggable="false"
            [class]="'w-auto object-contain shrink-0 block dark:hidden ' + wordmarkClass()"
          />
          <img
            [src]="wordmarkDarkSrc"
            alt="eComSentrix"
            decoding="async"
            draggable="false"
            [class]="'w-auto object-contain shrink-0 hidden dark:block ' + wordmarkClass()"
          />
        }
      }
    </span>
  `,
})
export class EcomsentrixBrandLogoComponent {
  readonly variant = input<EcomsentrixLogoVariant>('lockup');
  readonly surface = input<EcomsentrixLogoSurface>('auto');
  readonly size = input<EcomsentrixLogoSize>('md');

  readonly monogramSrc = ECOMSENTRIX_LOGO_MONOGRAM;
  readonly wordmarkLightSrc = ECOMSENTRIX_LOGO_WORDMARK_LIGHT;
  readonly wordmarkDarkSrc = ECOMSENTRIX_LOGO_WORDMARK_DARK;

  readonly gapClass = computed(() => {
    switch (this.size()) {
      case 'xs':
        return 'gap-1.5';
      case 'sidebar':
        return 'gap-1.5';
      case 'header':
        return 'gap-1.5 sm:gap-2';
      case 'sm':
        return 'gap-2';
      case 'lg':
        return 'gap-2.5 sm:gap-3';
      case 'md':
      default:
        return 'gap-2 sm:gap-2.5';
    }
  });

  readonly monogramClass = computed(() => {
    const isSolo = this.variant() === 'monogram';
    switch (this.size()) {
      case 'xs':
        return isSolo ? 'h-5 w-5' : 'h-[18px] w-[18px] sm:h-5 sm:w-5';
      case 'sidebar':
        return isSolo ? 'h-9 w-9' : 'h-8 w-8';
      case 'header':
        return isSolo ? 'h-9 w-9' : 'h-8 w-8 sm:h-9 sm:w-9';
      case 'sm':
        return isSolo ? 'h-9 w-9' : 'h-8 w-8 sm:h-9 sm:w-9';
      case 'lg':
        return isSolo ? 'h-12 w-12 sm:h-14 sm:w-14' : 'h-10 w-10 sm:h-12 sm:w-12';
      case 'md':
      default:
        return isSolo ? 'h-10 w-10' : 'h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10';
    }
  });

  readonly wordmarkClass = computed(() => {
    switch (this.size()) {
      case 'xs':
        return 'h-[13px] sm:h-[14px]';
      case 'sidebar':
        return 'h-[19px]';
      case 'header':
        return 'h-[18px] sm:h-[23px]';
      case 'sm':
        return 'h-[20px] sm:h-[22px]';
      case 'lg':
        return 'h-[26px] sm:h-[31px]';
      case 'md':
      default:
        return 'h-[19px] sm:h-[23px] md:h-[25px]';
    }
  });
}
