<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		subtitle?: string;
		class?: string;
		headerAction?: Snippet;
		children: Snippet;
	}

	let { title, subtitle, class: className = '', headerAction, children }: Props = $props();
</script>

<section class="rounded-xl border border-slate-200 bg-white shadow-xs {className}">
	{#if title || headerAction}
		<div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
			<div>
				{#if title}
					<h2 class="text-sm font-semibold text-slate-900">{title}</h2>
				{/if}
				{#if subtitle}
					<p class="mt-0.5 text-xs text-slate-500">{subtitle}</p>
				{/if}
			</div>
			{#if headerAction}
				<div class="flex items-center gap-2">
					{@render headerAction()}
				</div>
			{/if}
		</div>
	{/if}
	<div class="p-5">
		{@render children()}
	</div>
</section>
