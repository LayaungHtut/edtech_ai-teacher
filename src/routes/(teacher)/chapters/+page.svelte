<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	let selectedLevelId = $state('');
	let selectedSubjectId = $state('');
	let showCreateChapter = $state(false);

	const uniqueLevels = $derived.by(() => {
		const map = new Map<string, string>();
		for (const c of data.chapters) map.set(c.levelId, c.levelName);
		return Array.from(map, ([id, name]) => ({ id, name }));
	});

	const uniqueSubjects = $derived.by(() => {
		const map = new Map<string, { id: string; name: string; curriculumName: string }>();
		for (const c of data.chapters) {
			if (selectedLevelId && c.levelId !== selectedLevelId) continue;
			map.set(c.subjectId, {
				id: c.subjectId,
				name: c.subjectName,
				curriculumName: c.curriculumName
			});
		}
		return Array.from(map.values());
	});

	const filteredChapters = $derived(
		data.chapters.filter((c) => {
			if (selectedLevelId && c.levelId !== selectedLevelId) return false;
			if (selectedSubjectId && c.subjectId !== selectedSubjectId) return false;
			return true;
		})
	);
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">
				Chapter Content &amp; Classification Workbench
			</h1>
			<p class="mt-1 text-sm text-slate-500">
				Scoped to your Admin-assigned classes (Grade → Subject → Chapter). Upload lectures, author 5-stage learning content, configure Foundation/Maze, and classify textbook questions.
			</p>
		</div>
		{#if data.assignedRooms.length > 0}
			<button
				type="button"
				onclick={() => (showCreateChapter = !showCreateChapter)}
				class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
			>
				{showCreateChapter ? 'Close Form' : '+ Add Chapter to Assigned Class'}
			</button>
		{/if}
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

	{#if showCreateChapter}
		<Card
			title="Create Chapter for Assigned Class"
			subtitle="Teachers can organize chapters directly under their assigned class's grade & subject."
		>
			<form method="POST" action="?/createChapter" {@attach enhance()} class="grid gap-3 sm:grid-cols-2">
				<select name="classroomId" required class="rounded-lg border-slate-300 text-xs">
					<option value="">Select assigned class…</option>
					{#each data.assignedRooms as room (room.id)}
						<option value={room.id}>
							{room.name} ({room.levelName ?? 'Grade'} · {room.subjectName ?? 'Subject'})
						</option>
					{/each}
				</select>
				<input
					name="code"
					required
					placeholder="Chapter code (e.g., CH-5)"
					class="rounded-lg border-slate-300 font-mono text-xs"
				/>
				<input
					name="title"
					required
					placeholder="Chapter title (e.g., Permutations and Combinations)"
					class="rounded-lg border-slate-300 text-xs sm:col-span-2"
				/>
				<textarea
					name="description"
					rows="2"
					placeholder="Optional chapter overview…"
					class="rounded-lg border-slate-300 text-xs sm:col-span-2"
				></textarea>
				<div class="flex justify-end sm:col-span-2">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
					>
						Create Chapter
					</button>
				</div>
			</form>
		</Card>
	{/if}

	<Card title="Filter by Grade → Subject">
		<div class="grid gap-3 sm:grid-cols-2">
			<div>
				<label for="grade-filter" class="block text-xs font-medium text-slate-700">1. Grade / Academic Level</label>
				<select
					id="grade-filter"
					bind:value={selectedLevelId}
					onchange={() => (selectedSubjectId = '')}
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				>
					<option value="">All Grades ({uniqueLevels.length})</option>
					{#each uniqueLevels as lvl (lvl.id)}
						<option value={lvl.id}>{lvl.name}</option>
					{/each}
				</select>
			</div>

			<div>
				<label for="subject-filter" class="block text-xs font-medium text-slate-700">2. Subject</label>
				<select
					id="subject-filter"
					bind:value={selectedSubjectId}
					class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
				>
					<option value="">All Subjects ({uniqueSubjects.length})</option>
					{#each uniqueSubjects as sub (sub.id)}
						<option value={sub.id}>{sub.name} · {sub.curriculumName}</option>
					{/each}
				</select>
			</div>
		</div>
	</Card>

	{#if filteredChapters.length === 0}
		<EmptyState
			title="No chapters available in your assigned classes"
			description={data.assignedRooms.length === 0
				? 'Ask your school administrator to assign you to a class (grade + subject) first.'
				: 'Click "+ Add Chapter to Assigned Class" above to start uploading lectures and 5-stage content.'}
		/>
	{:else}
		<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
			{#each filteredChapters as ch (ch.chapterId)}
				<Card>
					<div class="flex items-start justify-between gap-2">
						<div>
							<p class="font-mono text-[11px] text-slate-500">
								{ch.levelName} · {ch.subjectName} · {ch.chapterCode}
							</p>
							<a
								href="/chapters/{ch.chapterId}"
								class="mt-1 block text-base font-semibold text-slate-900 hover:text-[#4F46E5]"
							>
								{ch.chapterTitle}
							</a>
						</div>
						<Badge variant={ch.chapterStatus === 'published' ? 'success' : 'neutral'}>
							{ch.chapterStatus}
						</Badge>
					</div>
					<p class="mt-2 text-xs text-slate-500">{ch.curriculumName}</p>
					<div class="mt-4 flex justify-end border-t border-slate-100 pt-3">
						<a
							href="/chapters/{ch.chapterId}"
							class="rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
						>
							Open Chapter Workbench →
						</a>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
