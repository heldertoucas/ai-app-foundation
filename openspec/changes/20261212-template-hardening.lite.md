---
title: "M1 Template Factory Security & Correctness Hardening (ai-app-foundation)"
type: openspec
project: PRJ-0024
status: implemented
created: "2026-12-12"
---

## Problem & Goal
Adversarial M1 Red-Team audit (`dg-20261212181642-7c5da5`) identified template-level security and reliability defects in `ai-app-foundation` that propagate to every stamped DU app: missing `.env.example`, hardcoded port `4300` in origin validation, `--accept-data-loss` in `pnpm setup`, implicit production Vault auto-discovery (`../home` and hardcoded Windows path), symlink escape in `resolveSafeVaultPath`, minimal security headers, `<style>` breakout in `ChartStyle`, and leading-whitespace CSV formula bypass.

## Scope & Non-Goals
- **In Scope:** Fix all 7 verified template defaults/security invariants on isolated branch `auto/20261212-template-hardening` with regression tests.
- **Non-Goals:** Replacing `lib/kits/avaliacao` mock browser auth with full server-side cookie auth (deferred to a dedicated ADR/OpenSpec per Red-Team recommendation).

## Tasks
- [x] Add `.env.example` with safe local defaults (`DATABASE_URL`, `APP_PORT=4300`, `ENABLE_LOCAL_MUTATIONS=false`).
- [x] Remove `--accept-data-loss` from `package.json` `setup` script.
- [x] Derive allowed origin/host port dynamically from `APP_PORT`/`PORT` in `lib/security/local-request.ts`.
- [x] Enforce symlink `realpathSync` containment in `lib/du/core/path-jail.ts`.
- [x] Require explicit `DEV_UNIVERSE_HOME` in `lib/du/env.ts` (remove `../home` and personal Windows path).
- [x] Harden baseline security headers & CSP in `next.config.ts`.
- [x] Sanitize `ChartStyle` CSS keys/colors in `components/ui/chart.tsx` and leading-whitespace CSV formula payloads in `lib/kits/avaliacao/csv-sanitizer.ts`.
- [x] Add Vitest regression tests (`lib/security/__tests__/m1-template-hardening.test.ts`) and verify full suite + `typecheck`.

## Verification & Evidence
- Executed `pnpm test` and `pnpm typecheck` inside isolated worktree `/tmp/wt-foundation-sec` on branch `auto/20261212-template-hardening`.
