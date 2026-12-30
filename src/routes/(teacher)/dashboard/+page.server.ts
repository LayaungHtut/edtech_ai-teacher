import { and, avg, count, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { dashboardFilterSchema } from '#lib/schemas';
import { requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentAttempts,
	assessments,
	classroomEnrollments,
	classrooms,
	concepts,
	curricula,
	getDb,
	interventions,
	misconceptionTags,
	retentionReviews,
	studentConceptMastery,
	studentMistakes,
	subjects
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const parsed = dashboardFilterSchema.safeParse({
		classroomId: url.searchParams.get('classroomId') || undefined,
		subjectId: url.searchParams.get('subjectId') || undefined,
		curriculumId: url.searchParams.get('curriculumId') || undefined,
		from: url.searchParams.get('from') || undefined,
		to: url.searchParams.get('to') || undefined
	});

	const filters = parsed.success ? parsed.data : {};

	const teacherClassroomConditions = [eq(classrooms.teacherId, teacher.id)];
	if (filters.classroomId) teacherClassroomConditions.push(eq(classrooms.id, filters.classroomId));
	if (filters.subjectId) teacherClassroomConditions.push(eq(classrooms.subjectId, filters.subjectId));
	if (filters.curriculumId) {
		teacherClassroomConditions.push(eq(classrooms.curriculumId, filters.curriculumId));
	}

	const [scopedClassrooms, allSubjects, allCurricula] = await Promise.all([
		db
			.select({
				id: classrooms.id,
				name: classrooms.name,
				subjectId: classrooms.subjectId,
				curriculumId: classrooms.curriculumId
			})
			.from(classrooms)
			.where(and(...teacherClassroomConditions)),
		db.select({ id: subjects.id, name: subjects.name }).from(subjects),
		db.select({ id: curricula.id, name: curricula.name }).from(curricula)
	]);

	const classroomIds = scopedClassrooms.map((c) => c.id);

	if (classroomIds.length === 0) {
		return {
			filters,
			filterOptions: { subjects: allSubjects, curricula: allCurricula },
			kpis: {
				classroomCount: 0,
				studentCount: 0,
				activeSessions: 0,
				upcomingAssessments: 0,
				completedAssessments: 0,
				interventionCount: 0,
				avgMasteryPercent: 0,
				overdueReviews: 0
			},
			masteryByConcept: [],
			errorCategoryCounts: [],
			commonMisconceptions: [],
			recentAssessments: []
		};
	}

	const now = new Date();
	const fromDate = filters.from ? new Date(filters.from) : undefined;
	const toDate = filters.to ? new Date(filters.to) : undefined;

	const mistakeDateFilters = [inArray(studentMistakes.classroomId, classroomIds)];
	if (fromDate) mistakeDateFilters.push(gte(studentMistakes.lastOccurredAt, fromDate));
	if (toDate) mistakeDateFilters.push(lte(studentMistakes.lastOccurredAt, toDate));

	const [
		studentCountRows,
		assessmentRows,
		interventionRows,
		masteryAvgRows,
		overdueReviewRows,
		masteryByConcept,
		errorCategoryCounts,
		commonMisconceptions,
		recentAssessments
	] = await Promise.all([
		db
			.select({ value: count() })
			.from(classroomEnrollments)
			.where(
				and(
					inArray(classroomEnrollments.classroomId, classroomIds),
					eq(classroomEnrollments.isActive, true)
				)
			),
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				status: assessments.status,
				dueAt: assessments.dueAt
			})
			.from(assessments)
			.where(inArray(assessments.classroomId, classroomIds)),
		db
			.select({ value: count() })
			.from(interventions)
			.where(
				and(
					inArray(interventions.classroomId, classroomIds),
					eq(interventions.status, 'OPEN')
				)
			),
		db
			.select({ value: avg(studentConceptMastery.masteryPercent) })
			.from(studentConceptMastery)
			.where(inArray(studentConceptMastery.classroomId, classroomIds)),
		db
			.select({ value: count() })
			.from(retentionReviews)
			.where(
				and(
					inArray(retentionReviews.classroomId, classroomIds),
					isNull(retentionReviews.completedAt),
					lte(retentionReviews.scheduledFor, now)
				)
			),
		db
			.select({
				conceptTitle: concepts.title,
				avgMastery: avg(studentConceptMastery.masteryPercent),
				avgRetention: avg(studentConceptMastery.retentionPercent)
			})
			.from(studentConceptMastery)
			.innerJoin(concepts, eq(studentConceptMastery.conceptId, concepts.id))
			.where(inArray(studentConceptMastery.classroomId, classroomIds))
			.groupBy(concepts.title)
			.limit(8),
		db
			.select({
				category: studentMistakes.primaryErrorCategory,
				total: count()
			})
			.from(studentMistakes)
			.where(and(...mistakeDateFilters))
			.groupBy(studentMistakes.primaryErrorCategory),
		db
			.select({
				code: misconceptionTags.code,
				label: misconceptionTags.label,
				occurrences: sql<number>`sum(${studentMistakes.frequency})::int`
			})
			.from(studentMistakes)
			.innerJoin(misconceptionTags, eq(studentMistakes.misconceptionTagId, misconceptionTags.id))
			.where(and(...mistakeDateFilters))
			.groupBy(misconceptionTags.code, misconceptionTags.label)
			.orderBy(desc(sql`sum(${studentMistakes.frequency})`))
			.limit(6),
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				status: assessments.status,
				dueAt: assessments.dueAt,
				avgScore: avg(assessmentAttempts.scorePercent),
				attemptCount: count(assessmentAttempts.id)
			})
			.from(assessments)
			.leftJoin(assessmentAttempts, eq(assessmentAttempts.assessmentId, assessments.id))
			.where(inArray(assessments.classroomId, classroomIds))
			.groupBy(assessments.id)
			.orderBy(desc(assessments.updatedAt))
			.limit(6)
	]);

	const upcomingAssessments = assessmentRows.filter(
		(a) => a.status === 'PUBLISHED' || a.status === 'SCHEDULED'
	).length;
	const completedAssessments = assessmentRows.filter((a) => a.status === 'CLOSED').length;

	return {
		filters,
		filterOptions: { subjects: allSubjects, curricula: allCurricula },
		kpis: {
			classroomCount: scopedClassrooms.length,
			studentCount: Number(studentCountRows[0]?.value ?? 0),
			activeSessions: upcomingAssessments,
			upcomingAssessments,
			completedAssessments,
			interventionCount: Number(interventionRows[0]?.value ?? 0),
			avgMasteryPercent: Math.round(Number(masteryAvgRows[0]?.value ?? 0)),
			overdueReviews: Number(overdueReviewRows[0]?.value ?? 0)
		},
		masteryByConcept: masteryByConcept.map((row) => ({
			conceptTitle: row.conceptTitle,
			avgMastery: Math.round(Number(row.avgMastery ?? 0)),
			avgRetention: Math.round(Number(row.avgRetention ?? 0))
		})),
		errorCategoryCounts: errorCategoryCounts.map((row) => ({
			category: row.category,
			total: Number(row.total)
		})),
		commonMisconceptions: commonMisconceptions.map((row) => ({
			code: row.code,
			label: row.label,
			occurrences: Number(row.occurrences ?? 0)
		})),
		recentAssessments: recentAssessments.map((row) => ({
			id: row.id,
			title: row.title,
			status: row.status,
			dueAt: row.dueAt?.toISOString() ?? null,
			avgScore: row.avgScore != null ? Math.round(Number(row.avgScore)) : null,
			attemptCount: Number(row.attemptCount)
		}))
	};
};
