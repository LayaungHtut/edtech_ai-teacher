<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	type TabKey = 'sources' | 'learning' | 'model' | 'classify' | 'proposals' | 'stages';

	let activeTab = $state<TabKey>('classify');
	let expandedNodeId = $state<string | null>(data.workbench.model?.nodes[0]?.id ?? null);
	let editingMaterialId = $state<string | null>(null);

	// AI classification state
	let selectedQuestionId = $state(data.workbench.questions[0]?.questionId ?? '');
	let aiProvider = $state<'openrouter' | 'groq'>('openrouter');
	let classifying = $state(false);
	let classifyError = $state('');

	const kindColors: Record<string, 'indigo' | 'success' | 'warning' | 'error' | 'neutral'> = {
		principle: 'indigo',
		method: 'success',
		condition: 'warning',
		constraint: 'error',
		strategy: 'neutral'
	};

	async function runClassification() {
		classifyError = '';
		classifying = true;
		try {
			const res = await fetch('/api/workbench/classify', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chapterId: data.chapter.id,
					curriculumId: data.chapter.curriculumId,
					subjectId: data.chapter.subjectId,
					questionId: selectedQuestionId,
					provider: aiProvider
				})
			});
			const payload = (await res.json()) as { error?: string };
			if (!res.ok) {
				classifyError = payload.error ?? 'AI classification failed.';
			} else {
				await invalidateAll();
			}
		} catch {
			classifyError = 'Network error contacting classification service.';
		} finally {
			classifying = false;
		}
	}
</script>

<div class="space-y-6">
	<!-- Header -->
	<div>
		<a href="/chapters" class="text-xs font-medium text-[#4F46E5] hover:underline">
			← Back to Grade → Subject → Chapter
		</a>
		<div class="mt-1 flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="font-mono text-xs text-slate-500">
					{data.chapter.levelName} → {data.chapter.subjectName} → {data.chapter.code}
				</p>
				<h1 class="text-2xl font-semibold text-slate-900">{data.chapter.title}</h1>
			</div>
			<div class="flex flex-wrap gap-2">
				{#if data.workbench.model}
					<Badge variant="indigo">
						{data.workbench.model.code} · v{data.workbench.model.versionNumber}
					</Badge>
					<Badge variant="success">Synced with Neon PostgreSQL</Badge>
				{:else}
					<Badge variant="neutral">No Published Model Yet</Badge>
				{/if}
			</div>
		</div>
	</div>

	{#if form?.error}
		<div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]" role="alert">
			{form.error}
		</div>
	{/if}
	{#if form?.successMessage}
		<div class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#16A34A]" role="status">
			{form.successMessage}
		</div>
	{/if}

	<!-- Progressive Disclosure Tabs -->
	<div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
		{#each [
			{ key: 'sources', label: '1. Source Materials' },
			{ key: 'learning', label: '2. Learning Content (5 Stages)' },
			{ key: 'model', label: '3. Reasoning Model Explorer' },
			{ key: 'classify', label: `4. Classify & Reports (${data.workbench.reports.length})` },
			{ key: 'proposals', label: `5. Proposals & Rechecks (${data.workbench.proposals.length})` },
			{ key: 'stages', label: '6. Foundation, Maze & Publication' }
		] as tab (tab.key)}
			<button
				type="button"
				role="tab"
				aria-selected={activeTab === tab.key}
				onclick={() => (activeTab = tab.key as TabKey)}
				class="rounded-lg px-3.5 py-2 text-xs font-medium transition {activeTab === tab.key
					? 'bg-[#4F46E5] text-white'
					: 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}"
			>
				{tab.label}
			</button>
		{/each}
	</div>

	<!-- TAB 1: SOURCE MATERIALS -->
	{#if activeTab === 'sources'}
		<div class="grid gap-6 lg:grid-cols-2">
			<Card
				title="Upload Lecture / Source Document (PDF / DOCX / TXT)"
				subtitle="Server validates file size (≤25 MB), MIME, magic bytes (%PDF- / DOCX), and SHA-256. Persisted to document_imports + source_documents as Awaiting Review."
			>
				<form
					method="POST"
					action="?/uploadSource"
					enctype="multipart/form-data"
					{@attach enhance()}
					class="space-y-3"
				>
					<select name="classroomId" class="block w-full rounded-lg border-slate-300 text-xs">
						<option value="">Scope to assigned class (optional)…</option>
						{#each data.teacherClassrooms as room (room.id)}
							<option value={room.id}>{room.name}</option>
						{/each}
					</select>
					<input
						name="sourceFile"
						type="file"
						accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
						required
						class="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#4F46E5]"
					/>
					<div class="grid grid-cols-2 gap-3">
						<div>
							<label for="pdfPage" class="block text-[11px] font-medium text-slate-600">PDF Page (1-based)</label>
							<input id="pdfPage" name="pdfPage" type="number" min="1" value="4" class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-xs" />
						</div>
						<div>
							<label for="printedPage" class="block text-[11px] font-medium text-slate-600">Printed Page</label>
							<input id="printedPage" name="printedPage" type="number" min="1" value="143" class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-xs" />
						</div>
					</div>
					<input
						name="sectionRef"
						value="Exercise 5.1, Question 1"
						placeholder="Section / Exercise / Subquestion reference"
						class="block w-full rounded-lg border-slate-300 text-xs"
					/>
					<textarea
						name="excerpt"
						rows="3"
						placeholder="Optional reviewed question excerpt…"
						class="block w-full rounded-lg border-slate-300 text-xs"
					></textarea>
					<div class="flex justify-end">
						<button type="submit" class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700">
							Upload &amp; Queue for Review
						</button>
					</div>
				</form>
			</Card>

			<Card
				title="Verified Source Question Inventory ({data.workbench.questions.length})"
				subtitle="Loaded directly from canonical assessment_question_revisions + source_locators."
			>
				{#if data.workbench.questions.length === 0}
					<EmptyState
						title="No verified textbook questions linked yet"
						description="Reviewed question revisions with source locators will appear here for zero-retyping classification."
					/>
				{:else}
					<div class="space-y-3">
						{#each data.workbench.questions as q (q.questionRevisionId)}
							<div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<span class="font-mono font-semibold text-[#4F46E5]">
										{q.label} (rev-{q.revisionNumber})
									</span>
									<Badge variant="success">Verified</Badge>
								</div>
								<p class="mt-2 font-medium text-slate-900">{q.promptText}</p>
								{#if q.workedSolutionText}
									<p class="mt-2 text-slate-600">
										<span class="font-semibold">Worked Solution:</span> {q.workedSolutionText}
									</p>
								{/if}
								<p class="mt-2 font-mono text-[11px] text-slate-500">
									Source: {q.sourceCode} ({q.sourceRevision}) · PDF p.{q.pdfPage}
									{#if q.printedPage} / Printed p.{q.printedPage}{/if} · {q.sectionRef}
								</p>
							</div>
						{/each}
					</div>
				{/if}
			</Card>
		</div>

		<Card title="Canonical Document Imports ({data.imports.length})">
			{#if data.imports.length === 0}
				<EmptyState title="No uploaded PDFs yet" description="Upload a textbook PDF above to record its SHA-256 identity and review items." />
			{:else}
				<ul class="divide-y divide-slate-100 text-xs">
					{#each data.imports as imp (imp.id)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
							<div>
								<p class="font-medium text-slate-900">{imp.fileName}</p>
								<p class="font-mono text-[11px] text-slate-500">SHA-256: {imp.sha256Checksum.slice(0, 16)}… · {(imp.sizeBytes / 1024).toFixed(1)} KB</p>
							</div>
							<Badge variant="warning">{imp.status.replaceAll('_', ' ')}</Badge>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	{/if}

	<!-- TAB 2: LEARNING CONTENT (5 STAGES) -->
	{#if activeTab === 'learning'}
		<Card
			title="Organize Chapter Topic &amp; Concept"
			subtitle="Create a topic and concept inside this chapter so you can attach 5-stage lecture materials immediately."
		>
			<form method="POST" action="?/createTopicAndConcept" {@attach enhance()} class="grid gap-3 sm:grid-cols-3">
				<input name="topicTitle" required placeholder="Topic title (e.g., 5.1 Counting Principles)" class="rounded-lg border-slate-300 text-xs" />
				<input name="conceptName" required placeholder="Concept name (e.g., Multiplication Principle)" class="rounded-lg border-slate-300 text-xs" />
				<input name="description" placeholder="Short concept summary" class="rounded-lg border-slate-300 text-xs" />
				<div class="flex justify-end sm:col-span-3">
					<button type="submit" class="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-medium text-[#4F46E5] hover:bg-indigo-100">
						+ Add Topic &amp; Concept
					</button>
				</div>
			</form>
		</Card>

		<Card
			title="Author Chapter Learning Content (5 Student-Facing Stages)"
			subtitle="Author structured stages strictly scoped to your assigned classroom with explicit applicability conditions and limitations."
		>
			<form method="POST" action="?/saveLearningMaterial" {@attach enhance()} class="grid gap-3 sm:grid-cols-2">
				<select name="classroomId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select assigned classroom…</option>
					{#each data.teacherClassrooms as room (room.id)}
						<option value={room.id}>Classroom: {room.name}</option>
					{/each}
				</select>
				<select name="conceptId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select chapter concept…</option>
					{#each data.concepts as c (c.id)}
						<option value={c.id}>{c.name}</option>
					{/each}
				</select>
				<select name="stage" class="rounded-lg border-slate-300 text-xs">
					<option value="basic_concepts">1. Basic Concepts &amp; Visuals (visuals)</option>
					<option value="derivation">2. Derivation — Why Methods Work (derivation)</option>
					<option value="first_principle">3. First Principle / General Procedure (step_by_step)</option>
					<option value="worked_examples">4. Worked Examples (example_problems)</option>
					<option value="real_life_examples">5. Real-Life Examples (real_life_examples)</option>
				</select>
				<select name="status" class="rounded-lg border-slate-300 text-xs">
					<option value="draft">Draft</option>
					<option value="in_review">In Review</option>
					<option value="published">Published (Classroom Scope)</option>
				</select>
				<input name="title" required placeholder="Lesson title…" class="rounded-lg border-slate-300 text-xs" />
				<input name="sourceRef" placeholder="Source citation (e.g., Printed p.140 / PDF p.1)" class="rounded-lg border-slate-300 text-xs" />
				<textarea name="bodyMarkdown" required rows="3" placeholder="Lesson explanation / steps / worked example…" class="rounded-lg border-slate-300 text-xs sm:col-span-2"></textarea>
				<textarea name="conditionsNote" rows="2" placeholder="Applicability conditions & limitations…" class="rounded-lg border-slate-300 text-xs sm:col-span-2"></textarea>
				<div class="flex justify-end sm:col-span-2">
					<button type="submit" class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700">
						Save Stage Content
					</button>
				</div>
			</form>
		</Card>

		<Card title="Existing Chapter Teaching Materials ({data.materials.length})">
			{#if data.materials.length === 0}
				<EmptyState title="No chapter materials authored yet" description="Use the form above to author structured learning content." />
			{:else}
				<div class="grid gap-3 md:grid-cols-2">
					{#each data.materials as mat (mat.id)}
						<div class="rounded-xl border border-slate-200 p-4 text-xs">
							<div class="flex items-start justify-between gap-2">
								<p class="font-semibold text-slate-900">{mat.title}</p>
								<div class="flex gap-1.5">
									<Badge variant="indigo">{mat.teachingMode}</Badge>
									<Badge variant={mat.status === 'published' ? 'success' : 'neutral'}>{mat.status}</Badge>
								</div>
							</div>
							<p class="mt-2 whitespace-pre-line text-slate-600">{mat.bodyMarkdown}</p>
							{#if mat.sourceScope === 'teacher'}
								{#if editingMaterialId === mat.id}
									<form
										method="POST"
										action="?/updateLearningMaterial"
										{@attach enhance(() => {
											return async ({ update }) => {
												editingMaterialId = null;
												await update();
											};
										})}
										class="mt-3 space-y-2 border-t border-slate-100 pt-3"
									>
										<input type="hidden" name="materialId" value={mat.id} />
										<input
											name="title"
											required
											value={mat.title}
											class="w-full rounded-lg border-slate-300 text-xs"
											placeholder="Lesson title"
										/>
										<textarea
											name="bodyMarkdown"
											required
											rows="3"
											class="w-full rounded-lg border-slate-300 text-xs"
											placeholder="Lesson body"
										>{mat.bodyMarkdown}</textarea>
										<div class="flex justify-end gap-2">
											<button
												type="button"
												onclick={() => (editingMaterialId = null)}
												class="rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
											>
												Cancel
											</button>
											<button
												type="submit"
												class="rounded-lg bg-[#4F46E5] px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
											>
												Save Changes
											</button>
										</div>
									</form>
								{:else}
									<div class="mt-3 flex justify-end gap-3 border-t border-slate-100 pt-2.5">
										<button
											type="button"
											onclick={() => (editingMaterialId = mat.id)}
											class="font-medium text-slate-700 hover:underline"
										>
											Edit
										</button>
										<form method="POST" action="?/toggleMaterialPublish" {@attach enhance()}>
											<input type="hidden" name="materialId" value={mat.id} />
											<input type="hidden" name="nextStatus" value={mat.status === 'published' ? 'unpublished' : 'published'} />
											<button type="submit" class="font-medium text-[#4F46E5] hover:underline">
												{mat.status === 'published' ? 'Unpublish' : 'Publish'}
											</button>
										</form>
										<form method="POST" action="?/deleteLearningMaterial" {@attach enhance()}>
											<input type="hidden" name="materialId" value={mat.id} />
											<button type="submit" class="text-[#DC2626] hover:underline">Delete</button>
										</form>
									</div>
								{/if}
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</Card>
	{/if}

	<!-- TAB 3: REASONING MODEL EXPLORER -->
	{#if activeTab === 'model'}
		{#if !data.workbench.model}
			<EmptyState
				title="No published reasoning model found"
				description="Publish a canonical reasoning model version in Admin to explore nodes and classify questions here."
			/>
		{:else}
			<Card
				title="{data.workbench.model.title} — v{data.workbench.model.versionNumber}"
				subtitle="Shallow expandable decision view over a reusable network. Semantic kinds (principle, method, condition, constraint, strategy) are not sequential layers."
			>
				<div class="space-y-3">
					{#each data.workbench.model.nodes as node (node.nodeRevisionId)}
						<div class="rounded-xl border border-slate-200 bg-white">
							<button
								type="button"
								onclick={() => (expandedNodeId = expandedNodeId === node.id ? null : node.id)}
								class="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50"
							>
								<div class="flex flex-wrap items-center gap-2">
									<Badge variant={kindColors[node.kind] ?? 'neutral'}>{node.kind}</Badge>
									<span class="text-sm font-semibold text-slate-900">{node.title}</span>
									<span class="font-mono text-[11px] text-slate-500">{node.id} · {node.revision}</span>
								</div>
								<div class="flex items-center gap-2">
									<Badge variant={node.reviewState === 'approved' ? 'success' : 'warning'}>
										{node.reviewState}
									</Badge>
									<span class="text-xs text-slate-400">{expandedNodeId === node.id ? '▲' : '▼'}</span>
								</div>
							</button>

							{#if expandedNodeId === node.id}
								<div class="space-y-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 text-xs">
									<p class="text-slate-800"><span class="font-semibold">Definition:</span> {node.definition}</p>
									<div class="grid gap-3 sm:grid-cols-2">
										<div>
											<p class="font-semibold text-[#16A34A]">Applies When:</p>
											<ul class="mt-1 list-disc space-y-1 pl-4 text-slate-700">
												{#each node.appliesWhen as cond (cond)}
													<li>{cond}</li>
												{/each}
											</ul>
										</div>
										<div>
											<p class="font-semibold text-[#DC2626]">Counterconditions / Traps:</p>
											<ul class="mt-1 list-disc space-y-1 pl-4 text-slate-700">
												{#each node.doesNotApplyWhen as trap (trap)}
													<li>{trap}</li>
												{/each}
											</ul>
										</div>
									</div>

									{#if node.recognitionPrompt}
										<div class="rounded-lg border border-indigo-100 bg-white p-3">
											<p class="font-semibold text-[#4F46E5]">Recognition Prompt: {node.recognitionPrompt}</p>
											<ul class="mt-2 space-y-1.5">
												{#each node.choices as choice (choice.choiceId)}
													<li class="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5">
														<span>{choice.label}</span>
														<span class="font-mono text-[11px] text-slate-500">
															{choice.isTerminal ? 'Terminal Outcome' : `→ ${choice.targetNodeId}`}
														</span>
													</li>
												{/each}
											</ul>
										</div>
									{/if}

									<div class="flex flex-wrap gap-4 text-[11px] text-slate-500">
										<span>
											<strong class="text-slate-700">Sources:</strong>
											{node.sourceRefs.map((s) => `${s.label} [${s.evidenceRole}]`).join('; ') || 'None linked'}
										</span>
										<span>
											<strong class="text-slate-700">Derived Problem Refs:</strong>
											{(data.workbench.derivedProblemRefs[node.id] ?? [])
												.map((p) => p.questionLabel)
												.join(', ') || 'None yet'}
										</span>
									</div>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			</Card>
		{/if}
	{/if}

	<!-- TAB 4: CLASSIFY & STANDARDIZED REPORTS -->
	{#if activeTab === 'classify'}
		<Card
			title="Run Mathematical Classification"
			subtitle="Select a verified textbook question and run AI classification against the active published Neon model."
		>
			{#if classifyError}
				<div class="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]" role="alert">
					{classifyError}
				</div>
			{/if}

			{#if !data.workbench.model || data.workbench.questions.length === 0}
				<EmptyState
					title="Model or verified question needed"
					description="Ensure a published reasoning model and at least one verified question revision exist in Neon PostgreSQL."
				/>
			{:else}
				<div class="grid gap-3 sm:grid-cols-3">
					<select bind:value={selectedQuestionId} class="rounded-lg border-slate-300 text-xs sm:col-span-2">
						{#each data.workbench.questions as q (q.questionRevisionId)}
							<option value={q.questionId}>
								{q.label} (rev-{q.revisionNumber}) — PDF p.{q.pdfPage}{q.printedPage ? ` / Printed p.${q.printedPage}` : ''}
							</option>
						{/each}
					</select>
					<select bind:value={aiProvider} class="rounded-lg border-slate-300 text-xs">
						<option value="openrouter">OpenRouter (Server-Only)</option>
						<option value="groq">Groq (Server-Only)</option>
					</select>
				</div>

				{#each data.workbench.questions.filter((q) => q.questionId === selectedQuestionId) as activeQ (activeQ.questionRevisionId)}
					<div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
						<p class="font-medium text-slate-900">{activeQ.promptText}</p>
						<p class="mt-1 font-mono text-[11px] text-slate-500">
							Source: {activeQ.sourceCode} · {activeQ.sectionRef} (PDF p.{activeQ.pdfPage}{activeQ.printedPage ? ` / Printed p.${activeQ.printedPage}` : ''})
						</p>
					</div>
				{/each}

				<div class="mt-4 flex justify-end">
					<button
						type="button"
						disabled={classifying || !selectedQuestionId}
						onclick={runClassification}
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
					>
						{classifying ? 'Classifying & Persisting…' : 'Classify Selected Question'}
					</button>
				</div>
			{/if}
		</Card>

		<!-- Durable Standardized Reports History -->
		<div class="space-y-4">
			{#if data.workbench.reports.length === 0}
				<EmptyState
					title="No classification reports stored yet"
					description="Run a classification above to persist an immutable report in question_classification_reports."
				/>
			{:else}
				{#each data.workbench.reports as report (report.id)}
					<Card>
						<div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
							<div>
								<p class="font-mono text-xs font-semibold text-slate-900">
									{report.questionLabel} (rev-{report.questionRevisionNumber}) · Model v{report.modelVersionNumber}
								</p>
								<p class="text-[11px] text-slate-500">
									Origin: {report.origin} ({report.aiProvider ?? 'manual'} / {report.aiModelId ?? 'human'}) ·
									Source: {report.sourceRefLabel}
								</p>
							</div>
							<div class="flex flex-wrap gap-1.5">
								<Badge variant={report.coverageStatus === 'represented' ? 'success' : 'warning'}>
									{report.coverageStatus.replaceAll('_', ' ')}
								</Badge>
								<Badge variant={report.reviewState === 'approved' ? 'success' : 'indigo'}>
									Review: {report.reviewState}
								</Badge>
								{#if report.isOutdated}
									<Badge variant="error">Outdated — Recheck Required</Badge>
								{/if}
							</div>
						</div>

						<div class="mt-3 grid gap-4 text-xs lg:grid-cols-2">
							<div>
								<h3 class="font-semibold text-slate-900">Extracted Conditions</h3>
								<ul class="mt-1.5 space-y-1">
									{#each report.extractedConditions as cond (cond.statement)}
										<li class="rounded bg-slate-50 p-2">
											<span class="font-mono text-[10px] uppercase text-[#4F46E5]">[{cond.category}]</span>
											{cond.statement}
										</li>
									{/each}
								</ul>
							</div>

							<div>
								<h3 class="font-semibold text-slate-900">Applied Nodes</h3>
								<ul class="mt-1.5 space-y-1">
									{#each report.appliedNodes as node (node.nodeRevisionId)}
										<li class="rounded bg-slate-50 p-2">
											<Badge variant={kindColors[node.kind] ?? 'neutral'}>{node.kind}</Badge>
											<span class="ml-1 font-mono font-semibold text-slate-900">{node.stableNodeId}</span>
											<p class="mt-1 text-slate-600">{node.justification}</p>
										</li>
									{/each}
								</ul>
							</div>
						</div>

						<div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
							<p>
								<strong>Decision Path:</strong>
								{report.decisionPath.map((s, idx) => `${idx + 1}. ${s.chosenOption}`).join(' → ')}
							</p>
							<p class="mt-1"><strong>Coverage:</strong> {report.coverageExplanation}</p>
							{#if report.identifiedGaps.length > 0}
								<p class="mt-1 text-amber-800">
									<strong>Identified Gaps / Flags:</strong> {report.identifiedGaps.join('; ')}
								</p>
							{/if}
						</div>

						<form method="POST" action="?/verifyReport" {@attach enhance()} class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
							<input type="hidden" name="reportId" value={report.id} />
							<select name="decision" value={report.reviewState} class="rounded-lg border-slate-300 text-xs">
								<option value="approved">Approve / Verify Report</option>
								<option value="proposed">Mark Proposed</option>
								<option value="rejected">Reject Report</option>
							</select>
							<input
								name="comment"
								value={report.reviewerComment ?? ''}
								placeholder="Reviewer comment…"
								class="flex-1 rounded-lg border-slate-300 text-xs"
							/>
							<button type="submit" class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700">
								Save Review Decision
							</button>
						</form>
					</Card>
				{/each}
			{/if}
		</div>
	{/if}

	<!-- TAB 5: PROPOSALS & RECHECK QUEUE -->
	{#if activeTab === 'proposals'}
		{#if data.workbench.model}
			<Card
				title="Submit Model Change Proposal"
				subtitle="Global proposals are queued for Admin approval; classroom-scoped proposals can be reviewed within your authorized classroom."
			>
				<form method="POST" action="?/createProposal" {@attach enhance()} class="grid gap-3 sm:grid-cols-2">
					<input type="hidden" name="modelId" value={data.workbench.model.id} />
					<input type="hidden" name="baseModelVersionId" value={data.workbench.model.versionId} />
					<select name="targetNodeId" required class="rounded-lg border-slate-300 text-xs">
						<option value="">Select target node…</option>
						{#each data.workbench.model.nodes as node (node.nodeRevisionId)}
							<option value={node.id}>{node.id} — {node.title}</option>
						{/each}
					</select>
					<div class="grid grid-cols-2 gap-2">
						<select name="changeType" class="rounded-lg border-slate-300 text-xs">
							<option value="revise_node">Revise Node</option>
							<option value="add_node">Add Node</option>
							<option value="add_terminal_path">Add Terminal Path</option>
							<option value="link_nodes">Link Nodes</option>
							<option value="retire_node">Retire Node</option>
						</select>
						<select name="scope" class="rounded-lg border-slate-300 text-xs">
							<option value="global">Global (Admin Approval)</option>
							<option value="classroom">Classroom Scope</option>
						</select>
					</div>
					<input name="title" placeholder="Optional updated node title" class="rounded-lg border-slate-300 text-xs" />
					<select name="classroomId" class="rounded-lg border-slate-300 text-xs">
						<option value="">Classroom (if classroom-scoped)…</option>
						{#each data.teacherClassrooms as room (room.id)}
							<option value={room.id}>{room.name}</option>
						{/each}
					</select>
					<textarea name="rationale" required rows="2" placeholder="Evidence-backed mathematical rationale…" class="rounded-lg border-slate-300 text-xs sm:col-span-2"></textarea>
					<div class="flex justify-end sm:col-span-2">
						<button type="submit" class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700">
							Submit Proposal
						</button>
					</div>
				</form>
			</Card>
		{/if}

		<div class="space-y-4">
			{#each data.workbench.proposals as prop (prop.id)}
				<Card>
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div>
							<p class="font-mono text-xs font-semibold text-slate-900">
								{prop.changeType.toUpperCase()} · {String(prop.proposedChangesJson.targetStableNodeId ?? 'Model')} · Base v{prop.baseVersionNumber}
							</p>
							<p class="text-[11px] text-slate-500">Scope: {prop.scope}</p>
						</div>
						<Badge variant={prop.status === 'approved' ? 'success' : prop.status === 'rejected' || prop.status === 'stale_conflict' ? 'error' : 'warning'}>
							{prop.status.replaceAll('_', ' ')}
						</Badge>
					</div>
					<p class="mt-2 text-xs text-slate-700">{prop.mathematicalRationale}</p>

					{#if prop.status === 'pending' || prop.status === 'revision_requested'}
						<form method="POST" action="?/reviewProposalAction" {@attach enhance()} class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
							<input type="hidden" name="proposalId" value={prop.id} />
							<input name="comment" placeholder="Reviewer comment…" class="flex-1 rounded-lg border-slate-300 text-xs" />
							{#if prop.scope === 'classroom'}
								<button type="submit" name="decision" value="approve" class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700">
									Approve &amp; Publish Version
								</button>
							{:else}
								<Badge variant="indigo">Awaiting Admin Approval</Badge>
							{/if}
							<button type="submit" name="decision" value="request_revision" class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
								Request Revision
							</button>
							<button type="submit" name="decision" value="reject" class="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626]">
								Reject
							</button>
						</form>
					{/if}
				</Card>
			{/each}

			<Card title="Classification Recheck Queue ({data.workbench.recheckQueue.length})" subtitle="Persisted in classification_recheck_queue when approved model versions change.">
				{#if data.workbench.recheckQueue.length === 0}
					<EmptyState title="Recheck queue is clear" description="Affected questions will be queued automatically when a new model version is published." />
				{:else}
					<ul class="divide-y divide-slate-100 text-xs">
						{#each data.workbench.recheckQueue as item (item.id)}
							<li class="flex items-center justify-between py-2.5">
								<span class="font-mono font-semibold text-slate-900">{item.questionLabel}</span>
								<Badge variant="warning">{item.recheckReason.replaceAll('_', ' ')} · {item.status}</Badge>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>
		</div>
	{/if}

	<!-- TAB 6: FOUNDATION, MAZE & PUBLICATION -->
	{#if activeTab === 'stages'}
		<Card
			title="Configure &amp; Publish Foundation → Maze Stages"
			subtitle="Bind an assigned class's Foundation MCQ test and Maze MCQ test directly to canonical chapter_assessment_configs."
		>
			<form method="POST" action="?/saveChapterStageConfig" {@attach enhance()} class="grid gap-3 sm:grid-cols-3">
				<select name="classroomId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select assigned class…</option>
					{#each data.teacherClassrooms as room (room.id)}
						<option value={room.id}>{room.name}</option>
					{/each}
				</select>
				<select name="foundationAssessmentId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select Foundation Assessment…</option>
					{#each data.assessmentReadiness as a (a.id)}
						<option value={a.id}>{a.title} ({a.questionCount} MCQs)</option>
					{/each}
				</select>
				<select name="mazeAssessmentId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select Maze Assessment…</option>
					{#each data.assessmentReadiness as a (a.id)}
						<option value={a.id}>{a.title} ({a.questionCount} MCQs)</option>
					{/each}
				</select>
				<div>
					<label for="passThresholdPct" class="block text-[11px] font-medium text-slate-600">Pass Threshold (%)</label>
					<input id="passThresholdPct" name="passThresholdPct" type="number" min="1" max="100" value="70" class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-xs" />
				</div>
				<div>
					<label for="maxFoundationAttempts" class="block text-[11px] font-medium text-slate-600">Max Foundation Attempts</label>
					<input id="maxFoundationAttempts" name="maxFoundationAttempts" type="number" min="1" max="20" value="3" class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-xs" />
				</div>
				<div>
					<label for="publicationStatus" class="block text-[11px] font-medium text-slate-600">Publication Status</label>
					<select id="publicationStatus" name="publicationStatus" class="mt-1 block w-full rounded-lg border-slate-300 text-xs">
						<option value="draft">Draft</option>
						<option value="published">Published (Live for Students)</option>
					</select>
				</div>
				<div class="flex justify-end sm:col-span-3">
					<button type="submit" class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700">
						Save Stage Configuration
					</button>
				</div>
			</form>
		</Card>

		<Card
			title="Canonical Foundation → Maze Stage Configurations ({data.workbench.chapterStageConfigs.length})"
			subtitle="Loaded directly from Admin's canonical chapter_assessment_configs table (never inferred by title or difficulty)."
		>
			{#if data.workbench.chapterStageConfigs.length === 0}
				<EmptyState
					title="No Foundation / Maze stage configuration linked to this chapter yet"
					description="Configure chapter_assessment_configs to bind a Foundation assessment version and Maze assessment version to this chapter."
				/>
			{:else}
				<div class="space-y-3">
					{#each data.workbench.chapterStageConfigs as cfg (cfg.id)}
						<div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<p class="font-semibold text-slate-900">
									Foundation: <a href="/assessments/{cfg.foundationAssessmentId}" class="text-[#4F46E5] hover:underline">{cfg.foundationTitle}</a> (v{cfg.foundationAssessmentVersion})
									→ Maze: <a href="/assessments/{cfg.mazeAssessmentId}" class="text-[#4F46E5] hover:underline">{cfg.mazeTitle}</a> (v{cfg.mazeAssessmentVersion})
								</p>
								<Badge variant={cfg.publicationStatus === 'published' ? 'success' : 'warning'}>
									{cfg.publicationStatus} (v{cfg.version})
								</Badge>
							</div>
							<p class="mt-2 font-mono text-[11px] text-slate-600">
								Pass Threshold: {cfg.passThresholdPct ?? 'Assessment Default'}% ·
								Max Attempts: {cfg.maxFoundationAttempts ?? 'Unlimited'} ·
								Cooldown: {cfg.retryCooldownMinutes} min ·
								Feedback: {cfg.feedbackReleasePolicy.replaceAll('_', ' ')} ·
								Change Policy: {cfg.foundationChangePolicy.replaceAll('_', ' ')}
							</p>
						</div>
					{/each}
				</div>
			{/if}
		</Card>

		<Card
			title="Classroom Assessments &amp; Student Readiness"
			subtitle="Active Student assessment payloads never expose answer keys or worked solutions."
		>
			{#if data.assessmentReadiness.length === 0}
				<EmptyState title="No classroom assessments yet" description="Create an assessment under Assessments to author or bulk-upload Foundation / Maze MCQs." />
			{:else}
				<div class="space-y-3">
					{#each data.assessmentReadiness as a (a.id)}
						<div class="rounded-xl border border-slate-200 p-4 text-xs">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<a href="/assessments/{a.id}" class="text-sm font-semibold text-slate-900 hover:text-[#4F46E5]">
									{a.title}
								</a>
								<div class="flex gap-1.5">
									<Badge variant="neutral">{a.type}</Badge>
									<Badge variant={a.readinessIssues.length === 0 ? 'success' : 'warning'}>
										{a.readinessIssues.length === 0 ? 'Student-Ready' : `${a.readinessIssues.length} Readiness Issue(s)`}
									</Badge>
								</div>
							</div>
							<p class="mt-1 font-mono text-[11px] text-slate-500">
								{a.questionCount} MCQ(s) · Pass Threshold: {a.passThresholdPct}% · Max Attempts: {a.maxAttempts ?? 'Unlimited'} · Open Assignments: {a.openAssignments}
							</p>
							{#if a.readinessIssues.length > 0}
								<ul class="mt-2 list-disc space-y-0.5 pl-4 text-[#DC2626]">
									{#each a.readinessIssues as issue (issue)}
										<li>{issue}</li>
									{/each}
								</ul>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</Card>
	{/if}
</div>
