<script lang="ts">
	import { enhance } from '$app/forms';
	import { Eye, EyeOff } from 'lucide-svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let submitting = $state(false);
	let showPassword = $state(false);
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
			{@attach enhance(() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			})}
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
				<div class="relative mt-1">
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						required
						autocomplete="current-password"
						class="block w-full rounded-lg border-slate-300 pr-10 text-sm focus:border-[#4F46E5] focus:ring-[#4F46E5]"
						placeholder="••••••••"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						aria-pressed={showPassword}
						class="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" />
						{:else}
							<Eye class="h-4 w-4" />
						{/if}
					</button>
				</div>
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
