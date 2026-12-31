import { json } from '@sveltejs/kit';
import { and, avg, eq, inArray, or } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	classroomMemberships,
	conceptRelationships,
	concepts,
	getDb,
	masteryRecords
} from '#lib/server/db';

export const GET: RequestHandler = async ({ locals, url }) => {
	const teacher = requireTeacher(locals, { isApi: true });
	const conceptId = url.searchParams.get('conceptId');
	const classroomId = url.searchParams.get('classroomId');

	if (!conceptId) {
		return json({ error: 'conceptId query parameter is required.' }, { status: 400 });
	}

	const db = getDb();
	let studentIds: string[] = [];
	if (classroomId) {
		await requireClassroomOwner(teacher.id, classroomId, db);
		const memberRows = await db
			.select({ userId: classroomMemberships.userId })
			.from(classroomMemberships)
			.where(
				and(
					eq(classroomMemberships.classroomId, classroomId),
					eq(classroomMemberships.role, 'student'),
					eq(classroomMemberships.status, 'active')
				)
			);
		studentIds = memberRows.map((m) => m.userId);
	}

	const rels = await db
		.select()
		.from(conceptRelationships)
		.where(
			or(
				eq(conceptRelationships.sourceConceptId, conceptId),
				eq(conceptRelationships.targetConceptId, conceptId)
			)
		)
		.limit(30);

	const nodeIds = Array.from(
		new Set([
			conceptId,
			...rels.map((r) => r.sourceConceptId),
			...rels.map((r) => r.targetConceptId)
		])
	);

	const [conceptRows, masteryRows] = await Promise.all([
		db.select().from(concepts).where(inArray(concepts.id, nodeIds)),
		studentIds.length > 0
			? db
					.select({
						conceptId: masteryRecords.conceptId,
						avgMastery: avg(masteryRecords.masteryScore)
					})
					.from(masteryRecords)
					.where(
						and(
							inArray(masteryRecords.conceptId, nodeIds),
							inArray(masteryRecords.studentId, studentIds)
						)
					)
					.groupBy(masteryRecords.conceptId)
			: Promise.resolve([])
	]);

	const masteryMap = new Map<string, number>();
	for (const row of masteryRows) {
		if (row.avgMastery != null) masteryMap.set(row.conceptId, Number(row.avgMastery));
	}

	return json({
		nodes: conceptRows.map((c) => ({
			id: c.id,
			label: c.name,
			masteryPercent: masteryMap.get(c.id) ?? null,
			isFocus: c.id === conceptId
		})),
		edges: rels.map((r) => ({
			id: r.id,
			source: r.sourceConceptId,
			target: r.targetConceptId,
			relationType: r.relationshipType
		}))
	});
};
