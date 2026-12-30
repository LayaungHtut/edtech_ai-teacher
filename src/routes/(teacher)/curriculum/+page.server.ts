import { fail } from '@sveltejs/kit';
import { desc, eq, inArray, or } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { curriculumProposalSchema, teachingMaterialSchema } from '#lib/schemas';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	academicLevels,
	chapters,
	classrooms,
	conceptRelationships,
	concepts,
	curricula,
	curriculumProposals,
	getDb,
	misconceptionTags,
	subjects,
	teachingMaterials,
	topics
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const selectedConceptId = url.searchParams.get('conceptId');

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
		db
			.select({ id: classrooms.id, name: classrooms.name })
			.from(classrooms)
			.where(eq(classrooms.teacherId, teacher.id))
	]);

	const activeConcept =
		allConcepts.find((c) => c.id === selectedConceptId) ?? allConcepts[0] ?? null;

	if (!activeConcept) {
		return {
			hierarchy: {
				curricula: allCurricula,
				subjects: allSubjects,
				levels: allLevels,
				chapters: allChapters,
				topics: allTopics,
				concepts: allConcepts
			},
			teacherClassrooms,
			activeConcept: null,
			graph: { nodes: [], edges: [] },
			materials: [],
			misconceptions: [],
			canProposeCurriculum: teacher.canProposeCurriculum,
			canCreateMaterials: teacher.canCreateMaterials
		};
	}

	const [rels, materials, tags] = await Promise.all([
		db
			.select()
			.from(conceptRelationships)
			.where(
				or(
					eq(conceptRelationships.sourceConceptId, activeConcept.id),
					eq(conceptRelationships.targetConceptId, activeConcept.id)
				)
			)
			.limit(25),
		db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.conceptId, activeConcept.id))
			.orderBy(desc(teachingMaterials.createdAt)),
		db
			.select()
			.from(misconceptionTags)
			.where(eq(misconceptionTags.conceptId, activeConcept.id))
	]);

	const nodeIds = Array.from(
		new Set([
			activeConcept.id,
			...rels.map((r) => r.sourceConceptId),
			...rels.map((r) => r.targetConceptId)
		])
	);
	const neighborConcepts = await db
		.select()
		.from(concepts)
		.where(inArray(concepts.id, nodeIds));

	return {
		hierarchy: {
			curricula: allCurricula,
			subjects: allSubjects,
			levels: allLevels,
			chapters: allChapters,
			topics: allTopics,
			concepts: allConcepts
		},
		teacherClassrooms,
		activeConcept,
		graph: {
			nodes: neighborConcepts.map((c) => ({
				id: c.id,
				label: c.title,
				isFocus: c.id === activeConcept.id
			})),
			edges: rels.map((r) => ({
				id: r.id,
				source: r.sourceConceptId,
				target: r.targetConceptId,
				relationType: r.relationType
			}))
		},
		materials,
		misconceptions: tags,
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
		await db.insert(teachingMaterials).values({
			conceptId: parsed.data.conceptId,
			mode: parsed.data.mode,
			provenance: 'TEACHER_CREATED',
			title: parsed.data.title,
			body: parsed.data.body,
			mediaUrl: parsed.data.mediaUrl || null,
			mediaPublicId: parsed.data.mediaPublicId || null,
			createdByTeacherId: teacher.id
		});

		return { successMessage: 'Teacher-created teaching material saved.' };
	},

	assignMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const materialId = String(fd.get('materialId') ?? '');
		const classroomId = String(fd.get('classroomId') ?? '');

		const db = getDb();
		if (classroomId) {
			await requireClassroomOwner(teacher.id, classroomId, db);
		}

		await db
			.update(teachingMaterials)
			.set({
				isAssigned: true,
				classroomId: classroomId || null
			})
			.where(eq(teachingMaterials.id, materialId));

		return { successMessage: 'Teaching material assigned to classroom.' };
	},

	proposeChange: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		if (!teacher.canProposeCurriculum) {
			return fail(403, { error: 'Your account is not permitted to submit curriculum proposals.' });
		}

		const fd = await request.formData();
		const parsed = curriculumProposalSchema.safeParse({
			conceptId: String(fd.get('conceptId') ?? ''),
			proposedChange: String(fd.get('proposedChange') ?? ''),
			rationale: String(fd.get('rationale') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Provide both the proposed change and rationale (min 10 chars).' });
		}

		const db = getDb();
		await db.insert(curriculumProposals).values({
			...parsed.data,
			teacherId: teacher.id,
			status: 'PENDING_ADMIN_REVIEW'
		});

		return { proposalSubmitted: true };
	}
};
