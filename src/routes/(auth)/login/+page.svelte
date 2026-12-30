<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let submitting = $state(false);
</script>

<div class="flex min-h-screen items-center justify-center bg-[#F8F9FB] px-4 py-12">
	<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
		<div class="mb-6">
			<div
				class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#4F46E5] font-mono text-sm font-semibold text-white"
			>
				ET
			</div>
			<h1 class="mt-4 text-xl font-semibold text-slate-900">Sign in to Teacher Workspace</h1>
			<p class="mt-1 text-sm text-slate-500">
				Curriculum-Based AI Learning Platform — Educator Portal
			</p>
		</div>

		{#if form?.error}
			<div
				class="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
				role="alert"
			>
				{form.error}
			</div>
		{/if}

		<form
			method="POST"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="space-y-4"
		>
			<div>
				<label for="email" class="block text-sm font-medium text-slate-700">Work Email</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					class="mt-1 block w-full rounded-lg border-slate-300 text-sm focus:border-[#4F46E5] focus:ring-[#4F46E5]"
					placeholder="teacher@school.edu"
				/>
			</div>

			<div>
				<label for="password" class="block text-sm font-medium text-slate-700">Password</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					autocomplete="current-password"
					class="mt-1 block w-full rounded-lg border-slate-300 text-sm focus:border-[#4F46E5] focus:ring-[#4F46E5]"
					placeholder="••••••••"
				/>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="w-full rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
			>
				{submitting ? 'Signing in…' : 'Sign in'}
			</button>
		</form>
	</div>
</div>
