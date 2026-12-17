# SettleUp Frontend

The web UI for **SettleUp** — a ledger-style app for splitting shared
expenses: record who paid, see who owes whom per group, and settle balances
in exact cents.

**Live app:** https://settleup.svxtech.in

> This frontend is one half of SettleUp. The API lives in the separate
> `SettleUp-Backend` repository; there is no root `package.json` or
> workspace — run every command in this README from inside `frontend/`.

## Features

- **Logged-out landing page** — hero, signed-balance example, and a
  three-step explainer with Register / Log in calls to action; signed-in
  users see the dashboard instead (no flash of the landing page while the
  session check is in flight).
- **Dashboard** — real net position across all groups (summed per currency,
  never mixed), with per-currency subtotals shown in viewer locale (e.g.
  `€24.00 owed · $10.00 owed`); group list with per-group nets, and two quick
  actions explained below.
- **Quick actions**
  - *Create a group* — name + currency dropdown (pre-filled from your profile
    default currency), lands on the new group.
  - *Split an expense with someone* — dynamic people picker (debounced
    autocomplete, keyboard navigation, invite-by-email when nobody matches),
    amount/description, category, and **Equal / Exact** split types with a live
    share preview in the effective currency.
- **Group pages** — currency badge next to type/archived chips; Expenses,
  Balances, Activity, and Members tabs; add expenses (equal or exact splits,
  locale-aware amount entry accepting e.g. `1.234,56` German style), rename the
  group inline, add or invite members, edit group currency (only until the
  first expense, then locked), and settle up — settlement preview and
  execution lock the covered expenses. All amounts render in the group's
  currency via viewer-locale formatting.
- **Auth flows** — register (name required, default-currency dropdown
  pre-filled from your timezone), email verification, login, accept-invite
  (default-currency dropdown) — each with show/hide password toggles.
- **Profile page** — `/profile` (auth-guarded): email read-only, editable
  name, default-currency dropdown; changes persist via `PATCH /auth/me` and
  are reflected in the header name and new-group pre-fill.
- **History & analytics** — cross-group activity feed (amounts shown in each
  group's currency) and spend analytics (by category / month) for the
  signed-in user, with a currency selector defaulting to your profile currency.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | React 19 + TypeScript (strict flags, `verbatimModuleSyntax`, `erasableSyntaxOnly`) |
| Build | Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`) |
| Styling | Tailwind CSS v4, CSS-first theme in `src/index.css` (no `tailwind.config.js`) |
| Routing | Hand-rolled pathname matching in `src/App.tsx` (no router library) |
| Data | Typed fetch client generated from the backend OpenAPI document; `useState`/`useEffect`, no React Query/Redux |
| Lint | Oxlint (react/typescript rules) |

## How the frontend talks to the backend

There is **no API base-URL env var** — by design the app is same-origin:

- The generated client calls **relative** URLs: `fetch(\`/api${path}\`)`
  with `credentials: 'same-origin'` (`src/api/generated/client.ts`), so the
  session cookie works unchanged in every environment.
- **Development:** the Vite dev server proxies `/api` → `http://localhost:3000`,
  stripping the prefix (`vite.config.ts`).
- **Production:** Netlify proxies `/api/*` to the deployed backend using
  `public/_redirects` (see [Deployment](#deployment)), keeping the browser
  on one origin (`https://settleup.svxtech.in`).

The same production build therefore works against any backend; “where the
API is” is hosting routing, not app configuration.

## Quick start

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 — backend must be running on :3000
npm run build      # tsc -b && vite build (the build *is* the typecheck)
npm run preview    # serve the production build locally (no /api proxy — use dev or a proxy host)
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR (`:5173`) + `/api` proxy to `:3000` |
| `npm run build` | `tsc -b && vite build` — typecheck, then production build to `dist/` |
| `npm run lint` | `oxlint` (config in `.oxlintrc.json`) |
| `npm run preview` | Serve `dist/` locally |
| `npm run generate:api` | Regenerate the typed client from `src/api/generated/openapi.json` |

### Regenerating the API client (two steps, in order)

1. In `backend/`: `npm run openapi:generate` → writes `openapi.json` here.
2. In `frontend/`: `npm run generate:api` → rewrites `src/api/generated/types.ts`
   and `client.ts`.

**Never hand-edit `src/api/generated/*`.** App code uses the typed facade in
`src/api/client.ts` (`apiClient.get/getById/post/patch/delete`) and the
hand-maintained shapes in `src/api/contracts.ts`.

## Environment variables

None are read by the application code (no `import.meta.env` usage): the API
base is the relative `/api` prefix and routing/proxying is host-level
configuration (Vite proxy locally, Netlify `_redirects` in production).
There is currently no frontend `.env.example` because there is nothing to
configure.

## Routing & pages

Hand-rolled pathname routing in `src/App.tsx` (full-page loads via plain
`<a href>` / `window.location.assign`). `App` resolves the session
(`GET /auth/me`) once on mount with an explicit **auth-loading** state, so
logged-in users never briefly see the landing page or the wrong nav.

| Path | Screen |
| --- | --- |
| `/` | Landing page (logged out) or dashboard (logged in) |
| `/register` | Registration (name required, password show/hide) |
| `/verify-email` | Email verification result |
| `/login` | Login (password show/hide) |
| `/accept-invite` | Invite acceptance (name + password, default currency) |
| `/history` | Cross-group activity feed |
| `/analytics` | Spend analytics |
| `/profile` | Profile: email, name, default currency (auth-guarded) |
| `/groups/:id` | Group detail: Expenses · Balances · Activity · Members tabs, inline rename, Settle-up dialog |

The header highlights exactly the current route (`aria-current` derived
from the pathname; no item is highlighted on group pages), shows Home /
History / Analytics + the user’s name (links to `/profile`) + Log out when
signed in, and Log in / Register when not.

## Key components

- **`components/PersonPicker.tsx`** — shared debounced autocomplete used for
  quick-split and for adding group members: keyboard navigation, result
  highlighting, “no match” state, and an invite-by-email row when the query
  is a valid email. Invite and add flows live in the parents.
- **`components/PasswordField.tsx`** — password input with an accessible
  Show/Hide toggle.
- **`components/HomePage.tsx`** — dashboard: net-across-groups hero with
  per-currency subtotals, group list, create-group and quick-split forms
  (Equal/Exact with live preview, currency dropdown).
- **`components/LandingPage.tsx`** — logged-out landing page.
- **`lib/currencies.ts`** — shared `CURRENCIES` list (25 codes, mirrors
  backend whitelist) and `suggestCurrencyFromTimezone()` (EUR fallback).
- **`lib/money.ts`** — `formatMoney` (viewer-locale `Intl.NumberFormat`),
  `parseAmountToCents` (locale-aware integer string math, accepts
  `1.234,56` German style), `formatAmountForInput` (round-trips through the
  parser).
- **`pages/group/*`** — `ExpensesTab`, `BalancesTab`, `ActivityTab`/
  `ActivityList`, `MembersTab` (picker + invite + DIRECT-promotion rename),
  and `SettleUpDialog` (settlement preview/execute).
- **`pages/ProfilePage.tsx`** — name + default-currency editing, saves via
  `PATCH /auth/me`.

## Design system

Tailwind v4, CSS-first in `src/index.css` (`@theme`): a quiet ledger sheet —
cool paper `#f2f4f1`, forest ink `#12211c`, settled green `#0f6e5a`, debt
oxblood `#9a3b32`, hairline rule `#c9d2cb`; sans interface text with a
reserved serif (`font-ledger`) for money totals; one restrained reveal
animation, disabled under `prefers-reduced-motion`. No CSS modules or
per-component CSS — utilities and `@theme` tokens only.

## Project structure

```
frontend/
  index.html              mounts #root, loads src/main.tsx
  vite.config.ts          react + tailwind plugins; /api dev proxy → :3000
  public/
    _redirects            production: /api proxy + SPA fallback (Netlify)
  src/
    main.tsx              React 19 root + StrictMode
    App.tsx               pathname routing, auth state, header/nav
    index.css             Tailwind v4 @theme tokens + base styles
    api/
      client.ts           typed facade over the generated client
      contracts.ts        hand-written request/response types
      generated/          openapi.json, types.ts, client.ts (do not edit)
    components/
      LandingPage.tsx  HomePage.tsx  PersonPicker.tsx  PasswordField.tsx
    pages/
      RegisterPage.tsx  LoginPage.tsx  VerifyEmailPage.tsx  AcceptInvitePage.tsx
      HistoryPage.tsx  AnalyticsPage.tsx  GroupDetailPage.tsx ProfilePage.tsx
      group/            ExpensesTab, BalancesTab, ActivityTab/List,
                        MembersTab, SettleUpDialog
    lib/
      currencies.ts     CURRENCIES list + suggestCurrencyFromTimezone
      money.ts          formatMoney / parseAmountToCents / formatAmountForInput
```

## Deployment (Netlify)

The production site is hosted on **Netlify** at
`https://settleup.svxtech.in`, deploying from this repo’s `main` branch:

- **Build command:** `npm run build` · **Publish directory:** `dist`
- **`public/_redirects`** (committed here) does the production wiring:
  ```
  /api/*  https://settleup-backend-gwzp.onrender.com/:splat  200
  /*      /index.html                                          200
  ```
  i.e. `/api/*` is transparently proxied to the Render backend and every
  other route falls back to the SPA entry point. No frontend env vars are
  involved; changing the backend host means editing this one file.
- TLS is issued by Netlify (Let’s Encrypt) for the custom domain; `http://`
  redirects to `https://` with HSTS.

## Testing

There is **no test runner** in this package (no Vitest/Jest config). The
gates are `npm run build` (typecheck) and `npm run lint`, plus manual
browser verification of changed flows against the dev server (Playwright
MCP driving the running app is how UI stories have been verified).

## Troubleshooting

- **API 404s / failed requests** — backend not running on `:3000` locally, or
  (in production) the `_redirects` proxy pointing at a down/wrong backend.
  Check `vite.config.ts` locally; check the Render backend URL in
  `public/_redirects` in production.
- **“Not secure” on the production domain** — the certificate is valid
  (Let’s Encrypt via Netlify); a hard refresh / incognito window clears
  stale pre-TLS visits. `www.` variants are not mapped — use the exact
  apex-hostname you configured.
- **Type errors after backend API changes** — regenerate:
  `npm run openapi:generate` in `backend/`, then `npm run generate:api`
  here, then `npm run build`. Update `src/api/contracts.ts` to match; never
  edit `src/api/generated/*`.
- **“Found another Vite dev process”** — a stale `vite` holds port 5173;
  stop it and restart `npm run dev`.
