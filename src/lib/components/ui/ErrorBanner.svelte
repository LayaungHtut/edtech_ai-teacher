<script lang="ts">
	interface Props {
		title?: string;
		message: string;
		onRetry?: () => void;
	}

	let { title = 'Unable to load data', message, onRetry }: Props = $props();
</script>

<div
	class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
	role="alert"
>
	<div>
		<p class="font-semibold text-[#DC2626]">{title}</p>
		<p class="mt-0.5 text-xs text-red-700">{message}</p>
	</div>
	{#if onRetry}
		<button
			type="button"
			onclick={onRetry}
			class="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
		>
			Retry
		</button>
	{/if}
</div>
