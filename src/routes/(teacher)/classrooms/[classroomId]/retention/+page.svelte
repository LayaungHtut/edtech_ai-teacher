<script lang="ts">
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import EChart from '#lib/components/charts/EChart.svelte';

	let { data }: PageProps = $props();

	const completedReviews = $derived(
		data.reviews.filter((r) => r.retentionScorePercent != null)
	);

	const decayChartOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		grid: { left: 48, right: 20, top: 20, bottom: 40 },
		xAxis: {
			type: 'category',
			data: completedReviews.map((r) => new Date(r.scheduledFor).toLocaleDateString())
		},
		yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
		series: [
			{
				name: 'Retention Score',
				type: 'line',
				smooth: true,
				data: completedReviews.map((r) => Math.round(r.retentionScorePercent ?? 0)),
				itemStyle: { color: '#4F46E5' },
				areaStyle: { color: 'rgba(79, 70, 229, 0.12)' }
			}
		]
	});
</script>

<div class="space-y-6">
	<div>
		<a href="/classrooms/{data.classroom.id}" class="text-xs font-medium text-[#4F46E5] hover:underline">
			← Back to {data.classroom.name}
		</a>
		<h1 class="mt-1 text-2xl font-semibold text-slate-900">
			Memory Decay &amp; Retention — {data.classroom.name}
		</h1>
		<p class="mt-1 text-sm text-slate-500">
			Scheduled by the shared spaced-repetition contract. Mastery measures current demonstration; Retention measures durability after time has passed.
		</p>
	</div>

	<div class="grid gap-4 sm:grid-cols-2">
		<Card>
			<p class="text-xs font-medium text-slate-500">Overdue Reviews</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-[#DC2626] tabular-nums">
				{data.overdueCount}
			</p>
		</Card>
		<Card>
			<p class="text-xs font-medium text-slate-500">At-Risk Concepts</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-[#F59E0B] tabular-nums">
				{data.atRiskCount}
			</p>
		</Card>
	</div>

	<Card title="Memory Decay Chart">
		<EChart
			option={decayChartOption}
			empty={completedReviews.length === 0}
			emptyText="No completed retention checks recorded yet."
			ariaLabel="Line chart showing classroom retention scores over time"
		/>
	</Card>

	<Card title="Scheduled &amp; Recent Retention Reviews">
		{#if data.reviews.length === 0}
			<EmptyState
				title="No retention reviews scheduled"
				description="Spaced-repetition reviews will appear here once students complete initial concept mastery checks."
			/>
		{:else}
			<ul class="divide-y divide-slate-100 text-sm">
				{#each data.reviews as rev (rev.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-3">
						<div>
							<a href="/students/{rev.studentId}" class="font-medium text-slate-900 hover:text-[#4F46E5]">
								{rev.studentName}
							</a>
							<p class="text-xs text-slate-500">
								{rev.conceptTitle} · Due {new Date(rev.scheduledFor).toLocaleDateString()}
							</p>
						</div>
						<div class="flex items-center gap-2">
							{#if rev.retentionScorePercent != null}
								<span class="font-mono text-xs text-slate-700">
									{Math.round(rev.retentionScorePercent)}%
								</span>
							{/if}
							<Badge variant={rev.isAtRisk ? 'error' : rev.completedAt ? 'success' : 'warning'}>
								{rev.isAtRisk ? 'At Risk' : rev.completedAt ? 'Completed' : 'Scheduled'}
							</Badge>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</Card>
</div>
