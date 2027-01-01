# Development Roadmap — Teacher Application (`edtech_ai_teacher`)

This roadmap tracks delivery of `edtech_ai_teacher` against Admin's canonical Neon PostgreSQL contracts.

---

## Delivery Status

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| **Phase 0** | Inspection, Documentation & Dependency Audit | **Completed** | Project docs, boundaries, and canonical contract alignment established. |
| **Phase 1** | Foundation & Design System | **Completed** | Inter + JetBrains Mono, Tailwind v4 tokens (`#4F46E5`, `#16A34A`, `#F59E0B`, `#DC2626`, `#F8F9FB`), responsive sidebar + mobile bottom navbar, ECharts & Cytoscape wrappers. |
| **Phase 2** | Auth & Shared Database Integration | **Completed** | Synchronized 1:1 with Admin canonical schema (`identity`, `academic`, `classroom`, `content`, `assessment`, `learning`, `platform`, `reasoning`), 6-part `scrypt`, DB-backed `sessions`, and anti-IDOR guards. |
| **Phase 3** | Teacher Dashboard & Classroom Management | **Completed** | Live Neon KPIs, ECharts, classroom CRUD, roster, groups, and per-student adjustable friction overrides. |
| **Phase 4** | Curriculum, Concept Map & Five Teaching Modes | **Completed** | Cascading hierarchy explorer, progressive Cytoscape.js map with mastery overlay, 5 teaching modes, and Cloudinary signed uploads. |
| **Phase 5** | Assessment Management & Bulk MCQ Upload | **Completed** | Full lifecycle, CSV/JSON bulk MCQ upload aligned with Student's `scoreAnswers()`, auto-open assignments on publish, and diagnostic submission review. |
| **Phase 6** | Student Analytics & Mistakes Maps | **Completed** | Student profiles, Individual & Class Mistakes Maps, prerequisite weakness aggregation, and learning history timelines. |
| **Phase 7** | Retention, Targeted Problem Sets & Interventions | **Completed** | Memory Decay Chart, targeted problem set cloning, non-judgmental intervention workflow, and shared notifications inbox. |
| **Phase 8** | AI Question Generation & Chapter Reasoning Workbench | **Completed** | OpenRouter/Groq draft generation with mandatory teacher approval; durable Neon-backed Chapter Workbench (`reasoning_*`, `source_documents`, `source_locators`, `assessment_question_revisions`, `chapter_assessment_configs`). |
| **Phase 9** | Integration, Security Audit, Testing & Deployment | **In Progress** | Unit/security tests written (`auth`, `settings`, `question-gen`, `cloudinary`, `rate-limit`, `mcq-upload`, `workbench`); run local `npm run check`, `npm run lint`, `npm run test:unit -- --run`, and `npm run build` + Playwright E2E against staging. |

---

## Verification Command

```powershell
npm run check; npm run lint; npm run test:unit -- --run; npm run build
```
