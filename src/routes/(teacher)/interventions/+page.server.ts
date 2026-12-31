import { fail } from '@sveltejs/kit';
import { desc, eq, inArray, or } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { updateInterventionSchema } from '#lib/schemas';
import {
	getTeacherClassroomIds,
	requireInterventionOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	assessmentAssignments,
	assessments,
	classrooms,
	getDb,
	interventionRecords,
	profiles,
	users
} from '#lib/server/db';

const STATUS_TO_DB = {
	OPEN: 'open',
	REVIEWED: 'in_progress',
	IN_PROGRESS: 'in_progress',
	RESOLVED: 'resolved'
} as const;

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const rows = await db
		.select({
			id: interventionRecords.id,
			classroomId: interventionRecords.classroomId,
			studentId: users.id,
			studentName: profiles.displayName,
			studentEmail: users.email,
			classroomName: classrooms.name,
			triggerType: interventionRecords.triggerType,
			status: interventionRecords.status,
			notes: interventionRecords.notes,
			actionPlanJson: interventionRecords.actionPlanJson,
			createdAt: interventionRecords.createdAt
		})
		.from(interventionRecords)
		.innerJoin(users, eq(interventionRecords.studentId, users.id))
		.leftJoin(profiles, eq(profiles.userId, users.id))
		.leftJoin(classrooms, eq(interventionRecords.classroomId, classrooms.id))
		.where(
			ownedIds.length > 0
				? or(
						eq(interventionRecords.createdBy, teacher.id),
						inArray(interventionRecords.classroomId, ownedIds)
					)
				: eq(interventionRecords.createdBy, teacher.id)
		)
		.orderBy(desc(interventionRecords.createdAt));

	return {
		interventions: rows.map((r) => {
			const plan = (r.actionPlanJson ?? {}) as Record<string, string>;
			return {
				id: r.id,
				classroomId: r.classroomId ?? '',
				studentId: r.studentId,
				studentName: r.studentName ?? r.studentEmail,
				classroomName: r.classroomName ?? 'Assigned Classroom',
				signalType: r.triggerType.toUpperCase(),
				signalSummary: r.notes,
				supportingEvidence: plan.supportingEvidence ?? r.notes,
				status: r.status.toUpperCase(),
				teacherNotes: plan.teacherNotes ?? r.notes,
				followUpAt: plan.followUpAt ?? null,
				outcomeNotes: plan.outcomeNotes ?? '',
				createdAt: r.createdAt.toISOString()
			};
		})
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
		const currentPlan = (existing.actionPlanJson ?? {}) as Record<string, unknown>;

		await db
			.update(interventionRecords)
			.set({
				status: parsed.data.status ? STATUS_TO_DB[parsed.data.status] : existing.status,
				notes: parsed.data.teacherNotes ?? existing.notes,
				actionPlanJson: {
					...currentPlan,
					teacherNotes: parsed.data.teacherNotes ?? currentPlan.teacherNotes,
					followUpAt: parsed.data.followUpAt || currentPlan.followUpAt || null,
					outcomeNotes: parsed.data.outcomeNotes ?? currentPlan.outcomeNotes ?? ''
				},
				resolvedAt: parsed.data.status === 'RESOLVED' ? new Date() : existing.resolvedAt,
				updatedAt: new Date()
			})
			.where(eq(interventionRecords.id, existing.id));

		return { successMessage: 'Intervention review updated.' };
	},

	assignPractice: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const interventionId = String(fd.get('interventionId') ?? '');
		const db = getDb();

		const existing = await requireInterventionOwner(teacher.id, interventionId, db);

		const [practice] = await db
			.insert(assessments)
			.values({
				classroomId: existing.classroomId,
				authorId: teacher.id,
				title: `Follow-up Practice: ${existing.triggerType.replaceAll('_', ' ')}`,
				description: `Assigned from intervention review signal: ${existing.notes}`,
				assessmentType: 'practice_check',
				sourceScope: 'teacher',
				status: 'published'
			})
			.returning({ id: assessments.id });

		if (practice) {
			await db.insert(assessmentAssignments).values({
				assessmentId: practice.id,
				classroomId: existing.classroomId,
				studentId: existing.studentId,
				assignedBy: teacher.id,
				dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
				status: 'open'
			});
		}

		await db
			.update(interventionRecords)
			.set({ status: 'in_progress', updatedAt: new Date() })
			.where(eq(interventionRecords.id, existing.id));

		return {
			successMessage:
				'Targeted practice problem set assigned to student and intervention marked In Progress.'
		};
	}
};
