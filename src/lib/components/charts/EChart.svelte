<script lang="ts">
	import * as echarts from 'echarts';
	import type { EChartsOption } from 'echarts';

	interface Props {
		option: EChartsOption;
		height?: string;
		ariaLabel: string;
		loading?: boolean;
		empty?: boolean;
		emptyText?: string;
	}

	let {
		option,
		height = '280px',
		ariaLabel,
		loading = false,
		empty = false,
		emptyText = 'No data available for the selected filters.'
	}: Props = $props();

	let container: HTMLDivElement | null = $state(null);

	$effect(() => {
		if (!container || loading || empty) return;

		const chart = echarts.init(container);
		chart.setOption(option, true);

		const observer = new ResizeObserver(() => {
			chart.resize();
		});
		observer.observe(container);

		return () => {
			observer.disconnect();
			chart.dispose();
		};
	});
</script>

{#if loading}
	<div
		class="flex animate-pulse items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500"
		style="height: {height};"
		aria-busy="true"
	>
		Loading chart…
	</div>
{:else if empty}
	<div
		class="flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500"
		style="height: {height};"
	>
		{emptyText}
	</div>
{:else}
	<div
		bind:this={container}
		class="w-full"
		style="height: {height};"
		role="img"
		aria-label={ariaLabel}
	></div>
{/if}
