/**
 * Canonical-compatible local Drizzle ORM definitions for tables read/written by edtech_ai_teacher.
 *
 * GOVERNANCE NOTICE:
 * - edtech_ai_admin owns the canonical Neon PostgreSQL schema and all production migrations.
 * - Do NOT run `db:push` or `db:migrate` against production from this repository.
 * - Every table, column, and enum below mirrors the canonical schema in edtech_ai_admin 1:1.
 */

import {
	pgTable,
	pgEnum,
	uuid,
	text,
	boolean,
	integer,
	numeric,
	timestamp,
	jsonb,
	primaryKey,
	uniqueIndex,
	index
} from 'drizzle-orm/pg-core';

// --- Canonical Enums ---

export const userStatusEnum = pgEnum('user_status', [
	'active',
	'suspended',
	'pending_verification',
	'deactivated'
]);
export const appScopeEnum = pgEnum('app_scope', ['admin', 'teacher', 'student']);
export const institutionTypeEnum = pgEnum('institution_type', [
	'school',
	'district',
	'university',
	'academy',
	'other'
]);
export const institutionStatusEnum = pgEnum('institution_status', [
	'active',
	'inactive',
	'suspended'
]);
export const institutionMemberRoleEnum = pgEnum('institution_member_role', [
	'institution_admin',
	'teacher',
	'student',
	'staff'
]);
export const membershipStatusEnum = pgEnum('membership_status', [
	'active',
	'invited',
	'suspended',
	'left'
]);

export const lifecycleStatusEnum = pgEnum('lifecycle_status', [
	'draft',
	'in_review',
	'published',
	'unpublished',
	'archived'
]);
export const difficultyLevelEnum = pgEnum('difficulty_level', [
	'foundational',
	'intermediate',
	'advanced',
	'mastery'
]);
export const conceptRelationshipTypeEnum = pgEnum('concept_relationship_type', [
	'PARENT_CHILD',
	'PREREQUISITE',
	'RELATED_CONCEPT',
	'BUILDS_UPON',
	'COMMON_CONFUSION'
]);
export const bloomLevelEnum = pgEnum('bloom_level', [
	'remember',
	'understand',
	'apply',
	'analyze',
	'evaluate',
	'create'
]);

export const classroomStatusEnum = pgEnum('classroom_status', ['active', 'archived']);
export const classroomRoleEnum = pgEnum('classroom_role', [
	'lead_teacher',
	'co_teacher',
	'student'
]);
export const classroomMembershipStatusEnum = pgEnum('classroom_membership_status', [
	'active',
	'invited',
	'dropped'
]);

export const teachingModeEnum = pgEnum('teaching_mode', [
	'visuals',
	'real_life_examples',
	'step_by_step',
	'derivation',
	'example_problems'
]);
export const contentFormatEnum = pgEnum('content_format', [
	'markdown',
	'rich_text',
	'math_latex',
	'worked_example',
	'diagram',
	'video',
	'interactive'
]);
export const contentSourceScopeEnum = pgEnum('content_source_scope', ['canonical', 'teacher']);
export const mediaResourceTypeEnum = pgEnum('media_resource_type', ['image', 'video', 'raw']);
export const mediaStatusEnum = pgEnum('media_status', ['active', 'archived', 'deleted']);
export const misconceptionCategoryEnum = pgEnum('misconception_category', [
	'conceptual',
	'procedural',
	'computational',
	'reading',
	'transfer'
]);
export const severityLevelEnum = pgEnum('severity_level', ['low', 'medium', 'high']);

export const assessmentTypeEnum = pgEnum('assessment_type', [
	'diagnostic',
	'formative',
	'summative',
	'practice_check',
	'retention_check'
]);
export const questionTypeEnum = pgEnum('question_type', [
	'mcq_single',
	'mcq_multi',
	'numeric',
	'short_answer',
	'step_proof',
	'true_false'
]);
export const assignmentStatusEnum = pgEnum('assignment_status', ['scheduled', 'open', 'closed']);
export const attemptStatusEnum = pgEnum('attempt_status', [
	'in_progress',
	'submitted',
	'graded',
	'abandoned'
]);

export const masteryStateEnum = pgEnum('mastery_state', [
	'not_started',
	'struggling',
	'developing',
	'proficient',
	'mastered',
	'decaying'
]);
export const mistakeSourceTypeEnum = pgEnum('mistake_source_type', [
	'assessment',
	'practice',
	'retention'
]);
export const practiceModeEnum = pgEnum('practice_mode', [
	'adaptive',
	'remediation',
	'drill',
	'mixed_review'
]);
export const practiceSessionStatusEnum = pgEnum('practice_session_status', [
	'active',
	'completed',
	'abandoned'
]);
export const hintSourceEnum = pgEnum('hint_source', ['authored', 'ai_generated']);
export const learningEventTypeEnum = pgEnum('learning_event_type', [
	'content_view',
	'practice_start',
	'practice_complete',
	'assessment_submit',
	'hint_request',
	'retention_review',
	'login'
]);
export const retentionStatusEnum = pgEnum('retention_status', [
	'scheduled',
	'due',
	'overdue',
	'paused'
]);
export const interventionTriggerEnum = pgEnum('intervention_trigger', [
	'manual',
	'mastery_drop',
	'repeated_misconception',
	'retention_failure'
]);
export const interventionStatusEnum = pgEnum('intervention_status', [
	'open',
	'in_progress',
	'resolved',
	'dismissed'
]);
export const settingCategoryEnum = pgEnum('setting_category', [
	'registration',
	'academic',
	'assessment',
	'hints',
	'practice',
	'retention',
	'ai',
	'files',
	'notifications',
	'security'
]);

export const importFileExtensionEnum = pgEnum('import_file_extension', ['pdf', 'docx', 'txt']);
export const documentImportStatusEnum = pgEnum('document_import_status', [
	'uploaded',
	'extracting',
	'analyzing',
	'awaiting_review',
	'partially_approved',
	'approved',
	'rejected',
	'failed'
]);
export const importReviewItemTypeEnum = pgEnum('import_review_item_type', [
	'chapter',
	'topic',
	'concept',
	'learning_objective',
	'relationship',
	'teaching_material',
	'question'
]);
export const importReviewStatusEnum = pgEnum('import_review_status', [
	'pending',
	'approved',
	'rejected',
	'published'
]);
export const aiProviderEnum = pgEnum('ai_provider', ['openrouter', 'groq']);
export const aiTaskPurposeEnum = pgEnum('ai_task_purpose', [
	'curriculum_extraction',
	'explanation_generation',
	'question_generation',
	'misconception_assistance',
	'feedback_generation',
	'practice_recommendation',
	'general'
]);
export const aiUsageStatusEnum = pgEnum('ai_usage_status', [
	'success',
	'fallback_success',
	'error',
	'timeout',
	'rate_limited'
]);

export const feedbackReleasePolicyEnum = pgEnum('feedback_release_policy', [
	'after_submission',
	'after_grading',
	'after_due_date',
	'never_keys'
]);
export const foundationChangePolicyEnum = pgEnum('foundation_change_policy', [
	'preserve_existing_passes',
	'invalidate_on_version_bump',
	'reevaluate_on_threshold_increase'
]);
export const classroomTransferPolicyEnum = pgEnum('classroom_transfer_policy', [
	'portable_same_curriculum',
	'reverify_target_classroom'
]);

export const sourceExtractionStateEnum = pgEnum('source_extraction_state', [
	'uploaded',
	'extracting',
	'extracted',
	'failed'
]);
export const sourceReviewStateEnum = pgEnum('source_review_state', [
	'unreviewed',
	'in_review',
	'verified',
	'rejected'
]);
export const sourceLocatorItemTypeEnum = pgEnum('source_locator_item_type', [
	'definition',
	'theorem',
	'example',
	'exercise',
	'worked_solution',
	'teacher_extension'
]);
export const sourceProvenanceOriginEnum = pgEnum('source_provenance_origin', [
	'extracted',
	'human_verified',
	'teacher_authored'
]);

export const reasoningModelScopeEnum = pgEnum('reasoning_model_scope', ['global', 'classroom']);
export const reasoningModelVersionStatusEnum = pgEnum('reasoning_model_version_status', [
	'draft',
	'published',
	'archived'
]);
export const reasoningNodeKindEnum = pgEnum('reasoning_node_kind', [
	'principle',
	'method',
	'condition',
	'constraint',
	'strategy'
]);
export const reasoningNodeReviewStateEnum = pgEnum('reasoning_node_review_state', [
	'draft',
	'proposed',
	'approved',
	'rejected',
	'superseded'
]);
export const reasoningEdgeTypeEnum = pgEnum('reasoning_edge_type', [
	'derived_from',
	'requires',
	'tested_by',
	'applies_with',
	'refines',
	'contrasts_with'
]);
export const classificationCoverageEnum = pgEnum('classification_coverage', [
	'represented',
	'partly_represented',
	'insufficient_information'
]);
export const classificationOriginEnum = pgEnum('classification_origin', [
	'ai_generated',
	'manually_verified',
	'human_authored'
]);
export const proposalChangeTypeEnum = pgEnum('proposal_change_type', [
	'no_change',
	'add_node',
	'revise_node',
	'link_nodes',
	'merge_nodes',
	'retire_node',
	'add_terminal_path'
]);
export const proposalStatusEnum = pgEnum('proposal_status', [
	'pending',
	'approved',
	'rejected',
	'revision_requested',
	'no_change_needed',
	'stale_conflict'
]);
export const recheckReasonEnum = pgEnum('recheck_reason', [
	'direct_node_change',
	'dependent_path_change',
	'new_branch_candidate',
	'model_regression'
]);
export const recheckStatusEnum = pgEnum('recheck_status', [
	'pending',
	'in_progress',
	'completed',
	'dismissed'
]);

// --- 1. Identity & Institutions ---

export const users = pgTable(
	'users',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		email: text('email').notNull(),
		passwordHash: text('password_hash').notNull(),
		status: userStatusEnum('status').notNull().default('active'),
		emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
		lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
		suspendedAt: timestamp('suspended_at', { withTimezone: true }),
		suspendedReason: text('suspended_reason'),
		failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
		lockedUntil: timestamp('locked_until', { withTimezone: true }),
		passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('users_email_unique_idx').on(table.email)]
);

export const profiles = pgTable(
	'profiles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		firstName: text('first_name').notNull().default(''),
		lastName: text('last_name').notNull().default(''),
		displayName: text('display_name').notNull(),
		avatarUrl: text('avatar_url'),
		phone: text('phone'),
		locale: text('locale').notNull().default('en-US'),
		timezone: text('timezone').notNull().default('UTC'),
		bio: text('bio'),
		metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('profiles_user_id_unique_idx').on(table.userId)]
);

export const roles = pgTable(
	'roles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		slug: text('slug').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		scope: appScopeEnum('scope').notNull(),
		hierarchyRank: integer('hierarchy_rank').notNull().default(10),
		isSystem: boolean('is_system').notNull().default(true)
	},
	(table) => [uniqueIndex('roles_slug_unique_idx').on(table.slug)]
);

export const institutions = pgTable(
	'institutions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: text('name').notNull(),
		slug: text('slug').notNull(),
		type: institutionTypeEnum('type').notNull().default('school'),
		status: institutionStatusEnum('status').notNull().default('active')
	},
	(table) => [uniqueIndex('institutions_slug_unique_idx').on(table.slug)]
);

export const userRoles = pgTable('user_roles', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	roleId: uuid('role_id')
		.notNull()
		.references(() => roles.id, { onDelete: 'restrict' }),
	institutionId: uuid('institution_id').references(() => institutions.id, {
		onDelete: 'cascade'
	}),
	assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
	expiresAt: timestamp('expires_at', { withTimezone: true })
});

export const institutionMemberships = pgTable('institution_memberships', {
	id: uuid('id').defaultRandom().primaryKey(),
	institutionId: uuid('institution_id')
		.notNull()
		.references(() => institutions.id, { onDelete: 'cascade' }),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	memberRole: institutionMemberRoleEnum('member_role').notNull().default('student'),
	status: membershipStatusEnum('status').notNull().default('active'),
	joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow()
});

export const sessions = pgTable(
	'sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		appScope: appScopeEnum('app_scope').notNull().default('teacher'),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		revokedReason: text('revoked_reason'),
		lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('sessions_token_hash_unique_idx').on(table.tokenHash)]
);

// --- 2. Academic / Curriculum Hierarchy ---

export const curricula = pgTable('curricula', {
	id: uuid('id').defaultRandom().primaryKey(),
	code: text('code').notNull(),
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	institutionId: uuid('institution_id').references(() => institutions.id),
	status: lifecycleStatusEnum('status').notNull().default('draft'),
	version: integer('version').notNull().default(1)
});

export const academicLevels = pgTable('academic_levels', {
	id: uuid('id').defaultRandom().primaryKey(),
	curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'cascade' }),
	code: text('code').notNull(),
	name: text('name').notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	isActive: boolean('is_active').notNull().default(true)
});

export const subjects = pgTable('subjects', {
	id: uuid('id').defaultRandom().primaryKey(),
	curriculumId: uuid('curriculum_id')
		.notNull()
		.references(() => curricula.id, { onDelete: 'cascade' }),
	code: text('code').notNull(),
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	sortOrder: integer('sort_order').notNull().default(0),
	status: lifecycleStatusEnum('status').notNull().default('draft')
});

export const chapters = pgTable('chapters', {
	id: uuid('id').defaultRandom().primaryKey(),
	subjectId: uuid('subject_id')
		.notNull()
		.references(() => subjects.id, { onDelete: 'cascade' }),
	academicLevelId: uuid('academic_level_id')
		.notNull()
		.references(() => academicLevels.id, { onDelete: 'restrict' }),
	code: text('code').notNull(),
	title: text('title').notNull(),
	description: text('description').notNull().default(''),
	sortOrder: integer('sort_order').notNull().default(0),
	status: lifecycleStatusEnum('status').notNull().default('draft')
});

export const topics = pgTable('topics', {
	id: uuid('id').defaultRandom().primaryKey(),
	chapterId: uuid('chapter_id')
		.notNull()
		.references(() => chapters.id, { onDelete: 'cascade' }),
	code: text('code').notNull(),
	title: text('title').notNull(),
	description: text('description').notNull().default(''),
	sortOrder: integer('sort_order').notNull().default(0),
	status: lifecycleStatusEnum('status').notNull().default('draft')
});

export const concepts = pgTable('concepts', {
	id: uuid('id').defaultRandom().primaryKey(),
	topicId: uuid('topic_id')
		.notNull()
		.references(() => topics.id, { onDelete: 'cascade' }),
	code: text('code').notNull(),
	name: text('name').notNull(),
	slug: text('slug').notNull(),
	description: text('description').notNull().default(''),
	difficulty: difficultyLevelEnum('difficulty').notNull().default('foundational'),
	estimatedMinutes: integer('estimated_minutes').notNull().default(15),
	status: lifecycleStatusEnum('status').notNull().default('draft'),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const conceptRelationships = pgTable('concept_relationships', {
	id: uuid('id').defaultRandom().primaryKey(),
	sourceConceptId: uuid('source_concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	targetConceptId: uuid('target_concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	relationshipType: conceptRelationshipTypeEnum('relationship_type').notNull(),
	strength: numeric('strength', { precision: 4, scale: 3 }).notNull().default('1.000'),
	notes: text('notes')
});

export const learningObjectives = pgTable('learning_objectives', {
	id: uuid('id').defaultRandom().primaryKey(),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	code: text('code').notNull(),
	statement: text('statement').notNull(),
	bloomLevel: bloomLevelEnum('bloom_level').notNull().default('understand'),
	sortOrder: integer('sort_order').notNull().default(0)
});

// --- 3. Classrooms & Settings ---

export const classrooms = pgTable('classrooms', {
	id: uuid('id').defaultRandom().primaryKey(),
	institutionId: uuid('institution_id')
		.notNull()
		.references(() => institutions.id, { onDelete: 'cascade' }),
	curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
	subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
	academicLevelId: uuid('academic_level_id').references(() => academicLevels.id, {
		onDelete: 'set null'
	}),
	name: text('name').notNull(),
	code: text('code').notNull(),
	term: text('term'),
	status: classroomStatusEnum('status').notNull().default('active'),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const classroomMemberships = pgTable(
	'classroom_memberships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: classroomRoleEnum('role').notNull().default('student'),
		status: classroomMembershipStatusEnum('status').notNull().default('active'),
		enrolledAt: timestamp('enrolled_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('classroom_memberships_unique_idx').on(table.classroomId, table.userId)]
);

export interface FrictionSettingsPayload {
	assessmentDurationMinutes: number;
	questionCount: number;
	difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'CHALLENGE';
	hintsEnabled: boolean;
	maxHintLevel: 1 | 2 | 3;
	practiceModes: ('EXPLAIN_TO_AI' | 'DERIVATION' | 'UNSEEN_QUIZZES' | 'TEACH_BACK')[];
	retentionIntervalDays: number;
	aiTutorEnabled: boolean;
}

export const classroomSettings = pgTable(
	'classroom_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
		updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('classroom_settings_classroom_unique_idx').on(table.classroomId)]
);

export const studentSettings = pgTable(
	'student_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('student_settings_student_unique_idx').on(table.studentId)]
);

export const platformSettings = pgTable('platform_settings', {
	id: uuid('id').defaultRandom().primaryKey(),
	category: settingCategoryEnum('category').notNull(),
	key: text('key').notNull(),
	valueJson: jsonb('value_json').$type<unknown>().notNull(),
	allowClassroomOverride: boolean('allow_classroom_override').notNull().default(false),
	allowStudentOverride: boolean('allow_student_override').notNull().default(false),
	description: text('description'),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

// --- 4. Content, Five Teaching Modes, Media & Misconceptions ---

export const teachingMaterials = pgTable('teaching_materials', {
	id: uuid('id').defaultRandom().primaryKey(),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	teachingMode: teachingModeEnum('teaching_mode').notNull(),
	contentFormat: contentFormatEnum('content_format').notNull().default('markdown'),
	title: text('title').notNull(),
	bodyMarkdown: text('body_markdown').notNull().default(''),
	structuredPayloadJson: jsonb('structured_payload_json')
		.$type<Record<string, unknown>>()
		.notNull()
		.default({}),
	sourceScope: contentSourceScopeEnum('source_scope').notNull().default('teacher'),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	status: lifecycleStatusEnum('status').notNull().default('draft'),
	version: integer('version').notNull().default(1),
	authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const mediaAssets = pgTable('media_assets', {
	id: uuid('id').defaultRandom().primaryKey(),
	ownerId: uuid('owner_id')
		.notNull()
		.references(() => users.id, { onDelete: 'restrict' }),
	institutionId: uuid('institution_id').references(() => institutions.id),
	conceptId: uuid('concept_id').references(() => concepts.id),
	teachingMaterialId: uuid('teaching_material_id').references(() => teachingMaterials.id),
	cloudinaryPublicId: text('cloudinary_public_id').notNull(),
	secureUrl: text('secure_url').notNull(),
	resourceType: mediaResourceTypeEnum('resource_type').notNull().default('image'),
	mimeType: text('mime_type').notNull(),
	fileName: text('file_name').notNull(),
	sizeBytes: integer('size_bytes').notNull(),
	status: mediaStatusEnum('status').notNull().default('active'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const misconceptionTags = pgTable('misconception_tags', {
	id: uuid('id').defaultRandom().primaryKey(),
	code: text('code').notNull(),
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	category: misconceptionCategoryEnum('category').notNull().default('conceptual'),
	severity: severityLevelEnum('severity').notNull().default('medium'),
	remediationGuidance: text('remediation_guidance').notNull().default('')
});

export const conceptMisconceptions = pgTable('concept_misconceptions', {
	id: uuid('id').defaultRandom().primaryKey(),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	misconceptionTagId: uuid('misconception_tag_id')
		.notNull()
		.references(() => misconceptionTags.id, { onDelete: 'cascade' }),
	exampleError: text('example_error').notNull().default(''),
	diagnosticCue: text('diagnostic_cue').notNull().default('')
});

// --- 5. Assessments, Questions, Options, Assignments, Attempts & Responses ---

export const assessments = pgTable('assessments', {
	id: uuid('id').defaultRandom().primaryKey(),
	title: text('title').notNull(),
	description: text('description'),
	assessmentType: assessmentTypeEnum('assessment_type').notNull().default('formative'),
	sourceScope: contentSourceScopeEnum('source_scope').notNull().default('teacher'),
	curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	status: lifecycleStatusEnum('status').notNull().default('draft'),
	version: integer('version').notNull().default(1),
	timeLimitMinutes: integer('time_limit_minutes'),
	passThresholdPct: numeric('pass_threshold_pct', { precision: 5, scale: 2 })
		.default('70.00')
		.notNull(),
	maxAttempts: integer('max_attempts').default(1),
	shuffleQuestions: boolean('shuffle_questions').notNull().default(false),
	authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const assessmentQuestions = pgTable('assessment_questions', {
	id: uuid('id').defaultRandom().primaryKey(),
	assessmentId: uuid('assessment_id').references(() => assessments.id, { onDelete: 'cascade' }),
	sourceScope: contentSourceScopeEnum('source_scope').notNull().default('teacher'),
	questionType: questionTypeEnum('question_type').notNull().default('mcq_single'),
	promptMarkdown: text('prompt_markdown').notNull(),
	solutionMarkdown: text('solution_markdown'),
	hintsJson: jsonb('hints_json').$type<string[]>().default([]).notNull(),
	difficulty: difficultyLevelEnum('difficulty').notNull().default('intermediate'),
	points: numeric('points', { precision: 6, scale: 2 }).default('1.00').notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	version: integer('version').notNull().default(1),
	status: lifecycleStatusEnum('status').notNull().default('draft'),
	authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const answerOptions = pgTable('answer_options', {
	id: uuid('id').defaultRandom().primaryKey(),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
	label: text('label').notNull(),
	optionMarkdown: text('option_markdown').notNull(),
	isCorrect: boolean('is_correct').notNull().default(false),
	misconceptionTagId: uuid('misconception_tag_id').references(() => misconceptionTags.id, {
		onDelete: 'set null'
	}),
	feedbackMarkdown: text('feedback_markdown'),
	sortOrder: integer('sort_order').notNull().default(0)
});

export const questionConceptMappings = pgTable(
	'question_concept_mappings',
	{
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		weight: numeric('weight', { precision: 4, scale: 2 }).default('1.00').notNull(),
		isPrimary: boolean('is_primary').notNull().default(true)
	},
	(table) => [primaryKey({ columns: [table.questionId, table.conceptId] })]
);

export const assessmentAssignments = pgTable('assessment_assignments', {
	id: uuid('id').defaultRandom().primaryKey(),
	assessmentId: uuid('assessment_id')
		.notNull()
		.references(() => assessments.id, { onDelete: 'cascade' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }),
	assignedBy: uuid('assigned_by').references(() => users.id, { onDelete: 'set null' }),
	availableFrom: timestamp('available_from', { withTimezone: true }),
	dueAt: timestamp('due_at', { withTimezone: true }),
	status: assignmentStatusEnum('status').notNull().default('open'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const assessmentAttempts = pgTable('assessment_attempts', {
	id: uuid('id').defaultRandom().primaryKey(),
	assessmentId: uuid('assessment_id')
		.notNull()
		.references(() => assessments.id, { onDelete: 'restrict' }),
	assignmentId: uuid('assignment_id').references(() => assessmentAssignments.id),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	attemptNumber: integer('attempt_number').notNull().default(1),
	status: attemptStatusEnum('status').notNull().default('in_progress'),
	scoreRaw: numeric('score_raw', { precision: 8, scale: 2 }),
	scoreMax: numeric('score_max', { precision: 8, scale: 2 }),
	scorePct: numeric('score_pct', { precision: 5, scale: 2 }),
	startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
	submittedAt: timestamp('submitted_at', { withTimezone: true }),
	gradedAt: timestamp('graded_at', { withTimezone: true })
});

export const studentResponses = pgTable('student_responses', {
	id: uuid('id').defaultRandom().primaryKey(),
	attemptId: uuid('attempt_id')
		.notNull()
		.references(() => assessmentAttempts.id, { onDelete: 'cascade' }),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id, { onDelete: 'restrict' }),
	selectedOptionIdsJson: jsonb('selected_option_ids_json').$type<string[]>().default([]).notNull(),
	responseText: text('response_text'),
	isCorrect: boolean('is_correct'),
	pointsAwarded: numeric('points_awarded', { precision: 6, scale: 2 }),
	timeSpentSeconds: integer('time_spent_seconds').default(0).notNull(),
	detectedMisconceptionId: uuid('detected_misconception_id').references(() => misconceptionTags.id),
	feedbackMarkdown: text('feedback_markdown'),
	answeredAt: timestamp('answered_at', { withTimezone: true }).defaultNow().notNull()
});

// --- 6. Mastery, Mistakes, Practice, Retention, Interventions & Notifications ---

export const masteryRecords = pgTable('mastery_records', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	masteryScore: numeric('mastery_score', { precision: 5, scale: 2 }).default('0.00').notNull(),
	confidenceScore: numeric('confidence_score', { precision: 4, scale: 3 })
		.default('0.000')
		.notNull(),
	masteryState: masteryStateEnum('mastery_state').notNull().default('not_started'),
	attemptsCount: integer('attempts_count').notNull().default(0),
	correctCount: integer('correct_count').notNull().default(0),
	streakCount: integer('streak_count').notNull().default(0),
	lastEvaluatedAt: timestamp('last_evaluated_at', { withTimezone: true }),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const mistakeRecords = pgTable('mistake_records', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	misconceptionTagId: uuid('misconception_tag_id').references(() => misconceptionTags.id),
	sourceType: mistakeSourceTypeEnum('source_type').notNull(),
	sourceResponseId: uuid('source_response_id'),
	errorSummary: text('error_summary').notNull(),
	aiAssistedDiagnosis: boolean('ai_assisted_diagnosis').notNull().default(false),
	resolvedAt: timestamp('resolved_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const practiceSessions = pgTable('practice_sessions', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
	targetConceptId: uuid('target_concept_id').references(() => concepts.id, { onDelete: 'set null' }),
	mode: practiceModeEnum('mode').notNull().default('adaptive'),
	status: practiceSessionStatusEnum('status').notNull().default('active'),
	questionsTotal: integer('questions_total').notNull().default(0),
	questionsCorrect: integer('questions_correct').notNull().default(0),
	startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
	completedAt: timestamp('completed_at', { withTimezone: true })
});

export const hintEvents = pgTable('hint_events', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	questionId: uuid('question_id').references(() => assessmentQuestions.id),
	practiceSessionId: uuid('practice_session_id').references(() => practiceSessions.id),
	hintLevel: integer('hint_level').notNull().default(1),
	hintSource: hintSourceEnum('hint_source').notNull().default('authored'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const learningActivityEvents = pgTable('learning_activity_events', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	institutionId: uuid('institution_id').references(() => institutions.id),
	classroomId: uuid('classroom_id').references(() => classrooms.id),
	conceptId: uuid('concept_id').references(() => concepts.id),
	eventType: learningEventTypeEnum('event_type').notNull(),
	durationSeconds: integer('duration_seconds').notNull().default(0),
	metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
	occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull()
});

export const retentionSchedules = pgTable('retention_schedules', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	intervalDays: numeric('interval_days', { precision: 6, scale: 2 }).default('1.00').notNull(),
	easeFactor: numeric('ease_factor', { precision: 4, scale: 2 }).default('2.50').notNull(),
	repetitionCount: integer('repetition_count').notNull().default(0),
	nextReviewAt: timestamp('next_review_at', { withTimezone: true }).notNull(),
	lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
	status: retentionStatusEnum('status').notNull().default('scheduled'),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const retentionAttempts = pgTable('retention_attempts', {
	id: uuid('id').defaultRandom().primaryKey(),
	scheduleId: uuid('schedule_id')
		.notNull()
		.references(() => retentionSchedules.id, { onDelete: 'cascade' }),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	conceptId: uuid('concept_id')
		.notNull()
		.references(() => concepts.id, { onDelete: 'cascade' }),
	recallScore: numeric('recall_score', { precision: 5, scale: 2 }).notNull(),
	passed: boolean('passed').notNull(),
	intervalBeforeDays: numeric('interval_before_days', { precision: 6, scale: 2 }).notNull(),
	intervalAfterDays: numeric('interval_after_days', { precision: 6, scale: 2 }).notNull(),
	attemptedAt: timestamp('attempted_at', { withTimezone: true }).defaultNow().notNull()
});

export const interventionRecords = pgTable('intervention_records', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
	conceptId: uuid('concept_id').references(() => concepts.id, { onDelete: 'set null' }),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	triggerType: interventionTriggerEnum('trigger_type').notNull().default('manual'),
	status: interventionStatusEnum('status').notNull().default('open'),
	notes: text('notes').notNull(),
	actionPlanJson: jsonb('action_plan_json').$type<Record<string, unknown>>().default({}).notNull(),
	resolvedAt: timestamp('resolved_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const notifications = pgTable(
	'notifications',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		title: text('title').notNull(),
		body: text('body').notNull(),
		actionUrl: text('action_url'),
		isRead: boolean('is_read').notNull().default(false),
		readAt: timestamp('read_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('notifications_user_read_idx').on(table.userId, table.isRead, table.createdAt)]
);

// --- 7. Canonical Source Document Imports, AI Usage & Audit Logs ---

export const documentImports = pgTable('document_imports', {
	id: uuid('id').defaultRandom().primaryKey(),
	uploadedBy: uuid('uploaded_by')
		.notNull()
		.references(() => users.id, { onDelete: 'restrict' }),
	institutionId: uuid('institution_id').references(() => institutions.id, {
		onDelete: 'set null'
	}),
	targetCurriculumId: uuid('target_curriculum_id').references(() => curricula.id, {
		onDelete: 'set null'
	}),
	fileName: text('file_name').notNull(),
	mimeType: text('mime_type').notNull(),
	fileExtension: importFileExtensionEnum('file_extension').notNull(),
	sizeBytes: integer('size_bytes').notNull(),
	sha256Checksum: text('sha256_checksum').notNull(),
	storageUrl: text('storage_url'),
	cloudinaryPublicId: text('cloudinary_public_id'),
	extractedText: text('extracted_text'),
	status: documentImportStatusEnum('status').notNull().default('uploaded'),
	errorMessage: text('error_message'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const importReviewItems = pgTable('import_review_items', {
	id: uuid('id').defaultRandom().primaryKey(),
	importId: uuid('import_id')
		.notNull()
		.references(() => documentImports.id, { onDelete: 'cascade' }),
	itemType: importReviewItemTypeEnum('item_type').notNull(),
	proposedPayloadJson: jsonb('proposed_payload_json').$type<Record<string, unknown>>().notNull(),
	editedPayloadJson: jsonb('edited_payload_json').$type<Record<string, unknown> | null>(),
	sourceReference: text('source_reference').notNull(),
	confidenceScore: numeric('confidence_score', { precision: 4, scale: 3 })
		.default('0.800')
		.notNull(),
	reviewStatus: importReviewStatusEnum('review_status').notNull().default('pending'),
	reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
	publishedEntityId: uuid('published_entity_id'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const aiUsageLogs = pgTable('ai_usage_logs', {
	id: uuid('id').defaultRandom().primaryKey(),
	provider: aiProviderEnum('provider').notNull(),
	modelId: text('model_id').notNull(),
	taskPurpose: aiTaskPurposeEnum('task_purpose').notNull(),
	actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
	institutionId: uuid('institution_id').references(() => institutions.id, { onDelete: 'set null' }),
	promptTokens: integer('prompt_tokens').notNull().default(0),
	completionTokens: integer('completion_tokens').notNull().default(0),
	totalTokens: integer('total_tokens').notNull().default(0),
	latencyMs: integer('latency_ms').notNull().default(0),
	status: aiUsageStatusEnum('status').notNull(),
	errorCode: text('error_code'),
	correlationId: text('correlation_id'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const auditLogs = pgTable('audit_logs', {
	id: uuid('id').defaultRandom().primaryKey(),
	actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
	actorRole: text('actor_role'),
	action: text('action').notNull(),
	resourceType: text('resource_type').notNull(),
	resourceId: text('resource_id'),
	beforeJson: jsonb('before_json').$type<Record<string, unknown> | null>(),
	afterJson: jsonb('after_json').$type<Record<string, unknown> | null>(),
	metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	correlationId: text('correlation_id').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// --- 8. Canonical Source Documents, Locators, Question Revisions & Chapter Assessment Configs ---

export const sourceDocuments = pgTable(
	'source_documents',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sourceCode: text('source_code').notNull(),
		revision: integer('revision').notNull().default(1),
		documentImportId: uuid('document_import_id').references(() => documentImports.id, {
			onDelete: 'set null'
		}),
		mediaAssetId: uuid('media_asset_id').references(() => mediaAssets.id, {
			onDelete: 'set null'
		}),
		storageReference: text('storage_reference').notNull(),
		sha256Checksum: text('sha256_checksum').notNull(),
		originalFilename: text('original_filename').notNull(),
		title: text('title').notNull(),
		edition: text('edition'),
		publisher: text('publisher'),
		isbn: text('isbn'),
		metadataVerified: boolean('metadata_verified').notNull().default(false),
		pageCount: integer('page_count'),
		extractionState: sourceExtractionStateEnum('extraction_state').notNull().default('uploaded'),
		reviewState: sourceReviewStateEnum('review_state').notNull().default('unreviewed'),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
		uploadedBy: uuid('uploaded_by')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [uniqueIndex('source_documents_code_rev_uq').on(table.sourceCode, table.revision)]
);

export const sourceLocators = pgTable('source_locators', {
	id: uuid('id').defaultRandom().primaryKey(),
	sourceDocumentId: uuid('source_document_id')
		.notNull()
		.references(() => sourceDocuments.id, { onDelete: 'cascade' }),
	sourceRevision: integer('source_revision').notNull().default(1),
	pdfPageIndex: integer('pdf_page_index').notNull(),
	printedPageLabel: text('printed_page_label'),
	chapterLabel: text('chapter_label'),
	sectionLabel: text('section_label'),
	itemType: sourceLocatorItemTypeEnum('item_type').notNull().default('exercise'),
	exerciseLabel: text('exercise_label'),
	questionLabel: text('question_label'),
	subquestionLabel: text('subquestion_label'),
	extractedExcerpt: text('extracted_excerpt'),
	correctedExcerpt: text('corrected_excerpt'),
	provenanceOrigin: sourceProvenanceOriginEnum('provenance_origin').notNull().default('extracted'),
	verifiedBy: uuid('verified_by').references(() => users.id, { onDelete: 'set null' }),
	verifiedAt: timestamp('verified_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const assessmentQuestionRevisions = pgTable('assessment_question_revisions', {
	id: uuid('id').defaultRandom().primaryKey(),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
	revisionNumber: integer('revision_number').notNull(),
	questionType: questionTypeEnum('question_type').notNull(),
	promptMarkdown: text('prompt_markdown').notNull(),
	solutionMarkdown: text('solution_markdown'),
	optionsSnapshotJson: jsonb('options_snapshot_json')
		.$type<
			Array<{
				optionId: string;
				label: string;
				optionMarkdown: string;
				isCorrect: boolean;
				feedbackMarkdown: string | null;
			}>
		>()
		.default([])
		.notNull(),
	sourceLocatorId: uuid('source_locator_id'),
	changeRationale: text('change_rationale'),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const chapterAssessmentConfigs = pgTable('chapter_assessment_configs', {
	id: uuid('id').defaultRandom().primaryKey(),
	chapterId: uuid('chapter_id')
		.notNull()
		.references(() => chapters.id, { onDelete: 'cascade' }),
	curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	foundationAssessmentId: uuid('foundation_assessment_id')
		.notNull()
		.references(() => assessments.id, { onDelete: 'restrict' }),
	foundationAssessmentVersion: integer('foundation_assessment_version').notNull().default(1),
	mazeAssessmentId: uuid('maze_assessment_id')
		.notNull()
		.references(() => assessments.id, { onDelete: 'restrict' }),
	mazeAssessmentVersion: integer('maze_assessment_version').notNull().default(1),
	passThresholdPct: numeric('pass_threshold_pct', { precision: 5, scale: 2 }),
	maxFoundationAttempts: integer('max_foundation_attempts'),
	retryCooldownMinutes: integer('retry_cooldown_minutes').notNull().default(0),
	availableFrom: timestamp('available_from', { withTimezone: true }),
	availableUntil: timestamp('available_until', { withTimezone: true }),
	feedbackReleasePolicy: feedbackReleasePolicyEnum('feedback_release_policy')
		.notNull()
		.default('after_submission'),
	foundationChangePolicy: foundationChangePolicyEnum('foundation_change_policy')
		.notNull()
		.default('preserve_existing_passes'),
	classroomTransferPolicy: classroomTransferPolicyEnum('classroom_transfer_policy')
		.notNull()
		.default('reverify_target_classroom'),
	publicationStatus: lifecycleStatusEnum('publication_status').notNull().default('draft'),
	version: integer('version').notNull().default(1),
	publishedAt: timestamp('published_at', { withTimezone: true }),
	publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

// --- 9. Canonical Reasoning Model & Mathematical Classification Workbench ---

export interface CanonicalNodeChoice {
	choiceId: string;
	label: string;
	requiredEvidence: string;
	targetStableNodeId: string | null;
	isTerminal: boolean;
}

export interface CanonicalNodeSourceRef {
	sourceLocatorId: string;
	evidenceRole: 'definition' | 'application_example' | 'teacher_extension';
}

export interface CanonicalExtractedCondition {
	statement: string;
	category: 'stated_fact' | 'assumption' | 'unresolved_ambiguity';
	sourceLocatorId?: string | null;
}

export interface CanonicalAppliedNodeRef {
	stableNodeId: string;
	nodeRevisionId: string;
	kind: 'principle' | 'method' | 'condition' | 'constraint' | 'strategy';
	justification: string;
	sourceLocatorId?: string | null;
}

export interface CanonicalDecisionPathStep {
	recognitionPrompt: string;
	chosenOption: string;
	supportingCondition: string;
	targetStableNodeId: string | null;
	isTerminal: boolean;
}

export const reasoningModels = pgTable('reasoning_models', {
	id: uuid('id').defaultRandom().primaryKey(),
	code: text('code').notNull(),
	title: text('title').notNull(),
	description: text('description').notNull().default(''),
	scope: reasoningModelScopeEnum('scope').notNull().default('global'),
	curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
	subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	currentPublishedVersionId: uuid('current_published_version_id'),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const reasoningModelVersions = pgTable('reasoning_model_versions', {
	id: uuid('id').defaultRandom().primaryKey(),
	modelId: uuid('model_id')
		.notNull()
		.references(() => reasoningModels.id, { onDelete: 'cascade' }),
	versionNumber: integer('version_number').notNull(),
	parentVersionId: uuid('parent_version_id'),
	status: reasoningModelVersionStatusEnum('status').notNull().default('draft'),
	changeSummary: text('change_summary').notNull().default(''),
	publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
	publishedAt: timestamp('published_at', { withTimezone: true }),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const reasoningNodeRevisions = pgTable('reasoning_node_revisions', {
	id: uuid('id').defaultRandom().primaryKey(),
	stableNodeId: text('stable_node_id').notNull(),
	modelVersionId: uuid('model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'cascade' }),
	revisionLabel: text('revision_label').notNull(),
	title: text('title').notNull(),
	kind: reasoningNodeKindEnum('kind').notNull(),
	definition: text('definition').notNull(),
	appliesWhenJson: jsonb('applies_when_json').$type<string[]>().default([]).notNull(),
	doesNotApplyWhenJson: jsonb('does_not_apply_when_json').$type<string[]>().default([]).notNull(),
	recognitionPrompt: text('recognition_prompt'),
	choicesJson: jsonb('choices_json').$type<CanonicalNodeChoice[]>().default([]).notNull(),
	allowsTerminalClassification: boolean('allows_terminal_classification').notNull().default(false),
	sourceRefsJson: jsonb('source_refs_json').$type<CanonicalNodeSourceRef[]>().default([]).notNull(),
	reviewState: reasoningNodeReviewStateEnum('review_state').notNull().default('draft'),
	changeReason: text('change_reason').notNull().default(''),
	reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const reasoningNodeRelationships = pgTable('reasoning_node_relationships', {
	id: uuid('id').defaultRandom().primaryKey(),
	modelVersionId: uuid('model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'cascade' }),
	sourceStableNodeId: text('source_stable_node_id').notNull(),
	targetStableNodeId: text('target_stable_node_id').notNull(),
	relationshipType: reasoningEdgeTypeEnum('relationship_type').notNull(),
	notes: text('notes'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const questionClassificationReports = pgTable('question_classification_reports', {
	id: uuid('id').defaultRandom().primaryKey(),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id, { onDelete: 'restrict' }),
	questionRevisionId: uuid('question_revision_id')
		.notNull()
		.references(() => assessmentQuestionRevisions.id, { onDelete: 'restrict' }),
	modelId: uuid('model_id')
		.notNull()
		.references(() => reasoningModels.id, { onDelete: 'restrict' }),
	modelVersionId: uuid('model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
	sourceLocatorId: uuid('source_locator_id').references(() => sourceLocators.id, {
		onDelete: 'set null'
	}),
	origin: classificationOriginEnum('origin').notNull().default('ai_generated'),
	aiProvider: aiProviderEnum('ai_provider'),
	aiModelId: text('ai_model_id'),
	aiUsageLogId: uuid('ai_usage_log_id').references(() => aiUsageLogs.id, { onDelete: 'set null' }),
	extractedConditionsJson: jsonb('extracted_conditions_json')
		.$type<CanonicalExtractedCondition[]>()
		.default([])
		.notNull(),
	appliedNodesJson: jsonb('applied_nodes_json')
		.$type<CanonicalAppliedNodeRef[]>()
		.default([])
		.notNull(),
	decisionPathJson: jsonb('decision_path_json')
		.$type<CanonicalDecisionPathStep[]>()
		.default([])
		.notNull(),
	workedCheckMarkdown: text('worked_check_markdown'),
	coverageStatus: classificationCoverageEnum('coverage_status').notNull(),
	coverageExplanation: text('coverage_explanation').notNull(),
	identifiedGapsJson: jsonb('identified_gaps_json').$type<string[]>().default([]).notNull(),
	isOutdated: boolean('is_outdated').notNull().default(false),
	outdatedReason: text('outdated_reason'),
	outdatedSinceVersionId: uuid('outdated_since_version_id').references(
		() => reasoningModelVersions.id,
		{ onDelete: 'set null' }
	),
	reviewState: reasoningNodeReviewStateEnum('review_state').notNull().default('draft'),
	reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
	reviewerComment: text('reviewer_comment'),
	createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const classificationNodeLinks = pgTable(
	'classification_node_links',
	{
		reportId: uuid('report_id')
			.notNull()
			.references(() => questionClassificationReports.id, { onDelete: 'cascade' }),
		nodeRevisionId: uuid('node_revision_id')
			.notNull()
			.references(() => reasoningNodeRevisions.id, { onDelete: 'restrict' }),
		stableNodeId: text('stable_node_id').notNull(),
		sourceLocatorId: uuid('source_locator_id').references(() => sourceLocators.id, {
			onDelete: 'set null'
		}),
		justification: text('justification').notNull().default('')
	},
	(table) => [primaryKey({ columns: [table.reportId, table.nodeRevisionId] })]
);

export const reasoningModelProposals = pgTable('reasoning_model_proposals', {
	id: uuid('id').defaultRandom().primaryKey(),
	modelId: uuid('model_id')
		.notNull()
		.references(() => reasoningModels.id, { onDelete: 'cascade' }),
	baseModelVersionId: uuid('base_model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
	sourceReportId: uuid('source_report_id').references(() => questionClassificationReports.id, {
		onDelete: 'set null'
	}),
	scope: reasoningModelScopeEnum('scope').notNull().default('global'),
	classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
	changeType: proposalChangeTypeEnum('change_type').notNull(),
	proposedChangesJson: jsonb('proposed_changes_json').$type<Record<string, unknown>>().notNull(),
	mathematicalRationale: text('mathematical_rationale').notNull(),
	supportingSourceLocatorId: uuid('supporting_source_locator_id').references(
		() => sourceLocators.id,
		{ onDelete: 'set null' }
	),
	impactSummaryJson: jsonb('impact_summary_json')
		.$type<Record<string, unknown>>()
		.default({})
		.notNull(),
	status: proposalStatusEnum('status').notNull().default('pending'),
	proposedBy: uuid('proposed_by').references(() => users.id, { onDelete: 'set null' }),
	reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
	reviewerComment: text('reviewer_comment'),
	publishedVersionId: uuid('published_version_id').references(() => reasoningModelVersions.id, {
		onDelete: 'set null'
	}),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const classificationRecheckQueue = pgTable('classification_recheck_queue', {
	id: uuid('id').defaultRandom().primaryKey(),
	reportId: uuid('report_id')
		.notNull()
		.references(() => questionClassificationReports.id, { onDelete: 'cascade' }),
	questionId: uuid('question_id')
		.notNull()
		.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
	previousModelVersionId: uuid('previous_model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
	newModelVersionId: uuid('new_model_version_id')
		.notNull()
		.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
	proposalId: uuid('proposal_id').references(() => reasoningModelProposals.id, {
		onDelete: 'set null'
	}),
	recheckReason: recheckReasonEnum('recheck_reason').notNull(),
	status: recheckStatusEnum('status').notNull().default('pending'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	resolvedAt: timestamp('resolved_at', { withTimezone: true }),
	resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' })
});
