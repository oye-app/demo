---
name: oye-b2b-pilot-packager
description: Generates tailored executive pilot proposals, ROI unit-economic breakdowns, HL7 FHIR R4 integration specs, and buyer objection scripts for health insurers, telecare operators, municipalities, and NGOs. Use when preparing commercial pitches or enterprise demos in /empresas or /consola.
---

# OYE B2B Pilot Packager

Build an accurate, buyer-specific enterprise dossier grounded strictly in verified OYE code and unit economics.

## Workflow

1. **Identify Buyer Segment & Cohort Size**
   - Map prospect against `company/06-comercial-b2b-alianzas/GTM-B2B-PLAYBOOK.md` and `ENTERPRISE_PRESETS` in `src/lib/enterprise-demo.ts`: Insurer, Telecare Operator, Municipality, or NGO Network.
2. **Compute Parametric Unit Economics**
   - Reference `simulateEnterpriseCohort` (`Opt B 8.50 EUR/mo` < 2,500 seniors vs `Opt C 4.55 EUR/mo` >= 2,500 seniors; baseline comparison vs `24.90 EUR` telecare, `92.00 EUR` continuous audio, or `42.00 EUR` human call-center).
   - Explicitly label simulator estimates as parametric planning models (`[MODELO]`), never historical revenue.
3. **Attach Technical & Security Proof**
   - Include live endpoint proofs: `analyze-call` (GPT-4o + verified quotes + negation guard), `mid-call-alert` (`<300 ms`), `inbound-call-context` (24/7 Caller ID), `sla-watchdog` (`22:00-07:59 Madrid` Quiet Hours), HL7 FHIR R4 (`LOINC 106418-7`, `48545-8`), and `HMAC-SHA256` webhooks with anti-SSRF guard.
4. **Deliver Ready-to-Send Kit**
   - Output: (a) 1-page Executive Summary, (b) 12-minute `/empresas` + `/consola` Live Demo Script, (c) 30-day 4-Week Pilot Plan, (d) Top 5 Buyer Objections & Verified Answers.
