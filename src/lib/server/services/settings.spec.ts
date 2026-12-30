import { describe, expect, it } from 'vitest';
import {
	FALLBACK_PLATFORM_DEFAULTS,
	resolveFrictionSettings,
	validateOverridesAgainstPlatformPolicy
} from './settings';

describe('Adjustable Friction Settings Precedence', () => {
	it('resolves Platform Locked > Student Override > Classroom Default > Platform Default', () => {
		const resolved = resolveFrictionSettings({
			platformDefaults: FALLBACK_PLATFORM_DEFAULTS,
			lockedKeys: ['aiTutorEnabled'],
			maxAllowedHintLevel: 2,
			classroomOverrides: {
				assessmentDurationMinutes: 45,
				maxHintLevel: 3, // Should be clamped to platform ceiling 2
				aiTutorEnabled: false // Locked by platform -> ignored
			},
			studentOverrides: {
				assessmentDurationMinutes: 60
			}
		});

		expect(resolved.aiTutorEnabled.value).toBe(true);
		expect(resolved.aiTutorEnabled.source).toBe('LOCKED_BY_PLATFORM');
		expect(resolved.aiTutorEnabled.isLocked).toBe(true);

		expect(resolved.assessmentDurationMinutes.value).toBe(60);
		expect(resolved.assessmentDurationMinutes.source).toBe('STUDENT_OVERRIDE');

		expect(resolved.maxHintLevel.value).toBe(2);
		expect(resolved.maxHintLevel.source).toBe('CLASSROOM_DEFAULT');

		expect(resolved.questionCount.value).toBe(10);
		expect(resolved.questionCount.source).toBe('PLATFORM_DEFAULT');
	});

	it('rejects overrides that violate locked keys or hint ceilings', () => {
		const result = validateOverridesAgainstPlatformPolicy(
			{ aiTutorEnabled: false, maxHintLevel: 3 },
			['aiTutorEnabled'],
			2
		);

		expect(result.valid).toBe(false);
		expect(result.violations.length).toBe(2);
	});
});
