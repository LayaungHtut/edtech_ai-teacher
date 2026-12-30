<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description: string;
		action?: Snippet;
	}

	let { title, description, action }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center"
	role="status"
>
	<p class="text-sm font-semibold text-slate-800">{title}</p>
	<p class="mt-1 max-w-md text-xs text-slate-500">{description}</p>
	{#if action}
		<div class="mt-4">
			{@render action()}
		</div>
	{/if}
</div>
