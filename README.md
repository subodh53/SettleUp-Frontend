# SettleUp Frontend

Vite 8 + React 19 + TypeScript ledger UI for splitting expenses: groups,
expenses, balances, settlements, people, history, and analytics against the
NestJS backend API.

## Prerequisites

- Node.js (use the version your package manager / CI provides; this repo
  pins no `engines` field).
- The backend running separately: Nest API on port 3000 (see `../backend`).
- There is **no root `package.json`**. This is a single-package app: run every
  command below from inside `frontend/` (`cd frontend` first).

Runtime dependencies are only `react` and `react-dom` (see `package.json`).
Everything else is dev tooling: `@vitejs/plugin-react`, `@tailwindcss/vite` +
`tailwindcss` v4, `oxlint`, and TypeScript.

## Quick start

```bash
cd frontend
npm install
npm run dev        # Vite dev server, http://localhost:5173
```

The backend must be running for any API-backed page. In development the Vite
config (`vite.config.ts`) proxies `/api` to `http://localhost:3000` and strips
the `/api` prefix (`rewrite: (path) => path.replace(/^\/api/, '')`,
`changeOrigin: true`). The browser therefore only sees same-origin `/api/...`
requests, so the session cookie stays same-origin — there is no CORS/base-URL
configuration in the app itself.

```bash
npm run build      # tsc -b && vite build — the only typecheck; failures fail the build
npm run preview    # serve the production build locally
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | `vite` — dev server with HMR (default http://localhost:5173) |
| `npm run build` | `tsc -b && vite build` — typecheck (project references) then production build |
| `npm run lint` | `oxlint` — plain (non-type-aware) lint, config in `.oxlintrc.json` |
| `npm run preview` | `vite preview` — serve the production build |
| `npm run generate:api` | `node scripts/generate-api-client.mjs` — regenerate the typed API client (see below) |

### Generating the API client (two steps)

The generated client is produced from the backend's OpenAPI document, in two
steps that must run in order:

1. In `backend/`: `npm run openapi:generate` — builds the backend and writes
   `frontend/src/api/generated/openapi.json`.
2. In `frontend/`: `npm run generate:api` — reads that `openapi.json` and
   rewrites `src/api/generated/types.ts` (the `ApiPath` union plus any
   component schemas) and `src/api/generated/client.ts` (fetch-based client
   and `ApiError`).

**Never hand-edit `src/api/generated/*`** — both files carry a
"Generated from openapi.json … Do not edit" header and are overwritten by
step 2. The app-facing typed facade is `src/api/client.ts`: it re-exports
`ApiError`/`apiRequest`/`ApiPath` from the generated client and exposes
`apiClient.get`, `getById`, `post`, `patch`, and `delete`. `get`/`getById`
accept an optional `Record<string, string>` query object; `getById` fills the
`{id}` placeholder of a path template (e.g. `/groups/{id}`).

## Environment variables

No environment variable is actually read by the code: there is no
`import.meta.env` usage anywhere in `src/`, and the API base is hard-coded as
`/api` in the generated client (relying on the dev proxy). A local-only,
git-ignored `.env` may exist with `VITE_API_BASE_URL` / `VITE_APP_NAME` keys,
but nothing consumes them — setting them has no effect. There is currently no
`.env.example` in this folder. Never commit a real `.env`.

## Routing and pages

Routing is hand-rolled pathname matching in `src/App.tsx` — no router library.
`App` reads `window.location.pathname` once per render and picks a page:

| Path | Page |
| --- | --- |
| `/` | Home / dashboard (`src/components/HomePage.tsx`) |
| `/register` | `RegisterPage` |
| `/verify-email` | `VerifyEmailPage` |
| `/login` | `LoginPage` |
| `/accept-invite` | `AcceptInvitePage` |
| `/people` | `PeoplePage` |
| `/history` | `HistoryPage` |
| `/analytics` | `AnalyticsPage` |
| `/groups/:id` | `GroupDetailPage` (tabbed shell, see below) |

Any other path falls through to the home page. Navigation uses plain `<a href>`
links and `window.location.assign`, i.e. full-page loads.

The header (in `App.tsx`) is driven by `GET /auth/me` on mount: anonymous
visitors see Home / Log in / Register; signed-in users see Home, People,
History, Analytics, a user chip (`user.name ?? user.email`), and Log out
(`POST /auth/logout`, then redirect to `/`).

`/groups/:id` (`src/pages/GroupDetailPage.tsx`) loads the group via
`getById('/groups/{id}', groupId)` and renders a tabbed shell — Expenses,
Balances, Activity, Members — plus a "Settle up" button (hidden for archived
groups) that opens `SettleUpDialog`. Tabs are local state, not routes.

## Design system

Tailwind CSS v4 via `@tailwindcss/vite`, CSS-first: there is **no**
`tailwind.config.js` and **no PostCSS config**. All theme tokens live in
`src/index.css` under `@theme`:

- Colors: `paper`, `surface`, `ink`, `settled` (positive/settled green),
  `debt` (negative red), `muted`, `rule` (divider grey).
- Fonts: `font-sans` (Avenir Next / Segoe UI / system-ui) for interface text,
  `font-ledger` (Iowan Old Style / Palatino / Georgia serif) reserved for
  money totals.
- `--animate-reveal` (340ms clip-path reveal) exposed as `animate-reveal`.

`src/index.css` also defines base body styles, the `:focus-visible` settled
ring, selection color, and a `prefers-reduced-motion` reset that effectively
disables animations/transitions.

Visual direction: a quiet ledger sheet — dark ink hero/action panels, serif
money totals with `tabular-nums`, `rule`-colored ruled dividers, pill-shaped
actions, and white (`surface`) auth/member panels.

Rules for styling changes: no CSS Modules and no per-component CSS files; no
inline styles except genuinely dynamic values (the one current example is the
analytics bar width in `AnalyticsPage.tsx`). Put visual changes in Tailwind
utility classes (or new `@theme` tokens in `src/index.css`) instead.

## State and data patterns

- No external data library (no React Query/SWR/Redux). Pages fetch through the
  generated client (`credentials: 'same-origin'`; see
  `src/api/generated/client.ts`) and keep results in `useState`.
- Effects use a `let cancelled = false` flag with cleanup
  (`return () => { cancelled = true }`) and early-return guards — follow this
  pattern for new fetches instead of inventing a new one. (`App.tsx`'s
  `/auth/me` fetch is the simple exception: it just sets state / clears to
  `null` on failure.)
- Non-2xx responses throw `ApiError` (with `status` and the backend `message`)
  from the generated client; pages catch it to render alerts.
- Hand-written response/request shapes live in `src/api/contracts.ts`
  (e.g. `UserProfile`, `GroupDetail`, `ExpenseView`, `BalanceView`). The
  generated `types.ts` currently defines only the `ApiPath` union — no
  component schemas are emitted yet — so contracts stay hand-maintained until
  the backend starts emitting schemas.

## Project structure

```
frontend/
  index.html                  mounts #root, loads src/main.tsx
  vite.config.ts              react + tailwindcss plugins; /api dev proxy -> :3000
  tsconfig*.json              app (src) + node (vite.config.ts) project references
  .oxlintrc.json              lint rules (react/typescript/oxc)
  scripts/generate-api-client.mjs
  public/                     static assets (favicons/icons)
  src/
    main.tsx                  React 19 createRoot + StrictMode, renders App
    App.tsx                   pathname routing + header driven by GET /auth/me
    index.css                 Tailwind v4 @theme tokens + base styles
    api/
      client.ts               typed facade: get/getById/post/patch/delete
      contracts.ts            hand-written request/response interfaces
      generated/              openapi.json, types.ts, client.ts (do not edit)
    components/
      HomePage.tsx            dashboard at /
    pages/
      RegisterPage.tsx  VerifyEmailPage.tsx  LoginPage.tsx  AcceptInvitePage.tsx
      PeoplePage.tsx  HistoryPage.tsx  AnalyticsPage.tsx
      GroupDetailPage.tsx       tabbed shell for /groups/:id
      group/
        ExpensesTab.tsx  BalancesTab.tsx  ActivityTab.tsx  ActivityList.tsx
        MembersTab.tsx   SettleUpDialog.tsx
    assets/                   imported images (hero, react/vite marks)
```

## TypeScript strictness

Configured in `tsconfig.app.json` (bundler resolution, `jsx: react-jsx`,
`noEmit`; note `strict: true` itself is not set — strictness comes from the
flags below):

- `verbatimModuleSyntax` — use `import type` for type-only imports.
- `erasableSyntaxOnly` — no enums, namespaces, or parameter properties.
- `allowImportingTsExtensions` — keep explicit extensions on relative imports
  (convention here: `.tsx`/`.ts`, e.g. `import App from './App.tsx'`).
- `noUnusedLocals` / `noUnusedParameters` — unused code fails the build.
- `noFallthroughCasesInSwitch`.

Because `npm run build` runs `tsc -b` first, type errors always fail the
production build — that build is the typecheck.

## Testing

There is **no test runner configured**: no `test` script in `package.json` and
no Vitest/Jest/Playwright config in this folder. Verification today is
`npm run build` + `npm run lint`, plus manual browser checks (Playwright
driving the dev server from outside this package is how flows have been
exercised so far).

## Troubleshooting

- **404 / failed requests on API-backed pages** — the backend is probably not
  running on port 3000, or the proxy is missing. Start the backend
  (`npm run start:dev` in `backend/`) and confirm the `server.proxy` block
  exists in `vite.config.ts`. Note the proxy is dev-server-only; `vite
  preview` has no proxy configured.
- **Type errors after backend changes** — regenerate the client:
  `npm run openapi:generate` in `backend/`, then `npm run generate:api` here,
  then `npm run build`. If the backend emits component schemas, update
  `src/api/contracts.ts` to match instead of editing generated files.
- **"Found another Vite dev process" / stale dev server lock** — an older
  `vite` process still holds the port. Stop that old process (or its terminal)
  and start `npm run dev` again.
