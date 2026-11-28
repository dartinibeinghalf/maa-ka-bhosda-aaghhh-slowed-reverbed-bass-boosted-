import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildBookingMeetingDetails,
  buildMentorProfile,
  calculateBookingAmount,
  calculateClipCredits,
  canTransitionEscrow,
  checkSlotConflict,
  detectClipFlags,
  getAverageRating,
  hasRoleAtLeast,
  isValidHttpUrl,
  normalizeTopicTags,
  validateCancellationCutoff,
  validateSessionReview,
} from './src/shared/logic.ts';
import type {
  Booking,
  ClipType,
  DemoAccountSummary,
  DoubtUrgency,
  EscrowStatus,
  Role,
  SessionMode,
  SessionUser,
  VideoClip,
} from './src/shared/types.ts';
import { verifyPassword } from './server/seed.ts';
import { getUserCreditBalance, loadDatabase, saveDatabase } from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'bd_session';
const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || RUNTIME_SESSION_SECRET;
}

interface SignedSessionPayload extends SessionUser {
  exp: number;
}

function signSession(user: SessionUser): string {
  const payload: SignedSessionPayload = {
    ...user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SignedSessionPayload;
    if (!parsed.userId || !parsed.role || parsed.exp < Date.now()) {
      return null;
    }
    return {
      userId: parsed.userId,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      branchId: parsed.branchId,
      year: parsed.year,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
  const origin = String(req.headers.origin ?? '').toLowerCase();
  const referer = String(req.headers.referer ?? '').toLowerCase();
  return (
    req.secure ||
    proto === 'https' ||
    origin.startsWith('https://') ||
    referer.startsWith('https://')
  );
}

function setSessionCookie(req: Request, res: Response, user: SessionUser): string {
  const token = signSession(user);
  const isHttps = isHttpsRequest(req);

  const attributes = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
  return token;
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const attributes = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

interface AuthedRequest extends Request {
  sessionUser?: SessionUser;
}

function attachSession(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const cookies = parseCookies(req.headers.cookie);
  const raw = bearerToken || cookies[SESSION_COOKIE_NAME];
  if (raw) {
    const decoded = verifySessionToken(raw);
    if (decoded) {
      const db = loadDatabase();
      const user = db.users.find((u) => u.userId === decoded.userId);
      if (user) {
        const validBranch = db.branches.some((b) => b.id === decoded.branchId)
          ? decoded.branchId
          : user.branchId;
        req.sessionUser = {
          userId: user.userId,
          name: user.name,
          email: user.email,
          role: user.role,
          branchId: validBranch,
          year: user.year,
          assignedCourses: user.assignedCourses,
        };
      }
    }
  }
  next();
}

function verifyCsrfHeaderOrOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const customHeader = req.headers['x-requested-with'];
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;

  let originMatches = false;
  if (origin && host) {
    try {
      originMatches = new URL(origin).host === host;
    } catch {
      originMatches = false;
    }
  }

  if (customHeader === 'BranchDesk' || originMatches) {
    next();
    return;
  }

  res.status(403).json({ error: 'Cross-site request blocked.' });
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

function requireRole(minRole: Role) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.sessionUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasRoleAtLeast(req.sessionUser.role, minRole)) {
      res.status(403).json({ error: `Access denied. Requires ${minRole} role.` });
      return;
    }
    next();
  };
}

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use('/api', attachSession);
  app.use('/api', verifyCsrfHeaderOrOrigin);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'BranchDesk' });
  });

  // Auth routes
  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    res.json({ user: req.sessionUser ?? null });
  });

  app.get('/api/auth/demo-accounts', (_req, res) => {
    const db = loadDatabase();
    const accounts: DemoAccountSummary[] = db.users.map((u) => ({
      userId: u.userId,
      name: u.name,
      role: u.role,
      branchId: u.branchId,
      assignedCourses: u.assignedCourses,
    }));
    res.json({ accounts });
  });

  app.post('/api/auth/login', (req: AuthedRequest, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const db = loadDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const sessionUser: SessionUser = {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      year: user.year,
      assignedCourses: user.assignedCourses,
    };
    const token = setSessionCookie(req, res, sessionUser);
    res.json({ user: sessionUser, token });
  });

  app.post('/api/auth/demo-login', (req: AuthedRequest, res) => {
    const role = String(req.body?.role ?? '').toUpperCase() as Role;
    const requestedBranchId = typeof req.body?.branchId === 'string' ? req.body.branchId.trim() : '';
    const requestedUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';

    const db = loadDatabase();
    let user = requestedUserId
      ? db.users.find((u) => u.userId === requestedUserId)
      : undefined;

    if (!user) {
      if (role === 'JUNIOR') {
        user = db.users.find((u) => u.userId === 'u-junior-1');
      } else if (role === 'SENIOR') {
        user =
          (requestedBranchId
            ? db.users.find((u) => u.role === 'SENIOR' && u.branchId === requestedBranchId)
            : undefined) ?? db.users.find((u) => u.userId === 'u-senior-1');
      } else if (role === 'PROFESSOR') {
        user =
          (requestedBranchId
            ? db.users.find((u) => u.role === 'PROFESSOR' && u.branchId === requestedBranchId)
            : undefined) ?? db.users.find((u) => u.userId === 'u-prof-1');
      } else if (role === 'MODERATOR') {
        user = db.users.find((u) => u.userId === 'u-mod-1');
      } else {
        res.status(400).json({ error: 'Invalid demo role requested.' });
        return;
      }
    }

    if (!user) {
      res.status(404).json({ error: 'Demo account not found.' });
      return;
    }
    const branchId =
      requestedBranchId && db.branches.some((b) => b.id === requestedBranchId)
        ? requestedBranchId
        : user.branchId;
    const sessionUser: SessionUser = {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      branchId,
      year: user.year,
      assignedCourses: user.assignedCourses,
    };
    const token = setSessionCookie(req, res, sessionUser);
    res.json({ user: sessionUser, token });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Catalog (Branches, Courses, Faculty Mappings, Mentor Profiles)
  app.get('/api/catalog', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const isMod = user.role === 'MODERATOR';
    const mentors = db.users
      .filter((u) => u.role === 'SENIOR')
      .map((u) => {
        const profile = buildMentorProfile(u, db.clips, db.bookings);
        return isMod ? profile : { ...profile, totalCreditsEarned: 0 };
      })
      .sort((a, b) => b.visibilityBoost - a.visibilityBoost || b.avgRating - a.avgRating);

    res.json({
      branches: db.branches,
      courses: db.courses,
      facultyMappings: db.facultyMappings,
      mentors,
    });
  });

  // Doubt Queue routes
  app.get('/api/doubts', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : '';
    const courseCode = typeof req.query.courseCode === 'string' ? req.query.courseCode : '';
    const syllabusUnit = typeof req.query.syllabusUnit === 'string' ? req.query.syllabusUnit : '';
    const examModule = typeof req.query.examModule === 'string' ? req.query.examModule : '';
    const facultyName = typeof req.query.facultyName === 'string' ? req.query.facultyName : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const filtered = db.doubts
      .filter((d) => (!branchId || branchId === 'ALL' ? true : d.branchId === branchId))
      .filter((d) => (!courseCode ? true : d.courseCode === courseCode))
      .filter((d) => (!syllabusUnit ? true : d.syllabusUnit === syllabusUnit))
      .filter((d) => (!examModule ? true : d.examModule === examModule))
      .filter((d) => (!facultyName ? true : d.facultyName === facultyName))
      .filter((d) =>
        !q
          ? true
          : d.title.toLowerCase().includes(q) ||
            d.description.toLowerCase().includes(q) ||
            d.courseCode.toLowerCase().includes(q) ||
            d.facultyName.toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ doubts: filtered });
  });

  app.post('/api/doubts', requireRole('JUNIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const title = String(req.body?.title ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const attachmentUrlRaw = String(req.body?.attachmentUrl ?? '').trim();
    const urgency = (String(req.body?.urgency ?? 'NORMAL').toUpperCase() || 'NORMAL') as DoubtUrgency;
    const examTag = String(req.body?.examTag ?? '').trim();
    const courseCode = String(req.body?.courseCode ?? '').trim();
    const syllabusUnit = String(req.body?.syllabusUnit ?? '').trim();
    const examModule = String(req.body?.examModule ?? '').trim();
    const facultyName = String(req.body?.facultyName ?? '').trim();

    if (!title || title.length < 6) {
      res.status(400).json({ error: 'Please provide a clear doubt title (at least 6 characters).' });
      return;
    }
    if (!description || description.length < 12) {
      res.status(400).json({ error: 'Please add enough context (at least 12 characters).' });
      return;
    }
    if (!courseCode || !syllabusUnit || !examModule || !facultyName) {
      res.status(400).json({
        error: 'Course Code, Syllabus Unit, Exam Module, and Faculty Name are all required.',
      });
      return;
    }
    if (!isValidHttpUrl(attachmentUrlRaw)) {
      res.status(400).json({ error: 'Attachment URL must start with http:// or https://.' });
      return;
    }

    const db = loadDatabase();
    const course = db.courses.find((c) => c.code === courseCode);
    if (!course) {
      res.status(404).json({ error: 'Selected course does not exist.' });
      return;
    }

    const validUrgency: DoubtUrgency =
      urgency === 'URGENT' || urgency === 'EXAM_WEEK' ? urgency : 'NORMAL';

    const newDoubt = {
      id: generateId('d'),
      title,
      description,
      attachmentUrl: attachmentUrlRaw || null,
      urgency: validUrgency,
      examTag: examTag || examModule,
      branchId: course.branchId,
      courseCode: course.code,
      syllabusUnit,
      examModule,
      facultyName,
      authorId: user.userId,
      authorName: user.name,
      status: 'OPEN' as const,
      claimedById: null,
      claimedByName: null,
      resolutionType: null,
      resolutionClipId: null,
      resolutionSlotId: null,
      createdAt: new Date().toISOString(),
    };

    db.doubts.unshift(newDoubt);
    saveDatabase(db);
    res.status(201).json({ doubt: newDoubt });
  });

  app.post('/api/doubts/:id/claim', requireRole('SENIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const doubt = db.doubts.find((d) => d.id === req.params.id);
    if (!doubt) {
      res.status(404).json({ error: 'Doubt not found.' });
      return;
    }
    if (doubt.status !== 'OPEN') {
      res.status(409).json({ error: `Doubt is already ${doubt.status}.` });
      return;
    }
    doubt.status = 'CLAIMED';
    doubt.claimedById = user.userId;
    doubt.claimedByName = user.name;
    saveDatabase(db);
    res.json({ doubt });
  });

  app.post('/api/doubts/:id/resolve', requireRole('SENIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const resolutionType = req.body?.resolutionType === 'SESSION' ? 'SESSION' : 'CLIP';
    const resolutionClipId = req.body?.resolutionClipId ? String(req.body.resolutionClipId) : null;
    const resolutionSlotId = req.body?.resolutionSlotId ? String(req.body.resolutionSlotId) : null;

    const db = loadDatabase();
    const doubt = db.doubts.find((d) => d.id === req.params.id);
    if (!doubt) {
      res.status(404).json({ error: 'Doubt not found.' });
      return;
    }
    if (doubt.claimedById && doubt.claimedById !== user.userId && user.role !== 'MODERATOR') {
      res.status(403).json({ error: 'This doubt is claimed by another mentor.' });
      return;
    }

    doubt.status = 'RESOLVED';
    doubt.claimedById = doubt.claimedById ?? user.userId;
    doubt.claimedByName = doubt.claimedByName ?? user.name;
    doubt.resolutionType = resolutionType;
    doubt.resolutionClipId = resolutionClipId;
    doubt.resolutionSlotId = resolutionSlotId;
    saveDatabase(db);
    res.json({ doubt });
  });

  app.delete('/api/doubts/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const index = db.doubts.findIndex((d) => d.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Doubt not found.' });
      return;
    }
    const doubt = db.doubts[index];
    if (doubt.authorId !== user.userId && user.role !== 'MODERATOR') {
      res.status(403).json({ error: 'You can only delete your own posted doubts.' });
      return;
    }
    db.doubts.splice(index, 1);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Video Clips routes
  app.get('/api/clips', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();

    const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : '';
    const courseCode = typeof req.query.courseCode === 'string' ? req.query.courseCode : '';
    const syllabusUnit = typeof req.query.syllabusUnit === 'string' ? req.query.syllabusUnit : '';
    const examModule = typeof req.query.examModule === 'string' ? req.query.examModule : '';
    const facultyName = typeof req.query.facultyName === 'string' ? req.query.facultyName : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const isMod = user.role === 'MODERATOR';
    const canInspectAllClips = isMod || user.role === 'PROFESSOR';
    const visibleClips = db.clips
      .filter((c) => {
        if (canInspectAllClips) return true;
        return c.moderationStatus === 'APPROVED' || c.authorId === user.userId;
      })
      .filter((c) => (!branchId || branchId === 'ALL' ? true : c.branchId === branchId))
      .filter((c) => (!courseCode ? true : c.courseCode === courseCode))
      .filter((c) => (!syllabusUnit ? true : c.syllabusUnit === syllabusUnit))
      .filter((c) => (!examModule ? true : c.examModule === examModule))
      .filter((c) => (!facultyName ? true : c.facultyName === facultyName))
      .filter((c) =>
        !q
          ? true
          : c.title.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q) ||
            c.courseCode.toLowerCase().includes(q) ||
            c.facultyName.toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((c) => (isMod ? c : { ...c, creditsAwarded: 0 }));

    res.json({ clips: visibleClips });
  });

  app.post('/api/clips', requireRole('SENIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const title = String(req.body?.title ?? '').trim();
    const summary = String(req.body?.summary ?? '').trim();
    const clipType = (String(req.body?.clipType ?? 'CONCEPT').toUpperCase() || 'CONCEPT') as ClipType;
    const durationMinutes = Number(req.body?.durationMinutes ?? 8);
    const courseCode = String(req.body?.courseCode ?? '').trim();
    const syllabusUnit = String(req.body?.syllabusUnit ?? '').trim();
    const examModule = String(req.body?.examModule ?? '').trim();
    const facultyName = String(req.body?.facultyName ?? '').trim();
    const doubtId = req.body?.doubtId ? String(req.body.doubtId).trim() : null;
    const rawChapters = Array.isArray(req.body?.chapters) ? req.body.chapters : [];

    if (!title || title.length < 5) {
      res.status(400).json({ error: 'Clip title must be at least 5 characters.' });
      return;
    }
    if (!courseCode || !syllabusUnit || !examModule || !facultyName) {
      res.status(400).json({
        error: 'Course Code, Syllabus Unit, Exam Module, and Faculty Name are required.',
      });
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 45) {
      res.status(400).json({ error: 'Duration must be between 1 and 45 minutes.' });
      return;
    }

    const db = loadDatabase();
    const course = db.courses.find((c) => c.code === courseCode);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const qualityCheck = detectClipFlags({
      title,
      summary,
      courseCode,
      syllabusUnit,
      existingClips: db.clips,
    });

    const thumbnailUrl = courseCode.startsWith('EC')
      ? '/src/assets/images/thumb_circuits_lab_1795861144279.jpg'
      : courseCode === 'CS204'
        ? '/src/assets/images/thumb_systems_notes_1795861144930.jpg'
        : '/src/assets/images/thumb_algorithms_board_1795861144843.jpg';

    const chapters = rawChapters
      .filter((ch: unknown) => ch && typeof ch === 'object')
      .map((ch: { timestamp?: unknown; title?: unknown }) => ({
        timestamp: String(ch.timestamp ?? '00:00').trim() || '00:00',
        title: String(ch.title ?? 'Topic segment').trim() || 'Topic segment',
      }));

    const newClip: VideoClip = {
      id: generateId('clip'),
      title,
      summary: summary || 'Topic-scoped peer walkthrough.',
      clipType,
      durationMinutes: Math.round(durationMinutes),
      branchId: course.branchId,
      courseCode: course.code,
      syllabusUnit,
      examModule,
      facultyName,
      authorId: user.userId,
      authorName: user.name,
      doubtId,
      thumbnailUrl,
      chapters: chapters.length > 0 ? chapters : [{ timestamp: '00:00', title: 'Concept overview' }],
      ratings: [],
      upvoterIds: [],
      moderationStatus: qualityCheck.status,
      flagReason: qualityCheck.flagReason,
      creditsAwarded: 0,
      createdAt: new Date().toISOString(),
      approvedAt: null,
    };

    db.clips.unshift(newClip);

    if (doubtId) {
      const linkedDoubt = db.doubts.find((d) => d.id === doubtId);
      if (linkedDoubt) {
        linkedDoubt.status = 'RESOLVED';
        linkedDoubt.claimedById = linkedDoubt.claimedById ?? user.userId;
        linkedDoubt.claimedByName = linkedDoubt.claimedByName ?? user.name;
        linkedDoubt.resolutionType = 'CLIP';
        linkedDoubt.resolutionClipId = newClip.id;
      }
    }

    saveDatabase(db);
    res.status(201).json({ clip: newClip });
  });

  app.post('/api/clips/:id/upvote', requireRole('JUNIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const clip = db.clips.find((c) => c.id === req.params.id);
    if (!clip) {
      res.status(404).json({ error: 'Clip not found.' });
      return;
    }
    const idx = clip.upvoterIds.indexOf(user.userId);
    if (idx === -1) {
      clip.upvoterIds.push(user.userId);
    } else {
      clip.upvoterIds.splice(idx, 1);
    }
    saveDatabase(db);
    res.json({ clip });
  });

  app.post('/api/clips/:id/rate', requireRole('JUNIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const stars = Number(req.body?.stars ?? 0);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    const db = loadDatabase();
    const clip = db.clips.find((c) => c.id === req.params.id);
    if (!clip) {
      res.status(404).json({ error: 'Clip not found.' });
      return;
    }
    const existing = clip.ratings.find((r) => r.userId === user.userId);
    if (existing) {
      existing.stars = stars;
    } else {
      clip.ratings.push({ userId: user.userId, stars });
    }
    saveDatabase(db);
    res.json({ clip });
  });

  app.post('/api/clips/:id/moderate', requireRole('MODERATOR'), (req: AuthedRequest, res) => {
    const decision = String(req.body?.decision ?? '').toUpperCase();
    const reason = String(req.body?.reason ?? '').trim();

    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      res.status(400).json({ error: 'Decision must be APPROVE or REJECT.' });
      return;
    }

    const db = loadDatabase();
    const clip = db.clips.find((c) => c.id === req.params.id);
    if (!clip) {
      res.status(404).json({ error: 'Clip not found.' });
      return;
    }

    if (decision === 'REJECT') {
      clip.moderationStatus = 'REJECTED';
      clip.flagReason = reason || clip.flagReason || 'Rejected by department moderator.';
      saveDatabase(db);
      res.json({ clip, ledgerEntry: null });
      return;
    }

    // Approve & calculate credits
    const alreadyPaid = db.creditLedger.some(
      (entry) => entry.type === 'CLIP_EARN' && entry.referenceId === clip.id,
    );

    clip.moderationStatus = 'APPROVED';
    clip.flagReason = null;
    clip.approvedAt = new Date().toISOString();

    let ledgerEntry = null;
    if (!alreadyPaid) {
      const avgRating = getAverageRating(clip.ratings);
      const breakdown = calculateClipCredits({
        durationMinutes: clip.durationMinutes,
        avgRating,
        upvoteCount: clip.upvoterIds.length,
      });
      clip.creditsAwarded = breakdown.totalCredits;
      const prevBalance = getUserCreditBalance(db, clip.authorId);
      ledgerEntry = {
        id: generateId('led'),
        userId: clip.authorId,
        type: 'CLIP_EARN' as const,
        amount: breakdown.totalCredits,
        balanceAfter: prevBalance + breakdown.totalCredits,
        referenceId: clip.id,
        description: `Approved clip: ${clip.title}`,
        breakdown,
        createdAt: new Date().toISOString(),
      };
      db.creditLedger.unshift(ledgerEntry);
    }

    saveDatabase(db);
    res.json({ clip, ledgerEntry });
  });

  app.post('/api/clips/:id/professor-review', requireRole('PROFESSOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const decision = String(req.body?.decision ?? '').toUpperCase();
    const note = String(req.body?.note ?? '').trim().slice(0, 400);

    if (decision !== 'ENDORSE' && decision !== 'FLAG') {
      res.status(400).json({ error: 'Decision must be ENDORSE or FLAG.' });
      return;
    }
    if (decision === 'FLAG' && note.length < 5) {
      res.status(400).json({ error: 'Please provide a brief syllabus note (at least 5 characters) when flagging a clip.' });
      return;
    }

    const db = loadDatabase();
    const clip = db.clips.find((c) => c.id === req.params.id);
    if (!clip) {
      res.status(404).json({ error: 'Clip not found.' });
      return;
    }

    if (decision === 'ENDORSE') {
      clip.syllabusAccuracyStatus = 'ENDORSED';
      clip.syllabusReviewedBy = user.name;
      clip.syllabusNote = note || 'Endorsed for syllabus and exam rubric accuracy.';
    } else {
      clip.syllabusAccuracyStatus = 'FLAGGED_SYLLABUS';
      clip.syllabusReviewedBy = user.name;
      clip.syllabusNote = note;
      clip.moderationStatus = 'FLAGGED';
      clip.flagReason = `Professor Syllabus Flag (${user.name}): ${note}`;
    }

    saveDatabase(db);
    res.json({ clip: user.role === 'MODERATOR' ? clip : { ...clip, creditsAwarded: 0 } });
  });

  // Credits & Perks routes (Moderator-only visibility)
  app.get('/api/credits', requireRole('MODERATOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const targetUserId =
      typeof req.query.mentorId === 'string' && req.query.mentorId.trim()
        ? req.query.mentorId.trim()
        : 'u-senior-1';
    const balance = getUserCreditBalance(db, targetUserId);
    const ledger = db.creditLedger
      .filter((e) => !req.query.mentorId || e.userId === targetUserId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const redemptions = db.redemptions
      .filter((r) => !req.query.mentorId || r.userId === targetUserId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const userRecord = db.users.find((u) => u.userId === targetUserId) ?? db.users.find((u) => u.userId === user.userId);
    const mentorProfile = userRecord
      ? buildMentorProfile(userRecord, db.clips, db.bookings)
      : null;

    res.json({
      balance,
      ledger,
      perks: db.perks,
      redemptions,
      mentorProfile,
    });
  });

  app.post('/api/credits/redeem', requireRole('MODERATOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const perkId = String(req.body?.perkId ?? '').trim();
    const db = loadDatabase();
    const perk = db.perks.find((p) => p.id === perkId);
    if (!perk) {
      res.status(404).json({ error: 'Perk not found.' });
      return;
    }

    const balance = getUserCreditBalance(db, user.userId);
    if (balance < perk.costCredits) {
      res.status(400).json({
        error: `Insufficient credits. Need ${perk.costCredits} cr, current balance is ${balance} cr.`,
      });
      return;
    }

    const nextBalance = balance - perk.costCredits;
    const redemption = {
      id: generateId('red'),
      userId: user.userId,
      perkId: perk.id,
      perkTitle: perk.title,
      costCredits: perk.costCredits,
      status: perk.category === 'MOCK_INTERVIEW' ? ('SCHEDULED' as const) : ('ISSUED' as const),
      code: `BD-${perk.category.slice(0, 4)}-${crypto.randomInt(1000, 9999)}`,
      createdAt: new Date().toISOString(),
    };

    const ledgerEntry = {
      id: generateId('led'),
      userId: user.userId,
      type: 'REDEMPTION' as const,
      amount: -perk.costCredits,
      balanceAfter: nextBalance,
      referenceId: perk.id,
      description: `Redeemed: ${perk.title}`,
      breakdown: null,
      createdAt: new Date().toISOString(),
    };

    db.redemptions.unshift(redemption);
    db.creditLedger.unshift(ledgerEntry);
    saveDatabase(db);
    res.status(201).json({ balance: nextBalance, redemption, ledgerEntry });
  });

  // Tutoring Slots & 1-on-1 Marketplace
  app.get('/api/slots', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const isMod = user.role === 'MODERATOR';
    const db = loadDatabase();
    const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : '';
    const courseCode = typeof req.query.courseCode === 'string' ? req.query.courseCode : '';
    const facultyName = typeof req.query.facultyName === 'string' ? req.query.facultyName : '';
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : Infinity;

    const mentorMap = new Map(
      db.users
        .filter((u) => u.role === 'SENIOR')
        .map((u) => {
          const profile = buildMentorProfile(u, db.clips, db.bookings);
          return [u.userId, isMod ? profile : { ...profile, totalCreditsEarned: 0 }];
        }),
    );

    const enrichedSlots = db.slots
      .filter((s) => s.status !== 'CANCELLED')
      .filter((s) => (!branchId || branchId === 'ALL' ? true : s.branchId === branchId))
      .filter((s) => (!courseCode ? true : s.courseCode === courseCode))
      .filter((s) => (!facultyName ? true : s.facultyName === facultyName))
      .filter((s) => (!Number.isFinite(maxPrice) ? true : s.price <= maxPrice))
      .map((s) => ({
        ...s,
        mentorProfile: mentorMap.get(s.mentorId) ?? null,
      }))
      .sort((a, b) => {
        const boostDiff = (b.mentorProfile?.visibilityBoost ?? 1) - (a.mentorProfile?.visibilityBoost ?? 1);
        if (boostDiff !== 0) return boostDiff;
        return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
      });

    res.json({ slots: enrichedSlots });
  });

  app.post('/api/slots', requireRole('SENIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const title = String(req.body?.title ?? '').trim();
    const courseCode = String(req.body?.courseCode ?? '').trim();
    const syllabusUnit = String(req.body?.syllabusUnit ?? '').trim();
    const examModule = String(req.body?.examModule ?? '').trim();
    const facultyName = String(req.body?.facultyName ?? '').trim();
    const startTime = String(req.body?.startTime ?? '').trim();
    const durationMinutes = Number(req.body?.durationMinutes ?? 60);
    const price = Number(req.body?.price ?? 20);

    if (!title || !courseCode || !syllabusUnit || !examModule || !facultyName || !startTime) {
      res.status(400).json({ error: 'All slot fields are required.' });
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 120) {
      res.status(400).json({ error: 'Duration must be between 15 and 120 minutes.' });
      return;
    }
    if (!Number.isFinite(price) || price < 5 || price > 150) {
      res.status(400).json({ error: 'Price must be between $5 and $150.' });
      return;
    }

    const parsedStart = new Date(startTime);
    if (Number.isNaN(parsedStart.getTime())) {
      res.status(400).json({ error: 'Invalid start time format.' });
      return;
    }

    const db = loadDatabase();
    const course = db.courses.find((c) => c.code === courseCode);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const userRecord = db.users.find((u) => u.userId === user.userId);
    if (userRecord) {
      const mentorProfile = buildMentorProfile(userRecord, db.clips, db.bookings);
      const effectiveHourly = (price / durationMinutes) * 60;
      if (effectiveHourly > mentorProfile.rateCapPerHour + 0.01) {
        res.status(400).json({
          error: `Your ${mentorProfile.tier} tier caps hourly rates at $${mentorProfile.rateCapPerHour}/hr (requested $${Math.round(effectiveHourly)}/hr).`,
        });
        return;
      }
    }

    const startIso = parsedStart.toISOString();
    if (checkSlotConflict(db.slots, user.userId, startIso, durationMinutes)) {
      res.status(409).json({ error: 'This time window overlaps with an existing slot.' });
      return;
    }

    const newSlot = {
      id: generateId('slot'),
      mentorId: user.userId,
      mentorName: user.name,
      branchId: course.branchId,
      courseCode: course.code,
      syllabusUnit,
      examModule,
      facultyName,
      title,
      startTime: startIso,
      durationMinutes,
      price: Math.round(price),
      status: 'OPEN' as const,
      createdAt: new Date().toISOString(),
    };

    db.slots.unshift(newSlot);
    saveDatabase(db);
    res.status(201).json({ slot: newSlot });
  });

  app.delete('/api/slots/:id', requireRole('SENIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const slot = db.slots.find((s) => s.id === req.params.id);
    if (!slot) {
      res.status(404).json({ error: 'Slot not found.' });
      return;
    }
    if (slot.mentorId !== user.userId && user.role !== 'MODERATOR') {
      res.status(403).json({ error: 'You can only cancel your own slots.' });
      return;
    }
    if (slot.status === 'BOOKED') {
      res.status(409).json({ error: 'Booked slots must be cancelled or rescheduled from Bookings.' });
      return;
    }
    slot.status = 'CANCELLED';
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Bookings & Escrow State Machine
  app.get('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const bookings = db.bookings
      .filter((b) => {
        if (user.role === 'MODERATOR') return true;
        return b.juniorId === user.userId || b.mentorId === user.userId;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    res.json({ bookings });
  });

  app.post('/api/bookings', requireRole('JUNIOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const slotId = String(req.body?.slotId ?? '').trim();
    const rawMode = String(req.body?.sessionMode ?? 'ONLINE').trim().toUpperCase();
    const sessionMode: SessionMode = rawMode === 'OFFLINE' ? 'OFFLINE' : 'ONLINE';
    const db = loadDatabase();
    const slot = db.slots.find((s) => s.id === slotId);
    if (!slot) {
      res.status(404).json({ error: 'Tutoring slot not found.' });
      return;
    }
    if (slot.status !== 'OPEN') {
      res.status(409).json({ error: 'This slot is no longer available.' });
      return;
    }
    if (slot.mentorId === user.userId) {
      res.status(400).json({ error: 'You cannot book your own mentoring slot.' });
      return;
    }

    // Conflict check for junior across existing HELD bookings
    const candidateStart = new Date(slot.startTime).getTime();
    const candidateEnd = candidateStart + slot.durationMinutes * 60_000;
    const juniorOverlap = db.bookings.some((b) => {
      if (b.juniorId !== user.userId || b.escrowStatus !== 'HELD') return false;
      const bStart = new Date(b.startTime).getTime();
      const bEnd = bStart + b.durationMinutes * 60_000;
      return candidateStart < bEnd && candidateEnd > bStart;
    });

    if (juniorOverlap) {
      res.status(409).json({ error: 'You already have an active session scheduled during this time.' });
      return;
    }

    slot.status = 'BOOKED';
    const now = new Date().toISOString();
    const bookingId = generateId('book');
    const amount = calculateBookingAmount(slot.price, sessionMode);
    const { meetLink, meetingLocation } = buildBookingMeetingDetails({
      sessionMode,
      branchId: slot.branchId,
      bookingId,
      configuredMeetUrl: process.env.GOOGLE_MEET_URL,
    });
    const detailLine =
      sessionMode === 'ONLINE'
        ? `Google Meet: ${meetLink}`
        : `Campus Location: ${meetingLocation}`;
    const booking: Booking = {
      id: bookingId,
      slotId: slot.id,
      juniorId: user.userId,
      juniorName: user.name,
      mentorId: slot.mentorId,
      mentorName: slot.mentorName,
      branchId: slot.branchId,
      courseCode: slot.courseCode,
      syllabusUnit: slot.syllabusUnit,
      facultyName: slot.facultyName,
      title: slot.title,
      startTime: slot.startTime,
      durationMinutes: slot.durationMinutes,
      sessionMode,
      meetLink,
      meetingLocation,
      amount,
      escrowStatus: 'HELD',
      sessionNotes: `Session Notes (${sessionMode}) — ${slot.courseCode} (${slot.facultyName})\nTopic: ${slot.title}\n${detailLine}\n\nKey derivations and action items:\n- `,
      whiteboardSnapshot: null,
      disputeReason: null,
      noShowReportedBy: null,
      rescheduleNote: null,
      resolutionNote: null,
      createdAt: now,
      updatedAt: now,
    };

    db.bookings.unshift(booking);
    saveDatabase(db);
    res.status(201).json({ booking, slot });
  });

  app.patch('/api/bookings/:id/workspace', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const isParticipant =
      booking.juniorId === user.userId ||
      booking.mentorId === user.userId ||
      user.role === 'MODERATOR';
    if (!isParticipant) {
      res.status(403).json({ error: 'Not authorized to edit this session workspace.' });
      return;
    }

    if (typeof req.body?.sessionNotes === 'string') {
      booking.sessionNotes = req.body.sessionNotes.slice(0, 12000);
    }
    if (typeof req.body?.whiteboardSnapshot === 'string') {
      const snap = req.body.whiteboardSnapshot;
      if (snap.startsWith('data:image/png;base64,')) {
        booking.whiteboardSnapshot = snap;
      }
    }
    booking.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ booking });
  });

  app.post('/api/bookings/:id/escrow', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const action = String(req.body?.action ?? '').toUpperCase();
    const db = loadDatabase();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const isJunior = booking.juniorId === user.userId;
    const isMentor = booking.mentorId === user.userId;
    const isModerator = user.role === 'MODERATOR';
    if (!isJunior && !isMentor && !isModerator) {
      res.status(403).json({ error: 'Not authorized for this booking.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (action === 'RELEASE') {
      if (!isJunior && !isModerator) {
        res.status(403).json({ error: 'Only the Junior learner or a Moderator can confirm and release escrow.' });
        return;
      }
      const check = canTransitionEscrow(booking.escrowStatus, 'RELEASED', user.role);
      if (!check.ok) {
        res.status(400).json({ error: check.reason });
        return;
      }
      booking.escrowStatus = 'RELEASED';
      booking.resolutionNote = 'Junior confirmed session completion; escrow released to mentor.';
      booking.updatedAt = nowIso;
      saveDatabase(db);
      res.json({ booking });
      return;
    }

    if (action === 'CANCEL_REFUND') {
      if (booking.escrowStatus !== 'HELD') {
        res.status(400).json({ error: 'Only HELD bookings can be cancelled for automatic refund.' });
        return;
      }
      const cutoff = validateCancellationCutoff(booking.startTime, nowIso, 6);
      if (!cutoff.allowedForAutoRefund && !isMentor && !isModerator) {
        res.status(400).json({
          error: `Automatic refund requires cancelling at least 6 hours before start (${cutoff.hoursRemaining}h remaining). You can Reschedule or Open a Dispute.`,
        });
        return;
      }
      booking.escrowStatus = 'REFUNDED';
      booking.resolutionNote = isMentor
        ? 'Cancelled by mentor; full escrow refunded.'
        : 'Cancelled before 6-hour cutoff; full escrow refunded.';
      booking.updatedAt = nowIso;
      const slot = db.slots.find((s) => s.id === booking.slotId);
      if (slot) slot.status = 'OPEN';
      saveDatabase(db);
      res.json({ booking });
      return;
    }

    if (action === 'RESCHEDULE') {
      if (booking.escrowStatus !== 'HELD') {
        res.status(400).json({ error: 'Only HELD bookings can be rescheduled.' });
        return;
      }
      const nextTime = String(req.body?.newStartTime ?? '').trim();
      const parsed = new Date(nextTime);
      if (!nextTime || Number.isNaN(parsed.getTime())) {
        res.status(400).json({ error: 'Valid newStartTime is required.' });
        return;
      }
      const nextIso = parsed.toISOString();
      const otherSlots = db.slots.filter((s) => s.id !== booking.slotId);
      if (checkSlotConflict(otherSlots, booking.mentorId, nextIso, booking.durationMinutes)) {
        res.status(409).json({ error: 'Requested reschedule window conflicts with another slot.' });
        return;
      }
      booking.startTime = nextIso;
      booking.rescheduleNote = `Rescheduled by ${user.name} to ${nextIso}`;
      booking.updatedAt = nowIso;
      const slot = db.slots.find((s) => s.id === booking.slotId);
      if (slot) slot.startTime = nextIso;
      saveDatabase(db);
      res.json({ booking });
      return;
    }

    if (action === 'DISPUTE') {
      const reason = String(req.body?.reason ?? '').trim();
      if (reason.length < 8) {
        res.status(400).json({ error: 'Please explain the dispute or no-show reason (min 8 chars).' });
        return;
      }
      const check = canTransitionEscrow(booking.escrowStatus, 'DISPUTED', user.role);
      if (!check.ok) {
        res.status(400).json({ error: check.reason });
        return;
      }
      booking.escrowStatus = 'DISPUTED';
      booking.disputeReason = reason;
      booking.noShowReportedBy = user.userId;
      booking.updatedAt = nowIso;
      saveDatabase(db);
      res.json({ booking });
      return;
    }

    if (action === 'MODERATOR_RESOLVE') {
      if (!isModerator) {
        res.status(403).json({ error: 'Only a Moderator can resolve escrow disputes.' });
        return;
      }
      const target = String(req.body?.targetStatus ?? '').toUpperCase() as EscrowStatus;
      const note = String(req.body?.note ?? '').trim();
      const check = canTransitionEscrow(booking.escrowStatus, target, user.role);
      if (!check.ok) {
        res.status(400).json({ error: check.reason });
        return;
      }
      booking.escrowStatus = target;
      booking.resolutionNote = note || `Resolved by Moderator (${target}).`;
      booking.updatedAt = nowIso;
      saveDatabase(db);
      res.json({ booking });
      return;
    }

    res.status(400).json({ error: 'Unsupported escrow action.' });
  });

  app.post('/api/bookings/:id/review', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const db = loadDatabase();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.juniorId !== user.userId && user.role !== 'MODERATOR') {
      res.status(403).json({ error: 'Only the Junior learner can submit a session review.' });
      return;
    }
    if (booking.escrowStatus !== 'RELEASED') {
      res.status(400).json({ error: 'You can review a session after completion (RELEASED).' });
      return;
    }
    const validation = validateSessionReview(req.body?.rating, req.body?.review);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const nowIso = new Date().toISOString();
    booking.juniorRating = validation.rating;
    booking.juniorReview = validation.review;
    booking.reviewedAt = nowIso;
    booking.updatedAt = nowIso;
    saveDatabase(db);
    res.json({ booking });
  });

  // Moderator Mapping Management
  app.post('/api/moderator/faculty', requireRole('MODERATOR'), (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const branchId = String(req.body?.branchId ?? '').trim();
    const courseCodesRaw = Array.isArray(req.body?.courseCodes)
      ? req.body.courseCodes.map((c: unknown) => String(c).trim()).filter(Boolean)
      : [];
    const examPattern = String(req.body?.examPattern ?? '').trim();
    const gradingNuance = String(req.body?.gradingNuance ?? '').trim();

    if (!name || !branchId || courseCodesRaw.length === 0 || !examPattern) {
      res.status(400).json({ error: 'Faculty name, branch, course codes, and exam pattern are required.' });
      return;
    }

    const db = loadDatabase();
    const existing = db.facultyMappings.find(
      (f) => f.name.toLowerCase() === name.toLowerCase() && f.branchId === branchId,
    );

    if (existing) {
      existing.courseCodes = Array.from(new Set([...existing.courseCodes, ...courseCodesRaw]));
      existing.examPattern = examPattern;
      existing.gradingNuance = gradingNuance || existing.gradingNuance;
      saveDatabase(db);
      res.json({ facultyMapping: existing });
      return;
    }

    const created = {
      id: generateId('fac'),
      name,
      branchId,
      courseCodes: courseCodesRaw,
      examPattern,
      gradingNuance: gradingNuance || 'Standard rubric applies.',
    };
    db.facultyMappings.push(created);
    saveDatabase(db);
    res.status(201).json({ facultyMapping: created });
  });

  app.post('/api/moderator/courses', requireRole('MODERATOR'), (req, res) => {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const title = String(req.body?.title ?? '').trim();
    const branchId = String(req.body?.branchId ?? '').trim();
    const semester = Number(req.body?.semester ?? 3);
    const units = Array.isArray(req.body?.units)
      ? req.body.units.map((u: unknown) => String(u).trim()).filter(Boolean)
      : [];
    const examModules = Array.isArray(req.body?.examModules)
      ? req.body.examModules.map((m: unknown) => String(m).trim()).filter(Boolean)
      : ['Midterm', 'End-Sem Exam'];

    if (!code || !title || !branchId || units.length === 0) {
      res.status(400).json({ error: 'Course code, title, branch, and at least 1 syllabus unit are required.' });
      return;
    }

    const db = loadDatabase();
    const existing = db.courses.find((c) => c.code === code);
    if (existing) {
      existing.title = title;
      existing.units = Array.from(new Set([...existing.units, ...units]));
      existing.examModules = Array.from(new Set([...existing.examModules, ...examModules]));
      saveDatabase(db);
      res.json({ course: existing });
      return;
    }

    const created = {
      code,
      title,
      branchId,
      semester: Number.isFinite(semester) ? semester : 3,
      units,
      examModules,
    };
    db.courses.push(created);
    saveDatabase(db);
    res.status(201).json({ course: created });
  });

  // Professor Self-Managed Faculty Topic Tags & Rubric Notes
  app.post('/api/professor/faculty-tags', requireRole('PROFESSOR'), (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const topicTags = normalizeTopicTags(req.body?.topicTags ?? []);
    const examPattern = String(req.body?.examPattern ?? '').trim().slice(0, 400);
    const gradingNuance = String(req.body?.gradingNuance ?? '').trim().slice(0, 400);
    const courseCodesRaw = Array.isArray(req.body?.courseCodes)
      ? req.body.courseCodes.map((c: unknown) => String(c).trim().toUpperCase()).filter(Boolean)
      : [];

    const db = loadDatabase();
    let mapping = db.facultyMappings.find(
      (f) => f.name.toLowerCase() === user.name.toLowerCase(),
    );

    if (mapping) {
      if (
        mapping.name.toLowerCase() !== user.name.toLowerCase() &&
        user.role !== 'MODERATOR'
      ) {
        res.status(403).json({ error: 'Professors can only edit their own faculty topic tags.' });
        return;
      }
      mapping.topicTags = topicTags;
      if (examPattern) mapping.examPattern = examPattern;
      if (gradingNuance) mapping.gradingNuance = gradingNuance;
      if (courseCodesRaw.length > 0) mapping.courseCodes = courseCodesRaw;
    } else {
      mapping = {
        id: generateId('fac'),
        name: user.name,
        branchId: user.branchId,
        courseCodes:
          courseCodesRaw.length > 0
            ? courseCodesRaw
            : user.assignedCourses && user.assignedCourses.length > 0
              ? user.assignedCourses
              : [],
        examPattern: examPattern || 'Standard syllabus-aligned midterm and end-sem evaluation.',
        gradingNuance: gradingNuance || 'Step-by-step rubric verification applies.',
        topicTags,
      };
      db.facultyMappings.push(mapping);
    }

    saveDatabase(db);
    res.json({ facultyMapping: mapping });
  });

  // Frontend Vite or Static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BranchDesk server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start BranchDesk server:', err);
  process.exit(1);
});
