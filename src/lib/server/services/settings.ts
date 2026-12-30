import type { FrictionSettingsPayload } from '../db/schema';

export type SettingSource =
	| 'PLATFORM_DEFAULT'
	| 'CLASSROOM_DEFAULT'
	| 'STUDENT_OVERRIDE'
	| 'LOCKED_BY_PLATFORM';

export interface ResolvedSetting<T> {
	value: T;
	source: SettingSource;
	isCustomized: boolean;
	isLocked: boolean;
}

export type ResolvedFrictionSettings = {
	[K in keyof FrictionSettingsPayload]: ResolvedSetting<FrictionSettingsPayload[K]>;
};

export const FALLBACK_PLATFORM_DEFAULTS: FrictionSettingsPayload = {
	assessmentDurationMinutes: 30,
	questionCount: 10,
	difficulty: 'MEDIUM',
	hintsEnabled: true,
	maxHintLevel: 2,
	practiceModes: ['EXPLAIN_TO_AI', 'DERIVATION', 'UNSEEN_QUIZZES', 'TEACH_BACK'],
	retentionIntervalDays: 7,
	aiTutorEnabled: true
};

/**
 * Resolves adjustable friction settings following shared precedence rules:
 * Platform Locked Restrictions > Student Override > Classroom Default > Platform Default.
 */
export function resolveFrictionSettings(params: {
	platformDefaults: FrictionSettingsPayload;
	lockedKeys: (keyof FrictionSettingsPayload)[];
	maxAllowedHintLevel?: number;
	classroomOverrides?: Partial<FrictionSettingsPayload> | null;
	studentOverrides?: Partial<FrictionSettingsPayload> | null;
}): ResolvedFrictionSettings {
	const lockedSet = new Set<keyof FrictionSettingsPayload>(params.lockedKeys);
	const maxAllowedHint = (params.maxAllowedHintLevel ?? 3) as 1 | 2 | 3;

	function resolveKey<K extends keyof FrictionSettingsPayload>(
		key: K
	): ResolvedSetting<FrictionSettingsPayload[K]> {
		const platformValue = params.platformDefaults[key];

		if (lockedSet.has(key)) {
			return {
				value: platformValue,
				source: 'LOCKED_BY_PLATFORM',
				isCustomized: false,
				isLocked: true
			};
		}

		const studentVal = params.studentOverrides?.[key];
		if (studentVal !== undefined) {
			const clamped =
				key === 'maxHintLevel'
					? (Math.min(studentVal as number, maxAllowedHint) as FrictionSettingsPayload[K])
					: studentVal;
			return {
				value: clamped,
				source: 'STUDENT_OVERRIDE',
				isCustomized: true,
				isLocked: false
			};
		}

		const classroomVal = params.classroomOverrides?.[key];
		if (classroomVal !== undefined) {
			const clamped =
				key === 'maxHintLevel'
					? (Math.min(classroomVal as number, maxAllowedHint) as FrictionSettingsPayload[K])
					: classroomVal;
			return {
				value: clamped,
				source: 'CLASSROOM_DEFAULT',
				isCustomized: true,
				isLocked: false
			};
		}

		return {
			value: platformValue,
			source: 'PLATFORM_DEFAULT',
			isCustomized: false,
			isLocked: false
		};
	}

	return {
		assessmentDurationMinutes: resolveKey('assessmentDurationMinutes'),
		questionCount: resolveKey('questionCount'),
		difficulty: resolveKey('difficulty'),
		hintsEnabled: resolveKey('hintsEnabled'),
		maxHintLevel: resolveKey('maxHintLevel'),
		practiceModes: resolveKey('practiceModes'),
		retentionIntervalDays: resolveKey('retentionIntervalDays'),
		aiTutorEnabled: resolveKey('aiTutorEnabled')
	};
}

/**
 * Validates that proposed overrides do not attempt to mutate locked platform keys
 * or exceed platform hint ceilings.
 */
export function validateOverridesAgainstPlatformPolicy(
	proposed: Partial<FrictionSettingsPayload>,
	lockedKeys: (keyof FrictionSettingsPayload)[],
	maxAllowedHintLevel: number = 3
): { valid: boolean; violations: string[] } {
	const violations: string[] = [];
	const lockedSet = new Set(lockedKeys);

	for (const key of Object.keys(proposed) as (keyof FrictionSettingsPayload)[]) {
		if (proposed[key] !== undefined && lockedSet.has(key)) {
			violations.push(`Setting "${key}" is locked by platform policy and cannot be overridden.`);
		}
	}

	if (proposed.maxHintLevel !== undefined && proposed.maxHintLevel > maxAllowedHintLevel) {
		violations.push(
			`Max hint level ${proposed.maxHintLevel} exceeds platform policy limit (${maxAllowedHintLevel}).`
		);
	}

	return { valid: violations.length === 0, violations };
}
