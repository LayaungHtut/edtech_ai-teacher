# Student Chapter & Reasoning Workbench Integration Handoff

This document records the integration contract between **Teacher (`D:\Education_AI\edtech_ai_teacher`)** and **Student (`D:\Education_AI\edtech_ai_student`)** for the Chapter Learning Flow (`Grade → Subject → Chapter → Learn → Foundation test → Pass → Maze`) and the Mathematical Classification Workbench.

> **Governance Notice**: `edtech_ai_admin` owns the canonical Neon PostgreSQL schema and migrations. Neither Teacher nor Student has invented competing tables or silently repurposed JSON columns for pending Admin contracts.

---

## 1. What Teachers Can Now Publish (Available Today in Shared Neon DB)

1. **Chapter-Linked 5-Stage Learning Content** (`teaching_materials`):
   - Teachers author and publish chapter-concept materials via `/chapters/[chapterId]` (Tab 2: Learning Content) using the canonical `teaching_mode` enum:
     | Student-Facing Stage | Canonical `teaching_materials.teaching_mode` |
     | --- | --- |
     | 1. Basic concepts & visuals | `visuals` |
     | 2. Derivation (why methods work) | `derivation` |
     | 3. First principle / general procedure (with conditions & limitations) | `step_by_step` |
     | 4. Worked examples | `example_problems` |
     | 5. Real-life examples | `real_life_examples` |
   - Preserves `concept_id`, `source_scope` (`'teacher'` vs `'canonical'`), `classroom_id`, `status` (`'draft' | 'in_review' | 'published'`), and `structured_payload_json.conditionsAndLimitations` / `sourceReference`.
2. **Student-Ready MCQ Assessments & Bulk MCQ Uploads** (`assessments`, `assessment_questions`, `answer_options`, `question_concept_mappings`, `assessment_assignments`):
   - Teachers author manually, bulk-upload CSV/JSON, or review/approve AI-drafted MCQs.
   - Pre-publish validation enforces `edtech_ai_student`'s exact `bank()` & `scoreAnswers()` contract (`question_type = 'mcq_single'`, `status = 'published'`, `>= 2` options, **exactly 1** `is_correct = true` option, positive `points`, `<= 300` questions).
   - Publishing automatically opens an `assessment_assignments` row (`status = 'open'`) scoped to the classroom or selected students; closing sets `assessment_assignments.status = 'closed'`.
3. **Source Document Ingestion & Review Records** (`document_imports`, `import_review_items`):
   - Teachers upload PDF/TXT files validated server-side (extension, MIME, `<= 25 MB`, `%PDF-` magic bytes, SHA-256 checksum) into `document_imports` (`status = 'awaiting_review'`).
   - Raw PDFs are **never** auto-published as student lessons.

---

## 2. Exact Canonical Entities & Fields Student Reads

| Entity | Fields Read by Student | Visibility Filter |
| --- | --- | --- |
| `curricula`, `academic_levels`, `subjects`, `chapters`, `topics`, `concepts` | `id`, `code`, `name`/`title`, `description`, `sort_order`, `status`, `is_active` | `status = 'published'` & enrolled classroom scope |
| `teaching_materials` | `id`, `concept_id`, `teaching_mode`, `title`, `body_markdown`, `source_scope`, `classroom_id`, `status` | `status = 'published'` AND (`source_scope = 'canonical'` OR `classroom_id` in student's active classrooms) |
| `assessments`, `assessment_assignments` | `id`, `title`, `assessment_type`, `time_limit_minutes`, `pass_threshold_pct`, `max_attempts`, `available_from`, `due_at`, `status` | `assessments.status = 'published'` AND `assessment_assignments.status = 'open'` AND classroom/student match |
| `assessment_questions`, `answer_options` | Active attempt: `id`, `prompt_markdown`, option `id`, `label`, `option_markdown` (**NEVER** `is_correct`, `feedback_markdown`, or `solution_markdown`). Post-submit review: feedback & worked solution per release policy. | Only for authorized attempt |

---

## 3. Canonical Admin Contracts Now Wired (Neon PostgreSQL)

`edtech_ai_admin` has published the canonical schema for both the Chapter Foundation/Maze stage mapping and the Reasoning Classification Workbench, and `edtech_ai_teacher` is now wired 1:1 to these Neon PostgreSQL tables:

1. **Chapter-to-Stage Assessment Mapping (`chapter_assessment_configs`, `assessment_question_revisions`)**:
   - Explicitly links each `chapter_id` (and optional `classroom_id`) to `foundation_assessment_id` / `foundation_assessment_version`, `maze_assessment_id` / `maze_assessment_version`, `pass_threshold_pct`, `max_foundation_attempts`, `retry_cooldown_minutes`, `feedback_release_policy`, `foundation_change_policy`, and `publication_status`.
   - Stages are **never** inferred from assessment titles or difficulty.
2. **Durable Reasoning Model & Classification Persistence (`reasoning_models`, `reasoning_model_versions`, `reasoning_node_revisions`, `reasoning_node_relationships`, `question_classification_reports`, `classification_node_links`, `reasoning_model_proposals`, `classification_recheck_queue`, `source_documents`, `source_locators`)**:
   - Teacher loads published models, persists immutable AI classification reports and `classification_node_links`, records human review decisions, submits global proposals as `pending` for Admin approval, and publishes classroom-scoped versions with stale-version conflict checks and `classification_recheck_queue` entries.

---

## 4. Source Visibility & Answer-Key Security Rules

- **Source PDFs (`document_imports`)**: Private to Teachers and Admins. Students must **never** receive raw `document_imports` URLs, internal `import_review_items`, or unapproved teacher drafts.
- **Active Assessment Payloads**: Must strip `answer_options.is_correct`, `answer_options.feedback_markdown`, and `assessment_questions.solution_markdown` until after server-side submission and permitted feedback release (verified by `sanitizeActiveAssessmentForStudent()` in `src/lib/server/workbench/source-upload.ts`).
- **Reasoning Models**: Once Admin publishes canonical reasoning model tables, Students may read **only** `status = 'approved'` global or classroom-published model versions—never `draft`, `proposed`, `rejected`, or teacher-private classification reports, and Students must never have model mutation/approval permissions.

---

## 5. Remaining Student Implementation Work (After Admin Publishes Contracts)

1. Wire `edtech_ai_student` chapter pages to the canonical chapter-to-stage mapping once Admin publishes it.
2. Enforce server-side Maze unlock eligibility (qualifying finalized Foundation pass against canonical threshold & assessment version) on all Maze start/resume/submit routes, including direct URL/API access.
3. Render post-submission feedback (student answer, permitted correct answer, concise error explanation, and authored `solution_markdown`) without exposing keys during active attempts.
4. Render read-only approved Reasoning Model decision explorers inside chapters once Admin publishes canonical reasoning model tables.

---

## 6. Verification Status

- **Verified by code inspection & unit tests written**:
  - 5-stage `teaching_materials` canonical mapping, source PDF magic-byte/SHA-256 validation, bulk MCQ CSV/JSON upload aligned with `edtech_ai_student`'s `scoreAnswers()`, active-payload answer-key stripping, Exercise 5.1 Q1 (`6 × 4 × 3 = 72`) terminal multiplication classification, unknown node ID flagging, provider failure handling, unauthorized global approval rejection, stale proposal version conflict, and direct/dependent/newly-covered recheck queue.
- **Unverified in this environment**:
  - Live `npm run check`, `npm run test:unit -- --run`, `npm run build`, and live OpenRouter/Groq API classification run (terminal execution in this environment returns `Access is denied`; run locally to verify).
  - Live end-to-end Foundation → Pass → Maze gate in Student (blocked on Admin's chapter-stage mapping contract).
