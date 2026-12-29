import { Router } from 'express';
import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  attemptMonitoringEvents,
  attempts,
  exams,
  platformSettings,
  profiles,
} from '../../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../../middleware/auth.ts';

export const monitoringRouter = Router();
export const adminMonitoringRouter = Router();

adminMonitoringRouter.use(requireAuth, requireAdmin);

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

export const DEFAULT_MONITORING_POLICY: MonitoringPolicy = {
  enabled: true,
  warning1Threshold: 1,
  warning2Threshold: 2,
  flagThreshold: 3,
  countTabHidden: true,
  countWindowBlur: true,
  countFullscreenExit: true,
  countCopyAttempt: true,
  countPasteAttempt: true,
  promptFullscreen: true,
  dedupeWindowSeconds: 3,
};

const policySchema = z
  .object({
    enabled: z.boolean(),
    warning1Threshold: z.number().int().min(1).max(20),
    warning2Threshold: z.number().int().min(1).max(30),
    flagThreshold: z.number().int().min(1).max(50),
    countTabHidden: z.boolean(),
    countWindowBlur: z.boolean(),
    countFullscreenExit: z.boolean(),
    countCopyAttempt: z.boolean(),
    countPasteAttempt: z.boolean(),
    promptFullscreen: z.boolean(),
    dedupeWindowSeconds: z.number().int().min(1).max(30),
  })
  .refine(
    (d) => d.warning1Threshold <= d.warning2Threshold && d.warning2Threshold <= d.flagThreshold,
    { message: 'Warning thresholds must satisfy Warning 1 ≤ Warning 2 ≤ Flag Threshold.' }
  );

const recordEventSchema = z
  .object({
    eventType: z.enum([
      'tab_hidden',
      'tab_visible',
      'window_blur',
      'window_focus',
      'fullscreen_enter',
      'fullscreen_exit',
      'copy_attempt',
      'paste_attempt',
    ]),
    durationMs: z.number().int().min(0).max(86_400_000).nullable().optional(),
    clientTimestamp: z.string().datetime().nullable().optional(),
    contextTag: z.enum(['PAGE', 'INPUT', 'TEXTAREA', 'OPTION', 'SYSTEM']).optional(),
    source: z.enum(['live', 'offline_flush']).optional(),
  })
  .strict(); // Reject unexpected properties (e.g., clipboard text or keystroke payloads)

const reviewSchema = z.object({
  reviewStatus: z.enum(['clear', 'flagged', 'reviewed_ok', 'reviewed_action']),
  reviewNote: z.string().max(1000).default(''),
});

export async function getMonitoringPolicy(): Promise<MonitoringPolicy> {
  const [row] = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.key, 'monitoring'))
    .limit(1);

  if (!row?.value) return DEFAULT_MONITORING_POLICY;
  const parsed = policySchema.safeParse({ ...DEFAULT_MONITORING_POLICY, ...row.value });
  return parsed.success ? parsed.data : DEFAULT_MONITORING_POLICY;
}

function isCountableEvent(eventType: string, policy: MonitoringPolicy): boolean {
  switch (eventType) {
    case 'tab_hidden':
      return policy.countTabHidden;
    case 'window_blur':
      return policy.countWindowBlur;
    case 'fullscreen_exit':
      return policy.countFullscreenExit;
    case 'copy_attempt':
      return policy.countCopyAttempt;
    case 'paste_attempt':
      return policy.countPasteAttempt;
    default:
      return false;
  }
}

function computeWarningLevel(count: number, policy: MonitoringPolicy): number {
  if (count >= policy.flagThreshold) return 3;
  if (count >= policy.warning2Threshold) return 2;
  if (count >= policy.warning1Threshold) return 1;
  return 0;
}

// Public / student policy preview (used in pre-exam notice and CBT engine)
monitoringRouter.get('/monitoring/policy', async (_req, res) => {
  try {
    const policy = await getMonitoringPolicy();
    res.json({ policy });
  } catch (error) {
    console.error('Failed to load monitoring policy:', error);
    res.status(500).json({ error: 'Unable to load monitoring policy.' });
  }
});

// Record a browser-observable examination activity event (strictly server-timestamped & sequenced)
monitoringRouter.post(
  '/attempts/:attemptId/monitoring-events',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const attemptId = String(req.params['attemptId']);
      const parsed = recordEventSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid monitoring event payload.' });
        return;
      }

      const policy = await getMonitoringPolicy();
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
        res.status(403).json({ error: 'Unauthorized to record events for this attempt.' });
        return;
      }

      // If monitoring is disabled or attempt is already finalized, acknowledge safely without altering records
      if (!policy.enabled || attempt.status !== 'in_progress') {
        res.json({
          recorded: false,
          closed: attempt.status !== 'in_progress',
          enabled: policy.enabled,
          interruptionCount: attempt.monitoringInterruptionCount,
          warningLevel: attempt.monitoringWarningLevel,
          flagged: attempt.monitoringFlagged,
          policy,
        });
        return;
      }

      const { eventType, durationMs, clientTimestamp, contextTag, source } = parsed.data;
      const serverTimestamp = new Date();
      const parsedClientTs = clientTimestamp ? new Date(clientTimestamp) : null;
      const validClientTs =
        parsedClientTs && Number.isFinite(parsedClientTs.getTime()) ? parsedClientTs : null;

      const outcome = await db.transaction(async (tx) => {
        // Lock the parent attempt row so simultaneous events (e.g. tab_hidden + window_blur)
        // serialize cleanly for monotonic sequence numbers and deduplication window checks.
        const [lockedAttempt] = await tx
          .select({
            id: attempts.id,
            monitoringInterruptionCount: attempts.monitoringInterruptionCount,
            monitoringWarningLevel: attempts.monitoringWarningLevel,
            monitoringFlagged: attempts.monitoringFlagged,
            monitoringReviewStatus: attempts.monitoringReviewStatus,
          })
          .from(attempts)
          .where(eq(attempts.id, attemptId))
          .for('update');

        // Assign strictly monotonic server sequence number per attempt
        const [seqRow] = await tx
          .select({ maxSeq: sql<number>`coalesce(max(${attemptMonitoringEvents.sequenceNumber}), 0)::int` })
          .from(attemptMonitoringEvents)
          .where(eq(attemptMonitoringEvents.attemptId, attemptId));
        const sequenceNumber = (seqRow?.maxSeq ?? 0) + 1;

        const isInterruption = isCountableEvent(eventType, policy);
        let deduped = false;

        // Deduplicate paired tab_hidden <-> window_blur events occurring within dedupeWindowSeconds
        // so a single tab switch is never double-counted as two separate warnings.
        if (
          isInterruption &&
          (eventType === 'tab_hidden' || eventType === 'window_blur')
        ) {
          const companion = eventType === 'tab_hidden' ? 'window_blur' : 'tab_hidden';
          const windowStart = new Date(serverTimestamp.getTime() - policy.dedupeWindowSeconds * 1000);
          const recentCompanion = await tx
            .select({ id: attemptMonitoringEvents.id })
            .from(attemptMonitoringEvents)
            .where(
              and(
                eq(attemptMonitoringEvents.attemptId, attemptId),
                inArray(attemptMonitoringEvents.eventType, [companion, eventType]),
                eq(attemptMonitoringEvents.countedAsWarning, true),
                gte(attemptMonitoringEvents.serverTimestamp, windowStart)
              )
            )
            .limit(1);
          if (recentCompanion.length > 0) {
            deduped = true;
          }
        }

        const countedAsWarning = isInterruption && !deduped;

        await tx.insert(attemptMonitoringEvents).values({
          attemptId,
          userId: req.profile!.id,
          eventType,
          isInterruption,
          countedAsWarning,
          sequenceNumber,
          durationMs: durationMs ?? null,
          clientTimestamp: validClientTs,
          serverTimestamp,
          metadata: {
            contextTag: contextTag ?? 'PAGE',
            source: source ?? 'live',
            deduped,
          },
        });

        let interruptionCount = lockedAttempt?.monitoringInterruptionCount ?? attempt.monitoringInterruptionCount;
        let warningLevel = lockedAttempt?.monitoringWarningLevel ?? attempt.monitoringWarningLevel;
        let flagged = lockedAttempt?.monitoringFlagged ?? attempt.monitoringFlagged;
        let reviewStatus = lockedAttempt?.monitoringReviewStatus ?? attempt.monitoringReviewStatus;

        if (countedAsWarning) {
          // Recalculate from authoritative stored event rows to prevent race-condition drift
          const [countRow] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(attemptMonitoringEvents)
            .where(
              and(
                eq(attemptMonitoringEvents.attemptId, attemptId),
                eq(attemptMonitoringEvents.countedAsWarning, true)
              )
            );
          interruptionCount = countRow?.count ?? interruptionCount + 1;
          warningLevel = computeWarningLevel(interruptionCount, policy);
          if (interruptionCount >= policy.flagThreshold) {
            flagged = true;
            if (reviewStatus === 'clear') {
              reviewStatus = 'flagged';
            }
          }

          await tx
            .update(attempts)
            .set({
              monitoringInterruptionCount: interruptionCount,
              monitoringWarningLevel: warningLevel,
              monitoringFlagged: flagged,
              monitoringReviewStatus: reviewStatus,
            })
            .where(eq(attempts.id, attemptId));
        }

        return {
          sequenceNumber,
          deduped,
          countedAsWarning,
          interruptionCount,
          warningLevel,
          flagged,
          reviewStatus,
        };
      });

      res.status(201).json({
        recorded: true,
        serverTimestamp: serverTimestamp.toISOString(),
        ...outcome,
        policy,
      });
    } catch (error) {
      console.error('Failed to record monitoring event:', error);
      res.status(500).json({ error: 'Unable to log monitoring event.' });
    }
  }
);

// ============================
// ADMIN MONITORING ENDPOINTS
// ============================

adminMonitoringRouter.get('/monitoring/policy', async (_req, res) => {
  try {
    const policy = await getMonitoringPolicy();
    res.json({ policy });
  } catch (error) {
    console.error('Admin monitoring policy load failed:', error);
    res.status(500).json({ error: 'Unable to load monitoring policy.' });
  }
});

adminMonitoringRouter.put('/monitoring/policy', async (req, res) => {
  try {
    const parsed = policySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid monitoring policy.',
      });
      return;
    }

    await db
      .insert(platformSettings)
      .values({ key: 'monitoring', value: parsed.data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value: parsed.data, updatedAt: new Date() },
      });

    res.json({ policy: parsed.data });
  } catch (error) {
    console.error('Admin monitoring policy save failed:', error);
    res.status(500).json({ error: 'Unable to save monitoring policy.' });
  }
});

adminMonitoringRouter.get('/monitoring/attempts/:attemptId', async (req, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const [row] = await db
      .select({
        attempt: attempts,
        studentName: profiles.fullName,
        studentEmail: profiles.email,
        examTitle: exams.title,
      })
      .from(attempts)
      .innerJoin(profiles, eq(attempts.userId, profiles.id))
      .innerJoin(exams, eq(attempts.examId, exams.id))
      .where(eq(attempts.id, attemptId))
      .limit(1);

    if (!row) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }

    const events = await db
      .select()
      .from(attemptMonitoringEvents)
      .where(eq(attemptMonitoringEvents.attemptId, attemptId))
      .orderBy(asc(attemptMonitoringEvents.sequenceNumber));

    const summary = {
      totalEvents: events.length,
      totalInterruptions: row.attempt.monitoringInterruptionCount,
      warningLevel: row.attempt.monitoringWarningLevel,
      flagged: row.attempt.monitoringFlagged,
      reviewStatus: row.attempt.monitoringReviewStatus,
      reviewNote: row.attempt.monitoringReviewNote || '',
      reviewedAt: row.attempt.monitoringReviewedAt,
      tabVisibilityChanges: events.filter((e) => e.eventType === 'tab_hidden').length,
      windowFocusChanges: events.filter((e) => e.eventType === 'window_blur').length,
      fullscreenExits: events.filter((e) => e.eventType === 'fullscreen_exit').length,
      copyEvents: events.filter((e) => e.eventType === 'copy_attempt').length,
      pasteEvents: events.filter((e) => e.eventType === 'paste_attempt').length,
    };

    const policy = await getMonitoringPolicy();

    res.json({
      attemptId: row.attempt.id,
      studentId: row.attempt.userId,
      studentName: row.studentName,
      studentEmail: row.studentEmail,
      examTitle: row.examTitle,
      status: row.attempt.status,
      startedAt: row.attempt.startedAt,
      submittedAt: row.attempt.submittedAt,
      summary,
      policy,
      events,
    });
  } catch (error) {
    console.error('Admin monitoring attempt report failed:', error);
    res.status(500).json({ error: 'Unable to load monitoring report.' });
  }
});

adminMonitoringRouter.patch('/monitoring/attempts/:attemptId/review', async (req: AuthRequest, res) => {
  try {
    const attemptId = String(req.params['attemptId']);
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review update payload.' });
      return;
    }

    const [updated] = await db
      .update(attempts)
      .set({
        monitoringReviewStatus: parsed.data.reviewStatus,
        monitoringReviewNote: parsed.data.reviewNote.trim(),
        monitoringFlagged: parsed.data.reviewStatus === 'flagged' || parsed.data.reviewStatus === 'reviewed_action',
        monitoringReviewedBy: req.profile!.id,
        monitoringReviewedAt: new Date(),
      })
      .where(eq(attempts.id, attemptId))
      .returning({
        id: attempts.id,
        monitoringReviewStatus: attempts.monitoringReviewStatus,
        monitoringReviewNote: attempts.monitoringReviewNote,
        monitoringFlagged: attempts.monitoringFlagged,
        monitoringReviewedAt: attempts.monitoringReviewedAt,
      });

    if (!updated) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }

    res.json({ attempt: updated });
  } catch (error) {
    console.error('Admin monitoring review failed:', error);
    res.status(500).json({ error: 'Unable to save review decision.' });
  }
});

// List flagged attempts summary for admin monitoring queue
adminMonitoringRouter.get('/monitoring/flagged', async (_req, res) => {
  try {
    const rows = await db
      .select({
        attemptId: attempts.id,
        studentName: profiles.fullName,
        studentEmail: profiles.email,
        examTitle: exams.title,
        status: attempts.status,
        interruptionCount: attempts.monitoringInterruptionCount,
        warningLevel: attempts.monitoringWarningLevel,
        flagged: attempts.monitoringFlagged,
        reviewStatus: attempts.monitoringReviewStatus,
        startedAt: attempts.startedAt,
      })
      .from(attempts)
      .innerJoin(profiles, eq(attempts.userId, profiles.id))
      .innerJoin(exams, eq(attempts.examId, exams.id))
      .where(eq(attempts.monitoringFlagged, true))
      .orderBy(desc(attempts.startedAt))
      .limit(100);

    res.json({ attempts: rows });
  } catch (error) {
    console.error('Flagged attempts load failed:', error);
    res.status(500).json({ error: 'Unable to load flagged attempts.' });
  }
});
