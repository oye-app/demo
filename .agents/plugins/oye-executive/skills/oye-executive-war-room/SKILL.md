---
name: oye-executive-war-room
description: Orchestrates OYE's 8 department heads (oye-*) alongside ECC specialists (planner, tdd-guide, security-reviewer, database-reviewer, react-reviewer, a11y-architect) for end-to-end strategic, engineering, security, and commercial execution. Use for high-stakes cross-functional sprints or launch preparation.
---

# OYE Executive War Room

Use this skill when executing multi-department upgrades, pre-market hardening, or major commercial releases for OYE.

## Execution Protocol

1. **Read Corporate Baseline First**
   - Read `AGENTS.md`, `company/README.md`, and the target department doc under `company/01..08/`.
   - Recall prior architectural decisions from `ecc_ecc-memory` if available.

2. **Parallel Discovery & Risk Audit**
   - Invoke `oye-ciso-compliance`, `oye-cto-architect`, `oye-clinical-director`, and `oye-cfo-economics` in parallel (read-only) before proposing code or schema mutations.
   - Surface all P0 security, RGPD Art. 9, unit-margin, or senior-safety blockers upfront.

3. **Test-First Implementation Plan (`@planner` + `@tdd-guide`)**
   - Break work into small, verifiable milestones preserving desktop/mobile auto-detection (`useDeviceMode`) and zero duplication.
   - Write failing tests (`RED`), implement minimal clean fix (`GREEN`), and simplify (`@code-simplifier`).

4. **Multi-Lens Review & Release Gate**
   - Validate touched UI with `@react-reviewer` + `@a11y-architect`; API/DB with `@security-reviewer` + `@database-reviewer`; clinical flows with `@healthcare-reviewer`.
   - Run `oye-release-gate` checks (`tsc`, `build`, `vitest`, Vercel live check) before reporting completion, and persist key outcomes to `ecc_ecc-memory`.
