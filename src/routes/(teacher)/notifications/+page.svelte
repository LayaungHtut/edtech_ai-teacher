<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';

	let { data }: PageProps = $props();
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold text-slate-900">Notifications</h1>
			<p class="mt-1 text-sm text-slate-500">
				Enrollment requests, upcoming/completed assessments, intervention signals, and overdue retention reviews.
			</p>
		</div>
		{#if data.notifications.some((n) => !n.isRead)}
			<form method="POST" action="?/markAllRead" {@attach enhance()}>
				<button
					type="submit"
					class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
				>
					Mark All Read
				</button>
			</form>
		{/if}
	</div>

	{#if data.notifications.length === 0}
		<EmptyState
			title="You're all caught up"
			description="No notifications have been recorded for your teacher account yet."
		/>
	{:else}
		<Card>
			<ul class="divide-y divide-slate-100">
				{#each data.notifications as n (n.id)}
					<li class="flex flex-wrap items-start justify-between gap-3 py-3.5">
						<div class="space-y-1">
							<div class="flex items-center gap-2">
								<Badge variant={n.isRead ? 'neutral' : 'indigo'}>
									{n.category.replaceAll('_', ' ')}
								</Badge>
								{#if !n.isRead}
									<span class="h-2 w-2 rounded-full bg-[#4F46E5]" aria-label="Unread"></span>
								{/if}
							</div>
							<p class="text-sm font-medium text-slate-900">{n.title}</p>
							<p class="text-xs text-slate-600">{n.body}</p>
						</div>
						<div class="flex items-center gap-3 text-xs">
							{#if n.actionUrl}
								<a href={n.actionUrl} class="font-medium text-[#4F46E5] hover:underline">Open →</a>
							{/if}
							{#if !n.isRead}
								<form method="POST" action="?/markRead" {@attach enhance()}>
									<input type="hidden" name="notificationId" value={n.id} />
									<button type="submit" class="text-slate-500 hover:text-slate-800">
										Mark read
									</button>
								</form>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</Card>
	{/if}
</div>
