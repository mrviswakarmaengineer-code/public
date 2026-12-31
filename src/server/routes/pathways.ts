import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  attempts,
  chapters,
  examQuestions,
  exams,
  examSections,
  learningLessons,
  lessonProgress,
  questions,
  results,
  shortcutProgress,
  shortcuts,
  subjects,
  syllabi,
  syllabusTopics,
} from '../../db/schema.ts';
import { ensurePathwayContentSeeded } from '../../db/pathwaySeed.ts';
import {
  EXAM_PATHWAYS,
  getPathwayByKey,
  isPathwayKey,
  type PathwayDefinition,
  type PathwayKey,
} from '../../lib/pathways.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from '../../middleware/auth.ts';

export const studentPathwaysRouter = Router();
export const adminPathwaysRouter = Router();

const VALID_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

function sanitizeOptionalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function asArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

function parsePositiveInt(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function safeSeed(): Promise<void> {
  try {
    await ensurePathwayContentSeeded();
  } catch (err) {
    console.error('Pathway starter content seeding warning:', err);
  }
}

async function computePathwayCounts(p: PathwayDefinition, userId?: number) {
  const gradeNums = p.grades.map(Number);

  const [
    [lessonTotalRow],
    [shortcutTotalRow],
    [examTotalRow],
    [questionTotalRow],
    [topicTotalRow],
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(learningLessons)
      .where(and(eq(learningLessons.pathwayKey, p.key), eq(learningLessons.isPublished, true))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(shortcuts)
      .where(and(eq(shortcuts.pathwayKey, p.key), eq(shortcuts.isPublished, true))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(exams)
      .where(
        and(
          eq(exams.isPublished, true),
          eq(exams.isCustomGenerated, false),
          eq(exams.category, p.category),
          inArray(exams.grade, gradeNums)
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(questions)
      .where(
        and(
          eq(questions.category, p.category),
          inArray(questions.grade, gradeNums),
          eq(questions.verificationStatus, 'verified')
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(syllabusTopics)
      .innerJoin(syllabi, eq(syllabusTopics.syllabusId, syllabi.id))
      .where(
        and(
          eq(syllabi.category, p.category),
          inArray(syllabi.grade, gradeNums),
          eq(syllabusTopics.isActive, true),
          eq(syllabusTopics.isPublished, true)
        )
      ),
  ]);

  let completedLessonsCount = 0;
  let masteredShortcutsCount = 0;
  let attemptsCount = 0;
  let avgAccuracy = 0;

  if (userId) {
    const [[completedRow], [masteredRow], [attemptStatsRow]] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(lessonProgress)
        .innerJoin(learningLessons, eq(lessonProgress.lessonId, learningLessons.id))
        .where(
          and(
            eq(lessonProgress.userId, userId),
            eq(lessonProgress.pathwayKey, p.key),
            eq(lessonProgress.isCompleted, true),
            eq(learningLessons.pathwayKey, p.key),
            eq(learningLessons.isPublished, true)
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(shortcutProgress)
        .innerJoin(shortcuts, eq(shortcutProgress.shortcutId, shortcuts.id))
        .where(
          and(
            eq(shortcutProgress.userId, userId),
            eq(shortcutProgress.pathwayKey, p.key),
            eq(shortcutProgress.isMastered, true),
            eq(shortcuts.pathwayKey, p.key),
            eq(shortcuts.isPublished, true)
          )
        ),
      db
        .select({
          count: sql<number>`count(*)::int`,
          avgAccuracy: sql<number>`coalesce(round(avg(${results.accuracyPercent})::numeric, 1), 0)::float`,
        })
        .from(results)
        .innerJoin(exams, eq(results.examId, exams.id))
        .where(
          and(
            eq(results.userId, userId),
            eq(exams.category, p.category),
            inArray(exams.grade, gradeNums)
          )
        ),
    ]);

    completedLessonsCount = completedRow?.count ?? 0;
    masteredShortcutsCount = masteredRow?.count ?? 0;
    attemptsCount = attemptStatsRow?.count ?? 0;
    avgAccuracy = Number(attemptStatsRow?.avgAccuracy ?? 0);
  }

  return {
    lessonsCount: lessonTotalRow?.count ?? 0,
    completedLessonsCount,
    shortcutsCount: shortcutTotalRow?.count ?? 0,
    masteredShortcutsCount,
    examsCount: examTotalRow?.count ?? 0,
    verifiedQuestionsCount: questionTotalRow?.count ?? 0,
    publishedTopicsCount: topicTotalRow?.count ?? 0,
    attemptsCount,
    avgAccuracy,
  };
}

// ── STUDENT / PUBLIC PATHWAY ENDPOINTS ───────────────────────────────────────

studentPathwaysRouter.get('/pathways', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await safeSeed();
    const userId = req.profile?.id;
    const pathways = await Promise.all(
      EXAM_PATHWAYS.map(async (p) => {
        const counts = await computePathwayCounts(p, userId);
        return {
          ...p,
          ...counts,
        };
      })
    );
    res.json({ pathways });
  } catch (err) {
    console.error('GET /api/pathways error:', err);
    res.status(500).json({ error: 'Unable to load examination pathways right now.' });
  }
});

studentPathwaysRouter.get(
  '/pathways/:pathwayKey/overview',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      await safeSeed();
      const userId = req.profile?.id;
      const gradeNums = pathway.grades.map(Number);

      const counts = await computePathwayCounts(pathway, userId);

      // Isolated mock exams for this pathway ONLY
      const pathwayExams = await db
        .select({
          id: exams.id,
          title: exams.title,
          description: exams.description,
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
          and(
            eq(exams.isPublished, true),
            eq(exams.isCustomGenerated, false),
            eq(exams.category, pathway.category),
            inArray(exams.grade, gradeNums)
          )
        )
        .orderBy(desc(exams.createdAt));

      // Isolated subject-level lesson & shortcut counts
      const [lessonSubjects, shortcutSubjects] = await Promise.all([
        db
          .select({
            subjectName: learningLessons.subjectName,
            count: sql<number>`count(*)::int`,
          })
          .from(learningLessons)
          .where(
            and(
              eq(learningLessons.pathwayKey, pathway.key),
              eq(learningLessons.isPublished, true)
            )
          )
          .groupBy(learningLessons.subjectName),
        db
          .select({
            subjectName: shortcuts.subjectName,
            count: sql<number>`count(*)::int`,
          })
          .from(shortcuts)
          .where(and(eq(shortcuts.pathwayKey, pathway.key), eq(shortcuts.isPublished, true)))
          .groupBy(shortcuts.subjectName),
      ]);

      const lessonBySubj = new Map(lessonSubjects.map((r) => [r.subjectName, r.count]));
      const shortcutBySubj = new Map(shortcutSubjects.map((r) => [r.subjectName, r.count]));
      const subjectBreakdown = pathway.subjects.map((subjectName) => ({
        subject: subjectName,
        lessonsCount: lessonBySubj.get(subjectName) ?? 0,
        shortcutsCount: shortcutBySubj.get(subjectName) ?? 0,
      }));

      // Isolated student performance analytics strictly scoped to this pathway's (category, grades)
      let recentResults: Array<{
        attemptId: string;
        examId: number;
        examTitle: string;
        examType: string;
        grade: number;
        marksObtained: number;
        totalMarks: number;
        accuracyPercent: number;
        gradedAt: Date;
      }> = [];
      let subjectPerformance: Array<{
        subject: string;
        marksObtained: number;
        totalMarks: number;
        accuracy: number;
      }> = [];
      let weakTopics: Array<{
        topic: string;
        subject: string;
        correct: number;
        incorrect: number;
        accuracy: number;
      }> = [];

      if (userId) {
        const pathwayResultRows = await db
          .select({
            attemptId: results.attemptId,
            examId: results.examId,
            examTitle: exams.title,
            examType: exams.examType,
            grade: exams.grade,
            marksObtained: results.marksObtained,
            totalMarks: results.totalMarks,
            accuracyPercent: results.accuracyPercent,
            subjectBreakdown: results.subjectBreakdown,
            topicBreakdown: results.topicBreakdown,
            gradedAt: results.gradedAt,
          })
          .from(results)
          .innerJoin(exams, eq(results.examId, exams.id))
          .where(
            and(
              eq(results.userId, userId),
              eq(exams.category, pathway.category),
              inArray(exams.grade, gradeNums)
            )
          )
          .orderBy(desc(results.gradedAt))
          .limit(30);

        recentResults = pathwayResultRows.slice(0, 10).map((r) => ({
          attemptId: r.attemptId,
          examId: r.examId,
          examTitle: r.examTitle,
          examType: r.examType,
          grade: r.grade,
          marksObtained: Number(r.marksObtained ?? 0),
          totalMarks: Number(r.totalMarks ?? 0),
          accuracyPercent: Number(r.accuracyPercent ?? 0),
          gradedAt: r.gradedAt,
        }));

        const subjMap = new Map<
          string,
          { marksObtained: number; totalMarks: number; correct: number; attempted: number }
        >();
        const topicMap = new Map<
          string,
          { topic: string; subject: string; correct: number; incorrect: number }
        >();

        for (const r of pathwayResultRows) {
          for (const sb of asArray<{
            subjectName: string;
            marksObtained: number;
            totalMarks: number;
            correct: number;
            incorrect: number;
          }>(r.subjectBreakdown)) {
            if (!sb?.subjectName) continue;
            const prev = subjMap.get(sb.subjectName) ?? {
              marksObtained: 0,
              totalMarks: 0,
              correct: 0,
              attempted: 0,
            };
            prev.marksObtained += Number(sb.marksObtained ?? 0);
            prev.totalMarks += Number(sb.totalMarks ?? 0);
            prev.correct += Number(sb.correct ?? 0);
            prev.attempted += Number(sb.correct ?? 0) + Number(sb.incorrect ?? 0);
            subjMap.set(sb.subjectName, prev);
          }

          for (const tb of asArray<{
            topic: string;
            subjectName: string;
            correct: number;
            incorrect: number;
          }>(r.topicBreakdown)) {
            if (!tb?.topic) continue;
            const key = `${tb.subjectName || 'General'}::${tb.topic}`;
            const prev = topicMap.get(key) ?? {
              topic: tb.topic,
              subject: tb.subjectName || 'General',
              correct: 0,
              incorrect: 0,
            };
            prev.correct += Number(tb.correct ?? 0);
            prev.incorrect += Number(tb.incorrect ?? 0);
            topicMap.set(key, prev);
          }
        }

        subjectPerformance = Array.from(subjMap.entries()).map(([subject, s]) => ({
          subject,
          marksObtained: Number(s.marksObtained.toFixed(1)),
          totalMarks: Number(s.totalMarks.toFixed(1)),
          accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
        }));

        weakTopics = Array.from(topicMap.values())
          .map((t) => {
            const total = t.correct + t.incorrect;
            return {
              ...t,
              accuracy: total > 0 ? Math.round((t.correct / total) * 100) : 0,
            };
          })
          .filter((t) => t.correct + t.incorrect > 0 && t.accuracy < 75)
          .sort((a, b) => a.accuracy - b.accuracy)
          .slice(0, 6);
      }

      // Compute blueprint readiness from verified pathway question bank (strictly isolated)
      const verifiedBySubjectRows = await db
        .select({
          subjectName: subjects.name,
          count: sql<number>`count(*)::int`,
        })
        .from(questions)
        .innerJoin(subjects, eq(questions.subjectId, subjects.id))
        .where(
          and(
            eq(questions.category, pathway.category),
            inArray(questions.grade, gradeNums),
            eq(questions.verificationStatus, 'verified')
          )
        )
        .groupBy(subjects.name);

      const availableMap = new Map(verifiedBySubjectRows.map((r) => [r.subjectName, r.count]));
      const sectionReadiness = pathway.examBlueprint.sections.map((sec) => {
        const available = availableMap.get(sec.subject) ?? 0;
        return {
          subject: sec.subject,
          required: sec.questionCount,
          available,
          ready: available >= sec.questionCount,
        };
      });
      const canStartFullSyllabus =
        counts.verifiedQuestionsCount >= pathway.examBlueprint.totalQuestions &&
        sectionReadiness.every((s) => s.ready);

      res.json({
        pathway,
        stats: counts,
        blueprintReadiness: {
          blueprint: pathway.examBlueprint,
          sections: sectionReadiness,
          totalAvailable: counts.verifiedQuestionsCount,
          canStartFullSyllabus,
        },
        subjectBreakdown,
        exams: pathwayExams,
        recentResults,
        subjectPerformance,
        weakTopics,
      });
    } catch (err) {
      console.error('GET /api/pathways/:pathwayKey/overview error:', err);
      res.status(500).json({ error: 'Unable to load pathway overview right now.' });
    }
  }
);

studentPathwaysRouter.get(
  '/pathways/:pathwayKey/lessons',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      await safeSeed();

      const subjectFilter = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
      const chapterFilter = typeof req.query.chapter === 'string' ? req.query.chapter.trim() : '';
      const topicFilter = typeof req.query.topic === 'string' ? req.query.topic.trim() : '';
      const difficultyFilter =
        typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().toLowerCase() : '';
      const searchFilter =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const conditions = [
        eq(learningLessons.pathwayKey, pathway.key),
        eq(learningLessons.isPublished, true),
      ];
      if (subjectFilter && subjectFilter !== 'All') {
        conditions.push(eq(learningLessons.subjectName, subjectFilter));
      }
      if (chapterFilter && chapterFilter !== 'All') {
        conditions.push(eq(learningLessons.chapterName, chapterFilter));
      }
      if (topicFilter && topicFilter !== 'All') {
        conditions.push(eq(learningLessons.topicName, topicFilter));
      }
      if (
        difficultyFilter &&
        VALID_DIFFICULTIES.includes(difficultyFilter as (typeof VALID_DIFFICULTIES)[number])
      ) {
        conditions.push(eq(learningLessons.difficulty, difficultyFilter));
      }

      let rows = await db
        .select()
        .from(learningLessons)
        .where(and(...conditions))
        .orderBy(asc(learningLessons.subjectName), asc(learningLessons.displayOrder), asc(learningLessons.id));

      if (searchFilter) {
        rows = rows.filter(
          (l) =>
            l.title.toLowerCase().includes(searchFilter) ||
            l.chapterName.toLowerCase().includes(searchFilter) ||
            l.topicName.toLowerCase().includes(searchFilter) ||
            (l.summary ?? '').toLowerCase().includes(searchFilter)
        );
      }

      const completedSet = new Set<number>();
      if (req.profile?.id && rows.length > 0) {
        const progressRows = await db
          .select({
            lessonId: lessonProgress.lessonId,
            isCompleted: lessonProgress.isCompleted,
          })
          .from(lessonProgress)
          .where(
            and(
              eq(lessonProgress.userId, req.profile.id),
              eq(lessonProgress.pathwayKey, pathway.key),
              eq(lessonProgress.isCompleted, true)
            )
          );
        for (const pr of progressRows) {
          completedSet.add(pr.lessonId);
        }
      }

      const allPublishedForPathway = await db
        .select({
          id: learningLessons.id,
          subjectName: learningLessons.subjectName,
          chapterName: learningLessons.chapterName,
          topicName: learningLessons.topicName,
        })
        .from(learningLessons)
        .where(
          and(eq(learningLessons.pathwayKey, pathway.key), eq(learningLessons.isPublished, true))
        );

      const hierarchy: Record<string, Record<string, string[]>> = {};
      for (const item of allPublishedForPathway) {
        hierarchy[item.subjectName] ??= {};
        hierarchy[item.subjectName][item.chapterName] ??= [];
        if (!hierarchy[item.subjectName][item.chapterName].includes(item.topicName)) {
          hierarchy[item.subjectName][item.chapterName].push(item.topicName);
        }
      }

      const totalCompletedAll = allPublishedForPathway.filter((l) => completedSet.has(l.id)).length;
      const availableSubjects = Array.from(
        new Set([...pathway.subjects, ...allPublishedForPathway.map((l) => l.subjectName)])
      );

      res.json({
        pathwayKey: pathway.key,
        subjects: availableSubjects,
        hierarchy,
        summary: {
          totalLessons: allPublishedForPathway.length,
          completedLessons: totalCompletedAll,
        },
        lessons: rows.map((l) => ({
          id: l.id,
          pathwayKey: l.pathwayKey,
          subjectName: l.subjectName,
          chapterName: l.chapterName,
          topicName: l.topicName,
          title: l.title,
          difficulty: l.difficulty,
          summary: l.summary ?? '',
          conceptExplanation: l.conceptExplanation,
          definitionsAndFormulas: asArray(l.definitionsAndFormulas),
          solvedExamples: asArray(l.solvedExamples),
          diagramUrl: l.diagramUrl ?? '',
          diagramCaption: l.diagramCaption ?? '',
          conceptualQuestions: asArray(l.conceptualQuestions),
          revisionNotes: l.revisionNotes ?? '',
          isCompleted: completedSet.has(l.id),
        })),
      });
    } catch (err) {
      console.error('GET /api/pathways/:pathwayKey/lessons error:', err);
      res.status(500).json({ error: 'Unable to load lessons right now.' });
    }
  }
);

studentPathwaysRouter.post(
  '/pathways/:pathwayKey/lessons/:lessonId/complete',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }
      const lessonId = parsePositiveInt(String(req.params.lessonId));
      if (!lessonId) {
        res.status(400).json({ error: 'Invalid lesson ID.' });
        return;
      }

      const [lesson] = await db
        .select({ id: learningLessons.id, pathwayKey: learningLessons.pathwayKey })
        .from(learningLessons)
        .where(
          and(
            eq(learningLessons.id, lessonId),
            eq(learningLessons.pathwayKey, pathway.key),
            eq(learningLessons.isPublished, true)
          )
        )
        .limit(1);

      if (!lesson) {
        res.status(404).json({ error: 'Lesson not found in this examination pathway.' });
        return;
      }

      const isCompleted =
        typeof req.body?.isCompleted === 'boolean' ? req.body.isCompleted : true;

      await db
        .insert(lessonProgress)
        .values({
          userId: req.profile!.id,
          lessonId: lesson.id,
          pathwayKey: pathway.key,
          isCompleted,
          completedAt: isCompleted ? new Date() : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [lessonProgress.userId, lessonProgress.lessonId],
          set: {
            isCompleted,
            completedAt: isCompleted ? new Date() : null,
            updatedAt: new Date(),
          },
        });

      res.json({ lessonId: lesson.id, pathwayKey: pathway.key, isCompleted });
    } catch (err) {
      console.error('POST /api/pathways/:pathwayKey/lessons/:lessonId/complete error:', err);
      res.status(500).json({ error: 'Unable to update lesson completion.' });
    }
  }
);

studentPathwaysRouter.get(
  '/pathways/:pathwayKey/shortcuts',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      await safeSeed();

      const subjectFilter = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
      const chapterFilter = typeof req.query.chapter === 'string' ? req.query.chapter.trim() : '';
      const topicFilter = typeof req.query.topic === 'string' ? req.query.topic.trim() : '';
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const difficultyFilter =
        typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().toLowerCase() : '';
      const searchFilter =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const conditions = [
        eq(shortcuts.pathwayKey, pathway.key),
        eq(shortcuts.isPublished, true),
      ];
      if (subjectFilter && subjectFilter !== 'All') {
        conditions.push(eq(shortcuts.subjectName, subjectFilter));
      }
      if (chapterFilter && chapterFilter !== 'All') {
        conditions.push(eq(shortcuts.chapterName, chapterFilter));
      }
      if (topicFilter && topicFilter !== 'All') {
        conditions.push(eq(shortcuts.topicName, topicFilter));
      }
      if (categoryFilter && categoryFilter !== 'All') {
        conditions.push(eq(shortcuts.category, categoryFilter));
      }
      if (
        difficultyFilter &&
        VALID_DIFFICULTIES.includes(difficultyFilter as (typeof VALID_DIFFICULTIES)[number])
      ) {
        conditions.push(eq(shortcuts.difficulty, difficultyFilter));
      }

      let rows = await db
        .select()
        .from(shortcuts)
        .where(and(...conditions))
        .orderBy(asc(shortcuts.subjectName), asc(shortcuts.displayOrder), asc(shortcuts.id));

      if (searchFilter) {
        rows = rows.filter(
          (s) =>
            s.title.toLowerCase().includes(searchFilter) ||
            s.chapterName.toLowerCase().includes(searchFilter) ||
            s.topicName.toLowerCase().includes(searchFilter) ||
            s.category.toLowerCase().includes(searchFilter) ||
            s.applicableConcept.toLowerCase().includes(searchFilter)
        );
      }

      const progressMap = new Map<
        number,
        { isMastered: boolean; practiceScore: number; practiceTotal: number }
      >();

      if (req.profile?.id) {
        const progressRows = await db
          .select({
            shortcutId: shortcutProgress.shortcutId,
            isMastered: shortcutProgress.isMastered,
            practiceScore: shortcutProgress.practiceScore,
            practiceTotal: shortcutProgress.practiceTotal,
          })
          .from(shortcutProgress)
          .where(
            and(
              eq(shortcutProgress.userId, req.profile.id),
              eq(shortcutProgress.pathwayKey, pathway.key)
            )
          );
        for (const pr of progressRows) {
          progressMap.set(pr.shortcutId, {
            isMastered: pr.isMastered,
            practiceScore: pr.practiceScore,
            practiceTotal: pr.practiceTotal,
          });
        }
      }

      const allPublishedForPathway = await db
        .select({
          id: shortcuts.id,
          subjectName: shortcuts.subjectName,
          chapterName: shortcuts.chapterName,
          topicName: shortcuts.topicName,
          category: shortcuts.category,
        })
        .from(shortcuts)
        .where(and(eq(shortcuts.pathwayKey, pathway.key), eq(shortcuts.isPublished, true)));

      const hierarchy: Record<string, Record<string, string[]>> = {};
      for (const item of allPublishedForPathway) {
        hierarchy[item.subjectName] ??= {};
        hierarchy[item.subjectName][item.chapterName] ??= [];
        if (!hierarchy[item.subjectName][item.chapterName].includes(item.topicName)) {
          hierarchy[item.subjectName][item.chapterName].push(item.topicName);
        }
      }

      const masteredCountAll = allPublishedForPathway.filter(
        (s) => progressMap.get(s.id)?.isMastered
      ).length;
      const availableSubjects = Array.from(
        new Set([...pathway.subjects, ...allPublishedForPathway.map((s) => s.subjectName)])
      );
      const availableCategories = Array.from(
        new Set(allPublishedForPathway.map((s) => s.category))
      ).sort();

      res.json({
        pathwayKey: pathway.key,
        subjects: availableSubjects,
        hierarchy,
        categories: availableCategories,
        summary: {
          totalShortcuts: allPublishedForPathway.length,
          masteredShortcuts: masteredCountAll,
        },
        shortcuts: rows.map((s) => {
          const prog = progressMap.get(s.id);
          return {
            id: s.id,
            pathwayKey: s.pathwayKey,
            subjectName: s.subjectName,
            chapterName: s.chapterName,
            topicName: s.topicName,
            category: s.category,
            difficulty: s.difficulty,
            title: s.title,
            applicableConcept: s.applicableConcept,
            conventionalMethod: s.conventionalMethod,
            shortcutTechnique: s.shortcutTechnique,
            formulaOrPrinciple: s.formulaOrPrinciple,
            stepByStepExplanation: s.stepByStepExplanation,
            solvedExample: s.solvedExample,
            practiceQuestions: asArray(s.practiceQuestions),
            commonMistakes: s.commonMistakes,
            whenApplicable: s.whenApplicable,
            whenNotApplicable: s.whenNotApplicable,
            isMastered: prog?.isMastered ?? false,
            practiceScore: prog?.practiceScore ?? 0,
            practiceTotal: prog?.practiceTotal ?? 0,
          };
        }),
      });
    } catch (err) {
      console.error('GET /api/pathways/:pathwayKey/shortcuts error:', err);
      res.status(500).json({ error: 'Unable to load shortcuts right now.' });
    }
  }
);

studentPathwaysRouter.post(
  '/pathways/:pathwayKey/shortcuts/:shortcutId/progress',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }
      const shortcutId = parsePositiveInt(String(req.params.shortcutId));
      if (!shortcutId) {
        res.status(400).json({ error: 'Invalid shortcut ID.' });
        return;
      }

      const [shortcut] = await db
        .select({ id: shortcuts.id, pathwayKey: shortcuts.pathwayKey })
        .from(shortcuts)
        .where(
          and(
            eq(shortcuts.id, shortcutId),
            eq(shortcuts.pathwayKey, pathway.key),
            eq(shortcuts.isPublished, true)
          )
        )
        .limit(1);

      if (!shortcut) {
        res.status(404).json({ error: 'Shortcut not found in this examination pathway.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(shortcutProgress)
        .where(
          and(
            eq(shortcutProgress.userId, req.profile!.id),
            eq(shortcutProgress.shortcutId, shortcut.id)
          )
        )
        .limit(1);

      const isMastered =
        typeof req.body?.isMastered === 'boolean'
          ? req.body.isMastered
          : existing?.isMastered ?? false;
      const practiceScore =
        typeof req.body?.practiceScore === 'number' && Number.isFinite(req.body.practiceScore)
          ? Math.max(0, Math.floor(req.body.practiceScore))
          : existing?.practiceScore ?? 0;
      const practiceTotal =
        typeof req.body?.practiceTotal === 'number' && Number.isFinite(req.body.practiceTotal)
          ? Math.max(0, Math.floor(req.body.practiceTotal))
          : existing?.practiceTotal ?? 0;

      const clampedScore = practiceTotal > 0 ? Math.min(practiceScore, practiceTotal) : practiceScore;

      await db
        .insert(shortcutProgress)
        .values({
          userId: req.profile!.id,
          shortcutId: shortcut.id,
          pathwayKey: pathway.key,
          isMastered,
          practiceScore: clampedScore,
          practiceTotal,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [shortcutProgress.userId, shortcutProgress.shortcutId],
          set: {
            isMastered,
            practiceScore: clampedScore,
            practiceTotal,
            updatedAt: new Date(),
          },
        });

      res.json({
        shortcutId: shortcut.id,
        pathwayKey: pathway.key,
        isMastered,
        practiceScore: clampedScore,
        practiceTotal,
      });
    } catch (err) {
      console.error('POST /api/pathways/:pathwayKey/shortcuts/:shortcutId/progress error:', err);
      res.status(500).json({ error: 'Unable to save shortcut progress.' });
    }
  }
);

// ── INDEPENDENT PRACTICE MODE & FULL-SYLLABUS EXAM MODE ──────────────────────

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function getUserQuestionSeenStats(userId: number, questionIds: number[]) {
  const stats = new Map<number, { count: number; lastSeenMs: number }>();
  if (questionIds.length === 0) return stats;

  const rows = await db
    .select({
      questionId: examQuestions.questionId,
      startedAt: attempts.startedAt,
    })
    .from(attempts)
    .innerJoin(examQuestions, eq(attempts.examId, examQuestions.examId))
    .where(
      and(
        eq(attempts.userId, userId),
        inArray(examQuestions.questionId, questionIds)
      )
    );

  for (const r of rows) {
    const ms = r.startedAt ? new Date(r.startedAt).getTime() : 0;
    const prev = stats.get(r.questionId) ?? { count: 0, lastSeenMs: 0 };
    stats.set(r.questionId, {
      count: prev.count + 1,
      lastSeenMs: Math.max(prev.lastSeenMs, ms),
    });
  }
  return stats;
}

function pickBalancedWithAntiRepetition<
  T extends { id: number; difficulty: string }
>(
  pool: T[],
  count: number,
  seenStats: Map<number, { count: number; lastSeenMs: number }>,
  difficultyMix?: { easy: number; medium: number; hard: number }
): T[] {
  if (pool.length <= count) {
    return shuffle(pool);
  }

  const sortLeastSeen = (list: T[]) =>
    shuffle(list).sort((a, b) => {
      const sa = seenStats.get(a.id) ?? { count: 0, lastSeenMs: 0 };
      const sb = seenStats.get(b.id) ?? { count: 0, lastSeenMs: 0 };
      if (sa.count !== sb.count) return sa.count - sb.count;
      return sa.lastSeenMs - sb.lastSeenMs;
    });

  if (!difficultyMix) {
    return sortLeastSeen(pool).slice(0, count);
  }

  const easyPool = sortLeastSeen(pool.filter((q) => q.difficulty === 'easy'));
  const medPool = sortLeastSeen(pool.filter((q) => q.difficulty === 'medium'));
  const hardPool = sortLeastSeen(pool.filter((q) => q.difficulty === 'hard'));

  const totalPct = difficultyMix.easy + difficultyMix.medium + difficultyMix.hard || 100;
  const targetEasy = Math.round((count * difficultyMix.easy) / totalPct);
  const targetHard = Math.round((count * difficultyMix.hard) / totalPct);
  const targetMed = Math.max(0, count - targetEasy - targetHard);

  const chosen: T[] = [];
  const used = new Set<number>();

  const take = (arr: T[], quota: number) => {
    for (const q of arr) {
      if (chosen.length >= count || quota <= 0) break;
      if (used.has(q.id)) continue;
      chosen.push(q);
      used.add(q.id);
      quota -= 1;
    }
  };

  take(easyPool, targetEasy);
  take(medPool, targetMed);
  take(hardPool, targetHard);

  // Fill remaining slots from least-seen pool regardless of difficulty
  if (chosen.length < count) {
    for (const q of sortLeastSeen(pool)) {
      if (chosen.length >= count) break;
      if (used.has(q.id)) continue;
      chosen.push(q);
      used.add(q.id);
    }
  }

  return chosen;
}

studentPathwaysRouter.get(
  '/pathways/:pathwayKey/practice-options',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      const gradeNums = pathway.grades.map(Number);
      const qRows = await db
        .select({
          id: questions.id,
          subjectId: questions.subjectId,
          subjectName: subjects.name,
          chapterName: chapters.name,
          topic: questions.topic,
          difficulty: questions.difficulty,
        })
        .from(questions)
        .innerJoin(subjects, eq(questions.subjectId, subjects.id))
        .leftJoin(chapters, eq(questions.chapterId, chapters.id))
        .where(
          and(
            eq(questions.category, pathway.category),
            inArray(questions.grade, gradeNums),
            eq(questions.verificationStatus, 'verified')
          )
        );

      const subjectCounts: Record<string, { total: number; easy: number; medium: number; hard: number }> = {};
      const topicRowsMap = new Map<
        string,
        {
          subject: string;
          chapter: string;
          topic: string;
          total: number;
          easy: number;
          medium: number;
          hard: number;
        }
      >();

      for (const s of pathway.subjects) {
        subjectCounts[s] = { total: 0, easy: 0, medium: 0, hard: 0 };
      }

      for (const row of qRows) {
        const subj = row.subjectName;
        const topicLabel = (row.topic || '').trim() || 'General';
        const chapterLabel = (row.chapterName || '').trim() || topicLabel;
        const diff =
          row.difficulty === 'easy' || row.difficulty === 'hard' ? row.difficulty : 'medium';

        subjectCounts[subj] ??= { total: 0, easy: 0, medium: 0, hard: 0 };
        subjectCounts[subj].total += 1;
        subjectCounts[subj][diff] += 1;

        const key = `${subj}::${chapterLabel}::${topicLabel}`;
        const prev = topicRowsMap.get(key) ?? {
          subject: subj,
          chapter: chapterLabel,
          topic: topicLabel,
          total: 0,
          easy: 0,
          medium: 0,
          hard: 0,
        };
        prev.total += 1;
        prev[diff] += 1;
        topicRowsMap.set(key, prev);
      }

      const chaptersList = Array.from(
        new Set(Array.from(topicRowsMap.values()).map((t) => `${t.subject}::${t.chapter}`))
      ).map((pair) => {
        const [subject, chapter] = pair.split('::');
        const matching = Array.from(topicRowsMap.values()).filter(
          (t) => t.subject === subject && t.chapter === chapter
        );
        return {
          subject,
          chapter,
          total: matching.reduce((s, m) => s + m.total, 0),
          easy: matching.reduce((s, m) => s + m.easy, 0),
          medium: matching.reduce((s, m) => s + m.medium, 0),
          hard: matching.reduce((s, m) => s + m.hard, 0),
        };
      });

      res.json({
        pathwayKey: pathway.key,
        totalVerifiedQuestions: qRows.length,
        subjects: pathway.subjects.map((subject) => ({
          subject,
          ...(subjectCounts[subject] ?? { total: 0, easy: 0, medium: 0, hard: 0 }),
        })),
        chapters: chaptersList.sort((a, b) => a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter)),
        topics: Array.from(topicRowsMap.values()).sort(
          (a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic)
        ),
      });
    } catch (err) {
      console.error('GET /api/pathways/:pathwayKey/practice-options error:', err);
      res.status(500).json({ error: 'Unable to load practice options right now.' });
    }
  }
);

studentPathwaysRouter.post(
  '/pathways/:pathwayKey/practice/start',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      const practiceKindRaw = typeof req.body?.practiceKind === 'string' ? req.body.practiceKind : 'subject';
      if (!['topic', 'chapter', 'mixed', 'subject'].includes(practiceKindRaw)) {
        res.status(400).json({ error: 'Invalid practice mode selected.' });
        return;
      }
      const practiceKind = practiceKindRaw as 'topic' | 'chapter' | 'mixed' | 'subject';

      const selectedSubjects = asArray<string>(req.body?.subjects)
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean);
      const selectedChapter =
        typeof req.body?.chapter === 'string' ? req.body.chapter.trim() : '';
      const selectedTopics = asArray<string>(req.body?.topics)
        .map((t) => (typeof t === 'string' ? t.trim() : ''))
        .filter(Boolean);
      const difficultyFilter =
        typeof req.body?.difficulty === 'string' ? req.body.difficulty.trim().toLowerCase() : 'all';
      const requestedCountRaw = Number(req.body?.questionCount ?? 10);
      const requestedCount = Number.isFinite(requestedCountRaw)
        ? Math.max(1, Math.min(60, Math.floor(requestedCountRaw)))
        : 10;

      const gradeNums = pathway.grades.map(Number);
      const allPool = await db
        .select({
          id: questions.id,
          subjectId: questions.subjectId,
          subjectName: subjects.name,
          chapterName: chapters.name,
          topic: questions.topic,
          difficulty: questions.difficulty,
        })
        .from(questions)
        .innerJoin(subjects, eq(questions.subjectId, subjects.id))
        .leftJoin(chapters, eq(questions.chapterId, chapters.id))
        .where(
          and(
            eq(questions.category, pathway.category),
            inArray(questions.grade, gradeNums),
            eq(questions.verificationStatus, 'verified')
          )
        );

      let filtered = allPool;
      if (practiceKind === 'subject') {
        if (selectedSubjects.length === 0) {
          res.status(400).json({ error: 'Please select at least one subject to practice.' });
          return;
        }
        filtered = filtered.filter((q) => selectedSubjects.includes(q.subjectName));
      } else if (practiceKind === 'chapter') {
        if (!selectedChapter) {
          res.status(400).json({ error: 'Please select a chapter to practice.' });
          return;
        }
        filtered = filtered.filter((q) => {
          const ch = (q.chapterName || '').trim() || (q.topic || '').trim() || 'General';
          const matchesSubject =
            selectedSubjects.length === 0 || selectedSubjects.includes(q.subjectName);
          return matchesSubject && ch === selectedChapter;
        });
      } else if (practiceKind === 'topic' || practiceKind === 'mixed') {
        if (selectedTopics.length === 0) {
          res.status(400).json({ error: 'Please select at least one topic to practice.' });
          return;
        }
        filtered = filtered.filter((q) => {
          const t = (q.topic || '').trim() || 'General';
          const matchesSubject =
            practiceKind === 'topic' && selectedSubjects.length > 0
              ? selectedSubjects.includes(q.subjectName)
              : true;
          return matchesSubject && selectedTopics.includes(t);
        });
      }

      if (
        difficultyFilter !== 'all' &&
        VALID_DIFFICULTIES.includes(difficultyFilter as (typeof VALID_DIFFICULTIES)[number])
      ) {
        filtered = filtered.filter((q) => q.difficulty === difficultyFilter);
      }

      if (filtered.length === 0) {
        res.status(400).json({
          error: 'No verified questions match your selected practice filters in this pathway.',
        });
        return;
      }

      const finalCount = Math.min(requestedCount, filtered.length);
      const seenStats = await getUserQuestionSeenStats(
        req.profile!.id,
        filtered.map((q) => q.id)
      );
      const chosen = pickBalancedWithAntiRepetition(filtered, finalCount, seenStats);

      const bp = pathway.examBlueprint;
      const totalMarks = chosen.length * bp.correctMarks;
      const practiceLabelMap = {
        topic: `Topic Practice: ${selectedTopics[0]}`,
        chapter: `Chapter Practice: ${selectedChapter}`,
        mixed: `Mixed-Topic Practice (${selectedTopics.length} topics)`,
        subject: `Subject Practice: ${selectedSubjects.join(', ')}`,
      };
      const examTypeMap = {
        topic: 'topic_wise',
        chapter: 'chapter_wise',
        mixed: 'student_custom',
        subject: 'student_custom',
      };

      const slug = `practice-${pathway.key}-${req.profile!.id}-${Date.now()}-${crypto
        .randomBytes(3)
        .toString('hex')}`;
      const [createdExam] = await db
        .insert(exams)
        .values({
          title: `${pathway.shortName} · ${practiceLabelMap[practiceKind]}`,
          slug,
          description: `Independent ${practiceKind} practice session strictly scoped to ${pathway.name}.`,
          academicLevel: pathway.academicLevel,
          grade: Number(pathway.grades[0]),
          category: pathway.category,
          examType: examTypeMap[practiceKind],
          durationMinutes: Math.max(15, Math.ceil(chosen.length * 1.5)),
          totalMarks,
          totalQuestions: chosen.length,
          defaultCorrectMarks: bp.correctMarks,
          defaultIncorrectMarks: bp.incorrectMarks,
          defaultUnattemptedMarks: bp.unattemptedMarks,
          resultReleaseMode: 'immediate',
          solutionsVisible: true,
          isPublished: false,
          isCustomGenerated: true,
          createdForUserId: req.profile!.id,
          instructions:
            'Practice Mode session (untimed). Review detailed explanations and subject/topic accuracy immediately after submission.',
        })
        .returning();

      const uniqueSubjects = Array.from(new Set(chosen.map((q) => q.subjectName)));
      const sectionBySubject = new Map<string, number>();
      for (let i = 0; i < uniqueSubjects.length; i++) {
        const subjName = uniqueSubjects[i];
        const sample = chosen.find((q) => q.subjectName === subjName);
        const [sec] = await db
          .insert(examSections)
          .values({
            examId: createdExam.id,
            name: subjName,
            subjectId: sample?.subjectId ?? null,
            displayOrder: i + 1,
          })
          .returning();
        sectionBySubject.set(subjName, sec.id);
      }

      for (let i = 0; i < chosen.length; i++) {
        const q = chosen[i];
        await db.insert(examQuestions).values({
          examId: createdExam.id,
          sectionId: sectionBySubject.get(q.subjectName) ?? null,
          questionId: q.id,
          questionOrder: i + 1,
        });
      }

      const now = new Date();
      const attemptId = crypto.randomUUID();
      const durationSeconds = 60 * 60 * 12; // untimed practice window
      await db.insert(attempts).values({
        id: attemptId,
        examId: createdExam.id,
        userId: req.profile!.id,
        mode: 'practice',
        status: 'in_progress',
        startedAt: now,
        endsAt: new Date(now.getTime() + durationSeconds * 1000),
        durationSeconds,
        currentQuestionOrder: 1,
        configSnapshot: {
          academicLevel: pathway.academicLevel,
          grade: Number(pathway.grades[0]),
          category: pathway.category,
          selectedSubjects: uniqueSubjects,
          selectedTopics,
          totalQuestions: chosen.length,
          totalMarks,
          durationMinutes: createdExam.durationMinutes,
          correctMarks: bp.correctMarks,
          incorrectMarks: bp.incorrectMarks,
          capturedAt: now.toISOString(),
        },
      });

      res.status(201).json({
        attemptId,
        examId: createdExam.id,
        pathwayKey: pathway.key,
        mode: 'practice',
        totalQuestions: chosen.length,
      });
    } catch (err) {
      console.error('POST /api/pathways/:pathwayKey/practice/start error:', err);
      res.status(500).json({ error: 'Unable to start practice session right now.' });
    }
  }
);

studentPathwaysRouter.post(
  '/pathways/:pathwayKey/exams/start-full-syllabus',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const pathway = getPathwayByKey(String(req.params.pathwayKey));
      if (!pathway) {
        res.status(404).json({ error: 'Examination pathway not found.' });
        return;
      }

      // Main Exam Mode NEVER accepts topic/subject/chapter narrowing
      if (
        (Array.isArray(req.body?.topics) && req.body.topics.length > 0) ||
        (Array.isArray(req.body?.subjects) && req.body.subjects.length > 0) ||
        (typeof req.body?.chapter === 'string' && req.body.chapter.trim().length > 0)
      ) {
        res.status(400).json({
          error:
            'Full-syllabus Exam Mode covers the complete prescribed syllabus and does not allow topic or subject selection. Use Practice Mode for targeted sessions.',
        });
        return;
      }

      const bp = pathway.examBlueprint;
      const gradeNums = pathway.grades.map(Number);

      const allPool = await db
        .select({
          id: questions.id,
          subjectId: questions.subjectId,
          subjectName: subjects.name,
          topic: questions.topic,
          difficulty: questions.difficulty,
        })
        .from(questions)
        .innerJoin(subjects, eq(questions.subjectId, subjects.id))
        .where(
          and(
            eq(questions.category, pathway.category),
            inArray(questions.grade, gradeNums),
            eq(questions.verificationStatus, 'verified')
          )
        );

      const seenStats = await getUserQuestionSeenStats(
        req.profile!.id,
        allPool.map((q) => q.id)
      );

      const missingSections: string[] = [];
      const selectedBySection: Array<{
        subject: string;
        subjectId: number;
        items: typeof allPool;
      }> = [];

      for (const sec of bp.sections) {
        const subjectPool = allPool.filter((q) => q.subjectName === sec.subject);
        if (subjectPool.length < sec.questionCount) {
          missingSections.push(
            `${sec.subject} (need ${sec.questionCount}, available ${subjectPool.length})`
          );
          continue;
        }
        const picked = pickBalancedWithAntiRepetition(
          subjectPool,
          sec.questionCount,
          seenStats,
          bp.difficultyMix
        );
        selectedBySection.push({
          subject: sec.subject,
          subjectId: picked[0].subjectId,
          items: picked,
        });
      }

      if (missingSections.length > 0) {
        res.status(409).json({
          error: `Not enough verified questions yet to generate a complete full-syllabus ${pathway.shortName} examination. Missing: ${missingSections.join(', ')}.`,
        });
        return;
      }

      const totalQuestions = selectedBySection.reduce((sum, s) => sum + s.items.length, 0);
      const totalMarks = totalQuestions * bp.correctMarks;
      const slug = `full-mock-${pathway.key}-${req.profile!.id}-${Date.now()}-${crypto
        .randomBytes(3)
        .toString('hex')}`;

      const [createdExam] = await db
        .insert(exams)
        .values({
          title: `${bp.title}`,
          slug,
          description: bp.patternNote,
          academicLevel: pathway.academicLevel,
          grade: Number(pathway.grades[0]),
          category: pathway.category,
          examType: 'full_mock',
          durationMinutes: bp.durationMinutes,
          totalMarks,
          totalQuestions,
          defaultCorrectMarks: bp.correctMarks,
          defaultIncorrectMarks: bp.incorrectMarks,
          defaultUnattemptedMarks: bp.unattemptedMarks,
          difficultyDistribution: bp.difficultyMix,
          resultReleaseMode: 'immediate',
          solutionsVisible: true,
          isPublished: false,
          isCustomGenerated: true,
          createdForUserId: req.profile!.id,
          instructions:
            'Complete full-syllabus timed examination following the prescribed subject distribution, duration, and marking scheme. No hints, shortcuts, or explanations appear during the examination.',
        })
        .returning();

      let order = 1;
      for (let i = 0; i < selectedBySection.length; i++) {
        const secData = selectedBySection[i];
        const [sec] = await db
          .insert(examSections)
          .values({
            examId: createdExam.id,
            name: secData.subject,
            subjectId: secData.subjectId,
            displayOrder: i + 1,
          })
          .returning();

        for (const q of secData.items) {
          await db.insert(examQuestions).values({
            examId: createdExam.id,
            sectionId: sec.id,
            questionId: q.id,
            questionOrder: order++,
          });
        }
      }

      const now = new Date();
      const attemptId = crypto.randomUUID();
      const durationSeconds = bp.durationMinutes * 60;

      await db.insert(attempts).values({
        id: attemptId,
        examId: createdExam.id,
        userId: req.profile!.id,
        mode: 'timed',
        status: 'in_progress',
        startedAt: now,
        endsAt: new Date(now.getTime() + durationSeconds * 1000),
        durationSeconds,
        currentQuestionOrder: 1,
        configSnapshot: {
          academicLevel: pathway.academicLevel,
          grade: Number(pathway.grades[0]),
          category: pathway.category,
          selectedSubjects: bp.sections.map((s) => s.subject),
          totalQuestions,
          totalMarks,
          durationMinutes: bp.durationMinutes,
          correctMarks: bp.correctMarks,
          incorrectMarks: bp.incorrectMarks,
          capturedAt: now.toISOString(),
        },
      });

      res.status(201).json({
        attemptId,
        examId: createdExam.id,
        pathwayKey: pathway.key,
        mode: 'timed',
        totalQuestions,
        durationMinutes: bp.durationMinutes,
        sections: selectedBySection.map((s) => ({
          subject: s.subject,
          questionCount: s.items.length,
        })),
      });
    } catch (err) {
      console.error('POST /api/pathways/:pathwayKey/exams/start-full-syllabus error:', err);
      res.status(500).json({ error: 'Unable to generate full-syllabus examination right now.' });
    }
  }
);

// ── ADMIN CONTENT MANAGEMENT ENDPOINTS ───────────────────────────────────────

adminPathwaysRouter.use(requireAuth, requireAdmin);

function validateLessonPayload(body: Record<string, unknown>) {
  if (!isPathwayKey(body.pathwayKey)) {
    return { error: 'Please select a valid examination pathway.' };
  }
  const subjectName = typeof body.subjectName === 'string' ? body.subjectName.trim() : '';
  const chapterName = typeof body.chapterName === 'string' ? body.chapterName.trim() : '';
  const topicName = typeof body.topicName === 'string' ? body.topicName.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const conceptExplanation =
    typeof body.conceptExplanation === 'string' ? body.conceptExplanation.trim() : '';
  const difficulty =
    typeof body.difficulty === 'string' &&
    VALID_DIFFICULTIES.includes(body.difficulty as (typeof VALID_DIFFICULTIES)[number])
      ? body.difficulty
      : 'medium';

  if (!subjectName || !chapterName || !topicName || !title || !conceptExplanation) {
    return {
      error: 'Subject, chapter, topic, title, and concept explanation are required.',
    };
  }

  return {
    data: {
      pathwayKey: body.pathwayKey as PathwayKey,
      subjectName,
      chapterName,
      topicName,
      title,
      difficulty,
      summary: typeof body.summary === 'string' ? body.summary.trim() : '',
      conceptExplanation,
      definitionsAndFormulas: asArray<{ term: string; detail: string }>(
        body.definitionsAndFormulas
      ).filter((item) => item && typeof item.term === 'string' && typeof item.detail === 'string' && item.term.trim()),
      solvedExamples: asArray<{ problem: string; steps: string; answer: string }>(
        body.solvedExamples
      ).filter((item) => item && typeof item.problem === 'string' && item.problem.trim()),
      diagramUrl: sanitizeOptionalUrl(body.diagramUrl),
      diagramCaption: typeof body.diagramCaption === 'string' ? body.diagramCaption.trim() : '',
      conceptualQuestions: asArray<{
        question: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
      }>(body.conceptualQuestions).filter(
        (q) => q && typeof q.question === 'string' && q.question.trim() && Array.isArray(q.options)
      ),
      revisionNotes: typeof body.revisionNotes === 'string' ? body.revisionNotes.trim() : '',
      displayOrder:
        typeof body.displayOrder === 'number' && Number.isFinite(body.displayOrder)
          ? Math.floor(body.displayOrder)
          : 0,
      isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : true,
    },
  };
}

function validateShortcutPayload(body: Record<string, unknown>) {
  if (!isPathwayKey(body.pathwayKey)) {
    return { error: 'Please select a valid examination pathway.' };
  }
  const fields = {
    subjectName: typeof body.subjectName === 'string' ? body.subjectName.trim() : '',
    chapterName: typeof body.chapterName === 'string' ? body.chapterName.trim() : '',
    topicName: typeof body.topicName === 'string' ? body.topicName.trim() : '',
    category: typeof body.category === 'string' ? body.category.trim() : '',
    title: typeof body.title === 'string' ? body.title.trim() : '',
    applicableConcept:
      typeof body.applicableConcept === 'string' ? body.applicableConcept.trim() : '',
    conventionalMethod:
      typeof body.conventionalMethod === 'string' ? body.conventionalMethod.trim() : '',
    shortcutTechnique:
      typeof body.shortcutTechnique === 'string' ? body.shortcutTechnique.trim() : '',
    formulaOrPrinciple:
      typeof body.formulaOrPrinciple === 'string' ? body.formulaOrPrinciple.trim() : '',
    stepByStepExplanation:
      typeof body.stepByStepExplanation === 'string' ? body.stepByStepExplanation.trim() : '',
    solvedExample: typeof body.solvedExample === 'string' ? body.solvedExample.trim() : '',
    commonMistakes: typeof body.commonMistakes === 'string' ? body.commonMistakes.trim() : '',
    whenApplicable: typeof body.whenApplicable === 'string' ? body.whenApplicable.trim() : '',
    whenNotApplicable:
      typeof body.whenNotApplicable === 'string' ? body.whenNotApplicable.trim() : '',
  };

  for (const [k, v] of Object.entries(fields)) {
    if (!v) {
      return { error: `Field "${k}" is required for every shortcut.` };
    }
  }

  const difficulty =
    typeof body.difficulty === 'string' &&
    VALID_DIFFICULTIES.includes(body.difficulty as (typeof VALID_DIFFICULTIES)[number])
      ? body.difficulty
      : 'medium';

  const practiceQuestions = asArray<{
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>(body.practiceQuestions)
    .filter(
      (q) =>
        q &&
        typeof q.prompt === 'string' &&
        q.prompt.trim() &&
        Array.isArray(q.options) &&
        q.options.filter((o) => typeof o === 'string' && o.trim()).length >= 2 &&
        typeof q.correctAnswer === 'string' &&
        q.correctAnswer.trim()
    )
    .map((q) => ({
      prompt: q.prompt.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correctAnswer: q.correctAnswer.trim(),
      explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
    }));

  return {
    data: {
      pathwayKey: body.pathwayKey as PathwayKey,
      ...fields,
      difficulty,
      practiceQuestions,
      displayOrder:
        typeof body.displayOrder === 'number' && Number.isFinite(body.displayOrder)
          ? Math.floor(body.displayOrder)
          : 0,
      isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : true,
    },
  };
}

adminPathwaysRouter.get('/lessons', async (req: AuthRequest, res: Response) => {
  try {
    await safeSeed();
    const pathwayKey = typeof req.query.pathwayKey === 'string' ? req.query.pathwayKey.trim() : '';
    const conditions = [];
    if (isPathwayKey(pathwayKey)) {
      conditions.push(eq(learningLessons.pathwayKey, pathwayKey));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(learningLessons)
            .where(and(...conditions))
            .orderBy(asc(learningLessons.pathwayKey), asc(learningLessons.subjectName), asc(learningLessons.displayOrder), desc(learningLessons.id))
        : await db
            .select()
            .from(learningLessons)
            .orderBy(asc(learningLessons.pathwayKey), asc(learningLessons.subjectName), asc(learningLessons.displayOrder), desc(learningLessons.id));

    res.json({ lessons: rows });
  } catch (err) {
    console.error('GET /api/admin/lessons error:', err);
    res.status(500).json({ error: 'Unable to load learning lessons.' });
  }
});

adminPathwaysRouter.post('/lessons', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = validateLessonPayload(req.body ?? {});
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const [created] = await db
      .insert(learningLessons)
      .values({
        ...parsed.data,
        createdBy: req.profile!.id,
      })
      .returning();

    res.status(201).json({ lesson: created });
  } catch (err) {
    console.error('POST /api/admin/lessons error:', err);
    res.status(500).json({ error: 'Unable to create lesson.' });
  }
});

adminPathwaysRouter.put('/lessons/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid lesson ID.' });
      return;
    }
    const parsed = validateLessonPayload(req.body ?? {});
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const [updated] = await db
      .update(learningLessons)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(learningLessons.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }

    res.json({ lesson: updated });
  } catch (err) {
    console.error('PUT /api/admin/lessons/:id error:', err);
    res.status(500).json({ error: 'Unable to update lesson.' });
  }
});

adminPathwaysRouter.patch('/lessons/:id/publish', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid lesson ID.' });
      return;
    }
    if (typeof req.body?.isPublished !== 'boolean') {
      res.status(400).json({ error: 'isPublished boolean is required.' });
      return;
    }

    const [updated] = await db
      .update(learningLessons)
      .set({ isPublished: req.body.isPublished, updatedAt: new Date() })
      .where(eq(learningLessons.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }

    res.json({ lesson: updated });
  } catch (err) {
    console.error('PATCH /api/admin/lessons/:id/publish error:', err);
    res.status(500).json({ error: 'Unable to update lesson publication status.' });
  }
});

adminPathwaysRouter.delete('/lessons/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid lesson ID.' });
      return;
    }
    const [deleted] = await db
      .delete(learningLessons)
      .where(eq(learningLessons.id, id))
      .returning({ id: learningLessons.id });

    if (!deleted) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }

    res.json({ deletedId: deleted.id });
  } catch (err) {
    console.error('DELETE /api/admin/lessons/:id error:', err);
    res.status(500).json({ error: 'Unable to delete lesson.' });
  }
});

adminPathwaysRouter.get('/shortcuts', async (req: AuthRequest, res: Response) => {
  try {
    await safeSeed();
    const pathwayKey = typeof req.query.pathwayKey === 'string' ? req.query.pathwayKey.trim() : '';
    const conditions = [];
    if (isPathwayKey(pathwayKey)) {
      conditions.push(eq(shortcuts.pathwayKey, pathwayKey));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(shortcuts)
            .where(and(...conditions))
            .orderBy(asc(shortcuts.pathwayKey), asc(shortcuts.subjectName), asc(shortcuts.displayOrder), desc(shortcuts.id))
        : await db
            .select()
            .from(shortcuts)
            .orderBy(asc(shortcuts.pathwayKey), asc(shortcuts.subjectName), asc(shortcuts.displayOrder), desc(shortcuts.id));

    res.json({ shortcuts: rows });
  } catch (err) {
    console.error('GET /api/admin/shortcuts error:', err);
    res.status(500).json({ error: 'Unable to load shortcuts.' });
  }
});

adminPathwaysRouter.post('/shortcuts', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = validateShortcutPayload(req.body ?? {});
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const [created] = await db
      .insert(shortcuts)
      .values({
        ...parsed.data,
        createdBy: req.profile!.id,
      })
      .returning();

    res.status(201).json({ shortcut: created });
  } catch (err) {
    console.error('POST /api/admin/shortcuts error:', err);
    res.status(500).json({ error: 'Unable to create shortcut.' });
  }
});

adminPathwaysRouter.put('/shortcuts/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid shortcut ID.' });
      return;
    }
    const parsed = validateShortcutPayload(req.body ?? {});
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const [updated] = await db
      .update(shortcuts)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(shortcuts.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Shortcut not found.' });
      return;
    }

    res.json({ shortcut: updated });
  } catch (err) {
    console.error('PUT /api/admin/shortcuts/:id error:', err);
    res.status(500).json({ error: 'Unable to update shortcut.' });
  }
});

adminPathwaysRouter.patch('/shortcuts/:id/publish', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid shortcut ID.' });
      return;
    }
    if (typeof req.body?.isPublished !== 'boolean') {
      res.status(400).json({ error: 'isPublished boolean is required.' });
      return;
    }

    const [updated] = await db
      .update(shortcuts)
      .set({ isPublished: req.body.isPublished, updatedAt: new Date() })
      .where(eq(shortcuts.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Shortcut not found.' });
      return;
    }

    res.json({ shortcut: updated });
  } catch (err) {
    console.error('PATCH /api/admin/shortcuts/:id/publish error:', err);
    res.status(500).json({ error: 'Unable to update shortcut publication status.' });
  }
});

adminPathwaysRouter.delete('/shortcuts/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(String(req.params.id));
    if (!id) {
      res.status(400).json({ error: 'Invalid shortcut ID.' });
      return;
    }
    const [deleted] = await db
      .delete(shortcuts)
      .where(eq(shortcuts.id, id))
      .returning({ id: shortcuts.id });

    if (!deleted) {
      res.status(404).json({ error: 'Shortcut not found.' });
      return;
    }

    res.json({ deletedId: deleted.id });
  } catch (err) {
    console.error('DELETE /api/admin/shortcuts/:id error:', err);
    res.status(500).json({ error: 'Unable to delete shortcut.' });
  }
});
