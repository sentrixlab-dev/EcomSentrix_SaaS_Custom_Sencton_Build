# Google AI Studio Master Prompt — `panjabi` Storefront Template (Sentrix Commerce)

Copy and paste everything below into Google AI Studio (alongside `01_PANJABI_DEMO_DATA.ts` and `02_THEME_CATALOG_AND_PRESET.md`) to generate the complete **`panjabi`** template in one shot with 95%+ fidelity to `https://panjabi.borbila.net/`, without modifying `sentrix_commerce`, `nexora-mart`, or `amar-bazar`.

---

## PROMPT FOR GEMINI (AI STUDIO)

Build a new storefront template named **`panjabi`** inside our Angular Sentrix Commerce multi-tenant SaaS codebase (`theme-builder.models.ts`, `panjabi-demo-data.ts`, `storefront.page.ts`, `admin-theme-builder.page.ts`, `sentrix-brand-logo.ts`, `sentrix-product-card.ts`, `sentrix-commerce-storefront.ts`).

### 0. Non-Negotiable Rules
1. **Zero regressions:** Keep `sentrix_commerce`, `nexora-mart`, and `amar-bazar` completely untouched. Gate all Panjabi-specific markup behind `isPanjabi()`.
2. **Branding & Contact Defaults:**
   - Store / Wordmark Name: **`PANJABI`** (replace `Borbila` credit everywhere).
   - Logo: Bold serif/display uppercase wordmark (`PANJABI`) in `#183D35` on white header and `#C59B56` gold on dark `#183D35` footer. Must support custom `logoUrl` override.
   - Phone: `01700-000000` | Email: `support@example.com` | Address: `Dhaka, Bangladesh`
   - Copyright: `© 2026 Panjabi. All rights reserved.   |   Powered by Sentrix Commerce`
3. **Demo Data:** Import `PANJABI_HERO_SLIDES`, `PANJABI_SIZE_GUIDE`, `PANJABI_DEMO_CATEGORIES`, and `PANJABI_DEMO_PRODUCTS` from `src/app/core/models/panjabi-demo-data.ts` (attached). Use the exact `https://panjabi.borbila.net/wp-content/uploads/...` image URLs directly with `referrerpolicy="no-referrer"`.

---

### 1. Exact Design Tokens & Measurements
- **Font Family:** `'Jost', sans-serif` (load Google Font `Jost:wght@400;500;600;700;800` if not already loaded).
- **Primary Brand Dark Green:** `#183D35` (`rgb(24, 61, 53)`)
- **Accent Gold:** `#C59B56` (hover `#B38A46`)
- **Offers & Deals Banner Maroon:** `#670528`
- **Sale Badge Crimson:** `#DC2626` (white background pill/square with red border & text `-14%`, or solid `#DC2626` white text on PDP)
- **In Stock / WhatsApp Green:** `#16A34A` (In Stock pill `#DCFCE7` text `#166534`)
- **Page Background:** `#FFFFFF` (cards clean white with zero/subtle border)
- **Container Max Width:** `max-w-[1440px] mx-auto px-4 sm:px-6`

---

### 2. Header & Navigation (`isPanjabi()`)
#### Desktop Header (3-Row Structure, ~`187px` total height)
1. **Row 1 — Top Announcement Bar (`bg-[#183D35] text-white text-[11.5px] py-2`):**
   - Left: Truck icon + `FREE DELIVERY ON ORDER OVER 2000TK`
   - Center: Gift/Sparkle icon + `NEW EID COLLECTION IS LIVE` + Gold button `SHOP NOW →` (`bg-[#C59B56] text-[#183D35] font-bold px-3 py-0.5 rounded-[3px]`)
   - Right: Phone icon + `01700-000000`
2. **Row 2 — Main White Bar (`bg-white border-b border-slate-100 py-3.5`):**
   - Left: `PANJABI` wordmark (`#183D35`, height `34px`)
   - Center: Rectangular search bar (`max-w-[520px] border border-slate-300 rounded-[4px]`): input `Search for Products...` + right solid black `#111827` search button (`w-10 h-10`)
   - Right: Wishlist heart icon, Account user icon, Cart bag/cart icon with gold `#C59B56` count badge `0`
3. **Row 3 — Centered Menu Bar (`bg-white border-b border-slate-200/80 py-2.5 sticky top-0 z-30`):**
   - Centered uppercase/bold nav links (`text-[12.5px] font-bold tracking-wider gap-7`):
     - `HOME`
     - `SHOP`
     - `PANJABI ▾` (hover dropdown with `Embroidered Panjabi`, `Semi-Formal Panjabi`, `Formal Panjabi`, `Printed Panjabi`, `Casual & Solid Panjabi`)
     - `OFFERS & DEALS` (switches to discounted products view with `#670528` banner)
     - `TRACK ORDER`
     - `CONTACT US` (switches to Contact Us view)
   - Only this Row 3 (or compact bar) stays sticky on scroll (`sticky top-0 z-30`), while Row 1 & Row 2 scroll away naturally.

#### Mobile Header (`isPanjabi() && isMobileView()`)
- Row 1 (`bg-[#183D35] text-white text-[10px] px-3 py-1.5 flex justify-between items-center`): `FREE DELIVERY OVER 2000TK` + `SHOP NOW →` gold pill
- Row 2 (`bg-white px-3 py-2.5 flex items-center justify-between border-b border-slate-100`): Left Hamburger (`≡`) + Center `PANJABI` logo + Right Account & Cart icons with count badge.

---

### 3. Product Card (`sentrix-product-card.ts` variant `'panjabi'`)
- **Aspect Ratio:** Portrait **`aspect-[4/5]`** (`w-full object-cover object-top`), matching `600×750` model photos.
- **Discount Badge:** Top-left sharp tag (`border border-red-300 bg-white/95 text-[#DC2626] text-[10.5px] font-bold px-2 py-0.5 rounded-[2px]`) showing `-14%`, `-13%`, etc. when `regularPrice > salePrice`.
- **Body:** Minimal, clean left-aligned:
  - Uppercase bold title (`text-[11.5px] sm:text-[12.5px] font-bold uppercase tracking-wide text-[#111827] line-clamp-2 min-h-[2.5em]`)
  - Price row (`tabular-nums text-[13px]`): strikethrough `regularPrice` (`text-slate-400 line-through mr-1.5`) + bold sale price (`font-extrabold text-[#111827]`).
  - No bulky dual buttons on grid cards (clicking card opens Single Product page; optional quick-add hover icon on image bottom-right).

---

### 4. Homepage Sections (`isPanjabi()`)
1. **Full-Width Hero Carousel:**
   - Desktop height `h-[460px] lg:h-[620px]`, Mobile `h-[210px]`.
   - Uses `PANJABI_HERO_SLIDES` (2 slides) with `<` `>` subtle arrows and bottom pagination dots.
2. **FEATURED PANJABI:**
   - Centered uppercase heading `FEATURED PANJABI` (`text-lg sm:text-xl font-extrabold tracking-widest text-[#111827]`).
   - **Desktop:** 5-column grid (`grid-cols-5 gap-4`) with pagination dots underneath.
   - **Mobile:** 2-column grid (`grid-cols-2 gap-2.5`) showing 2 featured items + pagination dots.
3. **ALL PANJABI (Tabbed Collection Grid):**
   - Centered uppercase heading `ALL PANJABI`.
   - Centered filter tabs underneath (`ALL PANJABI`, `EMBROIDERED`, `FORMAL`, `PRINTED`, `SEMI-FORMAL`) with active bottom underline (`border-b-2 border-[#111827] font-bold`).
   - **Desktop:** 4-column grid (`grid-cols-4 gap-5`) rendering all matching products (`PANJABI_DEMO_PRODUCTS`).
   - **Mobile:** 2-column grid (`grid-cols-2 gap-3`).

---

### 5. Sub-Pages (`isPanjabi()`)
1. **Single Product Page (`activePage() === 'product'`):**
   - **Left Column:** Large `4:5` portrait image with top-left green `SAVE 14%` pill (`bg-[#183D35] text-white`) + zoom icon top-right + 3-column thumbnail strip below.
   - **Right Column:**
     - `In Stock` pill (`bg-emerald-50 text-emerald-700 text-[11px] font-bold px-2.5 py-1 rounded`)
     - Uppercase bold Product Title (`text-xl sm:text-2xl font-extrabold text-[#111827]`)
     - Price row: strikethrough regular price + bold sale price + red `SAVE 14%` badge
     - `SIZE` label + square size buttons (`S`, `M`, `L`, `XL`, `XXL`) with active dark border
     - Quantity `[- 1 +]` + full-width solid black `ADD TO CART` (`bg-black text-white h-11 font-bold uppercase`)
     - Full-width solid dark green `BUY NOW` (`bg-[#183D35] text-white h-11 font-bold uppercase`)
     - Full-width green `ORDER ON WHATSAPP` (`bg-[#16A34A] text-white h-10 font-bold uppercase`)
     - **`MENS PANJABI SIZE GUIDE`** dark-header table (`bg-[#111827] text-white` header + `Size / Chest / Length / Sleeve` rows from `PANJABI_SIZE_GUIDE`).
   - **Below:** `Description | Additional Information | Reviews (0)` tabs + `RELATED PRODUCTS` dark green `#183D35` header bar with gold `VIEW ALL →` button + 4-col grid.
2. **Shop Page (`activePage() === 'catalog'`):**
   - Full-width Gold `#C59B56` banner: `ALL PRODUCTS` (centered white bold).
   - 2-column layout: Left Filter Sidebar (`w-64`: Search Products, Categories checkboxes with counts, Size filter, Price Range, Average Rating, Stock Status, dark green `Apply Filter` button, `Reset All`) + Right 3-column product grid + `Load more products` button.
3. **Offers & Deals View:**
   - Full-width Deep Maroon `#670528` banner: `OFFERS & DEALS` (centered white bold) + 5-column grid of discounted products (`regularPrice > salePrice`).
4. **Contact Us View:**
   - Full-width Dark Green `#183D35` banner: `CONTACT US` + Left 4 info cards (`Call Support`, `Email Us`, `Support Hours`, `Office Location`) + Right map embed/card.

---

### 6. Right-Edge Floating Cart & Footer
- **Floating Cart Tab (Desktop & Mobile):** `fixed right-0 top-1/2 -translate-y-1/2 z-40` with `#183D35` top (`shopping_cart` + `0 Items`) and white bottom (`0৳`).
- **WhatsApp Floating Button:** Bottom-left green circle (`bg-[#25D366]`).
- **Footer (`bg-[#183D35] text-white`):**
  - 4 Columns (`grid-cols-2 lg:grid-cols-4` on mobile & desktop):
    1. `PANJABI` gold `#C59B56` wordmark + description + `Subscribe us` circular social icons
    2. `QUICK LINKS` (`Contact Us`, `Track Order`, `Return & Exchange`, `Shipping Information`, `Terms & Conditions`, `Privacy Policy`)
    3. `FOOTER MENU` (`All Products`, `Signup/Login`, `My Account`, `About Us`, `Blogs`, `FAQs`)
    4. `DOWNLOAD APP ON MOBILE:` (`Google Play` & `App Store` badges) + `Dhaka, Bangladesh` + `support@example.com` + `01700-000000`
  - Bottom copyright bar (`border-t border-white/10 py-3 text-center text-xs`): `© 2026 Panjabi. All rights reserved. | Powered by Sentrix Commerce`.
