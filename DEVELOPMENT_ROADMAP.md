# Development Roadmap — Teacher Application (`edtech_ai_teacher`)

This roadmap follows the 9-phase delivery plan from the Master Development Prompt while enforcing strict compliance with canonical platform contracts owned by `edtech_ai_admin`.

---

## Current Gate Status

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| **Phase 0** | Inspection, Documentation & Dependency Audit | **Completed** | Inspected `edtech_ai_teacher` and `edtech_ai_admin`; created all 9 architectural & contract docs; identified missing Admin canonical contracts. |
| **Phase 1** | Foundation & Design System | **Ready to Start** | Install `zod`, `echarts`, `cytoscape`, `lucide-svelte`; configure Inter & JetBrains Mono, Tailwind v4 design tokens (`#4F46E5`, `#16A34A`, `#F59E0B`, `#DC2626`, `#F8F9FB`), accessible UI primitives, and responsive shell. |
| **Phase 2** | Auth & Shared Database Integration | **Blocked on Admin Contracts** | Requires canonical Neon PostgreSQL schema, DB-backed session/password contract, and role/permission matrix from `edtech_ai_admin`. |
| **Phase 3** | Teacher Dashboard & Classroom Management | **Blocked on Phase 2** | Live Neon queries, ECharts dashboard widgets, classroom CRUD, enrollments, groups, classroom switcher, and adjustable friction settings. |
| **Phase 4** | Curriculum, Concept Map & Five Teaching Modes | **Blocked on Phase 2** | Hierarchy navigator, progressive Cytoscape.js graph, concept mastery overlays, 5 teaching modes, Cloudinary signed uploads, and curriculum proposals. |
| **Phase 5** | Assessment Management | **Blocked on Phase 2** | Full assessment lifecycle, question editor with distractor-misconception mappings, scheduling/publishing, submission review, and server-side access validation. |
| **Phase 6** | Student Analytics & Mistakes Maps | **Blocked on Phase 2 + Learning Engine Contract** | Student performance profiles, 4 error classifications, confidence display, Individual & Class Mistakes Maps, and chronological Learning History. |
| **Phase 7** | Memory Decay, Retention, Targeted Problem Sets & Interventions | **Blocked on Phase 2 + Spaced Repetition Contract** | Memory Decay Chart (ECharts), Mastery vs. Retention views, targeted problem set builder, non-judgmental intervention workflow, and shared notifications inbox. |
| **Phase 8** | AI-Assisted Question Generation | **Blocked on Phase 5 + AI Policy Contract** | Server-side OpenRouter & Groq adapters (UnoRouter only after API verification), Zod draft validation, preview/edit/approve workflow (zero auto-publish), and failure-resilience tests. |
| **Phase 9** | Integration, Security Audit, Testing & Deployment | **Blocked on Phases 1–8** | Full Vitest + Playwright suite (auth, RBAC, IDOR, assessments, analytics, mistakes, retention, AI failure modes), `npm run check`, `npm run lint`, and `npm run build`. |

---

## Unblocking Checklist (Required from `edtech_ai_admin`)

To unlock **Phase 2+** without inventing a competing schema or conflicting domain formulas, the following canonical artifacts must be published in `D:\Education_AI\edtech_ai_admin`:

1. **Canonical Drizzle Schema & Migrations** covering all 11 shared domains listed in [DATABASE_INTEGRATION.md](./DATABASE_INTEGRATION.md).
2. **Shared Authentication & Session Contract** (password hashing spec, session table structure, token hashing, cookie spec, role/permission rules).
3. **Shared Learning-Engine Rules** (mistake status transitions, resolution evidence thresholds, distractor/confidence handling).
4. **Shared Spaced-Repetition Rules** (retention scheduling formula, memory decay curve, overdue/at-risk definitions).
5. **Shared Notification & Settings Precedence Contracts** (notification event types, platform setting keys, non-overridable lock flags).
6. **Environment & Provider Configuration** (Neon staging/dev `DATABASE_URL`, Cloudinary credentials, OpenRouter/Groq keys, and verified UnoRouter API docs if desired).

---

## Definition of Done

The Teacher Application is **not** complete until:
- Every module operates against the real shared Neon PostgreSQL database (no hardcoded metrics or static prototypes).
- All server routes and actions enforce authentication, role checks, classroom ownership, and anti-IDOR guards.
- Automated Vitest and Playwright tests verify auth, permissions, IDOR resistance, assessments, analytics, Mistakes Maps, Memory Decay, and AI provider failure handling.
- `npm run check`, `npm run lint`, `npm run test`, and `npm run build` all pass cleanly.
