# EdTech AI — Teacher Application (`edtech_ai_teacher`)

Independent SvelteKit web application for teachers on the **Curriculum-Based AI Learning Platform**.

## Purpose

The Teacher Application enables educators to manage classrooms, explore curriculum concept maps, curate and assign five-mode teaching content, configure adjustable learning friction, author and approve AI-assisted assessments, diagnose individual and class-wide misconceptions, monitor memory decay and retention, assign targeted problem sets, and act on non-judgmental intervention signals.

Core platform learning cycle:
`Concept Map → Evaluation → Error Diagnosis → Adaptive Practice → Feedback Loop → Reevaluation → Retention Monitoring`

## Project Independence

This repository (`D:\Education_AI\edtech_ai_teacher`) is an **independent SvelteKit project**, not a monorepo.

- Sibling applications (`edtech_ai_admin`, `edtech_ai_student`) are deployed and maintained independently.
- Do **not** import sibling code, modify sibling folders, create a separate database, or run conflicting production migrations.
- The **Admin Application** (`edtech_ai_admin`) owns the canonical Neon PostgreSQL schema, Drizzle migrations, shared authentication contract, learning-engine rules, and spaced-repetition rules.

## Tech Stack

- **Framework**: SvelteKit 3 + Svelte 5 (Runes mode) + TypeScript
- **Styling**: Tailwind CSS v4 (`@tailwindcss/forms`, `@tailwindcss/typography`)
- **Database**: Neon PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM (compatible local table definitions only — no competing schema)
- **Validation**: Zod (to be installed in Phase 1)
- **Visualizations**: Cytoscape.js (interactive concept maps), Apache ECharts (analytics & memory decay charts)
- **Media**: Cloudinary (signed server-side uploads)
- **AI Providers**: OpenRouter and Groq (UnoRouter only after verifying its actual API contract)
- **Testing**: Vitest (unit & component) + Playwright (E2E)

## Documentation Index

| Document | Description |
| --- | --- |
| [AGENTS.md](./AGENTS.md) | AI agent rules, project boundaries, and Svelte MCP workflow |
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Product vision, learning cycle, roles, and scope |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | SvelteKit architecture, security model, charts, graphs, and AI/media flows |
| [TEACHER_MODULES.md](./TEACHER_MODULES.md) | Functional specification of all teacher workspace modules |
| [DATABASE_INTEGRATION.md](./DATABASE_INTEGRATION.md) | Shared database contract status, required domains, and **current blocker** |
| [API_CONTRACTS.md](./API_CONTRACTS.md) | SvelteKit server routes, form actions, Zod boundaries, and external provider contracts |
| [BUSINESS_RULES.md](./BUSINESS_RULES.md) | Pedagogical, authorization, settings precedence, and learning-engine rules |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phased implementation plan and unblocking checklist |

## Current Status

`edtech_ai_teacher` is wired 1:1 to the canonical Neon PostgreSQL schema published by `edtech_ai_admin` (`identity`, `academic`, `classroom`, `content`, `assessment`, `learning`, `platform`, and `reasoning` domains, including `chapter_assessment_configs`, `source_documents`, `source_locators`, `assessment_question_revisions`, and the durable Reasoning Classification Workbench tables).

> **Migration Policy**: Do **not** run `npm run db:push` or `npm run db:migrate` against the shared production Neon database from this repository. Schema ownership and production migrations belong exclusively to `edtech_ai_admin`.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start development server
npm run check        # Run svelte-kit sync + svelte-check
npm run lint         # Run Prettier check + ESLint
npm run format       # Format with Prettier
npm run test:unit    # Run Vitest unit/component tests
npm run test:e2e     # Run Playwright E2E tests
npm run build        # Build for production
```

> **Migration Policy**: Do **not** run `npm run db:push` or `npm run db:migrate` against the shared production Neon database from this repository. Schema ownership and production migrations belong exclusively to `edtech_ai_admin`.
"# edtech_ai-teacher" 
