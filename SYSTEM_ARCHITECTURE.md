# System Architecture — Teacher Application (`edtech_ai_teacher`)

## 1. Architectural Pattern

`edtech_ai_teacher` is a full-stack **SvelteKit (Svelte 5 Runes + TypeScript)** application using server-side rendering (SSR), form actions, and server API endpoints (`+server.ts`). There is **no separate backend framework** (no FastAPI/Express).

```text
Browser (Svelte 5 UI, Tailwind v4, ECharts, Cytoscape.js)
   │  SSR Load / Form Actions / JSON API (+server.ts)
   ▼
SvelteKit Server Layer (hooks.server.ts, +page.server.ts, +server.ts)
   ├── Auth & Session Middleware (DB-backed shared session validation)
   ├── Authorization Guards (Role + Classroom Ownership + Student Access)
   ├── Zod Validation & Rate Limiting
   ├── $lib/server/services/* (Domain Logic & Shared Engine Consumers)
   ├── $lib/server/ai/* (OpenRouter, Groq, verified UnoRouter adapter)
   ├── $lib/server/media/* (Cloudinary signed upload signatures)
   └── $lib/server/db/* (Drizzle ORM + @neondatabase/serverless)
           │
           ▼
    Shared Neon PostgreSQL Database (Schema owned by edtech_ai_admin)
```

## 2. Directory Structure (Target)

```text
src/
├── app.d.ts                        # App.Locals (session, user, teacherContext)
├── app.html                        # Inter + JetBrains Mono fonts, metadata
├── hooks.server.ts                 # Session resolution, security headers, request logging
├── lib/
│   ├── components/
│   │   ├── ui/                     # Buttons, Cards, Modals, Badges, Empty/Error/Loading states
│   │   ├── layout/                 # Responsive Sidebar, Classroom Switcher, Topbar
│   │   ├── charts/                 # Apache ECharts wrappers (Mastery, Retention, Trends)
│   │   ├── concept-map/            # Cytoscape.js progressive graph explorer
│   │   ├── assessments/            # Question editor, AI draft review panel, schedule controls
│   │   └── analytics/              # Mistakes Map views, Learning History timeline
│   ├── schemas/                    # Shared Zod validation schemas (client + server safe)
│   ├── types/                      # Domain DTOs and view models
│   └── server/
│       ├── db/
│       │   ├── index.ts            # Neon HTTP + Drizzle client
│       │   └── schema.ts           # Compatible local subset of Admin canonical schema
│       ├── auth/
│       │   ├── session.ts          # DB-backed session lookup, cookie signing, expiry
│       │   ├── password.ts         # Shared password hashing/verification contract
│       │   └── guards.ts           # requireTeacher, requireClassroomOwner, requireStudentAccess
│       ├── ai/
│       │   ├── provider.ts         # Unified AI provider interface & retry/fallback handling
│       │   ├── openrouter.ts       # OpenRouter server client
│       │   ├── groq.ts             # Groq server client
│       │   └── question-gen.ts     # Draft question prompt builder & strict Zod output parser
│       ├── media/
│       │   └── cloudinary.ts       # Server-side Cloudinary upload signature & asset verification
│       ├── security/
│       │   ├── rate-limit.ts       # Per-user / per-IP rate limiting (login, AI gen, uploads)
│       │   └── errors.ts           # Safe error normalization (no stack/SQL leakage)
│       └── services/               # Domain services (dashboard, classrooms, curriculum,
│                                   # teaching-modes, settings, assessments, mistakes,
│                                   # retention, problem-sets, interventions, notifications)
└── routes/
    ├── (auth)/
    │   ├── login/
    │   └── logout/
    ├── (teacher)/                  # Protected route group (enforced in +layout.server.ts)
    │   ├── +layout.server.ts       # Session + assigned classrooms for switcher + unread counts
    │   ├── +layout.svelte          # Sidebar + Classroom Switcher + Notification Bell
    │   ├── dashboard/
    │   ├── classrooms/
    │   │   └── [classroomId]/
    │   │       ├── settings/
    │   │       ├── students/
    │   │       ├── groups/
    │   │       ├── mistakes-map/
    │   │       └── retention/
    │   ├── curriculum/
    │   │   └── concepts/[conceptId]/
    │   ├── assessments/
    │   │   ├── new/
    │   │   └── [assessmentId]/
    │   ├── problem-sets/
    │   ├── students/
    │   │   └── [studentId]/
    │   │       ├── mistakes-map/
    │   │       ├── retention/
    │   │       └── history/
    │   ├── interventions/
    │   └── notifications/
    └── api/                        # JSON endpoints (graph expansion, ECharts filter queries,
                                    # AI draft generation, Cloudinary upload signing)
```

## 3. Authentication & Authorization Architecture

- **Independent Deployment**: Because Admin, Teacher, and Student apps may run on separate domains/origins, this app **never** relies on in-memory sessions or assumed cross-origin cookies.
- **Database-Backed Sessions**: `hooks.server.ts` reads the session token from an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, hashes/verifies it according to the canonical Auth contract, and validates it against the shared PostgreSQL session table.
- **Defense-in-Depth Authorization**:
  1. **Route-group guard** in `src/routes/(teacher)/+layout.server.ts` ensures an authenticated user with an authorized teacher role.
  2. **Resource-level ownership guard** (`requireClassroomOwner(teacherId, classroomId)`) runs in every `+page.server.ts` load, form action, and `+server.ts` handler before reading or mutating classroom data.
  3. **Student-access guard** (`requireStudentAccess(teacherId, studentId)`) verifies that the target student is actively or historically enrolled in a classroom owned by the requesting teacher.
  4. **Anti-IDOR guarantee**: Changing `classroomId`, `studentId`, `assessmentId`, or `interventionId` in URLs or payloads returns `403 Forbidden` or `404 Not Found` without leaking existence or PII.

## 4. Visualization Architecture

### Cytoscape.js (Interactive Concept Maps)
- Mounted client-side inside Svelte 5 components with `$effect` lifecycle cleanup (`cy.destroy()`).
- **Progressive Exploration**: Initial load fetches only the focused neighborhood (selected topic/concept + depth 1–2 relationships) via `/api/curriculum/graph` rather than dumping an entire curriculum graph.
- Renders typed edges (`PARENT_CHILD`, `PREREQUISITE`, `RELATED_CONCEPT`, `BUILDS_UPON`, `COMMON_CONFUSION`) with distinct line styles, arrow shapes, and accessible legends (not color alone).

### Apache ECharts (Analytics & Memory Decay)
- Modular ECharts tree-shaken imports (bar, line, heatmap, radar/scatter as needed) wrapped in a reusable responsive Svelte 5 chart component with `ResizeObserver`.
- Supports dashboard filters (classroom, subject, curriculum, date range), loading skeletons, empty states, and accessible tabular fallbacks.

## 5. AI Provider & Media Integration

- **AI Question Generation**:
  - Server-only calls via `$lib/server/ai/*` using OpenRouter and Groq (UnoRouter added **only** after verifying its official API endpoint, auth header, and response schema).
  - Strict Zod validation of generated JSON (question stem, options, correct answer, explanation, difficulty, concept/objective link, candidate misconception mappings).
  - Always saved as `DRAFT` (`ai_generated = true`, `approved = false`). Never auto-published.
  - Graceful error handling for timeouts, 429 rate limits, invalid JSON, and provider outages.
- **Cloudinary Media Uploads**:
  - Client requests a short-lived signed upload payload from `/api/media/sign` (teacher-authenticated, MIME/size constrained, folder-scoped).
  - Client uploads directly to Cloudinary; server records verified `public_id` and `secure_url` only after Zod validation.

## 6. Security Controls

- Parameterized queries exclusively via Drizzle ORM.
- Zod validation on all form actions, query parameters, and JSON bodies.
- Rate limiting on `/login`, `/api/ai/generate-questions`, and `/api/media/sign`.
- Privacy-aware aggregation for class-wide analytics (no leaking unrelated students).
- Safe error responses to the client; structured error logs server-side without secrets or PII.
