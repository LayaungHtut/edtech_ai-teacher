<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	function toDatetimeLocal(iso: string | null): string {
		if (!iso) return '';
		return iso.slice(0, 16);
	}
</script>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-slate-900">Intervention Review Signals</h1>
		<p class="mt-1 text-sm text-slate-500">
			Indicators (repeated conceptual errors, prerequisite gaps, overdue retention, hint dependency, inactivity) are review signals to guide support—never judgments about student ability.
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

	{#if data.interventions.length === 0}
		<EmptyState
			title="No active intervention signals"
			description="When learning evidence indicates a student may benefit from teacher follow-up, signals will appear here."
		/>
	{:else}
		<div class="space-y-4">
			{#each data.interventions as item (item.id)}
				<Card>
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div>
							<a
								href="/students/{item.studentId}"
								class="text-base font-semibold text-slate-900 hover:text-[#4F46E5]"
							>
								{item.studentName}
							</a>
							<p class="text-xs text-slate-500">
								{item.classroomName} · Signal: {item.signalType.replaceAll('_', ' ')}
							</p>
						</div>
						<Badge
							variant={item.status === 'RESOLVED'
								? 'success'
								: item.status === 'OPEN'
									? 'warning'
									: 'indigo'}
						>
							{item.status.replaceAll('_', ' ')}
						</Badge>
					</div>

					<p class="mt-3 text-sm text-slate-800">{item.signalSummary}</p>
					<p class="mt-1 text-xs text-slate-600">
						<span class="font-semibold">Supporting Evidence:</span>
						{item.supportingEvidence}
					</p>

					<form
						method="POST"
						action="?/update"
						{@attach enhance()}
						class="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3"
					>
						<input type="hidden" name="interventionId" value={item.id} />
						<div>
							<label for="status-{item.id}" class="block text-[11px] font-medium text-slate-600">
								Review Status
							</label>
							<select
								id="status-{item.id}"
								name="status"
								value={item.status}
								class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
							>
								<option value="OPEN">Open (Needs Review)</option>
								<option value="REVIEWED">Marked Reviewed</option>
								<option value="IN_PROGRESS">Support In Progress</option>
								<option value="RESOLVED">Outcome Resolved</option>
							</select>
						</div>
						<div>
							<label for="followup-{item.id}" class="block text-[11px] font-medium text-slate-600">
								Schedule Follow-Up
							</label>
							<input
								id="followup-{item.id}"
								name="followUpAt"
								type="datetime-local"
								value={toDatetimeLocal(item.followUpAt)}
								class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
							/>
						</div>
						<div>
							<label for="notes-{item.id}" class="block text-[11px] font-medium text-slate-600">
								Teacher Notes
							</label>
							<input
								id="notes-{item.id}"
								name="teacherNotes"
								value={item.teacherNotes ?? ''}
								placeholder="Teacher review notes…"
								class="mt-1 block w-full rounded-lg border-slate-300 text-xs"
							/>
						</div>
						<input
							name="outcomeNotes"
							value={item.outcomeNotes ?? ''}
							placeholder="Outcome tracking notes…"
							class="rounded-lg border-slate-300 text-xs sm:col-span-3"
						/>
						<div class="flex flex-wrap items-center justify-end gap-2 sm:col-span-3">
							<button
								type="submit"
								class="rounded-lg bg-[#4F46E5] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
							>
								Save Review Update
							</button>
						</div>
					</form>

					<div class="mt-2 flex justify-end">
						<form method="POST" action="?/assignPractice" {@attach enhance()}>
							<input type="hidden" name="interventionId" value={item.id} />
							<button
								type="submit"
								class="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-[#4F46E5] hover:bg-indigo-100"
							>
								+ Assign Targeted Practice Set
							</button>
						</form>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
