export type UserRole = 'student' | 'admin';
export type AcademicLevel = 'school' | 'intermediate';
export type GradeValue = 6 | 9 | 11 | 12;
export type ExamCategory = 'dav_olympiad' | 'jee_main' | 'jee_advanced' | 'olympiad';
export type ExamType =
  | 'full_mock'
  | 'chapter_wise'
  | 'topic_wise'
  | 'previous_paper'
  | 'student_custom';
export type QuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'numerical'
  | 'assertion_reason'
  | 'match_following'
  | 'diagram_based'
  | 'logical_reasoning'
  | 'data_interpretation';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type DifficultyFilter = 'mixed' | Difficulty;
export type ResponseStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_for_review'
  | 'answered_and_marked';

export interface Profile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  grade: 6 | 9 | null;
  school: string | null;
  targetExam: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChapterItem {
  id: number;
  subjectId: number;
  grade: number;
  name: string;
  description: string | null;
  displayOrder: number;
}

export interface SubjectItem {
  id: number;
  code: string;
  name: string;
  category: ExamCategory;
  grade: GradeValue;
  description: string | null;
  displayOrder: number;
  chapters: ChapterItem[];
}

export interface ExamSummary {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  grade: GradeValue;
  academicLevel?: AcademicLevel;
  category: ExamCategory;
  examType: ExamType;
  durationMinutes: number;
  totalMarks: number;
  totalQuestions: number;
  defaultCorrectMarks: number;
  defaultIncorrectMarks: number;
  defaultUnattemptedMarks: number;
  resultReleaseMode: 'immediate' | 'after_end' | 'manual';
  solutionsVisible: boolean;
  isPublished?: boolean;
  isDailyChallenge?: boolean;
  sourceAttribution?: string | null;
  sourceYear?: number | null;
  instructions?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface ExamSectionInfo {
  id: number;
  name: string;
  displayOrder: number;
  instructions: string | null;
  durationMinutes: number | null;
  questionCount: number;
  sectionMarks: number;
}

export interface QuestionOption {
  optionKey: string;
  optionText: string;
  imageUrl?: string | null;
}

export interface ExamQuestionItem {
  questionId: number;
  order: number;
  sectionId: number | null;
  subjectName: string;
  questionType: QuestionType;
  difficulty: Difficulty;
  prompt: string;
  imageUrl?: string | null;
  diagramCaption?: string | null;
  correctMarks: number;
  incorrectMarks: number;
  unattemptedMarks: number;
  isBookmarked: boolean;
  options: QuestionOption[];
}

export interface SavedResponse {
  questionId: number;
  selectedOptionKeys: string[];
  numericalAnswer: string | null;
  status: ResponseStatus;
  timeSpentSeconds: number;
  savedAt?: string;
}

export const ACADEMIC_LEVEL_LABELS: Record<AcademicLevel, string> = {
  school: 'School (Grades 6 & 9)',
  intermediate: 'Intermediate (Classes 11 & 12)',
};

export const CATEGORY_LABELS: Record<ExamCategory, string> = {
  dav_olympiad: 'DAV Olympiad',
  jee_main: 'JEE Main-Style',
  jee_advanced: 'JEE Advanced-Style',
  olympiad: 'Olympiad',
};

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  full_mock: 'Full Mock Test',
  chapter_wise: 'Chapter-wise Practice',
  topic_wise: 'Topic-wise Practice',
  previous_paper: 'Previous Question Paper',
  student_custom: 'Custom Practice Exam',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: 'Single Correct MCQ',
  multiple_choice: 'Multiple Correct MCQ',
  numerical: 'Numerical Answer',
  assertion_reason: 'Assertion & Reason',
  match_following: 'Match the Following',
  diagram_based: 'Diagram-Based',
  logical_reasoning: 'Logical Reasoning',
  data_interpretation: 'Data Interpretation',
};

export interface ExamConfigValues {
  id?: number;
  scopeKey: string;
  syllabusId?: number | null;
  defaultTimePerQuestionSeconds: number;
  subjectTimeAllocations: Record<string, number>;
  questionTypeTimeAllocations: {
    single_choice: number;
    multiple_choice: number;
    numerical: number;
  };
  defaultQuestionCount: number;
  minQuestionCount: number;
  maxQuestionCount: number;
  defaultCorrectMarks: number;
  defaultIncorrectMarks: number;
  defaultUnattemptedMarks: number;
  durationOverrideMinutes: number | null;
  difficultyDistribution: {
    easy: number;
    medium: number;
    hard: number;
  };
}

export interface PublishedTopic {
  id: number;
  syllabusId: number;
  subjectId: number;
  chapterId: number | null;
  name: string;
  description: string | null;
  timePerQuestionSeconds: number | null;
  displayOrder: number;
  availableVerifiedQuestions: number;
  availableByDifficulty?: {
    easy: number;
    medium: number;
    hard: number;
  };
}

export interface PublishedSubject {
  id: number;
  name: string;
  code: string;
  availableVerifiedQuestions: number;
  topics: PublishedTopic[];
}

export interface PublishedPathway {
  id: number;
  academicLevel: AcademicLevel;
  grade: GradeValue;
  category: ExamCategory;
  title: string;
  version: string;
  description: string | null;
  subjects: PublishedSubject[];
  config: Omit<ExamConfigValues, 'scopeKey' | 'id' | 'syllabusId'>;
}

export interface CustomExamSummary {
  examName: string;
  academicLevel: AcademicLevel;
  grade: GradeValue;
  category: ExamCategory;
  selectedSubjects: string[];
  selectedTopics: Array<{
    id: number;
    name: string;
    subjectName: string;
    allocatedQuestions: number;
  }>;
  totalQuestions: number;
  availableVerifiedCount: number;
  totalMarks: number;
  calculatedSeconds: number;
  calculatedMinutes: number;
  durationMinutes: number;
  durationOverrideApplied: boolean;
  correctMarks: number;
  incorrectMarks: number;
  unattemptedMarks: number;
  difficultyBreakdown: { easy: number; medium: number; hard: number };
  targetDifficultyDistribution: { easy: number; medium: number; hard: number };
}

export type MonitoringEventType =
  | 'tab_hidden'
  | 'tab_visible'
  | 'window_blur'
  | 'window_focus'
  | 'fullscreen_enter'
  | 'fullscreen_exit'
  | 'copy_attempt'
  | 'paste_attempt';

export interface MonitoringPolicy {
  enabled: boolean;
  warning1Threshold: number;
  warning2Threshold: number;
  flagThreshold: number;
  countTabHidden: boolean;
  countWindowBlur: boolean;
  countFullscreenExit: boolean;
  countCopyAttempt: boolean;
  countPasteAttempt: boolean;
  promptFullscreen: boolean;
  dedupeWindowSeconds: number;
}

export const MONITORING_EVENT_LABELS: Record<MonitoringEventType, string> = {
  tab_hidden: 'Tab / Page Hidden',
  tab_visible: 'Tab / Page Returned',
  window_blur: 'Window Focus Lost',
  window_focus: 'Window Focus Returned',
  fullscreen_enter: 'Entered Fullscreen',
  fullscreen_exit: 'Exited Fullscreen',
  copy_attempt: 'Copy Attempt',
  paste_attempt: 'Paste Attempt',
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
