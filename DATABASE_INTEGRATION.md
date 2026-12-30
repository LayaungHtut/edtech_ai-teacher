# Database Integration & Canonical Contract Dependency (`edtech_ai_teacher`)

## 1. Governance & Ownership Rule

- **Canonical Owner**: `D:\Education_AI\edtech_ai_admin` owns the single canonical Neon PostgreSQL database schema and all production Drizzle migrations.
- **Teacher App Role**: `edtech_ai_teacher` connects to the same Neon PostgreSQL database via `@neondatabase/serverless` + `drizzle-orm/neon-http` and defines **compatible local Drizzle table definitions only for tables it reads or writes**.
- **Prohibited Actions**:
  - Do **not** invent conflicting table, column, enum, or constraint names.
  - Do **not** run independent production migrations (`db:push` / `db:migrate`) against the shared database from this repository.
  - Do **not** create a second database or alter shared tables without Admin contract approval.

---

## 2. Missing Dependency Audit (Current Blocker)

An inspection of `D:\Education_AI\edtech_ai_admin` was performed prior to writing any database schema or auth code in `edtech_ai_teacher`:

| Inspected Artifact in `edtech_ai_admin` | Observed State |
| --- | --- |
| `src/lib/server/db/schema.ts` | Default `sv create` starter only (`task` table: `id`, `title`, `priority`). No platform tables defined. |
| `package.json` | Default `sv create` starter dependencies only. |
| `README.md` | Default `sv create` starter README. |
| `DATABASE_SCHEMA.md` / `DATABASE_INTEGRATION.md` | Not found. |
| `API_CONTRACTS.md` / `BUSINESS_RULES.md` | Not found. |

### Action Taken

Per the Master Development Prompt (Section 4):
> *"If the canonical contract is unavailable, document the missing dependency and stop short of inventing a competing schema."*

Accordingly, `src/lib/server/db/schema.ts` in `edtech_ai_teacher` has **not** been populated with speculative tables. All Phase 2+ database and authentication implementation is paused until the Admin canonical contracts are published.

---

## 3. Required Canonical Contracts to Unblock Phase 2

Before `edtech_ai_teacher` creates its compatible local Drizzle definitions, `edtech_ai_admin` must publish the exact table names, column names, PostgreSQL types, enum values, foreign keys, indexes, and rules for the following **11 shared domains** plus **5 behavioral contracts**:

### A. Shared Database Domains

1. **Users, Roles, Sessions & Institutions**
   - `institutions`, `users`, `roles` / `user_roles`, `sessions` (token hash format, expiration, revocation, active institution/role context), `teacher_profiles`, `student_profiles`.
2. **Curriculum Hierarchy & Concept Graph**
   - `curricula`, `subjects`, `academic_levels`, `chapters`, `topics`, `concepts`, `learning_objectives`.
   - `concept_relationships` with canonical enum values: `PARENT_CHILD`, `PREREQUISITE`, `RELATED_CONCEPT`, `BUILDS_UPON`, `COMMON_CONFUSION`.
   - Curriculum change proposals table (`curriculum_proposals` or equivalent) and permission flags.
3. **Five-Mode Teaching Content**
   - `teaching_materials` / `concept_teaching_modes` covering modes (`VISUALS`, `REAL_LIFE_EXAMPLES`, `STEP_BY_STEP`, `DERIVATION`, `EXAMPLE_PROBLEMS`), provenance (`CENTRAL_APPROVED` vs `TEACHER_CREATED`), Cloudinary asset metadata, classroom/student assignments, and mode recommendation overrides.
4. **Classrooms, Enrollments, Groups & Adjustable Friction Settings**
   - `classrooms` (name, description, subject, academic level, assigned curriculum, teacher/owner, academic period, enrollment status, invite code, archived flag).
   - `classroom_enrollments`, `enrollment_requests`, `classroom_groups`, `classroom_group_members`.
   - `platform_settings` (defaults + non-overridable lock flags), `classroom_settings`, `student_setting_overrides` (duration, question count, difficulty, hint availability & max level `1|2|3`, practice modes, retention intervals, AI tutor availability).
5. **Assessments, Questions, Assignments, Attempts & Responses**
   - `assessments` (types: MCQ, diagnostic, topic quiz, timed, practice, retention; status: draft, scheduled, published, closed, archived; availability window & deadline; attempt rules).
   - `questions` (stem, options, correct answer, explanation, difficulty, curriculum/subject/chapter/topic/concept, learning objective, AI-draft provenance & teacher-approval status).
   - `question_distractor_misconceptions` (candidate misconception mappings).
   - `assessment_assignments`, `assessment_attempts`, `assessment_responses` (selected answer, primary/secondary error classification, confidence level, time spent, hint level used).
6. **Misconception Tags**
   - `misconception_tags` linked to concepts/topics and canonical taxonomy codes.
7. **Mastery, Mistakes & Mistake Resolution**
   - `student_concept_mastery` (mastery score/state separate from time-pressure flags and retention).
   - `student_mistakes` (status enum: `Active`, `Improving`, `Awaiting verification`, `Resolved`, `Needs review again`; frequency, last occurrence, primary/secondary error category, prerequisite hypothesis links, supporting evidence references).
8. **Practice Sessions, Targeted Problem Sets & Hints**
   - `practice_sessions` (modes: `Explain to AI`, `Derivation`, `Unseen quizzes`, `Teach Back`), `hint_usages` (level 1/2/3), `targeted_problem_sets`, `targeted_problem_set_items`, `targeted_problem_set_assignments`.
9. **Retention & Spaced Repetition**
   - `retention_schedules` / `retention_reviews` (next review timestamp, overdue state, interval/ease/stability fields per shared spaced-repetition contract, review outcomes, decay metrics).
10. **Interventions**
    - `interventions` / `intervention_signals` (indicator type, evidence payload, status, teacher notes, linked practice assignments, follow-up schedule, outcome tracking).
11. **Notifications & Learning History Events**
    - `notifications` (recipient, category, classroom/entity deep-link, read/unread state, timestamps).
    - `learning_history_events` (or canonical query view across assessments, mistakes, diagnoses, teaching modes, practice, hints, reevaluations, mastery updates, and retention checks).

### B. Required Shared Behavioral Contracts

1. **Authentication & Session Contract**: Password hashing algorithm/parameters (e.g., Argon2id / Scrypt), session token generation & hashing method, cookie name & attributes, session TTL & sliding renewal rules, and role/permission matrix.
2. **Learning-Engine Rules Contract**: Exact state-transition criteria for Mistake statuses (`Active → Improving → Awaiting verification → Resolved / Needs review again`), unseen-question counts, hint-restriction thresholds, and confidence/distractor weighting.
3. **Spaced-Repetition Contract**: Exact retention scheduling formula, memory decay curve calculation, and overdue/at-risk thresholds.
4. **Notification Event Contract**: Exact event types, payload shapes, and read/dismissal semantics shared across Admin, Teacher, and Student apps.
5. **AI Provider Policy Contract**: Approved models/providers for OpenRouter and Groq, prompt/audit logging requirements, and verified API specification for UnoRouter (if enabled).

---

## 4. Connection & Local Development Setup (Once Unblocked)

- Database driver: `@neondatabase/serverless` (`neon(DATABASE_URL)`) with `drizzle-orm/neon-http` in `src/lib/server/db/index.ts`.
- Environment variable: `DATABASE_URL` (server-only via `$env/dynamic/private` or `$app/env/private` per SvelteKit 3 config).
- Verification: Once canonical Drizzle table definitions are mirrored in `src/lib/server/db/schema.ts`, integration tests will validate column compatibility against a staging/dev branch of the canonical Neon database without running migrations from this app.
