# Binaya Web

**The Next.js front end of Binaya, a multi-tenant building management SaaS for residential towers
in Dubai.** Property managers run their towers from a live operations console, residents report
faults and invite visitors from their phone, technicians work an SLA-ordered queue, and guards run
a gate tablet that keeps admitting visitors when the Wi-Fi drops. Fully bilingual, English and
Arabic with a real right-to-left layout.

API (Python, FastAPI, PostgreSQL): **[building-management-saas-be](https://github.com/vaseem148/building-management-saas-be)**

[![CI](https://github.com/vaseem148/building-management-saas-fe/actions/workflows/ci.yml/badge.svg)](https://github.com/vaseem148/building-management-saas-fe/actions/workflows/ci.yml)

| Manager console (English)                                       | Resident app (Arabic, mobile)                                     |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Manager dashboard](docs/screenshots/manager-dashboard-en.png) | ![Resident home in Arabic](docs/screenshots/resident-home-ar.png) |
| **Gate tablet (dark mode), a pass just verified**               | **Landing page with one-click demo logins**                       |
| ![Gate screen](docs/screenshots/gate-en.png)                    | ![Landing page](docs/screenshots/landing-en.png)                  |

The screenshots are real: headless Chrome driving the production build against the seeded API.

## What you can do in it

| Role                 | Where           | Highlights                                                                                                                                                                                                                       |
| -------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Property manager     | `/manage`       | KPIs, created vs resolved trend, open tickets by category, "needs attention" SLA queue, recurring faults, a Holt-Winters ticket forecast with its 80% band, technician load. Tower switcher in the sidebar.                      |
|                      | `/manage/...`   | Dense ticket table with filters and live SLA countdowns; units and residents with invites; notices with read receipts; gate activity, people on premises and the blacklist; billing (org admin).                                 |
| Everyone with access | `/tickets/[id]` | Timeline, comments (internal notes for staff), photos, the state machine's allowed actions (assign with skill-matched technicians, hold, resolve, close with a rating), triage override for managers.                            |
| Resident             | `/home`         | Report a fault with a **live AI triage preview** and **"did a neighbour already report this?"** suggestions you can join; visitor passes with QR codes, share links and WhatsApp; notices; approve or deny walk-ins at the gate. |
| Technician           | `/tech`         | Mobile queue sorted by SLA deadline, one-tap start, today's numbers.                                                                                                                                                             |
| Security guard       | `/gate`         | Big-control gate screen: scan or type a pass, online/offline indicator, offline verification and sync, check-out, walk-in requests.                                                                                              |
| Platform admin       | `/admin`        | Organizations, plans, MRR and outstanding invoices, suspend or activate, generate and settle invoices.                                                                                                                           |
| Visitor (public)     | `/p/[slug]`     | The pass page a visitor opens from WhatsApp: QR code, short code, validity, unit number masked.                                                                                                                                  |
| Invited resident     | `/invite/[t]`   | Accept an invite and set a password.                                                                                                                                                                                             |

## Stack

| Concern          | Choice                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Framework        | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict                                                 |
| UI               | Tailwind CSS v4, Radix primitives in shadcn-style components, lucide icons, Motion, next-themes (light/dark)    |
| Data             | TanStack Query 5, a typed fetch client, types generated from the API's OpenAPI schema (`openapi-typescript`)    |
| i18n             | next-intl 4, `/en` and `/ar` routes, full RTL, IBM Plex Sans Arabic, Latin digits in Arabic (`ar-AE-u-nu-latn`) |
| Charts           | Recharts 3 (axes mirrored in RTL)                                                                               |
| Offline gate     | `@noble/ed25519` signature checks in the browser, IndexedDB queue, a service worker for the app shell           |
| Realtime         | WebSocket to the API with a single-use ticket, events turned into cache invalidations and toasts                |
| Tests and checks | Vitest, ESLint (next core-web-vitals, typescript), Prettier, `tsc --noEmit` after `next typegen`                |

## Quick start

The API must be running on port 4003 first: see the [API README](https://github.com/vaseem148/building-management-saas-be#quick-start)
(one command, it brings its own PostgreSQL and seeds demo data).

```bash
pnpm install          # Node 22, pnpm 11
pnpm dev              # http://localhost:3003
```

Or the production build: `pnpm build && pnpm start`. No `.env` file is needed locally; the defaults
in [.env.example](.env.example) point at `http://127.0.0.1:4003`.

Open http://localhost:3003 and click a role on the landing page. Every demo account uses the
password `Demo@123`:

| Account                  | Role                               | Try this                                                             |
| ------------------------ | ---------------------------------- | -------------------------------------------------------------------- |
| `manager@binaya.demo`    | Property manager, 2 towers         | Dashboard, forecast, assign a ticket, publish a notice               |
| `resident@binaya.demo`   | Resident, Marina Pearl Tower 1204  | Report "Lift B is stuck between floors" and join the existing ticket |
| `tech@binaya.demo`       | Technician                         | Start and resolve a job from the phone layout                        |
| `guard@binaya.demo`      | Security guard, Marina Pearl Tower | Tick "Simulate offline", scan a pass, untick and watch it sync       |
| `admin@binaya.demo`      | Org admin                          | All three towers, billing                                            |
| `superadmin@binaya.demo` | Platform admin                     | Organizations, invoices                                              |
| `resident2@binaya.demo`  | Resident of another company        | Proves tenant isolation: none of the first company's data is visible |

## Scripts

| Script                                               | What it does                                                         |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm dev` / `pnpm build` / `pnpm start`             | Dev server, production build, production server, all on port 3003    |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | ESLint, route types plus `tsc --noEmit`, Prettier                    |
| `pnpm test`                                          | Vitest                                                               |
| `pnpm gen:api`                                       | Regenerates `src/lib/api/schema.d.ts` from the running API's OpenAPI |

## How it is put together

```mermaid
flowchart LR
  B[Browser] -- "same-origin /api/*" --> N[Next.js :3003]
  N -- "rewrite" --> A[FastAPI :4003]
  B -- "WebSocket + single-use ticket" --> A
  B -. "offline: Ed25519 verify,<br/>IndexedDB queue" .-> I[(IndexedDB)]
```

- **Same-origin API.** The browser only calls `/api/*` on the web origin and `next.config.ts`
  rewrites it to the API, so the refresh token can live in an httpOnly, first-party cookie.
- **Tokens.** The 15-minute access token is kept in memory only and refreshed a minute before it
  expires. Parallel refreshes share one request, because the API rotates the refresh token on every
  use and treats a replayed one as theft (it then revokes the whole session family).
- **Typed client.** `pnpm gen:api` turns the API's OpenAPI schema into `schema.d.ts`; the app uses
  named aliases from `src/lib/api/types.ts`, so an API change shows up as a type error here.
- **Realtime.** After sign-in the app asks the API for a single-use WebSocket ticket (browsers
  cannot send an `Authorization` header on a socket) and connects to `/api/ws`. Each event (ticket
  created or updated, SLA breached, visitor arrived, walk-in requested, notice published, gate
  conflict) invalidates the matching TanStack Query caches and shows a toast. Reconnects back off
  exponentially.
- **Role areas.** The signed-in shell checks the role for each area (`/manage`, `/tech`, `/gate`,
  `/home`, `/admin`) and sends people to their own home. The API enforces the same rules again, and
  PostgreSQL row-level security enforces the tenant boundary below that.
- **States.** Every data view has a skeleton, an error with retry, and an empty state.

## The offline gate

Guards cannot stop letting people in because the building's internet is down. The gate screen
works like this:

1. While online it downloads a **tower bundle**: the API's Ed25519 public keys, today's passes,
   revoked pass ids and the blacklist, and keeps it in IndexedDB.
2. A resident's pass QR code carries a signed token, `BNY1.<payload>.<signature>`. Offline, the
   tablet **verifies the signature in the browser** with `@noble/ed25519`, then checks the tower,
   validity window, revocations, blacklist and whether a single-entry pass was already used on this
   tablet (`src/lib/passes/verify.ts`).
3. The scan is queued in IndexedDB with a client event id. When the network returns the queue syncs
   automatically. **The server has the final say**: if two tablets admitted the same single-entry
   pass, it keeps one entry and flags the other for review. Replaying a batch is idempotent.
4. A service worker caches the app shell and static assets in production, and the last signed-in
   profile is cached, so a tablet that boots without network still opens the gate screen and
   re-authenticates with its refresh cookie once it is back online.

Tick **Simulate offline** on the gate screen to try it without unplugging anything. Checked in a
real browser (headless Chrome): an offline scan of a fresh pass showed "Access granted" with "1
scan waiting to sync", a second offline scan of the same single-entry pass showed "Pass already
used", and after reconnecting the queue synced and the API recorded both events as offline scans.

## Arabic and right-to-left

- Locale-prefixed routes (`/en`, `/ar`) via next-intl's proxy; the `<html>` element gets `lang`
  and `dir="rtl"`.
- Layout uses logical utilities (`ms-*`, `pe-*`, `start-*`, `text-start`), so one set of components
  serves both directions. Directional icons flip, chart axes mirror.
- User-written text (ticket titles, comments) renders with `dir="auto"`, so an English title in the
  Arabic UI still reads and truncates correctly.
- Dates are formatted in the Asia/Dubai time zone; Arabic keeps Latin digits as is common in the UAE.
- A unit test checks that both catalogs have the same keys and the same ICU placeholders.

## Testing

```bash
pnpm test   # 4 files, 13 tests
```

- Pass tokens: signature verification against the API's format, tampering, unknown keys, and the
  offline decision rules (wrong tower, revoked, blacklisted, expired, already used).
- The IndexedDB queue and bundle store (with `fake-indexeddb`).
- Formatting helpers (SLA countdowns, currency, Dubai time).
- Message catalogs: identical keys and placeholders in English and Arabic.

End to end, the app was run against the API with a smoke script that goes through the web proxy:
logins for all seven roles, cookie refresh, ticket triage and duplicate suggestions, a ticket
created through the proxy and received on a WebSocket, cross-tenant access returning 404, a pass
created and checked in, and `/en` and `/ar` rendering.

## Deploy

**Vercel** (free): import the repository; `vercel.json` pins pnpm 11.3.0. Set:

| Variable               | Example                           | Why                                                 |
| ---------------------- | --------------------------------- | --------------------------------------------------- |
| `API_URL`              | `https://binaya-api.onrender.com` | Target of the `/api/*` rewrite (read at build time) |
| `NEXT_PUBLIC_WS_URL`   | `wss://binaya-api.onrender.com`   | WebSockets go straight to the API                   |
| `NEXT_PUBLIC_SITE_URL` | `https://binaya.vercel.app`       | Metadata and share links                            |

Then set the API's `WEB_ORIGIN` to the Vercel URL: it is used for CORS and for the WebSocket
`Origin` check.

**Docker**: `docker build --build-arg API_URL=... --build-arg NEXT_PUBLIC_WS_URL=... -t binaya-web .`
builds a standalone Next.js server (non-root, port 3003). CI runs format, lint, typecheck, tests,
the build and the Docker build on every push.

## Project structure

```
src/
  app/[locale]/            landing, login, public pass page, invite, not-found
    (app)/                 signed-in area: manage/*, tickets/[id], tech, home/*, gate, admin
  components/
    layout/                app shell (console sidebar, mobile tab bar), header controls, logo
    views/                 one client view per screen
    tickets/ passes/ charts/ ui/ states.tsx
  i18n/                    next-intl routing, request config, metadata helper
  lib/
    api/                   fetch client, generated OpenAPI types, aliases
    auth/                  session provider (memory token, refresh timer, offline profile)
    passes/                Ed25519 verification, offline decisions, IndexedDB store
    realtime.tsx           WebSocket provider and event-to-cache mapping
  proxy.ts                 locale routing
messages/en.json, ar.json  every string in both languages
public/sw.js               gate service worker
```

## Known limitations

- Camera scanning uses the browser's `BarcodeDetector` (Chrome on Android, ChromeOS and macOS).
  Elsewhere the guard types the short code or pastes the pass link; the hint says so.
- Offline, the gate verifies and queues scans, but walk-in requests and the on-premises list need
  the network.
- There is no Playwright suite in CI; the browser checks above were run by hand with scripts.
- The Docker image was not built on the development machine (no Docker there); CI builds it.
