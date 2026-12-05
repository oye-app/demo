---
name: oye-release-gate
description: Strict pre-production and post-deploy verification gate for OYE across TypeScript, Vite/Nitro SSR build, Vitest test suites, Supabase security advisors, Edge Functions, and live Vercel HTTP checks on desktop and mobile routes.
---

# OYE Production Release Gate

Execute every verification step below before declaring any release market-ready. Never skip failures or invent passing results.

## Verification Checklist

1. **Static & Build Integrity**
   - Run `npx tsc --noEmit` (confirm 0 errors in `src/`; track `vite.config.ts` TS4111 cleanly).
   - Run `npm run build` (confirm client + Nitro SSR `.output/` succeed cleanly).
2. **Automated Test Suite**
   - Run `npx vitest run` cleanly across the entire suite (`src/test/`) and report exact pass/fail counts for every file.
3. **Database & Security Posture (Supabase)**
   - Run `get_advisors` (`security` and `performance`) when DB/RLS changes occur; flag any `anon` table access, unauthenticated webhook endpoints, or `SECURITY DEFINER` overexposure.
4. **Deployment & Live Smoke Check**
   - Confirm clean git status and push on `main` (never rewrite published git history per `AGENTS.md`).
   - Verify HTTP `200` on live routes (`/`, `/empresas`, `/consola`, `/bienvenida`, `/recomendar`, `/admin`, `/llamada`, `/historial`, `/persona`, `/perfil`, `/avisos`) and verify `401` on protected unauthenticated API endpoints (`/api/console/webhook-test`).
