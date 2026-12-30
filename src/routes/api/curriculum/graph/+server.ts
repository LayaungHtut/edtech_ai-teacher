import { json } from '@sveltejs/kit';
import { avg, eq, inArray, or } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	conceptRelationships,
	concepts,
	getDb,
	studentConceptMastery
} from '#lib/server/db';

export const GET: RequestHandler = async ({ locals, url }) => {
	const teacher = requireTeacher(locals, { isApi: true });
	const conceptId = url.searchParams.get('conceptId');
	const classroomId = url.searchParams.get('classroomId');

	if (!conceptId) {
		return json({ error: 'conceptId query parameter is required.' }, { status: 400 });
	}

	const db = getDb();
	if (classroomId) {
		await requireClassroomOwner(teacher.id, classroomId, db);
	}

	// Progressive exploration: fetch only direct neighborhood (depth = 1)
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

	const nodeIdSet = new Set<string>([conceptId]);
	for (const rel of rels) {
		nodeIdSet.add(rel.sourceConceptId);
		nodeIdSet.add(rel.targetConceptId);
	}
	const nodeIds = Array.from(nodeIdSet);

	const [conceptRows, masteryRows] = await Promise.all([
		db.select().from(concepts).where(inArray(concepts.id, nodeIds)),
		classroomId
			? db
					.select({
						conceptId: studentConceptMastery.conceptId,
						avgMastery: avg(studentConceptMastery.masteryPercent)
					})
					.from(studentConceptMastery)
					.where(
						inArray(studentConceptMastery.conceptId, nodeIds)
					)
					.groupBy(studentConceptMastery.conceptId)
			: Promise.resolve([])
	]);

	const masteryMap = new Map<string, number>();
	for (const row of masteryRows) {
		if (row.avgMastery != null) masteryMap.set(row.conceptId, Number(row.avgMastery));
	}

	return json({
		nodes: conceptRows.map((c) => ({
			id: c.id,
			label: c.title,
			masteryPercent: masteryMap.get(c.id) ?? null,
			isFocus: c.id === conceptId
		})),
		edges: rels.map((r) => ({
			id: r.id,
			source: r.sourceConceptId,
			target: r.targetConceptId,
			relationType: r.relationType
		}))
	});
};
