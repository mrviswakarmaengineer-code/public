import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  attempts,
  examQuestions,
  exams,
  questionAnswerKeys,
  questions,
  responses,
  results,
  subjects,
} from '../db/schema.ts';

function arraysEqualAsSets(a: string[], b: string[]): boolean {
  const sa = Array.from(new Set(a.map((x) => x.trim().toUpperCase()))).sort();
  const sb = Array.from(new Set(b.map((x) => x.trim().toUpperCase()))).sort();
  if (sa.length !== sb.length) return false;
  return sa.every((val, idx) => val === sb[idx]);
}

export async function gradeAndFinalizeAttempt(attemptId: string, submitReason: 'submitted' | 'auto_submitted') {
  return db.transaction(async (tx) => {
    const [attempt] = await tx.select().from(attempts).where(eq(attempts.id, attemptId)).limit(1);
    if (!attempt) {
      throw new Error('Attempt not found.');
    }

    // Prevent duplicate grading/submission
    const [existingResult] = await tx
      .select()
      .from(results)
      .where(eq(results.attemptId, attemptId))
      .limit(1);

    if (existingResult) {
      return { attempt, result: existingResult, alreadySubmitted: true };
    }

    const [exam] = await tx.select().from(exams).where(eq(exams.id, attempt.examId)).limit(1);
    if (!exam) {
      throw new Error('Associated examination not found.');
    }

    const eqRows = await tx
      .select({
        examQuestion: examQuestions,
        question: questions,
        subjectName: subjects.name,
      })
      .from(examQuestions)
      .innerJoin(questions, eq(examQuestions.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(eq(examQuestions.examId, attempt.examId));

    const questionIds = eqRows.map((r) => r.question.id);
    const keyRows =
      questionIds.length > 0
        ? await tx
            .select()
            .from(questionAnswerKeys)
            .where(inArray(questionAnswerKeys.questionId, questionIds))
        : [];
    const keyMap = new Map(keyRows.map((k) => [k.questionId, k]));

    const responseRows = await tx
      .select()
      .from(responses)
      .where(eq(responses.attemptId, attemptId));
    const responseMap = new Map(responseRows.map((r) => [r.questionId, r]));

    let totalMarks = 0;
    let marksObtained = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalTimeSeconds = 0;

    const subjectStats = new Map<
      number,
      {
        subjectId: number;
        subjectName: string;
        totalQuestions: number;
        correct: number;
        incorrect: number;
        unattempted: number;
        marksObtained: number;
        totalMarks: number;
      }
    >();

    const topicStats = new Map<
      string,
      { topic: string; subjectName: string; total: number; correct: number; incorrect: number }
    >();

    for (const row of eqRows) {
      const q = row.question;
      const eqItem = row.examQuestion;
      const answerKey = keyMap.get(q.id);
      const resp = responseMap.get(q.id);

      const positiveMarks = eqItem.marksOverride ?? q.defaultCorrectMarks ?? exam.defaultCorrectMarks;
      const negativeMarks =
        eqItem.negativeMarksOverride ?? q.defaultIncorrectMarks ?? exam.defaultIncorrectMarks;
      const unattemptedMarks =
        eqItem.unattemptedMarksOverride ?? q.defaultUnattemptedMarks ?? exam.defaultUnattemptedMarks;

      totalMarks += positiveMarks;
      totalTimeSeconds += resp?.timeSpentSeconds ?? 0;

      const sStat = subjectStats.get(q.subjectId) ?? {
        subjectId: q.subjectId,
        subjectName: row.subjectName,
        totalQuestions: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        marksObtained: 0,
        totalMarks: 0,
      };
      sStat.totalQuestions += 1;
      sStat.totalMarks += positiveMarks;

      const topicName = q.topic?.trim() || 'General';
      const topicKey = `${row.subjectName}::${topicName}`;
      const tStat = topicStats.get(topicKey) ?? {
        topic: topicName,
        subjectName: row.subjectName,
        total: 0,
        correct: 0,
        incorrect: 0,
      };
      tStat.total += 1;

      const hasSelectedOptions = resp && resp.selectedOptionKeys && resp.selectedOptionKeys.length > 0;
      const hasNumerical =
        resp && resp.numericalAnswer !== null && resp.numericalAnswer !== undefined && resp.numericalAnswer.trim() !== '';

      const isAttempted =
        q.questionType === 'numerical' ? Boolean(hasNumerical) : Boolean(hasSelectedOptions);

      if (!isAttempted) {
        unattemptedCount += 1;
        marksObtained += unattemptedMarks;
        sStat.unattempted += 1;
        sStat.marksObtained += unattemptedMarks;
      } else {
        let isCorrect = false;
        if (answerKey) {
          if (q.questionType === 'numerical') {
            const studentVal = Number(resp!.numericalAnswer!.trim());
            if (
              Number.isFinite(studentVal) &&
              answerKey.correctNumericalAnswer !== null &&
              answerKey.correctNumericalAnswer !== undefined
            ) {
              isCorrect =
                Math.abs(studentVal - answerKey.correctNumericalAnswer) <= (q.numericalTolerance ?? 0.01);
            }
          } else {
            isCorrect = arraysEqualAsSets(
              resp!.selectedOptionKeys,
              answerKey.correctOptionKeys ?? []
            );
          }
        }

        if (isCorrect) {
          correctCount += 1;
          marksObtained += positiveMarks;
          sStat.correct += 1;
          sStat.marksObtained += positiveMarks;
          tStat.correct += 1;
        } else {
          incorrectCount += 1;
          marksObtained += negativeMarks;
          sStat.incorrect += 1;
          sStat.marksObtained += negativeMarks;
          tStat.incorrect += 1;
        }
      }

      subjectStats.set(q.subjectId, sStat);
      topicStats.set(topicKey, tStat);
    }

    const attemptedTotal = correctCount + incorrectCount;
    const accuracyPercent = attemptedTotal > 0 ? Number(((correctCount / attemptedTotal) * 100).toFixed(1)) : 0;

    const now = new Date();
    const elapsedSeconds = Math.max(
      totalTimeSeconds,
      Math.min(
        attempt.durationSeconds,
        Math.round((now.getTime() - new Date(attempt.startedAt).getTime()) / 1000)
      )
    );

    const [updatedAttempt] = await tx
      .update(attempts)
      .set({
        status: submitReason,
        submittedAt: now,
        lastActivityAt: now,
      })
      .where(and(eq(attempts.id, attemptId), eq(attempts.status, 'in_progress')))
      .returning();

    const finalAttempt = updatedAttempt ?? attempt;

    const releasedAt = exam.resultReleaseMode === 'immediate' ? now : null;

    const [insertedResult] = await tx
      .insert(results)
      .values({
        attemptId,
        examId: exam.id,
        userId: attempt.userId,
        totalMarks,
        marksObtained: Number(marksObtained.toFixed(2)),
        correctCount,
        incorrectCount,
        unattemptedCount,
        accuracyPercent,
        totalTimeSeconds: elapsedSeconds,
        subjectBreakdown: Array.from(subjectStats.values()).map((s) => ({
          ...s,
          marksObtained: Number(s.marksObtained.toFixed(2)),
          accuracy:
            s.correct + s.incorrect > 0
              ? Number(((s.correct / (s.correct + s.incorrect)) * 100).toFixed(1))
              : 0,
        })),
        topicBreakdown: Array.from(topicStats.values()).map((t) => ({
          ...t,
          accuracy:
            t.correct + t.incorrect > 0
              ? Number(((t.correct / (t.correct + t.incorrect)) * 100).toFixed(1))
              : 0,
        })),
        gradedAt: now,
        releasedAt,
      })
      .onConflictDoNothing({ target: results.attemptId })
      .returning();

    if (!insertedResult) {
      const [fallbackResult] = await tx
        .select()
        .from(results)
        .where(eq(results.attemptId, attemptId))
        .limit(1);
      return { attempt: finalAttempt, result: fallbackResult, alreadySubmitted: true };
    }

    return { attempt: finalAttempt, result: insertedResult, alreadySubmitted: false };
  });
}

export function canStudentViewSolutions(
  exam: { resultReleaseMode: string; solutionsVisible: boolean; endDate: Date | null },
  userRole: string
): boolean {
  if (userRole === 'admin') return true;
  if (!exam.solutionsVisible) return false;
  if (exam.resultReleaseMode === 'immediate') return true;
  if (exam.resultReleaseMode === 'after_end') {
    if (!exam.endDate) return true;
    return new Date() >= new Date(exam.endDate);
  }
  return false;
}
