import { z } from 'zod';

// --- Auth ---
export const loginSchema = z.object({
	email: z.string().trim().email('Enter a valid email address.'),
	password: z.string().min(8, 'Password must be at least 8 characters.')
});

// --- Dashboard Filters ---
export const dashboardFilterSchema = z.object({
	classroomId: z.string().uuid().optional(),
	subjectId: z.string().uuid().optional(),
	curriculumId: z.string().uuid().optional(),
	from: z.string().date().optional(),
	to: z.string().date().optional()
});

// --- Classrooms & Groups ---
export const createClassroomSchema = z.object({
	name: z.string().trim().min(2).max(120),
	description: z.string().trim().max(500).optional().default(''),
	curriculumId: z.string().uuid(),
	subjectId: z.string().uuid(),
	academicLevelId: z.string().uuid(),
	academicPeriod: z.string().trim().min(2).max(60),
	enrollmentStatus: z.enum(['OPEN', 'INVITE_ONLY', 'CLOSED']).default('INVITE_ONLY')
});

export const updateClassroomSchema = createClassroomSchema.partial().extend({
	isArchived: z.boolean().optional()
});

export const classroomGroupSchema = z.object({
	name: z.string().trim().min(2).max(80),
	description: z.string().trim().max(300).optional().default(''),
	studentIds: z.array(z.string().uuid()).default([])
});

// --- Adjustable Friction Settings ---
export const frictionSettingsSchema = z.object({
	assessmentDurationMinutes: z.coerce.number().int().min(5).max(180).optional(),
	questionCount: z.coerce.number().int().min(1).max(100).optional(),
	difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'CHALLENGE']).optional(),
	hintsEnabled: z.boolean().optional(),
	maxHintLevel: z.coerce.number().int().min(1).max(3).optional() as z.ZodOptional<
		z.ZodType<1 | 2 | 3>
	>,
	practiceModes: z
		.array(z.enum(['EXPLAIN_TO_AI', 'DERIVATION', 'UNSEEN_QUIZZES', 'TEACH_BACK']))
		.min(1)
		.optional(),
	retentionIntervalDays: z.coerce.number().int().min(1).max(90).optional(),
	aiTutorEnabled: z.boolean().optional()
});

// --- Curriculum & Teaching Modes ---
export const curriculumProposalSchema = z.object({
	conceptId: z.string().uuid(),
	proposedChange: z.string().trim().min(10).max(2000),
	rationale: z.string().trim().min(10).max(1000)
});

export const teachingMaterialSchema = z.object({
	conceptId: z.string().uuid(),
	mode: z.enum([
		'VISUALS',
		'REAL_LIFE_EXAMPLES',
		'STEP_BY_STEP',
		'DERIVATION',
		'EXAMPLE_PROBLEMS'
	]),
	title: z.string().trim().min(3).max(160),
	body: z.string().trim().min(10).max(8000),
	mediaUrl: z.string().url().optional().or(z.literal('')),
	mediaPublicId: z.string().max(255).optional().or(z.literal('')),
	classroomId: z.string().uuid().optional()
});

// --- Assessments & Questions ---
export const createAssessmentSchema = z.object({
	classroomId: z.string().uuid(),
	title: z.string().trim().min(3).max(160),
	description: z.string().trim().max(1000).optional().default(''),
	type: z.enum(['MCQ', 'DIAGNOSTIC', 'TOPIC_QUIZ', 'TIMED', 'PRACTICE', 'RETENTION']),
	durationMinutes: z.coerce.number().int().min(5).max(180).default(30),
	maxAttempts: z.coerce.number().int().min(1).max(10).default(1),
	availableFrom: z.string().datetime().optional().or(z.literal('')),
	dueAt: z.string().datetime().optional().or(z.literal(''))
});

export const questionOptionSchema = z.object({
	key: z.string().min(1).max(4),
	text: z.string().trim().min(1).max(500),
	possibleMisconceptionTagId: z.string().uuid().nullable().optional(),
	diagnosticNote: z.string().trim().max(300).nullable().optional()
});

export const assessmentQuestionSchema = z.object({
	conceptId: z.string().uuid(),
	stem: z.string().trim().min(5).max(2000),
	options: z.array(questionOptionSchema).min(2).max(6),
	correctOptionKey: z.string().min(1).max(4),
	explanation: z.string().trim().min(5).max(2000),
	difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'CHALLENGE']).default('MEDIUM'),
	learningObjective: z.string().trim().min(3).max(500)
});

// --- AI Question Generation ---
export const aiGenerateQuestionsRequestSchema = z.object({
	assessmentId: z.string().uuid(),
	curriculumName: z.string().trim().min(2).max(120),
	subjectName: z.string().trim().min(2).max(120),
	chapterTitle: z.string().trim().min(2).max(160),
	topicTitle: z.string().trim().min(2).max(160),
	conceptId: z.string().uuid(),
	conceptTitle: z.string().trim().min(2).max(160),
	difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'CHALLENGE']),
	questionType: z.enum(['MCQ', 'DIAGNOSTIC', 'TOPIC_QUIZ', 'TIMED', 'PRACTICE', 'RETENTION']),
	count: z.coerce.number().int().min(1).max(10).default(3),
	learningObjective: z.string().trim().min(3).max(500),
	misconceptionFocus: z.string().trim().max(300).optional().default(''),
	provider: z.enum(['openrouter', 'groq']).default('openrouter')
});

export const aiGeneratedQuestionDraftSchema = z.object({
	stem: z.string().min(5),
	options: z
		.array(
			z.object({
				key: z.string().min(1).max(4),
				text: z.string().min(1),
				diagnosticNote: z.string().nullable().optional()
			})
		)
		.min(2)
		.max(6),
	correctOptionKey: z.string().min(1).max(4),
	explanation: z.string().min(5),
	learningObjective: z.string().min(3)
});

export const aiGeneratedBatchSchema = z.object({
	questions: z.array(aiGeneratedQuestionDraftSchema).min(1).max(10)
});

// --- Targeted Problem Sets ---
export const createProblemSetSchema = z.object({
	classroomId: z.string().uuid('Please select a valid classroom.'),
	title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(160),
	rationale: z.string().trim().max(1000).optional().default(''),
	targetConceptIds: z.array(z.string().uuid()).default([]),
	questionIds: z.array(z.string().uuid()).default([]),
	assignedStudentIds: z.array(z.string().uuid()).default([]),
	dueAt: z.string().datetime().optional().or(z.literal(''))
});

// --- Interventions ---
export const updateInterventionSchema = z.object({
	interventionId: z.string().uuid(),
	status: z.enum(['OPEN', 'REVIEWED', 'IN_PROGRESS', 'RESOLVED']).optional(),
	teacherNotes: z.string().trim().max(2000).optional(),
	followUpAt: z.string().datetime().optional().or(z.literal('')),
	outcomeNotes: z.string().trim().max(2000).optional()
});

// --- Cloudinary Signed Upload ---
export const cloudinarySignRequestSchema = z.object({
	resourceType: z.enum(['image', 'video', 'raw']).default('image'),
	mimeType: z.string().min(3).max(100),
	fileSizeBytes: z.number().int().positive().max(25 * 1024 * 1024)
});
