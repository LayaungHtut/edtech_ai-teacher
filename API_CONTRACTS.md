# API & Server Action Contracts — Teacher Application (`edtech_ai_teacher`)

All backend operations live inside SvelteKit (`+page.server.ts` loads/actions and `src/routes/api/**/+server.ts`). Every endpoint enforces:
1. Database-backed session validation (`event.locals.session` / `event.locals.user`).
2. Teacher role and resource ownership checks (`requireTeacher`, `requireClassroomOwner`, `requireStudentAccess`).
3. Zod schema validation on params, query strings, and request bodies.
4. Safe normalized JSON error responses (`{ error: { code, message, fieldErrors? } }`).

> **Note**: Exact database field mappings and enum literals will be finalized once `edtech_ai_admin` publishes the canonical schema and auth contracts (see [DATABASE_INTEGRATION.md](./DATABASE_INTEGRATION.md)).

---

## 1. Authentication Routes

| Route | Method / Action | Purpose | Security Controls |
| --- | --- | --- | --- |
| `/(auth)/login` | `POST ?/login` | Validate credentials against shared password/user contract; create DB session; set `HttpOnly`/`Secure`/`SameSite=Lax` cookie | Rate-limited by IP + identifier; generic invalid-credential message |
| `/(auth)/logout` | `POST ?/logout` | Revoke current DB session record and clear cookie | CSRF-protected POST only |

## 2. Dashboard & Analytics API

| Endpoint | Method | Query / Body (Zod) | Response |
| --- | --- | --- | --- |
| `/api/dashboard/metrics` | `GET` | `classroomId?`, `subjectId?`, `curriculumId?`, `from?`, `to?` | KPI counts, ECharts series (performance, mastery, difficulty, activity, retention, error trends), top misconceptions, overdue reviews |
| `/api/classrooms/[classroomId]/mistakes-map` | `GET` | `subjectId?`, `chapterId?`, `topicId?`, `conceptId?`, `from?`, `to?` | Privacy-aware aggregated concept failure rates, misconception tags, prerequisite weaknesses, trends |
| `/api/classrooms/[classroomId]/retention` | `GET` | `status?`, `conceptId?` | Memory Decay Chart dataset, upcoming/overdue review counts, at-risk concepts |
| `/api/students/[studentId]/mistakes-map` | `GET` | `status?`, `conceptId?` | Active mistakes, prerequisite hypotheses + evidence, frequencies, resolution progress |
| `/api/students/[studentId]/history` | `GET` | `cursor?`, `limit?`, `eventType?` | Chronological learning timeline with expandable evidence payloads |

## 3. Classroom Management & Settings

| Route / Endpoint | Method / Action | Purpose |
| --- | --- | --- |
| `/classrooms` | `POST ?/create` | Create classroom (if role/institution permits) |
| `/classrooms/[classroomId]` | `POST ?/update`, `?/archive` | Edit metadata or archive classroom |
| `/classrooms/[classroomId]/students` | `POST ?/invite`, `?/add`, `?/remove`, `?/approveRequest`, `?/rejectRequest` | Manage roster and enrollment requests |
| `/classrooms/[classroomId]/groups` | `POST ?/createGroup`, `?/updateGroup`, `?/deleteGroup` | Manage classroom student groups |
| `/classrooms/[classroomId]/settings` | `POST ?/updateClassroomSettings`, `?/upsertStudentOverride`, `?/resetStudentOverride` | Configure adjustable friction; server rejects overrides violating locked platform ceilings |

## 4. Curriculum, Concept Map & Five Teaching Modes

| Endpoint / Route | Method / Action | Purpose |
| --- | --- | --- |
| `/api/curriculum/tree` | `GET` | Lazy-load `Curriculum → Subject → Academic Level → Chapter → Topic → Concept` nodes |
| `/api/curriculum/graph` | `GET` | Progressive Cytoscape.js neighborhood query (`conceptId`, `depth=1..2`, `classroomId?`, `studentId?`) returning nodes, typed edges, and optional mastery overlay |
| `/curriculum/concepts/[conceptId]` | `POST ?/proposeChange` | Submit a curriculum change proposal (if permitted; never auto-publishes) |
| `/curriculum/concepts/[conceptId]/modes` | `POST ?/createMaterial`, `?/updateMaterial`, `?/assignMode`, `?/overrideRecommendation` | Manage teacher-owned five-mode content and mode assignments |

## 5. Assessments & Targeted Problem Sets

| Route / Endpoint | Method / Action | Purpose |
| --- | --- | --- |
| `/assessments` | `POST ?/create`, `?/duplicate`, `?/archive` | Create, clone, or archive assessment |
| `/assessments/[assessmentId]` | `POST ?/update`, `?/addQuestion`, `?/updateQuestion`, `?/deleteQuestion`, `?/schedule`, `?/publish`, `?/close`, `?/assign` | Full assessment lifecycle with server-side window, deadline, and approval validation |
| `/assessments/[assessmentId]/submissions` | `GET` / `POST ?/review` | Inspect student attempts, error classifications, confidence, and misconception evidence |
| `/problem-sets` | `POST ?/create`, `?/update`, `?/assign`, `?/delete` | Build and assign targeted problem sets from mistakes/retention signals |

## 6. Interventions & Notifications

| Route / Endpoint | Method / Action | Purpose |
| --- | --- | --- |
| `/interventions` | `POST ?/addNote`, `?/assignPractice`, `?/scheduleFollowUp`, `?/markReviewed`, `?/recordOutcome` | Manage teacher actions on review signals |
| `/api/notifications` | `GET`, `PATCH` | Fetch unread/filtered notifications and mark read/unread per shared notification contract |

## 7. External Provider Contracts (Server-Only)

### A. AI Question Generation (`/api/ai/generate-questions`)
- **Method**: `POST` (Teacher-authenticated, rate-limited)
- **Request (Zod)**:
  - `assessmentId`, `curriculumId`, `subjectId`, `chapterId`, `topicId`, `conceptId`
  - `difficulty`, `questionType`, `count` (bounded, e.g. `1..10`), `learningObjective`, `misconceptionFocus?`
  - `provider`: `'openrouter' | 'groq'` (`'unorouter'` disabled until its actual API contract is verified)
- **Provider Verification Status**:
  - **OpenRouter**: OpenAI-compatible Chat Completions (`POST https://openrouter.ai/api/v1/chat/completions`, `Authorization: Bearer <OPENROUTER_API_KEY>`, structured JSON output).
  - **Groq**: OpenAI-compatible Chat Completions (`POST https://api.groq.com/openai/v1/chat/completions`, `Authorization: Bearer <GROQ_API_KEY>`, structured JSON output).
  - **UnoRouter**: **UNVERIFIED — NOT ENABLED**. Must not be integrated until official base URL, authentication header, model IDs, and response schema are verified.
- **Output Guarantee**: Strictly validated with Zod and persisted only as unapproved `DRAFT` questions (`approved = false`). Provider timeouts, 429s, or malformed outputs return a clean retryable error without crashing the workflow.

### B. Cloudinary Signed Media Uploads (`/api/media/sign`)
- **Method**: `POST` (Teacher-authenticated, rate-limited)
- **Request (Zod)**: `conceptId` or `materialId`, `resourceType` (`image | video | raw`), `mimeType`, `fileSizeBytes`
- **Response**: `{ cloudName, apiKey, timestamp, folder, signature, publicIdPrefix }`
- **Security**: `CLOUDINARY_API_SECRET` never leaves `$lib/server/media/cloudinary.ts`. File type and size allowlists are enforced both at signature time and when saving the resulting media URL.
