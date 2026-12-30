/**
 * Local Drizzle ORM definitions for tables read/written by edtech_ai_teacher.
 *
 * GOVERNANCE NOTICE:
 * - edtech_ai_admin owns the canonical Neon PostgreSQL schema and all production migrations.
 * - Do NOT run `db:push` or `db:migrate` against production from this repository.
 * - Keep column/enum names aligned 1:1 with the canonical Admin contract when published.
 */

import {
	pgTable,
	pgEnum,
	uuid,
	text,
	integer,
	boolean,
	timestamp,
	doublePrecision,
	jsonb,
	uniqueIndex,
	index
} from 'drizzle-orm/pg-core';

// --- Shared Enums ---

export const userRoleEnum = pgEnum('user_role', ['admin', 'lead_teacher', 'teacher', 'student']);

export const conceptRelationTypeEnum = pgEnum('concept_relation_type', [
	'PARENT_CHILD',
	'PREREQUISITE',
	'RELATED_CONCEPT',
	'BUILDS_UPON',
	'COMMON_CONFUSION'
]);

export const teachingModeEnum = pgEnum('teaching_mode', [
	'VISUALS',
	'REAL_LIFE_EXAMPLES',
	'STEP_BY_STEP',
	'DERIVATION',
	'EXAMPLE_PROBLEMS'
]);

export const contentProvenanceEnum = pgEnum('content_provenance', [
	'CENTRAL_APPROVED',
	'TEACHER_CREATED'
]);

export const enrollmentStatusEnum = pgEnum('enrollment_status', [
	'OPEN',
	'INVITE_ONLY',
	'CLOSED'
]);

export const enrollmentRequestStatusEnum = pgEnum('enrollment_request_status', [
	'PENDING',
	'APPROVED',
	'REJECTED'
]);

export const practiceModeEnum = pgEnum('practice_mode', [
	'EXPLAIN_TO_AI',
	'DERIVATION',
	'UNSEEN_QUIZZES',
	'TEACH_BACK'
]);

export const assessmentTypeEnum = pgEnum('assessment_type', [
	'MCQ',
	'DIAGNOSTIC',
	'TOPIC_QUIZ',
	'TIMED',
	'PRACTICE',
	'RETENTION'
]);

export const assessmentStatusEnum = pgEnum('assessment_status', [
	'DRAFT',
	'SCHEDULED',
	'PUBLISHED',
	'CLOSED',
	'ARCHIVED'
]);

export const difficultyEnum = pgEnum('difficulty_level', ['EASY', 'MEDIUM', 'HARD', 'CHALLENGE']);

export const errorCategoryEnum = pgEnum('error_category', [
	'CONCEPTUAL_GAP',
	'MISUNDERSTANDING_OF_QUESTION',
	'MINOR_MISTAKE',
	'RAN_OUT_OF_TIME'
]);

export const confidenceLevelEnum = pgEnum('confidence_level', [
	'GUESSING',
	'SOMEWHAT_SURE',
	'SURE'
]);

export const mistakeStatusEnum = pgEnum('mistake_status', [
	'ACTIVE',
	'IMPROVING',
	'AWAITING_VERIFICATION',
	'RESOLVED',
	'NEEDS_REVIEW_AGAIN'
]);

export const interventionStatusEnum = pgEnum('intervention_status', [
	'OPEN',
	'REVIEWED',
	'IN_PROGRESS',
	'RESOLVED'
]);

// --- 1. Users, Roles, Sessions & Institutions ---

export const institutions = pgTable('institutions', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: text('name').notNull(),
	slug: text('slug').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const users = pgTable(
	'users',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		institutionId: uuid('institution_id')
			.notNull()
			.references(() => institutions.id),
		email: text('email').notNull(),
		fullName: text('full_name').notNull(),
		passwordHash: text('password_hash').notNull(),
		role: userRoleEnum('role').notNull(),
		canCreateClassrooms: boolean('can_create_classrooms').notNull().default(true),
		canProposeCurriculum: boolean('can_propose_curriculum').notNull().default(true),
		canCreateMaterials: boolean('can_create_materials').notNull().default(true),
		isActive: boolean('is_active').notNull().default(true),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [uniqueIndex('users_email_idx').on(table.email)]
);

export const sessions = pgTable(
	'sessions',
	{
		id: text('id').primaryKey(), // SHA-256 hash of session token per shared session contract
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('sessions_user_id_idx').on(table.userId)]
);

// --- 2. Curriculum Hierarchy & Concept Graph ---

export const curricula = pgTable('curricula', {
	id: uuid('id').defaultRandom().primaryKey(),
	institutionId: uuid('institution_id').references(() => institutions.id),
	name: text('name').notNull(),
	code: text('code').notNull(),
	description: text('description'),
	isActive: boolean('is_active').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const subjects = pgTable('subjects', {
	id: uuid('id').defaultRandom().primaryKey(),
	curriculumId: uuid('curriculum_id')
		.notNull()
		.references(() => curricula.id),
	name: text('name').notNull(),
	code: text('code').notNull()
});

export const academicLevels = pgTable('academic_levels', {
	id: uuid('id').defaultRandom().primaryKey(),
	subjectId: uuid('subject_id')
		.notNull()
		.references(() => subjects.id),
	name: text('name').notNull(),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const chapters = pgTable('chapters', {
	id: uuid('id').defaultRandom().primaryKey(),
	academicLevelId: uuid('academic_level_id')
		.notNull()
		.references(() => academicLevels.id),
	title: text('title').notNull(),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const topics = pgTable('topics', {
	id: uuid('id').defaultRandom().primaryKey(),
	chapterId: uuid('chapter_id')
		.notNull()
		.references(() => chapters.id),
	title: text('title').notNull(),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const concepts = pgTable('concepts', {
	id: uuid('id').defaultRandom().primaryKey(),
	topicId: uuid('topic_id')
		.notNull()
		.references(() => topics.id),
	title: text('title').notNull(),
	summary: text('summary').notNull(),
	explanation: text('explanation').notNull(),
	learningObjectives: jsonb('learning_objectives').$type<string[]>().notNull().default([]),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const conceptRelationships = pgTable(
	'concept_relationships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sourceConceptId: uuid('source_concept_id')
			.notNull()
			.references(() => concepts.id),
		targetConceptId: uuid('target_concept_id')
			.notNull()
			.references(() => concepts.id),
		relationType: conceptRelationTypeEnum('relation_type').notNull(),
		notes: text('notes')
	},
	(table) => [
		index('concept_rel_source_idx').on(table.sourceConceptId),
		index('concept_rel_target_idx').on(table.targetConceptId)
	]
);

export const curriculumProposals = pgTable('curriculum_proposals', {
	id: uuid('id').defaultRandom().primaryKey(),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id),
	teacherId: uuid('teacher_id')
		.notNull()
		.references(() => users.id),
	proposedChange: text('proposed_change').notNull(),
	rationale: text('rationale').notNull(),
	status: text('status').notNull().default('PENDING_ADMIN_REVIEW'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// --- 3. Five Teaching Modes ---

export const teachingMaterials = pgTable(
	'teaching_materials',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id),
		mode: teachingModeEnum('mode').notNull(),
		provenance: contentProvenanceEnum('provenance').notNull().default('TEACHER_CREATED'),
		title: text('title').notNull(),
		body: text('body').notNull(),
		mediaUrl: text('media_url'),
		mediaPublicId: text('media_public_id'),
		createdByTeacherId: uuid('created_by_teacher_id').references(() => users.id),
		classroomId: uuid('classroom_id'),
		isAssigned: boolean('is_assigned').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('teaching_materials_concept_idx').on(table.conceptId)]
);

// --- 4. Classrooms, Enrollments, Groups & Adjustable Friction Settings ---

export const classrooms = pgTable(
	'classrooms',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		institutionId: uuid('institution_id')
			.notNull()
			.references(() => institutions.id),
		teacherId: uuid('teacher_id')
			.notNull()
			.references(() => users.id),
		curriculumId: uuid('curriculum_id')
			.notNull()
			.references(() => curricula.id),
		subjectId: uuid('subject_id')
			.notNull()
			.references(() => subjects.id),
		academicLevelId: uuid('academic_level_id')
			.notNull()
			.references(() => academicLevels.id),
		name: text('name').notNull(),
		description: text('description').default(''),
		academicPeriod: text('academic_period').notNull(),
		enrollmentStatus: enrollmentStatusEnum('enrollment_status').notNull().default('INVITE_ONLY'),
		inviteCode: text('invite_code').notNull().unique(),
		isArchived: boolean('is_archived').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('classrooms_teacher_idx').on(table.teacherId)]
);

export const classroomEnrollments = pgTable(
	'classroom_enrollments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		isActive: boolean('is_active').notNull().default(true),
		enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('classroom_enrollments_unique_idx').on(table.classroomId, table.studentId),
		index('classroom_enrollments_student_idx').on(table.studentId)
	]
);

export const enrollmentRequests = pgTable('enrollment_requests', {
	id: uuid('id').defaultRandom().primaryKey(),
	classroomId: uuid('classroom_id')
		.notNull()
		.references(() => classrooms.id, { onDelete: 'cascade' }),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id),
	status: enrollmentRequestStatusEnum('status').notNull().default('PENDING'),
	requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true })
});

export const classroomGroups = pgTable('classroom_groups', {
	id: uuid('id').defaultRandom().primaryKey(),
	classroomId: uuid('classroom_id')
		.notNull()
		.references(() => classrooms.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	description: text('description').default(''),
	studentIds: jsonb('student_ids').$type<string[]>().notNull().default([]),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export interface FrictionSettingsPayload {
	assessmentDurationMinutes: number;
	questionCount: number;
	difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'CHALLENGE';
	hintsEnabled: boolean;
	maxHintLevel: 1 | 2 | 3; // 1: Minimum, 2: Partial, 3: Full
	practiceModes: ('EXPLAIN_TO_AI' | 'DERIVATION' | 'UNSEEN_QUIZZES' | 'TEACH_BACK')[];
	retentionIntervalDays: number;
	aiTutorEnabled: boolean;
}

export const platformSettings = pgTable('platform_settings', {
	id: uuid('id').defaultRandom().primaryKey(),
	institutionId: uuid('institution_id')
		.notNull()
		.references(() => institutions.id),
	defaults: jsonb('defaults').$type<FrictionSettingsPayload>().notNull(),
	lockedKeys: jsonb('locked_keys').$type<(keyof FrictionSettingsPayload)[]>().notNull().default([]),
	maxAllowedHintLevel: integer('max_allowed_hint_level').notNull().default(3),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const classroomSettings = pgTable(
	'classroom_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		overrides: jsonb('overrides').$type<Partial<FrictionSettingsPayload>>().notNull().default({}),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [uniqueIndex('classroom_settings_classroom_idx').on(table.classroomId)]
);

export const studentSettingOverrides = pgTable(
	'student_setting_overrides',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		overrides: jsonb('overrides').$type<Partial<FrictionSettingsPayload>>().notNull().default({}),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('student_settings_unique_idx').on(table.classroomId, table.studentId)
	]
);

// --- 5. Misconceptions, Assessments, Questions, Attempts & Responses ---

export const misconceptionTags = pgTable('misconception_tags', {
	id: uuid('id').defaultRandom().primaryKey(),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id),
	code: text('code').notNull().unique(),
	label: text('label').notNull(),
	description: text('description').notNull()
});

export const assessments = pgTable(
	'assessments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id),
		teacherId: uuid('teacher_id')
			.notNull()
			.references(() => users.id),
		title: text('title').notNull(),
		description: text('description').default(''),
		type: assessmentTypeEnum('type').notNull().default('TOPIC_QUIZ'),
		status: assessmentStatusEnum('status').notNull().default('DRAFT'),
		durationMinutes: integer('duration_minutes').notNull().default(30),
		maxAttempts: integer('max_attempts').notNull().default(1),
		availableFrom: timestamp('available_from', { withTimezone: true }),
		dueAt: timestamp('due_at', { withTimezone: true }),
		assignedStudentIds: jsonb('assigned_student_ids').$type<string[]>().notNull().default([]),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('assessments_classroom_idx').on(table.classroomId),
		index('assessments_teacher_idx').on(table.teacherId)
	]
);

export interface QuestionOption {
	key: string;
	text: string;
	possibleMisconceptionTagId?: string | null;
	diagnosticNote?: string | null;
}

export const assessmentQuestions = pgTable(
	'assessment_questions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		assessmentId: uuid('assessment_id')
			.notNull()
			.references(() => assessments.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id),
		stem: text('stem').notNull(),
		options: jsonb('options').$type<QuestionOption[]>().notNull().default([]),
		correctOptionKey: text('correct_option_key').notNull(),
		explanation: text('explanation').notNull(),
		difficulty: difficultyEnum('difficulty').notNull().default('MEDIUM'),
		learningObjective: text('learning_objective').notNull(),
		aiGenerated: boolean('ai_generated').notNull().default(false),
		aiProvider: text('ai_provider'),
		teacherApproved: boolean('teacher_approved').notNull().default(true),
		approvedByTeacherId: uuid('approved_by_teacher_id').references(() => users.id),
		approvedAt: timestamp('approved_at', { withTimezone: true }),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(table) => [index('assessment_questions_assessment_idx').on(table.assessmentId)]
);

export const assessmentAttempts = pgTable(
	'assessment_attempts',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		assessmentId: uuid('assessment_id')
			.notNull()
			.references(() => assessments.id, { onDelete: 'cascade' }),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		scorePercent: doublePrecision('score_percent'),
		startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
		submittedAt: timestamp('submitted_at', { withTimezone: true }),
		durationSeconds: integer('duration_seconds').notNull().default(0)
	},
	(table) => [index('attempts_assessment_student_idx').on(table.assessmentId, table.studentId)]
);

export const assessmentResponses = pgTable('assessment_responses', {
	id: uuid('id').defaultRandom().primaryKey(),
	attemptId: uuid('attempt_id')
		.notNull()
		.references(() => assessmentAttempts.id, { onDelete: 'cascade' }),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id),
	selectedOptionKey: text('selected_option_key'),
	isCorrect: boolean('is_correct').notNull().default(false),
	primaryErrorCategory: errorCategoryEnum('primary_error_category'),
	secondaryErrorCategory: errorCategoryEnum('secondary_error_category'),
	confidenceLevel: confidenceLevelEnum('confidence_level'),
	hintLevelUsed: integer('hint_level_used').notNull().default(0),
	timeSpentSeconds: integer('time_spent_seconds').notNull().default(0)
});

// --- 6. Mastery, Mistakes, Retention, Problem Sets, Interventions & Notifications ---

export const studentConceptMastery = pgTable(
	'student_concept_mastery',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id),
		masteryPercent: doublePrecision('mastery_percent').notNull().default(0),
		retentionPercent: doublePrecision('retention_percent').notNull().default(0),
		timePressureFlag: boolean('time_pressure_flag').notNull().default(false),
		learningMinutes: integer('learning_minutes').notNull().default(0),
		lastEvaluatedAt: timestamp('last_evaluated_at', { withTimezone: true }),
		nextReviewAt: timestamp('next_review_at', { withTimezone: true })
	},
	(table) => [
		uniqueIndex('student_concept_mastery_unique_idx').on(
			table.studentId,
			table.classroomId,
			table.conceptId
		)
	]
);

export const studentMistakes = pgTable(
	'student_mistakes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id),
		misconceptionTagId: uuid('misconception_tag_id').references(() => misconceptionTags.id),
		possiblePrerequisiteConceptId: uuid('possible_prerequisite_concept_id').references(
			() => concepts.id
		),
		primaryErrorCategory: errorCategoryEnum('primary_error_category').notNull(),
		secondaryErrorCategory: errorCategoryEnum('secondary_error_category'),
		status: mistakeStatusEnum('status').notNull().default('ACTIVE'),
		frequency: integer('frequency').notNull().default(1),
		supportingEvidence: text('supporting_evidence').notNull(),
		recommendedPractice: text('recommended_practice').notNull(),
		unseenVerificationCount: integer('unseen_verification_count').notNull().default(0),
		retentionVerified: boolean('retention_verified').notNull().default(false),
		lastOccurredAt: timestamp('last_occurred_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('student_mistakes_student_idx').on(table.studentId, table.classroomId)]
);

export const retentionReviews = pgTable('retention_reviews', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id),
	classroomId: uuid('classroom_id')
		.notNull()
		.references(() => classrooms.id),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id),
	scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
	completedAt: timestamp('completed_at', { withTimezone: true }),
	retentionScorePercent: doublePrecision('retention_score_percent'),
	isAtRisk: boolean('is_at_risk').notNull().default(false)
});

export const targetedProblemSets = pgTable('targeted_problem_sets', {
	id: uuid('id').defaultRandom().primaryKey(),
	classroomId: uuid('classroom_id')
		.notNull()
		.references(() => classrooms.id),
	teacherId: uuid('teacher_id')
		.notNull()
		.references(() => users.id),
	title: text('title').notNull(),
	rationale: text('rationale').notNull(),
	targetConceptIds: jsonb('target_concept_ids').$type<string[]>().notNull().default([]),
	questionIds: jsonb('question_ids').$type<string[]>().notNull().default([]),
	assignedStudentIds: jsonb('assigned_student_ids').$type<string[]>().notNull().default([]),
	dueAt: timestamp('due_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const interventions = pgTable(
	'interventions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		teacherId: uuid('teacher_id')
			.notNull()
			.references(() => users.id),
		signalType: text('signal_type').notNull(), // e.g., REPEATED_CONCEPTUAL_ERROR, OVERDUE_RETENTION
		signalSummary: text('signal_summary').notNull(),
		supportingEvidence: text('supporting_evidence').notNull(),
		status: interventionStatusEnum('status').notNull().default('OPEN'),
		teacherNotes: text('teacher_notes').default(''),
		followUpAt: timestamp('follow_up_at', { withTimezone: true }),
		outcomeNotes: text('outcome_notes').default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('interventions_teacher_idx').on(table.teacherId)]
);

export const learningHistoryEvents = pgTable(
	'learning_history_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id),
		conceptId: uuid('concept_id').references(() => concepts.id),
		stage: text('stage').notNull(), // INITIAL_ASSESSMENT | MISTAKE_IDENTIFIED | PREREQUISITE_DIAGNOSIS | TEACHING_MODE | PRACTICE | HINT | REEVALUATION | MASTERY_UPDATE | RETENTION_CHECK
		title: text('title').notNull(),
		evidenceDetail: text('evidence_detail').notNull(),
		occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('learning_history_student_idx').on(table.studentId, table.occurredAt)]
);

export const notifications = pgTable(
	'notifications',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		recipientUserId: uuid('recipient_user_id')
			.notNull()
			.references(() => users.id),
		classroomId: uuid('classroom_id').references(() => classrooms.id),
		category: text('category').notNull(), // ENROLLMENT_REQUEST | NEW_ENROLLMENT | UPCOMING_ASSESSMENT | COMPLETED_ASSESSMENT | INTERVENTION_ALERT | OVERDUE_REVIEW | STUDENT_ACTIVITY
		title: text('title').notNull(),
		body: text('body').notNull(),
		actionUrl: text('action_url'),
		isRead: boolean('is_read').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('notifications_recipient_idx').on(table.recipientUserId, table.isRead)]
);
