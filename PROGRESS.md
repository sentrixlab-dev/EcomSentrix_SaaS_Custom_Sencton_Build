# Ecomsentrix — Unified Master Build Plan & Progress Tracker

> **Brand / Domain:** **Ecomsentrix** (`ahmedbijoybd@gmail.com`)  
> **Hand-off & Priority Rule:** Everything lives in **this one single sequential Master List**. Whenever a new polish item, fix, or feature idea comes up, it is slotted cleanly into its matching Phase below (`[x]` Done, `[~]` In Progress, `[ ]` Pending) — **never split into competing lists and never drop earlier requirements.**

---

## Live Status Snapshot (For Session Handoff)
- **Known Open Bugs:** None — Post-order Thank You page stuck-state bug is fixed (guarded with `untracked()` + `handledSubmittedOrderKey` + automatic reset on Home/Product/Catalog/Account navigation).
- **Permanent Business Rule (Locked):** **Prepaid / Online Payment Always Bypasses Fraud Block** — If any customer chooses Online/Prepaid payment (`bKash`, `Nagad`, `Rocket`, `Upay`, `Bangla QR`, `SSLCOMMERZ`, or any non-COD prepaid gateway), their order is **NEVER** blocked by Fraud Shield or WhatsApp redirect modal even if their number has a fraud/high-risk score; Fraud Shield blocking applies strictly to **Cash on Delivery (COD)** orders.
- **Currently Active Item (`Next Up`):** **Step 8 → `Phase 7 (7.1–7.3)` Agent Office Attendance & Follow-Up App** *(Steps 1–7 completed & live-verified; 2 steps remaining: Step 8, Step 9)*.

---

## Phase 0: Discovery & Architecture Lock
- [x] **0.1** Captured 4-Surface Architecture (Public SaaS Landing, Super Admin, Store Admin, DRY Storefront PWA), Live Fraud Checker, Meta Pixel Isolate + CAPI Outbox, Dynamic Bangla/English Fonts, WoodMart Plug & Play Theme Builder, Hybrid Auto/Manual Billing, Play Store API Readiness.
- [x] **0.2** Audited Sellicom / Dropex 62-module specification & desktop/mobile screenshots (`ARCHITECTURE.md` & `PROJECT_PLAN.md`).

## Phase 1: Core Infrastructure, Security Rules & Super Admin
- [x] **1.1** Firebase Provisioning, `firebase-blueprint.json`, Eight-Pillar `firestore.rules` + Security TDD (`firestore.rules.test.ts`, ESLint Verified & Deployed).
- [x] **1.2** Shared Angular 21 Zoneless Design System (`@angular/cdk` + Tailwind v4) + Custom EN/BN Font Engine (`Li Ador Noirrit` `.woff2` & presets).
- [x] **1.3** Public SaaS Landing Page (`/`, `/pricing`, `/signup`) + Super Admin Control Plane (`/super-admin`: Tenants, Packages, Dynamic Feature Registry, Per-Tenant Overrides, Theme/Block Registry, Hybrid Billing Approval Queue, CMS & Platform Fonts).

## Phase 2: Store Admin Core & Bangladesh Differentiators
- [x] **2.1** Dashboard Overview (`/admin/dashboard`): 8 KPIs + `See More` Financials, Date Filters, Order Volume Mix, Top Catalog Items, Recent Orders.
- [x] **2.2** Orders & Incomplete Carts (`/admin/orders`, `/admin/orders/incomplete`): Status tabs, `NEW ORDER` / `OLD ORDERS • N`, inline WhatsApp/Call, inline Fraud Rate + Details Modal, Courier booking/sync, Invoice print, CSV export.
- [x] **2.3** Products & Catalog (`/admin/products`, `/admin/products/add`, `/admin/catalog`): Variant matrix, inline stock edit, cost/sale price snapshotting, Categories.
- [x] **2.4** Settings & Features Hub (`/admin/settings/all-settings`): Package-gated 24+ module grid with Lock / Live Preview / 1-Click Unlock + Delivery Charge, Courier, Fraud API Proxy (`/api/v1/storefront/fraud-check`), Meta Pixel Isolate + CAPI Outbox (`/api/v1/pixel/dispatch`), Payment Gateways (`private/secrets`), SMS, Chat Manage, Domain, Notifications, Support & Profile.

## Phase 3: Storefront DRY Engine, Theme Builder & PWA
- [x] **3.1** Shared Storefront Engine (`/store/:slug`: Cart, 1-page COD Checkout, Live Fraud Check, Pixel Isolate) + Plug & Play Theme Studio (Header/Slider/Category/Card/Footer blocks + Preview-Before-Unlock) + Safe PWA (`ngsw`).

## Phase 4: Brand Consolidation (**Ecomsentrix**) & Accounts / Inventory ERP
- [x] **4.1** Platform Rebrand to **Ecomsentrix** + Accounts & Wallets Ledger (`Cash`/`Bank`/`bKash`/`Nagad`, Double-Sided Cashbook, Operating Expenses/P&L, CSV Export).
- [x] **4.2** Suppliers & Purchases ERP (Supplier Directory, Due Settlement, Direct Stock Purchase, Purchase History/Returns, Restock Requisitions).
- [x] **4.3** Inventory Adjustments, Damage Inventory Write-Offs & Asset Valuation Report (Cost vs Retail).
- [x] **4.4** Staff RBAC (`/admin/staff`) + Optional Office Management Module Route Hook (`/admin/staff/office-management`).

## Phase 5: Marketing Stack, Shell Ergonomics & Polish *(Active Phase)*
- [x] **5.1** Campaign Landing Page Builder (`/admin/landing-pages`) + Public Single-Product Funnel (`/store/:slug/lp/:lpSlug` with Hero, Video, Benefits, BD Fraud Check, COD Checkout & Pixel Isolate).
- [x] **5.2** Offers & Promo Coupons (`/admin/marketing/offers` & `/admin/settings/manage-offer`) validated live at Storefront Cart Checkout (`PERCENT` / `FLAT`, min order, max cap).
- [x] **5.3** Dedicated Settings Integrations (`tiktok-pixel`, `google-tag-manager` GA4 `dataLayer`, `facebook-catalog` live `/api/v1/catalog/:slug/feed.csv`, `google-console`, `social-login`).
- [x] **5.4** Shell Ergonomics & Bugfixes:
  - Header layout-shift fix (`scrollbar-gutter: stable`) & Desktop Collapsible Sidebar (`260px` <-> `76px`)
  - OTA `"Update available"` modal synced to Super Admin `adminVersion` & PWA `SwUpdate`
  - Fixed `Sync Default Catalog` Firestore permissions on existing `packages` & `customFonts` (immutable `createdAt` preserved)
  - Fixed Store Admin Mobile Navigation (5-Tab Bottom Footer + Header Hamburger Trigger + Collapsible Accordion Submenus in Mobile Drawer)
  - Added Super Admin Mobile 5-Tab Bottom Footer (`Overview`, `Stores`, `Packages`, `Billing`, `Menu`) + Mobile Drawer
- [x] **5.5** Admin & Storefront Bilingual (`EN / বাংলা`) + UI Card/Table Polish:
  - [x] **5.5.1** Core `AdminI18nService` + `বাং / EN` Header Toggle + Store Admin Shell / Mobile Footer / Drawer / Super Admin / Dashboard Overview / Settings & Features Hub translated & card-polished
  - [x] **5.5.2** Extend `EN / বাংলা` translation + clean table/card visual polish to remaining Store Admin pages (`Orders`, `Incomplete Orders`, `Products & Catalog`, `Landing Pages`, `Offers`, `Theme Studio`, `Accounts & Inventory ERP`)
  - [x] **5.5.3** Visual polish pass on **Storefront Templates & Theme Builder Blocks** (`Dhaka Minimal Editorial`, `Boutique Express COD`, all 16 slot blocks, Quick-View PDP modal & mobile checkout drawer)
- [x] **5.6** **Store Admin Dashboard A-to-Z Overview & Analytics Upgrade** (24 responsive KPI cards — 6 visible on mobile / 10 on desktop with `See More / See Less` toggle including Live Fraud Detection, Meta Pixel Isolate, Inventory Cost/Retail Valuation, Damage, Expenses, Net Profit & Supplier Due — plus interactive `Profit & Sales Revenue` bar chart & `Sales by Category` donut chart)
- [x] **5.7** **Ecomsentrix Royal & Tangerine Brand Theme Engine, Bubble Buttons & Silk Mesh KPI Cards (`83e27b4` Restored + Merged):** Dynamic `primaryColor` (`#032679`) & `accentColor` (`#f37700`) synced via Firestore `PlatformSettings`, `BRAND_COLOR_PRESETS`, `BtnBubbles` curved gradient CTAs, `.metric-card` silk/mesh wave cards, collapsible Lokzon sidebar sections, `Geist`/`Manrope` font presets, and dual Super Admin access (`shopnohinbalokbd@gmail.com` & `ahmedbijoybd@gmail.com`).
- [x] **5.8** **Button Radius (`8px`), Configurable Soft Button Effects, Direct 1-Click OTA Card & Dual-Panel Floating Edge Sidebar Toggle:** Harmonized `.custom-curved-btn` corner radius to `8px`, softened bubble transparency, added Super Admin `Brand & Colors` enable/disable toggle + 4 animation styles (`RISING_BUBBLES`, `SOFT_SPARKLE`, `SHIMMER_SWEEP`, `GENTLE_DRIFT`) synced via Firestore `PlatformSettings`, redesigned Store Admin bottom OTA card with smooth pulsing dot & direct instant `Update Now` (no popup) -> green `Panel up to date` state, and added centered collapsed logo + floating vertical-border expand toggle to both Store Admin and Super Admin sidebars.

## Phase 6: Content, Trust & Security Modules *(Active Phase)*
- [x] **6.1** Blogs, Media Gallery & Storefront Policy Pages (`/about`, `/return-policy`, `/terms`, `/privacy-policy`, `/blog`) with Store Admin Content CMS, Firestore security rules & blueprint sync, and live Storefront footer wiring
- [x] **6.2** Customer Product Reviews & Ratings Moderation Queue + Storefront Star Ratings
- [x] **6.3** Fraud IP & Device Blocker + Automated Order Shield Rules
- [x] **6.4** Store Admin Video Tutorials Library & Release Changelog Viewer
- [x] **6.5** **Store Admin Orders Section Upgrade & Parity Polish:** Removed redundant top `All Orders / Incomplete Carts` switcher (strictly route-synced via `ActivatedRoute.data`), added `RETURN` filter tab & hid legacy `SHIPPED` in UI dropdown, fixed live Pixel Isolate badge (`Pixel Held / Queued / Sent / Suppressed / Retrying / Failed`, hidden when disabled), displayed order date/time (`createdAt`), added Order Details & Safe Edit Modal (customer/address/delivery/discount/call note + line-item editing synced safely with inventory stock ledger & terminal-state lock), Bulk Checkboxes (Bulk Status + Bulk Printable Invoice Sheet + Batch Courier Booking), Date Filter (`All / Today / Yesterday / 7d / 30d / Custom`), Admin Call Notes, Incomplete Orders upgrade (`All / Abandoned / Contacted / Recovered`, 1-click status actions, pre-filled `Convert to Order`) + `+ Create Order` Modal + `Advance / TrxID` Verification, and full Mobile Card parity (`Call`, `WhatsApp`, `Book Parcel`, `Fraud`, `Details/Edit`, `Invoice`, checkboxes, terminal lock).
- [x] **6.6** *(Done & live-verified)* **Futuristic AI Human Voice Call Agent (`ai_call_agent`):**
  - **Super Admin Control & Monetization:** Register `ai_call_agent` in Feature Hub as subscription add-on + prepaid Call Minute Packs (dual-tier engine: Smart Low-Cost Voice vs Ultra-Human Gemini Live Audio-to-Audio via Bangladesh IPTSP SIP Trunk), central SIP Trunk / gateway settings, and global call usage ledger.
  - **In-Browser Live Test Call Simulator (No IP Number Needed):** Virtual incoming call ring + live mic/speaker WebSocket voice session against real orders so admins can test Bangla voice tone, barge-in Q&A, prompt/FAQ tuning, and live order status hooks before connecting an IPTSP number.
  - **Smart Retry Cadence & Custom Call Timers:** Configurable retry engine when a customer doesn't answer — immediate burst retries (2x/3x), delayed follow-up (e.g., +1 hr), multi-day custom schedules (e.g., 1–2 day window: 2x Morning + 2x Afternoon, repeat next day, then Auto-Close/Hold or Instant Close), plus scheduled 3-day / 5-day future callbacks.
  - **Multi-Purpose AI Human Call Modes:** Beyond standard COD Order Confirmation, supports (1) **Incomplete Cart Recovery Calls**, (2) **Marketing / Promo & 3–5 Day Re-Order Follow-Up Calls**, and (3) **Customer Complaint & Support Resolution Calls** — all with per-call outcome, audio playback & Bangla transcript.
  - **End-to-End Automation Hooks & Phase-2 Telecom:** Live AI function calling updates order status (`CONFIRMED` / `HOLD` / `CANCELLED`), automatically triggers Inventory Stock deduction/restoration & Meta Pixel Isolate CAPI release/suppression; plug-and-play Bangladesh IPTSP SIP Trunk (Brilliant / AmberIT / Agni / MetroNet / BTCL) switches audio seamlessly from browser simulator to live mobile calls.
- [x] **6.7** *(Done — 6.7-A, 6.7-B & 6.7-C Completed)* **Pre-Launch Readiness & Production Hardening Pack:**
  1. [x] **Public Order Tracking Page (`/store/:slug/track-order`):** Customer lookup by phone or order number with live order & courier webhook milestone timeline (`?order=` & `?phone=` auto-lookup).
  2. [x] **Live Courier API & Auto-Status Webhooks (`Steadfast / Pathao / RedX`):** Real parcel booking & status sync API calls + cryptographic webhook listeners (`POST /api/v1/courier/webhook/:provider/:tenantId`) to auto-update `DELIVERED / RETURN` (triggering Pixel Isolate & stock ledger) + Sandbox/Test webhook simulator.
  3. [x] **Dynamic Product & Landing Page SEO / OpenGraph Preview:** Server-rendered OG image, `og:site_name`, `product:price:amount/currency`, title & JSON-LD tags for clean Facebook/WhatsApp link shares.
  4. [x] **Landing, Auth & Post-Order Cleanup:** Fixed post-order Thank You page stuck-state bug, verified `/store/demo` showcase + Forgot Password/Reset flow, and hardened Firestore/network timeout + Retry error UI.
  5. [x] **Direct Product Image Upload (Auto-Compress) & Bulk CSV Product Import:** Gallery/product Canvas auto-compressor (`/api/v1/merchant/stores/:storeId/media/upload`, magic-byte check, safe `/uploads/*` serving) + RFC-4180 CSV parser with preview table & bulk product/category import (`POST /products/batch`).
  6. [x] **Automated SMS / WhatsApp Order Status Updates:** Instant buyer confirmation, courier booking, delivery & return notifications via BulkSMSBD / SSL Wireless / Alpha SMS / WhatsApp Cloud API + 1-click `wa.me` fallback & delivery audit log.
  7. [x] **Super Admin "Login as Store" Support Mode + Staff Activity Audit Log:** 1-click Super Admin Support Mode with Store Admin top exit banner & subscription-lock bypass + append-only `activityLogs` audit trail & entity filter viewer in Staff RBAC.
  8. [x] **Production Persistence & Speed Optimization:** Atomic `.data/` JSON snapshot writes, SSRF-safe HTTPS webhook cloud backup (`STATE_BACKUP_URL`), Super Admin storage health/sync/export panel, and Firestore `persistentLocalCache` (`persistentMultipleTabManager`).
- [x] **6.8** **Fraud Engine & Meta Pixel Isolate Accuracy Upgrades:**
  1. **Courier Alias Deduplication (`risk-signals.ts`):** Normalized `'paperfly courier' -> 'Paperfly'`, `'carrybee courier' -> 'CarryBee'`, `'redx courier' -> 'RedX'`, `'courrierfast' -> 'CourierFast'`, etc. by stripping courier/logistics/parcel qualifiers so multi-provider consolidation never double-counts parcels (verified live: exact `502` parcels).
  2. **BD Courier `reports` & `risk_verdict` Scoring Integration (`fraud-engine.ts`):** Parsed BD Courier merchant `reports` count (`fraudReportsCount`) and `risk_verdict` (`providerRiskVerdict`) into risk scoring so serial fraudsters (e.g. `01712345678` with 25 reports & `high_risk` verdict) trigger `riskLevel: 'HIGH'`, `riskScore: 99`, `decision: 'block'`.
  3. **Retire Heuristic Fallback (`/api/v1/storefront/fraud-check`):** Replaced synthetic `BD_CARRIER_HEURISTIC` fallback with the real multi-provider `runFraudCheckEngine` (`LIVE_API` metrics).
  4. **Meta Pixel Mid-Funnel Events & External Connector:** Added deduplicated browser + server CAPI `ViewContent`, `AddToCart`, and `InitiateCheckout` (`POST /api/v1/pixel/funnel`) wired across Storefront & Landing Funnel, plus signed External Storefront Connector (`POST /api/v1/pixel/external/:tenantId/webhook`, `POST /api/v1/pixel/external-connector/rotate`, `GET /api/v1/pixel/external/:tenantId/snippet.js`) and Store Admin UI card for Shopify / WooCommerce / Custom Cart.
- [x] **6.9** **Triple-Mode 4-in-1 Personal MFS Auto-Verify Gateway (`bKash / Nagad / Rocket / Upay` + Optional `Bangla QR`):**
  - **Option 1 — In-House Native Android WebView Admin App (0% Fee Direct):** Store Admin configures independent per-channel numbers (with explicit `"Change Number"` edit flow + optional apply-all helper) and pairs via 1-click `window.JsToNativeInterface.configurePaySync(...)` or ZXing QR (`KeepSessionService`), with copyable Kotlin `@JavascriptInterface` contract.
  - **Option 2 — Third-Party SMS Forwarder App (`POST /api/v1/payments/mfs-webhook/universal`):** Token-authenticated universal webhook supporting SMS Forwarder / MacroDroid / Tasker JSON templates while preserving official MFS sender allowlist, Rocket 11/12-digit normalization, and atomic Duplicate TrxID Lock.
  - **Option 3 — Central Platform Pool Fallback (Zero App Needed):** Always-on fallback via Super Admin's Central PaySync Pool (`paysync_pool` tab) + Merchant Settlement Wallet & Payout Queue.
  - **Zero-TrxID Checkout UX & Hardened Engine:** Removed manual TrxID box from Sentrix & Classic MFS checkouts; Step 2 modal auto-verifies in 2–4s with instant `"Check Payment Now"` button and defers emergency backup TrxID link behind a 90s delay. Full HMAC-SHA256 verification, ±5 min replay guard, idempotency, Duplicate TrxID Lock, and live SMS simulator. *(Modularly built for future `8.3` Standalone SaaS export.)*

## Phase 7: Separate Standalone Module — Agent Office Attendance & Follow-Up App *(Pending)*
- [ ] **7.1** Daily Agent Shift Punch-In / Punch-Out & Monthly Working-Hour Salary Ledger (`/admin/staff/office-management`)
- [ ] **7.2** Live Multi-Store Stock Checker Workspace for Call Agents
- [ ] **7.3** 5-Day Future Customer Call-Back & Re-Order Reminder Desk

## Phase 8: Future Scale, Play Store Readiness & Standalone SaaS Spin-Offs *(Pending V2+)*
- [ ] **8.1** Customer Loyalty Reward Points, ePBX Auto-Call Webhook & Bizmation ERP Sync
- [ ] **8.2** Android / Play Store Mobile App Wrapper using existing `/api/v1/*` REST Endpoints (with built-in PaySync listener support)
- [ ] **8.3** *(Future External SaaS Spin-Off)* **Standalone 4-in-1 Personal MFS Auto-Verify Payment Gateway SaaS:** Once `6.9` (`bKash / Nagad / Rocket / Upay` Central PaySync Pool + Settlement Wallet + Webhook Engine) is battle-tested and verified inside Ecomsentrix, export its modular architecture, REST/Webhook API, PaySync bridge, checkout widget, merchant onboarding & SaaS billing as an independent standalone Payment Gateway SaaS product on demand.

---

## Locked Step-by-Step Implementation Execution Order *(Run Sequentially)*
1. **~~Step 1 → `6.8` Fraud Engine & Meta Pixel Isolate Accuracy Upgrades~~** *(Done & live-verified — `step1-6.8-done`)*
2. **~~Step 2 → `6.5` Store Admin Orders Section Upgrade & Mobile Parity~~** *(Done, rules deployed & verified — `step2-6.5-done`)*
3. **~~Step 3 → `6.7-A` Pre-Launch Storefront & Auth Essentials~~** *(Done & live-verified — Thank You page auto-reset fixed, Public Order Tracking with live courier timeline & `?order=&phone=` auto-lookup, Dynamic SSR SEO/OpenGraph/JSON-LD, `/store/demo`, Forgot Password/Reset, Firestore/Offline timeout Retry UI)*
4. **~~Step 4 → `6.7-B` Live Courier API, Auto-Status Webhooks & SMS/WhatsApp Updates~~** *(Done & live-verified — Live/Sandbox Steadfast/Pathao/RedX booking & status sync, signed Auto-Status Webhooks syncing Order + Meta Pixel Isolate + Tracking Timeline, and Automated SMS/WhatsApp Order Alerts Hub with BulkSMSBD/SSL Wireless/Alpha SMS/WhatsApp Cloud API)*
5. **~~Step 5 → `6.9` Triple-Mode 5-in-1 Personal MFS & Bangla QR Auto-Verify Gateway *(Built Modularly for Future `8.3` Export)***~~ *(Done & live-verified — Official Gateways restored on top + PaySync below, 5 channels including Bangla QR, Per-Store Test/Sandbox Mode, Inline Save & Bulk Apply Auto-Save, Native WebView JsToNativeInterface + 3P Universal SMS Forwarder + Central Platform Pool, Zero-TrxID Checkout)*
6. **~~Step 6 → `6.7-C` Productivity, Support & Production Hardening *(Launch-Ready Milestone)***~~ *(Done & live-verified — Direct image upload + auto-compress, CSV bulk product import, Super Admin Login-as-Store Support Mode + Staff Activity Audit Log, atomic snapshots/cloud backup & Firestore `persistentLocalCache`)*
7. **~~Step 7 → `6.6` Futuristic AI Human Voice Call Agent (`ai_call_agent`)~~** *(Done & live-verified — Dual-tier Gemini 3.8 Live WebSocket audio-to-audio + Gemini 4 Hydrogen/Flash-Lite TTS, In-Browser Test Call Simulator with barge-in & order/stock/Pixel hooks, Smart Multi-Day Retry Cadence, 4 call modes, BD IPTSP SIP Trunk config & Super Admin AI Voice Hub + Minute Packs)*
8. **Step 8 → `Phase 7 (7.1–7.3)` Agent Office Attendance & Follow-Up App** *(Punch-in/out salary ledger, multi-store stock checker, 5-day callback desk)*
9. **Step 9 → `Phase 8 (8.1–8.3)` Future Scale, Play Store App & Standalone Payment Gateway SaaS Export** *(Loyalty/ePBX/Bizmation, Android Play Store + PaySync, and full standalone spin-off export of the verified 5-in-1 Payment Gateway SaaS)*



