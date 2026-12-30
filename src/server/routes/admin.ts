import { Router } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  attempts,
  chapters,
  examQuestions,
  examSections,
  exams,
  importBatches,
  notifications,
  platformSettings,
  prajyaMagazines,
  profiles,
  questionAnswerKeys,
  questionOptions,
  questions,
  results,
  subjects,
} from '../../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../../middleware/auth.ts';

export const adminRouter = Router();

// All admin routes strictly enforce authentication + admin role
adminRouter.use(requireAuth, requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const questionPayloadSchema = z.object({
  grade: z.union([z.literal(6), z.literal(9), z.literal(11), z.literal(12)]),
  category: z.enum(['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad']),
  subjectId: z.number().int().positive(),
  chapterId: z.number().int().positive().nullable().optional(),
  topicId: z.number().int().positive().nullable().optional(),
  topic: z.string().max(150).optional(),
  questionType: z.enum([
    'single_choice',
    'multiple_choice',
    'numerical',
    'assertion_reason',
    'match_following',
    'diagram_based',
    'logical_reasoning',
    'data_interpretation',
  ]),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  prompt: z.string().min(3).max(5000),
  imageUrl: z.string().max(2_000_000).optional(),
  diagramCaption: z.string().max(300).optional(),
  defaultCorrectMarks: z.number().min(0).max(100).default(4),
  defaultIncorrectMarks: z.number().min(-100).max(0).default(-1),
  defaultUnattemptedMarks: z.number().min(-100).max(100).default(0),
  numericalTolerance: z.number().min(0).max(10).default(0.01),
  sourceName: z.string().max(200).optional(),
  sourceYear: z.number().int().min(1980).max(2100).nullable().optional(),
  sourceEdition: z.string().max(200).optional(),
  sourcePage: z.string().max(60).optional(),
  verificationStatus: z.enum(['verified', 'pending_review', 'draft']).default('verified'),
  options: z
    .array(
      z.object({
        optionKey: z.enum(['A', 'B', 'C', 'D', 'E']),
        optionText: z.string().min(1).max(2000),
        imageUrl: z.string().max(2_000_000).optional(),
      })
    )
    .optional(),
  correctOptionKeys: z.array(z.enum(['A', 'B', 'C', 'D', 'E'])).default([]),
  correctNumericalAnswer: z.number().nullable().optional(),
  explanation: z.string().max(6000).optional(),
});

const examPayloadSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  academicLevel: z.enum(['school', 'intermediate']).optional(),
  grade: z.union([z.literal(6), z.literal(9), z.literal(11), z.literal(12)]),
  category: z.enum(['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad']),
  examType: z.enum(['full_mock', 'chapter_wise', 'topic_wise', 'previous_paper']),
  subjectId: z.number().int().positive().nullable().optional(),
  chapterId: z.number().int().positive().nullable().optional(),
  durationMinutes: z.number().int().min(1).max(360),
  defaultCorrectMarks: z.number().min(0).max(100).default(4),
  defaultIncorrectMarks: z.number().min(-100).max(0).default(-1),
  defaultUnattemptedMarks: z.number().min(-100).max(100).default(0),
  difficultyDistribution: z
    .object({ easy: z.number().min(0), medium: z.number().min(0), hard: z.number().min(0) })
    .optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  resultReleaseMode: z.enum(['immediate', 'after_end', 'manual']).default('immediate'),
  solutionsVisible: z.boolean().default(true),
  isPublished: z.boolean().default(false),
  isDailyChallenge: z.boolean().default(false),
  sourceAttribution: z.string().max(200).optional(),
  sourceYear: z.number().int().min(1980).max(2100).nullable().optional(),
  instructions: z.string().max(4000).optional(),
  questionIds: z.array(z.number().int().positive()).default([]),
});

function sanitizeUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return trimmed;
    }
  }
  return '';
}

// Overview metrics
adminRouter.get('/overview', async (_req, res) => {
  try {
    const [studentsCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles)
      .where(eq(profiles.role, 'student'));
    const [examsCount] = await db.select({ count: sql<number>`count(*)::int` }).from(exams);
    const [publishedExamsCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(exams)
      .where(eq(exams.isPublished, true));
    const [questionsCount] = await db.select({ count: sql<number>`count(*)::int` }).from(questions);
    const [attemptsCount] = await db.select({ count: sql<number>`count(*)::int` }).from(attempts);
    const [pendingImportsCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(importBatches)
      .where(eq(importBatches.status, 'pending_review'));

    const recentResults = await db
      .select({
        attemptId: results.attemptId,
        studentName: profiles.fullName,
        studentEmail: profiles.email,
        examTitle: exams.title,
        marksObtained: results.marksObtained,
        totalMarks: results.totalMarks,
        accuracyPercent: results.accuracyPercent,
        gradedAt: results.gradedAt,
      })
      .from(results)
      .innerJoin(profiles, eq(results.userId, profiles.id))
      .innerJoin(exams, eq(results.examId, exams.id))
      .orderBy(desc(results.gradedAt))
      .limit(10);

    res.json({
      stats: {
        students: studentsCount?.count ?? 0,
        exams: examsCount?.count ?? 0,
        publishedExams: publishedExamsCount?.count ?? 0,
        questions: questionsCount?.count ?? 0,
        attempts: attemptsCount?.count ?? 0,
        pendingImports: pendingImportsCount?.count ?? 0,
      },
      recentResults,
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Student management
adminRouter.get('/students', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        role: profiles.role,
        grade: profiles.grade,
        school: profiles.school,
        targetExam: profiles.targetExam,
        createdAt: profiles.createdAt,
        attemptsCount: sql<number>`count(distinct ${results.id})::int`,
        avgAccuracy: sql<number>`coalesce(round(avg(${results.accuracyPercent})::numeric, 1), 0)::float`,
      })
      .from(profiles)
      .leftJoin(results, eq(profiles.id, results.userId))
      .groupBy(profiles.id)
      .orderBy(desc(profiles.createdAt));

    res.json({ students: rows });
  } catch (error) {
    console.error('Failed to list students:', error);
    res.status(500).json({ error: 'Unable to load students.' });
  }
});

adminRouter.patch('/students/:id/role', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const schema = z.object({ role: z.enum(['student', 'admin']) });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid role update request.' });
      return;
    }
    if (id === req.profile!.id && parsed.data.role !== 'admin') {
      res.status(400).json({ error: 'You cannot remove your own administrator role.' });
      return;
    }
    const [updated] = await db
      .update(profiles)
      .set({ role: parsed.data.role, updatedAt: new Date() })
      .where(eq(profiles.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ student: updated });
  } catch (error) {
    console.error('Role update failed:', error);
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

// Question Bank CRUD (Admin only — includes answer keys & explanations)
adminRouter.get('/questions', async (req, res) => {
  try {
    const gradeParam = req.query['grade'] ? Number(req.query['grade']) : undefined;
    const categoryParam = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
    const subjectIdParam = req.query['subjectId'] ? Number(req.query['subjectId']) : undefined;
    const statusParam = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    const difficultyParam = typeof req.query['difficulty'] === 'string' ? req.query['difficulty'] : undefined;
    const questionTypeParam = typeof req.query['questionType'] === 'string' ? req.query['questionType'] : undefined;
    const searchParam = typeof req.query['search'] === 'string' ? req.query['search'].trim().toLowerCase() : '';

    const conditions = [];
    if (gradeParam && [6, 9, 11, 12].includes(gradeParam)) conditions.push(eq(questions.grade, gradeParam));
    if (categoryParam && ['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad'].includes(categoryParam)) {
      conditions.push(eq(questions.category, categoryParam));
    }
    if (subjectIdParam && Number.isInteger(subjectIdParam)) {
      conditions.push(eq(questions.subjectId, subjectIdParam));
    }
    if (statusParam && ['verified', 'pending_review', 'draft'].includes(statusParam)) {
      conditions.push(eq(questions.verificationStatus, statusParam));
    }
    if (difficultyParam && ['easy', 'medium', 'hard'].includes(difficultyParam)) {
      conditions.push(eq(questions.difficulty, difficultyParam));
    }
    if (
      questionTypeParam &&
      [
        'single_choice',
        'multiple_choice',
        'numerical',
        'assertion_reason',
        'match_following',
        'diagram_based',
        'logical_reasoning',
        'data_interpretation',
      ].includes(questionTypeParam)
    ) {
      conditions.push(eq(questions.questionType, questionTypeParam));
    }

    const qRows = await db
      .select({
        question: questions,
        subjectName: subjects.name,
        chapterName: chapters.name,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .leftJoin(chapters, eq(questions.chapterId, chapters.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(questions.createdAt))
      .limit(200);

    const filtered = searchParam
      ? qRows.filter(
          (r) =>
            r.question.prompt.toLowerCase().includes(searchParam) ||
            (r.question.topic ?? '').toLowerCase().includes(searchParam) ||
            r.subjectName.toLowerCase().includes(searchParam)
        )
      : qRows;

    const qIds = filtered.map((r) => r.question.id);
    const optRows =
      qIds.length > 0
        ? await db
            .select()
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qIds))
            .orderBy(questionOptions.displayOrder)
        : [];
    const keyRows =
      qIds.length > 0
        ? await db
            .select()
            .from(questionAnswerKeys)
            .where(inArray(questionAnswerKeys.questionId, qIds))
        : [];

    const optMap = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optMap.get(o.questionId) ?? [];
      list.push(o);
      optMap.set(o.questionId, list);
    }
    const keyMap = new Map(keyRows.map((k) => [k.questionId, k]));

    res.json({
      questions: filtered.map((r) => ({
        ...r.question,
        subjectName: r.subjectName,
        chapterName: r.chapterName,
        options: optMap.get(r.question.id) ?? [],
        answerKey: keyMap.get(r.question.id) ?? null,
      })),
    });
  } catch (error) {
    console.error('Admin question list failed:', error);
    res.status(500).json({ error: 'Unable to load question bank.' });
  }
});

adminRouter.post('/questions', async (req: AuthRequest, res) => {
  try {
    const parsed = questionPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question fields.', details: parsed.error.flatten() });
      return;
    }

    const d = parsed.data;
    const created = await db.transaction(async (tx) => {
      const [q] = await tx
        .insert(questions)
        .values({
          grade: d.grade,
          category: d.category,
          subjectId: d.subjectId,
          chapterId: d.chapterId ?? null,
          topicId: d.topicId ?? null,
          topic: d.topic ?? '',
          questionType: d.questionType,
          difficulty: d.difficulty,
          prompt: d.prompt,
          imageUrl: sanitizeUrl(d.imageUrl),
          diagramCaption: d.diagramCaption ?? '',
          defaultCorrectMarks: d.defaultCorrectMarks,
          defaultIncorrectMarks: d.defaultIncorrectMarks,
          defaultUnattemptedMarks: d.defaultUnattemptedMarks,
          numericalTolerance: d.numericalTolerance,
          sourceName: d.sourceName ?? '',
          sourceYear: d.sourceYear ?? null,
          sourceEdition: d.sourceEdition ?? '',
          sourcePage: d.sourcePage ?? '',
          verificationStatus: d.verificationStatus,
          createdBy: req.profile!.id,
        })
        .returning();

      if (d.questionType !== 'numerical' && d.options && d.options.length > 0) {
        await tx.insert(questionOptions).values(
          d.options.map((o, idx) => ({
            questionId: q.id,
            optionKey: o.optionKey,
            optionText: o.optionText,
            imageUrl: sanitizeUrl(o.imageUrl),
            displayOrder: idx + 1,
          }))
        );
      }

      await tx.insert(questionAnswerKeys).values({
        questionId: q.id,
        correctOptionKeys: d.questionType === 'numerical' ? [] : d.correctOptionKeys,
        correctNumericalAnswer:
          d.questionType === 'numerical' ? (d.correctNumericalAnswer ?? null) : null,
        explanation: d.explanation ?? '',
      });

      return q;
    });

    res.status(201).json({ question: created });
  } catch (error) {
    console.error('Create question failed:', error);
    res.status(500).json({ error: 'Unable to save question.' });
  }
});

adminRouter.put('/questions/:id', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = questionPayloadSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid question update payload.' });
      return;
    }

    const d = parsed.data;
    const updated = await db.transaction(async (tx) => {
      const [q] = await tx
        .update(questions)
        .set({
          grade: d.grade,
          category: d.category,
          subjectId: d.subjectId,
          chapterId: d.chapterId ?? null,
          topicId: d.topicId ?? null,
          topic: d.topic ?? '',
          questionType: d.questionType,
          difficulty: d.difficulty,
          prompt: d.prompt,
          imageUrl: sanitizeUrl(d.imageUrl),
          diagramCaption: d.diagramCaption ?? '',
          defaultCorrectMarks: d.defaultCorrectMarks,
          defaultIncorrectMarks: d.defaultIncorrectMarks,
          defaultUnattemptedMarks: d.defaultUnattemptedMarks,
          numericalTolerance: d.numericalTolerance,
          sourceName: d.sourceName ?? '',
          sourceYear: d.sourceYear ?? null,
          sourceEdition: d.sourceEdition ?? '',
          sourcePage: d.sourcePage ?? '',
          verificationStatus: d.verificationStatus,
          updatedAt: new Date(),
        })
        .where(eq(questions.id, id))
        .returning();

      if (!q) return null;

      await tx.delete(questionOptions).where(eq(questionOptions.questionId, id));
      if (d.questionType !== 'numerical' && d.options && d.options.length > 0) {
        await tx.insert(questionOptions).values(
          d.options.map((o, idx) => ({
            questionId: id,
            optionKey: o.optionKey,
            optionText: o.optionText,
            imageUrl: sanitizeUrl(o.imageUrl),
            displayOrder: idx + 1,
          }))
        );
      }

      await tx
        .insert(questionAnswerKeys)
        .values({
          questionId: id,
          correctOptionKeys: d.questionType === 'numerical' ? [] : d.correctOptionKeys,
          correctNumericalAnswer:
            d.questionType === 'numerical' ? (d.correctNumericalAnswer ?? null) : null,
          explanation: d.explanation ?? '',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: questionAnswerKeys.questionId,
          set: {
            correctOptionKeys: d.questionType === 'numerical' ? [] : d.correctOptionKeys,
            correctNumericalAnswer:
              d.questionType === 'numerical' ? (d.correctNumericalAnswer ?? null) : null,
            explanation: d.explanation ?? '',
            updatedAt: new Date(),
          },
        });

      return q;
    });

    if (!updated) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    res.json({ question: updated });
  } catch (error) {
    console.error('Update question failed:', error);
    res.status(500).json({ error: 'Unable to update question.' });
  }
});

adminRouter.patch('/questions/:id/publish', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const schema = z.object({
      verificationStatus: z.enum(['verified', 'pending_review', 'draft']),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid publish status payload.' });
      return;
    }
    const [updated] = await db
      .update(questions)
      .set({
        verificationStatus: parsed.data.verificationStatus,
        updatedAt: new Date(),
      })
      .where(eq(questions.id, id))
      .returning({ id: questions.id, verificationStatus: questions.verificationStatus });
    if (!updated) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    res.json({ question: updated });
  } catch (error) {
    console.error('Publish status toggle failed:', error);
    res.status(500).json({ error: 'Unable to update publication status.' });
  }
});

adminRouter.delete('/questions/:id', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid question ID.' });
      return;
    }
    await db.delete(questions).where(eq(questions.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete question failed:', error);
    res.status(500).json({ error: 'Unable to delete question.' });
  }
});

// Safe image upload for question diagrams (validated MIME & size, returns data URL)
adminRouter.post('/upload-image', upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }
    const allowedMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedMime.includes(file.mimetype)) {
      res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are allowed.' });
      return;
    }
    const base64 = file.buffer.toString('base64');
    res.json({ dataUrl: `data:${file.mimetype};base64,${base64}`, size: file.size });
  } catch (error) {
    console.error('Image upload failed:', error);
    res.status(500).json({ error: 'Unable to process uploaded image.' });
  }
});

// Exams CRUD
adminRouter.get('/exams', async (req, res) => {
  try {
    const includeCustom = req.query['includeCustom'] === 'true';
    const rows = includeCustom
      ? await db.select().from(exams).orderBy(desc(exams.createdAt))
      : await db
          .select()
          .from(exams)
          .where(eq(exams.isCustomGenerated, false))
          .orderBy(desc(exams.createdAt));
    res.json({ exams: rows });
  } catch (error) {
    console.error('Admin exams load failed:', error);
    res.status(500).json({ error: 'Unable to load examinations.' });
  }
});

adminRouter.post('/exams', async (req: AuthRequest, res) => {
  try {
    const parsed = examPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid examination configuration.' });
      return;
    }

    const d = parsed.data;
    const slug = `${d.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60)}-${crypto.randomBytes(3).toString('hex')}`;

    const created = await db.transaction(async (tx) => {
      const uniqueQIds = Array.from(new Set(d.questionIds));
      const qRows =
        uniqueQIds.length > 0
          ? await tx
              .select({ id: questions.id, subjectId: questions.subjectId, marks: questions.defaultCorrectMarks })
              .from(questions)
              .where(inArray(questions.id, uniqueQIds))
          : [];

      const totalMarks = qRows.reduce((sum, q) => sum + (q.marks ?? d.defaultCorrectMarks), 0);

      const [ex] = await tx
        .insert(exams)
        .values({
          title: d.title,
          slug,
          description: d.description ?? '',
          academicLevel: d.academicLevel ?? (d.grade >= 11 ? 'intermediate' : 'school'),
          grade: d.grade,
          category: d.category,
          examType: d.examType,
          subjectId: d.subjectId ?? null,
          chapterId: d.chapterId ?? null,
          durationMinutes: d.durationMinutes,
          totalMarks,
          totalQuestions: qRows.length,
          defaultCorrectMarks: d.defaultCorrectMarks,
          defaultIncorrectMarks: d.defaultIncorrectMarks,
          defaultUnattemptedMarks: d.defaultUnattemptedMarks,
          difficultyDistribution: d.difficultyDistribution ?? null,
          startDate: d.startDate ? new Date(d.startDate) : null,
          endDate: d.endDate ? new Date(d.endDate) : null,
          resultReleaseMode: d.resultReleaseMode,
          solutionsVisible: d.solutionsVisible,
          isPublished: d.isPublished,
          isDailyChallenge: d.isDailyChallenge,
          sourceAttribution: d.sourceAttribution ?? '',
          sourceYear: d.sourceYear ?? null,
          instructions: d.instructions ?? '',
          createdBy: req.profile!.id,
        })
        .returning();

      if (qRows.length > 0) {
        const subjectIds = Array.from(new Set(qRows.map((q) => q.subjectId)));
        const subRows = await tx.select().from(subjects).where(inArray(subjects.id, subjectIds));
        const sectionBySubject = new Map<number, number>();
        for (let i = 0; i < subRows.length; i++) {
          const [sec] = await tx
            .insert(examSections)
            .values({
              examId: ex.id,
              name: subRows[i].name,
              subjectId: subRows[i].id,
              displayOrder: i + 1,
            })
            .returning();
          sectionBySubject.set(subRows[i].id, sec.id);
        }

        const qMap = new Map(qRows.map((q) => [q.id, q]));
        const ordered = uniqueQIds.filter((id) => qMap.has(id));
        await tx.insert(examQuestions).values(
          ordered.map((qid, idx) => ({
            examId: ex.id,
            sectionId: sectionBySubject.get(qMap.get(qid)!.subjectId) ?? null,
            questionId: qid,
            questionOrder: idx + 1,
          }))
        );
      }

      if (d.isPublished) {
        await tx.insert(notifications).values({
          title: 'New Examination Published',
          message: `${d.title} is now available for Grade ${d.grade} students.`,
          type: 'exam',
          link: `/exams/instructions?examId=${ex.id}`,
        });
      }

      return ex;
    });

    res.status(201).json({ exam: created });
  } catch (error) {
    console.error('Create exam failed:', error);
    res.status(500).json({ error: 'Unable to create examination.' });
  }
});

adminRouter.patch('/exams/:id/toggle-publish', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    const [existing] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Examination not found.' });
      return;
    }
    const [updated] = await db
      .update(exams)
      .set({ isPublished: !existing.isPublished, updatedAt: new Date() })
      .where(eq(exams.id, id))
      .returning();
    res.json({ exam: updated });
  } catch (error) {
    console.error('Toggle publish failed:', error);
    res.status(500).json({ error: 'Unable to update publication status.' });
  }
});

adminRouter.delete('/exams/:id', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    await db.delete(exams).where(eq(exams.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete exam failed:', error);
    res.status(500).json({ error: 'Unable to delete examination.' });
  }
});

// Results monitoring
adminRouter.get('/results', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: results.id,
        attemptId: results.attemptId,
        examId: results.examId,
        examTitle: exams.title,
        grade: exams.grade,
        category: exams.category,
        studentName: profiles.fullName,
        studentEmail: profiles.email,
        marksObtained: results.marksObtained,
        totalMarks: results.totalMarks,
        correctCount: results.correctCount,
        incorrectCount: results.incorrectCount,
        unattemptedCount: results.unattemptedCount,
        accuracyPercent: results.accuracyPercent,
        totalTimeSeconds: results.totalTimeSeconds,
        gradedAt: results.gradedAt,
        releasedAt: results.releasedAt,
        monitoringInterruptionCount: attempts.monitoringInterruptionCount,
        monitoringFlagged: attempts.monitoringFlagged,
        monitoringReviewStatus: attempts.monitoringReviewStatus,
      })
      .from(results)
      .innerJoin(exams, eq(results.examId, exams.id))
      .innerJoin(profiles, eq(results.userId, profiles.id))
      .innerJoin(attempts, eq(results.attemptId, attempts.id))
      .orderBy(desc(results.gradedAt))
      .limit(200);

    res.json({ results: rows });
  } catch (error) {
    console.error('Admin results failed:', error);
    res.status(500).json({ error: 'Unable to load student results.' });
  }
});

adminRouter.post('/results/:attemptId/release', async (req, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const [updated] = await db
      .update(results)
      .set({ releasedAt: new Date() })
      .where(eq(results.attemptId, attemptId))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Result record not found.' });
      return;
    }
    res.json({ result: updated });
  } catch (error) {
    console.error('Result release failed:', error);
    res.status(500).json({ error: 'Unable to release result.' });
  }
});

// Previous Question Paper & CSV/XLSX Import (requires admin verification before publishing!)
adminRouter.get('/imports', async (_req, res) => {
  try {
    const batches = await db
      .select()
      .from(importBatches)
      .orderBy(desc(importBatches.createdAt))
      .limit(50);
    res.json({ imports: batches });
  } catch (error) {
    console.error('List imports failed:', error);
    res.status(500).json({ error: 'Unable to load import history.' });
  }
});

adminRouter.post('/imports/upload', upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a CSV, Excel (.xlsx/.xls), or PDF file.' });
      return;
    }

    const originalName = file.originalname || 'upload';
    const ext = originalName.toLowerCase().split('.').pop() || '';
    const sourceAttribution = String(req.body['sourceAttribution'] ?? '').trim();
    const sourceYearRaw = Number(req.body['sourceYear']);
    const sourceYear = Number.isInteger(sourceYearRaw) && sourceYearRaw >= 1980 ? sourceYearRaw : null;

    if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
      const workbook = XLSX.read(file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      const preview = rows.slice(0, 100).map((r) => {
        const rawGrade = Number(r['grade'] ?? r['Grade'] ?? 9);
        const safeGrade = [6, 9, 11, 12].includes(rawGrade) ? rawGrade : 9;
        return {
          grade: safeGrade,
          category: String(r['category'] ?? r['Category'] ?? 'dav_olympiad').toLowerCase().trim(),
          subject: String(r['subject'] ?? r['Subject'] ?? 'Mathematics').trim(),
          topic: String(r['topic'] ?? r['Topic'] ?? '').trim(),
          questionType: String(r['question_type'] ?? r['type'] ?? 'single_choice').toLowerCase().trim(),
          difficulty: String(r['difficulty'] ?? r['Difficulty'] ?? 'medium').toLowerCase().trim(),
          prompt: String(r['prompt'] ?? r['question'] ?? r['Question'] ?? '').trim(),
          optionA: String(r['option_a'] ?? r['A'] ?? '').trim(),
          optionB: String(r['option_b'] ?? r['B'] ?? '').trim(),
          optionC: String(r['option_c'] ?? r['C'] ?? '').trim(),
          optionD: String(r['option_d'] ?? r['D'] ?? '').trim(),
          correctAnswer: String(r['correct_answer'] ?? r['answer'] ?? r['Answer'] ?? '').trim(),
          explanation: String(r['explanation'] ?? r['Explanation'] ?? '').trim(),
          correctMarks: Number(r['correct_marks'] ?? r['marks'] ?? 4) || 4,
          incorrectMarks: Number(r['incorrect_marks'] ?? r['negative_marks'] ?? -1),
          sourceEdition: String(r['source_edition'] ?? r['Source Edition'] ?? '').trim(),
          sourcePage: String(r['source_page'] ?? r['Source Page'] ?? '').trim(),
        };
      }).filter((r) => r.prompt.length > 0);

      const [batch] = await db
        .insert(importBatches)
        .values({
          filename: originalName,
          fileType: ext === 'csv' ? 'csv' : 'xlsx',
          status: 'pending_review',
          totalExtracted: preview.length,
          importedBy: req.profile!.id,
          sourceAttribution,
          sourceYear,
          parsedPreview: preview,
        })
        .returning();

      res.status(201).json({ batch });
      return;
    }

    if (ext === 'pdf') {
      // Do not fabricate missing questions or answer keys from binary PDFs
      const [batch] = await db
        .insert(importBatches)
        .values({
          filename: originalName,
          fileType: 'pdf',
          status: 'pending_review',
          totalExtracted: 0,
          importedBy: req.profile!.id,
          sourceAttribution,
          sourceYear,
          parsedPreview: [],
        })
        .returning();

      res.status(201).json({
        batch,
        message:
          'PDF archived for administrator verification. Please enter or paste verified questions from this document below before adding them to the question bank (no questions are invented automatically).',
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported file format. Upload CSV, XLSX, XLS, or PDF.' });
  } catch (error) {
    console.error('Import upload failed:', error);
    res.status(500).json({ error: 'Unable to parse uploaded file.' });
  }
});

// Approve pending import batch into verified/pending_review questions
adminRouter.post('/imports/:id/approve', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid batch ID.' });
      return;
    }

    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, id)).limit(1);
    if (!batch) {
      res.status(404).json({ error: 'Import batch not found.' });
      return;
    }
    if (batch.status === 'approved') {
      res.status(409).json({ error: 'This import batch has already been approved.' });
      return;
    }

    const allSubjects = await db.select().from(subjects);
    let insertedCount = 0;
    const allowedCategories = ['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad'];
    const allowedQuestionTypes = [
      'single_choice',
      'multiple_choice',
      'numerical',
      'assertion_reason',
      'match_following',
      'diagram_based',
      'logical_reasoning',
      'data_interpretation',
    ];

    await db.transaction(async (tx) => {
      for (const item of batch.parsedPreview ?? []) {
        const rawGrade = Number(item['grade']);
        const grade = [6, 9, 11, 12].includes(rawGrade) ? rawGrade : 9;
        const catRaw = String(item['category'] ?? (grade <= 9 ? 'dav_olympiad' : 'jee_main'));
        const category = allowedCategories.includes(catRaw)
          ? catRaw
          : grade <= 9
            ? 'dav_olympiad'
            : 'jee_main';
        const subName = String(item['subject'] ?? '').toLowerCase().trim();
        const matchedSubject =
          allSubjects.find(
            (s) =>
              s.grade === grade &&
              s.category === category &&
              subName.length > 0 &&
              s.name.toLowerCase().includes(subName)
          ) ??
          allSubjects.find((s) => s.grade === grade && s.category === category) ??
          allSubjects.find((s) => s.grade === grade) ??
          allSubjects[0];

        if (!matchedSubject) continue;

        const prompt = String(item['prompt'] ?? '').trim();
        if (!prompt) continue;

        const qTypeRaw = String(item['questionType'] ?? 'single_choice');
        const questionType = allowedQuestionTypes.includes(qTypeRaw) ? qTypeRaw : 'single_choice';

        const diffRaw = String(item['difficulty'] ?? 'medium');
        const difficulty = ['easy', 'medium', 'hard'].includes(diffRaw) ? diffRaw : 'medium';

        const [q] = await tx
          .insert(questions)
          .values({
            grade,
            category,
            subjectId: matchedSubject.id,
            topic: String(item['topic'] ?? ''),
            questionType,
            difficulty,
            prompt,
            defaultCorrectMarks: Number(item['correctMarks']) || 4,
            defaultIncorrectMarks: Number.isFinite(Number(item['incorrectMarks']))
              ? Number(item['incorrectMarks'])
              : -1,
            sourceName: batch.sourceAttribution || batch.filename,
            sourceYear: batch.sourceYear,
            sourceEdition: String(item['sourceEdition'] ?? ''),
            sourcePage: String(item['sourcePage'] ?? ''),
            verificationStatus: 'pending_review',
            createdBy: req.profile!.id,
          })
          .returning();

        const options: Array<{ key: string; text: string }> = [
          { key: 'A', text: String(item['optionA'] ?? '').trim() },
          { key: 'B', text: String(item['optionB'] ?? '').trim() },
          { key: 'C', text: String(item['optionC'] ?? '').trim() },
          { key: 'D', text: String(item['optionD'] ?? '').trim() },
        ].filter((o) => o.text.length > 0);

        if (questionType !== 'numerical' && options.length > 0) {
          await tx.insert(questionOptions).values(
            options.map((o, idx) => ({
              questionId: q.id,
              optionKey: o.key,
              optionText: o.text,
              displayOrder: idx + 1,
            }))
          );
        }

        const correctRaw = String(item['correctAnswer'] ?? '').trim();
        await tx.insert(questionAnswerKeys).values({
          questionId: q.id,
          correctOptionKeys:
            questionType === 'numerical'
              ? []
              : correctRaw
                  .split(/[,;\s]+/)
                  .map((c) => c.toUpperCase())
                  .filter((c) => ['A', 'B', 'C', 'D', 'E'].includes(c)),
          correctNumericalAnswer:
            questionType === 'numerical' && correctRaw !== '' && Number.isFinite(Number(correctRaw))
              ? Number(correctRaw)
              : null,
          explanation: String(item['explanation'] ?? ''),
        });

        insertedCount += 1;
      }

      await tx
        .update(importBatches)
        .set({ status: 'approved' })
        .where(eq(importBatches.id, id));
    });

    res.json({ approved: true, insertedCount });
  } catch (error) {
    console.error('Approve import failed:', error);
    res.status(500).json({ error: 'Unable to approve import batch.' });
  }
});

// Platform Settings
adminRouter.get('/settings', async (_req, res) => {
  try {
    const [row] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.key, 'general'))
      .limit(1);
    res.json({
      settings: row?.value ?? {
        platformName: 'EXAM ARENA',
        leaderboardEnabled: true,
        defaultReleaseMode: 'immediate',
        defaultSolutionsVisible: true,
      },
    });
  } catch (error) {
    console.error('Settings load failed:', error);
    res.status(500).json({ error: 'Unable to load settings.' });
  }
});

adminRouter.put('/settings', async (req, res) => {
  try {
    const schema = z.object({
      platformName: z.string().min(1).max(100),
      leaderboardEnabled: z.boolean(),
      defaultReleaseMode: z.enum(['immediate', 'after_end', 'manual']),
      defaultSolutionsVisible: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings values.' });
      return;
    }

    await db
      .insert(platformSettings)
      .values({ key: 'general', value: parsed.data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value: parsed.data, updatedAt: new Date() },
      });

    res.json({ settings: parsed.data });
  } catch (error) {
    console.error('Settings update failed:', error);
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

// Prajya Magazine GK Sources (June–November 2026) — admin-verified only, never fabricated
const PRAJYA_MONTHS = ['June', 'July', 'August', 'September', 'October', 'November'] as const;

adminRouter.get('/gk-sources', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(prajyaMagazines)
      .orderBy(desc(prajyaMagazines.uploadedAt));
    res.json({ sources: rows });
  } catch (error) {
    console.error('GK sources list failed:', error);
    res.status(500).json({ error: 'Unable to load Prajya Magazine sources.' });
  }
});

adminRouter.post('/gk-sources/upload', upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a PDF file for the Prajya Magazine edition.' });
      return;
    }
    if (!file.originalname.toLowerCase().endsWith('.pdf')) {
      res.status(400).json({ error: 'Only PDF files are accepted for Prajya Magazine editions.' });
      return;
    }
    const month = typeof req.body?.editionMonth === 'string' ? req.body.editionMonth.trim() : '';
    if (!PRAJYA_MONTHS.includes(month as (typeof PRAJYA_MONTHS)[number])) {
      res.status(400).json({ error: 'Edition month must be between June and November 2026.' });
      return;
    }
    const editionLabel = `Prajya Magazine — ${month} 2026`;
    const notes = typeof req.body?.extractedSummary === 'string' ? req.body.extractedSummary.trim().slice(0, 4000) : '';
    const pageCountRaw = req.body?.pageCount ? Number(req.body.pageCount) : null;
    const pageCount = pageCountRaw && Number.isInteger(pageCountRaw) && pageCountRaw > 0 && pageCountRaw <= 500 ? pageCountRaw : null;

    const [saved] = await db
      .insert(prajyaMagazines)
      .values({
        editionMonth: month,
        editionYear: 2026,
        editionLabel,
        filename: file.originalname,
        pageCount,
        extractedSummary: notes,
        verificationStatus: 'pending_review',
        uploadedBy: req.profile!.id,
      })
      .onConflictDoUpdate({
        target: prajyaMagazines.editionLabel,
        set: {
          filename: file.originalname,
          pageCount,
          extractedSummary: notes,
          verificationStatus: 'pending_review',
          uploadedBy: req.profile!.id,
          uploadedAt: new Date(),
          verifiedAt: null,
        },
      })
      .returning();

    res.status(201).json({
      source: saved,
      message: `Saved "${editionLabel}" metadata pending administrator verification. No GK questions are fabricated automatically.`,
    });
  } catch (error) {
    console.error('GK source upload failed:', error);
    res.status(500).json({ error: 'Unable to save Prajya Magazine edition.' });
  }
});

adminRouter.patch('/gk-sources/:id/verify', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = z
      .object({
        verificationStatus: z.enum(['pending_review', 'verified']),
        extractedSummary: z.string().max(4000).optional(),
      })
      .safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid verification payload.' });
      return;
    }
    const [updated] = await db
      .update(prajyaMagazines)
      .set({
        verificationStatus: parsed.data.verificationStatus,
        ...(parsed.data.extractedSummary !== undefined
          ? { extractedSummary: parsed.data.extractedSummary }
          : {}),
        verifiedAt: parsed.data.verificationStatus === 'verified' ? new Date() : null,
      })
      .where(eq(prajyaMagazines.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Magazine edition not found.' });
      return;
    }
    res.json({ source: updated });
  } catch (error) {
    console.error('GK source verification failed:', error);
    res.status(500).json({ error: 'Unable to update edition verification status.' });
  }
});

adminRouter.delete('/gk-sources/:id', async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid edition ID.' });
      return;
    }
    await db.delete(prajyaMagazines).where(eq(prajyaMagazines.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('GK source delete failed:', error);
    res.status(500).json({ error: 'Unable to delete magazine edition.' });
  }
});
