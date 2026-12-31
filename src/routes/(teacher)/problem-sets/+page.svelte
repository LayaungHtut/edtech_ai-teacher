<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();
	let selectedClassroomId = $state('');

	const classroomStudents = $derived(
		selectedClassroomId
			? data.enrolledStudents.filter((s) => s.classroomId === selectedClassroomId)
			: []
	);
</script>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-slate-900">Targeted Problem Sets</h1>
		<p class="mt-1 text-sm text-slate-500">
			Build focused practice sets driven by active mistakes, prerequisite gaps, hint dependency, and overdue retention reviews.
		</p>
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

	<Card title="Create Targeted Problem Set">
		<form method="POST" action="?/create" {@attach enhance()} class="grid gap-4 sm:grid-cols-2">
			<input
				name="title"
				required
				placeholder="e.g., Factorization Prerequisite Recovery Set"
				class="rounded-lg border-slate-300 text-sm"
			/>
			<select
				name="classroomId"
				bind:value={selectedClassroomId}
				required
				class="rounded-lg border-slate-300 text-sm"
			>
				<option value="">Select classroom…</option>
				{#each data.classrooms as c (c.id)}
					<option value={c.id}>{c.name}</option>
				{/each}
			</select>
			<div>
				<label for="dueAt" class="block text-xs font-medium text-slate-700">Deadline (optional)</label>
				<input
					id="dueAt"
					name="dueAt"
					type="datetime-local"
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				/>
			</div>
			<div>
				<label for="rationale" class="block text-xs font-medium text-slate-700">Evidence Rationale</label>
				<input
					id="rationale"
					name="rationale"
					required
					placeholder="Active quadratic errors linked to factorization + overdue reviews"
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				/>
			</div>

			<div class="sm:col-span-2">
				<p class="mb-2 text-xs font-medium text-slate-700">Target Concepts</p>
				<div class="flex max-h-32 flex-wrap gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3">
					{#each data.concepts as concept (concept.id)}
						<label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
							<input
								type="checkbox"
								name="targetConceptIds"
								value={concept.id}
								class="rounded border-slate-300 text-[#4F46E5]"
							/>
							{concept.title}
						</label>
					{/each}
				</div>
			</div>

			{#if data.availableQuestions.length > 0}
				<div class="sm:col-span-2">
					<p class="mb-2 text-xs font-medium text-slate-700">
						Select Approved Questions (with Concept &amp; Difficulty Preview)
					</p>
					<div class="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
						{#each data.availableQuestions as q (q.id)}
							<label class="flex items-start gap-2 text-xs text-slate-700">
								<input
									type="checkbox"
									name="questionIds"
									value={q.id}
									class="mt-0.5 rounded border-slate-300 text-[#4F46E5]"
								/>
								<span>
									<span class="font-medium text-slate-900">{q.stem}</span>
									<span class="ml-1.5 font-mono text-[11px] text-slate-500">
										[{q.conceptTitle} · {q.difficulty}]
									</span>
								</span>
							</label>
						{/each}
					</div>
				</div>
			{/if}

			{#if classroomStudents.length > 0}
				<div class="sm:col-span-2">
					<p class="mb-2 text-xs font-medium text-slate-700">
						Assign to Selected Students (leave unchecked for entire classroom)
					</p>
					<div class="flex flex-wrap gap-3 rounded-lg border border-slate-200 p-3">
						{#each classroomStudents as student (student.studentId)}
							<label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
								<input
									type="checkbox"
									name="assignedStudentIds"
									value={student.studentId}
									class="rounded border-slate-300 text-[#4F46E5]"
								/>
								{student.fullName}
							</label>
						{/each}
					</div>
				</div>
			{/if}

			<div class="flex justify-end sm:col-span-2">
				<button
					type="submit"
					class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
				>
					Create &amp; Assign Problem Set
				</button>
			</div>
		</form>
	</Card>

	{#if data.problemSets.length === 0}
		<EmptyState
			title="No targeted problem sets yet"
			description="Create a targeted set above to assign evidence-backed practice to your classroom or selected students."
		/>
	{:else}
		<div class="grid gap-4 md:grid-cols-2">
			{#each data.problemSets as set (set.id)}
				<Card>
					<div class="flex items-start justify-between gap-2">
						<h3 class="text-sm font-semibold text-slate-900">{set.title}</h3>
						<Badge variant="indigo">{set.classroomName}</Badge>
					</div>
					<p class="mt-2 text-xs text-slate-600">{set.rationale}</p>
					<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
						<p class="font-mono text-[11px] text-slate-500">
							{set.targetConceptIds.length} concept(s) · {set.questionIds.length} question(s) ·
							{set.assignedStudentIds.length > 0
								? `${set.assignedStudentIds.length} student(s)`
								: 'Entire classroom'}
							{#if set.dueAt}
								· Due {new Date(set.dueAt).toLocaleDateString()}
							{/if}
						</p>
						<form method="POST" action="?/delete" {@attach enhance()}>
							<input type="hidden" name="id" value={set.id} />
							<button type="submit" class="text-xs text-[#DC2626] hover:underline">Delete</button>
						</form>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
