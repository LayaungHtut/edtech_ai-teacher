# Business Rules — Teacher Application (`edtech_ai_teacher`)

This document codifies the domain, pedagogical, authorization, and governance rules enforced by the Teacher Application against the canonical `edtech_ai_admin` Neon PostgreSQL contract.

---

## 0. Admin vs. Teacher Ownership Boundary

- **Admin (`edtech_ai_admin`)**: Owns schools/institutions, user accounts, roles, classes (`classrooms` with grade + subject), teacher/student assignments (`classroom_memberships`), platform policies, and global curriculum/model governance.
- **Teacher (`edtech_ai_teacher`)**: Sole owner of uploading and managing lecture documents/textbook PDFs/DOCX/TXT, 5-stage learning content (`teaching_materials`), assessments (`assessments`, Foundation & Maze `chapter_assessment_configs`), and operating the Mathematical Reasoning Classification Workbench—strictly scoped to classes actively assigned to them by Admin.
- **Student (`edtech_ai_student`)**: Consumer of Teacher-published lectures, Foundation tests, Maze assessments, and approved reasoning models.

---

## 1. Role & Ownership Authorization Rules

1. **Admin-Assigned Classes Only**: Teachers do **not** self-create classrooms (`canCreateClassrooms = false`; `POST /classrooms?/create` returns `403`). Teachers operate strictly inside classrooms where they hold an active `lead_teacher` or `co_teacher` row in `classroom_memberships`.
2. **Server-Side Enforcement**: Every `+page.server.ts`, form action, and `+server.ts` endpoint re-verifies session validity (`sessions.token_hash`, `app_scope = 'teacher'`), role permissions, and classroom/resource ownership via `requireTeacher`, `requireClassroomOwner`, `requireStudentAccess`, and `requireAssessmentOwner`. Client-side UI hiding is never a security boundary.
3. **Anti-IDOR**: Supplying another teacher's `classroomId`, an unrelated `studentId`, or an unauthorized `assessmentId` in URL parameters or request payloads is rejected server-side (`403`/`404`).
4. **Content & Reasoning Model Governance**: Teachers author, edit, publish, unpublish, and delete their own classroom-scoped 5-stage lecture materials and chapter/topic/concept structure for their assigned classes' subjects. Classroom-scoped reasoning model proposals may be reviewed within teacher scope; global/shared reasoning model proposals (`scope = 'global'`) are submitted as `pending` for Admin approval and never mutate approved models directly from AI output.

## 2. Adjustable Friction & Settings Precedence

Settings govern assessment duration, question count, difficulty, hint availability & max hint level, practice modes, retention intervals, and AI tutor availability.

- **Precedence Order**: `Platform Policy Restrictions (Non-Overridable) > Individual Student Override > Classroom Default > Platform Default`.
- **Hard Ceilings**: Platform restrictions set by Admin cannot be loosened or bypassed by classroom defaults or student overrides.
- **UI Transparency**: Every setting must display its source badge (`Platform Default`, `Classroom Default`, or `Student Override`) and whether it is `Inherited`, `Customized`, or `Locked by Platform`.
- **Hint Levels**:
  1. `Minimum hint`
  2. `Partial solution`
  3. `Full solution`
- **Practice Modes**: `Explain to AI`, `Derivation`, `Unseen quizzes`, `Teach Back`.
- **[Canonical Contract Required]**: Exact setting keys, valid ranges, and lock-flag schema from `edtech_ai_admin`.

## 3. Five Teaching Modes & Content Provenance

Every concept supports five modes: `Visuals`, `Real-life examples`, `Step-by-step procedures`, `Derivation`, and `Example problems`.

1. **Provenance Labeling**: Central Admin-approved content and teacher-created content must always be visually and structurally distinguished.
2. **Teacher Overrides**: Learning-engine mode recommendations may be overridden by teachers where institutional policy allows, with the override logged for learning history transparency.

## 4. Assessment & AI Question Generation Rules

1. **Human-in-the-Loop Mandatory**: AI-generated questions (via OpenRouter, Groq, or verified UnoRouter) are **never** auto-published or auto-assigned.
2. **Approval Gate**: Every AI draft must pass through `Generate → Preview → Verify → Edit → Review Answers/Explanations/Misconception Mappings → Explicit Teacher Approval → Publish/Assign`.
3. **Distractors as Evidence, Not Proof**: A student selecting a distractor mapped to a misconception tag is **evidence** contributing to diagnosis, never standalone proof of that misconception.
4. **Server-Side Delivery Validation**: Assessment availability windows, deadlines, assignment targets, and attempt permissions are validated exclusively on the server.

## 5. Error Classification & Confidence Rules

1. **Four Error Classifications**:
   - `Conceptual gap`
   - `Misunderstanding of question`
   - `Minor mistake`
   - `Ran out of time`
2. **Primary + Secondary**: Responses may carry a primary error classification and an optional secondary classification.
3. **Time Pressure Isolation**: `Ran out of time` must be kept analytically separate from conceptual mastery so speed pressure does not falsely downgrade conceptual understanding.
4. **Confidence Signals**: When captured (`Guessing`, `Somewhat sure`, `Sure`), confidence is contextual evidence only—never standalone mastery proof.

## 6. Mistakes Map & Resolution Rules

1. **Evidence-Based Diagnosis**: Prerequisite links (e.g., quadratic-equation errors linked to factorization) must display supporting evidence and frame uncertain links as hypotheses ("possible prerequisite gap"), not proven fact.
2. **Mistake Status Lifecycle**: `Active`, `Improving`, `Awaiting verification`, `Resolved`, `Needs review again`.
3. **Resolution Criteria**: A mistake cannot be marked `Resolved` without sufficient evidence, including:
   - Independent unseen questions
   - Appropriate hint restrictions (not solved with full-solution hints)
   - A later retention check confirming durability
4. **[Canonical Contract Required]**: Exact threshold counts, hint-level cutoffs, and state-transition formulas from the shared learning-engine specification.

## 7. Mastery vs. Retention & Spaced Repetition

1. **Explicit Distinction**:
   - **Mastery**: What a student can demonstrate right now.
   - **Retention**: Whether the student can still demonstrate it after time has passed.
2. **No Competing Scheduling Formula**: Retention intervals, decay curves, and overdue thresholds must come exclusively from the shared spaced-repetition contract. **[Canonical Contract Required]**.

## 8. Interventions & Privacy-Aware Analytics

1. **Non-Judgmental Framing**: Indicators (repeated conceptual errors, persistent prerequisite gaps, failed assessments, low retention, excessive hint dependency, inactivity, sudden decline) are presented strictly as **review signals for educator support**, never as labels or judgments about student ability.
2. **Auditability**: Teacher notes, assigned practice, scheduled follow-ups, review marks, and outcome tracking are persisted with timestamps and actor IDs.
3. **Privacy-Aware Aggregation**: Class-wide views aggregate safely and expose student-level drill-down only to authorized teachers for their enrolled students.
