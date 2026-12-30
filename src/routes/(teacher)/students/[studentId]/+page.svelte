<script lang="ts">
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import EChart from '#lib/components/charts/EChart.svelte';

	let { data }: PageProps = $props();

	const totalLearningMinutes = $derived(
		data.mastery.reduce((sum, m) => sum + m.learningMinutes, 0)
	);

	const masteryRetentionChart = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		legend: { bottom: 0, textStyle: { fontSize: 11 } },
		grid: { left: 42, right: 16, top: 20, bottom: 52 },
		xAxis: {
			type: 'category',
			data: data.mastery.map((m) => m.conceptTitle),
			axisLabel: { fontSize: 11, rotate: 15 }
		},
		yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
		series: [
			{
				name: 'Mastery (Now)',
				type: 'bar',
				data: data.mastery.map((m) => Math.round(m.masteryPercent)),
				itemStyle: { color: '#4F46E5', borderRadius: [4, 4, 0, 0] }
			},
			{
				name: 'Retention (Over Time)',
				type: 'line',
				smooth: true,
				data: data.mastery.map((m) => Math.round(m.retentionPercent)),
				itemStyle: { color: '#16A34A' }
			}
		]
	});

	function mistakeVariant(status: string): 'error' | 'warning' | 'indigo' | 'success' | 'neutral' {
		switch (status) {
			case 'ACTIVE':
			case 'NEEDS_REVIEW_AGAIN':
				return 'error';
			case 'IMPROVING':
				return 'warning';
			case 'AWAITING_VERIFICATION':
				return 'indigo';
			case 'RESOLVED':
				return 'success';
			default:
				return 'neutral';
		}
	}
</script>

<div class="space-y-6">
	<div>
		<a href="/classrooms" class="text-xs font-medium text-[#4F46E5] hover:underline">
			← Back to Classrooms
		</a>
		<h1 class="mt-1 text-2xl font-semibold text-slate-900">
			{data.student?.fullName ?? 'Student Profile'}
		</h1>
		<p class="mt-1 text-sm text-slate-500">
			{data.student?.email} · Enrolled in {data.enrollments.map((e) => e.classroomName).join(', ')} ·
			Total Learning Time: <span class="font-mono font-medium text-slate-800">{totalLearningMinutes} min</span>
		</p>
	</div>

	<!-- Mastery vs Retention Chart + Hint/Confidence Signals -->
	<div class="grid gap-6 lg:grid-cols-3">
		<Card
			title="Mastery vs. Retention Profile"
			subtitle="Mastery = demonstrated now; Retention = demonstrated after elapsed time."
			class="lg:col-span-2"
		>
			<EChart
				option={masteryRetentionChart}
				empty={data.mastery.length === 0}
				emptyText="No concept evaluations recorded for this student yet."
				ariaLabel="Chart comparing student mastery and retention across concepts"
			/>
		</Card>

		<Card
			title="Hint Usage &amp; Confidence Signals"
			subtitle="Confidence (Guessing / Somewhat sure / Sure) is contextual evidence, never standalone mastery proof."
		>
			<div class="space-y-4">
				<div>
					<h3 class="text-xs font-semibold text-slate-700">Hint Usage Distribution</h3>
					{#if data.hintSummary.length === 0}
						<p class="mt-1 text-xs text-slate-500">No hint usage recorded yet.</p>
					{:else}
						<ul class="mt-2 space-y-1.5 text-xs">
							{#each data.hintSummary as h (h.hintLevel)}
								<li class="flex items-center justify-between">
									<span class="text-slate-600">
										{h.hintLevel === 0
											? 'No hint used'
											: h.hintLevel === 1
												? 'Level 1 — Minimum hint'
												: h.hintLevel === 2
													? 'Level 2 — Partial solution'
													: 'Level 3 — Full solution'}
									</span>
									<span class="font-mono font-semibold text-slate-900">{h.total}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>

				<div class="border-t border-slate-100 pt-3">
					<h3 class="text-xs font-semibold text-slate-700">Self-Reported Confidence</h3>
					{#if data.confidenceSummary.length === 0}
						<p class="mt-1 text-xs text-slate-500">No confidence responses recorded yet.</p>
					{:else}
						<div class="mt-2 flex flex-wrap gap-2">
							{#each data.confidenceSummary as c (c.confidence)}
								<Badge variant="neutral">
									{c.confidence.replaceAll('_', ' ')}: {c.total}
								</Badge>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</Card>
	</div>

	<!-- Concept Mastery vs Retention Table -->
	<Card
		title="Concept Mastery vs. Retention Details"
		subtitle="Time pressure is isolated separately from conceptual mastery."
	>
		{#if data.mastery.length === 0}
			<EmptyState
				title="No concept evaluations recorded yet"
				description="Concept mastery and retention metrics will appear once this student completes evaluations."
			/>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-slate-200 text-sm">
					<thead>
						<tr class="text-left text-xs font-medium text-slate-500">
							<th class="py-2 pr-4">Concept</th>
							<th class="py-2 pr-4">Mastery (Now)</th>
							<th class="py-2 pr-4">Retention (Over Time)</th>
							<th class="py-2 pr-4">Learning Time</th>
							<th class="py-2">Time Pressure Signal</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100">
						{#each data.mastery as row (row.conceptId)}
							<tr>
								<td class="py-3 pr-4 font-medium text-slate-900">{row.conceptTitle}</td>
								<td class="py-3 pr-4 font-mono text-xs text-[#4F46E5]">
									{Math.round(row.masteryPercent)}%
								</td>
								<td class="py-3 pr-4 font-mono text-xs text-[#16A34A]">
									{Math.round(row.retentionPercent)}%
								</td>
								<td class="py-3 pr-4 font-mono text-xs text-slate-600">
									{row.learningMinutes} min
								</td>
								<td class="py-3">
									{#if row.timePressureFlag}
										<Badge variant="warning">Ran out of time noted</Badge>
									{:else}
										<Badge variant="neutral">None</Badge>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</Card>

	<!-- Recent Assessment History -->
	<Card title="Recent Assessment History ({data.attempts.length})">
		{#if data.attempts.length === 0}
			<EmptyState
				title="No assessment attempts yet"
				description="Completed diagnostic, topic, timed, and retention assessments will appear here."
			/>
		{:else}
			<ul class="divide-y divide-slate-100 text-sm">
				{#each data.attempts as attempt (attempt.attemptId)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
						<div>
							<a
								href="/assessments/{attempt.assessmentId}/submissions"
								class="font-medium text-slate-900 hover:text-[#4F46E5]"
							>
								{attempt.assessmentTitle}
							</a>
							<p class="text-xs text-slate-500">
								{attempt.assessmentType.replaceAll('_', ' ')} ·
								{Math.round(attempt.durationSeconds / 60)} min
							</p>
						</div>
						<Badge
							variant={(attempt.scorePercent ?? 0) >= 75
								? 'success'
								: (attempt.scorePercent ?? 0) >= 50
									? 'warning'
									: 'error'}
						>
							{attempt.scorePercent != null ? `${Math.round(attempt.scorePercent)}%` : 'In progress'}
						</Badge>
					</li>
				{/each}
			</ul>
		{/if}
	</Card>

	<!-- Individual Mistakes Map -->
	<Card
		title="Individual Mistakes Map"
		subtitle="Supporting evidence & possible prerequisite gaps (uncertain diagnoses are presented as hypotheses, not facts). Resolution requires unseen questions, hint restrictions, and a retention check."
	>
		{#if data.mistakes.length === 0}
			<EmptyState
				title="No active or historical mistakes recorded"
				description="Diagnosed errors and prerequisite hypotheses will populate here as the student practices."
			/>
		{:else}
			<div class="space-y-4">
				{#each data.mistakes as mistake (mistake.id)}
					<div class="rounded-xl border border-slate-200 p-4">
						<div class="flex flex-wrap items-start justify-between gap-2">
							<div>
								<h3 class="text-sm font-semibold text-slate-900">{mistake.conceptTitle}</h3>
								<p class="mt-0.5 text-xs text-slate-500">
									Primary: {mistake.primaryErrorCategory.replaceAll('_', ' ')}
									{#if mistake.secondaryErrorCategory}
										· Secondary: {mistake.secondaryErrorCategory.replaceAll('_', ' ')}
									{/if}
									· Frequency: <span class="font-mono">{mistake.frequency}</span>
								</p>
							</div>
							<Badge variant={mistakeVariant(mistake.status)}>
								{mistake.status.replaceAll('_', ' ')}
							</Badge>
						</div>

						<p class="mt-2 text-xs text-slate-700">
							<span class="font-semibold">Supporting Evidence:</span>
							{mistake.supportingEvidence}
						</p>
						<p class="mt-1 text-xs text-slate-600">
							<span class="font-semibold">Recommended Practice:</span>
							{mistake.recommendedPractice}
						</p>
						<div class="mt-3 flex flex-wrap gap-3 font-mono text-[11px] text-slate-500">
							<span>Unseen verifications: {mistake.unseenVerificationCount}</span>
							<span>Retention check: {mistake.retentionVerified ? 'Passed' : 'Pending'}</span>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</Card>

	<!-- Chronological Learning History -->
	<Card
		title="Learning History Timeline"
		subtitle="Initial assessment → Mistake identification → Possible prerequisite diagnosis → Teaching mode → Practice → Hints → Reevaluation → Mastery updates → Retention checks."
	>
		{#if data.history.length === 0}
			<EmptyState
				title="No timeline events recorded yet"
				description="Each step in the student's learning cycle will be logged here with inspectable evidence."
			/>
		{:else}
			<ol class="space-y-3 border-l-2 border-indigo-100 pl-4">
				{#each data.history as event (event.id)}
					<li class="relative">
						<span class="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#4F46E5]"></span>
						<div class="flex flex-wrap items-center justify-between gap-2">
							<p class="text-xs font-semibold text-slate-900">
								<span class="mr-1.5 font-mono text-[11px] text-[#4F46E5]">
									[{event.stage.replaceAll('_', ' ')}]
								</span>
								{event.title}
							</p>
							<span class="font-mono text-[11px] text-slate-400">
								{new Date(event.occurredAt).toLocaleDateString()}
							</span>
						</div>
						<p class="mt-1 text-xs text-slate-600">{event.evidenceDetail}</p>
					</li>
				{/each}
			</ol>
		{/if}
	</Card>
</div>
