import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default('Student'),
    role: text('role').notNull().default('student'), // 'student' | 'admin'
    grade: integer('grade'), // 6 | 9 | null
    school: text('school').default(''),
    targetExam: text('target_exam').default(''),
    avatarUrl: text('avatar_url').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_profiles_role').on(table.role), index('idx_profiles_grade').on(table.grade)]
);

export const subjects = pgTable(
  'subjects',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    category: text('category').notNull(), // 'jee_main' | 'jee_advanced' | 'olympiad'
    grade: integer('grade').notNull(), // 6 | 9
    description: text('description').default(''),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_subjects_grade_category').on(table.grade, table.category)]
);

export const chapters = pgTable(
  'chapters',
  {
    id: serial('id').primaryKey(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    grade: integer('grade').notNull(),
    name: text('name').notNull(),
    description: text('description').default(''),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_chapters_subject').on(table.subjectId)]
);

export const syllabi = pgTable(
  'syllabi',
  {
    id: serial('id').primaryKey(),
    academicLevel: text('academic_level').notNull(), // 'school' | 'intermediate'
    grade: integer('grade').notNull(), // 6 | 9 | 11 | 12
    category: text('category').notNull(), // 'dav_olympiad' | 'olympiad' | 'jee_main' | 'jee_advanced'
    title: text('title').notNull(),
    version: text('version').notNull().default('2027'),
    description: text('description').default(''),
    sourceNote: text('source_note').default(''),
    isPublished: boolean('is_published').notNull().default(false),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uniq_syllabus_pathway').on(table.academicLevel, table.grade, table.category),
    index('idx_syllabi_published').on(table.isPublished),
  ]
);

export const syllabusTopics = pgTable(
  'syllabus_topics',
  {
    id: serial('id').primaryKey(),
    syllabusId: integer('syllabus_id')
      .references(() => syllabi.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    description: text('description').default(''),
    timePerQuestionSeconds: integer('time_per_question_seconds'),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    isPublished: boolean('is_published').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_syllabus_topics_syllabus').on(table.syllabusId),
    index('idx_syllabus_topics_subject').on(table.subjectId),
    index('idx_syllabus_topics_active_pub').on(table.isActive, table.isPublished),
  ]
);

export const examConfigurations = pgTable('exam_configurations', {
  id: serial('id').primaryKey(),
  scopeKey: text('scope_key').notNull().unique(), // 'default' or '<academicLevel>:<grade>:<category>'
  syllabusId: integer('syllabus_id').references(() => syllabi.id, { onDelete: 'set null' }),
  defaultTimePerQuestionSeconds: integer('default_time_per_question_seconds').notNull().default(90),
  subjectTimeAllocations: jsonb('subject_time_allocations')
    .$type<Record<string, number>>()
    .default({})
    .notNull(),
  questionTypeTimeAllocations: jsonb('question_type_time_allocations')
    .$type<Record<string, number>>()
    .default({ single_choice: 90, multiple_choice: 150, numerical: 180 })
    .notNull(),
  defaultQuestionCount: integer('default_question_count').notNull().default(10),
  minQuestionCount: integer('min_question_count').notNull().default(1),
  maxQuestionCount: integer('max_question_count').notNull().default(60),
  defaultCorrectMarks: doublePrecision('default_correct_marks').notNull().default(4),
  defaultIncorrectMarks: doublePrecision('default_incorrect_marks').notNull().default(-1),
  defaultUnattemptedMarks: doublePrecision('default_unattempted_marks').notNull().default(0),
  durationOverrideMinutes: integer('duration_override_minutes'),
  difficultyDistribution: jsonb('difficulty_distribution')
    .$type<{ easy: number; medium: number; hard: number }>()
    .default({ easy: 30, medium: 50, hard: 20 })
    .notNull(),
  updatedBy: integer('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const exams = pgTable(
  'exams',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').default(''),
    academicLevel: text('academic_level').default('school'), // 'school' | 'intermediate'
    grade: integer('grade').notNull(), // 6 | 9 | 11 | 12
    category: text('category').notNull(), // 'dav_olympiad' | 'jee_main' | 'jee_advanced' | 'olympiad'
    examType: text('exam_type').notNull().default('full_mock'), // 'full_mock' | 'chapter_wise' | 'topic_wise' | 'previous_paper' | 'student_custom'
    subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
    chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    totalMarks: doublePrecision('total_marks').notNull().default(0),
    totalQuestions: integer('total_questions').notNull().default(0),
    defaultCorrectMarks: doublePrecision('default_correct_marks').notNull().default(4),
    defaultIncorrectMarks: doublePrecision('default_incorrect_marks').notNull().default(-1),
    defaultUnattemptedMarks: doublePrecision('default_unattempted_marks').notNull().default(0),
    difficultyDistribution: jsonb('difficulty_distribution').$type<{
      easy: number;
      medium: number;
      hard: number;
    }>(),
    startDate: timestamp('start_date'),
    endDate: timestamp('end_date'),
    resultReleaseMode: text('result_release_mode').notNull().default('immediate'), // 'immediate' | 'after_end' | 'manual'
    solutionsVisible: boolean('solutions_visible').notNull().default(true),
    isPublished: boolean('is_published').notNull().default(false),
    isDailyChallenge: boolean('is_daily_challenge').notNull().default(false),
    isCustomGenerated: boolean('is_custom_generated').notNull().default(false),
    createdForUserId: integer('created_for_user_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    sourceAttribution: text('source_attribution').default(''),
    sourceYear: integer('source_year'),
    instructions: text('instructions').default(''),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_exams_grade_category').on(table.grade, table.category),
    index('idx_exams_published').on(table.isPublished),
  ]
);

export const examSections = pgTable(
  'exam_sections',
  {
    id: serial('id').primaryKey(),
    examId: integer('exam_id')
      .references(() => exams.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
    displayOrder: integer('display_order').notNull().default(0),
    instructions: text('instructions').default(''),
    durationMinutes: integer('duration_minutes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_exam_sections_exam').on(table.examId)]
);

export const questions = pgTable(
  'questions',
  {
    id: serial('id').primaryKey(),
    grade: integer('grade').notNull(), // 6 | 9 | 11 | 12
    category: text('category').notNull(), // 'dav_olympiad' | 'jee_main' | 'jee_advanced' | 'olympiad'
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'restrict' })
      .notNull(),
    chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    topicId: integer('topic_id').references(() => syllabusTopics.id, { onDelete: 'set null' }),
    topic: text('topic').default(''),
    questionType: text('question_type').notNull().default('single_choice'), // 'single_choice' | 'multiple_choice' | 'numerical' | 'assertion_reason' | 'match_following' | 'diagram_based' | 'logical_reasoning' | 'data_interpretation'
    difficulty: text('difficulty').notNull().default('medium'), // 'easy' | 'medium' | 'hard'
    prompt: text('prompt').notNull(),
    imageUrl: text('image_url').default(''),
    diagramCaption: text('diagram_caption').default(''),
    defaultCorrectMarks: doublePrecision('default_correct_marks').notNull().default(4),
    defaultIncorrectMarks: doublePrecision('default_incorrect_marks').notNull().default(-1),
    defaultUnattemptedMarks: doublePrecision('default_unattempted_marks').notNull().default(0),
    numericalTolerance: doublePrecision('numerical_tolerance').notNull().default(0.01),
    sourceName: text('source_name').default(''),
    sourceYear: integer('source_year'),
    sourceEdition: text('source_edition').default(''), // e.g. 'Prajya Magazine — June 2026'
    sourcePage: text('source_page').default(''), // e.g. 'p. 14'
    verificationStatus: text('verification_status').notNull().default('verified'), // 'verified' | 'pending_review' | 'draft'
    isDailyEligible: boolean('is_daily_eligible').notNull().default(true),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_questions_filter').on(table.grade, table.category, table.subjectId, table.difficulty),
    index('idx_questions_chapter').on(table.chapterId),
    index('idx_questions_topic').on(table.topicId),
  ]
);

export const questionOptions = pgTable(
  'question_options',
  {
    id: serial('id').primaryKey(),
    questionId: integer('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    optionKey: text('option_key').notNull(), // 'A' | 'B' | 'C' | 'D' | 'E'
    optionText: text('option_text').notNull(),
    imageUrl: text('image_url').default(''),
    displayOrder: integer('display_order').notNull().default(0),
  },
  (table) => [uniqueIndex('uniq_question_option_key').on(table.questionId, table.optionKey)]
);

/**
 * Strictly isolated answer keys and explanations.
 * Never joined or returned in active exam/student question endpoints prior to allowed release.
 */
export const questionAnswerKeys = pgTable('question_answer_keys', {
  id: serial('id').primaryKey(),
  questionId: integer('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  correctOptionKeys: jsonb('correct_option_keys').$type<string[]>().default([]).notNull(),
  correctNumericalAnswer: doublePrecision('correct_numerical_answer'),
  explanation: text('explanation').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const examQuestions = pgTable(
  'exam_questions',
  {
    id: serial('id').primaryKey(),
    examId: integer('exam_id')
      .references(() => exams.id, { onDelete: 'cascade' })
      .notNull(),
    sectionId: integer('section_id').references(() => examSections.id, { onDelete: 'set null' }),
    questionId: integer('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    questionOrder: integer('question_order').notNull().default(1),
    marksOverride: doublePrecision('marks_override'),
    negativeMarksOverride: doublePrecision('negative_marks_override'),
    unattemptedMarksOverride: doublePrecision('unattempted_marks_override'),
  },
  (table) => [
    uniqueIndex('uniq_exam_question').on(table.examId, table.questionId),
    index('idx_exam_questions_order').on(table.examId, table.questionOrder),
  ]
);

export const attempts = pgTable(
  'attempts',
  {
    id: text('id').primaryKey(), // UUID
    examId: integer('exam_id')
      .references(() => exams.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    mode: text('mode').notNull().default('timed'), // 'timed' | 'practice'
    status: text('status').notNull().default('in_progress'), // 'in_progress' | 'submitted' | 'auto_submitted'
    startedAt: timestamp('started_at').defaultNow().notNull(),
    endsAt: timestamp('ends_at').notNull(),
    submittedAt: timestamp('submitted_at'),
    lastActivityAt: timestamp('last_activity_at').defaultNow().notNull(),
    durationSeconds: integer('duration_seconds').notNull().default(3600),
    currentQuestionOrder: integer('current_question_order').notNull().default(1),
    configSnapshot: jsonb('config_snapshot').$type<{
      academicLevel?: string;
      grade?: number;
      category?: string;
      selectedSubjects?: string[];
      selectedTopics?: string[];
      totalQuestions?: number;
      totalMarks?: number;
      durationMinutes?: number;
      durationOverrideApplied?: boolean;
      correctMarks?: number;
      incorrectMarks?: number;
      capturedAt?: string;
    }>(),
    monitoringInterruptionCount: integer('monitoring_interruption_count').notNull().default(0),
    monitoringWarningLevel: integer('monitoring_warning_level').notNull().default(0),
    monitoringFlagged: boolean('monitoring_flagged').notNull().default(false),
    monitoringReviewStatus: text('monitoring_review_status').notNull().default('clear'), // 'clear' | 'flagged' | 'reviewed_ok' | 'reviewed_action'
    monitoringReviewNote: text('monitoring_review_note').default(''),
    monitoringReviewedBy: integer('monitoring_reviewed_by').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    monitoringReviewedAt: timestamp('monitoring_reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_attempts_user').on(table.userId),
    index('idx_attempts_exam').on(table.examId),
    index('idx_attempts_status').on(table.status),
    index('idx_attempts_flagged').on(table.monitoringFlagged),
  ]
);

/**
 * Browser-observable examination activity monitoring events.
 * Never stores keystrokes, clipboard text, screenshots, or private device data.
 */
export const attemptMonitoringEvents = pgTable(
  'attempt_monitoring_events',
  {
    id: serial('id').primaryKey(),
    attemptId: text('attempt_id')
      .references(() => attempts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(), // 'tab_hidden' | 'tab_visible' | 'window_blur' | 'window_focus' | 'fullscreen_enter' | 'fullscreen_exit' | 'copy_attempt' | 'paste_attempt'
    isInterruption: boolean('is_interruption').notNull().default(false),
    countedAsWarning: boolean('counted_as_warning').notNull().default(false),
    sequenceNumber: integer('sequence_number').notNull(),
    durationMs: integer('duration_ms'),
    clientTimestamp: timestamp('client_timestamp'),
    serverTimestamp: timestamp('server_timestamp').defaultNow().notNull(),
    metadata: jsonb('metadata').$type<{
      contextTag?: string;
      source?: string;
      deduped?: boolean;
    }>(),
  },
  (table) => [
    uniqueIndex('uniq_monitoring_attempt_seq').on(table.attemptId, table.sequenceNumber),
    index('idx_monitoring_attempt').on(table.attemptId),
    index('idx_monitoring_user').on(table.userId),
    index('idx_monitoring_type').on(table.eventType),
  ]
);

export const responses = pgTable(
  'responses',
  {
    id: serial('id').primaryKey(),
    attemptId: text('attempt_id')
      .references(() => attempts.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: integer('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    selectedOptionKeys: jsonb('selected_option_keys').$type<string[]>().default([]).notNull(),
    numericalAnswer: text('numerical_answer'),
    status: text('status').notNull().default('not_visited'), // 'not_visited' | 'not_answered' | 'answered' | 'marked_for_review' | 'answered_and_marked'
    timeSpentSeconds: integer('time_spent_seconds').notNull().default(0),
    savedAt: timestamp('saved_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uniq_attempt_question_response').on(table.attemptId, table.questionId)]
);

export const results = pgTable(
  'results',
  {
    id: serial('id').primaryKey(),
    attemptId: text('attempt_id')
      .references(() => attempts.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    examId: integer('exam_id')
      .references(() => exams.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    totalMarks: doublePrecision('total_marks').notNull().default(0),
    marksObtained: doublePrecision('marks_obtained').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    incorrectCount: integer('incorrect_count').notNull().default(0),
    unattemptedCount: integer('unattempted_count').notNull().default(0),
    accuracyPercent: doublePrecision('accuracy_percent').notNull().default(0),
    totalTimeSeconds: integer('total_time_seconds').notNull().default(0),
    subjectBreakdown: jsonb('subject_breakdown')
      .$type<
        Array<{
          subjectId: number;
          subjectName: string;
          totalQuestions: number;
          correct: number;
          incorrect: number;
          unattempted: number;
          marksObtained: number;
          totalMarks: number;
          accuracy: number;
        }>
      >()
      .default([])
      .notNull(),
    topicBreakdown: jsonb('topic_breakdown')
      .$type<
        Array<{
          topic: string;
          subjectName: string;
          total: number;
          correct: number;
          incorrect: number;
          accuracy: number;
        }>
      >()
      .default([])
      .notNull(),
    gradedAt: timestamp('graded_at').defaultNow().notNull(),
    releasedAt: timestamp('released_at'),
  },
  (table) => [index('idx_results_user').on(table.userId), index('idx_results_exam').on(table.examId)]
);

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: integer('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    note: text('note').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uniq_user_question_bookmark').on(table.userId, table.questionId)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => profiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('info'), // 'info' | 'exam' | 'result' | 'system'
    isRead: boolean('is_read').notNull().default(false),
    link: text('link').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_user').on(table.userId)]
);

export const importBatches = pgTable('import_batches', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  fileType: text('file_type').notNull(), // 'csv' | 'xlsx' | 'pdf'
  status: text('status').notNull().default('pending_review'), // 'pending_review' | 'approved' | 'rejected'
  totalExtracted: integer('total_extracted').notNull().default(0),
  importedBy: integer('imported_by').references(() => profiles.id, { onDelete: 'set null' }),
  sourceAttribution: text('source_attribution').default(''),
  sourceYear: integer('source_year'),
  parsedPreview: jsonb('parsed_preview').$type<Array<Record<string, unknown>>>().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const prajyaMagazines = pgTable(
  'prajya_magazines',
  {
    id: serial('id').primaryKey(),
    editionMonth: text('edition_month').notNull(), // 'June' | 'July' | 'August' | 'September' | 'October' | 'November'
    editionYear: integer('edition_year').notNull().default(2026),
    editionLabel: text('edition_label').notNull().unique(), // e.g. 'Prajya Magazine — June 2026'
    filename: text('filename').notNull(),
    pageCount: integer('page_count'),
    extractedSummary: text('extracted_summary').default(''),
    verificationStatus: text('verification_status').notNull().default('pending_review'), // 'pending_review' | 'verified'
    uploadedBy: integer('uploaded_by').references(() => profiles.id, { onDelete: 'set null' }),
    uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
    verifiedAt: timestamp('verified_at'),
  },
  (table) => [index('idx_prajya_status').on(table.verificationStatus)]
);

export const platformSettings = pgTable('platform_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Unified Pathway Learning Mode & Shortcuts Library Tables
export const learningLessons = pgTable(
  'learning_lessons',
  {
    id: serial('id').primaryKey(),
    pathwayKey: text('pathway_key').notNull(), // 'dav-olympiad-6' | 'dav-olympiad-9' | 'jee-main' | 'jee-advanced'
    subjectName: text('subject_name').notNull(),
    chapterName: text('chapter_name').notNull(),
    topicName: text('topic_name').notNull(),
    title: text('title').notNull(),
    difficulty: text('difficulty').notNull().default('medium'), // 'easy' | 'medium' | 'hard'
    summary: text('summary').default(''),
    conceptExplanation: text('concept_explanation').notNull(),
    definitionsAndFormulas: jsonb('definitions_and_formulas')
      .$type<Array<{ term: string; detail: string }>>()
      .default([])
      .notNull(),
    solvedExamples: jsonb('solved_examples')
      .$type<Array<{ problem: string; steps: string; answer: string }>>()
      .default([])
      .notNull(),
    diagramUrl: text('diagram_url').default(''),
    diagramCaption: text('diagram_caption').default(''),
    conceptualQuestions: jsonb('conceptual_questions')
      .$type<
        Array<{
          question: string;
          options: string[];
          correctAnswer: string;
          explanation: string;
        }>
      >()
      .default([])
      .notNull(),
    revisionNotes: text('revision_notes').default(''),
    displayOrder: integer('display_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_lessons_pathway_subject').on(table.pathwayKey, table.subjectName, table.isPublished),
  ]
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => learningLessons.id, { onDelete: 'cascade' })
      .notNull(),
    pathwayKey: text('pathway_key').notNull(),
    isCompleted: boolean('is_completed').notNull().default(false),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uniq_user_lesson_progress').on(table.userId, table.lessonId),
    index('idx_lesson_progress_user_pathway').on(table.userId, table.pathwayKey),
  ]
);

export const shortcuts = pgTable(
  'shortcuts',
  {
    id: serial('id').primaryKey(),
    pathwayKey: text('pathway_key').notNull(), // 'dav-olympiad-6' | 'dav-olympiad-9' | 'jee-main' | 'jee-advanced'
    subjectName: text('subject_name').notNull(),
    chapterName: text('chapter_name').notNull(),
    topicName: text('topic_name').notNull(),
    category: text('category').notNull(), // e.g. 'Surd Conjugates', 'Dimensional Analysis'
    difficulty: text('difficulty').notNull().default('medium'), // 'easy' | 'medium' | 'hard'
    title: text('title').notNull(),
    applicableConcept: text('applicable_concept').notNull(),
    conventionalMethod: text('conventional_method').notNull(),
    shortcutTechnique: text('shortcut_technique').notNull(),
    formulaOrPrinciple: text('formula_or_principle').notNull(),
    stepByStepExplanation: text('step_by_step_explanation').notNull(),
    solvedExample: text('solved_example').notNull(),
    practiceQuestions: jsonb('practice_questions')
      .$type<
        Array<{
          prompt: string;
          options: string[];
          correctAnswer: string;
          explanation: string;
        }>
      >()
      .default([])
      .notNull(),
    commonMistakes: text('common_mistakes').notNull(),
    whenApplicable: text('when_applicable').notNull(),
    whenNotApplicable: text('when_not_applicable').notNull(),
    displayOrder: integer('display_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_shortcuts_pathway_subject').on(
      table.pathwayKey,
      table.subjectName,
      table.isPublished
    ),
  ]
);

export const shortcutProgress = pgTable(
  'shortcut_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    shortcutId: integer('shortcut_id')
      .references(() => shortcuts.id, { onDelete: 'cascade' })
      .notNull(),
    pathwayKey: text('pathway_key').notNull(),
    isMastered: boolean('is_mastered').notNull().default(false),
    practiceScore: integer('practice_score').notNull().default(0),
    practiceTotal: integer('practice_total').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uniq_user_shortcut_progress').on(table.userId, table.shortcutId),
    index('idx_shortcut_progress_user_pathway').on(table.userId, table.pathwayKey),
  ]
);

// Relations
export const subjectsRelations = relations(subjects, ({ many }) => ({
  chapters: many(chapters),
  questions: many(questions),
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  subject: one(subjects, { fields: [chapters.subjectId], references: [subjects.id] }),
  questions: many(questions),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  subject: one(subjects, { fields: [questions.subjectId], references: [subjects.id] }),
  chapter: one(chapters, { fields: [questions.chapterId], references: [chapters.id] }),
  options: many(questionOptions),
  answerKey: one(questionAnswerKeys, {
    fields: [questions.id],
    references: [questionAnswerKeys.questionId],
  }),
}));

export const questionOptionsRelations = relations(questionOptions, ({ one }) => ({
  question: one(questions, { fields: [questionOptions.questionId], references: [questions.id] }),
}));

export const examsRelations = relations(exams, ({ one, many }) => ({
  subject: one(subjects, { fields: [exams.subjectId], references: [subjects.id] }),
  chapter: one(chapters, { fields: [exams.chapterId], references: [chapters.id] }),
  sections: many(examSections),
  examQuestions: many(examQuestions),
}));

export const examQuestionsRelations = relations(examQuestions, ({ one }) => ({
  exam: one(exams, { fields: [examQuestions.examId], references: [exams.id] }),
  section: one(examSections, { fields: [examQuestions.sectionId], references: [examSections.id] }),
  question: one(questions, { fields: [examQuestions.questionId], references: [questions.id] }),
}));
