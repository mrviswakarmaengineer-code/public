import { Router } from 'express';
import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  attempts,
  bookmarks,
  chapters,
  examQuestions,
  examSections,
  exams,
  notifications,
  platformSettings,
  profiles,
  questionAnswerKeys,
  questionOptions,
  questions,
  responses,
  results,
  subjects,
} from '../../db/schema.ts';
import { ensureCurriculumSeeded } from '../../db/curriculumSeed.ts';
import {
  hasAnyAdmin,
  optionalAuth,
  requireAuth,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { canStudentViewSolutions, gradeAndFinalizeAttempt } from '../grading.ts';
import { getMonitoringPolicy } from './monitoring.ts';

export const studentRouter = Router();

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  grade: z.union([z.literal(6), z.literal(9), z.null()]).optional(),
  school: z.string().trim().max(180).optional(),
  targetExam: z.string().trim().max(120).optional(),
});

const startAttemptSchema = z.object({
  examId: z.number().int().positive(),
  mode: z.enum(['timed', 'practice']).default('timed'),
});

const saveResponseSchema = z.object({
  questionId: z.number().int().positive(),
  selectedOptionKeys: z.array(z.string().trim().min(1).max(2)).max(6).default([]),
  numericalAnswer: z.string().trim().max(40).nullable().optional(),
  status: z.enum([
    'not_visited',
    'not_answered',
    'answered',
    'marked_for_review',
    'answered_and_marked',
  ]),
  timeSpentSeconds: z.number().int().min(0).max(86400).optional(),
  currentQuestionOrder: z.number().int().positive().optional(),
});

const bookmarkSchema = z.object({
  questionId: z.number().int().positive(),
  note: z.string().max(1000).optional(),
});

const claimAdminSchema = z.object({
  setupCode: z.string().optional(),
});

// Public metadata & curriculum catalog
studentRouter.get('/curriculum', async (req, res) => {
  try {
    await ensureCurriculumSeeded();
    const gradeParam = req.query['grade'] ? Number(req.query['grade']) : undefined;
    const categoryParam = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;

    const conditions = [];
    if (gradeParam && [6, 9, 11, 12].includes(gradeParam)) conditions.push(eq(subjects.grade, gradeParam));
    if (categoryParam && ['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad'].includes(categoryParam)) {
      conditions.push(eq(subjects.category, categoryParam));
    }

    const subjectRows =
      conditions.length > 0
        ? await db.select().from(subjects).where(and(...conditions)).orderBy(subjects.grade, subjects.displayOrder)
        : await db.select().from(subjects).orderBy(subjects.grade, subjects.displayOrder);

    const chapterRows = await db.select().from(chapters).orderBy(chapters.displayOrder);

    const chaptersBySubject = new Map<number, typeof chapterRows>();
    for (const ch of chapterRows) {
      const list = chaptersBySubject.get(ch.subjectId) ?? [];
      list.push(ch);
      chaptersBySubject.set(ch.subjectId, list);
    }

    res.json({
      subjects: subjectRows.map((s) => ({
        ...s,
        chapters: chaptersBySubject.get(s.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('Failed to fetch curriculum:', error);
    res.status(500).json({ error: 'Unable to load curriculum catalog.' });
  }
});

// Public published exam catalog (never exposes answer keys)
studentRouter.get('/exams', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCurriculumSeeded();
    const gradeParam = req.query['grade'] ? Number(req.query['grade']) : undefined;
    const categoryParam = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
    const examTypeParam = typeof req.query['examType'] === 'string' ? req.query['examType'] : undefined;
    const searchParam = typeof req.query['search'] === 'string' ? req.query['search'].trim().toLowerCase() : '';

    const conditions = [eq(exams.isPublished, true), eq(exams.isCustomGenerated, false)];
    if (gradeParam && [6, 9, 11, 12].includes(gradeParam)) {
      conditions.push(eq(exams.grade, gradeParam));
      if (gradeParam === 6 || gradeParam === 9) {
        conditions.push(inArray(exams.category, ['dav_olympiad', 'olympiad']));
      } else {
        conditions.push(inArray(exams.category, ['jee_main', 'jee_advanced']));
      }
    }
    if (categoryParam && ['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad'].includes(categoryParam)) {
      conditions.push(eq(exams.category, categoryParam));
    }
    if (
      examTypeParam &&
      ['full_mock', 'chapter_wise', 'topic_wise', 'previous_paper'].includes(examTypeParam)
    ) {
      conditions.push(eq(exams.examType, examTypeParam));
    }

    const rows = await db
      .select({
        id: exams.id,
        title: exams.title,
        slug: exams.slug,
        description: exams.description,
        grade: exams.grade,
        category: exams.category,
        examType: exams.examType,
        durationMinutes: exams.durationMinutes,
        totalMarks: exams.totalMarks,
        totalQuestions: exams.totalQuestions,
        defaultCorrectMarks: exams.defaultCorrectMarks,
        defaultIncorrectMarks: exams.defaultIncorrectMarks,
        defaultUnattemptedMarks: exams.defaultUnattemptedMarks,
        startDate: exams.startDate,
        endDate: exams.endDate,
        resultReleaseMode: exams.resultReleaseMode,
        solutionsVisible: exams.solutionsVisible,
        isDailyChallenge: exams.isDailyChallenge,
        sourceAttribution: exams.sourceAttribution,
        sourceYear: exams.sourceYear,
        instructions: exams.instructions,
      })
      .from(exams)
      .where(and(...conditions))
      .orderBy(desc(exams.createdAt));

    const filtered = searchParam
      ? rows.filter(
          (r) =>
            r.title.toLowerCase().includes(searchParam) ||
            (r.description ?? '').toLowerCase().includes(searchParam)
        )
      : rows;

    res.json({ exams: filtered });
  } catch (error) {
    console.error('Failed to list exams:', error);
    res.status(500).json({ error: 'Unable to load available examinations.' });
  }
});

// Single exam instruction preview (no questions or answer keys exposed)
studentRouter.get('/exams/:id', optionalAuth, async (req, res) => {
  try {
    await ensureCurriculumSeeded();
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid examination identifier.' });
      return;
    }

    const [exam] = await db
      .select({
        id: exams.id,
        title: exams.title,
        slug: exams.slug,
        description: exams.description,
        grade: exams.grade,
        category: exams.category,
        examType: exams.examType,
        durationMinutes: exams.durationMinutes,
        totalMarks: exams.totalMarks,
        totalQuestions: exams.totalQuestions,
        defaultCorrectMarks: exams.defaultCorrectMarks,
        defaultIncorrectMarks: exams.defaultIncorrectMarks,
        defaultUnattemptedMarks: exams.defaultUnattemptedMarks,
        resultReleaseMode: exams.resultReleaseMode,
        solutionsVisible: exams.solutionsVisible,
        isPublished: exams.isPublished,
        sourceAttribution: exams.sourceAttribution,
        sourceYear: exams.sourceYear,
        instructions: exams.instructions,
        startDate: exams.startDate,
        endDate: exams.endDate,
      })
      .from(exams)
      .where(and(eq(exams.id, id), eq(exams.isPublished, true), eq(exams.isCustomGenerated, false)))
      .limit(1);

    if (!exam) {
      res.status(404).json({ error: 'Examination not found or not published.' });
      return;
    }

    const sections = await db
      .select({
        id: examSections.id,
        name: examSections.name,
        displayOrder: examSections.displayOrder,
        instructions: examSections.instructions,
        durationMinutes: examSections.durationMinutes,
      })
      .from(examSections)
      .where(eq(examSections.examId, exam.id))
      .orderBy(examSections.displayOrder);

    const sectionCounts = await db
      .select({
        sectionId: examQuestions.sectionId,
        count: sql<number>`count(*)::int`,
        marks: sql<number>`coalesce(sum(coalesce(${examQuestions.marksOverride}, ${questions.defaultCorrectMarks})), 0)::float`,
      })
      .from(examQuestions)
      .innerJoin(questions, eq(examQuestions.questionId, questions.id))
      .where(eq(examQuestions.examId, exam.id))
      .groupBy(examQuestions.sectionId);

    const countMap = new Map(sectionCounts.map((c) => [c.sectionId, c]));

    res.json({
      exam,
      sections: sections.map((s) => ({
        ...s,
        questionCount: countMap.get(s.id)?.count ?? 0,
        sectionMarks: countMap.get(s.id)?.marks ?? 0,
      })),
    });
  } catch (error) {
    console.error('Failed to load exam instructions:', error);
    res.status(500).json({ error: 'Unable to load examination details.' });
  }
});

// Current authenticated user profile
studentRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCurriculumSeeded();
    const adminExists = await hasAnyAdmin();
    res.json({ profile: req.profile, adminExists });
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

studentRouter.patch('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details supplied.' });
      return;
    }

    const data = parsed.data;
    const [updated] = await db
      .update(profiles)
      .set({
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.grade !== undefined ? { grade: data.grade } : {}),
        ...(data.school !== undefined ? { school: data.school } : {}),
        ...(data.targetExam !== undefined ? { targetExam: data.targetExam } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, req.profile!.id))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Unable to save profile updates.' });
  }
});

// One-time administrator bootstrap when zero admins exist in the database
studentRouter.post('/admin/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = claimAdminSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const adminExists = await hasAnyAdmin();
    if (adminExists) {
      res.status(403).json({
        error: 'An administrator account is already configured. Ask an existing administrator for access.',
      });
      return;
    }

    const configuredCode = (process.env['ADMIN_SETUP_CODE'] ?? '').trim();
    if (configuredCode) {
      const provided = (parsed.data.setupCode ?? '').trim();
      const a = Buffer.from(configuredCode);
      const b = Buffer.from(provided);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'Invalid administrator setup code.' });
        return;
      }
    }

    const [updated] = await db
      .update(profiles)
      .set({ role: 'admin', updatedAt: new Date() })
      .where(eq(profiles.id, req.profile!.id))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Admin bootstrap failed:', error);
    res.status(500).json({ error: 'Unable to initialize administrator access.' });
  }
});

// Student Dashboard aggregation (strictly real DB records, no fabricated stats)
studentRouter.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.profile!.id;
    const gradeFilter = req.profile!.grade;
    const warnings: string[] = [];

    try {
      await ensureCurriculumSeeded();
    } catch (seedErr) {
      console.error('Dashboard curriculum check warning:', seedErr);
      warnings.push('Curriculum check could not finish; some test listings may be delayed.');
    }

    const myResults = await db
      .select({
        result: results,
        examTitle: exams.title,
        category: exams.category,
        grade: exams.grade,
        examType: exams.examType,
        solutionsVisible: exams.solutionsVisible,
        resultReleaseMode: exams.resultReleaseMode,
      })
      .from(results)
      .innerJoin(exams, eq(results.examId, exams.id))
      .where(eq(results.userId, userId))
      .orderBy(desc(results.gradedAt));

    const stillActive: Array<{
      id: string;
      examId: number;
      examTitle: string;
      mode: string;
      startedAt: Date;
      endsAt: Date;
    }> = [];

    try {
      const activeAttempts = await db
        .select({
          id: attempts.id,
          examId: attempts.examId,
          examTitle: exams.title,
          mode: attempts.mode,
          startedAt: attempts.startedAt,
          endsAt: attempts.endsAt,
        })
        .from(attempts)
        .innerJoin(exams, eq(attempts.examId, exams.id))
        .where(and(eq(attempts.userId, userId), eq(attempts.status, 'in_progress')))
        .orderBy(desc(attempts.startedAt));

      // Auto-grade any expired active timed attempts without crashing the dashboard
      const now = new Date();
      for (const att of activeAttempts) {
        if (att.mode === 'timed' && att.endsAt && now >= new Date(att.endsAt)) {
          try {
            await gradeAndFinalizeAttempt(att.id, 'auto_submitted');
          } catch (gradeErr) {
            console.error(`Auto-grade failed for expired attempt ${att.id}:`, gradeErr);
            warnings.push('An expired examination could not be auto-submitted yet.');
          }
        } else {
          stillActive.push(att);
        }
      }
    } catch (attErr) {
      console.error('Dashboard activeAttempts query failed:', attErr);
      warnings.push('In-progress examinations could not be loaded right now.');
    }

    const totalTests = myResults.length;
    const highestScore =
      totalTests > 0 ? Math.max(...myResults.map((r) => r.result.marksObtained)) : 0;
    const avgScore =
      totalTests > 0
        ? Number(
            (myResults.reduce((acc, r) => acc + r.result.marksObtained, 0) / totalTests).toFixed(1)
          )
        : 0;
    const totalCorrect = myResults.reduce((acc, r) => acc + r.result.correctCount, 0);
    const totalIncorrect = myResults.reduce((acc, r) => acc + r.result.incorrectCount, 0);
    const accuracy =
      totalCorrect + totalIncorrect > 0
        ? Number(((totalCorrect / (totalCorrect + totalIncorrect)) * 100).toFixed(1))
        : 0;

    // Aggregate subject-wise and weak topic metrics from real results
    const subjectAgg = new Map<
      string,
      { subject: string; marksObtained: number; totalMarks: number; correct: number; incorrect: number }
    >();
    const topicAgg = new Map<
      string,
      { topic: string; subject: string; correct: number; incorrect: number; total: number }
    >();

    for (const row of myResults) {
      const subList = Array.isArray(row.result.subjectBreakdown)
        ? row.result.subjectBreakdown
        : [];
      for (const s of subList) {
        if (!s || !s.subjectName) continue;
        const cur = subjectAgg.get(s.subjectName) ?? {
          subject: s.subjectName,
          marksObtained: 0,
          totalMarks: 0,
          correct: 0,
          incorrect: 0,
        };
        cur.marksObtained += Number(s.marksObtained) || 0;
        cur.totalMarks += Number(s.totalMarks) || 0;
        cur.correct += Number(s.correct) || 0;
        cur.incorrect += Number(s.incorrect) || 0;
        subjectAgg.set(s.subjectName, cur);
      }

      const topicList = Array.isArray(row.result.topicBreakdown)
        ? row.result.topicBreakdown
        : [];
      for (const t of topicList) {
        if (!t || !t.subjectName || !t.topic) continue;
        const key = `${t.subjectName}::${t.topic}`;
        const cur = topicAgg.get(key) ?? {
          topic: t.topic,
          subject: t.subjectName,
          correct: 0,
          incorrect: 0,
          total: 0,
        };
        cur.correct += Number(t.correct) || 0;
        cur.incorrect += Number(t.incorrect) || 0;
        cur.total += Number(t.total) || 0;
        topicAgg.set(key, cur);
      }
    }

    const subjectPerformance = Array.from(subjectAgg.values()).map((s) => ({
      ...s,
      accuracy:
        s.correct + s.incorrect > 0
          ? Number(((s.correct / (s.correct + s.incorrect)) * 100).toFixed(1))
          : 0,
      percentage:
        s.totalMarks > 0 ? Number(Math.max(0, (s.marksObtained / s.totalMarks) * 100).toFixed(1)) : 0,
    }));

    const weakTopics = Array.from(topicAgg.values())
      .filter((t) => t.incorrect > 0)
      .map((t) => ({
        ...t,
        accuracy:
          t.correct + t.incorrect > 0
            ? Number(((t.correct / (t.correct + t.incorrect)) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 5);

    let availableExams: Array<{
      id: number;
      title: string;
      grade: number;
      category: string;
      examType: string;
      durationMinutes: number;
      totalMarks: number;
      totalQuestions: number;
      isDailyChallenge: boolean;
    }> = [];
    try {
      availableExams = await db
        .select({
          id: exams.id,
          title: exams.title,
          grade: exams.grade,
          category: exams.category,
          examType: exams.examType,
          durationMinutes: exams.durationMinutes,
          totalMarks: exams.totalMarks,
          totalQuestions: exams.totalQuestions,
          isDailyChallenge: exams.isDailyChallenge,
        })
        .from(exams)
        .where(
          gradeFilter && [6, 9, 11, 12].includes(gradeFilter)
            ? and(
                eq(exams.isPublished, true),
                eq(exams.isCustomGenerated, false),
                eq(exams.grade, gradeFilter)
              )
            : and(eq(exams.isPublished, true), eq(exams.isCustomGenerated, false))
        )
        .orderBy(desc(exams.isDailyChallenge), desc(exams.createdAt))
        .limit(8);
    } catch (examErr) {
      console.error('Dashboard availableExams query failed:', examErr);
      warnings.push('Available mock tests could not be loaded right now.');
    }

    let notifRows: Array<typeof notifications.$inferSelect> = [];
    try {
      notifRows = await db
        .select()
        .from(notifications)
        .where(or(eq(notifications.userId, userId), isNull(notifications.userId)))
        .orderBy(desc(notifications.createdAt))
        .limit(8);
    } catch (notifErr) {
      console.error('Dashboard notifications query failed:', notifErr);
      warnings.push('Notifications could not be loaded right now.');
    }

    let bookmarksCount = 0;
    try {
      const [bookmarkCountRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(bookmarks)
        .where(eq(bookmarks.userId, userId));
      bookmarksCount = bookmarkCountRow?.count ?? 0;
    } catch (bmErr) {
      console.error('Dashboard bookmarks count query failed:', bmErr);
    }

    res.json({
      stats: {
        totalTests,
        highestScore,
        avgScore,
        accuracy,
        bookmarksCount,
      },
      activeAttempts: stillActive,
      recentTests: myResults.slice(0, 6).map((r) => ({
        attemptId: r.result.attemptId,
        examId: r.result.examId,
        examTitle: r.examTitle,
        category: r.category,
        grade: r.grade,
        marksObtained: r.result.marksObtained,
        totalMarks: r.result.totalMarks,
        accuracyPercent: r.result.accuracyPercent,
        gradedAt: r.result.gradedAt,
      })),
      subjectPerformance,
      weakTopics,
      availableExams,
      notifications: notifRows,
      warnings,
    });
  } catch (error) {
    console.error('Failed to load dashboard:', error);
    res.status(500).json({
      error: 'Unable to load dashboard analytics from the database. Please try again shortly.',
    });
  }
});

// Question of the Day (answer key withheld until student submits a guess!)
studentRouter.get('/daily-question', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCurriculumSeeded();
    const gradeParam = req.query['grade'] ? Number(req.query['grade']) : req.profile?.grade;
    const conditions = [
      eq(questions.verificationStatus, 'verified'),
      eq(questions.isDailyEligible, true),
    ];
    if (gradeParam === 6 || gradeParam === 9) conditions.push(eq(questions.grade, gradeParam));

    const pool = await db
      .select({
        id: questions.id,
        grade: questions.grade,
        category: questions.category,
        topic: questions.topic,
        questionType: questions.questionType,
        difficulty: questions.difficulty,
        prompt: questions.prompt,
        imageUrl: questions.imageUrl,
        subjectName: subjects.name,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(and(...conditions))
      .orderBy(questions.id);

    if (pool.length === 0) {
      res.json({ question: null });
      return;
    }

    const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    const q = pool[dayIndex % pool.length];
    const opts = await db
      .select({
        optionKey: questionOptions.optionKey,
        optionText: questionOptions.optionText,
        imageUrl: questionOptions.imageUrl,
      })
      .from(questionOptions)
      .where(eq(questionOptions.questionId, q.id))
      .orderBy(questionOptions.displayOrder);

    res.json({ question: { ...q, options: opts } });
  } catch (error) {
    console.error('Daily question error:', error);
    res.status(500).json({ error: 'Unable to load Question of the Day.' });
  }
});

studentRouter.post('/daily-question/:id/check', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid question ID.' });
      return;
    }
    const bodySchema = z.object({
      selectedOptionKeys: z.array(z.string()).default([]),
      numericalAnswer: z.string().nullable().optional(),
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid answer format.' });
      return;
    }

    const [q] = await db.select().from(questions).where(eq(questions.id, id)).limit(1);
    const [key] = await db
      .select()
      .from(questionAnswerKeys)
      .where(eq(questionAnswerKeys.questionId, id))
      .limit(1);

    if (!q || !key) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    let isCorrect = false;
    if (q.questionType === 'numerical') {
      const val = Number((parsed.data.numericalAnswer ?? '').trim());
      if (Number.isFinite(val) && key.correctNumericalAnswer !== null) {
        isCorrect = Math.abs(val - key.correctNumericalAnswer) <= (q.numericalTolerance ?? 0.01);
      }
    } else {
      const sa = Array.from(new Set(parsed.data.selectedOptionKeys.map((x) => x.toUpperCase()))).sort();
      const sb = Array.from(new Set((key.correctOptionKeys ?? []).map((x) => x.toUpperCase()))).sort();
      isCorrect = sa.length === sb.length && sa.every((v, i) => v === sb[i]);
    }

    res.json({
      isCorrect,
      correctOptionKeys: key.correctOptionKeys,
      correctNumericalAnswer: key.correctNumericalAnswer,
      explanation: key.explanation,
    });
  } catch (error) {
    console.error('Daily question check failed:', error);
    res.status(500).json({ error: 'Unable to check answer.' });
  }
});

// Start or resume an examination attempt (server-authoritative start & end timestamps)
studentRouter.post('/attempts/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = startAttemptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid exam start parameters.' });
      return;
    }

    const { examId, mode } = parsed.data;
    const [exam] = await db
      .select()
      .from(exams)
      .where(eq(exams.id, examId))
      .limit(1);

    const canAccess =
      exam &&
      ((exam.isPublished && !exam.isCustomGenerated) ||
        (exam.isCustomGenerated && exam.createdForUserId === req.profile!.id) ||
        req.profile!.role === 'admin');

    if (!exam || !canAccess) {
      res.status(404).json({ error: 'Examination not found or not available.' });
      return;
    }

    const now = new Date();
    if (exam.startDate && now < new Date(exam.startDate)) {
      res.status(403).json({ error: 'This examination has not started yet.' });
      return;
    }
    if (exam.endDate && now > new Date(exam.endDate)) {
      res.status(403).json({ error: 'The window for this examination has closed.' });
      return;
    }

    // Resume existing in-progress attempt if present (prevents resetting timer!)
    const [existing] = await db
      .select()
      .from(attempts)
      .where(
        and(
          eq(attempts.examId, examId),
          eq(attempts.userId, req.profile!.id),
          eq(attempts.status, 'in_progress')
        )
      )
      .orderBy(desc(attempts.startedAt))
      .limit(1);

    if (existing) {
      if (existing.mode === 'timed' && now >= new Date(existing.endsAt)) {
        await gradeAndFinalizeAttempt(existing.id, 'auto_submitted');
        res.status(409).json({
          error: 'Your previous attempt expired and has been automatically submitted.',
          attemptId: existing.id,
          autoSubmitted: true,
        });
        return;
      }
      res.json({ attemptId: existing.id, resumed: true });
      return;
    }

    const attemptId = crypto.randomUUID();
    const durationSeconds = mode === 'practice' ? 60 * 60 * 12 : exam.durationMinutes * 60;
    const endsAt = new Date(now.getTime() + durationSeconds * 1000);

    await db.insert(attempts).values({
      id: attemptId,
      examId: exam.id,
      userId: req.profile!.id,
      mode,
      status: 'in_progress',
      startedAt: now,
      endsAt,
      durationSeconds,
      currentQuestionOrder: 1,
      configSnapshot: {
        academicLevel: exam.academicLevel ?? 'school',
        grade: exam.grade,
        category: exam.category,
        totalQuestions: exam.totalQuestions,
        totalMarks: exam.totalMarks,
        durationMinutes: exam.durationMinutes,
        durationOverrideApplied: false,
        correctMarks: exam.defaultCorrectMarks,
        incorrectMarks: exam.defaultIncorrectMarks,
        capturedAt: now.toISOString(),
      },
    });

    res.status(201).json({ attemptId, resumed: false });
  } catch (error) {
    console.error('Failed to start attempt:', error);
    res.status(500).json({ error: 'Unable to start examination.' });
  }
});

// Load active attempt questions & saved responses (STRICTLY NO ANSWER KEYS!)
studentRouter.get('/attempts/:attemptId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const [attempt] = await db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      res.status(404).json({ error: 'Examination attempt not found.' });
      return;
    }

    if (attempt.userId !== req.profile!.id && req.profile!.role !== 'admin') {
      res.status(403).json({ error: 'You are not authorized to access this attempt.' });
      return;
    }

    const now = new Date();
    if (
      attempt.status === 'in_progress' &&
      attempt.mode === 'timed' &&
      now >= new Date(attempt.endsAt)
    ) {
      await gradeAndFinalizeAttempt(attemptId, 'auto_submitted');
      res.json({ status: 'auto_submitted', attemptId, serverNow: now.toISOString() });
      return;
    }

    if (attempt.status !== 'in_progress') {
      res.json({ status: attempt.status, attemptId, serverNow: now.toISOString() });
      return;
    }

    const [exam] = await db
      .select({
        id: exams.id,
        title: exams.title,
        grade: exams.grade,
        category: exams.category,
        examType: exams.examType,
        durationMinutes: exams.durationMinutes,
        totalMarks: exams.totalMarks,
        defaultCorrectMarks: exams.defaultCorrectMarks,
        defaultIncorrectMarks: exams.defaultIncorrectMarks,
        defaultUnattemptedMarks: exams.defaultUnattemptedMarks,
      })
      .from(exams)
      .where(eq(exams.id, attempt.examId))
      .limit(1);

    const sections = await db
      .select({
        id: examSections.id,
        name: examSections.name,
        displayOrder: examSections.displayOrder,
      })
      .from(examSections)
      .where(eq(examSections.examId, attempt.examId))
      .orderBy(examSections.displayOrder);

    const eqRows = await db
      .select({
        order: examQuestions.questionOrder,
        sectionId: examQuestions.sectionId,
        marksOverride: examQuestions.marksOverride,
        negativeMarksOverride: examQuestions.negativeMarksOverride,
        unattemptedMarksOverride: examQuestions.unattemptedMarksOverride,
        questionId: questions.id,
        subjectName: subjects.name,
        questionType: questions.questionType,
        difficulty: questions.difficulty,
        prompt: questions.prompt,
        imageUrl: questions.imageUrl,
        diagramCaption: questions.diagramCaption,
        defaultCorrectMarks: questions.defaultCorrectMarks,
        defaultIncorrectMarks: questions.defaultIncorrectMarks,
        defaultUnattemptedMarks: questions.defaultUnattemptedMarks,
      })
      .from(examQuestions)
      .innerJoin(questions, eq(examQuestions.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(eq(examQuestions.examId, attempt.examId))
      .orderBy(examQuestions.questionOrder);

    const qIds = eqRows.map((r) => r.questionId);
    const optRows =
      qIds.length > 0
        ? await db
            .select({
              questionId: questionOptions.questionId,
              optionKey: questionOptions.optionKey,
              optionText: questionOptions.optionText,
              imageUrl: questionOptions.imageUrl,
              displayOrder: questionOptions.displayOrder,
            })
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qIds))
            .orderBy(questionOptions.displayOrder)
        : [];

    const optMap = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optMap.get(o.questionId) ?? [];
      list.push(o);
      optMap.set(o.questionId, list);
    }

    const respRows = await db
      .select({
        questionId: responses.questionId,
        selectedOptionKeys: responses.selectedOptionKeys,
        numericalAnswer: responses.numericalAnswer,
        status: responses.status,
        timeSpentSeconds: responses.timeSpentSeconds,
        savedAt: responses.savedAt,
      })
      .from(responses)
      .where(eq(responses.attemptId, attemptId));

    const myBookmarks = await db
      .select({ questionId: bookmarks.questionId })
      .from(bookmarks)
      .where(eq(bookmarks.userId, req.profile!.id));
    const bookmarkedSet = new Set(myBookmarks.map((b) => b.questionId));

    const monitoringPolicy = await getMonitoringPolicy();

    res.json({
      status: attempt.status,
      serverNow: now.toISOString(),
      attempt: {
        id: attempt.id,
        mode: attempt.mode,
        startedAt: attempt.startedAt,
        endsAt: attempt.endsAt,
        durationSeconds: attempt.durationSeconds,
        currentQuestionOrder: attempt.currentQuestionOrder,
      },
      monitoring: {
        enabled: monitoringPolicy.enabled,
        interruptionCount: attempt.monitoringInterruptionCount,
        warningLevel: attempt.monitoringWarningLevel,
        flagged: attempt.monitoringFlagged,
        reviewStatus: attempt.monitoringReviewStatus,
        policy: monitoringPolicy,
      },
      exam,
      sections,
      questions: eqRows.map((r) => ({
        questionId: r.questionId,
        order: r.order,
        sectionId: r.sectionId,
        subjectName: r.subjectName,
        questionType: r.questionType,
        difficulty: r.difficulty,
        prompt: r.prompt,
        imageUrl: r.imageUrl,
        diagramCaption: r.diagramCaption,
        correctMarks: r.marksOverride ?? r.defaultCorrectMarks,
        incorrectMarks: r.negativeMarksOverride ?? r.defaultIncorrectMarks,
        unattemptedMarks: r.unattemptedMarksOverride ?? r.defaultUnattemptedMarks,
        isBookmarked: bookmarkedSet.has(r.questionId),
        options: (optMap.get(r.questionId) ?? []).map((o) => ({
          optionKey: o.optionKey,
          optionText: o.optionText,
          imageUrl: o.imageUrl,
        })),
      })),
      responses: respRows,
    });
  } catch (error) {
    console.error('Failed to load attempt:', error);
    res.status(500).json({ error: 'Unable to load examination session.' });
  }
});

// Autosave a response for a question
studentRouter.put('/attempts/:attemptId/responses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const parsed = saveResponseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid response data.' });
      return;
    }

    const [attempt] = await db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }
    if (attempt.userId !== req.profile!.id) {
      res.status(403).json({ error: 'Unauthorized to modify this attempt.' });
      return;
    }
    if (attempt.status !== 'in_progress') {
      res.status(409).json({ error: 'This examination has already been submitted.' });
      return;
    }

    const now = new Date();
    if (attempt.mode === 'timed' && now >= new Date(attempt.endsAt)) {
      await gradeAndFinalizeAttempt(attemptId, 'auto_submitted');
      res.status(409).json({ error: 'Time expired. Attempt automatically submitted.', autoSubmitted: true });
      return;
    }

    const { questionId, selectedOptionKeys, numericalAnswer, status, timeSpentSeconds, currentQuestionOrder } =
      parsed.data;

    // Verify question belongs to this exam
    const [validLink] = await db
      .select({ id: examQuestions.id })
      .from(examQuestions)
      .where(and(eq(examQuestions.examId, attempt.examId), eq(examQuestions.questionId, questionId)))
      .limit(1);
    if (!validLink) {
      res.status(400).json({ error: 'Question does not belong to this examination.' });
      return;
    }

    const [saved] = await db
      .insert(responses)
      .values({
        attemptId,
        questionId,
        selectedOptionKeys,
        numericalAnswer: numericalAnswer ?? null,
        status,
        timeSpentSeconds: timeSpentSeconds ?? 0,
        savedAt: now,
      })
      .onConflictDoUpdate({
        target: [responses.attemptId, responses.questionId],
        set: {
          selectedOptionKeys,
          numericalAnswer: numericalAnswer ?? null,
          status,
          ...(timeSpentSeconds !== undefined ? { timeSpentSeconds } : {}),
          savedAt: now,
        },
      })
      .returning();

    await db
      .update(attempts)
      .set({
        lastActivityAt: now,
        ...(currentQuestionOrder !== undefined ? { currentQuestionOrder } : {}),
      })
      .where(eq(attempts.id, attemptId));

    res.json({ saved, serverNow: now.toISOString() });
  } catch (error) {
    console.error('Failed to save response:', error);
    res.status(500).json({ error: 'Unable to save response. Please retry.' });
  }
});

// Submit attempt & trigger server-side grading
studentRouter.post('/attempts/:attemptId/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const [attempt] = await db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }
    if (attempt.userId !== req.profile!.id && req.profile!.role !== 'admin') {
      res.status(403).json({ error: 'Unauthorized to submit this attempt.' });
      return;
    }

    const isAuto = attempt.mode === 'timed' && new Date() >= new Date(attempt.endsAt);
    const outcome = await gradeAndFinalizeAttempt(attemptId, isAuto ? 'auto_submitted' : 'submitted');

    res.json({
      attemptId,
      status: outcome.attempt.status,
      alreadySubmitted: outcome.alreadySubmitted,
      marksObtained: outcome.result.marksObtained,
      totalMarks: outcome.result.totalMarks,
    });
  } catch (error) {
    console.error('Submit attempt error:', error);
    res.status(500).json({ error: 'Unable to submit and grade examination.' });
  }
});

// Detailed result & answer review (respecting solution visibility settings)
studentRouter.get('/results/:attemptId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const [attempt] = await db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }
    if (attempt.userId !== req.profile!.id && req.profile!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to view this result.' });
      return;
    }

    let [resultRow] = await db
      .select()
      .from(results)
      .where(eq(results.attemptId, attemptId))
      .limit(1);

    if (!resultRow && attempt.status === 'in_progress') {
      res.status(409).json({ error: 'Examination is still in progress.' });
      return;
    }
    if (!resultRow) {
      const graded = await gradeAndFinalizeAttempt(attemptId, 'submitted');
      resultRow = graded.result;
    }

    const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId)).limit(1);
    if (!exam) {
      res.status(404).json({ error: 'Examination not found.' });
      return;
    }

    const solutionsAllowed = canStudentViewSolutions(exam, req.profile!.role);
    const resultReleased =
      req.profile!.role === 'admin' ||
      exam.resultReleaseMode === 'immediate' ||
      resultRow.releasedAt !== null ||
      (exam.resultReleaseMode === 'after_end' && (!exam.endDate || new Date() >= new Date(exam.endDate)));

    if (!resultReleased) {
      res.json({
        released: false,
        solutionsAllowed: false,
        attempt: { id: attempt.id, status: attempt.status, submittedAt: attempt.submittedAt },
        exam: { id: exam.id, title: exam.title, grade: exam.grade, category: exam.category },
      });
      return;
    }

    const eqRows = await db
      .select({
        order: examQuestions.questionOrder,
        marksOverride: examQuestions.marksOverride,
        negativeMarksOverride: examQuestions.negativeMarksOverride,
        question: questions,
        subjectName: subjects.name,
      })
      .from(examQuestions)
      .innerJoin(questions, eq(examQuestions.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(eq(examQuestions.examId, exam.id))
      .orderBy(examQuestions.questionOrder);

    const qIds = eqRows.map((r) => r.question.id);
    const optRows =
      qIds.length > 0
        ? await db
            .select()
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qIds))
            .orderBy(questionOptions.displayOrder)
        : [];
    const optMap = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optMap.get(o.questionId) ?? [];
      list.push(o);
      optMap.set(o.questionId, list);
    }

    const respRows = await db
      .select()
      .from(responses)
      .where(eq(responses.attemptId, attemptId));
    const respMap = new Map(respRows.map((r) => [r.questionId, r]));

    const keyRows =
      solutionsAllowed && qIds.length > 0
        ? await db
            .select()
            .from(questionAnswerKeys)
            .where(inArray(questionAnswerKeys.questionId, qIds))
        : [];
    const keyMap = new Map(keyRows.map((k) => [k.questionId, k]));

    const reviewQuestions = eqRows.map((r) => {
      const q = r.question;
      const resp = respMap.get(q.id);
      const key = keyMap.get(q.id);
      const posMarks = r.marksOverride ?? q.defaultCorrectMarks;
      const negMarks = r.negativeMarksOverride ?? q.defaultIncorrectMarks;

      let outcome: 'correct' | 'incorrect' | 'unattempted' = 'unattempted';
      let marksAwarded = 0;

      const hasOpt = resp && resp.selectedOptionKeys.length > 0;
      const hasNum = resp && resp.numericalAnswer !== null && resp.numericalAnswer.trim() !== '';
      const isAttempted = q.questionType === 'numerical' ? Boolean(hasNum) : Boolean(hasOpt);

      if (isAttempted && key) {
        let ok = false;
        if (q.questionType === 'numerical') {
          const val = Number(resp!.numericalAnswer!.trim());
          if (Number.isFinite(val) && key.correctNumericalAnswer !== null) {
            ok = Math.abs(val - key.correctNumericalAnswer) <= (q.numericalTolerance ?? 0.01);
          }
        } else {
          const sa = Array.from(new Set(resp!.selectedOptionKeys.map((x) => x.toUpperCase()))).sort();
          const sb = Array.from(new Set((key.correctOptionKeys ?? []).map((x) => x.toUpperCase()))).sort();
          ok = sa.length === sb.length && sa.every((v, i) => v === sb[i]);
        }
        outcome = ok ? 'correct' : 'incorrect';
        marksAwarded = ok ? posMarks : negMarks;
      }

      return {
        order: r.order,
        questionId: q.id,
        subjectName: r.subjectName,
        topic: q.topic,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        imageUrl: q.imageUrl,
        options: (optMap.get(q.id) ?? []).map((o) => ({
          optionKey: o.optionKey,
          optionText: o.optionText,
          imageUrl: o.imageUrl,
        })),
        studentSelectedOptionKeys: resp?.selectedOptionKeys ?? [],
        studentNumericalAnswer: resp?.numericalAnswer ?? null,
        timeSpentSeconds: resp?.timeSpentSeconds ?? 0,
        outcome: solutionsAllowed ? outcome : null,
        marksAwarded: solutionsAllowed ? marksAwarded : null,
        correctMarks: posMarks,
        incorrectMarks: negMarks,
        ...(solutionsAllowed && key
          ? {
              correctOptionKeys: key.correctOptionKeys,
              correctNumericalAnswer: key.correctNumericalAnswer,
              explanation: key.explanation,
            }
          : {}),
      };
    });

    res.json({
      released: true,
      solutionsAllowed,
      attempt: {
        id: attempt.id,
        mode: attempt.mode,
        status: attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
      },
      exam: {
        id: exam.id,
        title: exam.title,
        grade: exam.grade,
        category: exam.category,
        examType: exam.examType,
        durationMinutes: exam.durationMinutes,
      },
      result: resultRow,
      questions: reviewQuestions,
    });
  } catch (error) {
    console.error('Failed to load result:', error);
    res.status(500).json({ error: 'Unable to load examination result.' });
  }
});

// History
studentRouter.get('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        attemptId: results.attemptId,
        examId: results.examId,
        examTitle: exams.title,
        grade: exams.grade,
        category: exams.category,
        examType: exams.examType,
        marksObtained: results.marksObtained,
        totalMarks: results.totalMarks,
        correctCount: results.correctCount,
        incorrectCount: results.incorrectCount,
        unattemptedCount: results.unattemptedCount,
        accuracyPercent: results.accuracyPercent,
        totalTimeSeconds: results.totalTimeSeconds,
        gradedAt: results.gradedAt,
      })
      .from(results)
      .innerJoin(exams, eq(results.examId, exams.id))
      .where(eq(results.userId, req.profile!.id))
      .orderBy(desc(results.gradedAt));

    res.json({ history: rows });
  } catch (error) {
    console.error('History load failed:', error);
    res.status(500).json({ error: 'Unable to load examination history.' });
  }
});

// Bookmarks
studentRouter.get('/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: bookmarks.id,
        note: bookmarks.note,
        createdAt: bookmarks.createdAt,
        questionId: questions.id,
        grade: questions.grade,
        category: questions.category,
        topic: questions.topic,
        difficulty: questions.difficulty,
        questionType: questions.questionType,
        prompt: questions.prompt,
        imageUrl: questions.imageUrl,
        subjectName: subjects.name,
      })
      .from(bookmarks)
      .innerJoin(questions, eq(bookmarks.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(eq(bookmarks.userId, req.profile!.id))
      .orderBy(desc(bookmarks.createdAt));

    const qIds = rows.map((r) => r.questionId);
    const opts =
      qIds.length > 0
        ? await db
            .select()
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qIds))
            .orderBy(questionOptions.displayOrder)
        : [];
    const optMap = new Map<number, typeof opts>();
    for (const o of opts) {
      const list = optMap.get(o.questionId) ?? [];
      list.push(o);
      optMap.set(o.questionId, list);
    }

    res.json({
      bookmarks: rows.map((r) => ({
        ...r,
        options: (optMap.get(r.questionId) ?? []).map((o) => ({
          optionKey: o.optionKey,
          optionText: o.optionText,
        })),
      })),
    });
  } catch (error) {
    console.error('Bookmarks load failed:', error);
    res.status(500).json({ error: 'Unable to load bookmarked questions.' });
  }
});

studentRouter.post('/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = bookmarkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bookmark payload.' });
      return;
    }

    const [saved] = await db
      .insert(bookmarks)
      .values({
        userId: req.profile!.id,
        questionId: parsed.data.questionId,
        note: parsed.data.note ?? '',
      })
      .onConflictDoUpdate({
        target: [bookmarks.userId, bookmarks.questionId],
        set: { note: parsed.data.note ?? '' },
      })
      .returning();

    res.status(201).json({ bookmark: saved });
  } catch (error) {
    console.error('Bookmark save failed:', error);
    res.status(500).json({ error: 'Unable to save bookmark.' });
  }
});

studentRouter.delete('/bookmarks/:questionId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const questionId = Number(req.params['questionId']);
    if (!Number.isInteger(questionId) || questionId <= 0) {
      res.status(400).json({ error: 'Invalid question ID.' });
      return;
    }
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.userId, req.profile!.id), eq(bookmarks.questionId, questionId)));
    res.json({ removed: true });
  } catch (error) {
    console.error('Bookmark remove failed:', error);
    res.status(500).json({ error: 'Unable to remove bookmark.' });
  }
});

// Optional Leaderboard (only real student attempts; respects leaderboard setting)
studentRouter.get('/leaderboard', requireAuth, async (_req, res) => {
  try {
    const [setting] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.key, 'general'))
      .limit(1);

    if (setting?.value && setting.value['leaderboardEnabled'] === false) {
      res.json({ enabled: false, entries: [] });
      return;
    }

    const rows = await db
      .select({
        userId: profiles.id,
        fullName: profiles.fullName,
        grade: profiles.grade,
        attemptsCount: sql<number>`count(${results.id})::int`,
        avgScore: sql<number>`round(avg(${results.marksObtained})::numeric, 1)::float`,
        avgAccuracy: sql<number>`round(avg(${results.accuracyPercent})::numeric, 1)::float`,
      })
      .from(results)
      .innerJoin(profiles, eq(results.userId, profiles.id))
      .groupBy(profiles.id, profiles.fullName, profiles.grade)
      .orderBy(sql`avg(${results.accuracyPercent}) desc`, sql`count(${results.id}) desc`)
      .limit(20);

    res.json({ enabled: true, entries: rows });
  } catch (error) {
    console.error('Leaderboard error:', error);
    res.status(500).json({ error: 'Unable to load leaderboard.' });
  }
});

// Untimed practice questions search/filter (no answer keys returned in list)
studentRouter.get('/practice/questions', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCurriculumSeeded();
    const gradeParam = req.query['grade'] ? Number(req.query['grade']) : undefined;
    const categoryParam = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
    const subjectIdParam = req.query['subjectId'] ? Number(req.query['subjectId']) : undefined;
    const difficultyParam = typeof req.query['difficulty'] === 'string' ? req.query['difficulty'] : undefined;
    const searchParam = typeof req.query['search'] === 'string' ? req.query['search'].trim().toLowerCase() : '';

    const conditions = [eq(questions.verificationStatus, 'verified')];
    if (gradeParam && [6, 9, 11, 12].includes(gradeParam)) conditions.push(eq(questions.grade, gradeParam));
    if (categoryParam && ['dav_olympiad', 'jee_main', 'jee_advanced', 'olympiad'].includes(categoryParam)) {
      conditions.push(eq(questions.category, categoryParam));
    }
    if (subjectIdParam && Number.isInteger(subjectIdParam)) {
      conditions.push(eq(questions.subjectId, subjectIdParam));
    }
    if (difficultyParam && ['easy', 'medium', 'hard'].includes(difficultyParam)) {
      conditions.push(eq(questions.difficulty, difficultyParam));
    }

    const qRows = await db
      .select({
        id: questions.id,
        grade: questions.grade,
        category: questions.category,
        subjectId: questions.subjectId,
        subjectName: subjects.name,
        chapterId: questions.chapterId,
        topic: questions.topic,
        questionType: questions.questionType,
        difficulty: questions.difficulty,
        prompt: questions.prompt,
        imageUrl: questions.imageUrl,
        sourceName: questions.sourceName,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(and(...conditions))
      .orderBy(desc(questions.createdAt))
      .limit(50);

    const filtered = searchParam
      ? qRows.filter(
          (q) =>
            q.prompt.toLowerCase().includes(searchParam) ||
            (q.topic ?? '').toLowerCase().includes(searchParam) ||
            q.subjectName.toLowerCase().includes(searchParam)
        )
      : qRows;

    const qIds = filtered.map((q) => q.id);
    const optRows =
      qIds.length > 0
        ? await db
            .select()
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qIds))
            .orderBy(questionOptions.displayOrder)
        : [];
    const optMap = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optMap.get(o.questionId) ?? [];
      list.push(o);
      optMap.set(o.questionId, list);
    }

    res.json({
      questions: filtered.map((q) => ({
        ...q,
        options: (optMap.get(q.id) ?? []).map((o) => ({
          optionKey: o.optionKey,
          optionText: o.optionText,
          imageUrl: o.imageUrl,
        })),
      })),
    });
  } catch (error) {
    console.error('Practice question list failed:', error);
    res.status(500).json({ error: 'Unable to load practice questions.' });
  }
});

// Mark notification read
studentRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.profile!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification update failed:', error);
    res.status(500).json({ error: 'Unable to mark notification read.' });
  }
});
