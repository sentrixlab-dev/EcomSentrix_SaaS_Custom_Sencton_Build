export type ViewportMode = 'desktop' | 'tablet' | 'mobile';
export type DeviceVisibility = 'both' | 'desktop_only' | 'mobile_only';
export type ZoomLevel = 50 | 75 | 100 | 125 | 150;
export type LinkTargetType = 'product' | 'category' | 'page' | 'custom';
export type StorefrontPageView = 'home' | 'catalog' | 'categories' | 'product' | 'checkout' | 'confirmed' | 'account';

export type HomeReorderableSectionId =
  | 'hero'
  | 'trustBadges'
  | 'categories'
  | 'flashSale'
  | 'featuredProducts'
  | 'sale'
  | 'dealOfTheDay'
  | 'shopByCategory'
  | 'newArrivals'
  | 'promoBanner';

export const DEFAULT_HOME_SECTION_ORDER: HomeReorderableSectionId[] = [
  'hero',
  'trustBadges',
  'categories',
  'flashSale',
  'featuredProducts',
  'sale',
  'dealOfTheDay',
  'shopByCategory',
  'newArrivals',
  'promoBanner',
];

export interface AnnouncementUtilityItem {
  id: string;
  icon: string;
  text: string;
  target?: LinkTarget;
}

export interface AnnouncementRightLink {
  id: string;
  icon: string;
  label: string;
  target: string | LinkTarget;
}

export interface LinkTarget {
  type: LinkTargetType;
  value: string;
  label?: string;
}

export interface HeroSideBanner {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  discountBadge: string;
  ctaLabel: string;
  imageUrl: string;
  bgTone: string;
  target: LinkTarget;
}

export interface FlashSaleItemConfig {
  productId: string;
  dealPrice: number;
  startsAt: string;
  endsAt: string;
  qtyLimit?: number;
}

export interface TrustBadgeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
}

export interface PromoHighlightItem {
  id: string;
  title: string;
  subtitle: string;
}

export interface FooterColumnConfig {
  id: string;
  type: 'categories' | 'links' | 'contact';
  title: string;
  links: { label: string; target: LinkTarget }[];
}

export interface ThemeBuilderConfig {
  templateId: string;
  templateName: string;
  version: number;
  sectionOrder?: HomeReorderableSectionId[];
  sectionDeviceVisibility?: Partial<Record<BuilderSectionId, DeviceVisibility>>;
  sections: {
    announcementBar: {
      visible: boolean;
      content: {
        message: string;
        emoji: string;
        linkLabel: string;
        linkUrl: LinkTarget;
        quickLinks: string[];
        utilityItems?: AnnouncementUtilityItem[];
        rightLinks?: AnnouncementRightLink[];
      };
      style: {
        bgColor: string;
        textColor: string;
        fontSize: number;
      };
      advanced: {
        hideOnScroll: boolean;
        showHotline: boolean;
      };
    };
    header: {
      visible: boolean;
      navBarColor: string;
      brandDisplay: 'logo' | 'logo_and_name' | 'name';
      brandNameOverride: string;
      logoUrl: string;
      logoPosition: 'left' | 'center';
      logoHeight: number;
      showCategoriesDropdown: boolean;
      dropdownLabel: string;
      useDbCategories: boolean;
      navLinks: { label: string; target: LinkTarget }[];
      showHotline: boolean;
      hotlineLabel: string;
      hotlineNumber: string;
      hotlinePosition: 'header' | 'main_nav' | 'both';
    };
    hero: {
      visible: boolean;
      content: {
        bgImage: string;
        focalX: number;
        focalY: number;
        mobileBgImage?: string;
        mobileFocalX?: number;
        mobileFocalY?: number;
        title: string;
        subtitle: string;
        buttonText: string;
        buttonTarget: LinkTarget;
        showBadge: boolean;
        badgeText: string;
        showSideBanners: boolean;
        showSideBannersOnMobile?: boolean;
        sideBanners: HeroSideBanner[];
      };
      style: {
        overlayColor: string;
        overlayOpacity: number;
        titleColor: string;
        subtitleColor: string;
        titleSize: number;
        mobileTitleSize?: number;
        buttonStyle: 'primary' | 'secondary' | 'accent';
        contentAlign: 'left' | 'center' | 'right';
        textWidth: 'narrow' | 'standard' | 'full';
        badgeColor: string;
        textShadow: boolean;
      };
      advanced: {
        sectionHeight: number;
        mobileSectionHeight?: number;
        sectionWidth: 'full' | 'contained';
      };
    };
    newsTicker: {
      visible: boolean;
      content: {
        messages: string[];
      };
      style: {
        bgColor: string;
        textColor: string;
        speedSeconds: number;
      };
      advanced: {
        direction: 'left' | 'right';
        pauseOnHover: boolean;
      };
    };
    categories: {
      visible: boolean;
      categoryIds: string[];
    };
    shopByCategory: {
      visible: boolean;
      categoryIds: string[];
    };
    featuredProducts: {
      visible: boolean;
      productIds: string[];
    };
    sectionHeadings: {
      categories: { heading: string; subtitle: string; linkLabel: string };
      featured: { heading: string; subtitle: string; linkLabel: string };
      bestDeal: { heading: string; subtitle: string; linkLabel: string };
      newArrivals: { heading: string; subtitle: string; linkLabel: string };
      justForYou: { heading: string; subtitle: string; linkLabel: string };
    };
    newArrivals: {
      visible: boolean;
      showBanners: boolean;
      bannerPosition: 'above' | 'below' | 'standalone';
      bannerWidth: 'contained' | 'full';
      bannerOverlay: boolean;
      banners: { id: string; imageUrl: string; title: string; link: LinkTarget }[];
      productIds: string[];
    };
    sale: {
      visible: boolean;
      productIds: string[];
    };
    flashSale: {
      visible: boolean;
      showTopBanner: boolean;
      bannerTitle: string;
      bannerSubtitle: string;
      cardBadge: string;
      cardTitle: string;
      cardDescription: string;
      cardCtaLabel: string;
      cardBackdropImage: string;
      endTime: string;
      items: FlashSaleItemConfig[];
    };
    dealOfTheDay: {
      visible: boolean;
      productId: string;
      title: string;
      subtitle: string;
      badgeText: string;
      bgStyle: 'default' | 'gradient' | 'bordered' | 'card';
      endTime: string;
      showCountdown: boolean;
      showDiscountPercent: boolean;
    };
    trustBadges: {
      visible: boolean;
      badges: TrustBadgeItem[];
    };
    promoBanner: {
      visible: boolean;
      tagline: string;
      title: string;
      description: string;
      buttonLabel: string;
      buttonTarget: LinkTarget;
      highlights: PromoHighlightItem[];
    };
    footer: {
      visible: boolean;
      columnsCount: 2 | 3 | 4;
      columns: FooterColumnConfig[];
      bgColor: string;
      darkBgColor: string;
      textColor: string;
      headingColor: string;
      showPaymentMethods: boolean;
      paymentMethods: string[];
      customPaymentImage: string;
      showCompanyInfo: boolean;
      logoUrl: string;
      logoAlign: 'left' | 'center' | 'right';
      logoHeight: number;
      tagline: string;
      businessHours: string;
      contactPhone: string;
      contactEmail: string;
      showSocialLinks: boolean;
      showAppLinks: boolean;
      copyrightText: string;
      designerCredit: string;
    };
  };
  themeSettings: {
    socialWidget: {
      enabled: boolean;
      position: 'bottom-right' | 'bottom-left';
    };
    colours: {
      preset: string;
      primary: string;
      secondary: string;
      accent: string;
      background: string;
      foreground: string;
    };
    layout: {
      mode: 'contained' | 'full_width';
    };
    storeSettings: {
      defaultThemeMode: 'light' | 'dark' | 'auto';
      showBuyNowButton: boolean;
      showFloatingCart: boolean;
      defaultLanguage: 'EN' | 'BN';
    };
  };
}

export interface ThemeColorPreset {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  foreground: string;
  footerTintLight: string;
  footerTintDark: string;
}

export interface TemplateCatalogCard {
  id: string;
  name: string;
  nameBn: string;
  categoryLabel: string;
  categoryLabelBn: string;
  categoryIcon: string;
  heroHeadline: string;
  tags: string[];
  description: string;
  descriptionBn: string;
  status: 'ACTIVE' | 'NEW' | 'COMING_SOON' | 'PREMIUM';
  primaryPreviewColor: string;
  secondaryPreviewColor: string;
  surfacePreviewColor: string;
  thumbnailImage: string;
  mockupImage?: string;
  available: boolean;
  includedInPackages?: string[];
  price?: number;
  regularPrice?: number;
  highlights?: string[];
  highlightsBn?: string[];
}

export const HERO_SAMPLE_IMAGES: { id: string; label: string; url: string }[] = [
  {
    id: 'watch_sale',
    label: 'Luxury Watch Sale',
    url: '/src/assets/images/sentrix_hero_watch_sale_1795884696896.jpg',
  },
  {
    id: 'bd_commerce',
    label: 'Modern Boutique',
    url: '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg',
  },
  {
    id: 'skincare',
    label: 'Natural Skincare',
    url: '/src/assets/images/sentrix_promo_skincare_1795884695877.jpg',
  },
  {
    id: 'essentials',
    label: 'Urban Essentials',
    url: '/src/assets/images/sentrix_promo_essentials_1795884697672.jpg',
  },
  {
    id: 'flash_studio',
    label: 'Dark Tech Studio',
    url: '/src/assets/images/sentrix_flash_backdrop_1795884698102.jpg',
  },
  {
    id: 'leather_craft',
    label: 'Leather Craft',
    url: '/src/assets/images/product_leather_bag_1795042507765.jpg',
  },
];

export const BD_PAYMENT_METHODS: { id: string; label: string; short: string; color: string }[] = [
  { id: 'Cash on Delivery', label: 'Cash on Delivery', short: 'COD', color: '#0f766e' },
  { id: 'bKash', label: 'bKash', short: 'bKash', color: '#E2136E' },
  { id: 'Nagad', label: 'Nagad', short: 'নগদ', color: '#F6921E' },
  { id: 'Rocket', label: 'Rocket', short: 'রকেট', color: '#8C3494' },
  { id: 'Upay', label: 'Upay', short: 'উপায়', color: '#0056A6' },
  { id: 'SSLCommerz', label: 'SSLCommerz', short: 'SSLCommerz', color: '#1E3A8A' },
  { id: 'aamarPay', label: 'aamarPay', short: 'aamarPay', color: '#0D9488' },
  { id: 'Visa', label: 'Visa', short: 'VISA', color: '#1A1F71' },
  { id: 'Mastercard', label: 'Mastercard', short: 'Mastercard', color: '#EB001B' },
];

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  {
    id: 'sentrix_rose',
    label: 'Sentrix Rose',
    primary: '#EE2B55',
    secondary: '#1E293B',
    accent: '#F43F5E',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#FFF1F3',
    footerTintDark: '#160D11',
  },
  {
    id: 'ecomsentrix_navy',
    label: 'Ecomsentrix Navy',
    primary: '#032679',
    secondary: '#0F172A',
    accent: '#F37700',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#EFF6FF',
    footerTintDark: '#0C1324',
  },
  {
    id: 'emerald_mart',
    label: 'Forest Emerald',
    primary: '#059669',
    secondary: '#064E3B',
    accent: '#10B981',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#ECFDF5',
    footerTintDark: '#0A1914',
  },
  {
    id: 'ocean_blue',
    label: 'Ocean Blue',
    primary: '#2563EB',
    secondary: '#1E3A8A',
    accent: '#0EA5E9',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#EFF6FF',
    footerTintDark: '#0C1526',
  },
  {
    id: 'sunset_orange',
    label: 'Sunset Orange',
    primary: '#EA580C',
    secondary: '#7C2D12',
    accent: '#F59E0B',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#FFF7ED',
    footerTintDark: '#1A110C',
  },
  {
    id: 'royal_purple',
    label: 'Royal Purple',
    primary: '#7C3AED',
    secondary: '#4C1D95',
    accent: '#A855F7',
    background: '#FFFFFF',
    foreground: '#0F172A',
    footerTintLight: '#F5F3FF',
    footerTintDark: '#140E21',
  },
  {
    id: 'dark_tech',
    label: 'Dark Tech',
    primary: '#F97316',
    secondary: '#18181B',
    accent: '#38BDF8',
    background: '#0B0F17',
    foreground: '#F8FAFC',
    footerTintLight: '#F8FAFC',
    footerTintDark: '#111622',
  },
  {
    id: 'obsidian_gold',
    label: 'Obsidian Gold',
    primary: '#B45309',
    secondary: '#18181B',
    accent: '#D97706',
    background: '#FFFFFF',
    foreground: '#18181B',
    footerTintLight: '#FFFBEB',
    footerTintDark: '#18130B',
  },
  {
    id: 'nexora_orange',
    label: 'Nexora Vibrant Orange',
    primary: '#FF6900',
    secondary: '#191A1A',
    accent: '#F26513',
    background: '#FAFAFA',
    foreground: '#111827',
    footerTintLight: '#000000',
    footerTintDark: '#000000',
  },
  {
    id: 'amar_bazar_amber',
    label: 'Amar Bazar Organic Amber',
    primary: '#F48721',
    secondary: '#041F1E',
    accent: '#F48721',
    background: '#FBF9F5',
    foreground: '#111827',
    footerTintLight: '#FFFFFF',
    footerTintDark: '#041F1E',
  },
  {
    id: 'panjabi_emerald',
    label: 'Panjabi Emerald Gold',
    primary: '#183D35',
    secondary: '#111827',
    accent: '#C59B56',
    background: '#FFFFFF',
    foreground: '#111827',
    footerTintLight: '#183D35',
    footerTintDark: '#183D35',
  },
];

export const TEMPLATE_CATALOG_CARDS: TemplateCatalogCard[] = [
  {
    id: 'sentrix_commerce',
    name: 'Sentrix Commerce',
    nameBn: 'সেন্ট্রিক্স কমার্স',
    categoryLabel: 'All-in-One Flagship',
    categoryLabelBn: 'অল-ইন-ওয়ান ফ্ল্যাগশিপ',
    categoryIcon: 'storefront',
    heroHeadline: 'Modern Watch Super Sale',
    tags: ['5 Pages', 'BD Ready', 'Light & Dark'],
    description: 'High-conversion 5-page store with Bento Hero, Flash Sale & BD Checkout.',
    descriptionBn: 'হিরো বেন্টো, ফ্ল্যাশ সেল ও বিডি চেকআউটসহ পূর্ণাঙ্গ ৫-পেজ টেম্পলেট।',
    status: 'NEW',
    primaryPreviewColor: '#EE2B55',
    secondaryPreviewColor: '#1E293B',
    surfacePreviewColor: '#FFF1F3',
    thumbnailImage: '/src/assets/images/sentrix_hero_watch_sale_1795884696896.jpg',
    available: true,
    includedInPackages: ['starter', 'growth', 'enterprise', 'pkg_starter', 'pkg_growth', 'pkg_enterprise'],
    highlights: [
      'Bento Hero Slider + Side Promo Cards',
      'Flash Sale Countdown & Deal of the Day',
      '1-Page Bangladesh Checkout + Fraud Check',
    ],
    highlightsBn: [
      'বেন্টো হিরো স্লাইডার ও সাইড প্রোমো কার্ড',
      'ফ্ল্যাশ সেল কাউন্টডাউন ও ডিল অফ দ্য ডে',
      '১-পেজ বাংলাদেশ চেকআউট ও ফ্রড চেক',
    ],
  },
  {
    id: 'nexora-mart',
    name: 'Nexora Mart',
    nameBn: 'নেক্সোরা মার্ট',
    categoryLabel: 'Multipurpose Storefront',
    categoryLabelBn: 'মাল্টিপারপাস স্টোরফ্রন্ট',
    categoryIcon: 'shopping_bag',
    heroHeadline: 'Luxury & Tech Essentials',
    tags: ['Tri-Tone', 'Orange Bar', '5-Col Grid'],
    description: 'High-contrast tri-tone storefront with split hero, circular category slider, and orange-bar tabbed product grid.',
    descriptionBn: 'স্প্লিট হিরো, সার্কুলার ক্যাটাগরি স্লাইডার ও অরেঞ্জ-বার ট্যাবড প্রোডাক্ট গ্রিডসহ হাই-কনট্রাস্ট স্টোরফ্রন্ট।',
    status: 'NEW',
    primaryPreviewColor: '#FF6900',
    secondaryPreviewColor: '#141414',
    surfacePreviewColor: '#FFF7ED',
    thumbnailImage: '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg',
    mockupImage: '/assets/aistudio/NEXORA_MART_E-Commerce_Homepage_Mockup_d6cca6ea.png',
    available: true,
    includedInPackages: ['starter', 'growth', 'enterprise', 'pkg_starter', 'pkg_growth', 'pkg_enterprise'],
    highlights: [
      'Split 70/30 Hero Slider + Tech Promo Card',
      'Circular Shop by Category Carousel',
      'Orange Header Bar + Category Filter Pills + 5-Col Product Grid',
      'Dual Action Cards (Add to Cart + Buy) & Floating Cart Tab',
    ],
    highlightsBn: [
      'স্প্লিট ৭০/৩০ হিরো স্লাইডার ও প্রোমো কার্ড',
      'সার্কুলার ক্যাটাগরি ক্যারোসেল',
      'অরেঞ্জ হেডার বার + ক্যাটাগরি ফিল্টার পিল + ৫-কলাম প্রোডাক্ট গ্রিড',
      'ডুয়াল অ্যাকশন বাটন (Add to Cart + Buy) ও ফ্লোটিং কার্ট',
    ],
  },
  {
    id: 'amar-bazar',
    name: 'Amar Bazar',
    nameBn: 'আমার বাজার',
    categoryLabel: 'Organic Grocery & Food',
    categoryLabelBn: 'অর্গানিক গ্রোসারি ও ফুড',
    categoryIcon: 'eco',
    heroHeadline: 'Pure Organic Grocery & Honey',
    tags: ['Grocery', 'Warm Cream', '5-Col Grid'],
    description: 'Warm organic grocery storefront with category nav strip, 3-slide banner, featured category cards & clean footer.',
    descriptionBn: 'ক্যাটাগরি নেভ বার, ৩-স্লাইড হিরো, ফিচার্ড ক্যাটাগরি কার্ড ও ক্লিন ফুটারসহ অর্গানিক গ্রোসারি স্টোরফ্রন্ট।',
    status: 'NEW',
    primaryPreviewColor: '#F48721',
    secondaryPreviewColor: '#041F1E',
    surfacePreviewColor: '#FBF9F5',
    thumbnailImage: 'https://amarbazar.borbila.net/wp-content/uploads/2026/09/7000.jpg',
    available: true,
    includedInPackages: ['starter', 'growth', 'enterprise', 'pkg_starter', 'pkg_growth', 'pkg_enterprise'],
    highlights: [
      'Clean White Header + Horizontal Category Nav Strip',
      'Full-Width 3-Slide Organic Grocery Hero Carousel',
      'Featured Categories Grid & 5-Column Product Cards',
      'Clean White Footer with Amber Accent Bar & SSLCommerz Badges',
    ],
    highlightsBn: [
      'ক্লিন হোয়াইট হেডার ও অনুভূমিক ক্যাটাগরি নেভ স্ট্রিপ',
      'ফুল-উইডথ ৩-স্লাইড অর্গানিক গ্রোসারি হিরো ক্যারোসেল',
      'ফিচার্ড ক্যাটাগরি গ্রিড ও ৫-কলাম প্রোডাক্ট কার্ড',
      'অ্যাম্বার অ্যাকসেন্ট বার ও SSLCommerz ব্যাজসহ ক্লিন হোয়াইট ফুটার',
    ],
  },
  {
    id: 'panjabi',
    name: 'Panjabi',
    nameBn: 'পাঞ্জাবি',
    categoryLabel: 'Fashion & Apparel',
    categoryLabelBn: 'ফ্যাশন ও অ্যাপারেল',
    categoryIcon: 'checkroom',
    heroHeadline: 'Crafted for Every Celebration',
    tags: ['Ethnic Wear', 'Emerald & Gold', 'Size Guide'],
    description: 'Authentic men’s ethnic & festive Panjabi storefront with 3-row header, featured showcase, tabbed collection, filterable shop & size guide PDP.',
    descriptionBn: '৩-রো হেডার, ফিচার্ড পাঞ্জাবি, ট্যাবড কালেকশন, ফিল্টারযোগ্য শপ ও সাইজ গাইডসহ মেনস এথনিক ফ্যাশন স্টোরফ্রন্ট।',
    status: 'NEW',
    primaryPreviewColor: '#183D35',
    secondaryPreviewColor: '#C59B56',
    surfacePreviewColor: '#ECFDF5',
    thumbnailImage: 'https://panjabi.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-25-2026-02_44_29-AM-1-1.png',
    available: true,
    includedInPackages: ['starter', 'growth', 'enterprise', 'pkg_starter', 'pkg_growth', 'pkg_enterprise'],
    highlights: [
      '3-Row Emerald & White Header with Centered Nav & Dropdown',
      'Featured Panjabi 5-Col Carousel + Tabbed Collection Grid',
      'PDP with S–XXL Selector, WhatsApp Order & Men’s Size Guide',
      'Filterable Shop Sidebar, Offers & Deals Banner & Contact View',
    ],
    highlightsBn: [
      '৩-রো এমারেল্ড ও হোয়াইট হেডার এবং সেন্টার্ড নেভিগেশন',
      'ফিচার্ড পাঞ্জাবি ৫-কলাম ক্যারোসেল ও ট্যাবড কালেকশন গ্রিড',
      'S–XXL সাইজ সিলেক্টর, হোয়াটসঅ্যাপ অর্ডার ও সাইজ গাইড',
      'ফিল্টারযোগ্য শপ সাইডবার, অফার ব্যানার ও কন্টাক্ট পেজ',
    ],
  },
  {
    id: 'cyber_mart',
    name: 'CyberStore Tech',
    nameBn: 'সাইবারস্টোর টেক',
    categoryLabel: 'Electronics & Gadgets',
    categoryLabelBn: 'ইলেকট্রনিক্স ও গ্যাজেট',
    categoryIcon: 'devices',
    heroHeadline: 'Next-Gen Audio & Smart Gear',
    tags: ['Electronics', 'Specs'],
    description: 'Tech & gadget store with spec badges and quick compare.',
    descriptionBn: 'ইলেকট্রনিক্স ও গ্যাজেট শপের জন্য স্পেক-হাইলাইট লেআউট।',
    status: 'PREMIUM',
    primaryPreviewColor: '#1D4ED8',
    secondaryPreviewColor: '#0F172A',
    surfacePreviewColor: '#EFF6FF',
    thumbnailImage: '/src/assets/images/sentrix_flash_backdrop_1795884698102.jpg',
    available: true,
    includedInPackages: ['pkg_enterprise_vip'],
    price: 1850,
    regularPrice: 2650,
    highlights: [
      'Dark Mode Tech Showcase Hero',
      'Spec Comparison Badges on Product Cards',
      'Dedicated Gadget & Audio Filtering',
    ],
    highlightsBn: [
      'ডার্ক মোড টেক শোকেস হিরো',
      'প্রোডাক্ট কার্ডে স্পেক কম্পারিজন ব্যাজ',
      'গ্যাজেট ও অডিও ফিল্টারিং',
    ],
  },
  {
    id: 'atelier_luxe',
    name: 'Atelier Fashion',
    nameBn: 'আটেলিয়ার ফ্যাশন',
    categoryLabel: 'Fashion & Apparel',
    categoryLabelBn: 'ফ্যাশন ও লাইফস্টাইল',
    categoryIcon: 'checkroom',
    heroHeadline: 'Festive Panjabi & Boutique',
    tags: ['Boutique', 'Lookbook'],
    description: 'Editorial lookbook storefront for apparel & fashion brands.',
    descriptionBn: 'পাঞ্জাবি, শাড়ি ও ফ্যাশন ব্র্যান্ডের জন্য এডিটোরিয়াল লুকবুক।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#0F172A',
    secondaryPreviewColor: '#D97706',
    surfacePreviewColor: '#F8FAFC',
    thumbnailImage: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
    available: false,
  },
  {
    id: 'organic_mart',
    name: 'Organic Mart',
    nameBn: 'অর্গানিক মার্ট',
    categoryLabel: 'Grocery & Organic',
    categoryLabelBn: 'গ্রোসারি ও অর্গানিক',
    categoryIcon: 'eco',
    heroHeadline: 'Farm-Fresh Honey & Desi Food',
    tags: ['Organic', 'Quick Cart'],
    description: 'Fresh grocery, honey & organic food layout with fast add-to-cart.',
    descriptionBn: 'অর্গানিক ফুড, মধু ও গ্রোসারি স্টোরের দ্রুত অর্ডার ডিজাইন।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#059669',
    secondaryPreviewColor: '#064E3B',
    surfacePreviewColor: '#ECFDF5',
    thumbnailImage: '/src/assets/images/hero_ecommerce_bd_1795042505868.jpg',
    available: false,
  },
  {
    id: 'glow_aura',
    name: 'GlowAura Beauty',
    nameBn: 'গ্লোঅরা বিউটি',
    categoryLabel: 'Beauty & Skincare',
    categoryLabelBn: 'বিউটি ও স্কিনকেয়ার',
    categoryIcon: 'spa',
    heroHeadline: 'Clean Botanical Skincare',
    tags: ['Cosmetics', 'Soft UI'],
    description: 'Refined beauty & skincare store with shade swatches and routines.',
    descriptionBn: 'স্কিনকেয়ার ও কসমেটিক্স ব্র্যান্ডের জন্য প্রিমিয়াম ডিজাইন।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#DB2777',
    secondaryPreviewColor: '#4C0519',
    surfacePreviewColor: '#FDF2F8',
    thumbnailImage: '/src/assets/images/sentrix_promo_skincare_1795884695877.jpg',
    available: false,
  },
  {
    id: 'homenest_living',
    name: 'HomeNest Living',
    nameBn: 'হোমনেস্ট লিভিং',
    categoryLabel: 'Furniture & Decor',
    categoryLabelBn: 'ফার্নিচার ও ডেকোর',
    categoryIcon: 'chair',
    heroHeadline: 'Warm Craft & Leather Living',
    tags: ['Furniture', 'Minimal'],
    description: 'Warm interior & home decor gallery with room collections.',
    descriptionBn: 'ফার্নিচার ও হোম ডেকোর কালেকশনের জন্য মিনিমাল গ্যালারি।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#B45309',
    secondaryPreviewColor: '#292524',
    surfacePreviewColor: '#FFFBEB',
    thumbnailImage: '/src/assets/images/product_leather_bag_1795042507765.jpg',
    available: false,
  },
  {
    id: 'kidz_world',
    name: 'KidzWorld BD',
    nameBn: 'কিডসওয়ার্ল্ড বিডি',
    categoryLabel: 'Baby & Kids',
    categoryLabelBn: 'বেবি ও কিডস শপ',
    categoryIcon: 'toys',
    heroHeadline: 'Playful Baby Care & Toys',
    tags: ['Baby Care', 'Playful'],
    description: 'Cheerful baby care, toys & kids wear storefront with age filters.',
    descriptionBn: 'বেবি কেয়ার ও খেলনার স্টোরের জন্য রঙিন ও সহজ লেআউট।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#7C3AED',
    secondaryPreviewColor: '#2E1065',
    surfacePreviewColor: '#F5F3FF',
    thumbnailImage: '/src/assets/images/sentrix_promo_essentials_1795884697672.jpg',
    available: false,
  },
  {
    id: 'fitpulse_gear',
    name: 'FitPulse Sports',
    nameBn: 'ফিটপালস স্পোর্টস',
    categoryLabel: 'Sports & Fitness',
    categoryLabelBn: 'স্পোর্টস ও ফিটনেস',
    categoryIcon: 'fitness_center',
    heroHeadline: 'Performance Active & Gear',
    tags: ['Activewear', 'Bold'],
    description: 'Bold athletic & fitness gear layout built for energy and speed.',
    descriptionBn: 'স্পোর্টসওয়্যার ও ফিটনেস গিয়ারের জন্য বোল্ড ও গতিশীল থিম।',
    status: 'COMING_SOON',
    primaryPreviewColor: '#EA580C',
    secondaryPreviewColor: '#18181B',
    surfacePreviewColor: '#FFF7ED',
    thumbnailImage: '/src/assets/images/product_watch_chronograph_1795042506793.jpg',
    available: false,
  },
];

export type BuilderSectionId =
  | 'announcementBar'
  | 'header'
  | 'hero'
  | 'newsTicker'
  | 'categories'
  | 'shopByCategory'
  | 'featuredProducts'
  | 'sectionHeadings'
  | 'newArrivals'
  | 'sale'
  | 'flashSale'
  | 'dealOfTheDay'
  | 'trustBadges'
  | 'promoBanner'
  | 'footer'
  | 'socialWidget'
  | 'colours'
  | 'layout'
  | 'storeSettings';

export interface BuilderSectionMeta {
  id: BuilderSectionId;
  group: 'HOME_PAGE' | 'THEME_SETTINGS';
  title: string;
  titleBn: string;
  subtitle: string;
  subtitleBn: string;
  icon: string;
  hasVisibilityToggle: boolean;
  hasSubTabs: boolean;
}

export const BUILDER_SECTIONS_META: BuilderSectionMeta[] = [
  {
    id: 'announcementBar',
    group: 'HOME_PAGE',
    title: 'Announcement bar',
    titleBn: 'অ্যানাউন্সমেন্ট বার',
    subtitle: 'Message strip at the very top',
    subtitleBn: 'স্টোরের একদম উপরের অফার ও ইনফো বার',
    icon: 'campaign',
    hasVisibilityToggle: true,
    hasSubTabs: true,
  },
  {
    id: 'header',
    group: 'HOME_PAGE',
    title: 'Header & navigation',
    titleBn: 'হেডার ও নেভিগেশন',
    subtitle: 'Your logo, menu links and hotline',
    subtitleBn: 'লোগো, সার্চ বার, মেনু লিংক ও হটলাইন',
    icon: 'web_asset',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'hero',
    group: 'HOME_PAGE',
    title: 'Hero',
    titleBn: 'হিরো ব্যানার',
    subtitle: 'Main slider and right-side promo banners',
    subtitleBn: 'মেইন স্লাইডার ও ডানপাশের প্রমো ব্যানার',
    icon: 'photo_size_select_actual',
    hasVisibilityToggle: true,
    hasSubTabs: true,
  },
  {
    id: 'newsTicker',
    group: 'HOME_PAGE',
    title: 'News ticker',
    titleBn: 'নিউজ টিকার',
    subtitle: 'Scrolling strip of short messages',
    subtitleBn: 'চলমান অফার ও নোটিশ স্ট্রিপ',
    icon: 'view_carousel',
    hasVisibilityToggle: true,
    hasSubTabs: true,
  },
  {
    id: 'categories',
    group: 'HOME_PAGE',
    title: 'Categories',
    titleBn: 'ক্যাটাগরি',
    subtitle: 'Which categories shoppers see first',
    subtitleBn: 'ক্রেতারা প্রথমে যে ক্যাটাগরিগুলো দেখবে',
    icon: 'category',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'shopByCategory',
    group: 'HOME_PAGE',
    title: 'Shop by Category',
    titleBn: 'ক্যাটাগরি অনুযায়ী শপ',
    subtitle: 'Horizontal product rows per category',
    subtitleBn: 'প্রতিটি ক্যাটাগরির জন্য আলাদা প্রোডাক্ট সারি',
    icon: 'grid_view',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'featuredProducts',
    group: 'HOME_PAGE',
    title: 'Featured products',
    titleBn: 'পপুলার / ফিচার্ড প্রোডাক্ট',
    subtitle: 'The handpicked row on your homepage',
    subtitleBn: 'হোমপেজের বাছাইকৃত জনপ্রিয় পণ্য',
    icon: 'star_outline',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'sectionHeadings',
    group: 'HOME_PAGE',
    title: 'Section headings',
    titleBn: 'সেকশন হেডিং',
    subtitle: "Edit titles, subtitles and 'View All' labels",
    subtitleBn: 'যেকোনো সেকশনের বাংলা বা ইংলিশ শিরোনাম',
    icon: 'title',
    hasVisibilityToggle: false,
    hasSubTabs: false,
  },
  {
    id: 'newArrivals',
    group: 'HOME_PAGE',
    title: 'New arrivals',
    titleBn: 'নতুন আগমন',
    subtitle: 'Banners and newest products showcase',
    subtitleBn: 'নতুন পণ্যের ব্যানার ও প্রোডাক্ট গ্রিড',
    icon: 'auto_awesome',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'sale',
    group: 'HOME_PAGE',
    title: 'Sale & Best Deal',
    titleBn: 'বেস্ট ডিল ও সেল',
    subtitle: 'Discounted deals highlighted on homepage',
    subtitleBn: 'ডিসকাউন্ট ও সেরা ডিলের পণ্যসমূহ',
    icon: 'local_offer',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'flashSale',
    group: 'HOME_PAGE',
    title: 'Flash sale',
    titleBn: 'ফ্ল্যাশ সেল',
    subtitle: 'Countdown banner and timed deal showcase',
    subtitleBn: 'কাউন্টডাউন ব্যানার ও লিমিটেড টাইম অফার',
    icon: 'bolt',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'dealOfTheDay',
    group: 'HOME_PAGE',
    title: 'Deal of the Day',
    titleBn: 'ডিল অফ দ্য ডে',
    subtitle: 'Single spotlight deal with countdown',
    subtitleBn: 'বিশেষ একটি পণ্যের আজকের ডিল',
    icon: 'timer',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'trustBadges',
    group: 'HOME_PAGE',
    title: 'Trust badges',
    titleBn: 'ট্রাস্ট ব্যাজ',
    subtitle: 'Delivery, payment and authenticity strip',
    subtitleBn: 'ডেলিভারি, পেমেন্ট ও বিশ্বাসের বার্তা',
    icon: 'verified_user',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'promoBanner',
    group: 'HOME_PAGE',
    title: 'Promo banner',
    titleBn: 'প্রমো ব্যানার',
    subtitle: 'Exclusive offers card with highlights',
    subtitleBn: 'বিশেষ অফার ও ৪টি হাইলাইট কার্ড',
    icon: 'sell',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'footer',
    group: 'HOME_PAGE',
    title: 'Footer',
    titleBn: 'ফুটার',
    subtitle: 'Columns, social links and BD payment logos',
    subtitleBn: 'কলাম, সোশ্যাল লিংক ও পেমেন্ট লোগো',
    icon: 'view_agenda',
    hasVisibilityToggle: true,
    hasSubTabs: false,
  },
  {
    id: 'socialWidget',
    group: 'THEME_SETTINGS',
    title: 'Social widget',
    titleBn: 'সোশ্যাল চ্যাট উইজেট',
    subtitle: 'Floating WhatsApp & Messenger button',
    subtitleBn: 'ভাসমান হোয়াটসঅ্যাপ ও মেসেঞ্জার বাটন',
    icon: 'chat',
    hasVisibilityToggle: false,
    hasSubTabs: false,
  },
  {
    id: 'colours',
    group: 'THEME_SETTINGS',
    title: 'Colours',
    titleBn: 'কালার ও থিম প্যালেট',
    subtitle: 'Primary brand color, presets & contrast',
    subtitleBn: 'প্রাইমারি কালার, প্রিসেট ও কনট্রাস্ট চেকার',
    icon: 'palette',
    hasVisibilityToggle: false,
    hasSubTabs: false,
  },
  {
    id: 'layout',
    group: 'THEME_SETTINGS',
    title: 'Layout',
    titleBn: 'লেআউট',
    subtitle: 'Contained or Full Width storefront canvas',
    subtitleBn: 'কনটেইনড নাকি ফুল-উইডথ লেআউট',
    icon: 'view_column',
    hasVisibilityToggle: false,
    hasSubTabs: false,
  },
  {
    id: 'storeSettings',
    group: 'THEME_SETTINGS',
    title: 'Store settings & fonts',
    titleBn: 'স্টোর সেটিংস ও ফন্ট',
    subtitle: 'Theme mode, language, EN/বাংলা fonts & Buy Now',
    subtitleBn: 'থিম মোড, ভাষা, ইংরেজি/বাংলা ফন্ট ও বাই নাউ বাটন',
    icon: 'tune',
    hasVisibilityToggle: false,
    hasSubTabs: false,
  },
];

export function defaultFlashEndIso(): string {
  const target = new Date(Date.now() + 36 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export function createDefaultSentrixBuilderConfig(opts?: {
  storeName?: string;
  hotline?: string;
  accentColor?: string;
  checkoutLanguage?: 'EN' | 'BN';
}): ThemeBuilderConfig {
  const primary = opts?.accentColor && /^#[0-9a-fA-F]{6}$/.test(opts.accentColor)
    ? opts.accentColor
    : '#EE2B55';
  const brandName = (opts?.storeName || '').trim() || 'Sentrix Commerce';
  const hotline = (opts?.hotline || '').trim() || '+880 1700-000000';
  const endIso = defaultFlashEndIso();

  return {
    templateId: 'sentrix_commerce',
    templateName: 'Sentrix Commerce',
    version: 1,
    sectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
    sectionDeviceVisibility: {
      announcementBar: 'desktop_only',
    },
    sections: {
      announcementBar: {
        visible: true,
        content: {
          message: 'Free Delivery on orders over ৳1,500 — সারাদেশে দ্রুত হোম ডেলিভারি',
          emoji: '🚚',
          linkLabel: 'Shop Deals',
          linkUrl: { type: 'page', value: 'catalog', label: 'All Products' },
          quickLinks: ['Daily Deals', 'Easy Returns', 'Help Center'],
          utilityItems: [
            {
              id: 'util_delivery',
              icon: 'local_shipping',
              text: 'Free Delivery on orders over ৳1,500 — সারাদেশে দ্রুত হোম ডেলিভারি',
            },
            {
              id: 'util_authentic',
              icon: 'verified_user',
              text: 'Authentic Products',
            },
            {
              id: 'util_returns',
              icon: 'autorenew',
              text: 'Easy Returns',
              target: { type: 'page', value: 'return-policy' },
            },
          ],
          rightLinks: [
            {
              id: 'rlink_deals',
              icon: 'local_fire_department',
              label: 'Daily Deals',
              target: { type: 'custom', value: '#flash-sale' },
            },
            {
              id: 'rlink_help',
              icon: 'help_outline',
              label: 'Help Center',
              target: { type: 'custom', value: '#store-footer' },
            },
          ],
        },
        style: {
          bgColor: '#FFFFFF',
          textColor: '#475569',
          fontSize: 12,
        },
        advanced: {
          hideOnScroll: false,
          showHotline: true,
        },
      },
      header: {
        visible: true,
        navBarColor: primary,
        brandDisplay: 'logo_and_name',
        brandNameOverride: brandName,
        logoUrl: '',
        logoPosition: 'left',
        logoHeight: 38,
        showCategoriesDropdown: true,
        dropdownLabel: 'All Categories',
        useDbCategories: false,
        navLinks: [
          { label: 'Home', target: { type: 'page', value: 'home' } },
          { label: 'Products', target: { type: 'page', value: 'catalog' } },
          { label: 'Flash Sale', target: { type: 'custom', value: '#flash-sale' } },
          { label: 'Best Deals', target: { type: 'custom', value: '#best-deal' } },
          { label: 'Track Order', target: { type: 'custom', value: '#track-order' } },
          { label: 'Contact', target: { type: 'custom', value: '#store-footer' } },
        ],
        showHotline: true,
        hotlineLabel: 'Hotline',
        hotlineNumber: hotline,
        hotlinePosition: 'main_nav',
      },
      hero: {
        visible: true,
        content: {
          bgImage: '/src/assets/images/sentrix_hero_watch_sale_1795884696896.jpg',
          focalX: 60,
          focalY: 50,
          mobileBgImage: '',
          mobileFocalX: 55,
          mobileFocalY: 50,
          title: 'Modern Watch Super Sale',
          subtitle: 'Discover authentic collections at unbeatable prices with fast nationwide Cash on Delivery.',
          buttonText: 'Shop Now',
          buttonTarget: { type: 'page', value: 'catalog' },
          showBadge: true,
          badgeText: 'SAVE UP TO 70%',
          showSideBanners: true,
          showSideBannersOnMobile: true,
          sideBanners: [
            {
              id: 'side_1',
              tag: 'NEW PRODUCT',
              title: 'Natural Skincare',
              subtitle: 'Clean glow essentials',
              discountBadge: '50% OFF',
              ctaLabel: 'Explore',
              imageUrl: '/src/assets/images/sentrix_promo_skincare_1795884695877.jpg',
              bgTone: '#E0F2FE',
              target: { type: 'page', value: 'catalog' },
            },
            {
              id: 'side_2',
              tag: 'LIMITED TIME OFFER',
              title: 'Flash Lifestyle Deals',
              subtitle: 'Daily carry & tech picks',
              discountBadge: 'UP TO 60% OFF',
              ctaLabel: 'Shop Now',
              imageUrl: '/src/assets/images/sentrix_promo_essentials_1795884697672.jpg',
              bgTone: '#FEF3C7',
              target: { type: 'custom', value: '#flash-sale' },
            },
          ],
        },
        style: {
          overlayColor: '#0B0F19',
          overlayOpacity: 45,
          titleColor: '#FFFFFF',
          subtitleColor: '#E2E8F0',
          titleSize: 42,
          mobileTitleSize: 23,
          buttonStyle: 'primary',
          contentAlign: 'left',
          textWidth: 'standard',
          badgeColor: primary,
          textShadow: true,
        },
        advanced: {
          sectionHeight: 420,
          mobileSectionHeight: 215,
          sectionWidth: 'contained',
        },
      },
      newsTicker: {
        visible: false,
        content: {
          messages: [
            '🚚 Fast nationwide delivery across 64 districts of Bangladesh',
            '💰 Cash on Delivery & bKash / Nagad accepted',
            '⭐ 100% genuine & quality-checked products',
            '🎧 Dedicated customer support 7 days a week',
          ],
        },
        style: {
          bgColor: primary,
          textColor: '#FFFFFF',
          speedSeconds: 28,
        },
        advanced: {
          direction: 'left',
          pauseOnHover: true,
        },
      },
      categories: {
        visible: true,
        categoryIds: [],
      },
      shopByCategory: {
        visible: false,
        categoryIds: [],
      },
      featuredProducts: {
        visible: true,
        productIds: [],
      },
      sectionHeadings: {
        categories: { heading: 'Shop By Categories', subtitle: '', linkLabel: 'View All' },
        featured: { heading: 'Popular Products', subtitle: '', linkLabel: 'View All' },
        bestDeal: { heading: 'Best Deal', subtitle: '', linkLabel: 'View All' },
        newArrivals: { heading: 'New Arrivals', subtitle: 'Fresh picks added this week', linkLabel: 'View All' },
        justForYou: { heading: 'Just For You', subtitle: '', linkLabel: 'Load More Products' },
      },
      newArrivals: {
        visible: false,
        showBanners: false,
        bannerPosition: 'above',
        bannerWidth: 'contained',
        bannerOverlay: true,
        banners: [],
        productIds: [],
      },
      sale: {
        visible: true,
        productIds: [],
      },
      flashSale: {
        visible: true,
        showTopBanner: true,
        bannerTitle: 'FLASH SALE',
        bannerSubtitle: 'The biggest deals are live now! Get ready to shop & save big.',
        cardBadge: 'Limited Time Only',
        cardTitle: 'FLASH SALE',
        cardDescription:
          'Don’t miss our Mega Flash Sale! Save up to 70% on electronics, fashion, beauty, and home essentials with fast nationwide delivery.',
        cardCtaLabel: 'Shop Now',
        cardBackdropImage: '/src/assets/images/sentrix_flash_backdrop_1795884698102.jpg',
        endTime: endIso,
        items: [],
      },
      dealOfTheDay: {
        visible: false,
        productId: '',
        title: 'Deal of the Day',
        subtitle: 'Grab our top-rated offer before midnight!',
        badgeText: 'HOT DEAL',
        bgStyle: 'gradient',
        endTime: endIso,
        showCountdown: true,
        showDiscountPercent: true,
      },
      trustBadges: {
        visible: true,
        badges: [
          { id: 'tb_1', icon: 'verified_user', title: 'Secure Payments', subtitle: '100% safe & trusted' },
          { id: 'tb_2', icon: 'local_shipping', title: 'Fast Delivery', subtitle: 'All over Bangladesh' },
          { id: 'tb_3', icon: 'workspace_premium', title: '100% Authentic', subtitle: 'Genuine products only' },
          { id: 'tb_4', icon: 'support_agent', title: '24/7 Support', subtitle: 'We are always here' },
          { id: 'tb_5', icon: 'autorenew', title: 'Easy Returns', subtitle: 'Hassle free returns' },
        ],
      },
      promoBanner: {
        visible: false,
        tagline: 'Special Deals',
        title: 'Exclusive Offers',
        description: 'Check out our latest deals and special offers all month long with Cash on Delivery!',
        buttonLabel: 'Explore Offers',
        buttonTarget: { type: 'page', value: 'catalog' },
        highlights: [
          { id: 'ph_1', title: 'Special Discount', subtitle: 'On selected items' },
          { id: 'ph_2', title: 'Fast Delivery', subtitle: 'Nationwide shipping' },
          { id: 'ph_3', title: 'Cash on Delivery', subtitle: 'Pay upon arrival' },
          { id: 'ph_4', title: 'Quality Guarantee', subtitle: '100% authentic items' },
        ],
      },
      footer: {
        visible: true,
        columnsCount: 4,
        columns: [
          {
            id: 'col_shop',
            type: 'links',
            title: 'Shop',
            links: [
              { label: 'All Products', target: { type: 'page', value: 'catalog' } },
              { label: 'Flash Sale', target: { type: 'custom', value: '#flash-sale' } },
              { label: 'Popular Products', target: { type: 'custom', value: '#popular-products' } },
              { label: 'Best Deals', target: { type: 'custom', value: '#best-deal' } },
            ],
          },
          {
            id: 'col_service',
            type: 'links',
            title: 'Customer Service',
            links: [
              { label: 'Help Center', target: { type: 'custom', value: '#store-footer' } },
              { label: 'Easy Returns', target: { type: 'page', value: 'return-policy' } },
              { label: 'Shipping Policy', target: { type: 'page', value: 'return-policy' } },
              { label: 'Payment Methods', target: { type: 'page', value: 'checkout' } },
              { label: 'Track Order', target: { type: 'custom', value: '#track-order' } },
            ],
          },
          {
            id: 'col_company',
            type: 'links',
            title: 'Company',
            links: [
              { label: 'About Us', target: { type: 'page', value: 'about' } },
              { label: 'Blog', target: { type: 'page', value: 'blog' } },
              { label: 'Terms & Conditions', target: { type: 'page', value: 'terms' } },
              { label: 'Privacy Policy', target: { type: 'page', value: 'privacy-policy' } },
              { label: 'Return & Refund Policy', target: { type: 'page', value: 'return-policy' } },
            ],
          },
        ],
        bgColor: '#FFF1F3',
        darkBgColor: '#160D11',
        textColor: '#475569',
        headingColor: '#0F172A',
        showPaymentMethods: true,
        paymentMethods: ['Cash on Delivery', 'bKash', 'Nagad', 'Rocket', 'Upay', 'SSLCommerz', 'aamarPay', 'Visa', 'Mastercard'],
        customPaymentImage: '',
        showCompanyInfo: true,
        logoUrl: '',
        logoAlign: 'left',
        logoHeight: 36,
        tagline: 'Your trusted online shopping destination for authentic products and fast delivery across Bangladesh.',
        businessHours: 'Sat – Thu: 9:00 AM – 10:00 PM',
        contactPhone: hotline,
        contactEmail: 'support@sentrixcommerce.com',
        showSocialLinks: true,
        showAppLinks: true,
        copyrightText: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
        designerCredit: 'Powered by Sentrix Commerce',
      },
    },
    themeSettings: {
      socialWidget: {
        enabled: true,
        position: 'bottom-right',
      },
      colours: {
        preset: 'sentrix_rose',
        primary,
        secondary: '#1E293B',
        accent: '#F43F5E',
        background: '#FFFFFF',
        foreground: '#0F172A',
      },
      layout: {
        mode: 'contained',
      },
      storeSettings: {
        defaultThemeMode: 'light',
        showBuyNowButton: true,
        showFloatingCart: true,
        defaultLanguage: opts?.checkoutLanguage ?? 'EN',
      },
    },
  };
}

export function mergeBuilderConfig(
  partial: Partial<ThemeBuilderConfig> | null | undefined,
  fallbackOpts?: { storeName?: string; hotline?: string; accentColor?: string; checkoutLanguage?: 'EN' | 'BN' },
): ThemeBuilderConfig {
  const base = createDefaultSentrixBuilderConfig(fallbackOpts);
  if (!partial) return base;
  const s = partial.sections;
  const ts = partial.themeSettings;

  const rawOrder = Array.isArray(partial.sectionOrder) && partial.sectionOrder.length > 0
    ? partial.sectionOrder.filter((id): id is HomeReorderableSectionId => DEFAULT_HOME_SECTION_ORDER.includes(id))
    : [...DEFAULT_HOME_SECTION_ORDER];
  const mergedOrder: HomeReorderableSectionId[] = [
    ...rawOrder,
    ...DEFAULT_HOME_SECTION_ORDER.filter((id) => !rawOrder.includes(id)),
  ];

  return {
    templateId: partial.templateId || base.templateId,
    templateName: partial.templateName || base.templateName,
    version: partial.version ?? base.version,
    sectionOrder: mergedOrder,
    sectionDeviceVisibility: {
      ...(base.sectionDeviceVisibility ?? {}),
      ...(partial.sectionDeviceVisibility ?? {}),
    },
    sections: {
      announcementBar: {
        visible: s?.announcementBar?.visible ?? base.sections.announcementBar.visible,
        content: {
          ...base.sections.announcementBar.content,
          ...(s?.announcementBar?.content ?? {}),
          utilityItems:
            s?.announcementBar?.content?.utilityItems !== undefined
              ? s.announcementBar.content.utilityItems
              : base.sections.announcementBar.content.utilityItems,
          rightLinks:
            s?.announcementBar?.content?.rightLinks !== undefined
              ? s.announcementBar.content.rightLinks
              : base.sections.announcementBar.content.rightLinks,
        },
        style: { ...base.sections.announcementBar.style, ...(s?.announcementBar?.style ?? {}) },
        advanced: { ...base.sections.announcementBar.advanced, ...(s?.announcementBar?.advanced ?? {}) },
      },
      header: {
        ...base.sections.header,
        ...(s?.header ?? {}),
        navLinks: s?.header?.navLinks ?? base.sections.header.navLinks,
      },
      hero: {
        visible: s?.hero?.visible ?? base.sections.hero.visible,
        content: {
          ...base.sections.hero.content,
          ...(s?.hero?.content ?? {}),
          sideBanners: s?.hero?.content?.sideBanners ?? base.sections.hero.content.sideBanners,
        },
        style: { ...base.sections.hero.style, ...(s?.hero?.style ?? {}) },
        advanced: { ...base.sections.hero.advanced, ...(s?.hero?.advanced ?? {}) },
      },
      newsTicker: {
        visible: s?.newsTicker?.visible ?? base.sections.newsTicker.visible,
        content: {
          messages: s?.newsTicker?.content?.messages ?? base.sections.newsTicker.content.messages,
        },
        style: { ...base.sections.newsTicker.style, ...(s?.newsTicker?.style ?? {}) },
        advanced: { ...base.sections.newsTicker.advanced, ...(s?.newsTicker?.advanced ?? {}) },
      },
      categories: { ...base.sections.categories, ...(s?.categories ?? {}) },
      shopByCategory: { ...base.sections.shopByCategory, ...(s?.shopByCategory ?? {}) },
      featuredProducts: { ...base.sections.featuredProducts, ...(s?.featuredProducts ?? {}) },
      sectionHeadings: {
        categories: { ...base.sections.sectionHeadings.categories, ...(s?.sectionHeadings?.categories ?? {}) },
        featured: { ...base.sections.sectionHeadings.featured, ...(s?.sectionHeadings?.featured ?? {}) },
        bestDeal: { ...base.sections.sectionHeadings.bestDeal, ...(s?.sectionHeadings?.bestDeal ?? {}) },
        newArrivals: { ...base.sections.sectionHeadings.newArrivals, ...(s?.sectionHeadings?.newArrivals ?? {}) },
        justForYou: { ...base.sections.sectionHeadings.justForYou, ...(s?.sectionHeadings?.justForYou ?? {}) },
      },
      newArrivals: { ...base.sections.newArrivals, ...(s?.newArrivals ?? {}) },
      sale: { ...base.sections.sale, ...(s?.sale ?? {}) },
      flashSale: { ...base.sections.flashSale, ...(s?.flashSale ?? {}) },
      dealOfTheDay: { ...base.sections.dealOfTheDay, ...(s?.dealOfTheDay ?? {}) },
      trustBadges: {
        visible: s?.trustBadges?.visible ?? base.sections.trustBadges.visible,
        badges: s?.trustBadges?.badges ?? base.sections.trustBadges.badges,
      },
      promoBanner: {
        ...base.sections.promoBanner,
        ...(s?.promoBanner ?? {}),
        highlights: s?.promoBanner?.highlights ?? base.sections.promoBanner.highlights,
      },
      footer: {
        ...base.sections.footer,
        ...(s?.footer ?? {}),
        columns: s?.footer?.columns ?? base.sections.footer.columns,
        paymentMethods: s?.footer?.paymentMethods ?? base.sections.footer.paymentMethods,
      },
    },
    themeSettings: {
      socialWidget: { ...base.themeSettings.socialWidget, ...(ts?.socialWidget ?? {}) },
      colours: { ...base.themeSettings.colours, ...(ts?.colours ?? {}) },
      layout: { ...base.themeSettings.layout, ...(ts?.layout ?? {}) },
      storeSettings: { ...base.themeSettings.storeSettings, ...(ts?.storeSettings ?? {}) },
    },
  };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function mixHexColors(hexA: string, hexB: string, weightA: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return hexA;
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(a.r * w + b.r * (1 - w));
  const g = Math.round(a.g * w + b.g * (1 - w));
  const bl = Math.round(a.b * w + b.b * (1 - w));
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function computeContrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function describeContrast(ratio: number): {
  level: 'AAA' | 'AA' | 'LOW';
  label: string;
} {
  if (ratio >= 7) return { level: 'AAA', label: `Contrast ${ratio}:1 — Excellent (AAA)` };
  if (ratio >= 4.5) return { level: 'AA', label: `Contrast ${ratio}:1 — Readable (AA)` };
  return { level: 'LOW', label: `Contrast ${ratio}:1 — Hard to read, aim for 4.5:1+` };
}

export function derivePrimarySoftSurface(primaryHex: string, darkMode: boolean): string {
  return darkMode
    ? mixHexColors(primaryHex, '#0F1117', 0.16)
    : mixHexColors(primaryHex, '#FFFFFF', 0.08);
}

export function deriveFooterSurface(primaryHex: string, customBg: string, darkBg: string, darkMode: boolean): string {
  if (darkMode) {
    if (darkBg && darkBg !== '#160D11') return darkBg;
    return mixHexColors(primaryHex, '#0E1016', 0.12);
  }
  if (customBg && customBg !== '#FFF1F3') return customBg;
  return mixHexColors(primaryHex, '#FFFFFF', 0.07);
}

export function getSectionDeviceVisibility(
  cfg: ThemeBuilderConfig | null | undefined,
  id: BuilderSectionId,
): DeviceVisibility {
  const mode = cfg?.sectionDeviceVisibility?.[id];
  if (mode === 'desktop_only' || mode === 'mobile_only' || mode === 'both') {
    return mode;
  }
  return id === 'announcementBar' ? 'desktop_only' : 'both';
}

export function isSectionVisibleOnDevice(
  cfg: ThemeBuilderConfig | null | undefined,
  id: BuilderSectionId,
  isMobile: boolean,
): boolean {
  const mode = getSectionDeviceVisibility(cfg, id);
  if (mode === 'desktop_only') return !isMobile;
  if (mode === 'mobile_only') return isMobile;
  return true;
}

export function createNexoraMartPresetConfig(
  fallbackOpts?: { storeName?: string; hotline?: string; accentColor?: string; checkoutLanguage?: 'EN' | 'BN' },
): ThemeBuilderConfig {
  const base = createDefaultSentrixBuilderConfig({
    storeName: fallbackOpts?.storeName || 'Nexora Mart',
    hotline: fallbackOpts?.hotline || '01700-000000',
    accentColor: '#FF6900',
    checkoutLanguage: fallbackOpts?.checkoutLanguage || 'EN',
  });

  return {
    ...base,
    templateId: 'nexora-mart',
    templateName: 'Nexora Mart',
    sectionOrder: ['hero', 'shopByCategory', 'featuredProducts', 'newArrivals', 'trustBadges'],
    sections: {
      ...base.sections,
      announcementBar: {
        ...base.sections.announcementBar,
        visible: true,
        content: {
          ...base.sections.announcementBar.content,
          message: 'Need any help? Call: 01700-000000',
          linkLabel: 'Track your order',
        },
        style: {
          ...base.sections.announcementBar.style,
          bgColor: '#000000',
          textColor: '#FFFFFF',
        },
      },
      header: {
        ...base.sections.header,
        visible: true,
        navBarColor: '#FFFFFF',
        brandDisplay: 'name',
        brandNameOverride: 'NEXORA MART',
        showCategoriesDropdown: false,
        showHotline: false,
        hotlineNumber: '01700-000000',
        navLinks: [
          { label: 'Home', target: { type: 'page', value: 'home' } },
          { label: 'Shop', target: { type: 'page', value: 'catalog' } },
          { label: 'Categories', target: { type: 'page', value: 'categories' } },
          { label: 'Support', target: { type: 'page', value: 'support' } },
          { label: 'Track Order', target: { type: 'page', value: 'track-order' } },
        ],
      },
      hero: {
        ...base.sections.hero,
        visible: true,
        content: {
          ...base.sections.hero.content,
          bgImage: 'https://kafelashop.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-13-2026-08_56_31-PM-1.png',
          title: 'Luxury Attar Collection',
          subtitle: 'Pure fragrance for every moment.',
          buttonText: 'Shop Now',
          showBadge: false,
          showSideBanners: true,
          sideBanners: [
            {
              id: 'nexora-side-1',
              tag: 'TECH-FORWARD',
              title: 'Tech-Forward',
              subtitle: 'Hear Every Detail',
              discountBadge: '',
              ctaLabel: 'Shop Now',
              imageUrl: 'https://kafelashop.borbila.net/wp-content/uploads/2026/11/Tech-Forward-Earbuds-Banner.png',
              bgTone: '#FFFFFF',
              target: { type: 'page', value: 'catalog' },
            },
          ],
        },
        style: {
          ...base.sections.hero.style,
          overlayColor: '#000000',
          overlayOpacity: 25,
          titleColor: '#111827',
          subtitleColor: '#4B5563',
          buttonStyle: 'primary',
          contentAlign: 'left',
        },
      },
      sectionHeadings: {
        ...base.sections.sectionHeadings,
        categories: {
          heading: 'SHOP BY CATEGORY',
          subtitle: 'Discover our wide range of product categories',
          linkLabel: '',
        },
        featured: {
          heading: 'Latest Products',
          subtitle: '',
          linkLabel: 'Browse All Product',
        },
      },
      categories: {
        ...base.sections.categories,
        visible: false,
      },
      shopByCategory: {
        ...base.sections.shopByCategory,
        visible: true,
      },
      sale: {
        ...base.sections.sale,
        visible: false,
      },
      flashSale: {
        ...base.sections.flashSale,
        visible: false,
      },
      dealOfTheDay: {
        ...base.sections.dealOfTheDay,
        visible: false,
      },
      newArrivals: {
        ...base.sections.newArrivals,
        visible: true,
        showBanners: true,
      },
      promoBanner: {
        ...base.sections.promoBanner,
        visible: false,
      },
      trustBadges: {
        visible: true,
        badges: [
          { id: 'tb-1', icon: 'local_shipping', title: 'FAST DELIVERY', subtitle: 'Delivery in 24/H' },
          { id: 'tb-2', icon: 'assignment_return', title: '24 HOURS RETURN', subtitle: '100% money-back guarantee' },
          { id: 'tb-3', icon: 'verified_user', title: 'SECURE PAYMENT', subtitle: 'Your money is safe' },
          { id: 'tb-4', icon: 'support_agent', title: 'SUPPORT 24/7', subtitle: 'Live contact/message' },
        ],
      },
      footer: {
        ...base.sections.footer,
        visible: true,
        tagline: 'Nexora Mart is your trusted choice for premium products and effortless shopping. Quality guaranteed, delivered straight to you.',
        businessHours: '9:00 AM – 11:00 PM',
        contactPhone: '01700-000000',
        contactEmail: 'support@example.com',
        copyrightText: '© 2026 Nexora Mart. All rights reserved.',
        designerCredit: 'Powered by Sentrix Commerce',
        bgColor: '#000000',
        darkBgColor: '#000000',
        textColor: '#D1D5DB',
        headingColor: '#FFFFFF',
      },
    },
    themeSettings: {
      ...base.themeSettings,
      colours: {
        preset: 'nexora_orange',
        primary: '#FF6900',
        secondary: '#191A1A',
        accent: '#F26513',
        background: '#FAFAFA',
        foreground: '#111827',
      },
      storeSettings: {
        ...base.themeSettings.storeSettings,
        defaultThemeMode: 'light',
        showBuyNowButton: true,
        showFloatingCart: true,
        defaultLanguage: fallbackOpts?.checkoutLanguage || 'EN',
      },
    },
  };
}

export function createAmarBazarPresetConfig(
  fallbackOpts?: { storeName?: string; hotline?: string; accentColor?: string; checkoutLanguage?: 'EN' | 'BN' },
): ThemeBuilderConfig {
  const base = createDefaultSentrixBuilderConfig({
    storeName: fallbackOpts?.storeName || 'Amar Bazar',
    hotline: fallbackOpts?.hotline || '01700-000000',
    accentColor: '#F48721',
    checkoutLanguage: fallbackOpts?.checkoutLanguage || 'EN',
  });

  return {
    ...base,
    templateId: 'amar-bazar',
    templateName: 'Amar Bazar',
    sectionOrder: ['hero', 'shopByCategory', 'featuredProducts', 'newArrivals', 'trustBadges'],
    sections: {
      ...base.sections,
      announcementBar: {
        ...base.sections.announcementBar,
        visible: false,
      },
      header: {
        ...base.sections.header,
        visible: true,
        navBarColor: '#FFFFFF',
        brandDisplay: 'logo',
        logoUrl: '/assets/aistudio/amar_bazar_adea233a.png',
        logoHeight: 44,
        brandNameOverride: 'AMAR BAZAR',
        showCategoriesDropdown: false,
        showHotline: false,
        hotlineNumber: '01700-000000',
        navLinks: [
          { label: 'Home', target: { type: 'page', value: 'home' } },
          { label: 'Shop', target: { type: 'page', value: 'catalog' } },
          { label: 'Categories', target: { type: 'page', value: 'categories' } },
          { label: 'Support', target: { type: 'page', value: 'support' } },
          { label: 'Track Order', target: { type: 'page', value: 'track-order' } },
        ],
      },
      hero: {
        ...base.sections.hero,
        visible: true,
        content: {
          ...base.sections.hero.content,
          bgImage: 'https://amarbazar.borbila.net/wp-content/uploads/2026/09/7000.jpg',
          title: 'Pure Organic Grocery',
          subtitle: 'Safe, natural and reliable food delivered straight to your home.',
          buttonText: 'Shop Now',
          showBadge: false,
          showSideBanners: false,
        },
      },
      categories: { ...base.sections.categories, visible: false },
      shopByCategory: { ...base.sections.shopByCategory, visible: true },
      sale: { ...base.sections.sale, visible: false },
      flashSale: { ...base.sections.flashSale, visible: false },
      dealOfTheDay: { ...base.sections.dealOfTheDay, visible: false },
      newArrivals: { ...base.sections.newArrivals, visible: true, showBanners: true },
      promoBanner: { ...base.sections.promoBanner, visible: false },
      sectionHeadings: {
        ...base.sections.sectionHeadings,
        categories: {
          heading: 'Featured Categories',
          subtitle: 'Explore pure organic essentials by category',
          linkLabel: '',
        },
        featured: {
          heading: 'Organic Essentials',
          subtitle: 'Handpicked natural & healthy foods for your family',
          linkLabel: 'View All Products',
        },
      },
      trustBadges: {
        visible: true,
        badges: [
          { id: 'ab-tb-1', icon: 'eco', title: '100% ORGANIC', subtitle: 'Pure & chemical-free food' },
          { id: 'ab-tb-2', icon: 'local_shipping', title: 'FAST DELIVERY', subtitle: 'Home delivery all over BD' },
          { id: 'ab-tb-3', icon: 'verified_user', title: 'SECURE PAYMENT', subtitle: 'COD, bKash, Nagad & Cards' },
          { id: 'ab-tb-4', icon: 'support_agent', title: 'SUPPORT 24/7', subtitle: 'Dedicated customer care' },
        ],
      },
      footer: {
        ...base.sections.footer,
        visible: true,
        logoUrl: '/assets/aistudio/amar_bazar_adea233a.png',
        tagline: 'Amar Bazar is dedicated to providing safe, pure and reliable organic food to every home.',
        businessHours: '9:00 AM – 11:00 PM',
        contactPhone: '01700-000000',
        contactEmail: 'support@example.com',
        copyrightText: '© 2026 Amar Bazar. All rights reserved.',
        designerCredit: 'Powered by Sentrix Commerce',
        bgColor: '#FFFFFF',
        darkBgColor: '#041F1E',
        textColor: '#374151',
        headingColor: '#111827',
      },
    },
    themeSettings: {
      ...base.themeSettings,
      colours: {
        preset: 'amar_bazar_amber',
        primary: '#F48721',
        secondary: '#041F1E',
        accent: '#F48721',
        background: '#FBF9F5',
        foreground: '#111827',
      },
      storeSettings: {
        ...base.themeSettings.storeSettings,
        defaultThemeMode: 'light',
        showBuyNowButton: true,
        showFloatingCart: true,
        defaultLanguage: fallbackOpts?.checkoutLanguage || 'EN',
      },
    },
  };
}

export function createPanjabiPresetConfig(
  fallbackOpts?: { storeName?: string; hotline?: string; accentColor?: string; checkoutLanguage?: 'EN' | 'BN' },
): ThemeBuilderConfig {
  const base = createDefaultSentrixBuilderConfig({
    storeName: fallbackOpts?.storeName || 'PANJABI',
    hotline: fallbackOpts?.hotline || '01700-000000',
    accentColor: '#C59B56',
    checkoutLanguage: fallbackOpts?.checkoutLanguage || 'EN',
  });

  return {
    ...base,
    templateId: 'panjabi',
    templateName: 'Panjabi',
    sectionOrder: ['hero', 'featuredProducts', 'newArrivals'],
    sections: {
      ...base.sections,
      announcementBar: {
        ...base.sections.announcementBar,
        visible: true,
        content: {
          ...base.sections.announcementBar.content,
          message: 'FREE DELIVERY ON ORDER OVER 2000TK',
          linkLabel: 'NEW EID COLLECTION IS LIVE',
          linkUrl: { type: 'page', value: 'catalog' },
        },
        style: {
          ...base.sections.announcementBar.style,
          bgColor: '#183D35',
          textColor: '#FFFFFF',
        },
      },
      header: {
        ...base.sections.header,
        visible: true,
        navBarColor: '#FFFFFF',
        brandDisplay: 'name',
        brandNameOverride: 'PANJABI',
        showCategoriesDropdown: false,
        showHotline: false,
        hotlineNumber: fallbackOpts?.hotline || '01700-000000',
        navLinks: [
          { label: 'HOME', target: { type: 'page', value: 'home' } },
          { label: 'SHOP', target: { type: 'page', value: 'catalog' } },
          { label: 'PANJABI', target: { type: 'page', value: 'catalog' } },
          { label: 'OFFERS & DEALS', target: { type: 'page', value: 'offers' } },
          { label: 'TRACK ORDER', target: { type: 'page', value: 'track-order' } },
          { label: 'CONTACT US', target: { type: 'page', value: 'contact' } },
        ],
      },
      hero: {
        ...base.sections.hero,
        visible: true,
        content: {
          ...base.sections.hero.content,
          bgImage: 'https://panjabi.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-25-2026-02_45_29-AM.png',
          title: 'Crafted for Every Celebration',
          subtitle: 'Premium Panjabis designed with timeless craftsmanship, modern comfort, and understated elegance.',
          buttonText: 'Shop Collection',
          showBadge: false,
          showSideBanners: false,
        },
        style: {
          ...base.sections.hero.style,
          overlayColor: '#183D35',
          overlayOpacity: 0,
          titleColor: '#183D35',
          subtitleColor: '#374151',
          buttonStyle: 'primary',
          contentAlign: 'left',
        },
      },
      categories: { ...base.sections.categories, visible: false },
      shopByCategory: { ...base.sections.shopByCategory, visible: false },
      sale: { ...base.sections.sale, visible: false },
      flashSale: { ...base.sections.flashSale, visible: false },
      dealOfTheDay: { ...base.sections.dealOfTheDay, visible: false },
      featuredProducts: { ...base.sections.featuredProducts, visible: true },
      newArrivals: { ...base.sections.newArrivals, visible: true, showBanners: false },
      promoBanner: { ...base.sections.promoBanner, visible: false },
      trustBadges: { ...base.sections.trustBadges, visible: false },
      sectionHeadings: {
        ...base.sections.sectionHeadings,
        featured: {
          heading: 'FEATURED PANJABI',
          subtitle: '',
          linkLabel: 'View All',
        },
        newArrivals: {
          heading: 'ALL PANJABI',
          subtitle: '',
          linkLabel: '',
        },
      },
      footer: {
        ...base.sections.footer,
        visible: true,
        tagline:
          'Panjabi is your premier online destination for authentic men’s ethnic fashion in Bangladesh. We bring you timeless craftsmanship and tailored fits designed for every celebration and festive moment.',
        businessHours: 'Daily: 9:00 AM – 10:00 PM',
        contactPhone: '01700-000000',
        contactEmail: 'support@example.com',
        copyrightText: '© 2026 Panjabi. All rights reserved.',
        designerCredit: 'Powered by Sentrix Commerce',
        bgColor: '#183D35',
        darkBgColor: '#183D35',
        textColor: '#E2E8F0',
        headingColor: '#C59B56',
      },
    },
    themeSettings: {
      ...base.themeSettings,
      colours: {
        preset: 'panjabi_emerald',
        primary: '#183D35',
        secondary: '#111827',
        accent: '#C59B56',
        background: '#FFFFFF',
        foreground: '#111827',
      },
      storeSettings: {
        ...base.themeSettings.storeSettings,
        defaultThemeMode: 'light',
        showBuyNowButton: true,
        showFloatingCart: true,
        defaultLanguage: fallbackOpts?.checkoutLanguage || 'EN',
      },
    },
  };
}

