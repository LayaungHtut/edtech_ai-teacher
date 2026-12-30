<script lang="ts">
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import EChart from '#lib/components/charts/EChart.svelte';

	let { data }: PageProps = $props();

	const weaknessChartOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		grid: { left: 48, right: 20, top: 20, bottom: 56 },
		xAxis: {
			type: 'category',
			data: data.conceptWeaknesses.map((c) => c.conceptTitle),
			axisLabel: { fontSize: 11, rotate: 18 }
		},
		yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
		series: [
			{
				name: 'Average Mastery',
				type: 'bar',
				data: data.conceptWeaknesses.map((c) => c.avgMastery),
				itemStyle: { color: '#DC2626', borderRadius: [4, 4, 0, 0] }
			}
		]
	});
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<a href="/classrooms/{data.classroom.id}" class="text-xs font-medium text-[#4F46E5] hover:underline">
				← Back to {data.classroom.name}
			</a>
			<h1 class="mt-1 text-2xl font-semibold text-slate-900">
				Class Mistakes Map — {data.classroom.name}
			</h1>
			<p class="mt-1 text-sm text-slate-500">
				Privacy-aware aggregation of low-mastery concepts, common misconception tags, and possible prerequisite weaknesses.
			</p>
		</div>

		<form method="GET" class="flex flex-wrap items-center gap-2">
			<select
				name="conceptId"
				aria-label="Filter by concept"
				value={data.filters.conceptId}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700"
			>
				<option value="">All Concepts</option>
				{#each data.filterConcepts as c (c.id)}
					<option value={c.id}>{c.title}</option>
				{/each}
			</select>
			<input
				type="date"
				name="from"
				aria-label="From date"
				value={data.filters.from}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700"
			/>
			<input
				type="date"
				name="to"
				aria-label="To date"
				value={data.filters.to}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700"
			/>
			<button
				type="submit"
				class="rounded-lg bg-[#4F46E5] px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
			>
				Filter
			</button>
		</form>
	</div>

	<Card title="Lowest-Mastery Concepts">
		<EChart
			option={weaknessChartOption}
			empty={data.conceptWeaknesses.length === 0}
			emptyText="No concept mastery data recorded for this classroom and filter."
			ariaLabel="Bar chart of lowest mastery concepts in this classroom"
		/>
	</Card>

	<div class="grid gap-6 lg:grid-cols-2">
		<Card title="Common Misconception Tags" subtitle="Aggregated evidence across enrolled students.">
			{#if data.misconceptionSummary.length === 0}
				<EmptyState
					title="No misconception patterns aggregated yet"
					description="As students submit assessments and practice, recurring misconception tags will appear here."
				/>
			{:else}
				<ul class="divide-y divide-slate-100">
					{#each data.misconceptionSummary as item (item.code)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-3">
							<div>
								<p class="text-sm font-medium text-slate-900">{item.label}</p>
								<p class="font-mono text-xs text-slate-500">{item.code}</p>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="warning">{item.affectedStudents} students affected</Badge>
								<Badge variant="error">{item.totalOccurrences} occurrences</Badge>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>

		<Card
			title="Possible Prerequisite Weaknesses"
			subtitle="Hypothesized upstream prerequisite gaps linked to active class mistakes."
		>
			{#if data.prerequisiteWeaknesses.length === 0}
				<EmptyState
					title="No prerequisite gap hypotheses yet"
					description="When recurring mistakes point to an upstream prerequisite concept, aggregated evidence will appear here."
				/>
			{:else}
				<ul class="divide-y divide-slate-100">
					{#each data.prerequisiteWeaknesses as pre (pre.prerequisiteId)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-3">
							<a
								href="/curriculum?conceptId={pre.prerequisiteId}"
								class="text-sm font-medium text-slate-900 hover:text-[#4F46E5]"
							>
								{pre.prerequisiteTitle}
							</a>
							<div class="flex items-center gap-2">
								<Badge variant="indigo">{pre.linkedStudentCount} students</Badge>
								<Badge variant="warning">{pre.evidenceCount} linked errors</Badge>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	</div>
</div>
