import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

export interface ProfileRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
  grade: number | null;
  school: string | null;
  targetExam: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: ProfileRecord;
}

function getConfiguredAdminEmails(): string[] {
  const raw = process.env['ADMIN_EMAILS'] || '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function syncProfileFromToken(decoded: DecodedIdToken): Promise<ProfileRecord> {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').toLowerCase();
  const displayName = decoded.name || (email ? email.split('@')[0] : 'Student');
  const avatarUrl = decoded.picture || '';

  const adminEmails = getConfiguredAdminEmails();
  const shouldPromoteByEnv = email.length > 0 && adminEmails.includes(email);

  try {
    const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      if (shouldPromoteByEnv && current.role !== 'admin') {
        const updated = await db
          .update(profiles)
          .set({ role: 'admin', updatedAt: new Date() })
          .where(eq(profiles.id, current.id))
          .returning();
        return updated[0];
      }
      return current;
    }

    const inserted = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName: displayName,
        role: shouldPromoteByEnv ? 'admin' : 'student',
        avatarUrl,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Profile sync failed:', error);
    throw new Error('Unable to synchronize account profile.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  req.user = decoded;
  try {
    req.profile = await syncProfileFromToken(decoded);
    next();
  } catch (error) {
    console.error('Account profile sync error:', error);
    res.status(503).json({
      error: 'Unable to load your student profile from the database right now. Please try again shortly.',
    });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.profile = await syncProfileFromToken(decoded);
  } catch {
    // Ignore invalid optional token
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.profile) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.profile.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access is required for this action.' });
    return;
  }
  next();
};

export async function hasAnyAdmin(): Promise<boolean> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(profiles)
    .where(eq(profiles.role, 'admin'));
  return (row?.count ?? 0) > 0;
}
