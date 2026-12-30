<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		LayoutDashboard,
		School,
		Network,
		ClipboardCheck,
		Target,
		HeartHandshake,
		Bell,
		LogOut,
		Menu,
		X
	} from 'lucide-svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let mobileOpen = $state(false);
	let selectedClassroomId = $state('');

	const navItems = [
		{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/classrooms', label: 'Classrooms', icon: School },
		{ href: '/curriculum', label: 'Curriculum & Map', icon: Network },
		{ href: '/assessments', label: 'Assessments', icon: ClipboardCheck },
		{ href: '/problem-sets', label: 'Problem Sets', icon: Target },
		{ href: '/interventions', label: 'Interventions', icon: HeartHandshake },
		{ href: '/notifications', label: 'Notifications', icon: Bell }
	];

	function isActive(href: string): boolean {
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}

	async function handleClassroomSwitch(event: Event) {
		const id = (event.currentTarget as HTMLSelectElement).value;
		selectedClassroomId = id;
		if (id) {
			await goto(`/classrooms/${id}`);
		} else {
			await goto('/dashboard');
		}
	}
</script>

<div class="flex min-h-screen bg-[#F8F9FB] text-slate-900">
	<!-- Sidebar -->
	<aside
		class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 {mobileOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<div class="flex h-16 items-center justify-between border-b border-slate-100 px-5">
			<a href="/dashboard" class="flex items-center gap-2.5">
				<span
					class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] font-mono text-xs font-semibold text-white"
				>
					ET
				</span>
				<div>
					<p class="text-sm font-semibold text-slate-900">EdTech AI</p>
					<p class="text-[11px] text-slate-500">Teacher Workspace</p>
				</div>
			</a>
			<button
				type="button"
				class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
				onclick={() => (mobileOpen = false)}
				aria-label="Close navigation"
			>
				<X class="h-5 w-5" />
			</button>
		</div>

		<!-- Classroom Switcher -->
		<div class="border-b border-slate-100 p-4">
			<label for="classroom-switcher" class="block text-[11px] font-medium text-slate-500">
				Classroom Switcher
			</label>
			<select
				id="classroom-switcher"
				value={selectedClassroomId}
				onchange={handleClassroomSwitch}
				class="mt-1.5 block w-full rounded-lg border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
			>
				<option value="">All My Classrooms ({data.classrooms.length})</option>
				{#each data.classrooms as classroom (classroom.id)}
					<option value={classroom.id}>{classroom.name} · {classroom.academicPeriod}</option>
				{/each}
			</select>
		</div>

		<!-- Navigation -->
		<nav class="flex-1 space-y-1 p-3" aria-label="Main navigation">
			{#each navItems as item (item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					onclick={() => (mobileOpen = false)}
					class="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition {isActive(
						item.href
					)
						? 'bg-indigo-50 text-[#4F46E5]'
						: 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
				>
					<span class="flex items-center gap-2.5">
						<Icon class="h-4 w-4" />
						{item.label}
					</span>
					{#if item.href === '/notifications' && data.unreadNotifications > 0}
						<span
							class="rounded-full bg-[#4F46E5] px-2 py-0.5 font-mono text-[11px] font-semibold text-white"
						>
							{data.unreadNotifications}
						</span>
					{/if}
				</a>
			{/each}
		</nav>

		<!-- Teacher Profile & Logout -->
		<div class="border-t border-slate-100 p-4">
			<div class="flex items-center justify-between gap-2">
				<div class="min-w-0">
					<p class="truncate text-xs font-semibold text-slate-900">{data.teacher.fullName}</p>
					<p class="truncate text-[11px] text-slate-500">{data.teacher.email}</p>
				</div>
				<form method="POST" action="/logout">
					<button
						type="submit"
						class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
						title="Sign out"
						aria-label="Sign out"
					>
						<LogOut class="h-4 w-4" />
					</button>
				</form>
			</div>
		</div>
	</aside>

	<!-- Main Content -->
	<div class="flex min-w-0 flex-1 flex-col">
		<header class="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
			<button
				type="button"
				class="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
				onclick={() => (mobileOpen = true)}
				aria-label="Open navigation"
			>
				<Menu class="h-5 w-5" />
			</button>
			<span class="text-sm font-semibold text-slate-900">EdTech AI Teacher</span>
			<a href="/notifications" class="relative p-1.5 text-slate-600" aria-label="Notifications">
				<Bell class="h-5 w-5" />
				{#if data.unreadNotifications > 0}
					<span class="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#DC2626]"></span>
				{/if}
			</a>
		</header>

		<main class="mx-auto w-full max-w-7xl flex-1 p-5 lg:p-8">
			{@render children()}
		</main>
	</div>
</div>
