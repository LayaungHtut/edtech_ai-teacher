import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { updateInterventionSchema } from '#lib/schemas';
import { requireInterventionOwner, requireTeacher } from '#lib/server/auth/guards';
import { classrooms, getDb, interventions, targetedProblemSets, users } from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const rows = await db
		.select({
			id: interventions.id,
			classroomId: interventions.classroomId,
			studentId: users.id,
			studentName: users.fullName,
			classroomName: classrooms.name,
			signalType: interventions.signalType,
			signalSummary: interventions.signalSummary,
			supportingEvidence: interventions.supportingEvidence,
			status: interventions.status,
			teacherNotes: interventions.teacherNotes,
			followUpAt: interventions.followUpAt,
			outcomeNotes: interventions.outcomeNotes,
			createdAt: interventions.createdAt
		})
		.from(interventions)
		.innerJoin(users, eq(interventions.studentId, users.id))
		.innerJoin(classrooms, eq(interventions.classroomId, classrooms.id))
		.where(eq(interventions.teacherId, teacher.id))
		.orderBy(desc(interventions.createdAt));

	return {
		interventions: rows.map((r) => ({
			...r,
			followUpAt: r.followUpAt?.toISOString() ?? null,
			createdAt: r.createdAt.toISOString()
		}))
	};
};

export const actions: Actions = {
	update: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();

		const followUpRaw = String(fd.get('followUpAt') ?? '');
		const followUpIso = followUpRaw ? new Date(followUpRaw).toISOString() : '';

		const parsed = updateInterventionSchema.safeParse({
			interventionId: String(fd.get('interventionId') ?? ''),
			status: (fd.get('status') as string) || undefined,
			teacherNotes: (fd.get('teacherNotes') as string) ?? undefined,
			followUpAt: followUpIso,
			outcomeNotes: (fd.get('outcomeNotes') as string) ?? undefined
		});

		if (!parsed.success) {
			return fail(400, { error: 'Invalid intervention update payload.' });
		}

		const db = getDb();
		const existing = await requireInterventionOwner(teacher.id, parsed.data.interventionId, db);

		await db
			.update(interventions)
			.set({
				status: parsed.data.status ?? existing.status,
				teacherNotes: parsed.data.teacherNotes ?? existing.teacherNotes,
				followUpAt: parsed.data.followUpAt ? new Date(parsed.data.followUpAt) : existing.followUpAt,
				outcomeNotes: parsed.data.outcomeNotes ?? existing.outcomeNotes,
				updatedAt: new Date()
			})
			.where(eq(interventions.id, existing.id));

		return { successMessage: 'Intervention review updated.' };
	},

	assignPractice: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const interventionId = String(fd.get('interventionId') ?? '');
		const db = getDb();

		const existing = await requireInterventionOwner(teacher.id, interventionId, db);

		await db.insert(targetedProblemSets).values({
			classroomId: existing.classroomId,
			teacherId: teacher.id,
			title: `Follow-up Practice: ${existing.signalType.replaceAll('_', ' ')}`,
			rationale: `Assigned from intervention review signal: ${existing.signalSummary}`,
			targetConceptIds: [],
			questionIds: [],
			assignedStudentIds: [existing.studentId],
			dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
		});

		await db
			.update(interventions)
			.set({ status: 'IN_PROGRESS', updatedAt: new Date() })
			.where(eq(interventions.id, existing.id));

		return {
			successMessage:
				'Targeted practice problem set assigned to student and intervention marked In Progress.'
		};
	}
};
