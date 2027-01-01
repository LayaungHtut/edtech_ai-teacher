<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		LayoutDashboard,
		School,
		BookOpen,
		Network,
		ClipboardCheck,
		Target,
		HeartHandshake,
		Bell,
		LogOut,
		Menu,
		X,
		MoreHorizontal
	} from 'lucide-svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let mobileOpen = $state(false);
	let selectedClassroomId = $state('');

	const navItems = [
		{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/classrooms', label: 'Classrooms', icon: School },
		{ href: '/chapters', label: 'Chapters & Workbench', icon: BookOpen },
		{ href: '/curriculum', label: 'Curriculum & Map', icon: Network },
		{ href: '/assessments', label: 'Assessments', icon: ClipboardCheck },
		{ href: '/problem-sets', label: 'Problem Sets', icon: Target },
		{ href: '/interventions', label: 'Interventions', icon: HeartHandshake },
		{ href: '/notifications', label: 'Notifications', icon: Bell }
	];

	const bottomNavItems = [
		{ href: '/dashboard', label: 'Home', icon: LayoutDashboard },
		{ href: '/classrooms', label: 'Classes', icon: School },
		{ href: '/curriculum', label: 'Map', icon: Network },
		{ href: '/assessments', label: 'Assess', icon: ClipboardCheck }
	];

	const isMoreActive = $derived(
		isActive('/problem-sets') || isActive('/interventions') || isActive('/notifications')
	);

	function isActive(href: string): boolean {
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}

	async function handleClassroomSwitch(event: Event) {
		const id = (event.currentTarget as HTMLSelectElement).value;
		selectedClassroomId = id;
		mobileOpen = false;
		if (id) {
			await goto(`/classrooms/${id}`);
		} else {
			await goto('/dashboard');
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && mobileOpen) {
			mobileOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex min-h-screen bg-[#F8F9FB] text-slate-900">
	<!-- Mobile Backdrop -->
	{#if mobileOpen}
		<button
			type="button"
			class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
			onclick={() => (mobileOpen = false)}
			aria-label="Close navigation menu"
		></button>
	{/if}

	<!-- Sidebar (Desktop static, Mobile slide-over drawer) -->
	<aside
		class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 lg:static lg:z-auto lg:w-64 lg:translate-x-0 lg:shadow-none {mobileOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
		aria-label="Teacher workspace sidebar"
	>
		<div class="flex h-16 items-center justify-between border-b border-slate-100 px-5">
			<a href="/dashboard" onclick={() => (mobileOpen = false)} class="flex items-center gap-2.5">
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
		<nav class="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
			{#each navItems as item (item.href)}
				<a
					href={item.href}
					aria-current={isActive(item.href) ? 'page' : undefined}
					onclick={() => (mobileOpen = false)}
					class="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition {isActive(
						item.href
					)
						? 'bg-indigo-50 text-[#4F46E5]'
						: 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
				>
					<span class="flex items-center gap-2.5">
						<item.icon class="h-4 w-4" />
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
		<!-- Sticky Mobile Top Header -->
		<header
			class="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-sm lg:hidden"
		>
			<div class="flex items-center gap-2">
				<button
					type="button"
					class="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
					onclick={() => (mobileOpen = true)}
					aria-label="Open navigation menu"
				>
					<Menu class="h-5 w-5" />
				</button>
				<a href="/dashboard" class="flex items-center gap-2">
					<span
						class="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#4F46E5] font-mono text-[11px] font-semibold text-white"
					>
						ET
					</span>
					<span class="text-sm font-semibold text-slate-900">Teacher</span>
				</a>
			</div>

			<div class="flex items-center gap-1.5">
				<select
					aria-label="Quick classroom switcher"
					value={selectedClassroomId}
					onchange={handleClassroomSwitch}
					class="max-w-[140px] truncate rounded-lg border-slate-200 bg-slate-50 py-1 pr-7 pl-2 text-xs font-medium text-slate-700 focus:border-[#4F46E5] focus:ring-[#4F46E5]"
				>
					<option value="">All Classes</option>
					{#each data.classrooms as classroom (classroom.id)}
						<option value={classroom.id}>{classroom.name}</option>
					{/each}
				</select>

				<a
					href="/notifications"
					class="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
					aria-label="Notifications"
				>
					<Bell class="h-5 w-5" />
					{#if data.unreadNotifications > 0}
						<span
							class="absolute top-1 right-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[10px] font-semibold text-white"
						>
							{data.unreadNotifications > 9 ? '9+' : data.unreadNotifications}
						</span>
					{/if}
				</a>
			</div>
		</header>

		<main class="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-24 sm:px-6 lg:p-8">
			{@render children()}
		</main>
	</div>

	<!-- Mobile Bottom Navigation Bar -->
	<nav
		aria-label="Mobile bottom navigation"
		class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
	>
		<ul class="grid grid-cols-5">
			{#each bottomNavItems as item (item.href)}
				<li>
					<a
						href={item.href}
						aria-current={isActive(item.href) ? 'page' : undefined}
						class="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition {isActive(
							item.href
						)
							? 'text-[#4F46E5]'
							: 'text-slate-500 hover:text-slate-900'}"
					>
						{#if isActive(item.href)}
							<span
								class="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#4F46E5]"
								aria-hidden="true"
							></span>
						{/if}
						<item.icon class="h-5 w-5" />
						<span class="truncate">{item.label}</span>
					</a>
				</li>
			{/each}

			<li>
				<button
					type="button"
					onclick={() => (mobileOpen = !mobileOpen)}
					aria-expanded={mobileOpen}
					aria-label="More navigation options"
					class="relative flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition {mobileOpen ||
					isMoreActive
						? 'text-[#4F46E5]'
						: 'text-slate-500 hover:text-slate-900'}"
				>
					{#if mobileOpen || isMoreActive}
						<span
							class="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#4F46E5]"
							aria-hidden="true"
						></span>
					{/if}
					<span class="relative">
						<MoreHorizontal class="h-5 w-5" />
						{#if data.unreadNotifications > 0}
							<span
								class="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[#DC2626]"
								aria-hidden="true"
							></span>
						{/if}
					</span>
					<span>More</span>
				</button>
			</li>
		</ul>
	</nav>
</div>
