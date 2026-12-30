import { error, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import {
	assessments,
	classroomEnrollments,
	classrooms,
	getDb,
	interventions,
	type AppDatabase
} from '../db';

export type AuthenticatedTeacher = NonNullable<App.Locals['user']>;

/**
 * Requires an authenticated teacher user in `locals`.
 * Redirects page loads to /login or throws 401 for API routes.
 */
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
 * Anti-IDOR classroom ownership guard.
 * Verifies the classroom exists and belongs to the requesting teacher.
 */
export async function requireClassroomOwner(
	teacherId: string,
	classroomId: string,
	db: AppDatabase = getDb()
) {
	const rows = await db
		.select()
		.from(classrooms)
		.where(and(eq(classrooms.id, classroomId), eq(classrooms.teacherId, teacherId)))
		.limit(1);

	const classroom = rows[0];
	if (!classroom) {
		throw error(403, 'You do not have access to this classroom.');
	}

	return classroom;
}

/**
 * Anti-IDOR student access guard.
 * Verifies the target student is enrolled in at least one classroom owned by the requesting teacher.
 */
export async function requireStudentAccess(
	teacherId: string,
	studentId: string,
	db: AppDatabase = getDb()
) {
	const rows = await db
		.select({
			classroomId: classrooms.id,
			classroomName: classrooms.name,
			enrollmentId: classroomEnrollments.id
		})
		.from(classroomEnrollments)
		.innerJoin(classrooms, eq(classroomEnrollments.classroomId, classrooms.id))
		.where(
			and(
				eq(classroomEnrollments.studentId, studentId),
				eq(classrooms.teacherId, teacherId)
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
	const rows = await db
		.select()
		.from(assessments)
		.where(and(eq(assessments.id, assessmentId), eq(assessments.teacherId, teacherId)))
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
	const rows = await db
		.select()
		.from(interventions)
		.where(and(eq(interventions.id, interventionId), eq(interventions.teacherId, teacherId)))
		.limit(1);

	const item = rows[0];
	if (!item) {
		throw error(403, 'You do not have access to this intervention.');
	}

	return item;
}
