<script lang="ts">
	import type { Snippet } from 'svelte';

	type Variant = 'neutral' | 'indigo' | 'success' | 'warning' | 'error';

	interface Props {
		variant?: Variant;
		size?: 'sm' | 'md';
		children: Snippet;
	}

	let { variant = 'neutral', size = 'sm', children }: Props = $props();

	const variantClasses: Record<Variant, string> = {
		neutral: 'bg-slate-100 text-slate-700 border-slate-200',
		indigo: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
		success: 'bg-green-50 text-[#16A34A] border-green-200',
		warning: 'bg-amber-50 text-amber-800 border-amber-200',
		error: 'bg-red-50 text-[#DC2626] border-red-200'
	};

	const sizeClasses = {
		sm: 'px-2 py-0.5 text-xs',
		md: 'px-2.5 py-1 text-xs'
	};
</script>

<span
	class="inline-flex items-center gap-1 rounded-full border font-medium {variantClasses[
		variant
	]} {sizeClasses[size]}"
>
	{@render children()}
</span>
