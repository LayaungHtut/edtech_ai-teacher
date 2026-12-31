import { error, redirect } from '@sveltejs/kit';
import { and, eq, inArray, or } from 'drizzle-orm';
import {
	assessments,
	classroomMemberships,
	classrooms,
	getDb,
	interventionRecords,
	type AppDatabase
} from '../db';

export type AuthenticatedTeacher = NonNullable<App.Locals['user']>;

export function requireTeacher(
	locals: App.Locals,
	options: { isApi?: boolean } = {}
): AuthenticatedTeacher {
	if (!locals.user || !locals.session) {
		if (options.isApi) {
			throw error(401, 'Authentication required.');
		}
		throw redirect(303, '/login');
	}

	if (
		locals.user.role !== 'teacher' &&
		locals.user.role !== 'lead_teacher' &&
		locals.user.role !== 'admin'
	) {
		throw error(403, 'Teacher authorization required.');
	}

	return locals.user;
}

/**
 * Returns IDs of all classrooms where this teacher is lead_teacher, co_teacher, or creator.
 */
export async function getTeacherClassroomIds(
	teacherId: string,
	db: AppDatabase = getDb()
): Promise<string[]> {
	const [createdRows, membershipRows] = await Promise.all([
		db
			.select({ id: classrooms.id })
			.from(classrooms)
			.where(eq(classrooms.createdBy, teacherId)),
		db
			.select({ id: classroomMemberships.classroomId })
			.from(classroomMemberships)
			.where(
				and(
					eq(classroomMemberships.userId, teacherId),
					eq(classroomMemberships.status, 'active'),
					inArray(classroomMemberships.role, ['lead_teacher', 'co_teacher'])
				)
			)
	]);

	return Array.from(new Set([...createdRows.map((r) => r.id), ...membershipRows.map((r) => r.id)]));
}

/**
 * Anti-IDOR classroom ownership guard.
 */
export async function requireClassroomOwner(
	teacherId: string,
	classroomId: string,
	db: AppDatabase = getDb()
) {
	const ownedIds = await getTeacherClassroomIds(teacherId, db);
	if (!ownedIds.includes(classroomId)) {
		throw error(403, 'You do not have access to this classroom.');
	}

	const rows = await db
		.select()
		.from(classrooms)
		.where(eq(classrooms.id, classroomId))
		.limit(1);

	const classroom = rows[0];
	if (!classroom) {
		throw error(404, 'Classroom not found.');
	}
	return classroom;
}

/**
 * Anti-IDOR student access guard.
 * Verifies student is enrolled in at least one classroom owned by this teacher.
 */
export async function requireStudentAccess(
	teacherId: string,
	studentId: string,
	db: AppDatabase = getDb()
) {
	const ownedIds = await getTeacherClassroomIds(teacherId, db);
	if (ownedIds.length === 0) {
		throw error(403, 'You do not have access to this student.');
	}

	const rows = await db
		.select({
			classroomId: classrooms.id,
			classroomName: classrooms.name,
			membershipId: classroomMemberships.id
		})
		.from(classroomMemberships)
		.innerJoin(classrooms, eq(classroomMemberships.classroomId, classrooms.id))
		.where(
			and(
				eq(classroomMemberships.userId, studentId),
				eq(classroomMemberships.role, 'student'),
				inArray(classroomMemberships.classroomId, ownedIds)
			)
		);

	if (rows.length === 0) {
		throw error(403, 'You do not have access to this student.');
	}

	return rows;
}

/**
 * Anti-IDOR assessment ownership guard.
 */
export async function requireAssessmentOwner(
	teacherId: string,
	assessmentId: string,
	db: AppDatabase = getDb()
) {
	const ownedClassroomIds = await getTeacherClassroomIds(teacherId, db);
	const rows = await db
		.select()
		.from(assessments)
		.where(
			and(
				eq(assessments.id, assessmentId),
				ownedClassroomIds.length > 0
					? or(
							eq(assessments.authorId, teacherId),
							inArray(assessments.classroomId, ownedClassroomIds)
						)
					: eq(assessments.authorId, teacherId)
			)
		)
		.limit(1);

	const assessment = rows[0];
	if (!assessment) {
		throw error(403, 'You do not have access to this assessment.');
	}

	return assessment;
}

/**
 * Anti-IDOR intervention ownership guard.
 */
export async function requireInterventionOwner(
	teacherId: string,
	interventionId: string,
	db: AppDatabase = getDb()
) {
	const ownedClassroomIds = await getTeacherClassroomIds(teacherId, db);
	const rows = await db
		.select()
		.from(interventionRecords)
		.where(
			and(
				eq(interventionRecords.id, interventionId),
				ownedClassroomIds.length > 0
					? or(
							eq(interventionRecords.createdBy, teacherId),
							inArray(interventionRecords.classroomId, ownedClassroomIds)
						)
					: eq(interventionRecords.createdBy, teacherId)
			)
		)
		.limit(1);

	const item = rows[0];
	if (!item) {
		throw error(403, 'You do not have access to this intervention.');
	}

	return item;
}
