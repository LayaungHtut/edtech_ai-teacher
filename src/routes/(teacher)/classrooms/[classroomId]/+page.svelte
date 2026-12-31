<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();
	let showEditClassroom = $state(false);
	let pendingRemoveStudent = $state<{ id: string; name: string } | null>(null);
	let removeFormEl: HTMLFormElement | null = $state(null);

	function sourceBadgeVariant(source: string): 'neutral' | 'indigo' | 'warning' {
		if (source === 'LOCKED_BY_PLATFORM') return 'warning';
		if (source === 'CLASSROOM_DEFAULT' || source === 'STUDENT_OVERRIDE') return 'indigo';
		return 'neutral';
	}

	function sourceLabel(source: string): string {
		switch (source) {
			case 'LOCKED_BY_PLATFORM':
				return 'Locked by Platform';
			case 'CLASSROOM_DEFAULT':
				return 'Classroom Customized';
			case 'STUDENT_OVERRIDE':
				return 'Student Override';
			default:
				return 'Platform Default (Inherited)';
		}
	}

	async function handleOverrideScopeChange(event: Event) {
		const studentId = (event.currentTarget as HTMLSelectElement).value;
		const nextUrl = studentId
			? `/classrooms/${data.classroom.id}?overrideStudentId=${studentId}`
			: `/classrooms/${data.classroom.id}`;
		await goto(nextUrl, { keepFocus: true, noScroll: true });
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div>
			<a href="/classrooms" class="text-xs font-medium text-[#4F46E5] hover:underline">
				← Back to Classrooms
			</a>
			<h1 class="mt-1 text-2xl font-semibold text-slate-900">{data.classroom.name}</h1>
			<p class="mt-1 text-sm text-slate-500">
				Period: {data.classroom.academicPeriod} · Status: {data.classroom.enrollmentStatus} · Invite Code:
				<span class="font-mono font-semibold text-slate-800">{data.classroom.inviteCode}</span>
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<button
				type="button"
				onclick={() => (showEditClassroom = !showEditClassroom)}
				class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
			>
				{showEditClassroom ? 'Close Edit' : 'Edit Classroom'}
			</button>
			<a
				href="/classrooms/{data.classroom.id}/mistakes-map"
				class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
			>
				Class Mistakes Map
			</a>
			<a
				href="/classrooms/{data.classroom.id}/retention"
				class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
			>
				Memory Decay &amp; Retention
			</a>
		</div>
	</div>

	{#if form?.error}
		<div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]" role="alert">
			{form.error}
		</div>
	{/if}
	{#if form?.successMessage}
		<div class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#16A34A]" role="status">
			{form.successMessage}
		</div>
	{/if}

	{#if showEditClassroom}
		<Card title="Edit Classroom Details">
			<form method="POST" action="?/updateClassroom" {@attach enhance()} class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="edit-name" class="block text-xs font-medium text-slate-700">Name</label>
					<input
						id="edit-name"
						name="name"
						required
						value={data.classroom.name}
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
					/>
				</div>
				<div>
					<label for="edit-period" class="block text-xs font-medium text-slate-700">
						Academic Period
					</label>
					<input
						id="edit-period"
						name="academicPeriod"
						required
						value={data.classroom.academicPeriod}
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
					/>
				</div>
				<div>
					<label for="edit-enrollment" class="block text-xs font-medium text-slate-700">
						Enrollment Status
					</label>
					<select
						id="edit-enrollment"
						name="enrollmentStatus"
						value={data.classroom.enrollmentStatus}
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
					>
						<option value="OPEN">Open</option>
						<option value="INVITE_ONLY">Invite Only</option>
						<option value="CLOSED">Closed</option>
					</select>
				</div>
				<div>
					<label for="edit-desc" class="block text-xs font-medium text-slate-700">Description</label>
					<input
						id="edit-desc"
						name="description"
						value={data.classroom.description ?? ''}
						class="mt-1 block w-full rounded-lg border-slate-300 text-sm"
					/>
				</div>
				<div class="flex justify-end sm:col-span-2">
					<button
						type="submit"
						class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
					>
						Save Classroom Changes
					</button>
				</div>
			</form>
		</Card>
	{/if}

	<!-- Pending Enrollment Requests -->
	{#if data.pendingRequests.length > 0}
		<Card title="Pending Enrollment Requests" subtitle="Approve or reject student join requests.">
			<ul class="divide-y divide-slate-100">
				{#each data.pendingRequests as req (req.requestId)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-3">
						<div>
							<p class="text-sm font-medium text-slate-900">{req.fullName}</p>
							<p class="text-xs text-slate-500">{req.email}</p>
						</div>
						<div class="flex gap-2">
							<form method="POST" action="?/reviewRequest" {@attach enhance()}>
								<input type="hidden" name="requestId" value={req.requestId} />
								<input type="hidden" name="decision" value="APPROVED" />
								<button
									type="submit"
									class="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
								>
									Approve
								</button>
							</form>
							<form method="POST" action="?/reviewRequest" {@attach enhance()}>
								<input type="hidden" name="requestId" value={req.requestId} />
								<input type="hidden" name="decision" value="REJECTED" />
								<button
									type="submit"
									class="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50"
								>
									Reject
								</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		</Card>
	{/if}

	<!-- Student Roster + Direct Add -->
	<Card
		title="Enrolled Students ({data.roster.length})"
		subtitle="Add institution students directly or share invite code {data.classroom.inviteCode}."
	>
		<form method="POST" action="?/addStudent" {@attach enhance()} class="mb-4 flex flex-wrap gap-2">
			<input
				name="email"
				type="email"
				required
				placeholder="Add student by institution email…"
				class="min-w-[220px] flex-1 rounded-lg border-slate-300 text-xs"
			/>
			<button
				type="submit"
				class="rounded-lg bg-[#4F46E5] px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
			>
				Add Student
			</button>
		</form>

		{#if data.roster.length === 0}
			<EmptyState
				title="No enrolled students"
				description="Add students by email above or share invite code {data.classroom.inviteCode}."
			/>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-slate-200 text-sm">
					<thead>
						<tr class="text-left text-xs font-medium text-slate-500">
							<th class="py-2 pr-4">Student</th>
							<th class="py-2 pr-4">Email</th>
							<th class="py-2 pr-4">Settings</th>
							<th class="py-2 text-right">Actions</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100">
						{#each data.roster as student (student.studentId)}
							<tr>
								<td class="py-3 pr-4 font-medium text-slate-900">
									<a href="/students/{student.studentId}" class="hover:text-[#4F46E5]">
										{student.fullName}
									</a>
								</td>
								<td class="py-3 pr-4 text-xs text-slate-500">{student.email}</td>
								<td class="py-3 pr-4">
									{#if data.overrideCountByStudent.includes(student.studentId)}
										<Badge variant="indigo">Customized</Badge>
									{:else}
										<Badge variant="neutral">Inherited</Badge>
									{/if}
								</td>
								<td class="py-3 text-right">
									<div class="inline-flex items-center gap-3 text-xs">
										<a href="/students/{student.studentId}" class="font-medium text-[#4F46E5]">
											Profile
										</a>
										<button
											type="button"
											onclick={() =>
												(pendingRemoveStudent = {
													id: student.studentId,
													name: student.fullName
												})}
											class="text-[#DC2626] hover:underline"
										>
											Remove
										</button>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</Card>

	<!-- Student Groups -->
	<Card title="Student Groups ({data.groups.length})" subtitle="Organize learners for differentiated practice and targeted sets.">
		{#if data.groups.length > 0}
			<div class="mb-4 grid gap-3 sm:grid-cols-2">
				{#each data.groups as group (group.id)}
					<div class="flex items-start justify-between rounded-xl border border-slate-200 p-3.5">
						<div>
							<p class="text-sm font-semibold text-slate-900">{group.name}</p>
							{#if group.description}
								<p class="mt-0.5 text-xs text-slate-500">{group.description}</p>
							{/if}
							<p class="mt-1.5 font-mono text-[11px] text-slate-600">
								{group.studentIds.length} member(s)
							</p>
						</div>
						<form method="POST" action="?/deleteGroup" {@attach enhance()}>
							<input type="hidden" name="groupId" value={group.id} />
							<button type="submit" class="text-xs text-[#DC2626] hover:underline">Delete</button>
						</form>
					</div>
				{/each}
			</div>
		{/if}

		<form method="POST" action="?/createGroup" {@attach enhance()} class="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
			<input
				name="name"
				required
				placeholder="Group name (e.g., Prerequisite Support)"
				class="rounded-lg border-slate-300 text-xs"
			/>
			<input
				name="description"
				placeholder="Optional description"
				class="rounded-lg border-slate-300 text-xs"
			/>
			{#if data.roster.length > 0}
				<div class="flex flex-wrap gap-3 sm:col-span-2">
					{#each data.roster as student (student.studentId)}
						<label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
							<input
								type="checkbox"
								name="studentIds"
								value={student.studentId}
								class="rounded border-slate-300 text-[#4F46E5]"
							/>
							{student.fullName}
						</label>
					{/each}
				</div>
			{/if}
			<div class="flex justify-end sm:col-span-2">
				<button
					type="submit"
					class="rounded-lg bg-[#4F46E5] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
				>
					Create Group
				</button>
			</div>
		</form>
	</Card>

	<!-- Adjustable Friction Settings (Classroom Defaults & Per-Student Overrides) -->
	<Card
		title="Classroom Settings &amp; Adjustable Friction"
		subtitle="Platform restrictions cannot be overridden. Switch scope below to configure classroom defaults or individual student overrides."
	>
		<div class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
			<div class="flex items-center gap-2">
				<label for="override-scope" class="text-xs font-medium text-slate-700">Editing Scope:</label>
				<select
					id="override-scope"
					value={data.selectedOverrideStudentId}
					onchange={handleOverrideScopeChange}
					class="rounded-lg border-slate-300 bg-white text-xs font-medium text-slate-800"
				>
					<option value="">Classroom Defaults (All Students)</option>
					{#each data.roster as student (student.studentId)}
						<option value={student.studentId}>Student Override: {student.fullName}</option>
					{/each}
				</select>
			</div>

			{#if data.selectedOverrideStudentId && data.hasStudentOverride}
				<form method="POST" action="?/resetStudentOverride" {@attach enhance()}>
					<input type="hidden" name="studentId" value={data.selectedOverrideStudentId} />
					<button
						type="submit"
						class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
					>
						Reset Student to Inherit Classroom Defaults
					</button>
				</form>
			{/if}
		</div>

		<form method="POST" action="?/updateSettings" {@attach enhance()} class="grid gap-5 sm:grid-cols-2">
			<input type="hidden" name="studentId" value={data.selectedOverrideStudentId} />

			<div>
				<div class="flex items-center justify-between">
					<label for="assessmentDurationMinutes" class="text-xs font-medium text-slate-700">
						Assessment Duration (minutes)
					</label>
					<Badge variant={sourceBadgeVariant(data.resolvedSettings.assessmentDurationMinutes.source)}>
						{sourceLabel(data.resolvedSettings.assessmentDurationMinutes.source)}
					</Badge>
				</div>
				<input
					id="assessmentDurationMinutes"
					name="assessmentDurationMinutes"
					type="number"
					min="5"
					max="180"
					disabled={data.resolvedSettings.assessmentDurationMinutes.isLocked}
					value={data.resolvedSettings.assessmentDurationMinutes.value}
					class="mt-1.5 block w-full rounded-lg border-slate-300 font-mono text-sm disabled:bg-slate-100"
				/>
			</div>

			<div>
				<div class="flex items-center justify-between">
					<label for="questionCount" class="text-xs font-medium text-slate-700">
						Default Question Count
					</label>
					<Badge variant={sourceBadgeVariant(data.resolvedSettings.questionCount.source)}>
						{sourceLabel(data.resolvedSettings.questionCount.source)}
					</Badge>
				</div>
				<input
					id="questionCount"
					name="questionCount"
					type="number"
					min="1"
					max="100"
					disabled={data.resolvedSettings.questionCount.isLocked}
					value={data.resolvedSettings.questionCount.value}
					class="mt-1.5 block w-full rounded-lg border-slate-300 font-mono text-sm disabled:bg-slate-100"
				/>
			</div>

			<div>
				<div class="flex items-center justify-between">
					<label for="maxHintLevel" class="text-xs font-medium text-slate-700">
						Max Hint Level
					</label>
					<Badge variant={sourceBadgeVariant(data.resolvedSettings.maxHintLevel.source)}>
						{sourceLabel(data.resolvedSettings.maxHintLevel.source)}
					</Badge>
				</div>
				<select
					id="maxHintLevel"
					name="maxHintLevel"
					disabled={data.resolvedSettings.maxHintLevel.isLocked}
					value={data.resolvedSettings.maxHintLevel.value}
					class="mt-1.5 block w-full rounded-lg border-slate-300 text-sm disabled:bg-slate-100"
				>
					<option value={1}>1 — Minimum hint</option>
					<option value={2}>2 — Partial solution</option>
					<option value={3}>3 — Full solution</option>
				</select>
			</div>

			<div>
				<div class="flex items-center justify-between">
					<label for="retentionIntervalDays" class="text-xs font-medium text-slate-700">
						Retention Interval (days)
					</label>
					<Badge variant={sourceBadgeVariant(data.resolvedSettings.retentionIntervalDays.source)}>
						{sourceLabel(data.resolvedSettings.retentionIntervalDays.source)}
					</Badge>
				</div>
				<input
					id="retentionIntervalDays"
					name="retentionIntervalDays"
					type="number"
					min="1"
					max="90"
					disabled={data.resolvedSettings.retentionIntervalDays.isLocked}
					value={data.resolvedSettings.retentionIntervalDays.value}
					class="mt-1.5 block w-full rounded-lg border-slate-300 font-mono text-sm disabled:bg-slate-100"
				/>
			</div>

			<div class="sm:col-span-2">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium text-slate-700">Enabled Practice Modes</span>
					<Badge variant={sourceBadgeVariant(data.resolvedSettings.practiceModes.source)}>
						{sourceLabel(data.resolvedSettings.practiceModes.source)}
					</Badge>
				</div>
				<div class="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">
					{#each ['EXPLAIN_TO_AI', 'DERIVATION', 'UNSEEN_QUIZZES', 'TEACH_BACK'] as mode (mode)}
						<label class="inline-flex items-center gap-2">
							<input
								type="checkbox"
								name="practiceModes"
								value={mode}
								checked={data.resolvedSettings.practiceModes.value.includes(mode as never)}
								disabled={data.resolvedSettings.practiceModes.isLocked}
								class="rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
							/>
							{mode.replaceAll('_', ' ')}
						</label>
					{/each}
				</div>
			</div>

			<div class="flex flex-wrap gap-6 sm:col-span-2">
				<label class="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
					<input
						type="checkbox"
						name="hintsEnabled"
						checked={data.resolvedSettings.hintsEnabled.value}
						disabled={data.resolvedSettings.hintsEnabled.isLocked}
						class="rounded border-slate-300 text-[#4F46E5]"
					/>
					Hints Available
				</label>
				<label class="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
					<input
						type="checkbox"
						name="aiTutorEnabled"
						checked={data.resolvedSettings.aiTutorEnabled.value}
						disabled={data.resolvedSettings.aiTutorEnabled.isLocked}
						class="rounded border-slate-300 text-[#4F46E5]"
					/>
					AI Tutor Available
				</label>
			</div>

			<div class="flex justify-end sm:col-span-2">
				<button
					type="submit"
					class="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
				>
					{data.selectedOverrideStudentId ? 'Save Student Override' : 'Save Classroom Settings'}
				</button>
			</div>
		</form>
	</Card>

	<!-- Hidden Remove Student Form triggered by ConfirmDialog -->
	<form bind:this={removeFormEl} method="POST" action="?/removeStudent" {@attach enhance()} class="hidden">
		<input type="hidden" name="studentId" value={pendingRemoveStudent?.id ?? ''} />
	</form>

	<ConfirmDialog
		open={pendingRemoveStudent !== null}
		title="Remove student from classroom?"
		description="Remove {pendingRemoveStudent?.name ?? ''} from {data.classroom.name}? Historical learning records will remain intact."
		confirmLabel="Remove Student"
		tone="danger"
		onCancel={() => (pendingRemoveStudent = null)}
		onConfirm={() => {
			removeFormEl?.requestSubmit();
			pendingRemoveStudent = null;
		}}
	/>
</div>
