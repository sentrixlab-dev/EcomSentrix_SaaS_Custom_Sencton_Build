# Ecomsentrix Payment Gateway — Architecture Handoff & Claude Code Research Brief

> **Document Purpose:** Complete technical handoff of the currently implemented **Ecomsentrix PaySync (Dual-Mode 4-in-1 Personal MFS Auto-Verify Gateway)** plus a structured **Research & Architecture Prompt for Claude Code** to investigate and design an **SSLCommerz-like automatic checkout & verification experience without requiring individual store merchants to have official API keys or Trade Licenses**.

---

## 1. Product Context & Business Goal

- **Platform:** **Ecomsentrix** — a multi-tenant Bangladesh e-commerce SaaS platform built with **Angular 21 (Standalone + Signals + SSR)**, **Node.js + Express (`src/server.ts`)**, and **Firebase Firestore + Auth**.
- **Standalone SaaS Export Goal (Roadmap 8.3):** The payment module (`src/server/payments/*` + `src/app/shared/payments/*`) is intentionally isolated with zero tight coupling so it can later be exported as a standalone Bangladesh Payment Gateway SaaS (similar to UddoktaPay / PipraPay / SSLCommerz).
- **Target Merchant Persona:** Bangladeshi F-commerce / small-to-mid online store owners who:
  - Do **NOT** have a Trade License, corporate bank account, or official bKash/Nagad/SSLCommerz Merchant API keys.
  - Do **NOT** want to pay heavy setup fees (৳5,000–৳20,000) or monthly gateway subscriptions.
- **Core UX Demand (Critical):**
  - **The end-customer checkout & verification must feel as seamless, fast, and automatic as SSLCommerz** (instant automatic verification—no manual TrxID friction, minimal drop-off, high trust)—**even though individual merchants do not have official API keys**.
  - Must handle **high transaction volume / quotas** cleanly (solving Bangladesh Bank Personal MFS balance/daily/monthly limits without freezing accounts).

---

## 2. Current Implemented Architecture (As-Built Codebase Map)

### 2.1 Backend Payment Engine (`/src/server/payments/`)

Mounted in `/src/server.ts` on both `/v1` and `/api/v1` via `createPaymentsApiRouter({ resolveAuthenticatedActor })`.

| File | Role |
| :--- | :--- |
| `/src/server/payments/types.ts` | Framework-agnostic TypeScript contracts for channels (`BKASH`, `NAGAD`, `ROCKET`, `UPAY`, `BANGLA_QR`), dual routing modes (`DIRECT_MERCHANT`, `PLATFORM_POOL`), sessions, TrxID locks, Merchant Settlement Wallets, Payout Requests, and Webhook Audit logs. |
| `/src/server/payments/engine.ts` | Core payment engine with atomic JSON snapshot persistence, Dual-Mode routing (`AUTO_FALLBACK`, `DIRECT_ONLY`, `PLATFORM_POOL_ONLY`), Bangladeshi phone normalization (including **Rocket 11-digit & 12-digit check-digit normalization**), Bengali/English SMS regex parsers for bKash/Nagad/Rocket/Upay/Bangla QR, **HMAC-SHA256 webhook verification**, replay protection, **Global Duplicate TrxID Lock**, 10-minute session TTL, Merchant Settlement Wallet ledger (gross / platform fee % / net credit / payout hold & approval), and 1-click QR Pairing payload generator. |
| `/src/server/payments/routes.ts` | Modular Express router exposing public checkout endpoints, hardened Android PaySync SMS webhook, live simulator, authenticated Merchant Admin endpoints, and Super Admin Central Pool endpoints. |
| `/.env.example` | Documents optional server-only `PAYSYNC_MASTER_SECRET`. |

### 2.2 API Endpoints Inventory (`/api/v1/...` and `/v1/...`)

**Public Storefront Endpoints (Zero Secrets Exposed):**
- `GET /api/v1/payments/public-config/:tenantId` — Resolves merchant branding + active channels (Mode A Direct Merchant vs Mode B Central Platform Pool fallback) with masked receiver accounts.
- `POST /api/v1/payments/sessions` — Creates a 10-minute TTL payment session (`ORDER_FULL`, `COD_ADVANCE`, `SUBSCRIPTION`, `CUSTOM`) with unique reference code (`ESX...`) and locked exact BDT amount.
- `GET /api/v1/payments/sessions/:sessionId` — Polled by checkout modal every 2.5s for instant verification state (`PENDING` → `VERIFIED` / `MANUAL_REVIEW` / `EXPIRED`).
- `POST /api/v1/payments/sessions/:sessionId/manual-trx` — Fallback TrxID submission (checks Global Duplicate TrxID Lock; auto-matches if SMS already arrived, otherwise flags `MANUAL_REVIEW`).
- `POST /api/v1/payments/sessions/:sessionId/cancel` — Cancels pending session.
- `POST /api/v1/payments/sessions/:sessionId/attach-order` — Links verified payment session permanently to the created Firestore `orderId`.

**Hardened PaySync SMS Listener Webhook & Simulator:**
- `POST /api/v1/payments/mfs-webhook` — Accepts incoming MFS SMS forwarded from paired Android PaySync app.
  - Enforces `X-PaySync-Signature` (HMAC-SHA256 over raw body + timestamp using `timingSafeEqual`).
  - Enforces `X-PaySync-Timestamp` (±5 min anti-replay window).
  - Enforces `X-Idempotency-Key` deduplication.
  - Enforces strict sender header allowlist (`bKash`, `NAGAD`, `16216`, `Upay`, `BANGLA_QR`).
  - Matches active `PENDING` session by normalized sender phone (with Rocket 11/12-digit matching), reference code, and exact BDT amount.
  - Locks `TrxID` globally to prevent reuse attacks; credits Merchant Settlement Wallet automatically if `routingMode === 'PLATFORM_POOL'`.
- `POST /api/v1/payments/paysync/simulate` — Fires a genuine HMAC-signed simulated SMS webhook for testing (authorized for Store Admin on own store, Super Admin on any store, or public sandbox on `store_demo_dhaka`).

**Merchant Admin Hub Endpoints (Bearer Auth + Tenant RBAC):**
- `GET /api/v1/payments/merchant/:tenantId/overview`
- `PUT /api/v1/payments/merchant/:tenantId/config`
- `POST /api/v1/payments/merchant/:tenantId/pairing-qr`
- `POST /api/v1/payments/merchant/:tenantId/sessions/:sessionId/review`
- `POST /api/v1/payments/merchant/:tenantId/sessions/:sessionId/ledger-synced`
- `POST /api/v1/payments/merchant/:tenantId/payouts`

**Super Admin Central Pool Endpoints (Bearer Auth + Super Admin):**
- `GET /api/v1/payments/super-admin/overview`
- `PUT /api/v1/payments/super-admin/pool-config`
- `POST /api/v1/payments/super-admin/pairing-qr`
- `POST /api/v1/payments/super-admin/payouts/:payoutId/review`

### 2.3 Frontend UI Components & Storefront Wiring

| File | Status & Role |
| :--- | :--- |
| `/src/app/shared/payments/mfs-brand-logos.ts` | Vector SVG logos and brand theme palettes for bKash (`#E2136E`), Nagad (`#EC1C24`), Rocket (`#8C1D82`), Upay (`#0054A6`), and Bangla QR (`#0E7C2F`). |
| `/src/app/shared/payments/mfs-payment-modal.ts` | Responsive 2-step checkout modal (desktop split layout + mobile card layout, dynamic channel-colored wave header, white-label merchant header, `"Powered by Ecomsentrix"` subtle footer):<br>• **Step 1:** Channel switcher + customer sender phone input (11 digits, or 11/12 digits for Rocket) + `"পে করুন"` CTA.<br>• **Step 2:** Displays merchant receiver number with 1-click copy, exact BDT amount, reference code, 10:00 live countdown, 2.5s auto-verification polling, Bangla QR canvas, optional manual TrxID fallback drawer, and Sandbox simulator button on demo stores. |
| `/src/app/features/storefront/sentrix-commerce/sentrix-checkout-and-confirm.ts` | Wired to expose 4-in-1 MFS (`BKASH`, `NAGAD`, `ROCKET`, `UPAY`, `BANGLA_QR`). |
| `/src/app/features/storefront/storefront.page.ts` | Wired to launch `<app-mfs-payment-modal>` on Sentrix & Classic checkouts (full prepaid or COD zone advance) and attach verified `paymentSessionId` + `transactionId` to Firestore order creation. |
| `/src/app/features/storefront/landing-funnel.page.ts` | Wired to launch `<app-mfs-payment-modal>` on high-converting single-product landing funnels. |
| `/src/app/features/store-admin/components/paysync-merchant-hub.ts` | Built standalone component for Store Admin (Mode A/B/Hybrid config, White-Label branding, 1-click QR Pairing, Settlement Wallet & Payouts, Live Session Simulator). *Note: Component is compiled & lint-clean; still needs `<app-paysync-merchant-hub>` mounted inside `/src/app/features/store-admin/pages/admin-payment-gateways.page.ts`.* |
| `/src/app/features/super-admin/components/super-admin-paysync-hub.ts` | Built standalone component for Super Admin (Central Mode B Pool config, Fee %, Central QR Pairing, Merchant Payout Approvals, Global Webhook Audit). *Note: Component is compiled & lint-clean; still needs `<app-super-admin-paysync-hub>` mounted inside `/src/app/features/super-admin/super-admin.page.ts`.* |

### 2.4 Data Model & Firestore Rules (Deployed)

- `/src/app/core/models/saas.models.ts` — Extended `PaymentMethod` union (`'COD' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'UPAY' | 'BANGLA_QR' | 'SSLCOMMERZ'`) and `StoreOrder` (`paymentSessionId`, `paymentVerifiedMode`).
- `/firebase-blueprint.json` & `/firestore.rules` — Updated & deployed to allow verified storefront `PAID` orders carrying a verified `transactionId` + `paymentSessionId`.

---

## 3. Why the Current Implementation Does Not Yet Match the Full Vision

Right now, the implemented flow is a **Send Money + Android SMS Auto-Verify** gateway (similar to UddoktaPay / PipraPay / SA Payment Verify):
1. Customer enters their own MFS number on the website (no OTP/PIN).
2. Customer switches out to their own bKash/Nagad/Rocket/Upay app or USSD (`*247#`) and manually performs **Send Money** to the merchant's Personal number.
3. Merchant's paired Android phone reads the incoming SMS and sends an HMAC-signed webhook to auto-verify within 2–4 seconds (zero TrxID typing needed).

### User's Key Objections & Gaps to Solve:
1. **Feels like "old" Send Money, not an SSLCommerz-level automated checkout:**
   - Having to leave the checkout, copy a Personal number, open bKash app manually, type the number & amount, and come back creates friction compared to SSLCommerz's seamless flow (or a 1-tap instant experience).
   - Also, showing `"Already sent? Enter TrxID manually"` immediately on Step 2 makes it look like a manual TrxID form rather than a true automated gateway.
2. **Quota & Scaling Bottleneck on Personal MFS Numbers:**
   - Bangladesh Bank caps **Personal MFS accounts** (Tk 500,000 max balance, strict daily/monthly P2P limits, and account-freeze risk under commercial volume).
   - A single Personal number (either per store or in a central pool) cannot handle unlimited daily volume.
3. **Core Question to Research:**
   - **How can we deliver an SSLCommerz-grade automatic payment & verification experience for thousands of Bangladeshi e-commerce stores WITHOUT forcing each individual store owner to get official MFS API keys, a Trade License, or pay SSLCommerz monthly fees?**
   - Whether through:
     - **Option 1 — Master Platform Aggregator / Sub-Merchant Official PGW Pool:** Ecomsentrix obtains **1 single corporate Trade License + 1 Master Official bKash Tokenized PGW / Nagad Merchant / SSLCommerz / PayStation / aamarPay API**, giving *all* tenant stores true **in-checkout OTP + PIN with UNLIMITED receiving quota** and zero merchant API setup, while settling funds into our existing `MerchantSettlementWallet`.
     - **Option 2 — Hybrid Zero-Friction Personal MFS Upgrade (Zero-Fee Track):** Upgrading PaySync with **Multi-Number Smart Auto-Rotation** (rotating across N personal/PRA numbers before hitting daily/monthly caps), **Mobile App Deep-Links / Dynamic EMVCo Bangla QR Scan-to-Pay**, **Fractional Micro-Amount Fingerprinting** (e.g., `৳1,250.03` for 100% deterministic matching even without sender phone/ref), **Deferred Manual Fallback** (hiding manual TrxID for the first 60s), **Push/WebSocket Real-Time Verification** (replacing 2.5s polling with SSE/WebSockets for sub-second confirmation), and **Personal Retail Account (PRA)** optimization.
     - **Option 3 — Any other proven technical/fintech architecture used in Bangladesh** (e.g., PSO/PSP sub-merchant APIs, bKash Payment Link automation, Bangla QR dynamic API via partner bank, etc.) — while explicitly analyzing **technical feasibility, Bangladesh Bank / MFS compliance, security (never phishing customer PINs), and conversion rate**.

---

## 4. Ready-to-Use Research & Architecture Prompt for Claude Code

Copy and paste the prompt below directly into **Claude Code** along with this file (`CLAUDE_PAYMENT_GATEWAY_RESEARCH_HANDOFF.md`):

```markdown
You are acting as a Principal Fintech & Payments Architect specializing in Bangladesh MFS (bKash, Nagad, Rocket, Upay, Bangla QR / NPSB) and multi-tenant SaaS payment infrastructure.

Read `CLAUDE_PAYMENT_GATEWAY_RESEARCH_HANDOFF.md` and inspect the existing payment implementation in:
- `src/server/payments/types.ts`
- `src/server/payments/engine.ts`
- `src/server/payments/routes.ts`
- `src/app/shared/payments/mfs-payment-modal.ts`
- `src/app/features/store-admin/components/paysync-merchant-hub.ts`
- `src/app/features/super-admin/components/super-admin-paysync-hub.ts`

### OUR EXACT BUSINESS & PRODUCT REQUIREMENT
We want our multi-tenant Bangladesh e-commerce SaaS (**Ecomsentrix**) — and its future standalone Payment Gateway SaaS — to give end-customers an **SSLCommerz-like automatic checkout & instant verification experience**, **WITHOUT requiring individual store merchants to obtain official MFS API keys, submit Trade Licenses, or pay monthly SSLCommerz fees**.

In simple terms:
1. From the **customer's perspective**, paying and getting verified should feel as fast, effortless, and automatic as SSLCommerz (whether via real OTP+PIN checkout or the closest possible zero-friction automated technique).
2. From the **merchant's perspective**, they should be able to activate automated bKash / Nagad / Rocket / Upay / Bangla QR checkout in under 2 minutes with **zero official API keys** and **no monthly gateway fee**.
3. From the **platform & scale perspective**, it must not break under Bangladesh Bank Personal MFS daily/monthly quotas or cause sudden account freezes as transaction volume scales.

### WHAT WE NEED YOU TO RESEARCH & DELIVER
Please perform a rigorous technical, UX, and regulatory deep-dive and produce a concrete architectural blueprint covering:

1. **Feasibility & Reality Audit (Be 100% Honest — Zero Myths):**
   - Evaluate whether *any* legitimate or workaround technique exists in Bangladesh to trigger an in-page OTP + PIN debit against a **Personal** bKash/Nagad account without official Merchant APIs (including device/SIM binding, SSL pinning, `shop.bkash.com` links, Personal Retail Accounts / PRA, USSD/Accessibility automation, and Bangladesh Bank legal/fraud boundaries). Clearly separate what is genuinely possible vs. what is unsafe/impossible/illegal.

2. **All Viable Architectures to Achieve "SSLCommerz-Like Auto-Verify Without Merchant API Keys":**
   Compare and score each approach on **Customer UX (1–10)**, **Verification Speed**, **Daily/Monthly Volume Quota**, **Merchant Setup Friction**, **Legal/Account-Freeze Risk**, and **Unit Economics (Fee %)**:
   - **Track A — Platform Master Official PGW (Sub-Merchant Aggregation / PayFac-Lite Model):** Ecomsentrix holds 1 corporate bKash PGW / Nagad / SSLCommerz / PayStation / aamarPay Master API → every store gets genuine OTP + PIN checkout + unlimited receiving quota + automatic credit to our existing `MerchantSettlementWallet` + T+1/instant payout. Include Bangladesh Bank PSO/PSP compliance considerations and how BD SaaS platforms legally structure this (e.g., partner PSO split-settlement / sub-merchant onboarding APIs).
   - **Track B — Next-Gen Personal MFS Auto-Verify (PaySync v2):** If a merchant insists on 0% gateway fee using Personal/PRA numbers, how do we make the UX as close to SSLCommerz as technically possible? Evaluate:
     - Multi-number Smart Pool & Quota-Aware Auto-Rotation (tracking daily/monthly caps per SIM/account).
     - Mobile App Deep-Link / Intent URI / Dynamic EMVCo Bangla QR (1-tap app open or scan-to-pay so customer never copies numbers manually).
     - Deterministic Matching (exact amount + micro-paisa/unique suffix or sender phone + reference) & sub-second SSE/WebSocket push verification instead of polling.
     - Removing visible manual TrxID friction (clean auto-verify screen with delayed 60–90s emergency fallback only).
     - NotificationListenerService vs. SMS Receiver architecture for the companion Android PaySync APK (battery optimization, offline queue, multi-SIM routing, anti-spoofing).
   - **Track C — Hybrid Tiered Routing Engine (Recommended Evaluation):** Combining Track A (Master Official PGW / Partner PSO for instant OTP+PIN & unlimited volume) + Track B (PaySync v2 zero-fee Personal/PRA auto-verify with rotation) + Track C (Merchant's own official API) behind one unified checkout UI and API contract.

3. **Concrete Upgrade Plan for Our Existing Codebase:**
   - Map exact changes needed on top of `src/server/payments/*`, `src/app/shared/payments/mfs-payment-modal.ts`, `paysync-merchant-hub.ts`, `super-admin-paysync-hub.ts`, `admin-payment-gateways.page.ts`, and `super-admin.page.ts`.
   - Include database persistence upgrade path (migrating from local JSON snapshot to Firestore / Cloud SQL transactional ledger for multi-instance production safety).
   - Provide the exact step-by-step implementation order so we can build the winning architecture cleanly without breaking existing storefront checkouts.
```
