<script lang="ts">
	import cytoscape from 'cytoscape';

	export interface ConceptNodeDTO {
		id: string;
		label: string;
		masteryPercent?: number | null;
		isFocus?: boolean;
	}

	export interface ConceptEdgeDTO {
		id: string;
		source: string;
		target: string;
		relationType:
			| 'PARENT_CHILD'
			| 'PREREQUISITE'
			| 'RELATED_CONCEPT'
			| 'BUILDS_UPON'
			| 'COMMON_CONFUSION';
	}

	interface Props {
		nodes: ConceptNodeDTO[];
		edges: ConceptEdgeDTO[];
		onSelectNode?: (conceptId: string) => void;
		height?: string;
	}

	let { nodes, edges, onSelectNode, height = '420px' }: Props = $props();

	let container: HTMLDivElement | null = $state(null);

	function nodeFill(mastery?: number | null, isFocus?: boolean): string {
		if (isFocus) return '#4F46E5';
		if (mastery == null) return '#64748B';
		if (mastery >= 75) return '#16A34A';
		if (mastery >= 50) return '#F59E0B';
		return '#DC2626';
	}

	function edgeColor(type: ConceptEdgeDTO['relationType']): string {
		switch (type) {
			case 'PREREQUISITE':
				return '#4F46E5';
			case 'COMMON_CONFUSION':
				return '#DC2626';
			case 'BUILDS_UPON':
				return '#16A34A';
			case 'PARENT_CHILD':
				return '#334155';
			case 'RELATED_CONCEPT':
				return '#94A3B8';
		}
	}

	$effect(() => {
		if (!container) return;

		const cy = cytoscape({
			container,
			elements: [
				...nodes.map((n) => ({
					data: {
						id: n.id,
						label:
							n.masteryPercent != null ? `${n.label}\n(${Math.round(n.masteryPercent)}%)` : n.label,
						fill: nodeFill(n.masteryPercent, n.isFocus),
						borderWidth: n.isFocus ? 3 : 1.5
					}
				})),
				...edges.map((e) => ({
					data: {
						id: e.id,
						source: e.source,
						target: e.target,
						label: e.relationType.replaceAll('_', ' '),
						color: edgeColor(e.relationType),
						lineStyle: e.relationType === 'COMMON_CONFUSION' ? 'dashed' : 'solid'
					}
				}))
			],
			style: [
				{
					selector: 'node',
					style: {
						label: 'data(label)',
						'background-color': 'data(fill)',
						color: '#FFFFFF',
						'text-valign': 'center',
						'text-halign': 'center',
						'text-wrap': 'wrap',
						'text-max-width': '110px',
						'font-size': '11px',
						'font-family': 'Inter, sans-serif',
						width: '124px',
						height: '52px',
						shape: 'round-rectangle',
						'border-color': '#1E1B4B',
						'border-width': 'data(borderWidth)'
					}
				},
				{
					selector: 'edge',
					style: {
						width: 2,
						'line-color': 'data(color)',
						'target-arrow-color': 'data(color)',
						'target-arrow-shape': 'triangle',
						'curve-style': 'bezier',
						'line-style': 'data(lineStyle)',
						label: 'data(label)',
						'font-size': '9px',
						color: '#475569',
						'text-background-color': '#FFFFFF',
						'text-background-opacity': 0.9,
						'text-background-padding': '2px'
					}
				}
			],
			layout: {
				name: 'breadthfirst',
				directed: true,
				padding: 24,
				spacingFactor: 1.35
			}
		});

		cy.on('tap', 'node', (evt) => {
			const id = evt.target.id();
			onSelectNode?.(id);
		});

		return () => {
			cy.destroy();
		};
	});
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-center gap-3 text-xs text-slate-600">
		<span class="font-medium text-slate-700">Relationships:</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-4 bg-[#4F46E5]"></span> Prerequisite
		</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-4 bg-[#334155]"></span> Parent-Child
		</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-4 bg-[#16A34A]"></span> Builds Upon
		</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-4 bg-[#94A3B8]"></span> Related
		</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-4 border-t-2 border-dashed border-[#DC2626]"></span> Common Confusion
		</span>
	</div>

	<div
		bind:this={container}
		class="w-full rounded-xl border border-slate-200 bg-[#F8F9FB]"
		style="height: {height};"
		role="region"
		aria-label="Interactive curriculum concept map"
	></div>
</div>
