import type { AcademicLevel, ExamCategory, GradeValue } from '../types';

export type PathwayKey =
  | 'dav-olympiad-6'
  | 'dav-olympiad-9'
  | 'jee-main'
  | 'jee-advanced';

export interface PathwayBlueprintSection {
  subject: string;
  questionCount: number;
}

export interface PathwayExamBlueprint {
  title: string;
  totalQuestions: number;
  durationMinutes: number;
  correctMarks: number;
  incorrectMarks: number;
  unattemptedMarks: number;
  difficultyMix: { easy: number; medium: number; hard: number };
  sections: PathwayBlueprintSection[];
  patternNote: string;
}

export interface PathwayDefinition {
  key: PathwayKey;
  name: string;
  shortName: string;
  targetLearners: string;
  description: string;
  academicLevel: AcademicLevel;
  grades: GradeValue[];
  category: ExamCategory;
  subjects: string[];
  accentColor: string;
  softBg: string;
  borderAccent: string;
  badgeText: string;
  syllabusNote: string;
  iconKey: 'award' | 'trophy' | 'atom' | 'zap';
  examBlueprint: PathwayExamBlueprint;
}

export const EXAM_PATHWAYS: PathwayDefinition[] = [
  {
    key: 'dav-olympiad-6',
    name: 'DAV Olympiad – Grade 6',
    shortName: 'DAV Olympiad G6',
    targetLearners: 'Grade 6 · School Students',
    description:
      'Independent Grade 6 DAV Olympiad preparation with conceptual lessons, valid solving shortcuts, and timed mock simulations.',
    academicLevel: 'school',
    grades: [6],
    category: 'dav_olympiad',
    subjects: [
      'Mathematics',
      'Mental Ability',
      'Physics',
      'Chemistry',
      'Biology',
      'GK and Current Affairs',
    ],
    accentColor: '#2563EB',
    softBg: 'bg-blue-50',
    borderAccent: 'border-blue-200',
    badgeText: 'text-[#2563EB]',
    syllabusNote:
      'Strict Grade 6 DAV Olympiad isolation. Official Jan 2027 syllabus topics and Prajya GK editions appear here once uploaded and published by the administrator.',
    iconKey: 'award',
    examBlueprint: {
      title: 'Full-Syllabus DAV Olympiad – Grade 6 Examination',
      totalQuestions: 30,
      durationMinutes: 45,
      correctMarks: 1,
      incorrectMarks: 0,
      unattemptedMarks: 0,
      difficultyMix: { easy: 35, medium: 50, hard: 15 },
      sections: [
        { subject: 'Mathematics', questionCount: 6 },
        { subject: 'Mental Ability', questionCount: 3 },
        { subject: 'Physics', questionCount: 5 },
        { subject: 'Chemistry', questionCount: 5 },
        { subject: 'Biology', questionCount: 5 },
        { subject: 'GK and Current Affairs', questionCount: 6 },
      ],
      patternNote: 'Complete Grade 6 DAV Olympiad syllabus pattern · 1 mark per question · No negative marking.',
    },
  },
  {
    key: 'dav-olympiad-9',
    name: 'DAV Olympiad – Grade 9',
    shortName: 'DAV Olympiad G9',
    targetLearners: 'Grade 9 · School Students',
    description:
      'Dedicated Grade 9 DAV Olympiad track with separate syllabus, analytical shortcuts, and exam-mode testing.',
    academicLevel: 'school',
    grades: [9],
    category: 'dav_olympiad',
    subjects: [
      'Mathematics',
      'Mental Ability',
      'Physics',
      'Chemistry',
      'Biology',
      'GK and Current Affairs',
    ],
    accentColor: '#7C3AED',
    softBg: 'bg-purple-50',
    borderAccent: 'border-purple-200',
    badgeText: 'text-[#7C3AED]',
    syllabusNote:
      'Strict Grade 9 DAV Olympiad isolation. Never mixes Grade 6 or Intermediate JEE content.',
    iconKey: 'trophy',
    examBlueprint: {
      title: 'Full-Syllabus DAV Olympiad – Grade 9 Examination',
      totalQuestions: 30,
      durationMinutes: 45,
      correctMarks: 1,
      incorrectMarks: 0,
      unattemptedMarks: 0,
      difficultyMix: { easy: 35, medium: 50, hard: 15 },
      sections: [
        { subject: 'Mathematics', questionCount: 6 },
        { subject: 'Mental Ability', questionCount: 3 },
        { subject: 'Physics', questionCount: 5 },
        { subject: 'Chemistry', questionCount: 5 },
        { subject: 'Biology', questionCount: 5 },
        { subject: 'GK and Current Affairs', questionCount: 6 },
      ],
      patternNote: 'Matches official Class IX DAV Olympiad sample papers (D1 & D2) · 1 mark per question · No negative marking.',
    },
  },
  {
    key: 'jee-main',
    name: 'JEE Main – Intermediate',
    shortName: 'JEE Main',
    targetLearners: 'Classes 11 & 12 · Intermediate',
    description:
      'JEE Main preparation across Physics, Chemistry, and Mathematics with conceptual lessons, speed techniques, and CBT mocks.',
    academicLevel: 'intermediate',
    grades: [11, 12],
    category: 'jee_main',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    accentColor: '#0D9488',
    softBg: 'bg-teal-50',
    borderAccent: 'border-teal-200',
    badgeText: 'text-[#0D9488]',
    syllabusNote:
      'Targets Classes 11 and 12 exclusively. Strictly isolated from DAV Olympiad and JEE Advanced.',
    iconKey: 'atom',
    examBlueprint: {
      title: 'Full-Syllabus JEE Main CBT Examination',
      totalQuestions: 75,
      durationMinutes: 180,
      correctMarks: 4,
      incorrectMarks: -1,
      unattemptedMarks: 0,
      difficultyMix: { easy: 30, medium: 50, hard: 20 },
      sections: [
        { subject: 'Physics', questionCount: 25 },
        { subject: 'Chemistry', questionCount: 25 },
        { subject: 'Mathematics', questionCount: 25 },
      ],
      patternNote: 'Complete Classes 11 & 12 JEE Main pattern · +4 for correct, −1 for incorrect.',
    },
  },
  {
    key: 'jee-advanced',
    name: 'JEE Advanced – Intermediate',
    shortName: 'JEE Advanced',
    targetLearners: 'Classes 11 & 12 · Intermediate',
    description:
      'Higher-order, multi-concept JEE Advanced preparation with deep analytical lessons, rigorous shortcuts, and full mock tests.',
    academicLevel: 'intermediate',
    grades: [11, 12],
    category: 'jee_advanced',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    accentColor: '#102A43',
    softBg: 'bg-slate-100',
    borderAccent: 'border-slate-300',
    badgeText: 'text-[#102A43]',
    syllabusNote:
      'Targets Classes 11 and 12 exclusively. Multi-concept analytical problems separated from JEE Main and DAV Olympiad.',
    iconKey: 'zap',
    examBlueprint: {
      title: 'Full-Syllabus JEE Advanced Paper Simulation',
      totalQuestions: 54,
      durationMinutes: 180,
      correctMarks: 4,
      incorrectMarks: -1,
      unattemptedMarks: 0,
      difficultyMix: { easy: 15, medium: 45, hard: 40 },
      sections: [
        { subject: 'Physics', questionCount: 18 },
        { subject: 'Chemistry', questionCount: 18 },
        { subject: 'Mathematics', questionCount: 18 },
      ],
      patternNote: 'Complete Classes 11 & 12 JEE Advanced multi-concept pattern · +4 for correct, −1 for incorrect.',
    },
  },
];

export const PATHWAY_KEYS: PathwayKey[] = EXAM_PATHWAYS.map((p) => p.key);

export function getPathwayByKey(key: string | undefined): PathwayDefinition | null {
  if (!key) return null;
  return EXAM_PATHWAYS.find((p) => p.key === key) ?? null;
}

export function isPathwayKey(value: unknown): value is PathwayKey {
  return typeof value === 'string' && PATHWAY_KEYS.includes(value as PathwayKey);
}
