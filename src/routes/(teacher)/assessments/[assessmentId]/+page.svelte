<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	let showManualEditor = $state(false);
	let showBulkUpload = $state(false);
	let editingQuestionId = $state<string | null>(null);

	function downloadSampleCsv() {
		const blob = new Blob([data.sampleCsv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'sample-mcqs.csv';
		a.click();
		URL.revokeObjectURL(url);
	}
	let confirmAction = $state<'publish' | 'close' | null>(null);
	let publishFormEl: HTMLFormElement | null = $state(null);
	let closeFormEl: HTMLFormElement | null = $state(null);

	let aiLoading = $state(false);
	let aiError = $state('');
	let aiNotice = $state('');
	let aiProvider = $state<'openrouter' | 'groq'>('openrouter');
	let aiConceptId = $state('');
	let aiDifficulty = $state<'EASY' | 'MEDIUM' | 'HARD' | 'CHALLENGE'>('MEDIUM');
	let aiCount = $state(2);
	let aiObjective = $state('');
	let aiMisconceptionFocus = $state('');

	function toDatetimeLocal(iso: string | null): string {
		if (!iso) return '';
		return iso.slice(0, 16);
	}

	async function handleAiGenerate(event: SubmitEvent) {
		event.preventDefault();
		aiError = '';
		aiNotice = '';
		aiLoading = true;

		const concept = data.concepts.find((c) => c.id === aiConceptId);
		try {
			const res = await fetch('/api/ai/generate-questions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					assessmentId: data.assessment.id,
					curriculumName: concept?.curriculumName ?? 'Curriculum',
					subjectName: concept?.subjectName ?? 'Subject',
					chapterTitle: concept?.chapterTitle ?? 'Chapter',
					topicTitle: concept?.topicTitle ?? 'Topic',
					conceptId: aiConceptId,
					conceptTitle: concept?.title ?? 'Concept',
					difficulty: aiDifficulty,
					questionType: data.assessment.type,
					count: aiCount,
					learningObjective: aiObjective,
					misconceptionFocus: aiMisconceptionFocus,
					provider: aiProvider
				})
			});
			const payload = (await res.json()) as { error?: string; notice?: string };
			if (!res.ok) {
				aiError = payload.error ?? 'AI question generation failed.';
			} else {
				aiNotice = payload.notice ?? 'Draft questions generated for review.';
				await invalidateAll();
			}
		} catch {
			aiError = 'Network error contacting AI question generator.';
		} finally {
			aiLoading = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div>
			<a href="/assessments" class="text-xs font-medium text-[#4F46E5] hover:underline">
				← Back to Assessments
			</a>
			<h1 class="mt-1 text-2xl font-semibold text-slate-900">{data.assessment.title}</h1>
			<div class="mt-2 flex flex-wrap items-center gap-2">
				<Badge variant="indigo">{data.assessment.type.replaceAll('_', ' ')}</Badge>
				<Badge variant={data.assessment.status === 'PUBLISHED' ? 'success' : 'neutral'}>
					{data.assessment.status}
				</Badge>
				{#if data.unapprovedAiCount > 0}
					<Badge variant="warning">
						{data.unapprovedAiCount} AI draft(s) awaiting teacher approval
					</Badge>
				{/if}
			</div>
		</div>

		<div class="flex flex-wrap gap-2">
			<a
				href="/assessments/{data.assessment.id}/submissions"
				class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
			>
				Review Submissions ({data.attempts.length})
			</a>
			{#if data.assessment.status !== 'PUBLISHED'}
				<button
					type="button"
					onclick={() => (confirmAction = 'publish')}
					class="rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-medium text-white hover:bg-green-700"
				>
					Publish Assessment
				</button>
			{:else}
				<button
					type="button"
					onclick={() => (confirmAction = 'close')}
					class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
				>
					Close Assessment
				</button>
			{/if}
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

	<!-- Schedule & Assign -->
	<Card
		title="Schedule &amp; Assignment"
		subtitle="Availability windows, deadlines, and student targets are validated server-side."
	>
		<form method="POST" action="?/scheduleAndAssign" {@attach enhance()} class="grid gap-4 sm:grid-cols-2">
			<div>
				<label for="availableFrom" class="block text-xs font-medium text-slate-700">
					Available From
				</label>
				<input
					id="availableFrom"
					name="availableFrom"
					type="datetime-local"
					value={toDatetimeLocal(data.assessment.availableFrom)}
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				/>
			</div>
			<div>
				<label for="dueAt" class="block text-xs font-medium text-slate-700">Due Deadline</label>
				<input
					id="dueAt"
					name="dueAt"
					type="datetime-local"
					value={toDatetimeLocal(data.assessment.dueAt)}
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				/>
			</div>
			{#if data.enrolledStudents.length > 0}
				<div class="sm:col-span-2">
					<p class="mb-2 text-xs font-medium text-slate-700">
						Assign to Specific Students (leave unchecked to assign to entire classroom)
					</p>
					<div class="flex flex-wrap gap-3">
						{#each data.enrolledStudents as s (s.studentId)}
							<label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
								<input
									type="checkbox"
									name="assignedStudentIds"
									value={s.studentId}
									checked={data.assessment.assignedStudentIds.includes(s.studentId)}
									class="rounded border-slate-300 text-[#4F46E5]"
								/>
								{s.fullName}
							</label>
						{/each}
					</div>
				</div>
			{/if}
			<div class="flex justify-end sm:col-span-2">
				<button
					type="submit"
					class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
				>
					Save Schedule &amp; Assignment
				</button>
			</div>
		</form>
	</Card>

	<!-- AI-Assisted Question Generation -->
	<Card
		title="AI-Assisted Draft Question Generator"
		subtitle="AI drafts are NEVER auto-published. Preview, verify accuracy, edit, and explicitly approve each draft."
	>
		{#if aiError}
			<div class="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
				{aiError}
			</div>
		{/if}
		{#if aiNotice}
			<div class="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
				{aiNotice}
			</div>
		{/if}

		<form onsubmit={handleAiGenerate} class="grid gap-3 sm:grid-cols-3">
			<select bind:value={aiConceptId} required class="rounded-lg border-slate-300 text-xs">
				<option value="">Select concept…</option>
				{#each data.concepts as c (c.id)}
					<option value={c.id}>{c.title} ({c.subjectName} · {c.chapterTitle})</option>
				{/each}
			</select>
			<select bind:value={aiProvider} class="rounded-lg border-slate-300 text-xs">
				<option value="openrouter">OpenRouter (Verified)</option>
				<option value="groq">Groq (Verified)</option>
			</select>
			<div class="grid grid-cols-2 gap-2">
				<select bind:value={aiDifficulty} class="rounded-lg border-slate-300 text-xs">
					<option value="EASY">Easy</option>
					<option value="MEDIUM">Medium</option>
					<option value="HARD">Hard</option>
					<option value="CHALLENGE">Challenge</option>
				</select>
				<input
					type="number"
					min="1"
					max="10"
					bind:value={aiCount}
					class="rounded-lg border-slate-300 font-mono text-xs"
					aria-label="Question count"
				/>
			</div>
			<input
				bind:value={aiObjective}
				required
				placeholder="Learning objective to evaluate…"
				class="rounded-lg border-slate-300 text-xs sm:col-span-2"
			/>
			<input
				bind:value={aiMisconceptionFocus}
				placeholder="Optional misconception focus…"
				class="rounded-lg border-slate-300 text-xs"
			/>
			<div class="flex justify-end sm:col-span-3">
				<button
					type="submit"
					disabled={aiLoading}
					class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
				>
					{aiLoading ? 'Generating Drafts…' : 'Generate Draft Questions'}
				</button>
			</div>
		</form>
	</Card>

	<!-- Manual Question Authoring + Questions List -->
	<Card
		title="Questions ({data.questions.length})"
		subtitle="Distractor misconception mappings are diagnostic evidence, not standalone proof."
	>
		{#snippet headerAction()}
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					onclick={() => (showBulkUpload = !showBulkUpload)}
					class="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-[#4F46E5] hover:bg-indigo-100"
				>
					{showBulkUpload ? 'Close Upload' : 'Upload MCQs (CSV / JSON)'}
				</button>
				<button
					type="button"
					onclick={() => (showManualEditor = !showManualEditor)}
					class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
				>
					{showManualEditor ? 'Close Editor' : '+ Add Question Manually'}
				</button>
			</div>
		{/snippet}

		{#if showBulkUpload}
			<form
				method="POST"
				action="?/uploadMcqs"
				enctype="multipart/form-data"
				{@attach enhance()}
				class="mb-6 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="text-xs font-semibold text-slate-900">
							Bulk Upload Student-Ready MCQs (CSV or JSON)
						</p>
						<p class="text-[11px] text-slate-600">
							Automatically validated against Student App scoring rules (single correct option, ≥2 options, positive points).
						</p>
					</div>
					<button
						type="button"
						onclick={downloadSampleCsv}
						class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
					>
						Download Sample CSV
					</button>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div>
						<label for="mcqFile" class="block text-[11px] font-medium text-slate-700">
							Upload .csv or .json file
						</label>
						<input
							id="mcqFile"
							name="mcqFile"
							type="file"
							accept=".csv,.json,text/csv,application/json"
							class="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#4F46E5] hover:file:bg-indigo-50"
						/>
					</div>
					<div>
						<label for="uploadConceptId" class="block text-[11px] font-medium text-slate-700">
							Map Uploaded MCQs to Concept (optional)
						</label>
						<select
							id="uploadConceptId"
							name="conceptId"
							class="mt-1 block w-full rounded-lg border-slate-300 bg-white text-xs"
						>
							<option value="">No specific concept mapping</option>
							{#each data.concepts as c (c.id)}
								<option value={c.id}>{c.title}</option>
							{/each}
						</select>
					</div>
				</div>

				<div>
					<label for="mcqText" class="block text-[11px] font-medium text-slate-700">
						Or paste CSV / JSON directly
					</label>
					<textarea
						id="mcqText"
						name="mcqText"
						rows="4"
						placeholder={data.sampleCsv}
						class="mt-1 block w-full rounded-lg border-slate-300 bg-white font-mono text-[11px]"
					></textarea>
				</div>

				<div class="flex justify-end">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
					>
						Upload &amp; Validate MCQs
					</button>
				</div>
			</form>
		{/if}

		{#if showManualEditor}
			<form
				method="POST"
				action="?/addQuestion"
				use:enhance
				class="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
			>
				<select name="conceptId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select concept…</option>
					{#each data.concepts as c (c.id)}
						<option value={c.id}>{c.title}</option>
					{/each}
				</select>
				<div class="grid grid-cols-2 gap-2">
					<select name="difficulty" class="rounded-lg border-slate-300 text-xs">
						<option value="EASY">Easy</option>
						<option value="MEDIUM" selected>Medium</option>
						<option value="HARD">Hard</option>
						<option value="CHALLENGE">Challenge</option>
					</select>
					<select name="correctOptionKey" class="rounded-lg border-slate-300 text-xs">
						<option value="A">Correct: A</option>
						<option value="B">Correct: B</option>
						<option value="C">Correct: C</option>
						<option value="D">Correct: D</option>
					</select>
				</div>
				<input
					name="learningObjective"
					required
					placeholder="Learning objective…"
					class="rounded-lg border-slate-300 text-xs sm:col-span-2"
				/>
				<textarea
					name="stem"
					required
					rows="2"
					placeholder="Question text / stem…"
					class="rounded-lg border-slate-300 text-xs sm:col-span-2"
				></textarea>

				{#each ['A', 'B', 'C', 'D'] as optKey (optKey)}
					<div class="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
						<input
							name="option{optKey}"
							required={optKey === 'A' || optKey === 'B'}
							placeholder="Option {optKey} text"
							class="block w-full rounded-md border-slate-300 text-xs"
						/>
						<select name="tag{optKey}" class="block w-full rounded-md border-slate-200 text-[11px]">
							<option value="">Possible misconception tag (optional)…</option>
							{#each data.misconceptionTags as tag (tag.id)}
								<option value={tag.id}>{tag.code} — {tag.label}</option>
							{/each}
						</select>
						<input
							name="note{optKey}"
							placeholder="Diagnostic evidence note (optional)"
							class="block w-full rounded-md border-slate-200 text-[11px]"
						/>
					</div>
				{/each}

				<textarea
					name="explanation"
					required
					rows="2"
					placeholder="Worked explanation shown after evaluation…"
					class="rounded-lg border-slate-300 text-xs sm:col-span-2"
				></textarea>

				<div class="flex justify-end sm:col-span-2">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
					>
						Save Question
					</button>
				</div>
			</form>
		{/if}

		{#if data.questions.length === 0}
			<EmptyState
				title="No questions yet"
				description="Generate AI drafts above for review or author a question manually."
			/>
		{:else}
			<div class="space-y-4">
				{#each data.questions as q, index (q.id)}
					<div class="rounded-xl border border-slate-200 p-4">
						{#if editingQuestionId === q.id}
							<form
								method="POST"
								action="?/updateQuestion"
								{@attach enhance(() => {
									return async ({ update }) => {
										editingQuestionId = null;
										await update();
									};
								})}
								class="space-y-3"
							>
								<input type="hidden" name="questionId" value={q.id} />
								<textarea
									name="stem"
									rows="2"
									value={q.stem}
									class="block w-full rounded-lg border-slate-300 text-xs"
								></textarea>
								<input
									name="learningObjective"
									value={q.learningObjective}
									class="block w-full rounded-lg border-slate-300 text-xs"
								/>
								<textarea
									name="explanation"
									rows="2"
									value={q.explanation}
									class="block w-full rounded-lg border-slate-300 text-xs"
								></textarea>
								<div class="flex items-center justify-between gap-2">
									<select
										name="correctOptionKey"
										value={q.correctOptionKey}
										class="rounded-lg border-slate-300 text-xs"
									>
										{#each q.options as opt (opt.key)}
											<option value={opt.key}>Correct: {opt.key}</option>
										{/each}
									</select>
									<div class="flex gap-2">
										<button
											type="button"
											onclick={() => (editingQuestionId = null)}
											class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700"
										>
											Cancel
										</button>
										<button
											type="submit"
											class="rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-medium text-white"
										>
											Save Edits
										</button>
									</div>
								</div>
							</form>
						{:else}
							<div class="flex flex-wrap items-start justify-between gap-2">
								<p class="text-sm font-semibold text-slate-900">
									<span class="font-mono text-slate-500">Q{index + 1}.</span>
									{q.stem}
								</p>
								<div class="flex items-center gap-2">
									<Badge variant="neutral">{q.difficulty}</Badge>
									{#if q.aiGenerated}
										<Badge variant={q.teacherApproved ? 'success' : 'warning'}>
											{q.teacherApproved ? 'AI · Approved' : 'AI Draft · Needs Approval'}
										</Badge>
									{/if}
								</div>
							</div>

							<ul class="mt-3 space-y-1.5 text-xs">
								{#each q.options as opt (opt.key)}
									<li
										class="rounded-lg px-2.5 py-1.5 {opt.key === q.correctOptionKey
											? 'bg-green-50 font-medium text-[#16A34A]'
											: 'bg-slate-50 text-slate-700'}"
									>
										<span class="font-mono font-semibold">{opt.key}.</span>
										{opt.text}
										{#if opt.diagnosticNote}
											<span class="ml-2 text-slate-500">
												(Evidence note: {opt.diagnosticNote})
											</span>
										{/if}
									</li>
								{/each}
							</ul>

							<p class="mt-3 text-xs text-slate-600">
								<span class="font-semibold text-slate-800">Explanation:</span>
								{q.explanation}
							</p>

							<div class="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
								<button
									type="button"
									onclick={() => (editingQuestionId = q.id)}
									class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
								>
									Edit
								</button>
								<form method="POST" action="?/deleteQuestion" {@attach enhance()}>
									<input type="hidden" name="questionId" value={q.id} />
									<button
										type="submit"
										class="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
									>
										Delete
									</button>
								</form>
								{#if !q.teacherApproved}
									<form method="POST" action="?/approveQuestion" {@attach enhance()}>
										<input type="hidden" name="questionId" value={q.id} />
										<button
											type="submit"
											class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
										>
											Verify &amp; Approve Question
										</button>
									</form>
								{/if}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</Card>

	<!-- Hidden Publish/Close Forms triggered by ConfirmDialog -->
	<form bind:this={publishFormEl} method="POST" action="?/publish" {@attach enhance()} class="hidden"></form>
	<form bind:this={closeFormEl} method="POST" action="?/close" {@attach enhance()} class="hidden"></form>

	<ConfirmDialog
		open={confirmAction === 'publish'}
		title="Publish this assessment?"
		description="Publishing makes this assessment live for assigned students. All AI-generated drafts must be verified and approved first."
		confirmLabel="Publish Assessment"
		onCancel={() => (confirmAction = null)}
		onConfirm={() => {
			publishFormEl?.requestSubmit();
			confirmAction = null;
		}}
	/>

	<ConfirmDialog
		open={confirmAction === 'close'}
		title="Close this assessment?"
		description="Closing stops new student submissions while preserving all recorded attempts and diagnostic analytics."
		confirmLabel="Close Assessment"
		tone="danger"
		onCancel={() => (confirmAction = null)}
		onConfirm={() => {
			closeFormEl?.requestSubmit();
			confirmAction = null;
		}}
	/>
</div>
