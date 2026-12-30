import { and, eq, isNull } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chapters,
  examConfigurations,
  questions,
  subjects,
  syllabi,
  syllabusTopics,
} from './schema.ts';

let syllabusInitialized = false;

const PATHWAY_DEFINITIONS = [
  // SCHOOL pathway
  {
    academicLevel: 'school',
    grade: 6,
    category: 'dav_olympiad',
    title: 'Grade 6 — DAV Olympiad 2027',
    version: '2027',
    description: 'Authoritative school pathway syllabus for Grade 6 DAV Olympiad.',
    sourceNote: 'Attach "Syllabus for DAV Olympiad Jan 2027 (10.1.27).pdf" and Prajya Magazine editions (June–November 2026) to add verified topics and GK questions before publishing.',
    isPublished: false,
    defaultSubjects: [
      'Mathematics',
      'Mental Ability',
      'Physics',
      'Chemistry',
      'Biology',
      'GK and Current Affairs',
    ],
  },
  {
    academicLevel: 'school',
    grade: 9,
    category: 'dav_olympiad',
    title: 'Grade 9 — DAV Olympiad 2027',
    version: '2027',
    description: 'Authoritative school pathway syllabus for Grade 9 DAV Olympiad.',
    sourceNote: 'Attach "Syllabus for DAV Olympiad Jan 2027 (10.1.27).pdf" and Prajya Magazine editions (June–November 2026) to add verified topics and GK questions before publishing.',
    isPublished: false,
    defaultSubjects: [
      'Mathematics',
      'Mental Ability',
      'Physics',
      'Chemistry',
      'Biology',
      'GK and Current Affairs',
    ],
  },
  // Legacy Grade 6/9 JEE foundation definitions kept unpublished (JEE is for Intermediate Class 11 & 12; Olympiad is for Grade 6 & 9)
  {
    academicLevel: 'school',
    grade: 6,
    category: 'jee_main',
    title: 'Grade 6 — JEE Main-Style Foundation (Legacy)',
    version: '2027',
    description: 'Legacy Grade 6 foundation syllabus kept unpublished — JEE is assigned to Intermediate (Class 11 & 12).',
    sourceNote: 'Kept unpublished to enforce Olympiad-only pathways for Grade 6 and Grade 9.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'school',
    grade: 6,
    category: 'jee_advanced',
    title: 'Grade 6 — JEE Advanced-Style Foundation (Legacy)',
    version: '2027',
    description: 'Legacy Grade 6 foundation syllabus kept unpublished — JEE is assigned to Intermediate (Class 11 & 12).',
    sourceNote: 'Kept unpublished to enforce Olympiad-only pathways for Grade 6 and Grade 9.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'school',
    grade: 6,
    category: 'olympiad',
    title: 'Grade 6 — Olympiad Practice',
    version: '2027',
    description: 'Existing Grade 6 Olympiad practice syllabus linked to verified bank questions.',
    sourceNote: 'Synced with existing EXAM ARENA practice curriculum.',
    isPublished: true,
    defaultSubjects: ['Mathematics', 'Science', 'Logical Reasoning'],
  },
  {
    academicLevel: 'school',
    grade: 9,
    category: 'jee_main',
    title: 'Grade 9 — JEE Main-Style Foundation (Legacy)',
    version: '2027',
    description: 'Legacy Grade 9 foundation syllabus kept unpublished — JEE is assigned to Intermediate (Class 11 & 12).',
    sourceNote: 'Kept unpublished to enforce Olympiad-only pathways for Grade 6 and Grade 9.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'school',
    grade: 9,
    category: 'jee_advanced',
    title: 'Grade 9 — JEE Advanced-Style Foundation (Legacy)',
    version: '2027',
    description: 'Legacy Grade 9 foundation syllabus kept unpublished — JEE is assigned to Intermediate (Class 11 & 12).',
    sourceNote: 'Kept unpublished to enforce Olympiad-only pathways for Grade 6 and Grade 9.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'school',
    grade: 9,
    category: 'olympiad',
    title: 'Grade 9 — Olympiad Practice',
    version: '2027',
    description: 'Existing Grade 9 Olympiad practice syllabus linked to verified bank questions.',
    sourceNote: 'Synced with existing EXAM ARENA practice curriculum.',
    isPublished: true,
    defaultSubjects: ['Mathematics', 'Science', 'Logical Reasoning'],
  },
  // INTERMEDIATE pathway shells (ready for admin authoring — no fabricated questions)
  {
    academicLevel: 'intermediate',
    grade: 11,
    category: 'jee_main',
    title: 'Class 11 — JEE Main',
    version: '2027',
    description: 'Intermediate pathway syllabus for Class 11 JEE Main preparation.',
    sourceNote: 'Add Class 11 topics and verified questions before publishing to students.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'intermediate',
    grade: 11,
    category: 'jee_advanced',
    title: 'Class 11 — JEE Advanced',
    version: '2027',
    description: 'Intermediate pathway syllabus for Class 11 JEE Advanced preparation.',
    sourceNote: 'Add Class 11 topics and verified questions before publishing to students.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'intermediate',
    grade: 12,
    category: 'jee_main',
    title: 'Class 12 — JEE Main',
    version: '2027',
    description: 'Intermediate pathway syllabus for Class 12 JEE Main preparation.',
    sourceNote: 'Add Class 12 topics and verified questions before publishing to students.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    academicLevel: 'intermediate',
    grade: 12,
    category: 'jee_advanced',
    title: 'Class 12 — JEE Advanced',
    version: '2027',
    description: 'Intermediate pathway syllabus for Class 12 JEE Advanced preparation.',
    sourceNote: 'Add Class 12 topics and verified questions before publishing to students.',
    isPublished: false,
    defaultSubjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
];

export async function ensureSyllabusInitialized(): Promise<void> {
  if (syllabusInitialized) return;

  // 1. Default global exam configuration
  await db
    .insert(examConfigurations)
    .values({
      scopeKey: 'default',
      defaultTimePerQuestionSeconds: 90,
      subjectTimeAllocations: {
        Physics: 120,
        Chemistry: 90,
        Mathematics: 150,
        Science: 90,
        'Logical Reasoning': 90,
      },
      questionTypeTimeAllocations: {
        single_choice: 90,
        multiple_choice: 150,
        numerical: 180,
      },
      defaultQuestionCount: 6,
      minQuestionCount: 1,
      maxQuestionCount: 50,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -1,
      defaultUnattemptedMarks: 0,
      durationOverrideMinutes: null,
      difficultyDistribution: { easy: 30, medium: 50, hard: 20 },
    })
    .onConflictDoNothing({ target: examConfigurations.scopeKey });

  // 2. Ensure subjects exist for DAV Olympiad & Intermediate pathways (no fake questions!)
  for (const def of PATHWAY_DEFINITIONS) {
    const [existingSyllabus] = await db
      .select()
      .from(syllabi)
      .where(
        and(
          eq(syllabi.academicLevel, def.academicLevel),
          eq(syllabi.grade, def.grade),
          eq(syllabi.category, def.category)
        )
      )
      .limit(1);

    let syllabusRow = existingSyllabus;
    if (!syllabusRow) {
      const [inserted] = await db
        .insert(syllabi)
        .values({
          academicLevel: def.academicLevel,
          grade: def.grade,
          category: def.category,
          title: def.title,
          version: def.version,
          description: def.description,
          sourceNote: def.sourceNote,
          isPublished: def.isPublished,
        })
        .onConflictDoNothing()
        .returning();
      syllabusRow = inserted;
    }

    if (!syllabusRow) continue;

    // Ensure subjects exist for this grade+category
    for (let i = 0; i < def.defaultSubjects.length; i++) {
      const subName = def.defaultSubjects[i];
      const codePrefix =
        def.academicLevel === 'intermediate'
          ? `C${def.grade}`
          : `G${def.grade}`;
      const catCode =
        def.category === 'dav_olympiad'
          ? 'DAV'
          : def.category === 'jee_main'
            ? 'JM'
            : def.category === 'jee_advanced'
              ? 'JA'
              : 'OLY';
      const subShort = subName.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
      const code = `${codePrefix}-${catCode}-${subShort}`;

      const [existingSub] = await db
        .select()
        .from(subjects)
        .where(
          and(
            eq(subjects.grade, def.grade),
            eq(subjects.category, def.category),
            eq(subjects.name, subName)
          )
        )
        .limit(1);

      if (!existingSub) {
        await db
          .insert(subjects)
          .values({
            code,
            name: subName,
            category: def.category,
            grade: def.grade,
            description: `${subName} for ${def.title}`,
            displayOrder: i + 1,
          })
          .onConflictDoNothing({ target: subjects.code });
      }
    }

    // For existing published practice pathways ONLY (never fabricating DAV Olympiad 2027 topics!),
    // sync existing chapters/questions into syllabus_topics if this syllabus has zero topics yet.
    if (def.isPublished) {
      const existingTopics = await db
        .select({ id: syllabusTopics.id })
        .from(syllabusTopics)
        .where(eq(syllabusTopics.syllabusId, syllabusRow.id))
        .limit(1);

      if (existingTopics.length === 0) {
        const subRows = await db
          .select()
          .from(subjects)
          .where(and(eq(subjects.grade, def.grade), eq(subjects.category, def.category)));

        for (const sub of subRows) {
          const chRows = await db
            .select()
            .from(chapters)
            .where(eq(chapters.subjectId, sub.id))
            .orderBy(chapters.displayOrder);

          const chMap = new Map(chRows.map((c) => [c.id, c]));
          const createdTopicByName = new Map<string, number>();

          for (let i = 0; i < chRows.length; i++) {
            const ch = chRows[i];
            const [t] = await db
              .insert(syllabusTopics)
              .values({
                syllabusId: syllabusRow.id,
                subjectId: sub.id,
                chapterId: ch.id,
                name: ch.name,
                description: ch.description || '',
                displayOrder: i + 1,
                isActive: true,
                isPublished: true,
              })
              .returning();
            createdTopicByName.set(ch.name.toLowerCase(), t.id);
          }

          // Link existing questions for this subject that have topicId = null
          const qRows = await db
            .select()
            .from(questions)
            .where(and(eq(questions.subjectId, sub.id), isNull(questions.topicId)));

          for (const q of qRows) {
            let targetTopicId: number | undefined;
            if (q.chapterId && chMap.has(q.chapterId)) {
              targetTopicId = createdTopicByName.get(chMap.get(q.chapterId)!.name.toLowerCase());
            }
            if (!targetTopicId && q.topic) {
              targetTopicId = createdTopicByName.get(q.topic.toLowerCase());
            }
            if (!targetTopicId && q.topic?.trim()) {
              const [customT] = await db
                .insert(syllabusTopics)
                .values({
                  syllabusId: syllabusRow.id,
                  subjectId: sub.id,
                  chapterId: q.chapterId,
                  name: q.topic.trim(),
                  displayOrder: 99,
                  isActive: true,
                  isPublished: true,
                })
                .returning();
              targetTopicId = customT.id;
              createdTopicByName.set(q.topic.trim().toLowerCase(), customT.id);
            }
            if (targetTopicId) {
              await db
                .update(questions)
                .set({ topicId: targetTopicId })
                .where(eq(questions.id, q.id));
            }
          }
        }
      }
    }
  }

  syllabusInitialized = true;
}
