<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();
	let showCreateForm = $state(false);
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">Classrooms</h1>
			<p class="mt-1 text-sm text-slate-500">
				Manage your assigned classrooms, student rosters, enrollment requests, and friction settings.
			</p>
		</div>
		{#if data.canCreateClassrooms}
			<button
				type="button"
				onclick={() => (showCreateForm = !showCreateForm)}
				class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
			>
				{showCreateForm ? 'Close Form' : 'New Classroom'}
			</button>
		{/if}
	</div>

	{#if form?.error}
		<div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]" role="alert">
			{form.error}
		</div>
	{/if}

	{#if showCreateForm}
		<Card title="Create Classroom" subtitle="Assigned to your institution and curriculum scope.">
			<form method="POST" action="?/create" {@attach enhance()} class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="name" class="block text-xs font-medium text-slate-700">Classroom Name</label>
					<input
						id="name"
						name="name"
						required
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
						placeholder="Grade 10 Algebra — Section A"
					/>
				</div>
				<div>
					<label for="academicPeriod" class="block text-xs font-medium text-slate-700">
						Academic Period
					</label>
					<input
						id="academicPeriod"
						name="academicPeriod"
						required
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
						placeholder="2026–2027 Term 1"
					/>
				</div>
				<div>
					<label for="curriculumId" class="block text-xs font-medium text-slate-700">Curriculum</label>
					<select id="curriculumId" name="curriculumId" required class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="">Select curriculum…</option>
						{#each data.options.curricula as item (item.id)}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				</div>
				<div>
					<label for="subjectId" class="block text-xs font-medium text-slate-700">Subject</label>
					<select id="subjectId" name="subjectId" required class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="">Select subject…</option>
						{#each data.options.subjects as item (item.id)}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				</div>
				<div>
					<label for="academicLevelId" class="block text-xs font-medium text-slate-700">
						Academic Level
					</label>
					<select id="academicLevelId" name="academicLevelId" required class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="">Select level…</option>
						{#each data.options.levels as item (item.id)}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				</div>
				<div>
					<label for="enrollmentStatus" class="block text-xs font-medium text-slate-700">
						Enrollment Status
					</label>
					<select id="enrollmentStatus" name="enrollmentStatus" class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="INVITE_ONLY">Invite Only</option>
						<option value="OPEN">Open</option>
						<option value="CLOSED">Closed</option>
					</select>
				</div>
				<div class="sm:col-span-2">
					<label for="description" class="block text-xs font-medium text-slate-700">Description</label>
					<textarea
						id="description"
						name="description"
						rows="2"
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
					></textarea>
				</div>
				<div class="flex justify-end sm:col-span-2">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
					>
						Create Classroom
					</button>
				</div>
			</form>
		</Card>
	{/if}

	{#if data.classrooms.length === 0}
		<EmptyState
			title="No classrooms assigned yet"
			description="Create your first classroom or contact your institution administrator to be assigned."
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
