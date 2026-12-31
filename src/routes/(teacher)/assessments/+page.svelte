<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();
	let showCreate = $state(false);
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">Assessments</h1>
			<p class="mt-1 text-sm text-slate-500">
				Create, schedule, publish, and review diagnostic, topic, timed, practice, and retention assessments.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (showCreate = !showCreate)}
			class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
		>
			{showCreate ? 'Close' : 'New Assessment'}
		</button>
	</div>

	{#if form?.error}
		<div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]" role="alert">
			{form.error}
		</div>
	{/if}

	{#if showCreate}
		<Card title="Create Assessment Draft">
			<form method="POST" action="?/create" {@attach enhance()} class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="title" class="block text-xs font-medium text-slate-700">Title</label>
					<input id="title" name="title" required class="mt-1 block w-full rounded-lg border-slate-300 text-sm" />
				</div>
				<div>
					<label for="classroomId" class="block text-xs font-medium text-slate-700">Classroom</label>
					<select id="classroomId" name="classroomId" required class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="">Select classroom…</option>
						{#each data.classrooms as c (c.id)}
							<option value={c.id}>{c.name}</option>
						{/each}
					</select>
				</div>
				<div>
					<label for="type" class="block text-xs font-medium text-slate-700">Assessment Type</label>
					<select id="type" name="type" class="mt-1 block w-full rounded-lg border-slate-300 text-sm">
						<option value="DIAGNOSTIC">Diagnostic</option>
						<option value="TOPIC_QUIZ">Topic Quiz</option>
						<option value="MCQ">MCQ</option>
						<option value="TIMED">Timed</option>
						<option value="PRACTICE">Practice</option>
						<option value="RETENTION">Retention Check</option>
					</select>
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label for="durationMinutes" class="block text-xs font-medium text-slate-700">
							Duration (min)
						</label>
						<input
							id="durationMinutes"
							name="durationMinutes"
							type="number"
							min="5"
							max="180"
							value="30"
							class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-sm"
						/>
					</div>
					<div>
						<label for="maxAttempts" class="block text-xs font-medium text-slate-700">
							Max Attempts
						</label>
						<input
							id="maxAttempts"
							name="maxAttempts"
							type="number"
							min="1"
							max="10"
							value="1"
							class="mt-1 block w-full rounded-lg border-slate-300 font-mono text-sm"
						/>
					</div>
				</div>
				<div class="flex justify-end sm:col-span-2">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
					>
						Create Draft
					</button>
				</div>
			</form>
		</Card>
	{/if}

	{#if data.assessments.length === 0}
		<EmptyState
			title="No assessments created yet"
			description="Create an assessment draft to author questions manually or generate drafts with AI review."
		/>
	{:else}
		<Card>
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-slate-200 text-sm">
					<thead>
						<tr class="text-left text-xs font-medium text-slate-500">
							<th class="py-2 pr-4">Title</th>
							<th class="py-2 pr-4">Classroom</th>
							<th class="py-2 pr-4">Type</th>
							<th class="py-2 pr-4">Status</th>
							<th class="py-2 text-right">Actions</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100">
						{#each data.assessments as item (item.id)}
							<tr>
								<td class="py-3 pr-4 font-medium text-slate-900">
									<a href="/assessments/{item.id}" class="hover:text-[#4F46E5]">{item.title}</a>
								</td>
								<td class="py-3 pr-4 text-xs text-slate-600">{item.classroomName}</td>
								<td class="py-3 pr-4 text-xs text-slate-600">{item.type.replaceAll('_', ' ')}</td>
								<td class="py-3 pr-4">
									<Badge
										variant={item.status === 'PUBLISHED'
											? 'success'
											: item.status === 'DRAFT'
												? 'neutral'
												: 'indigo'}
									>
										{item.status}
									</Badge>
								</td>
								<td class="py-3 text-right">
									<div class="inline-flex items-center gap-3 text-xs">
										<a href="/assessments/{item.id}" class="font-medium text-[#4F46E5]">Edit</a>
										<form method="POST" action="?/duplicate" {@attach enhance()}>
											<input type="hidden" name="assessmentId" value={item.id} />
											<button type="submit" class="text-slate-600 hover:text-slate-900">
												Duplicate
											</button>
										</form>
										<form method="POST" action="?/archive" {@attach enhance()}>
											<input type="hidden" name="assessmentId" value={item.id} />
											<button type="submit" class="text-slate-500 hover:text-[#DC2626]">
												Archive
											</button>
										</form>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}
</div>
