<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	type TabKey =
		| 'sources'
		| 'learning'
		| 'model'
		| 'classify'
		| 'proposals'
		| 'stages';

	let activeTab = $state<TabKey>('classify');
	let expandedNodeId = $state<string | null>('COUNT-PRINCIPLE-MULTIPLICATION');

	// AI classification state
	let selectedQuestionId = $state(data.workbench.questions[0]?.id ?? '');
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
				<Badge variant="indigo">Model v{data.workbench.currentModel.version}</Badge>
				<Badge variant="warning">Pending Admin Reasoning Persistence Contract</Badge>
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
			{ key: 'classify', label: '4. Classify & Reports' },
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
				title="Upload Source Document (PDF / TXT)"
				subtitle="Server validates file size (≤25 MB), MIME, %PDF- magic bytes, and SHA-256. Stored as Awaiting Review—never auto-published."
			>
				<form
					method="POST"
					action="?/uploadSource"
					enctype="multipart/form-data"
					{@attach enhance()}
					class="space-y-3"
				>
					<input
						name="sourceFile"
						type="file"
						accept=".pdf,.txt,application/pdf,text/plain"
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
						placeholder="Optional reviewed question excerpt (leave blank to flag for manual extraction review)…"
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
				title="Verified First-Milestone Question Inventory"
				subtitle="Only Exercise 5.1 Q1 is verified for Milestone 1; full chapter extraction is not claimed."
			>
				{#each data.workbench.questions as q (q.id)}
					<div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<span class="font-mono font-semibold text-[#4F46E5]">{q.id} ({q.revision})</span>
							<Badge variant="success">Verified Source</Badge>
						</div>
						<p class="mt-2 font-medium text-slate-900">{q.promptText}</p>
						<p class="mt-2 text-slate-600">
							<span class="font-semibold">Worked Solution:</span> {q.workedSolutionText}
						</p>
						<p class="mt-2 font-mono text-[11px] text-slate-500">
							Source: {q.sourceLocator.sourceDocumentId} · PDF p.{q.sourceLocator.pdfPage} / Printed p.{q.sourceLocator.printedPage} · {q.sourceLocator.sectionRef}
						</p>
					</div>
				{/each}
			</Card>
		</div>

		<Card title="Canonical Document Imports ({data.imports.length})" subtitle="Persisted in Admin's canonical document_imports table.">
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
			title="Author Chapter Learning Content (5 Student-Facing Stages)"
			subtitle="A raw PDF upload is not automatically a chapter lesson. Author structured stages with explicit conditions & limitations."
		>
			<form method="POST" action="?/saveLearningMaterial" {@attach enhance()} class="grid gap-3 sm:grid-cols-2">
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
				<input name="title" required placeholder="Lesson title…" class="rounded-lg border-slate-300 text-xs" />
				<select name="status" class="rounded-lg border-slate-300 text-xs">
					<option value="draft">Draft</option>
					<option value="in_review">In Review</option>
					<option value="published">Published (Classroom Scope)</option>
				</select>
				<select name="classroomId" class="rounded-lg border-slate-300 text-xs">
					<option value="">All My Classrooms</option>
					{#each data.teacherClassrooms as room (room.id)}
						<option value={room.id}>Classroom: {room.name}</option>
					{/each}
				</select>
				<input name="sourceRef" placeholder="Source citation (e.g., Printed p.140 / PDF p.1)" class="rounded-lg border-slate-300 text-xs" />
				<textarea name="bodyMarkdown" required rows="3" placeholder="Lesson explanation / steps / worked example…" class="rounded-lg border-slate-300 text-xs sm:col-span-2"></textarea>
				<textarea name="conditionsNote" rows="2" placeholder="Applicability conditions & limitations (explain when this method does NOT apply)…" class="rounded-lg border-slate-300 text-xs sm:col-span-2"></textarea>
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
						</div>
					{/each}
				</div>
			{/if}
		</Card>
	{/if}

	<!-- TAB 3: REASONING MODEL EXPLORER -->
	{#if activeTab === 'model'}
		<Card
			title="Reasoning Model Explorer — v{data.workbench.currentModel.version}"
			subtitle="Shallow expandable decision view over a reusable network. Principles, Methods, Conditions, Constraints, and Strategies are semantic types—not mandatory sequential layers."
		>
			<div class="space-y-3">
				{#each data.workbench.currentModel.nodes as node (node.id)}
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
										{node.sourceRefs.map((s) => `${s.sectionRef} (p.${s.printedPage ?? '?'}/PDF p.${s.pdfPage})`).join('; ')}
									</span>
									<span>
										<strong class="text-slate-700">Derived Problem Refs:</strong>
										{(data.workbench.derivedProblemRefs[node.id] ?? []).map((p) => p.questionId).join(', ') || 'None yet'}
									</span>
								</div>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</Card>
	{/if}

	<!-- TAB 4: CLASSIFY & STANDARDIZED REPORTS -->
	{#if activeTab === 'classify'}
		<Card
			title="Run Mathematical Classification"
			subtitle="Select a human-verified textbook question (zero retyping) and classify against the current authorized model."
		>
			{#if classifyError}
				<div class="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]" role="alert">
					{classifyError}
				</div>
			{/if}

			<div class="grid gap-3 sm:grid-cols-3">
				<select bind:value={selectedQuestionId} class="rounded-lg border-slate-300 text-xs sm:col-span-2">
					{#each data.workbench.questions as q (q.id)}
						<option value={q.id}>{q.id} — {q.sectionRef} (Printed p.{q.sourceLocator.printedPage})</option>
					{/each}
				</select>
				<select bind:value={aiProvider} class="rounded-lg border-slate-300 text-xs">
					<option value="openrouter">OpenRouter (Server-Only)</option>
					<option value="groq">Groq (Server-Only)</option>
				</select>
			</div>

			{#each data.workbench.questions.filter((q) => q.id === selectedQuestionId) as activeQ (activeQ.id)}
				<div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
					<p class="font-medium text-slate-900">{activeQ.promptText}</p>
					<p class="mt-1 font-mono text-[11px] text-slate-500">
						Expected Answer: {activeQ.expectedNumericAnswer} · Source: {activeQ.sourceLocator.sectionRef} (PDF p.{activeQ.sourceLocator.pdfPage} / Printed p.{activeQ.sourceLocator.printedPage})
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
					{classifying ? 'Classifying against Model…' : 'Classify Selected Question'}
				</button>
			</div>
		</Card>

		<!-- Standardized Reports History -->
		<div class="space-y-4">
			{#if data.workbench.reports.length === 0}
				<EmptyState
					title="No classification reports generated yet"
					description="Click 'Classify Selected Question' above to run a real server-side AI classification on Exercise 5.1 Question 1."
				/>
			{:else}
				{#each data.workbench.reports as report (report.id)}
					<Card>
						<div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
							<div>
								<p class="font-mono text-xs font-semibold text-slate-900">
									{report.questionId} ({report.questionRevision}) · Model v{report.modelVersion}
								</p>
								<p class="text-[11px] text-slate-500">
									Origin: {report.provenance.origin} ({report.provenance.provider} / {report.provenance.modelId}) ·
									Source: {report.sourceLocator.sectionRef} (PDF p.{report.sourceLocator.pdfPage} / Printed p.{report.sourceLocator.printedPage})
								</p>
							</div>
							<div class="flex flex-wrap gap-1.5">
								<Badge variant={report.coverageStatus === 'represented' ? 'success' : 'warning'}>
									{report.coverageStatus.replaceAll('_', ' ')}
								</Badge>
								<Badge variant={report.humanReview.state === 'approved' ? 'success' : 'indigo'}>
									Human: {report.humanReview.state.replaceAll('_', ' ')}
								</Badge>
								{#if report.isOutOfDate}
									<Badge variant="error">Out of Date — Recheck Required</Badge>
								{/if}
							</div>
						</div>

						{#if report.unknownNodeIds.length > 0}
							<div class="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-[#DC2626]">
								<strong>Flagged Unknown Node IDs:</strong> {report.unknownNodeIds.join(', ')} (Never auto-approved.)
							</div>
						{/if}

						<div class="mt-3 grid gap-4 text-xs lg:grid-cols-2">
							<div>
								<h3 class="font-semibold text-slate-900">Extracted Conditions</h3>
								<ul class="mt-1.5 space-y-1">
									{#each report.extractedConditions as cond (cond.statement)}
										<li class="rounded bg-slate-50 p-2">
											<span class="font-mono text-[10px] uppercase text-[#4F46E5]">[{cond.kind}]</span>
											{cond.statement}
										</li>
									{/each}
								</ul>
							</div>

							<div>
								<h3 class="font-semibold text-slate-900">Applied Nodes (Grouped by Kind)</h3>
								<ul class="mt-1.5 space-y-1">
									{#each report.appliedNodes as node (node.nodeId)}
										<li class="rounded bg-slate-50 p-2">
											<Badge variant={kindColors[node.kind] ?? 'neutral'}>{node.kind}</Badge>
											<span class="ml-1 font-mono font-semibold text-slate-900">{node.nodeId}</span>
											<p class="mt-1 text-slate-600">{node.justification}</p>
										</li>
									{/each}
								</ul>
							</div>
						</div>

						<div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
							<p><strong>Decision Path:</strong> {report.decisionPath.map((s) => `${s.step}. ${s.chosenOption}`).join(' → ')}</p>
							<p class="mt-1"><strong>Coverage:</strong> {report.coverageExplanation}</p>
							<p class="mt-1">
								<strong>Proposed Changes ({report.proposalAction}):</strong> {report.proposedChangesSummary}
							</p>
						</div>

						<form method="POST" action="?/verifyReport" {@attach enhance()} class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
							<input type="hidden" name="reportId" value={report.id} />
							<select name="decision" class="rounded-lg border-slate-300 text-xs">
								<option value="verified">Mark Manually Verified</option>
								<option value="approved">Approve Report</option>
								<option value="revision_requested">Request Revision</option>
								<option value="rejected">Reject Report</option>
							</select>
							<input name="comment" placeholder="Reviewer comment…" class="flex-1 rounded-lg border-slate-300 text-xs" />
							<button type="submit" class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700">
								Record Human Review
							</button>
						</form>
					</Card>
				{/each}
			{/if}
		</div>
	{/if}

	<!-- TAB 5: PROPOSALS & RECHECK QUEUE -->
	{#if activeTab === 'proposals'}
		<div class="space-y-4">
			{#each data.workbench.proposals as prop (prop.id)}
				<Card>
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div>
							<p class="text-sm font-semibold text-slate-900">{prop.title}</p>
							<p class="font-mono text-[11px] text-slate-500">
								{prop.action.toUpperCase()} {prop.targetNodeId} · Base Model v{prop.baseModelVersion} · Scope: {prop.targetScope}
							</p>
						</div>
						<Badge variant={prop.status === 'approved' ? 'success' : prop.status === 'rejected' ? 'error' : 'warning'}>
							{prop.status.replaceAll('_', ' ')}
						</Badge>
					</div>
					<p class="mt-2 text-xs text-slate-700"><strong>Diff:</strong> {prop.diffSummary}</p>
					<p class="mt-1 text-xs text-slate-600"><strong>Rationale:</strong> {prop.rationale}</p>

					{#if prop.status === 'pending_review' || prop.status === 'revision_requested'}
						<form method="POST" action="?/reviewProposalAction" {@attach enhance()} class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
							<input type="hidden" name="proposalId" value={prop.id} />
							<input name="comment" placeholder="Reviewer comment…" class="flex-1 rounded-lg border-slate-300 text-xs" />
							<button type="submit" name="decision" value="approve" class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700">
								Approve &amp; Publish Version
							</button>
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

			<Card title="Recheck Queue ({data.workbench.recheckQueue.length})" subtitle="Questions impacted by direct node edits, dependent decision paths, or newly covered branches.">
				{#if data.workbench.recheckQueue.length === 0}
					<EmptyState title="Recheck queue is clear" description="When an approved model change impacts existing classifications, affected questions appear here." />
				{:else}
					<ul class="divide-y divide-slate-100 text-xs">
						{#each data.workbench.recheckQueue as item (item.questionId + item.triggerProposalId)}
							<li class="flex items-center justify-between py-2.5">
								<span class="font-mono font-semibold text-slate-900">{item.questionId}</span>
								<Badge variant="warning">{item.reason.replaceAll('_', ' ')} (v{item.modelVersion})</Badge>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>
		</div>
	{/if}

	<!-- TAB 6: FOUNDATION, MAZE & PUBLICATION -->
	{#if activeTab === 'stages'}
		<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
			<p class="font-semibold">Admin Chapter-to-Stage Mapping Contract Pending</p>
			<p class="mt-1">
				Per <code>CHAPTER_LEARNING_FLOW.md</code>, Admin has not yet published the canonical table mapping a chapter to its Foundation vs. Maze assessment or unlock eligibility rules. Stages are <strong>not</strong> inferred from assessment titles or difficulty. Below are your authorized assessments with Student-contract readiness validation.
			</p>
		</div>

		<Card
			title="Chapter Assessments &amp; Student Readiness"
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
