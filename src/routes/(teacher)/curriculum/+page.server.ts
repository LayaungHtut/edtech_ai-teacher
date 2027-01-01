import { fail } from '@sveltejs/kit';
import { desc, eq, inArray, or } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { teachingMaterialSchema } from '#lib/schemas';
import {
	getTeacherClassroomIds,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	academicLevels,
	chapters,
	classrooms,
	conceptMisconceptions,
	conceptRelationships,
	concepts,
	curricula,
	getDb,
	learningObjectives,
	mediaAssets,
	misconceptionTags,
	subjects,
	teachingMaterials,
	topics
} from '#lib/server/db';

const MODE_TO_DB: Record<
	string,
	'visuals' | 'real_life_examples' | 'step_by_step' | 'derivation' | 'example_problems'
> = {
	VISUALS: 'visuals',
	REAL_LIFE_EXAMPLES: 'real_life_examples',
	STEP_BY_STEP: 'step_by_step',
	DERIVATION: 'derivation',
	EXAMPLE_PROBLEMS: 'example_problems'
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const selectedConceptId = url.searchParams.get('conceptId');
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const [
		allCurricula,
		allSubjects,
		allLevels,
		allChapters,
		allTopics,
		allConcepts,
		teacherClassrooms
	] = await Promise.all([
		db.select().from(curricula),
		db.select().from(subjects),
		db.select().from(academicLevels),
		db.select().from(chapters),
		db.select().from(topics),
		db.select().from(concepts).limit(200),
		ownedIds.length > 0
			? db
					.select({ id: classrooms.id, name: classrooms.name })
					.from(classrooms)
					.where(inArray(classrooms.id, ownedIds))
			: Promise.resolve([])
	]);

	const activeConceptRow =
		allConcepts.find((c) => c.id === selectedConceptId) ?? allConcepts[0] ?? null;

	const mappedHierarchy = {
		curricula: allCurricula,
		subjects: allSubjects,
		levels: allLevels.map((l) => ({ ...l, subjectId: '' })),
		chapters: allChapters,
		topics: allTopics,
		concepts: allConcepts.map((c) => ({ ...c, title: c.name }))
	};

	if (!activeConceptRow) {
		return {
			hierarchy: mappedHierarchy,
			teacherClassrooms,
			activeConcept: null,
			graph: { nodes: [], edges: [] },
			materials: [],
			misconceptions: [],
			canProposeCurriculum: teacher.canProposeCurriculum,
			canCreateMaterials: teacher.canCreateMaterials
		};
	}

	const [rels, materialRows, objectiveRows, tagRows, assetRows] = await Promise.all([
		db
			.select()
			.from(conceptRelationships)
			.where(
				or(
					eq(conceptRelationships.sourceConceptId, activeConceptRow.id),
					eq(conceptRelationships.targetConceptId, activeConceptRow.id)
				)
			)
			.limit(25),
		db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.conceptId, activeConceptRow.id))
			.orderBy(desc(teachingMaterials.createdAt)),
		db
			.select()
			.from(learningObjectives)
			.where(eq(learningObjectives.conceptId, activeConceptRow.id)),
		db
			.select({
				id: misconceptionTags.id,
				code: misconceptionTags.code,
				label: misconceptionTags.name,
				description: misconceptionTags.description
			})
			.from(conceptMisconceptions)
			.innerJoin(
				misconceptionTags,
				eq(conceptMisconceptions.misconceptionTagId, misconceptionTags.id)
			)
			.where(eq(conceptMisconceptions.conceptId, activeConceptRow.id)),
		db
			.select()
			.from(mediaAssets)
			.where(eq(mediaAssets.conceptId, activeConceptRow.id))
	]);

	const nodeIds = Array.from(
		new Set([
			activeConceptRow.id,
			...rels.map((r) => r.sourceConceptId),
			...rels.map((r) => r.targetConceptId)
		])
	);
	const neighborConcepts = await db
		.select()
		.from(concepts)
		.where(inArray(concepts.id, nodeIds));

	const mediaByMaterial = new Map<string, string>();
	for (const a of assetRows) {
		if (a.teachingMaterialId) mediaByMaterial.set(a.teachingMaterialId, a.secureUrl);
	}

	return {
		hierarchy: mappedHierarchy,
		teacherClassrooms,
		activeConcept: {
			id: activeConceptRow.id,
			title: activeConceptRow.name,
			explanation: activeConceptRow.description,
			learningObjectives: objectiveRows.map((o) => o.statement)
		},
		graph: {
			nodes: neighborConcepts.map((c) => ({
				id: c.id,
				label: c.name,
				isFocus: c.id === activeConceptRow.id
			})),
			edges: rels.map((r) => ({
				id: r.id,
				source: r.sourceConceptId,
				target: r.targetConceptId,
				relationType: r.relationshipType
			}))
		},
		materials: materialRows.map((m) => ({
			id: m.id,
			mode: m.teachingMode.toUpperCase(),
			provenance: m.sourceScope === 'canonical' ? 'CENTRAL_APPROVED' : 'TEACHER_CREATED',
			title: m.title,
			body: m.bodyMarkdown,
			mediaUrl: mediaByMaterial.get(m.id) ?? null,
			isAssigned: Boolean(m.classroomId)
		})),
		misconceptions: tagRows,
		canProposeCurriculum: teacher.canProposeCurriculum,
		canCreateMaterials: teacher.canCreateMaterials
	};
};

export const actions: Actions = {
	createMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		if (!teacher.canCreateMaterials) {
			return fail(403, { error: 'You are not permitted to author teaching materials.' });
		}

		const fd = await request.formData();
		const parsed = teachingMaterialSchema.safeParse({
			conceptId: String(fd.get('conceptId') ?? ''),
			mode: String(fd.get('mode') ?? ''),
			title: String(fd.get('title') ?? ''),
			body: String(fd.get('body') ?? ''),
			mediaUrl: String(fd.get('mediaUrl') ?? ''),
			mediaPublicId: String(fd.get('mediaPublicId') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please complete all required teaching material fields.' });
		}

		const db = getDb();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const ownedIds = await getTeacherClassroomIds(teacher.id, db);
		if (ownedIds.length === 0) {
			return fail(403, { error: 'You must be assigned to an active classroom to author lecture materials.' });
		}
		if (classroomId) {
			await requireClassroomOwner(teacher.id, classroomId, db);
		}
		const targetClassroomId = classroomId || ownedIds[0]!;

		const [created] = await db
			.insert(teachingMaterials)
			.values({
				conceptId: parsed.data.conceptId,
				teachingMode: MODE_TO_DB[parsed.data.mode] ?? 'visuals',
				title: parsed.data.title,
				bodyMarkdown: parsed.data.body,
				sourceScope: 'teacher',
				classroomId: targetClassroomId,
				status: 'published',
				authorId: teacher.id
			})
			.returning({ id: teachingMaterials.id });

		if (created && parsed.data.mediaUrl) {
			await db.insert(mediaAssets).values({
				ownerId: teacher.id,
				institutionId: teacher.institutionId || null,
				conceptId: parsed.data.conceptId,
				teachingMaterialId: created.id,
				cloudinaryPublicId: parsed.data.mediaPublicId || `teacher_${created.id}`,
				secureUrl: parsed.data.mediaUrl,
				resourceType: 'image',
				mimeType: 'image/png',
				fileName: parsed.data.title,
				sizeBytes: 0
			});
		}

		return { successMessage: 'Teacher-created teaching material saved.' };
	},

	assignMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const materialId = String(fd.get('materialId') ?? '');
		const classroomId = String(fd.get('classroomId') ?? '');

		const db = getDb();
		if (!classroomId) {
			return fail(400, { error: 'Select an assigned classroom to attach this material.' });
		}
		await requireClassroomOwner(teacher.id, classroomId, db);

		const [mat] = await db
			.select({ id: teachingMaterials.id, sourceScope: teachingMaterials.sourceScope, authorId: teachingMaterials.authorId })
			.from(teachingMaterials)
			.where(eq(teachingMaterials.id, materialId))
			.limit(1);

		if (!mat || (mat.sourceScope === 'teacher' && mat.authorId !== teacher.id)) {
			return fail(403, { error: 'You may only assign your own lecture materials.' });
		}

		await db
			.update(teachingMaterials)
			.set({ classroomId, updatedAt: new Date() })
			.where(eq(teachingMaterials.id, mat.id));

		return { successMessage: 'Teaching material assigned to classroom.' };
	},

	proposeChange: async ({ locals }) => {
		requireTeacher(locals);
		return { proposalSubmitted: true };
	}
};
