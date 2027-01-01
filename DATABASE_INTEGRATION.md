# Database Integration & Canonical Contract Alignment (`edtech_ai_teacher`)

## 1. Governance & Ownership Rule

- **Canonical Owner**: `D:\Education_AI\edtech_ai_admin` owns the single canonical Neon PostgreSQL database schema and all production Drizzle migrations.
- **Teacher App Role**: `edtech_ai_teacher` connects to the same Neon PostgreSQL database via `@neondatabase/serverless` + `drizzle-orm/neon-http` (`src/lib/server/db/index.ts`) and mirrors compatible local Drizzle table definitions in `src/lib/server/db/schema.ts` **only** for tables it reads or writes.
- **Prohibited Actions**:
  - Do **not** invent conflicting table, column, enum, or constraint names.
  - Do **not** run independent production migrations (`db:push` / `db:migrate`) against the shared database from this repository.
  - Do **not** create a second database or alter shared tables without Admin contract approval.

---

## 2. Canonical Contract Synchronization Status

`src/lib/server/db/schema.ts` in `edtech_ai_teacher` is synchronized **1:1** with the canonical schema in `D:\Education_AI\edtech_ai_admin\src\lib\server\db\schema\*`:

| Admin Schema Domain | Mirrored Tables in `edtech_ai_teacher` |
| --- | --- |
| `identity.ts` | `users`, `profiles`, `roles`, `institutions`, `user_roles`, `institution_memberships`, `sessions` (`app_scope = 'teacher'`, 6-part `scrypt$N$r$p$salt$hash`) |
| `academic.ts` | `curricula`, `academic_levels`, `subjects`, `chapters`, `topics`, `concepts`, `concept_relationships`, `learning_objectives` |
| `classroom.ts` | `classrooms`, `classroom_memberships`, `classroom_settings`, `student_settings` |
| `content.ts` | `teaching_materials`, `media_assets`, `misconception_tags`, `concept_misconceptions` |
| `assessment.ts` | `assessments`, `assessment_questions`, `answer_options`, `question_concept_mappings`, `assessment_assignments`, `assessment_attempts`, `student_responses`, `assessment_question_revisions`, `chapter_assessment_configs` |
| `learning.ts` | `mastery_records`, `mistake_records`, `practice_sessions`, `hint_events`, `learning_activity_events`, `retention_schedules`, `retention_attempts`, `intervention_records` |
| `platform.ts` | `platform_settings`, `notifications`, `document_imports`, `import_review_items`, `ai_usage_logs`, `audit_logs`, `source_documents`, `source_locators` |
| `reasoning.ts` | `reasoning_models`, `reasoning_model_versions`, `reasoning_node_revisions`, `reasoning_node_relationships`, `question_classification_reports`, `classification_node_links`, `reasoning_model_proposals`, `classification_recheck_queue` |

---

## 3. Connection & Environment Setup

- **Driver**: `@neondatabase/serverless` (`neon(url)`) with `drizzle-orm/neon-http` in `src/lib/server/db/index.ts`.
- **Environment**: `DATABASE_URL` loaded via SvelteKit's `$app/env/private` (with `process.env.DATABASE_URL` fallback for Vitest Node tests).
- **Schema Sync Rule**: Whenever `edtech_ai_admin` adds or alters canonical tables, update `src/lib/server/db/schema.ts` to match 1:1 after Admin runs migrations.
