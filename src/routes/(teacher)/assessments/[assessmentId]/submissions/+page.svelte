<script lang="ts">
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data }: PageProps = $props();
</script>

<div class="space-y-6">
	<div>
		<a
			href="/assessments/{data.assessment.id}"
			class="text-xs font-medium text-[#4F46E5] hover:underline"
		>
			← Back to {data.assessment.title}
		</a>
		<h1 class="mt-1 text-2xl font-semibold text-slate-900">
			Submissions &amp; Diagnostic Review
		</h1>
		<p class="mt-1 text-sm text-slate-500">
			Inspect per-question error classifications, hint usage, and confidence signals (confidence is contextual evidence, not standalone mastery proof).
		</p>
	</div>

	{#if data.attempts.length === 0}
		<EmptyState
			title="No student submissions yet"
			description="Once students complete this assessment, their diagnostic responses will appear here."
		/>
	{:else}
		<div class="space-y-4">
			{#each data.attempts as attempt (attempt.attemptId)}
				<Card>
					<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
						<div>
							<a
								href="/students/{attempt.studentId}"
								class="text-base font-semibold text-slate-900 hover:text-[#4F46E5]"
							>
								{attempt.studentName}
							</a>
							<p class="font-mono text-xs text-slate-500">
								Duration: {Math.round(attempt.durationSeconds / 60)} min ·
								{attempt.submittedAt
									? `Submitted ${new Date(attempt.submittedAt).toLocaleString()}`
									: 'In progress'}
							</p>
						</div>
						<Badge
							variant={(attempt.scorePercent ?? 0) >= 75
								? 'success'
								: (attempt.scorePercent ?? 0) >= 50
									? 'warning'
									: 'error'}
						>
							{attempt.scorePercent != null ? `${Math.round(attempt.scorePercent)}%` : 'Pending'}
						</Badge>
					</div>

					{#if attempt.responses.length === 0}
						<p class="mt-3 text-xs text-slate-500">No item-level responses recorded yet.</p>
					{:else}
						<div class="mt-3 space-y-2.5">
							{#each attempt.responses as resp, i (resp.id)}
								<div class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
									<div class="flex flex-wrap items-start justify-between gap-2">
										<p class="font-medium text-slate-900">
											<span class="font-mono text-slate-500">#{i + 1}</span>
											{resp.questionStem}
										</p>
										<Badge variant={resp.isCorrect ? 'success' : 'error'}>
											{resp.isCorrect ? 'Correct' : 'Incorrect'}
										</Badge>
									</div>
									<div class="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
										<span class="font-mono">
											Selected: {resp.selectedOptionKey ?? '—'} (Key: {resp.correctOptionKey})
										</span>
										<span>·</span>
										<span class="font-mono">Hint level: {resp.hintLevelUsed}</span>
										<span>·</span>
										<span class="font-mono">Time: {resp.timeSpentSeconds}s</span>
										{#if resp.confidenceLevel}
											<span>·</span>
											<span>Confidence: {resp.confidenceLevel.replaceAll('_', ' ')}</span>
										{/if}
									</div>
									{#if resp.primaryErrorCategory}
										<div class="mt-2 flex flex-wrap gap-1.5">
											<Badge variant="warning">
												Primary: {resp.primaryErrorCategory.replaceAll('_', ' ')}
											</Badge>
											{#if resp.secondaryErrorCategory}
												<Badge variant="neutral">
													Secondary: {resp.secondaryErrorCategory.replaceAll('_', ' ')}
												</Badge>
											{/if}
										</div>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</Card>
			{/each}
		</div>
	{/if}
</div>
