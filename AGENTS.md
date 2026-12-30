## Project Configuration

- **Application**: Teacher Application (`edtech_ai_teacher`)
- **Language**: TypeScript (strict mode)
- **Framework**: SvelteKit + Svelte 5 (Runes mode)
- **Package Manager**: npm
- **Add-ons**: prettier, eslint, vitest, playwright, tailwindcss, drizzle, ai-tools

---

## Hard Project Boundaries

1. **Independent Repository**: Maintain this project's own `package.json`, configs, source, components, tests, environment, docs, and deployment config. Never convert into a monorepo, modify sibling folders (`edtech_ai_admin`, `edtech_ai_student`), or import sibling code.
2. **No Separate Backend**: Use SvelteKit server routes (`+server.ts`), form actions (`+page.server.ts`), load functions, and `$lib/server/*`. Do not introduce FastAPI or another backend framework.
3. **Canonical Database Ownership**: `edtech_ai_admin` owns the canonical Neon PostgreSQL schema and production migrations. Create compatible local Drizzle definitions in `src/lib/server/db/` **only** for tables used by this app once the canonical contract is published. Never invent a competing schema, rename shared columns/tables, or run independent production migrations.
4. **Server-Side Security & Authorization**:
   - Validate all sessions against the shared database-backed session contract on every protected request.
   - Enforce teacher role, classroom ownership, and student access checks server-side on every load function, action, and API endpoint (prevent IDOR).
   - Validate all inputs with Zod.
   - Keep all secrets (Neon DB URL, AI provider keys, Cloudinary API secret, session secrets) strictly in `$lib/server/*`.
5. **Pedagogical & AI Integrity**:
   - Never auto-publish AI-generated questions or content. Require explicit teacher preview, verification, editing, and approval.
   - Do not treat a distractor as proof of a misconception; present diagnostic evidence transparently.
   - Do not invent independent spaced-repetition or mastery-resolution formulas; follow the shared learning-engine contract.
   - Treat intervention alerts as review signals, never judgments about student ability.
6. **Definition of Done**: Never call static UI or hardcoded metrics a completed feature. All production dashboards, analytics, maps, and workflows must be backed by the shared database and covered by automated tests.

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.
