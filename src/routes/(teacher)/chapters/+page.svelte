<script lang="ts">
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data }: PageProps = $props();

	let selectedLevelId = $state('');
	let selectedSubjectId = $state('');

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
	<div>
		<h1 class="text-2xl font-semibold text-slate-900">
			Chapter Content &amp; Classification Workbench
		</h1>
		<p class="mt-1 text-sm text-slate-500">
			Navigate Grade → Subject → Chapter to manage source PDFs, 5-stage learning content, Foundation/Maze readiness, and the Mathematical Reasoning Model.
		</p>
	</div>

	<Card title="Select Grade → Subject → Chapter">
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
			title="No chapters available in your authorized scope"
			description="Chapters appear here once your classrooms are linked to a published curriculum."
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
