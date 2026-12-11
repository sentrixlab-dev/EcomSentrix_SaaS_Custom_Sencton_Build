# Running EcomSentrix locally

This folder is a local copy of the **Ecomsentrix-saas** Google AI Studio project
(Angular 21 + SSR + Firebase), pulled file-for-file including every asset.

## Start

```powershell
cd C:\laragon\www\ecomsentrix-saas
npm install          # first time only
npx ng serve         # → http://localhost:3000
```

`npm run dev` also exists, but its `${DISABLE_HMR:+...}` placeholder is bash
syntax and breaks on Windows — `npx ng serve` is the safe command here.

Production-style run:

```powershell
npm run build
npm run serve:ssr:app     # node dist/app/server/server.mjs
```

## Routes

| URL | What it is |
|---|---|
| `/` | Marketing landing page |
| `/login`, `/signin` | Store owner / staff sign in |
| `/signup` | Create a store account |
| `/admin` | Store admin panel (needs sign-in) |
| `/super-admin` | Platform super admin (needs sign-in) |
| `/store/:slug` | Public storefront |

Real stores that exist in the live database:

| Slug | URL | Owner package |
|---|---|---|
| `bdeshio` | `/store/bdeshio` | enterprise |
| `abc` | `/store/abc` | enterprise |
| `xyz` | `/store/xyz` | starter |
| `tech-smart` | `/store/tech-smart` | starter (trial) |
| `tech-smart-9264` | `/store/tech-smart-9264` | starter (trial) |

There is **no** `demo` tenant, so the landing page’s “Demo Store” link
(`/store/demo`, hard-coded in `src/app/features/landing/landing.page.ts:32`)
answers “Store not found”. That is the original AI Studio behaviour, not a copy
defect — point it at `/store/bdeshio` if you want a working demo link.

## Firebase

The client config travels with the code in `firebase-applet-config.json`
(project `master-pilot-bdrm3`, Firestore database
`ai-studio-ecomsentrixsaas-d5971594-...`). Nothing has to be pasted in.

Verified on 2026-11-30 from this machine:

| Check | Result |
|---|---|
| REST read `platformSettings/global` (anonymous) | `200 OK` (rule: public `get`) |
| REST read `packages/starter` (anonymous) | `200 OK` |
| Filtered list `features / packages / changelogs / tutorials / tenants / themeTemplates` where `active == true` | `200 OK`, real documents returned |
| `test/connection` (anonymous) | `404 NOT_FOUND` = rule allowed, document simply absent |
| E-mail + password provider | **enabled** (`INVALID_LOGIN_CREDENTIALS`, no longer `PASSWORD_LOGIN_DISABLED`) |
| Google sign-in from `localhost` | authUri issued, no “domain not authorized” warning |

`firestore.rules` in this folder matches the ruleset published in the console:
39 `match` blocks (test, admins, platformSettings, packages, features,
customFonts, themeTemplates, themeBlocks, tutorials, changelogs, tenants + its
24 sub-collections, platformBroadcasts, superAdminNotifications,
subscriptionRequests, supportTickets), 54 helper functions, 184 `allow`
statements. Every collection the client touches is covered.

Super admins are bootstrapped by e-mail (no `admins/` document needed):
`shopnohinbalokbd@gmail.com` and `ahmedbijoybd@gmail.com`, and the session must
be **e-mail verified** — rules use `request.auth.token.email_verified`.

## Signup requirement

Creating a store writes to `tenants`, and the rules require a verified Firebase
token. After signing up, click the verification link Firebase mails you (the
app also shows a preview OTP on screen, but Firestore itself checks the Firebase
`emailVerified` flag), then hit “I have verified” / reload.

## Environment

`.env` (created locally) holds the optional server-side keys: Resend e-mail,
fraud-checker providers, SMS/WhatsApp gateways. Leave a value blank to keep
that provider inactive; the app degrades gracefully.

Note: Angular's dev server does not read `.env` by itself. The variables are
consumed by `src/server.ts` through `process.env`, so pass them explicitly when
you need them, e.g.:

```powershell
$env:SMS_GATEWAY_URL="https://…"; npx ng serve
```

## Data

`.data/merchant-store.json` is the server-side store database. It is created on
first write. The real data lives in Firestore and appears automatically — the
landing page already renders live `platformSettings/global`, and
`/store/bdeshio` renders a real catalog with zero console errors and zero
broken images.

## GitHub sync (AI Studio -> repo -> local)

The AI Studio app is already wired to GitHub:

- Repo: https://github.com/arraasheed/Ecomsentrix-saas (public, branch `main`)
- In AI Studio: settings (gear) -> **GitHub** -> *Push changes to GitHub*. One click,
  pushes the whole project snapshot (text + images). AI Studio force-updates `main`,
  so treat the repo as AI Studio's mirror, not as a normal branch.
- `AI-STUDIO-HANDOFF.md` (repo root) is the A-to-Z brief for a fresh session/account.

Verified 2026-11-30: 205 changed files pushed, 373 files / 113 MB in repo,
"GitHub & Google AI Studio are currently in sync", handoff file intact with valid
UTF-8 Bengali.

To pull the repo into this folder (safe: no local .git exists):

```powershell
git clone --depth 1 https://github.com/arraasheed/Ecomsentrix-saas.git _repo
# then copy the files over, keeping .env / .data / node_modules
```

Note: AI Studio deletes from the repo any file it does not know about (it removed
`.aistudio/` on this push). Never commit files straight to `main`; add them through
AI Studio so both sides stay in sync.

## Autosync: AI Studio -> GitHub -> local (built 2026-11-30)

Toolkit lives outside the project: `C:\Users\arraa\Desktop\TEMP_FILE\ecomsentrix-autosync`

| Piece | Role |
|---|---|
| `daemon.mjs` | HTTP on `127.0.0.1:8791`, polls GitHub every 15 s; runs the git work in a child process so HTTP never freezes |
| `sync.mjs` | one pass: `ls-remote` -> `fetch --depth=1` -> `reset --hard` -> snapshot |
| `switch.mjs` | account-switch readiness check + paste-ready import prompt |
| `status.cmd` | one-screen summary (HEAD, dirty files, remote, daemon, last events) |
| `start.cmd` | starts the daemon detached (survives shell restarts) |
| `snapshots.git` | private bare repo with every applied revision (local history) |
| `SWITCH.md` | step-by-step account-switch runbook |
| OpenCode automation | `AI Studio -> local autosync`, every 25 s: detects the Stop button, opens Settings -> GitHub, saves, clicks Push, posts `push-done` |

This folder is now a normal git checkout of `origin/main` (AI Studio force-pushes, so
we never merge). Local-only files stay untracked and survive every reset:
`.env`, `LOCAL-RUN.md`, `package-lock.json`, `node_modules/`, `.data/`, `.angular/`, `dist/`.

Check it:

```powershell
curl http://127.0.0.1:8791/health     # lastSha / lastSyncAt
curl http://127.0.0.1:8791/           # event timeline
git -C C:\laragon\www\ecomsentrix-saas status --short   # should be empty
git --git-dir=C:\Users\arraa\Desktop\TEMP_FILE\ecomsentrix-autosync\snapshots.git log --oneline
```

Verified end-to-end twice:

- 2026-11-30 10:21 - README edit -> automation pushed -> daemon synced in under 12 s
  (`956feaa docs: update README with project overview and setup`)
- 2026-11-30 11:36 - second README edit -> pushed -> daemon synced in ~22 s
  (`9a5bf07 docs: update local development instructions in README`), work tree clean

If the daemon is not listening after a reboot: run `start.cmd`.
For a one-screen status: run `status.cmd`.

## New AI Studio account handover

Full runbook: `C:\Users\arraa\Desktop\TEMP_FILE\ecomsentrix-autosync\SWITCH.md`

Two trigger sentences are enough:

**A. Before logging out** - say `ইউজার চেঞ্জ হবে`:

1. OpenCode opens Settings -> GitHub, saves, clicks Push, waits for "currently in sync"
2. runs `node switch.mjs prepare` -> 5 PASS lines + `READY to switch accounts`
3. the import prompt is written to `switch/IMPORT-PROMPT.md`

Do not switch if a line says FAIL.

**B. After the new account has the repo** - say `নতুন ইউজারে GitHub কানেক্ট হয়েছে`:

1. connect the repo: `Settings -> GitHub -> arraasheed/Ecomsentrix-saas`
   (fallback: GitHub -> Code -> Download ZIP, then `Add items to file explorer -> Upload Zip file`)
2. verify the tree has `src/`, `public/`, `firestore.rules`, `firebase-applet-config.json`,
   `AI-STUDIO-HANDOFF.md`
3. OpenCode checks the tab, the tree, and the Bengali UTF-8, then hands over the prompt
4. paste it into the new chat - the model confirms in 5 lines and waits

The autosync automation no longer hardcodes an app id: it probes every
`aistudio.google.com/apps/...` tab and uses the one whose GitHub panel actually works,
so a brand-new app id is picked up automatically.

**Disconnect GitHub in the OLD app before pushing from the new one** - two apps writing
the same `main` will overwrite each other.

Firebase: same project `master-pilot-bdrm3` (config is in the repo). To open the Firebase
console from the new Google account, add it as a member in Project settings -> Users and
permissions. No data migration is needed.
