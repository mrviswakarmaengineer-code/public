import { Router } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  attempts,
  chapters,
  examConfigurations,
  examQuestions,
  examSections,
  exams,
  questions,
  subjects,
  syllabi,
  syllabusTopics,
} from '../../db/schema.ts';
import { ensureCurriculumSeeded } from '../../db/curriculumSeed.ts';
import { ensureSyllabusInitialized } from '../../db/syllabusSeed.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../../middleware/auth.ts';

export const adminSyllabusRouter = Router();
export const studentSyllabusRouter = Router();

// Strictly protect all admin syllabus & exam configuration routes
adminSyllabusRouter.use(requireAuth, requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const topicSchema = z.object({
  subjectId: z.number().int().positive(),
  chapterId: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional(),
  timePerQuestionSeconds: z.number().int().min(10).max(1200).nullable().optional(),
  displayOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().default(true),
  isPublished: z.boolean().default(false),
});

const publishSyllabusSchema = z.object({
  isPublished: z.boolean(),
  title: z.string().trim().min(2).max(200).optional(),
  version: z.string().trim().min(1).max(40).optional(),
  description: z.string().max(1000).optional(),
  sourceNote: z.string().max(1000).optional(),
});

const examConfigSchema = z
  .object({
    syllabusId: z.number().int().positive().nullable().optional(),
    defaultTimePerQuestionSeconds: z.number().int().min(10).max(1200),
    subjectTimeAllocations: z.record(z.string().min(1).max(80), z.number().int().min(10).max(1200)),
    questionTypeTimeAllocations: z.object({
      single_choice: z.number().int().min(10).max(1200),
      multiple_choice: z.number().int().min(10).max(1200),
      numerical: z.number().int().min(10).max(1200),
    }),
    defaultQuestionCount: z.number().int().min(1).max(200),
    minQuestionCount: z.number().int().min(1).max(200),
    maxQuestionCount: z.number().int().min(1).max(200),
    defaultCorrectMarks: z.number().min(0).max(100),
    defaultIncorrectMarks: z.number().min(-100).max(0),
    defaultUnattemptedMarks: z.number().min(-100).max(100),
    durationOverrideMinutes: z.number().int().min(1).max(360).nullable(),
    difficultyDistribution: z.object({
      easy: z.number().int().min(0).max(100),
      medium: z.number().int().min(0).max(100),
      hard: z.number().int().min(0).max(100),
    }),
  })
  .refine((d) => d.minQuestionCount <= d.maxQuestionCount, {
    message: 'Minimum questions cannot exceed maximum questions.',
  })
  .refine(
    (d) =>
      d.defaultQuestionCount >= d.minQuestionCount && d.defaultQuestionCount <= d.maxQuestionCount,
    { message: 'Default question count must be between minimum and maximum questions.' }
  )
  .refine(
    (d) =>
      d.difficultyDistribution.easy +
        d.difficultyDistribution.medium +
        d.difficultyDistribution.hard ===
      100,
    { message: 'Difficulty distribution percentages must sum to 100%.' }
  );

const customExamSelectionSchema = z.object({
  academicLevel: z.enum(['school', 'intermediate']),
  grade: z.union([z.literal(6), z.literal(9), z.literal(11), z.literal(12)]),
  category: z.enum(['dav_olympiad', 'olympiad', 'jee_main', 'jee_advanced']),
  subjectIds: z.array(z.number().int().positive()).min(1).max(10),
  topicIds: z.array(z.number().int().positive()).min(1).max(100),
  difficulty: z.enum(['mixed', 'easy', 'medium', 'hard']).optional().default('mixed'),
  questionCount: z.number().int().min(1).max(200),
  examName: z.string().trim().min(2).max(180).optional(),
});

const CATEGORY_DISPLAY: Record<string, string> = {
  dav_olympiad: 'DAV Olympiad',
  olympiad: 'Olympiad Practice',
  jee_main: 'JEE Main-Style',
  jee_advanced: 'JEE Advanced-Style',
};

function scopeKeyFor(academicLevel: string, grade: number, category: string): string {
  return `${academicLevel}:${grade}:${category}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

async function resolveExamConfig(academicLevel: string, grade: number, category: string) {
  const key = scopeKeyFor(academicLevel, grade, category);
  const rows = await db
    .select()
    .from(examConfigurations)
    .where(inArray(examConfigurations.scopeKey, [key, 'default']));

  const specific = rows.find((r) => r.scopeKey === key);
  const fallback = rows.find((r) => r.scopeKey === 'default');
  if (specific) return specific;
  if (fallback) return fallback;

  // Hard fallback if default row somehow missing
  return {
    id: 0,
    scopeKey: 'default',
    syllabusId: null,
    defaultTimePerQuestionSeconds: 90,
    subjectTimeAllocations: {
      Physics: 120,
      Chemistry: 90,
      Mathematics: 150,
      Science: 90,
      'Logical Reasoning': 90,
    } as Record<string, number>,
    questionTypeTimeAllocations: {
      single_choice: 90,
      multiple_choice: 150,
      numerical: 180,
    } as Record<string, number>,
    defaultQuestionCount: 6,
    minQuestionCount: 1,
    maxQuestionCount: 50,
    defaultCorrectMarks: 4,
    defaultIncorrectMarks: -1,
    defaultUnattemptedMarks: 0,
    durationOverrideMinutes: null as number | null,
    difficultyDistribution: { easy: 30, medium: 50, hard: 20 },
    updatedBy: null,
    updatedAt: new Date(),
  };
}

interface PoolQuestion {
  id: number;
  subjectId: number;
  subjectName: string;
  topicId: number;
  topicName: string;
  topicTimeSeconds: number | null;
  questionType: string;
  difficulty: string;
  defaultCorrectMarks: number;
  defaultIncorrectMarks: number;
  defaultUnattemptedMarks: number;
}

/**
 * Select questions randomly without duplicates, aiming to match the configured
 * difficulty distribution and balance evenly across selected topics.
 */
function selectBalancedQuestions(
  pool: PoolQuestion[],
  count: number,
  distribution: { easy: number; medium: number; hard: number }
): PoolQuestion[] {
  const selectedIds = new Set<number>();
  const picked: PoolQuestion[] = [];

  const targetCounts: Record<'easy' | 'medium' | 'hard', number> = {
    easy: Math.round((count * distribution.easy) / 100),
    medium: Math.round((count * distribution.medium) / 100),
    hard: Math.round((count * distribution.hard) / 100),
  };

  // Adjust rounding drift on the largest weight bucket
  const sumTargets = targetCounts.easy + targetCounts.medium + targetCounts.hard;
  if (sumTargets !== count) {
    const largest: 'easy' | 'medium' | 'hard' =
      distribution.medium >= distribution.easy && distribution.medium >= distribution.hard
        ? 'medium'
        : distribution.easy >= distribution.hard
          ? 'easy'
          : 'hard';
    targetCounts[largest] = Math.max(0, targetCounts[largest] + (count - sumTargets));
  }

  // Round-robin pick within a candidate list grouped by topicId
  const pickRoundRobin = (candidates: PoolQuestion[], needed: number) => {
    if (needed <= 0) return;
    const byTopic = new Map<number, PoolQuestion[]>();
    for (const q of shuffle(candidates)) {
      if (selectedIds.has(q.id)) continue;
      const list = byTopic.get(q.topicId) ?? [];
      list.push(q);
      byTopic.set(q.topicId, list);
    }
    const topicQueues = shuffle(Array.from(byTopic.values()));
    let added = 0;
    let progress = true;
    while (added < needed && progress) {
      progress = false;
      for (const queue of topicQueues) {
        if (added >= needed) break;
        const next = queue.shift();
        if (next && !selectedIds.has(next.id)) {
          selectedIds.add(next.id);
          picked.push(next);
          added += 1;
          progress = true;
        }
      }
    }
  };

  // First pass: satisfy difficulty targets balanced across topics
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const diffPool = pool.filter((q) => q.difficulty === diff && !selectedIds.has(q.id));
    pickRoundRobin(diffPool, Math.min(targetCounts[diff], count - picked.length));
  }

  // Second pass: if any difficulty bucket ran short, top up from remaining pool balanced across topics
  if (picked.length < count) {
    const remaining = pool.filter((q) => !selectedIds.has(q.id));
    pickRoundRobin(remaining, count - picked.length);
  }

  return shuffle(picked);
}

function calculateQuestionTimeSeconds(
  q: PoolQuestion,
  config: Awaited<ReturnType<typeof resolveExamConfig>>
): { seconds: number; source: 'topic' | 'subject' | 'question_type' | 'default' } {
  if (q.topicTimeSeconds && q.topicTimeSeconds > 0) {
    return { seconds: q.topicTimeSeconds, source: 'topic' };
  }
  const subTime = config.subjectTimeAllocations?.[q.subjectName];
  if (subTime && subTime > 0) {
    return { seconds: subTime, source: 'subject' };
  }
  const qtTime = config.questionTypeTimeAllocations?.[q.questionType];
  if (qtTime && qtTime > 0) {
    return { seconds: qtTime, source: 'question_type' };
  }
  return { seconds: config.defaultTimePerQuestionSeconds || 90, source: 'default' };
}

// ============================
// ADMIN SYLLABUS ROUTES
// ============================

adminSyllabusRouter.get('/syllabus', async (_req, res) => {
  try {
    await ensureCurriculumSeeded();
    await ensureSyllabusInitialized();

    const rows = await db
      .select()
      .from(syllabi)
      .orderBy(asc(syllabi.academicLevel), asc(syllabi.grade), asc(syllabi.category));

    const topicRows = await db
      .select({
        id: syllabusTopics.id,
        syllabusId: syllabusTopics.syllabusId,
        isActive: syllabusTopics.isActive,
        isPublished: syllabusTopics.isPublished,
      })
      .from(syllabusTopics);

    const qCountRows = await db
      .select({
        topicId: questions.topicId,
        verifiedCount: sql<number>`count(*) filter (where ${questions.verificationStatus} = 'verified')::int`,
        totalCount: sql<number>`count(*)::int`,
      })
      .from(questions)
      .groupBy(questions.topicId);

    const qByTopic = new Map(qCountRows.map((r) => [r.topicId, r]));

    const topicsBySyllabus = new Map<number, typeof topicRows>();
    for (const t of topicRows) {
      const list = topicsBySyllabus.get(t.syllabusId) ?? [];
      list.push(t);
      topicsBySyllabus.set(t.syllabusId, list);
    }

    const enriched = rows.map((s) => {
      const tList = topicsBySyllabus.get(s.id) ?? [];
      let verifiedQuestions = 0;
      let totalLinkedQuestions = 0;
      for (const t of tList) {
        const c = qByTopic.get(t.id);
        if (c) {
          verifiedQuestions += c.verifiedCount;
          totalLinkedQuestions += c.totalCount;
        }
      }
      return {
        ...s,
        topicCount: tList.length,
        activeTopicCount: tList.filter((t) => t.isActive).length,
        publishedTopicCount: tList.filter((t) => t.isActive && t.isPublished).length,
        verifiedQuestions,
        totalLinkedQuestions,
      };
    });

    res.json({ syllabi: enriched });
  } catch (error) {
    console.error('Failed to list syllabi:', error);
    res.status(500).json({ error: 'Unable to load syllabi.' });
  }
});

adminSyllabusRouter.get('/syllabus/:syllabusId', async (req, res) => {
  try {
    await ensureCurriculumSeeded();
    await ensureSyllabusInitialized();
    const syllabusId = Number(req.params['syllabusId']);
    if (!Number.isInteger(syllabusId) || syllabusId <= 0) {
      res.status(400).json({ error: 'Invalid syllabus ID.' });
      return;
    }

    const [syllabus] = await db
      .select()
      .from(syllabi)
      .where(eq(syllabi.id, syllabusId))
      .limit(1);

    if (!syllabus) {
      res.status(404).json({ error: 'Syllabus not found.' });
      return;
    }

    const subRows = await db
      .select()
      .from(subjects)
      .where(and(eq(subjects.grade, syllabus.grade), eq(subjects.category, syllabus.category)))
      .orderBy(asc(subjects.displayOrder));

    const subIds = subRows.map((s) => s.id);
    const chRows =
      subIds.length > 0
        ? await db
            .select()
            .from(chapters)
            .where(inArray(chapters.subjectId, subIds))
            .orderBy(asc(chapters.displayOrder))
        : [];

    const topicRows = await db
      .select()
      .from(syllabusTopics)
      .where(eq(syllabusTopics.syllabusId, syllabusId))
      .orderBy(asc(syllabusTopics.subjectId), asc(syllabusTopics.displayOrder), asc(syllabusTopics.name));

    const qCountRows = await db
      .select({
        topicId: questions.topicId,
        verifiedCount: sql<number>`count(*) filter (where ${questions.verificationStatus} = 'verified')::int`,
        totalCount: sql<number>`count(*)::int`,
      })
      .from(questions)
      .groupBy(questions.topicId);

    const qCountMap = new Map(qCountRows.map((r) => [r.topicId, r]));

    // Unassigned or same-grade/category questions count for quick linking in UI
    const candidateQuestions = await db
      .select({
        id: questions.id,
        subjectId: questions.subjectId,
        grade: questions.grade,
        category: questions.category,
        topicId: questions.topicId,
        topic: questions.topic,
        difficulty: questions.difficulty,
        questionType: questions.questionType,
        verificationStatus: questions.verificationStatus,
        prompt: questions.prompt,
      })
      .from(questions)
      .where(and(eq(questions.grade, syllabus.grade)))
      .orderBy(asc(questions.id));

    const config = await resolveExamConfig(syllabus.academicLevel, syllabus.grade, syllabus.category);

    res.json({
      syllabus,
      subjects: subRows.map((s) => ({
        ...s,
        chapters: chRows.filter((c) => c.subjectId === s.id),
      })),
      topics: topicRows.map((t) => ({
        ...t,
        verifiedQuestionCount: qCountMap.get(t.id)?.verifiedCount ?? 0,
        totalQuestionCount: qCountMap.get(t.id)?.totalCount ?? 0,
      })),
      candidateQuestions,
      examConfig: config,
    });
  } catch (error) {
    console.error('Failed to load syllabus detail:', error);
    res.status(500).json({ error: 'Unable to load syllabus details.' });
  }
});

adminSyllabusRouter.patch('/syllabus/:syllabusId/publish', async (req, res) => {
  try {
    const syllabusId = Number(req.params['syllabusId']);
    const parsed = publishSyllabusSchema.safeParse(req.body);
    if (!Number.isInteger(syllabusId) || syllabusId <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid syllabus update payload.' });
      return;
    }

    const d = parsed.data;
    const [updated] = await db
      .update(syllabi)
      .set({
        isPublished: d.isPublished,
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.version !== undefined ? { version: d.version } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.sourceNote !== undefined ? { sourceNote: d.sourceNote } : {}),
        updatedAt: new Date(),
      })
      .where(eq(syllabi.id, syllabusId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Syllabus not found.' });
      return;
    }

    res.json({ syllabus: updated });
  } catch (error) {
    console.error('Syllabus publish toggle failed:', error);
    res.status(500).json({ error: 'Unable to update syllabus publication status.' });
  }
});

adminSyllabusRouter.post('/syllabus/:syllabusId/topics', async (req, res) => {
  try {
    const syllabusId = Number(req.params['syllabusId']);
    const parsed = topicSchema.safeParse(req.body);
    if (!Number.isInteger(syllabusId) || syllabusId <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid topic details.', details: parsed.error?.flatten() });
      return;
    }

    const [syllabus] = await db
      .select()
      .from(syllabi)
      .where(eq(syllabi.id, syllabusId))
      .limit(1);
    if (!syllabus) {
      res.status(404).json({ error: 'Syllabus not found.' });
      return;
    }

    const [subjectRow] = await db
      .select()
      .from(subjects)
      .where(eq(subjects.id, parsed.data.subjectId))
      .limit(1);
    if (
      !subjectRow ||
      subjectRow.grade !== syllabus.grade ||
      subjectRow.category !== syllabus.category
    ) {
      res.status(400).json({ error: 'Selected subject does not belong to this syllabus pathway.' });
      return;
    }

    const [created] = await db
      .insert(syllabusTopics)
      .values({
        syllabusId,
        subjectId: parsed.data.subjectId,
        chapterId: parsed.data.chapterId ?? null,
        name: parsed.data.name,
        description: parsed.data.description ?? '',
        timePerQuestionSeconds: parsed.data.timePerQuestionSeconds ?? null,
        displayOrder: parsed.data.displayOrder ?? 0,
        isActive: parsed.data.isActive,
        isPublished: parsed.data.isPublished,
      })
      .returning();

    res.status(201).json({ topic: created });
  } catch (error) {
    console.error('Create syllabus topic failed:', error);
    res.status(500).json({ error: 'Unable to create topic.' });
  }
});

adminSyllabusRouter.post(
  '/syllabus/:syllabusId/topics/import',
  upload.single('file'),
  async (req, res) => {
    try {
      const syllabusId = Number(req.params['syllabusId']);
      if (!Number.isInteger(syllabusId) || syllabusId <= 0) {
        res.status(400).json({ error: 'Invalid syllabus ID.' });
        return;
      }

      const [syllabus] = await db
        .select()
        .from(syllabi)
        .where(eq(syllabi.id, syllabusId))
        .limit(1);
      if (!syllabus) {
        res.status(404).json({ error: 'Syllabus not found.' });
        return;
      }

      const subRows = await db
        .select()
        .from(subjects)
        .where(and(eq(subjects.grade, syllabus.grade), eq(subjects.category, syllabus.category)));

      let rawItems: Array<{
        subject: string;
        topic: string;
        description?: string;
        timePerQuestionSeconds?: number | null;
      }> = [];

      if (req.file) {
        const ext = (req.file.originalname || '').toLowerCase().split('.').pop() || '';
        if (!['csv', 'xlsx', 'xls', 'json'].includes(ext)) {
          res.status(400).json({ error: 'Upload a CSV, XLSX, XLS, or JSON syllabus file.' });
          return;
        }
        if (ext === 'json') {
          const parsedJson = JSON.parse(req.file.buffer.toString('utf8'));
          const arr = Array.isArray(parsedJson) ? parsedJson : parsedJson.topics || [];
          rawItems = arr.map((r: Record<string, unknown>) => ({
            subject: String(r['subject'] ?? r['Subject'] ?? '').trim(),
            topic: String(r['topic'] ?? r['Topic'] ?? r['name'] ?? r['Name'] ?? '').trim(),
            description: String(r['description'] ?? r['Description'] ?? '').trim(),
            timePerQuestionSeconds: Number(r['timePerQuestionSeconds'] ?? r['time_per_question_seconds']) || null,
          }));
        } else {
          const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
          rawItems = rows.map((r) => ({
            subject: String(r['subject'] ?? r['Subject'] ?? '').trim(),
            topic: String(r['topic'] ?? r['Topic'] ?? r['name'] ?? r['Name'] ?? '').trim(),
            description: String(r['description'] ?? r['Description'] ?? '').trim(),
            timePerQuestionSeconds: Number(r['timePerQuestionSeconds'] ?? r['time_per_question_seconds']) || null,
          }));
        }
      } else if (Array.isArray(req.body?.topics)) {
        rawItems = req.body.topics.map((r: Record<string, unknown>) => ({
          subject: String(r['subject'] ?? '').trim(),
          topic: String(r['topic'] ?? r['name'] ?? '').trim(),
          description: String(r['description'] ?? '').trim(),
          timePerQuestionSeconds: Number(r['timePerQuestionSeconds']) || null,
        }));
      } else {
        res.status(400).json({ error: 'No syllabus file or topics array provided.' });
        return;
      }

      const validItems = rawItems.filter((i) => i.topic.length > 0 && i.subject.length > 0);
      if (validItems.length === 0) {
        res.status(400).json({
          error: 'No valid rows found. Ensure columns include "subject" and "topic".',
        });
        return;
      }

      let createdSubjects = 0;
      let createdTopics = 0;
      const skippedDuplicates: string[] = [];

      const existingTopics = await db
        .select()
        .from(syllabusTopics)
        .where(eq(syllabusTopics.syllabusId, syllabusId));

      const existingKeySet = new Set(
        existingTopics.map((t) => `${t.subjectId}::${t.name.toLowerCase()}`)
      );

      for (let i = 0; i < validItems.length; i++) {
        const item = validItems[i];
        let matchedSub = subRows.find(
          (s) => s.name.toLowerCase() === item.subject.toLowerCase()
        );
        if (!matchedSub) {
          // Preserve exact subject classification from uploaded syllabus
          const codePrefix = syllabus.academicLevel === 'intermediate' ? `C${syllabus.grade}` : `G${syllabus.grade}`;
          const catShort = syllabus.category.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase();
          const subShort = item.subject.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'SUB';
          const code = `${codePrefix}-${catShort}-${subShort}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          const [insertedSub] = await db
            .insert(subjects)
            .values({
              code,
              name: item.subject,
              category: syllabus.category,
              grade: syllabus.grade,
              description: `${item.subject} for ${syllabus.title}`,
              displayOrder: subRows.length + 1,
            })
            .returning();
          subRows.push(insertedSub);
          matchedSub = insertedSub;
          createdSubjects += 1;
        }

        const key = `${matchedSub.id}::${item.topic.toLowerCase()}`;
        if (existingKeySet.has(key)) {
          skippedDuplicates.push(`${item.subject}: ${item.topic}`);
          continue;
        }

        await db.insert(syllabusTopics).values({
          syllabusId,
          subjectId: matchedSub.id,
          name: item.topic,
          description: item.description ?? '',
          timePerQuestionSeconds:
            item.timePerQuestionSeconds && item.timePerQuestionSeconds >= 10
              ? Math.min(1200, Math.round(item.timePerQuestionSeconds))
              : null,
          displayOrder: existingTopics.length + i + 1,
          isActive: true,
          isPublished: false, // Require explicit admin publish after review
        });
        existingKeySet.add(key);
        createdTopics += 1;
      }

      res.status(201).json({
        createdTopics,
        createdSubjects,
        skippedDuplicates,
        message: `Imported ${createdTopics} topic(s) as Draft. Review and publish when ready.`,
      });
    } catch (error) {
      console.error('Syllabus import failed:', error);
      res.status(500).json({ error: 'Unable to import syllabus topics.' });
    }
  }
);

adminSyllabusRouter.put('/syllabus/topics/:topicId', async (req, res) => {
  try {
    const topicId = Number(req.params['topicId']);
    const parsed = topicSchema.partial().safeParse(req.body);
    if (!Number.isInteger(topicId) || topicId <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid topic update payload.' });
      return;
    }

    const d = parsed.data;
    const [updated] = await db
      .update(syllabusTopics)
      .set({
        ...(d.subjectId !== undefined ? { subjectId: d.subjectId } : {}),
        ...(d.chapterId !== undefined ? { chapterId: d.chapterId } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.timePerQuestionSeconds !== undefined
          ? { timePerQuestionSeconds: d.timePerQuestionSeconds }
          : {}),
        ...(d.displayOrder !== undefined ? { displayOrder: d.displayOrder } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        ...(d.isPublished !== undefined ? { isPublished: d.isPublished } : {}),
        updatedAt: new Date(),
      })
      .where(eq(syllabusTopics.id, topicId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }

    res.json({ topic: updated });
  } catch (error) {
    console.error('Update topic failed:', error);
    res.status(500).json({ error: 'Unable to update topic.' });
  }
});

adminSyllabusRouter.delete('/syllabus/topics/:topicId', async (req, res) => {
  try {
    const topicId = Number(req.params['topicId']);
    if (!Number.isInteger(topicId) || topicId <= 0) {
      res.status(400).json({ error: 'Invalid topic ID.' });
      return;
    }

    const [linked] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(questions)
      .where(eq(questions.topicId, topicId));

    if ((linked?.count ?? 0) > 0) {
      res.status(409).json({
        error: `Cannot delete topic because ${linked.count} question(s) are assigned to it. Deactivate the topic or reassign those questions first.`,
        linkedQuestions: linked.count,
      });
      return;
    }

    const [deleted] = await db
      .delete(syllabusTopics)
      .where(eq(syllabusTopics.id, topicId))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }

    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete topic failed:', error);
    res.status(500).json({ error: 'Unable to delete topic.' });
  }
});

adminSyllabusRouter.post('/syllabus/topics/:topicId/assign-questions', async (req, res) => {
  try {
    const topicId = Number(req.params['topicId']);
    const schema = z.object({
      questionIds: z.array(z.number().int().positive()).max(200),
      unassignOthers: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(topicId) || topicId <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid question assignment payload.' });
      return;
    }

    const [topic] = await db
      .select()
      .from(syllabusTopics)
      .where(eq(syllabusTopics.id, topicId))
      .limit(1);
    if (!topic) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }

    await db.transaction(async (tx) => {
      if (parsed.data.unassignOthers) {
        await tx
          .update(questions)
          .set({ topicId: null, updatedAt: new Date() })
          .where(eq(questions.topicId, topicId));
      }
      if (parsed.data.questionIds.length > 0) {
        await tx
          .update(questions)
          .set({ topicId: topic.id, topic: topic.name, updatedAt: new Date() })
          .where(inArray(questions.id, parsed.data.questionIds));
      }
    });

    res.json({ assignedCount: parsed.data.questionIds.length, topicId });
  } catch (error) {
    console.error('Assign questions failed:', error);
    res.status(500).json({ error: 'Unable to assign questions to topic.' });
  }
});

// ============================
// ADMIN EXAM CONFIG ROUTES
// ============================

adminSyllabusRouter.get('/exam-config', async (_req, res) => {
  try {
    await ensureSyllabusInitialized();
    const configs = await db
      .select()
      .from(examConfigurations)
      .orderBy(asc(examConfigurations.scopeKey));
    res.json({ configs });
  } catch (error) {
    console.error('Failed to load exam configs:', error);
    res.status(500).json({ error: 'Unable to load examination configurations.' });
  }
});

adminSyllabusRouter.put('/exam-config/:scopeKey', async (req: AuthRequest, res) => {
  try {
    const scopeKey = String(req.params['scopeKey']).trim();
    if (!/^(default|(school|intermediate):(6|9|11|12):(dav_olympiad|olympiad|jee_main|jee_advanced))$/.test(scopeKey)) {
      res.status(400).json({ error: 'Invalid configuration scope key.' });
      return;
    }

    const parsed = examConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid examination settings.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const d = parsed.data;
    const [saved] = await db
      .insert(examConfigurations)
      .values({
        scopeKey,
        syllabusId: d.syllabusId ?? null,
        defaultTimePerQuestionSeconds: d.defaultTimePerQuestionSeconds,
        subjectTimeAllocations: d.subjectTimeAllocations,
        questionTypeTimeAllocations: d.questionTypeTimeAllocations,
        defaultQuestionCount: d.defaultQuestionCount,
        minQuestionCount: d.minQuestionCount,
        maxQuestionCount: d.maxQuestionCount,
        defaultCorrectMarks: d.defaultCorrectMarks,
        defaultIncorrectMarks: d.defaultIncorrectMarks,
        defaultUnattemptedMarks: d.defaultUnattemptedMarks,
        durationOverrideMinutes: d.durationOverrideMinutes,
        difficultyDistribution: d.difficultyDistribution,
        updatedBy: req.profile!.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: examConfigurations.scopeKey,
        set: {
          syllabusId: d.syllabusId ?? null,
          defaultTimePerQuestionSeconds: d.defaultTimePerQuestionSeconds,
          subjectTimeAllocations: d.subjectTimeAllocations,
          questionTypeTimeAllocations: d.questionTypeTimeAllocations,
          defaultQuestionCount: d.defaultQuestionCount,
          minQuestionCount: d.minQuestionCount,
          maxQuestionCount: d.maxQuestionCount,
          defaultCorrectMarks: d.defaultCorrectMarks,
          defaultIncorrectMarks: d.defaultIncorrectMarks,
          defaultUnattemptedMarks: d.defaultUnattemptedMarks,
          durationOverrideMinutes: d.durationOverrideMinutes,
          difficultyDistribution: d.difficultyDistribution,
          updatedBy: req.profile!.id,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ config: saved });
  } catch (error) {
    console.error('Save exam config failed:', error);
    res.status(500).json({ error: 'Unable to save examination settings.' });
  }
});

// ============================
// STUDENT PUBLISHED SYLLABUS & CUSTOM EXAM ROUTES
// ============================

studentSyllabusRouter.get('/published', async (_req, res) => {
  try {
    await ensureCurriculumSeeded();
    await ensureSyllabusInitialized();

    const rawPublishedSyllabi = await db
      .select({
        id: syllabi.id,
        academicLevel: syllabi.academicLevel,
        grade: syllabi.grade,
        category: syllabi.category,
        title: syllabi.title,
        version: syllabi.version,
        description: syllabi.description,
      })
      .from(syllabi)
      .where(eq(syllabi.isPublished, true))
      .orderBy(asc(syllabi.academicLevel), asc(syllabi.grade), asc(syllabi.category));

    // Enforce domain rule: Olympiad is for Grade 6 & 9 (school); JEE is for Class 11 & 12 (intermediate)
    const publishedSyllabi = rawPublishedSyllabi.filter((s) => {
      if (s.academicLevel === 'school') {
        return (s.grade === 6 || s.grade === 9) && (s.category === 'olympiad' || s.category === 'dav_olympiad');
      }
      if (s.academicLevel === 'intermediate') {
        return (s.grade === 11 || s.grade === 12) && (s.category === 'jee_main' || s.category === 'jee_advanced');
      }
      return false;
    });

    if (publishedSyllabi.length === 0) {
      res.json({ pathways: [] });
      return;
    }

    const sIds = publishedSyllabi.map((s) => s.id);
    const activeTopics = await db
      .select({
        id: syllabusTopics.id,
        syllabusId: syllabusTopics.syllabusId,
        subjectId: syllabusTopics.subjectId,
        chapterId: syllabusTopics.chapterId,
        name: syllabusTopics.name,
        description: syllabusTopics.description,
        timePerQuestionSeconds: syllabusTopics.timePerQuestionSeconds,
        displayOrder: syllabusTopics.displayOrder,
      })
      .from(syllabusTopics)
      .where(
        and(
          inArray(syllabusTopics.syllabusId, sIds),
          eq(syllabusTopics.isActive, true),
          eq(syllabusTopics.isPublished, true)
        )
      )
      .orderBy(asc(syllabusTopics.displayOrder), asc(syllabusTopics.name));

    const allSubjects = await db.select().from(subjects).orderBy(asc(subjects.displayOrder));

    // Only count VERIFIED questions assigned to published active topics (with difficulty breakdown)
    const verifiedCounts = await db
      .select({
        topicId: questions.topicId,
        difficulty: questions.difficulty,
        count: sql<number>`count(*)::int`,
      })
      .from(questions)
      .where(eq(questions.verificationStatus, 'verified'))
      .groupBy(questions.topicId, questions.difficulty);
    const countMap = new Map<number, number>();
    const diffMap = new Map<number, { easy: number; medium: number; hard: number }>();
    for (const r of verifiedCounts) {
      if (r.topicId === null) continue;
      countMap.set(r.topicId, (countMap.get(r.topicId) ?? 0) + r.count);
      const entry = diffMap.get(r.topicId) ?? { easy: 0, medium: 0, hard: 0 };
      if (r.difficulty === 'easy') entry.easy += r.count;
      else if (r.difficulty === 'hard') entry.hard += r.count;
      else entry.medium += r.count;
      diffMap.set(r.topicId, entry);
    }

    const pathways = [];
    for (const s of publishedSyllabi) {
      const matchingSubs = allSubjects.filter(
        (sub) => sub.grade === s.grade && sub.category === s.category
      );
      const topicsForSyl = activeTopics.filter((t) => t.syllabusId === s.id);
      const config = await resolveExamConfig(s.academicLevel, s.grade, s.category);

      pathways.push({
        ...s,
        subjects: matchingSubs.map((sub) => {
          const subTopics = topicsForSyl
            .filter((t) => t.subjectId === sub.id)
            .map((t) => ({
              ...t,
              availableVerifiedQuestions: countMap.get(t.id) ?? 0,
              availableByDifficulty: diffMap.get(t.id) ?? { easy: 0, medium: 0, hard: 0 },
            }));
          return {
            id: sub.id,
            name: sub.name,
            code: sub.code,
            availableVerifiedQuestions: subTopics.reduce(
              (acc, t) => acc + t.availableVerifiedQuestions,
              0
            ),
            topics: subTopics,
          };
        }),
        config: {
          defaultTimePerQuestionSeconds: config.defaultTimePerQuestionSeconds,
          subjectTimeAllocations: config.subjectTimeAllocations,
          questionTypeTimeAllocations: config.questionTypeTimeAllocations,
          defaultQuestionCount: config.defaultQuestionCount,
          minQuestionCount: config.minQuestionCount,
          maxQuestionCount: config.maxQuestionCount,
          defaultCorrectMarks: config.defaultCorrectMarks,
          defaultIncorrectMarks: config.defaultIncorrectMarks,
          defaultUnattemptedMarks: config.defaultUnattemptedMarks,
          durationOverrideMinutes: config.durationOverrideMinutes,
          difficultyDistribution: config.difficultyDistribution,
        },
      });
    }

    res.json({ pathways });
  } catch (error) {
    console.error('Failed to load published syllabus:', error);
    res.status(500).json({ error: 'Unable to load available syllabus pathways.' });
  }
});

async function buildSelectionPlan(input: z.infer<typeof customExamSelectionSchema>) {
  await ensureCurriculumSeeded();
  await ensureSyllabusInitialized();

  const [syllabus] = await db
    .select()
    .from(syllabi)
    .where(
      and(
        eq(syllabi.academicLevel, input.academicLevel),
        eq(syllabi.grade, input.grade),
        eq(syllabi.category, input.category),
        eq(syllabi.isPublished, true)
      )
    )
    .limit(1);

  if (!syllabus) {
    return {
      ok: false as const,
      status: 404,
      error: 'The selected syllabus pathway is not published for students yet.',
    };
  }

  const config = await resolveExamConfig(input.academicLevel, input.grade, input.category);

  if (input.questionCount < config.minQuestionCount || input.questionCount > config.maxQuestionCount) {
    return {
      ok: false as const,
      status: 400,
      error: `Please select between ${config.minQuestionCount} and ${config.maxQuestionCount} questions.`,
    };
  }

  const uniqueTopicIds = Array.from(new Set(input.topicIds));
  const uniqueSubjectIds = Array.from(new Set(input.subjectIds));

  const validTopics = await db
    .select({
      id: syllabusTopics.id,
      name: syllabusTopics.name,
      subjectId: syllabusTopics.subjectId,
      subjectName: subjects.name,
      timePerQuestionSeconds: syllabusTopics.timePerQuestionSeconds,
    })
    .from(syllabusTopics)
    .innerJoin(subjects, eq(syllabusTopics.subjectId, subjects.id))
    .where(
      and(
        eq(syllabusTopics.syllabusId, syllabus.id),
        inArray(syllabusTopics.id, uniqueTopicIds),
        inArray(syllabusTopics.subjectId, uniqueSubjectIds),
        eq(syllabusTopics.isActive, true),
        eq(syllabusTopics.isPublished, true)
      )
    );

  if (validTopics.length === 0) {
    return {
      ok: false as const,
      status: 400,
      error: 'No published active topics match your selection.',
    };
  }

  const validTopicIds = validTopics.map((t) => t.id);
  const topicMap = new Map(validTopics.map((t) => [t.id, t]));

  // Pull strictly VERIFIED questions matching selected published topics (and difficulty if specified) — NO answer keys!
  const qConditions = [
    eq(questions.verificationStatus, 'verified'),
    inArray(questions.topicId, validTopicIds),
  ];
  if (input.difficulty && input.difficulty !== 'mixed') {
    qConditions.push(eq(questions.difficulty, input.difficulty));
  }

  const poolRows = await db
    .select({
      id: questions.id,
      subjectId: questions.subjectId,
      topicId: questions.topicId,
      questionType: questions.questionType,
      difficulty: questions.difficulty,
      defaultCorrectMarks: questions.defaultCorrectMarks,
      defaultIncorrectMarks: questions.defaultIncorrectMarks,
      defaultUnattemptedMarks: questions.defaultUnattemptedMarks,
    })
    .from(questions)
    .where(and(...qConditions));

  const pool: PoolQuestion[] = poolRows
    .filter((q) => q.topicId !== null && topicMap.has(q.topicId))
    .map((q) => {
      const t = topicMap.get(q.topicId!)!;
      return {
        id: q.id,
        subjectId: q.subjectId,
        subjectName: t.subjectName,
        topicId: t.id,
        topicName: t.name,
        topicTimeSeconds: t.timePerQuestionSeconds,
        questionType: q.questionType,
        difficulty: q.difficulty,
        defaultCorrectMarks: q.defaultCorrectMarks,
        defaultIncorrectMarks: q.defaultIncorrectMarks,
        defaultUnattemptedMarks: q.defaultUnattemptedMarks,
      };
    });

  if (pool.length === 0) {
    return {
      ok: false as const,
      status: 400,
      error:
        'There are currently 0 verified questions available for the selected topics. Please pick different topics or wait for the administrator to add verified questions.',
      availableCount: 0,
      requestedCount: input.questionCount,
    };
  }

  if (input.questionCount > pool.length) {
    return {
      ok: false as const,
      status: 400,
      error: `Only ${pool.length} verified question(s) are available for the selected topics, so you cannot start a ${input.questionCount}-question exam. Reduce the question count to ${pool.length} or select additional topics.`,
      availableCount: pool.length,
      requestedCount: input.questionCount,
    };
  }

  const selected = selectBalancedQuestions(
    pool,
    input.questionCount,
    config.difficultyDistribution
  );

  // Automatic duration calculation: sum(time per question)
  let calculatedSeconds = 0;
  const diffCounts = { easy: 0, medium: 0, hard: 0 };
  const subjectNameSet = new Set<string>();
  const topicCountMap = new Map<string, number>();

  for (const q of selected) {
    const timeInfo = calculateQuestionTimeSeconds(q, config);
    calculatedSeconds += timeInfo.seconds;
    if (q.difficulty === 'easy') diffCounts.easy += 1;
    else if (q.difficulty === 'hard') diffCounts.hard += 1;
    else diffCounts.medium += 1;
    subjectNameSet.add(q.subjectName);
    topicCountMap.set(q.topicName, (topicCountMap.get(q.topicName) ?? 0) + 1);
  }

  const calculatedMinutes = Math.max(1, Math.ceil(calculatedSeconds / 60));
  const durationOverrideApplied =
    config.durationOverrideMinutes !== null && config.durationOverrideMinutes > 0;
  const durationMinutes = durationOverrideApplied
    ? config.durationOverrideMinutes!
    : calculatedMinutes;

  const totalMarks = Number((selected.length * config.defaultCorrectMarks).toFixed(2));
  const gradeLabel = input.academicLevel === 'intermediate' ? `Class ${input.grade}` : `Grade ${input.grade}`;
  const defaultName = `${gradeLabel} ${CATEGORY_DISPLAY[input.category] || input.category} — Custom Practice`;

  return {
    ok: true as const,
    syllabus,
    config,
    selected,
    summary: {
      examName: input.examName || defaultName,
      academicLevel: input.academicLevel,
      grade: input.grade,
      category: input.category,
      selectedSubjects: Array.from(subjectNameSet),
      selectedTopics: validTopics.map((t) => ({
        id: t.id,
        name: t.name,
        subjectName: t.subjectName,
        allocatedQuestions: topicCountMap.get(t.name) ?? 0,
      })),
      totalQuestions: selected.length,
      availableVerifiedCount: pool.length,
      totalMarks,
      calculatedSeconds,
      calculatedMinutes,
      durationMinutes,
      durationOverrideApplied,
      correctMarks: config.defaultCorrectMarks,
      incorrectMarks: config.defaultIncorrectMarks,
      unattemptedMarks: config.defaultUnattemptedMarks,
      difficultyBreakdown: diffCounts,
      targetDifficultyDistribution: config.difficultyDistribution,
    },
  };
}

studentSyllabusRouter.post('/preview-exam', requireAuth, async (req, res) => {
  try {
    const parsed = customExamSelectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid exam selection.' });
      return;
    }

    const plan = await buildSelectionPlan(parsed.data);
    if (!plan.ok) {
      res.status(plan.status).json({
        error: plan.error,
        availableCount: 'availableCount' in plan ? plan.availableCount : undefined,
        requestedCount: 'requestedCount' in plan ? plan.requestedCount : undefined,
      });
      return;
    }

    res.json({ summary: plan.summary });
  } catch (error) {
    console.error('Preview custom exam failed:', error);
    res.status(500).json({ error: 'Unable to calculate examination summary.' });
  }
});

studentSyllabusRouter.post('/generate-exam', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = customExamSelectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid exam selection.' });
      return;
    }

    const plan = await buildSelectionPlan(parsed.data);
    if (!plan.ok) {
      res.status(plan.status).json({
        error: plan.error,
        availableCount: 'availableCount' in plan ? plan.availableCount : undefined,
        requestedCount: 'requestedCount' in plan ? plan.requestedCount : undefined,
      });
      return;
    }

    const { summary, selected, config } = plan;
    const slug = `custom-${req.profile!.id}-${crypto.randomBytes(5).toString('hex')}`;
    const now = new Date();
    const durationSeconds = summary.durationMinutes * 60;
    const endsAt = new Date(now.getTime() + durationSeconds * 1000);
    const attemptId = crypto.randomUUID();

    const result = await db.transaction(async (tx) => {
      const [exam] = await tx
        .insert(exams)
        .values({
          title: summary.examName,
          slug,
          description: `Custom exam covering ${summary.selectedSubjects.join(', ')}.`,
          academicLevel: summary.academicLevel,
          grade: summary.grade,
          category: summary.category,
          examType: 'student_custom',
          durationMinutes: summary.durationMinutes,
          totalMarks: summary.totalMarks,
          totalQuestions: summary.totalQuestions,
          defaultCorrectMarks: config.defaultCorrectMarks,
          defaultIncorrectMarks: config.defaultIncorrectMarks,
          defaultUnattemptedMarks: config.defaultUnattemptedMarks,
          difficultyDistribution: config.difficultyDistribution,
          resultReleaseMode: 'immediate',
          solutionsVisible: true,
          isPublished: false, // Private to creating student
          isCustomGenerated: true,
          createdForUserId: req.profile!.id,
          instructions: `Configured from published ${plan.syllabus.title} syllabus. Marking scheme: +${config.defaultCorrectMarks} correct, ${config.defaultIncorrectMarks} incorrect, ${config.defaultUnattemptedMarks} unattempted.`,
          createdBy: req.profile!.id,
        })
        .returning();

      // Create subject sections
      const uniqueSubjects = Array.from(new Set(selected.map((q) => q.subjectId)));
      const sectionBySubject = new Map<number, number>();
      for (let i = 0; i < uniqueSubjects.length; i++) {
        const subId = uniqueSubjects[i];
        const subName = selected.find((q) => q.subjectId === subId)!.subjectName;
        const [sec] = await tx
          .insert(examSections)
          .values({
            examId: exam.id,
            name: subName,
            subjectId: subId,
            displayOrder: i + 1,
          })
          .returning();
        sectionBySubject.set(subId, sec.id);
      }

      // Attach selected questions with snapshot marking scheme overrides
      await tx.insert(examQuestions).values(
        selected.map((q, idx) => ({
          examId: exam.id,
          sectionId: sectionBySubject.get(q.subjectId) ?? null,
          questionId: q.id,
          questionOrder: idx + 1,
          marksOverride: config.defaultCorrectMarks,
          negativeMarksOverride: config.defaultIncorrectMarks,
          unattemptedMarksOverride: config.defaultUnattemptedMarks,
        }))
      );

      // Start attempt with immutable config snapshot
      await tx.insert(attempts).values({
        id: attemptId,
        examId: exam.id,
        userId: req.profile!.id,
        mode: 'timed',
        status: 'in_progress',
        startedAt: now,
        endsAt,
        durationSeconds,
        currentQuestionOrder: 1,
        configSnapshot: {
          academicLevel: summary.academicLevel,
          grade: summary.grade,
          category: summary.category,
          selectedSubjects: summary.selectedSubjects,
          selectedTopics: summary.selectedTopics.map((t) => t.name),
          totalQuestions: summary.totalQuestions,
          totalMarks: summary.totalMarks,
          durationMinutes: summary.durationMinutes,
          durationOverrideApplied: summary.durationOverrideApplied,
          correctMarks: config.defaultCorrectMarks,
          incorrectMarks: config.defaultIncorrectMarks,
          capturedAt: now.toISOString(),
        },
      });

      return exam;
    });

    res.status(201).json({
      attemptId,
      examId: result.id,
      summary,
    });
  } catch (error) {
    console.error('Generate custom exam failed:', error);
    res.status(500).json({ error: 'Unable to generate custom examination.' });
  }
});
