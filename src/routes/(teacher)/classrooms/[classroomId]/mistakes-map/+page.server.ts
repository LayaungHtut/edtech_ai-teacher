import { and, avg, count, desc, eq, gte, isNotNull, lte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	concepts,
	getDb,
	misconceptionTags,
	studentConceptMastery,
	studentMistakes
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

	const conceptId = url.searchParams.get('conceptId') || '';
	const from = url.searchParams.get('from') || '';
	const to = url.searchParams.get('to') || '';

	const mistakeFilters = [eq(studentMistakes.classroomId, classroom.id)];
	if (conceptId) mistakeFilters.push(eq(studentMistakes.conceptId, conceptId));
	if (from) mistakeFilters.push(gte(studentMistakes.lastOccurredAt, new Date(from)));
	if (to) mistakeFilters.push(lte(studentMistakes.lastOccurredAt, new Date(to)));

	const [conceptWeaknesses, misconceptionSummary, prerequisiteWeaknesses, filterConcepts] =
		await Promise.all([
			db
				.select({
					conceptId: concepts.id,
					conceptTitle: concepts.title,
					avgMastery: avg(studentConceptMastery.masteryPercent),
					affectedStudents: count(studentConceptMastery.studentId)
				})
				.from(studentConceptMastery)
				.innerJoin(concepts, eq(studentConceptMastery.conceptId, concepts.id))
				.where(
					conceptId
						? and(
								eq(studentConceptMastery.classroomId, classroom.id),
								eq(studentConceptMastery.conceptId, conceptId)
							)
						: eq(studentConceptMastery.classroomId, classroom.id)
				)
				.groupBy(concepts.id, concepts.title)
				.orderBy(avg(studentConceptMastery.masteryPercent))
				.limit(12),
			db
				.select({
					code: misconceptionTags.code,
					label: misconceptionTags.label,
					affectedStudents: sql<number>`count(distinct ${studentMistakes.studentId})::int`,
					totalOccurrences: sql<number>`sum(${studentMistakes.frequency})::int`
				})
				.from(studentMistakes)
				.innerJoin(misconceptionTags, eq(studentMistakes.misconceptionTagId, misconceptionTags.id))
				.where(and(...mistakeFilters))
				.groupBy(misconceptionTags.code, misconceptionTags.label)
				.orderBy(desc(sql`sum(${studentMistakes.frequency})`))
				.limit(10),
			db
				.select({
					prerequisiteId: concepts.id,
					prerequisiteTitle: concepts.title,
					linkedStudentCount: sql<number>`count(distinct ${studentMistakes.studentId})::int`,
					evidenceCount: count(studentMistakes.id)
				})
				.from(studentMistakes)
				.innerJoin(concepts, eq(studentMistakes.possiblePrerequisiteConceptId, concepts.id))
				.where(and(...mistakeFilters, isNotNull(studentMistakes.possiblePrerequisiteConceptId)))
				.groupBy(concepts.id, concepts.title)
				.orderBy(desc(count(studentMistakes.id)))
				.limit(8),
			db.select({ id: concepts.id, title: concepts.title }).from(concepts).limit(100)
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
		prerequisiteWeaknesses: prerequisiteWeaknesses.map((r) => ({
			...r,
			linkedStudentCount: Number(r.linkedStudentCount ?? 0),
			evidenceCount: Number(r.evidenceCount ?? 0)
		}))
	};
};
