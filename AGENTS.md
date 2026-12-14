# AGENTS.md

## Scope
- Single-package Vite + React + TypeScript app (no workspace/monorepo). Repo is currently an untracked scaffold (`git status` shows all files new).
- No lockfile is committed; install deps with your package manager before running scripts.

## Commands (from `package.json`)
- `npm run dev` — Vite dev server (HMR).
- `npm run build` — runs `tsc -b` (project references) then `vite build`; type errors fail the build.
- `npm run lint` — runs `oxlint` (uses `.oxlintrc.json`).
- `npm run preview` — serves the production build.

No test runner/script is configured (no `test` script, no vitest/jest/playwright config found).

## Structure / entrypoints
- `index.html` mounts `#root` and loads `src/main.tsx`.
- `src/main.tsx` renders `src/App.tsx` into the root (React 19 `createRoot`, `StrictMode`).
- Static assets: `public/` (e.g. `public/icons.svg`, `public/favicon.svg`) and imported assets under `src/assets/`.
- `vite.config.ts` is minimal (`@vitejs/plugin-react` only).

## Tooling & constraints
- Linting is Oxlint (not ESLint). Config: `.oxlintrc.json` (react/typescript/oxc plugins; `react/rules-of-hooks` error, `react/only-export-components` warn w/ `allowConstantExport`).
- TypeScript is strict-ish via compiler options (not `strict: true`): `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noFallthroughCasesInSwitch` are enabled (`tsconfig.app.json`). `erasableSyntaxOnly` forbids non-erasable TS syntax (e.g. enums/namespaces/parameter properties).
- TS uses project references: `tsconfig.json` -> `tsconfig.app.json` (`src`, bundler resolution, `jsx: react-jsx`, `noEmit`) and `tsconfig.node.json` (`vite.config.ts`, `module: nodenext`). Build info goes to `node_modules/.tmp/`.
- `src/main.tsx` imports `App` as `./App.tsx` (explicit extension) and uses `import type`-style verbatim module syntax conventions; keep imports consistent with `verbatimModuleSyntax`.
- `README.md` is the stock Vite template; prefer config files/scripts as the source of truth.
