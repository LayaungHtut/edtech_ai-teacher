<script lang="ts">
	interface Props {
		open: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		cancelLabel?: string;
		tone?: 'primary' | 'danger';
		onConfirm: () => void;
		onCancel: () => void;
	}

	let {
		open,
		title,
		description,
		confirmLabel = 'Confirm',
		cancelLabel = 'Cancel',
		tone = 'primary',
		onConfirm,
		onCancel
	}: Props = $props();
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="confirm-dialog-title"
	>
		<div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
			<h3 id="confirm-dialog-title" class="text-base font-semibold text-slate-900">{title}</h3>
			<p class="mt-2 text-sm text-slate-600">{description}</p>
			<div class="mt-6 flex justify-end gap-2">
				<button
					type="button"
					onclick={onCancel}
					class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
				>
					{cancelLabel}
				</button>
				<button
					type="button"
					onclick={onConfirm}
					class="rounded-lg px-4 py-2 text-sm font-medium text-white {tone === 'danger'
						? 'bg-[#DC2626] hover:bg-red-700'
						: 'bg-[#4F46E5] hover:bg-indigo-700'}"
				>
					{confirmLabel}
				</button>
			</div>
		</div>
	</div>
{/if}
