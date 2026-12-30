# Teacher Modules Specification (`edtech_ai_teacher`)

Every module below must be backed by the shared Neon PostgreSQL database (no hardcoded production metrics or static prototypes) and enforce server-side teacher ownership checks.

---

## 1. Teacher Dashboard (`/dashboard`)
- **KPI Summary Cards**: Classroom count, enrolled student count, active learning sessions, upcoming & completed assessments, students needing intervention review, average classroom mastery, overdue retention reviews.
- **ECharts Visualizations**:
  - Student performance & assessment score distribution
  - Classroom concept mastery breakdown
  - Concept difficulty vs. failure rate
  - Student activity & learning time trends
  - Retention decay & upcoming review load
  - Error classification trends (4 categories)
- **Live Lists**: Top common misconceptions, recent assessment results, priority intervention signals, overdue retention reviews.
- **Filters**: Classroom, subject, curriculum, date range.
- **States**: Explicit loading skeletons, empty states with next actions, and recoverable error banners.

## 2. Classroom Management (`/classrooms`)
- Create classroom (where institution/role policy permits), edit metadata, archive/unarchive, and view classroom details.
- **Classroom Fields**: Name, description, subject, academic level, assigned curriculum, teacher(s), academic period, enrollment status.
- **Roster & Enrollment**: Invite students (code/link or direct invite per shared contract), add/remove students, approve/reject enrollment requests, view student lists and profiles, organize student groups within a classroom.
- **Classroom Switcher**: Global persistent switcher in the sidebar/topbar for teachers managing multiple classrooms.

## 3. Curriculum & Interactive Concept Map (`/curriculum`)
- **Hierarchy Navigator**: `Curriculum → Subject → Academic Level → Chapter → Topic → Concept`.
- **Cytoscape.js Progressive Concept Map**:
  - Loads focused neighborhood first; teachers click nodes to expand prerequisites, dependents, or related concepts.
  - Edge types: `PARENT_CHILD`, `PREREQUISITE`, `RELATED_CONCEPT`, `BUILDS_UPON`, `COMMON_CONFUSION`.
- **Concept Detail Inspector**:
  - Learning objectives, explanations, linked assessment questions, known misconception tags.
  - Overlay toggle for classroom average mastery and individual student mastery.
- **Curriculum Proposals**: Where permitted by Admin policy, teachers can submit change proposals (never bypassing Admin publication approval for centrally managed curriculum).

## 4. Five Teaching Modes (`/curriculum/concepts/[conceptId]/modes`)
Each concept supports five distinct pedagogical modes:
1. **Visuals** (diagrams, animations, Cloudinary-hosted media)
2. **Real-life examples**
3. **Step-by-step procedures**
4. **Derivation**
5. **Example problems**

- Teachers can review, select, assign to classrooms/students, and author teacher-owned materials where permitted.
- Clear visual & metadata distinction between **Central Approved Content** (Admin-published) and **Teacher-Created Content**.
- Evidence-based mode recommendations from the shared learning engine, with teacher override where policy allows.
- Signed Cloudinary media uploads for teacher-created visuals/attachments.

## 5. Classroom Settings & Adjustable Friction (`/classrooms/[classroomId]/settings`)
- Configurable parameters: assessment duration, question count, difficulty range, hint availability & max hint level (`1: Minimum hint`, `2: Partial solution`, `3: Full solution`), enabled practice modes (`Explain to AI`, `Derivation`, `Unseen quizzes`, `Teach Back`), retention review intervals, AI tutor availability, and per-student overrides.
- **Provenance & Precedence Badges**: Every setting clearly shows whether its active value is `Platform Default (Inherited)`, `Classroom Default (Customized)`, or `Student Override (Customized)`.
- Platform-level hard restrictions (owned by Admin) are displayed as locked and enforced server-side.

## 6. Assessment Management (`/assessments`)
- Full lifecycle: Create, edit, duplicate, schedule, publish, close, assign (classroom/group/selected students), review submissions/results, and archive.
- **Assessment Types**: MCQ, diagnostic, topic quiz, timed, practice, retention.
- **Question Authoring**: Stem, answer options, correct answer, worked explanation, difficulty, curriculum/subject/chapter/topic/concept link, learning objective, and candidate misconception mappings per distractor.
- Server-side enforcement of assignment eligibility, availability windows, deadlines, and attempt limits.

## 7. AI-Assisted Question Generation (`/assessments/[assessmentId]/generate`)
- **Inputs**: Curriculum, subject, chapter, topic, concept, difficulty, question type, question count, learning objective, and target misconception focus.
- **Mandatory Teacher Workflow**:
  `Generate Drafts → Preview → Verify Curriculum Accuracy → Edit Stem/Options/Explanations/Misconception Tags → Explicitly Approve → Publish / Assign`
- Zero auto-publishing. All AI drafts are clearly badged until teacher-approved.

## 8. Student Performance Profiles (`/students/[studentId]`)
- Concept mastery breakdown, retention health, active & repeated mistakes, hint usage frequency/levels, assessment & practice history, learning time, upcoming reviews, and longitudinal trends.
- **Error Classifications** (primary + optional secondary):
  1. Conceptual gap
  2. Misunderstanding of question
  3. Minor mistake
  4. Ran out of time *(tracked separately from conceptual mastery)*
- **Confidence Signals** (when recorded): `Guessing`, `Somewhat sure`, `Sure` (displayed as supporting context, never standalone mastery proof).

## 9. Individual Mistakes Map (`/students/[studentId]/mistakes-map`)
- Visual + structured view of active mistakes, related concepts, possible prerequisite gaps (e.g., repeated quadratic-equation errors linked to factorization), frequency, last occurrence, error category, supporting evidence, recommended practice, and resolution progress.
- **Statuses**: `Active`, `Improving`, `Awaiting verification`, `Resolved`, `Needs review again`.
- Displays uncertainty honestly ("possible prerequisite gap — supporting evidence" rather than asserting unproven fact).

## 10. Class Mistakes Map (`/classrooms/[classroomId]/mistakes-map`)
- Aggregated view of most misunderstood concepts, common misconception tags, low-mastery/high-failure concepts, prerequisite weaknesses, affected student counts (with drill-down only for authorized students), and trends over time.
- Filters: Classroom, subject, chapter, topic, concept, date range.
- Privacy-aware aggregation with ECharts + Cytoscape views.

## 11. Memory Decay & Retention Monitoring (`/classrooms/[classroomId]/retention` & `/students/[studentId]/retention`)
- **Memory Decay Chart** (ECharts): Recently learned concepts, upcoming reviews, overdue reviews, retention check results, at-risk concepts, and review history.
- Explicitly separates **Mastery** (demonstrated now) from **Retention** (demonstrated after elapsed time).
- Driven exclusively by the shared spaced-repetition contract.

## 12. Targeted Problem Sets (`/problem-sets`)
- Construct problem sets driven by active mistakes, misconception tags, low mastery, prerequisite gaps, assessment history, high hint dependency, and overdue retention reviews.
- Teachers can select, add, remove, reorder, and edit questions; preview concept, difficulty, and misconception coverage; assign to a classroom, group, or selected students; and set deadlines.

## 13. Interventions (`/interventions`)
- Surfaces review signals based on shared indicators: repeated conceptual errors, persistent prerequisite gaps, failed assessments, low retention, excessive hint dependency, inactivity, or sudden decline.
- Framed as **review signals**, never judgments about student ability.
- Teacher actions: inspect underlying evidence, add private/team notes, assign targeted practice, schedule follow-up, mark reviewed, and track post-intervention outcomes.

## 14. Learning History (`/students/[studentId]/history`)
- Chronological student timeline:
  `Initial assessment → Mistake identification → Possible prerequisite diagnosis → Teaching mode → Practice → Hints → Reevaluation → Mastery updates → Retention checks`
- Expandable evidence drawers showing why each recommendation or status transition occurred.

## 15. Notifications (`/notifications`)
- Real-time/polled inbox backed by the shared notification contract: enrollment requests, new enrollments, upcoming assessments, completed assessments/results, intervention alerts, overdue retention reviews, and relevant student activity.
- Mark read/unread, filter by category/classroom, and deep-link directly to the actionable screen.
