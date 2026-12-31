import { and, avg, count, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { dashboardFilterSchema } from '#lib/schemas';
import { getTeacherClassroomIds, requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentAttempts,
	assessments,
	classroomMemberships,
	classrooms,
	concepts,
	curricula,
	getDb,
	interventionRecords,
	masteryRecords,
	misconceptionTags,
	mistakeRecords,
	retentionSchedules,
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

	const [ownedIds, allSubjects, allCurricula] = await Promise.all([
		getTeacherClassroomIds(teacher.id, db),
		db.select({ id: subjects.id, name: subjects.name }).from(subjects),
		db.select({ id: curricula.id, name: curricula.name }).from(curricula)
	]);

	if (ownedIds.length === 0) {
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

	const classroomConditions = [inArray(classrooms.id, ownedIds)];
	if (filters.classroomId) classroomConditions.push(eq(classrooms.id, filters.classroomId));
	if (filters.subjectId) classroomConditions.push(eq(classrooms.subjectId, filters.subjectId));
	if (filters.curriculumId) {
		classroomConditions.push(eq(classrooms.curriculumId, filters.curriculumId));
	}

	const scopedClassrooms = await db
		.select({ id: classrooms.id, name: classrooms.name })
		.from(classrooms)
		.where(and(...classroomConditions));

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

	const enrolledStudentRows = await db
		.select({ studentId: classroomMemberships.userId })
		.from(classroomMemberships)
		.where(
			and(
				inArray(classroomMemberships.classroomId, classroomIds),
				eq(classroomMemberships.role, 'student'),
				eq(classroomMemberships.status, 'active')
			)
		);
	const studentIds = Array.from(new Set(enrolledStudentRows.map((r) => r.studentId)));

	const now = new Date();
	const fromDate = filters.from ? new Date(filters.from) : undefined;
	const toDate = filters.to ? new Date(filters.to) : undefined;

	const [assessmentRows, interventionRows, recentAssessments] = await Promise.all([
		db
			.select({ id: assessments.id, title: assessments.title, status: assessments.status })
			.from(assessments)
			.where(inArray(assessments.classroomId, classroomIds)),
		db
			.select({ value: count() })
			.from(interventionRecords)
			.where(
				and(
					inArray(interventionRecords.classroomId, classroomIds),
					eq(interventionRecords.status, 'open')
				)
			),
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				status: assessments.status,
				avgScore: avg(assessmentAttempts.scorePct),
				attemptCount: count(assessmentAttempts.id)
			})
			.from(assessments)
			.leftJoin(assessmentAttempts, eq(assessmentAttempts.assessmentId, assessments.id))
			.where(inArray(assessments.classroomId, classroomIds))
			.groupBy(assessments.id)
			.orderBy(desc(assessments.updatedAt))
			.limit(6)
	]);

	let avgMasteryPercent = 0;
	let overdueReviews = 0;
	let masteryByConcept: { conceptTitle: string; avgMastery: number; avgRetention: number }[] = [];
	let errorCategoryCounts: { category: string; total: number }[] = [];
	let commonMisconceptions: { code: string; label: string; occurrences: number }[] = [];

	if (studentIds.length > 0) {
		const mistakeConditions = [inArray(mistakeRecords.studentId, studentIds)];
		if (fromDate) mistakeConditions.push(gte(mistakeRecords.createdAt, fromDate));
		if (toDate) mistakeConditions.push(lte(mistakeRecords.createdAt, toDate));

		const [masteryAvgRows, overdueRows, conceptRows, categoryRows, miscRows] = await Promise.all([
			db
				.select({ value: avg(masteryRecords.masteryScore) })
				.from(masteryRecords)
				.where(inArray(masteryRecords.studentId, studentIds)),
			db
				.select({ value: count() })
				.from(retentionSchedules)
				.where(
					and(
						inArray(retentionSchedules.studentId, studentIds),
						lte(retentionSchedules.nextReviewAt, now)
					)
				),
			db
				.select({
					conceptTitle: concepts.name,
					avgMastery: avg(masteryRecords.masteryScore)
				})
				.from(masteryRecords)
				.innerJoin(concepts, eq(masteryRecords.conceptId, concepts.id))
				.where(inArray(masteryRecords.studentId, studentIds))
				.groupBy(concepts.name)
				.limit(8),
			db
				.select({
					category: misconceptionTags.category,
					total: count()
				})
				.from(mistakeRecords)
				.innerJoin(misconceptionTags, eq(mistakeRecords.misconceptionTagId, misconceptionTags.id))
				.where(and(...mistakeConditions))
				.groupBy(misconceptionTags.category),
			db
				.select({
					code: misconceptionTags.code,
					label: misconceptionTags.name,
					occurrences: sql<number>`count(*)::int`
				})
				.from(mistakeRecords)
				.innerJoin(misconceptionTags, eq(mistakeRecords.misconceptionTagId, misconceptionTags.id))
				.where(and(...mistakeConditions))
				.groupBy(misconceptionTags.code, misconceptionTags.name)
				.orderBy(desc(sql`count(*)`))
				.limit(6)
		]);

		avgMasteryPercent = Math.round(Number(masteryAvgRows[0]?.value ?? 0));
		overdueReviews = Number(overdueRows[0]?.value ?? 0);
		masteryByConcept = conceptRows.map((r) => ({
			conceptTitle: r.conceptTitle,
			avgMastery: Math.round(Number(r.avgMastery ?? 0)),
			avgRetention: Math.round(Number(r.avgMastery ?? 0))
		}));
		errorCategoryCounts = categoryRows.map((r) => ({
			category: r.category.toUpperCase(),
			total: Number(r.total)
		}));
		commonMisconceptions = miscRows.map((r) => ({
			code: r.code,
			label: r.label,
			occurrences: Number(r.occurrences ?? 0)
		}));
	}

	const upcomingAssessments = assessmentRows.filter((a) => a.status === 'published').length;
	const completedAssessments = assessmentRows.filter((a) => a.status === 'archived').length;

	return {
		filters,
		filterOptions: { subjects: allSubjects, curricula: allCurricula },
		kpis: {
			classroomCount: scopedClassrooms.length,
			studentCount: studentIds.length,
			activeSessions: upcomingAssessments,
			upcomingAssessments,
			completedAssessments,
			interventionCount: Number(interventionRows[0]?.value ?? 0),
			avgMasteryPercent,
			overdueReviews
		},
		masteryByConcept,
		errorCategoryCounts,
		commonMisconceptions,
		recentAssessments: recentAssessments.map((r) => ({
			id: r.id,
			title: r.title,
			status: r.status.toUpperCase(),
			dueAt: null,
			avgScore: r.avgScore != null ? Math.round(Number(r.avgScore)) : null,
			attemptCount: Number(r.attemptCount)
		}))
	};
};
