<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">Assigned Classrooms</h1>
			<p class="mt-1 text-sm text-slate-500">
				Manage rosters, student groups, adjustable friction settings, lectures, assessments, and analytics for classes assigned to you by Admin.
			</p>
		</div>
		<Badge variant="indigo">Admin-Assigned Classes</Badge>
	</div>

	<div class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
		School administrators create classes (grade &amp; subject) and assign teachers. Within your assigned classes, you exclusively own uploading lectures, authoring 5-stage learning content, managing assessments, and running the classification workbench.
	</div>

	{#if form?.error}
		<div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]" role="alert">
			{form.error}
		</div>
	{/if}

	{#if data.classrooms.length === 0}
		<EmptyState
			title="No classrooms assigned yet"
			description="Ask your school administrator to assign you to a class (grade + subject) via the Admin portal."
		/>
	{:else}
		<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
			{#each data.classrooms as classroom (classroom.id)}
				<Card>
					<div class="flex items-start justify-between gap-2">
						<div>
							<a
								href="/classrooms/{classroom.id}"
								class="text-base font-semibold text-slate-900 hover:text-[#4F46E5]"
							>
								{classroom.name}
							</a>
							<p class="mt-0.5 text-xs text-slate-500">
								{classroom.subjectName} · {classroom.levelName} · {classroom.academicPeriod}
							</p>
						</div>
						<Badge variant={classroom.isArchived ? 'neutral' : 'success'}>
							{classroom.isArchived ? 'Archived' : 'Active'}
						</Badge>
					</div>

					<p class="mt-3 text-xs text-slate-600">{classroom.curriculumName}</p>

					<div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
						<span class="font-mono text-slate-700">
							{classroom.studentCount} students · Code: {classroom.inviteCode}
						</span>
						<div class="flex items-center gap-2">
							<a href="/classrooms/{classroom.id}" class="font-medium text-[#4F46E5] hover:underline">
								Open
							</a>
							<form method="POST" action="?/toggleArchive" {@attach enhance()}>
								<input type="hidden" name="classroomId" value={classroom.id} />
								<button type="submit" class="text-slate-500 hover:text-slate-800">
									{classroom.isArchived ? 'Restore' : 'Archive'}
								</button>
							</form>
						</div>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
