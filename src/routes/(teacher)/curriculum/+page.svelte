<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { ActionData, PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ConceptMapGraph, {
		type ConceptEdgeDTO,
		type ConceptNodeDTO
	} from '#lib/components/concept-map/ConceptMapGraph.svelte';

	let { data, form }: PageProps & { form: ActionData } = $props();

	const teachingModes = [
		{ key: 'VISUALS', label: '1. Visuals' },
		{ key: 'REAL_LIFE_EXAMPLES', label: '2. Real-life Examples' },
		{ key: 'STEP_BY_STEP', label: '3. Step-by-Step Procedures' },
		{ key: 'DERIVATION', label: '4. Derivation' },
		{ key: 'EXAMPLE_PROBLEMS', label: '5. Example Problems' }
	] as const;

	let activeMode = $state<(typeof teachingModes)[number]['key']>('VISUALS');

	// Cascading hierarchy filter state
	let selectedCurriculumId = $state('');
	let selectedSubjectId = $state('');
	let selectedLevelId = $state('');
	let selectedChapterId = $state('');
	let selectedTopicId = $state('');

	// Classroom mastery overlay on Cytoscape graph
	let overlayClassroomId = $state('');
	let overlayNodes = $state<ConceptNodeDTO[] | null>(null);
	let overlayEdges = $state<ConceptEdgeDTO[] | null>(null);
	let overlayLoading = $state(false);

	// Cloudinary signed upload state
	let uploadedMediaUrl = $state('');
	let uploadedMediaPublicId = $state('');
	let uploadStatus = $state('');
	let uploadError = $state('');

	const filteredSubjects = $derived(
		selectedCurriculumId
			? data.hierarchy.subjects.filter((s) => s.curriculumId === selectedCurriculumId)
			: data.hierarchy.subjects
	);

	const filteredLevels = $derived(
		selectedSubjectId
			? data.hierarchy.levels.filter((l) => l.subjectId === selectedSubjectId)
			: data.hierarchy.levels
	);

	const filteredChapters = $derived(
		selectedLevelId
			? data.hierarchy.chapters.filter((c) => c.academicLevelId === selectedLevelId)
			: data.hierarchy.chapters
	);

	const filteredTopics = $derived(
		selectedChapterId
			? data.hierarchy.topics.filter((t) => t.chapterId === selectedChapterId)
			: data.hierarchy.topics
	);

	const filteredConcepts = $derived.by(() => {
		if (selectedTopicId) {
			return data.hierarchy.concepts.filter((c) => c.topicId === selectedTopicId);
		}
		if (selectedChapterId || selectedLevelId || selectedSubjectId || selectedCurriculumId) {
			const topicIds = new Set(filteredTopics.map((t) => t.id));
			return data.hierarchy.concepts.filter((c) => topicIds.has(c.topicId));
		}
		return data.hierarchy.concepts;
	});

	const displayedNodes = $derived(overlayNodes ?? data.graph.nodes);
	const displayedEdges = $derived(overlayEdges ?? data.graph.edges);
	const filteredMaterials = $derived(data.materials.filter((m) => m.mode === activeMode));

	async function handleSelectConcept(conceptId: string) {
		overlayNodes = null;
		overlayEdges = null;
		await goto(`/curriculum?conceptId=${conceptId}`);
	}

	async function handleOverlayChange(event: Event) {
		const classroomId = (event.currentTarget as HTMLSelectElement).value;
		overlayClassroomId = classroomId;
		if (!data.activeConcept) return;

		if (!classroomId) {
			overlayNodes = null;
			overlayEdges = null;
			return;
		}

		overlayLoading = true;
		try {
			const res = await fetch(
				`/api/curriculum/graph?conceptId=${data.activeConcept.id}&classroomId=${classroomId}`
			);
			if (res.ok) {
				const json = (await res.json()) as {
					nodes: ConceptNodeDTO[];
					edges: ConceptEdgeDTO[];
				};
				overlayNodes = json.nodes;
				overlayEdges = json.edges;
			}
		} finally {
			overlayLoading = false;
		}
	}

	async function handleFileUpload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		uploadError = '';
		uploadStatus = 'Requesting signed upload token…';

		try {
			const resourceType = file.type.startsWith('video/')
				? 'video'
				: file.type.startsWith('image/')
					? 'image'
					: 'raw';

			const signRes = await fetch('/api/media/sign', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					resourceType,
					mimeType: file.type,
					fileSizeBytes: file.size
				})
			});
			const signed = (await signRes.json()) as {
				error?: string;
				cloudName?: string;
				apiKey?: string;
				timestamp?: number;
				folder?: string;
				signature?: string;
			};

			if (!signRes.ok || !signed.cloudName || !signed.signature) {
				uploadError = signed.error ?? 'Failed to sign Cloudinary upload.';
				uploadStatus = '';
				return;
			}

			uploadStatus = 'Uploading to Cloudinary…';
			const fd = new FormData();
			fd.append('file', file);
			fd.append('api_key', signed.apiKey ?? '');
			fd.append('timestamp', String(signed.timestamp ?? ''));
			fd.append('folder', signed.folder ?? '');
			fd.append('signature', signed.signature);

			const uploadRes = await fetch(
				`https://api.cloudinary.com/v1_1/${signed.cloudName}/${resourceType}/upload`,
				{ method: 'POST', body: fd }
			);
			const uploaded = (await uploadRes.json()) as {
				secure_url?: string;
				public_id?: string;
				error?: { message?: string };
			};

			if (!uploadRes.ok || !uploaded.secure_url) {
				uploadError = uploaded.error?.message ?? 'Cloudinary upload failed.';
				uploadStatus = '';
				return;
			}

			uploadedMediaUrl = uploaded.secure_url;
			uploadedMediaPublicId = uploaded.public_id ?? '';
			uploadStatus = 'Media uploaded and ready to save.';
		} catch {
			uploadError = 'Network error during Cloudinary upload.';
			uploadStatus = '';
		}
	}
</script>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-slate-900">Curriculum &amp; Interactive Concept Map</h1>
		<p class="mt-1 text-sm text-slate-500">
			Filter Curriculum → Subject → Academic Level → Chapter → Topic → Concept progressively.
		</p>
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
	{#if form?.proposalSubmitted}
		<div class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#16A34A]" role="status">
			Curriculum proposal submitted for Admin review. Central curriculum changes require Admin approval.
		</div>
	{/if}

	<!-- Cascading Hierarchy Filters -->
	<Card title="Curriculum Hierarchy Filter">
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
			<select
				bind:value={selectedCurriculumId}
				onchange={() => {
					selectedSubjectId = '';
					selectedLevelId = '';
					selectedChapterId = '';
					selectedTopicId = '';
				}}
				aria-label="Curriculum"
				class="rounded-lg border-slate-300 text-xs"
			>
				<option value="">All Curricula</option>
				{#each data.hierarchy.curricula as c (c.id)}
					<option value={c.id}>{c.name}</option>
				{/each}
			</select>

			<select
				bind:value={selectedSubjectId}
				onchange={() => {
					selectedLevelId = '';
					selectedChapterId = '';
					selectedTopicId = '';
				}}
				aria-label="Subject"
				class="rounded-lg border-slate-300 text-xs"
			>
				<option value="">All Subjects</option>
				{#each filteredSubjects as s (s.id)}
					<option value={s.id}>{s.name}</option>
				{/each}
			</select>

			<select
				bind:value={selectedLevelId}
				onchange={() => {
					selectedChapterId = '';
					selectedTopicId = '';
				}}
				aria-label="Academic Level"
				class="rounded-lg border-slate-300 text-xs"
			>
				<option value="">All Academic Levels</option>
				{#each filteredLevels as l (l.id)}
					<option value={l.id}>{l.name}</option>
				{/each}
			</select>

			<select
				bind:value={selectedChapterId}
				onchange={() => {
					selectedTopicId = '';
				}}
				aria-label="Chapter"
				class="rounded-lg border-slate-300 text-xs"
			>
				<option value="">All Chapters</option>
				{#each filteredChapters as ch (ch.id)}
					<option value={ch.id}>{ch.title}</option>
				{/each}
			</select>

			<select
				bind:value={selectedTopicId}
				aria-label="Topic"
				class="rounded-lg border-slate-300 text-xs"
			>
				<option value="">All Topics</option>
				{#each filteredTopics as t (t.id)}
					<option value={t.id}>{t.title}</option>
				{/each}
			</select>
		</div>
	</Card>

	{#if !data.activeConcept}
		<EmptyState
			title="No curriculum concepts available"
			description="Curriculum hierarchies are published centrally by your platform administrator."
		/>
	{:else}
		<div class="grid gap-6 lg:grid-cols-12">
			<!-- Filtered Concept List -->
			<Card
				title="Concepts ({filteredConcepts.length})"
				subtitle="Click a concept to refocus the graph."
				class="lg:col-span-4"
			>
				{#if filteredConcepts.length === 0}
					<p class="text-xs text-slate-500">No concepts match the current hierarchy filter.</p>
				{:else}
					<ul class="max-h-[440px] space-y-1 overflow-y-auto">
						{#each filteredConcepts as concept (concept.id)}
							<li>
								<a
									href="/curriculum?conceptId={concept.id}"
									class="block rounded-lg px-3 py-2 text-xs font-medium transition {concept.id ===
									data.activeConcept.id
										? 'bg-indigo-50 text-[#4F46E5]'
										: 'text-slate-700 hover:bg-slate-50'}"
								>
									{concept.title}
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<!-- Progressive Cytoscape Concept Map with Mastery Overlay -->
			<Card
				title="Progressive Concept Map — {data.activeConcept.title}"
				subtitle="Click any connected node to expand its neighborhood."
				class="lg:col-span-8"
			>
				{#snippet headerAction()}
					<select
						aria-label="Classroom mastery overlay"
						value={overlayClassroomId}
						onchange={handleOverlayChange}
						class="rounded-lg border-slate-300 text-xs"
					>
						<option value="">No Mastery Overlay</option>
						{#each data.teacherClassrooms as c (c.id)}
							<option value={c.id}>Mastery Overlay: {c.name}</option>
						{/each}
					</select>
				{/snippet}

				{#if overlayLoading}
					<p class="mb-2 text-xs text-slate-500">Loading classroom mastery overlay…</p>
				{/if}
				<ConceptMapGraph
					nodes={displayedNodes}
					edges={displayedEdges}
					onSelectNode={handleSelectConcept}
				/>
			</Card>
		</div>

		<!-- Concept Inspector + Misconceptions -->
		<div class="grid gap-6 lg:grid-cols-2">
			<Card title="Concept Details &amp; Learning Objectives">
				<p class="text-sm text-slate-700">{data.activeConcept.explanation}</p>
				{#if data.activeConcept.learningObjectives.length > 0}
					<h3 class="mt-4 text-xs font-semibold tracking-wide text-slate-500 uppercase">
						Learning Objectives
					</h3>
					<ul class="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
						{#each data.activeConcept.learningObjectives as obj (obj)}
							<li>{obj}</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<Card title="Known Misconception Tags" subtitle="Diagnostic indicators linked to this concept.">
				{#if data.misconceptions.length === 0}
					<EmptyState
						title="No misconception tags mapped yet"
						description="Misconception tags will appear here once linked in the canonical curriculum."
					/>
				{:else}
					<ul class="space-y-3">
						{#each data.misconceptions as tag (tag.id)}
							<li class="rounded-lg border border-slate-200 bg-slate-50 p-3">
								<div class="flex items-center justify-between gap-2">
									<p class="text-xs font-semibold text-slate-900">{tag.label}</p>
									<span class="font-mono text-[11px] text-slate-500">{tag.code}</span>
								</div>
								<p class="mt-1 text-xs text-slate-600">{tag.description}</p>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>
		</div>

		<!-- Five Teaching Modes -->
		<Card
			title="Five Teaching Modes"
			subtitle="Distinguishes Central Approved Content from Teacher-Created Content."
		>
			<div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
				{#each teachingModes as mode (mode.key)}
					<button
						type="button"
						onclick={() => (activeMode = mode.key)}
						class="rounded-lg px-3 py-1.5 text-xs font-medium transition {activeMode === mode.key
							? 'bg-[#4F46E5] text-white'
							: 'bg-slate-100 text-slate-700 hover:bg-slate-200'}"
					>
						{mode.label}
					</button>
				{/each}
			</div>

			<div class="mt-4 space-y-4">
				{#if filteredMaterials.length === 0}
					<EmptyState
						title="No materials in this teaching mode yet"
						description="Author teacher-owned content below or assign central materials when published."
					/>
				{:else}
					<div class="grid gap-4 md:grid-cols-2">
						{#each filteredMaterials as mat (mat.id)}
							<div class="rounded-xl border border-slate-200 p-4">
								<div class="flex items-start justify-between gap-2">
									<h3 class="text-sm font-semibold text-slate-900">{mat.title}</h3>
									<div class="flex items-center gap-1.5">
										{#if mat.isAssigned}
											<Badge variant="success">Assigned</Badge>
										{/if}
										<Badge variant={mat.provenance === 'CENTRAL_APPROVED' ? 'success' : 'indigo'}>
											{mat.provenance === 'CENTRAL_APPROVED'
												? 'Central Approved'
												: 'Teacher Created'}
										</Badge>
									</div>
								</div>
								<p class="mt-2 text-xs whitespace-pre-line text-slate-600">{mat.body}</p>
								{#if mat.mediaUrl}
									<a
										href={mat.mediaUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="mt-3 inline-block text-xs font-medium text-[#4F46E5] hover:underline"
									>
										View attached Cloudinary media →
									</a>
								{/if}

								{#if data.teacherClassrooms.length > 0}
									<form
										method="POST"
										action="?/assignMaterial"
										{@attach enhance()}
										class="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3"
									>
										<input type="hidden" name="materialId" value={mat.id} />
										<select name="classroomId" class="flex-1 rounded-lg border-slate-300 text-xs">
											{#each data.teacherClassrooms as c (c.id)}
												<option value={c.id}>{c.name}</option>
											{/each}
										</select>
										<button
											type="submit"
											class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
										>
											Assign
										</button>
									</form>
								{/if}
							</div>
						{/each}
					</div>
				{/if}

				{#if data.canCreateMaterials}
					<form
						method="POST"
						action="?/createMaterial"
						{@attach enhance()}
						class="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
					>
						<input type="hidden" name="conceptId" value={data.activeConcept.id} />
						<input type="hidden" name="mode" value={activeMode} />
						<input type="hidden" name="mediaPublicId" value={uploadedMediaPublicId} />
						<div class="sm:col-span-2">
							<p class="text-xs font-semibold text-slate-800">
								Add Teacher-Created Material ({activeMode.replaceAll('_', ' ')})
							</p>
						</div>
						<input
							name="title"
							required
							placeholder="Material title"
							class="rounded-lg border-slate-300 text-xs"
						/>
						<input
							name="mediaUrl"
							bind:value={uploadedMediaUrl}
							placeholder="Cloudinary secure URL (or upload below)"
							class="rounded-lg border-slate-300 text-xs"
						/>
						<div class="sm:col-span-2">
							<label for="cloudinary-upload" class="block text-[11px] font-medium text-slate-600">
								Secure Signed Upload (PNG, JPEG, WebP, SVG, MP4, PDF — max 25 MB)
							</label>
							<input
								id="cloudinary-upload"
								type="file"
								accept="image/*,video/mp4,application/pdf"
								onchange={handleFileUpload}
								class="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#4F46E5] hover:file:bg-indigo-100"
							/>
							{#if uploadStatus}
								<p class="mt-1 text-xs text-[#16A34A]">{uploadStatus}</p>
							{/if}
							{#if uploadError}
								<p class="mt-1 text-xs text-[#DC2626]">{uploadError}</p>
							{/if}
						</div>
						<textarea
							name="body"
							required
							rows="3"
							placeholder="Explanation, worked steps, derivation, or real-life example…"
							class="rounded-lg border-slate-300 text-xs sm:col-span-2"
						></textarea>
						<div class="flex justify-end sm:col-span-2">
							<button
								type="submit"
								class="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
							>
								Save Teacher Material
							</button>
						</div>
					</form>
				{/if}
			</div>
		</Card>

		<!-- Curriculum Change Proposal -->
		{#if data.canProposeCurriculum}
			<Card
				title="Propose Curriculum Improvement"
				subtitle="Proposals are queued for Admin review and never auto-publish to the central curriculum."
			>
				<form method="POST" action="?/proposeChange" {@attach enhance()} class="grid gap-3 sm:grid-cols-2">
					<input type="hidden" name="conceptId" value={data.activeConcept.id} />
					<textarea
						name="proposedChange"
						required
						rows="2"
						placeholder="Describe the proposed edit or prerequisite relationship…"
						class="rounded-lg border-slate-300 text-xs"
					></textarea>
					<textarea
						name="rationale"
						required
						rows="2"
						placeholder="Pedagogical rationale or classroom evidence…"
						class="rounded-lg border-slate-300 text-xs"
					></textarea>
					<div class="flex justify-end sm:col-span-2">
						<button
							type="submit"
							class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
						>
							Submit Proposal to Admin
						</button>
					</div>
				</form>
			</Card>
		{/if}
	{/if}
</div>
