# Project Overview — Teacher Application (`edtech_ai_teacher`)

## 1. Product Vision

The **Curriculum-Based AI Learning Platform** helps students learn directly from their curriculum, uncover underlying misconceptions, practice adaptively, and retain knowledge over time.

### Platform Learning Cycle

```text
Concept Map
  → Evaluation
    → Error Diagnosis
      → Adaptive Practice
        → Feedback Loop
          → Reevaluation
            → Retention Monitoring
```

### Teacher Mission

Teachers need to understand **why** students make mistakes—not merely whether an answer was marked right or wrong. The Teacher Application gives educators a focused, evidence-driven workspace to:

- Manage classrooms, enrollments, student groups, and adjustable learning friction settings.
- Navigate the official curriculum hierarchy and interactive concept dependency graphs.
- Curate, assign, and supplement five-mode teaching materials.
- Build, schedule, publish, and review assessments, including human-in-the-loop AI-assisted question drafting.
- Inspect individual and class-wide **Mistakes Maps**, misconception evidence, and prerequisite weaknesses.
- Track **Mastery** separately from **Retention** via Memory Decay monitoring.
- Generate and assign **Targeted Problem Sets** tied to active mistakes and overdue reviews.
- Review non-judgmental **Intervention** signals, record notes, and track follow-up outcomes.

## 2. Ecosystem Position

The platform consists of three independently deployed SvelteKit applications sharing one Neon PostgreSQL database and shared domain contracts:

| Application | Directory | Primary Responsibility |
| --- | --- | --- |
| **Admin Application** | `D:\Education_AI\edtech_ai_admin` | Canonical DB schema & migrations, institution/user governance, central curriculum & concept graph publication, platform defaults & policy limits, shared auth/learning-engine contracts |
| **Teacher Application** | `D:\Education_AI\edtech_ai_teacher` | Classroom operations, curriculum teaching & proposals, five teaching modes, adjustable friction settings, assessments & AI drafting, student/class analytics, Mistakes Maps, Memory Decay, targeted problem sets, interventions |
| **Student Application** | `D:\Education_AI\edtech_ai_student` | Student learning sessions, concept exploration, assessments, adaptive practice, hint usage, retention reviews |

## 3. Target Users & Access Scope

- **Primary User**: Authenticated Teachers (`role = teacher` or institution-permitted educator role per the canonical auth contract).
- **Access Boundary**: Teachers may only view and manage:
  - Their own account and notification preferences.
  - Classrooms assigned to or owned by them.
  - Students enrolled in their authorized classrooms (and pending enrollment requests for those classrooms).
  - Curriculum content permitted by their institution/classroom assignment.
  - Assessments, targeted problem sets, analytics, mistakes maps, retention data, and interventions scoped strictly to their authorized classrooms and students.

## 4. Design & UX Philosophy

- **Visual Identity**: Modern, calm, high-clarity teacher SaaS (distinct from an admin control panel).
- **Color Tokens**:
  - Primary Brand: Indigo `#4F46E5`
  - Success: `#16A34A`
  - Warning: `#F59E0B`
  - Error: `#DC2626`
  - Canvas Background: `#F8F9FB`
  - Surfaces: White cards (`#FFFFFF`) with subtle neutral borders and dark gray text.
- **Typography**: `Inter` for UI and prose; `JetBrains Mono` for numeric metrics, timers, scores, and tabular data.
- **Accessibility**: Never rely on color alone for status or error classification; pair color with icons, labels, and semantic markup. Provide explicit loading, empty, and error states plus confirmation dialogs for destructive or publishing actions.
