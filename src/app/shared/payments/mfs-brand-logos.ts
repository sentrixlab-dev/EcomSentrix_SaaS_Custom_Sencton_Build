import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MfsChannel = 'BKASH' | 'NAGAD' | 'ROCKET' | 'UPAY' | 'BANGLA_QR';

export interface MfsChannelTheme {
  channel: MfsChannel;
  labelEn: string;
  labelBn: string;
  primary: string;
  primaryDark: string;
  accent: string;
  softBg: string;
  borderTint: string;
  waveTop1: string;
  waveTop2: string;
  waveTop3: string;
  panelGradient: string;
  ctaGradient: string;
  ctaTextColor: string;
  ctaShadow: string;
  badgeTextColor: string;
  dialCode: string;
}

export const MFS_CHANNEL_THEMES: Record<MfsChannel, MfsChannelTheme> = {
  BKASH: {
    channel: 'BKASH',
    labelEn: 'bKash',
    labelBn: 'বিকাশ',
    primary: '#E2136E',
    primaryDark: '#B10B55',
    accent: '#FF4B96',
    softBg: '#FFF1F7',
    borderTint: '#FBCFE8',
    waveTop1: '#E2136E',
    waveTop2: '#FF5AA2',
    waveTop3: '#FCE0EE',
    panelGradient: 'linear-gradient(160deg, #EC1875 0%, #C20D5C 100%)',
    ctaGradient: 'linear-gradient(180deg, #EC1875 0%, #BD0B58 100%)',
    ctaTextColor: '#FFFFFF',
    ctaShadow: '0 8px 20px -4px rgba(226, 19, 110, 0.42)',
    badgeTextColor: '#E2136E',
    dialCode: '*247#',
  },
  NAGAD: {
    channel: 'NAGAD',
    labelEn: 'Nagad',
    labelBn: 'নগদ',
    primary: '#EC1C24',
    primaryDark: '#C41219',
    accent: '#F7941D',
    softBg: '#FFF6F0',
    borderTint: '#FED7AA',
    waveTop1: '#E82026',
    waveTop2: '#F99D1C',
    waveTop3: '#FDE4C8',
    panelGradient: 'linear-gradient(160deg, #F67C1E 0%, #DB1A22 100%)',
    ctaGradient: 'linear-gradient(180deg, #F67C1E 0%, #DC1B22 100%)',
    ctaTextColor: '#FFFFFF',
    ctaShadow: '0 8px 20px -4px rgba(236, 28, 36, 0.40)',
    badgeTextColor: '#E11D24',
    dialCode: '*167#',
  },
  ROCKET: {
    channel: 'ROCKET',
    labelEn: 'Rocket',
    labelBn: 'রকেট',
    primary: '#8C1D82',
    primaryDark: '#5B0B5A',
    accent: '#C142B8',
    softBg: '#FAF2FB',
    borderTint: '#E9D5FF',
    waveTop1: '#7E1678',
    waveTop2: '#BD42B6',
    waveTop3: '#ECD5F0',
    panelGradient: 'linear-gradient(160deg, #94208B 0%, #5C0B5A 100%)',
    ctaGradient: 'linear-gradient(180deg, #94208B 0%, #5E0C5B 100%)',
    ctaTextColor: '#FFFFFF',
    ctaShadow: '0 8px 20px -4px rgba(140, 29, 130, 0.42)',
    badgeTextColor: '#8C1D82',
    dialCode: '*322#',
  },
  UPAY: {
    channel: 'UPAY',
    labelEn: 'Upay',
    labelBn: 'উপায়',
    primary: '#0062BD',
    primaryDark: '#00428A',
    accent: '#FFD200',
    softBg: '#EFF7FF',
    borderTint: '#93C5FD',
    waveTop1: '#0064C2',
    waveTop2: '#FFD200',
    waveTop3: '#FFE45E',
    panelGradient: 'linear-gradient(180deg, #0070D4 0%, #004DA1 100%)',
    ctaGradient: 'linear-gradient(180deg, #FFDA1A 0%, #F5B400 100%)',
    ctaTextColor: '#0B1B34',
    ctaShadow: '0 8px 22px -4px rgba(245, 180, 0, 0.50)',
    badgeTextColor: '#0062BD',
    dialCode: '*268#',
  },
  BANGLA_QR: {
    channel: 'BANGLA_QR',
    labelEn: 'Bangla QR',
    labelBn: 'বাংলা QR',
    primary: '#0E7C2F',
    primaryDark: '#075820',
    accent: '#22C55E',
    softBg: '#ECFDF3',
    borderTint: '#BBF7D0',
    waveTop1: '#0E7C2F',
    waveTop2: '#34C759',
    waveTop3: '#D3F4DB',
    panelGradient: 'linear-gradient(160deg, #128C37 0%, #065B20 100%)',
    ctaGradient: 'linear-gradient(180deg, #138E38 0%, #065B20 100%)',
    ctaTextColor: '#FFFFFF',
    ctaShadow: '0 8px 20px -4px rgba(14, 124, 47, 0.40)',
    badgeTextColor: '#0E7C2F',
    dialCode: 'QR Scan',
  },
};

@Component({
  selector: 'app-mfs-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (channel()) {
      @case ('BKASH') {
        @if (variant() === 'header') {
          <span class="inline-flex items-center gap-1.5 select-none">
            <span class="text-[22px] font-bold tracking-tight leading-none">
              <span class="text-[#E2136E]">b</span><span class="text-slate-900">Kash</span>
            </span>
            <svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <polygon points="8,10 34,14 26,34" fill="#E2136E" />
              <polygon points="34,14 48,30 26,34" fill="#B50A54" />
              <polygon points="26,34 48,30 20,56" fill="#F43F8E" />
              <polygon points="48,30 58,28 44,36" fill="#D11164" />
              <polygon points="26,34 20,56 14,44" fill="#9E0849" />
            </svg>
          </span>
        } @else {
          <span class="inline-flex items-center gap-0.5 select-none">
            <span class="text-[11px] font-bold tracking-tight leading-none">
              <span class="text-[#E2136E]">b</span><span class="text-slate-900">Kash</span>
            </span>
            <svg class="h-5 w-5 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <polygon points="8,10 34,14 26,34" fill="#E2136E" />
              <polygon points="34,14 48,30 26,34" fill="#B50A54" />
              <polygon points="26,34 48,30 20,56" fill="#F43F8E" />
              <polygon points="48,30 58,28 44,36" fill="#D11164" />
            </svg>
          </span>
        }
      }

      @case ('NAGAD') {
        @if (variant() === 'header') {
          <span class="inline-flex items-center gap-2 select-none">
            <svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <circle cx="32" cy="34" r="22" fill="#EC1C24" />
              <path d="M18 34c0-9 7-16 16-16 5 0 9 2 12 6-4-2-8-2-12 0-6 3-9 10-7 16 2 6 9 10 15 8-3 4-9 7-15 6-6-1-9-11-9-20Z" fill="#F7941D" />
              <path d="M30 8c6 2 10 8 9 15-4-4-8-6-13-6 2-3 3-6 4-9Z" fill="#EC1C24" />
              <path d="M39 11c5 3 8 9 7 15-3-3-6-5-10-6 2-3 3-6 3-9Z" fill="#F7941D" />
              <circle cx="32" cy="35" r="7" fill="#FFFFFF" />
            </svg>
            <span class="text-[22px] font-extrabold text-[#EC1C24] tracking-tight leading-none">নগদ</span>
          </span>
        } @else {
          <span class="inline-flex items-center gap-1 select-none">
            <svg class="h-5 w-5 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <circle cx="32" cy="34" r="22" fill="#EC1C24" />
              <path d="M18 34c0-9 7-16 16-16 5 0 9 2 12 6-4-2-8-2-12 0-6 3-9 10-7 16 2 6 9 10 15 8-3 4-9 7-15 6-6-1-9-11-9-20Z" fill="#F7941D" />
              <circle cx="32" cy="35" r="7" fill="#FFFFFF" />
            </svg>
            <span class="text-[12px] font-extrabold text-[#EC1C24] leading-none">নগদ</span>
          </span>
        }
      }

      @case ('ROCKET') {
        @if (variant() === 'header') {
          <span class="inline-flex items-center gap-1.5 select-none">
            <svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <path d="M56 10L10 28l17 8 29-26Z" fill="#8C1D82" />
              <path d="M56 10L27 36l6 18 23-44Z" fill="#6B1065" />
              <path d="M27 36l6 18 6-11-12-7Z" fill="#B535A9" />
              <circle cx="14" cy="48" r="3" fill="#8C1D82" />
              <circle cx="21" cy="53" r="2" fill="#B535A9" />
            </svg>
            <span class="text-[22px] font-extrabold text-[#8C1D82] tracking-tight leading-none">রকেট</span>
          </span>
        } @else {
          <span class="inline-flex flex-col items-center justify-center leading-none select-none">
            <svg class="h-4 w-5 shrink-0" viewBox="0 0 64 48" fill="none" aria-hidden="true">
              <path d="M58 4L8 22l17 7 33-25Z" fill="#8C1D82" />
              <path d="M58 4L25 29l6 15 27-40Z" fill="#6B1065" />
            </svg>
            <span class="text-[11px] font-extrabold text-[#8C1D82] mt-0.5">রকেট</span>
          </span>
        }
      }

      @case ('UPAY') {
        @if (variant() === 'header') {
          <span class="inline-flex items-center gap-2 select-none">
            <svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <circle cx="18" cy="14" r="6" fill="#FFCD00" />
              <circle cx="46" cy="14" r="6" fill="#0054A6" />
              <path d="M12 24c0 16 8 28 20 30V40c-6-2-10-8-10-16H12Z" fill="#FFCD00" />
              <path d="M52 24c0 16-8 28-20 30V40c6-2 10-8 10-16h10Z" fill="#0054A6" />
              <path d="M22 38l10 16 10-16-10 4-10-4Z" fill="#0E7C52" />
            </svg>
            <span class="text-[22px] font-extrabold text-slate-900 tracking-tight leading-none">উপায়</span>
          </span>
        } @else {
          <span class="inline-flex flex-col items-center justify-center leading-none select-none">
            <svg class="h-5 w-6 shrink-0" viewBox="0 0 64 56" fill="none" aria-hidden="true">
              <circle cx="18" cy="11" r="5.5" fill="#FFCD00" />
              <circle cx="46" cy="11" r="5.5" fill="#0054A6" />
              <path d="M12 21c0 15 8 25 20 27V36c-6-2-10-7-10-15H12Z" fill="#FFCD00" />
              <path d="M52 21c0 15-8 25-20 27V36c6-2 10-7 10-15h10Z" fill="#0054A6" />
              <path d="M23 34l9 14 9-14-9 3.5-9-3.5Z" fill="#0E7C52" />
            </svg>
            <span class="text-[11px] font-extrabold text-slate-900 mt-0.5">উপায়</span>
          </span>
        }
      }

      @case ('BANGLA_QR') {
        @if (variant() === 'header') {
          <span class="inline-flex items-center gap-2 select-none">
            <svg class="h-8 w-8 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <rect x="6" y="6" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="12" y="12" width="6" height="6" fill="#E11D24" />
              <rect x="40" y="6" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="46" y="12" width="6" height="6" fill="#0E7C2F" />
              <rect x="6" y="40" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="12" y="46" width="6" height="6" fill="#0E7C2F" />
              <rect x="30" y="28" width="10" height="10" rx="2" fill="#E11D24" />
              <rect x="44" y="34" width="14" height="6" rx="1.5" fill="#0E7C2F" />
              <rect x="32" y="44" width="12" height="14" rx="2" fill="#0E7C2F" />
              <rect x="48" y="46" width="10" height="12" rx="2" fill="#E11D24" />
            </svg>
            <span class="flex flex-col leading-none">
              <span class="text-[10px] font-black tracking-widest text-[#E11D24]">BANGLA</span>
              <span class="text-[18px] font-black text-[#0E7C2F]">QR</span>
            </span>
          </span>
        } @else {
          <span class="inline-flex flex-col items-center justify-center leading-none select-none">
            <svg class="h-5 w-5 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <rect x="6" y="6" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="12" y="12" width="6" height="6" fill="#E11D24" />
              <rect x="40" y="6" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="46" y="12" width="6" height="6" fill="#0E7C2F" />
              <rect x="6" y="40" width="18" height="18" rx="3" stroke="#0E7C2F" stroke-width="5" />
              <rect x="12" y="46" width="6" height="6" fill="#0E7C2F" />
              <rect x="30" y="28" width="10" height="10" rx="2" fill="#E11D24" />
              <rect x="44" y="40" width="14" height="18" rx="2" fill="#0E7C2F" />
            </svg>
            <span class="text-[9.5px] font-extrabold text-slate-900 mt-0.5 tracking-tight">Bangla QR</span>
          </span>
        }
      }
    }
  `,
})
export class MfsBrandLogoComponent {
  readonly channel = input.required<MfsChannel>();
  readonly variant = input<'header' | 'tab'>('tab');
}
