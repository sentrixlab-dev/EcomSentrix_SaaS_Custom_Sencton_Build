# Theme Catalog & Preset Registration (`panjabi`)

## 1. `src/app/core/models/theme-builder.models.ts`
Add `'panjabi'` to `TemplateId`, add the preset token, catalog card, and `createPanjabiPresetConfig()`:

```ts
// In THEME_PRESETS:
panjabi_emerald: {
  id: 'panjabi_emerald',
  name: 'Panjabi Emerald Gold',
  primary: '#183D35',
  accent: '#C59B56',
  background: '#FFFFFF',
  surface: '#F9FAFB',
  headerBg: '#FFFFFF',
  footerBg: '#183D35',
  darkMode: false,
},

// In TEMPLATE_CATALOG_CARDS:
{
  id: 'panjabi',
  name: 'Panjabi',
  tagline: 'Authentic Men’s Ethnic & Festive Fashion Storefront',
  category: 'Fashion & Apparel',
  priceLabel: 'Included',
  unlocked: true,
  comingSoon: false,
  previewUrl: '/store/bdeshio?template=panjabi',
  thumbnailUrl: 'https://panjabi.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-25-2026-02_44_29-AM-1-1.png',
  accentColor: '#183D35',
}
```

### `createPanjabiPresetConfig()`
- `primaryColor`: `'#183D35'`
- `accentColor`: `'#C59B56'`
- `backgroundColor`: `'#FFFFFF'`
- `fontFamily`: `'Jost, sans-serif'`
- `announcementBar.visible`: `true`
  - `bgColor`: `'#183D35'`
  - `textColor`: `'#FFFFFF'`
- `footer.bgColor`: `'#183D35'`
- `footer.textColor`: `'#E2E8F0'`
- `footer.headingColor`: `'#C59B56'`
- `footer.contactPhone`: `'01700-000000'`
- `footer.contactEmail`: `'support@example.com'`
- `footer.address`: `'Dhaka, Bangladesh'`
- `footer.copyrightText`: `'© 2026 Panjabi. All rights reserved.'`
- `footer.designerCredit`: `'Powered by Sentrix Commerce'`

## 2. `src/app/features/storefront/storefront.page.ts`
- Detect `?template=panjabi` in query params and apply `createPanjabiPresetConfig()`.
- Bind `PANJABI_DEMO_CATEGORIES` and `PANJABI_DEMO_PRODUCTS` when active template is `'panjabi'`.

## 3. `src/app/features/store-admin/pages/admin-theme-builder.page.ts`
- In `customizeTemplate(card)`, if `card.id === 'panjabi'`, apply `createPanjabiPresetConfig()` so Theme Builder live-editing works seamlessly.
