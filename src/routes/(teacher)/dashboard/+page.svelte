<script lang="ts">
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import EChart from '#lib/components/charts/EChart.svelte';

	let { data }: PageProps = $props();

	const masteryChartOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		legend: { bottom: 0, textStyle: { fontSize: 11 } },
		grid: { left: 40, right: 16, top: 20, bottom: 48 },
		xAxis: {
			type: 'category',
			data: data.masteryByConcept.map((c) => c.conceptTitle),
			axisLabel: { fontSize: 11, interval: 0, rotate: 15 }
		},
		yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
		series: [
			{
				name: 'Mastery (Now)',
				type: 'bar',
				data: data.masteryByConcept.map((c) => c.avgMastery),
				itemStyle: { color: '#4F46E5', borderRadius: [4, 4, 0, 0] }
			},
			{
				name: 'Retention (Over Time)',
				type: 'bar',
				data: data.masteryByConcept.map((c) => c.avgRetention),
				itemStyle: { color: '#16A34A', borderRadius: [4, 4, 0, 0] }
			}
		]
	});

	const errorTrendOption = $derived<EChartsOption>({
		tooltip: { trigger: 'item' },
		legend: { bottom: 0, textStyle: { fontSize: 11 } },
		series: [
			{
				name: 'Error Classifications',
				type: 'pie',
				radius: ['42%', '68%'],
				center: ['50%', '44%'],
				data: data.errorCategoryCounts.map((item) => ({
					name: item.category.replaceAll('_', ' '),
					value: item.total
				})),
				color: ['#DC2626', '#F59E0B', '#4F46E5', '#64748B']
			}
		]
	});
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">Teacher Dashboard</h1>
			<p class="mt-1 text-sm text-slate-500">
				Live classroom mastery, misconception evidence, retention reviews, and intervention signals.
			</p>
		</div>

		<form method="GET" class="flex flex-wrap items-center gap-2">
			<select
				name="subjectId"
				aria-label="Filter by subject"
				value={data.filters.subjectId ?? ''}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
			>
				<option value="">All Subjects</option>
				{#each data.filterOptions.subjects as subject (subject.id)}
					<option value={subject.id}>{subject.name}</option>
				{/each}
			</select>

			<select
				name="curriculumId"
				aria-label="Filter by curriculum"
				value={data.filters.curriculumId ?? ''}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
			>
				<option value="">All Curricula</option>
				{#each data.filterOptions.curricula as curr (curr.id)}
					<option value={curr.id}>{curr.name}</option>
				{/each}
			</select>

			<input
				type="date"
				name="from"
				aria-label="From date"
				value={data.filters.from ?? ''}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
			/>
			<input
				type="date"
				name="to"
				aria-label="To date"
				value={data.filters.to ?? ''}
				class="rounded-lg border-slate-200 bg-white text-xs text-slate-700 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
			/>
			<button
				type="submit"
				class="rounded-lg bg-[#4F46E5] px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
			>
				Apply Filters
			</button>
		</form>
	</div>

	<!-- KPI Row -->
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<Card>
			<p class="text-xs font-medium text-slate-500">Classrooms &amp; Students</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
				{data.kpis.classroomCount}
				<span class="text-sm font-normal text-slate-500">/ {data.kpis.studentCount} students</span>
			</p>
		</Card>
		<Card>
			<p class="text-xs font-medium text-slate-500">Average Classroom Mastery</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-[#4F46E5] tabular-nums">
				{data.kpis.avgMasteryPercent}%
			</p>
		</Card>
		<Card>
			<p class="text-xs font-medium text-slate-500">Intervention Review Signals</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-[#F59E0B] tabular-nums">
				{data.kpis.interventionCount}
			</p>
		</Card>
		<Card>
			<p class="text-xs font-medium text-slate-500">Overdue Retention Reviews</p>
			<p class="mt-2 font-mono text-2xl font-semibold text-[#DC2626] tabular-nums">
				{data.kpis.overdueReviews}
			</p>
		</Card>
	</div>

	<!-- Charts Row -->
	<div class="grid gap-6 lg:grid-cols-3">
		<Card
			title="Mastery vs. Retention by Concept"
			subtitle="Mastery measures current demonstration; Retention measures durability over time."
			class="lg:col-span-2"
		>
			<EChart
				option={masteryChartOption}
				empty={data.masteryByConcept.length === 0}
				emptyText="No student mastery records found yet for the selected scope."
				ariaLabel="Bar chart comparing classroom mastery and retention across concepts"
			/>
		</Card>

		<Card
			title="Error Classification Breakdown"
			subtitle="Time pressure is tracked separately from conceptual mastery."
		>
			<EChart
				option={errorTrendOption}
				empty={data.errorCategoryCounts.length === 0}
				emptyText="No classified student errors in this date range."
				ariaLabel="Donut chart of the four error classifications"
			/>
		</Card>
	</div>

	<!-- Bottom Lists -->
	<div class="grid gap-6 lg:grid-cols-2">
		<Card
			title="Common Misconception Evidence"
			subtitle="Recurring distractor and diagnostic patterns (evidence, not standalone proof)."
		>
			{#if data.commonMisconceptions.length === 0}
				<EmptyState
					title="No recurring misconceptions recorded"
					description="Once students complete diagnostic or topic assessments, recurring misconception evidence will appear here."
				/>
			{:else}
				<ul class="divide-y divide-slate-100">
					{#each data.commonMisconceptions as item (item.code)}
						<li class="flex items-center justify-between py-3">
							<div>
								<p class="text-sm font-medium text-slate-900">{item.label}</p>
								<p class="font-mono text-xs text-slate-500">{item.code}</p>
							</div>
							<Badge variant="warning">{item.occurrences} occurrences</Badge>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>

		<Card
			title="Recent Assessments"
			subtitle="Upcoming ({data.kpis.upcomingAssessments}) and completed ({data.kpis.completedAssessments}) assessments."
		>
			{#if data.recentAssessments.length === 0}
				<EmptyState
					title="No assessments yet"
					description="Create a diagnostic or topic quiz to begin tracking concept mastery and errors."
				/>
			{:else}
				<ul class="divide-y divide-slate-100">
					{#each data.recentAssessments as item (item.id)}
						<li class="flex items-center justify-between py-3">
							<div>
								<a
									href="/assessments/{item.id}"
									class="text-sm font-medium text-slate-900 hover:text-[#4F46E5]"
								>
									{item.title}
								</a>
								<p class="text-xs text-slate-500">
									{item.attemptCount} submissions ·
									{item.avgScore != null ? `Avg ${item.avgScore}%` : 'No scores yet'}
								</p>
							</div>
							<Badge
								variant={item.status === 'PUBLISHED'
									? 'success'
									: item.status === 'DRAFT'
										? 'neutral'
										: 'indigo'}
							>
								{item.status}
							</Badge>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	</div>
</div>
