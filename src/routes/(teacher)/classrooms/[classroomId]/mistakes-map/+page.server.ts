import { and, avg, count, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	classroomMemberships,
	concepts,
	getDb,
	masteryRecords,
	misconceptionTags,
	mistakeRecords
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

	const conceptId = url.searchParams.get('conceptId') || '';
	const from = url.searchParams.get('from') || '';
	const to = url.searchParams.get('to') || '';

	const [memberRows, filterConcepts] = await Promise.all([
		db
			.select({ userId: classroomMemberships.userId })
			.from(classroomMemberships)
			.where(
				and(
					eq(classroomMemberships.classroomId, classroom.id),
					eq(classroomMemberships.role, 'student'),
					eq(classroomMemberships.status, 'active')
				)
			),
		db.select({ id: concepts.id, title: concepts.name }).from(concepts).limit(100)
	]);

	const studentIds = memberRows.map((m) => m.userId);
	if (studentIds.length === 0) {
		return {
			classroom,
			filters: { conceptId, from, to },
			filterConcepts,
			conceptWeaknesses: [],
			misconceptionSummary: [],
			prerequisiteWeaknesses: []
		};
	}

	const mistakeFilters = [inArray(mistakeRecords.studentId, studentIds)];
	if (conceptId) mistakeFilters.push(eq(mistakeRecords.conceptId, conceptId));
	if (from) mistakeFilters.push(gte(mistakeRecords.createdAt, new Date(from)));
	if (to) mistakeFilters.push(lte(mistakeRecords.createdAt, new Date(to)));

	const [conceptWeaknesses, misconceptionSummary] = await Promise.all([
		db
			.select({
				conceptId: concepts.id,
				conceptTitle: concepts.name,
				avgMastery: avg(masteryRecords.masteryScore),
				affectedStudents: count(masteryRecords.studentId)
			})
			.from(masteryRecords)
			.innerJoin(concepts, eq(masteryRecords.conceptId, concepts.id))
			.where(
				conceptId
					? and(
							inArray(masteryRecords.studentId, studentIds),
							eq(masteryRecords.conceptId, conceptId)
						)
					: inArray(masteryRecords.studentId, studentIds)
			)
			.groupBy(concepts.id, concepts.name)
			.orderBy(avg(masteryRecords.masteryScore))
			.limit(12),
		db
			.select({
				code: misconceptionTags.code,
				label: misconceptionTags.name,
				affectedStudents: sql<number>`count(distinct ${mistakeRecords.studentId})::int`,
				totalOccurrences: sql<number>`count(*)::int`
			})
			.from(mistakeRecords)
			.innerJoin(misconceptionTags, eq(mistakeRecords.misconceptionTagId, misconceptionTags.id))
			.where(and(...mistakeFilters))
			.groupBy(misconceptionTags.code, misconceptionTags.name)
			.orderBy(desc(sql`count(*)`))
			.limit(10)
	]);

	return {
		classroom,
		filters: { conceptId, from, to },
		filterConcepts,
		conceptWeaknesses: conceptWeaknesses.map((r) => ({
			...r,
			avgMastery: Math.round(Number(r.avgMastery ?? 0)),
			affectedStudents: Number(r.affectedStudents)
		})),
		misconceptionSummary: misconceptionSummary.map((r) => ({
			...r,
			affectedStudents: Number(r.affectedStudents ?? 0),
			totalOccurrences: Number(r.totalOccurrences ?? 0)
		})),
		prerequisiteWeaknesses: [] as {
			prerequisiteId: string;
			prerequisiteTitle: string;
			linkedStudentCount: number;
			evidenceCount: number;
		}[]
	};
};
