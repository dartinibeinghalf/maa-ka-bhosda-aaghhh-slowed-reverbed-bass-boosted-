import {
  ROLE_LEVEL,
  type ClipModerationStatus,
  type CreditBreakdown,
  type EscrowStatus,
  type MentorProfile,
  type MentorTier,
  type Role,
  type SessionMode,
  type TutoringSlot,
  type UserRecord,
  type VideoClip,
  type Booking,
} from './types.ts';

export function hasRoleAtLeast(userRole: Role, requiredRole: Role): boolean {
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[requiredRole];
}

export function normalizeTopicTags(raw: string[] | string): string[] {
  const list = Array.isArray(raw) ? raw : raw.split(',');
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const clean = String(item).trim().replace(/\s+/g, ' ');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean.slice(0, 48));
    }
  }
  return result.slice(0, 20);
}

export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getAverageRating(ratings: { stars: number }[]): number {
  if (!ratings.length) return 0;
  const total = ratings.reduce((sum, item) => sum + item.stars, 0);
  return Math.round((total / ratings.length) * 10) / 10;
}

export function calculateClipCredits(params: {
  durationMinutes: number;
  avgRating: number;
  upvoteCount?: number;
}): CreditBreakdown {
  const clampedDuration = Math.max(1, Math.min(25, Math.round(params.durationMinutes)));
  const baseCredits = 20;
  const durationBonus = clampedDuration * 4;
  const avgRating = Math.max(0, Math.min(5, params.avgRating));
  const ratingMultiplier =
    avgRating > 0 ? Math.round((0.7 + avgRating * 0.16) * 100) / 100 : 1.0;
  const upvoteBonus = 0;
  const subtotal = baseCredits + durationBonus;
  const totalCredits = Math.round(subtotal * ratingMultiplier);

  const formulaSummary = `(${baseCredits} base + ${clampedDuration}m × 4) × ${ratingMultiplier.toFixed(2)} rating = ${totalCredits} cr`;

  return {
    baseCredits,
    durationBonus,
    avgRating,
    ratingMultiplier,
    upvoteBonus,
    totalCredits,
    formulaSummary,
  };
}

export function calculateBookingAmount(baseOnlinePrice: number, mode: SessionMode): number {
  const cleanBase = Math.max(1, Math.round(baseOnlinePrice));
  if (mode === 'OFFLINE') {
    return Math.max(cleanBase + 2, Math.round(cleanBase * 1.4));
  }
  return cleanBase;
}

const OFFLINE_LOCATIONS_BY_BRANCH: Record<string, string[]> = {
  cse: ['Central Library Study Room 2', 'CSE Block Seminar Room 104'],
  ece: ['ECE Innovation Lab Annex', 'Central Library Study Room 3'],
  me: ['Mechanical CAD Lounge 102', 'Central Library Study Room 4'],
  civil: ['Civil Design Studio Room 208', 'Central Library Study Room 1'],
  it: ['IT Collaboration Pod B', 'Central Library Study Room 2'],
};

export const DEFAULT_GOOGLE_MEET_URL = 'https://meet.google.com/new';

export function resolveGoogleMeetUrl(configuredUrl?: string | null): string {
  const trimmed = (configuredUrl ?? '').trim();
  if (!trimmed) return DEFAULT_GOOGLE_MEET_URL;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'meet.google.com' || parsed.hostname.endsWith('.meet.google.com'))
    ) {
      return parsed.toString();
    }
  } catch {
    // Fall back to default real Google Meet URL
  }
  return DEFAULT_GOOGLE_MEET_URL;
}

export function buildBookingMeetingDetails(params: {
  sessionMode: SessionMode;
  branchId: string;
  bookingId: string;
  configuredMeetUrl?: string | null;
}): { meetLink: string | null; meetingLocation: string | null } {
  const seedHash = params.bookingId
    .split('')
    .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);

  if (params.sessionMode === 'OFFLINE') {
    const options =
      OFFLINE_LOCATIONS_BY_BRANCH[params.branchId.toLowerCase()] ?? [
        'Central Library Study Room 2',
        'Academic Mentoring Commons Room 105',
      ];
    return {
      meetLink: null,
      meetingLocation: options[seedHash % options.length],
    };
  }

  return {
    meetLink: resolveGoogleMeetUrl(params.configuredMeetUrl),
    meetingLocation: null,
  };
}

export function detectClipFlags(params: {
  title: string;
  summary: string;
  courseCode: string;
  syllabusUnit: string;
  existingClips: Pick<VideoClip, 'id' | 'title' | 'courseCode' | 'moderationStatus'>[];
}): { status: ClipModerationStatus; flagReason: string | null } {
  const normalizedTitle = params.title.trim().toLowerCase();
  const normalizedSummary = params.summary.trim().toLowerCase();

  const duplicate = params.existingClips.find(
    (clip) =>
      clip.moderationStatus !== 'REJECTED' &&
      clip.courseCode === params.courseCode &&
      clip.title.trim().toLowerCase() === normalizedTitle,
  );

  if (duplicate) {
    return {
      status: 'FLAGGED',
      flagReason: `Possible duplicate of existing ${params.courseCode} clip ("${duplicate.title}").`,
    };
  }

  if (normalizedSummary.length < 25 || !params.syllabusUnit.trim()) {
    return {
      status: 'FLAGGED',
      flagReason: 'Off-syllabus or insufficient topic summary; requires moderator inspection.',
    };
  }

  if (
    normalizedTitle.includes('off-topic') ||
    normalizedTitle.includes('random') ||
    normalizedSummary.includes('unrelated')
  ) {
    return {
      status: 'FLAGGED',
      flagReason: 'Automated off-syllabus keyword match.',
    };
  }

  return { status: 'PENDING_REVIEW', flagReason: null };
}

export function computeMentorTier(params: {
  totalCreditsEarned: number;
  avgRating: number;
  completedSessions: number;
  totalClosedBookings: number;
}): {
  tier: MentorTier;
  reliabilityRate: number;
  rateCapPerHour: number;
  visibilityBoost: number;
  nextTierHint: string;
} {
  const reliabilityRate =
    params.totalClosedBookings > 0
      ? Math.round((params.completedSessions / params.totalClosedBookings) * 100)
      : 100;

  const isGold =
    params.totalCreditsEarned >= 250 &&
    params.avgRating >= 4.5 &&
    reliabilityRate >= 90 &&
    params.completedSessions >= 2;

  if (isGold) {
    return {
      tier: 'GOLD',
      reliabilityRate,
      rateCapPerHour: 55,
      visibilityBoost: 2.2,
      nextTierHint: 'Top Gold tier unlocked ($55/hr cap, 2.2x search priority).',
    };
  }

  const isSilver =
    params.totalCreditsEarned >= 100 &&
    (params.avgRating >= 4.0 || params.avgRating === 0) &&
    reliabilityRate >= 80;

  if (isSilver) {
    return {
      tier: 'SILVER',
      reliabilityRate,
      rateCapPerHour: 35,
      visibilityBoost: 1.5,
      nextTierHint: 'Reach 250+ credits, 4.5+ rating, and 2+ sessions for Gold ($55/hr cap).',
    };
  }

  return {
    tier: 'BRONZE',
    reliabilityRate,
    rateCapPerHour: 20,
    visibilityBoost: 1.0,
    nextTierHint: 'Earn 100+ clip credits with 4.0+ avg rating for Silver ($35/hr cap).',
  };
}

export function buildMentorProfile(
  user: UserRecord,
  clips: VideoClip[],
  bookings: Booking[],
): MentorProfile {
  const userClips = clips.filter((c) => c.authorId === user.userId);
  const approvedClips = userClips.filter((c) => c.moderationStatus === 'APPROVED');
  const totalCreditsEarned = approvedClips.reduce((sum, c) => sum + c.creditsAwarded, 0);

  const allRatings = approvedClips.flatMap((c) => c.ratings);
  const avgRating = getAverageRating(allRatings);

  const mentorBookings = bookings.filter((b) => b.mentorId === user.userId);
  const completedSessions = mentorBookings.filter(
    (b) => b.escrowStatus === 'RELEASED',
  ).length;
  const totalClosedBookings = mentorBookings.filter(
    (b) => b.escrowStatus === 'RELEASED' || b.escrowStatus === 'REFUNDED',
  ).length;

  const tierInfo = computeMentorTier({
    totalCreditsEarned,
    avgRating,
    completedSessions,
    totalClosedBookings,
  });

  return {
    userId: user.userId,
    name: user.name,
    branchId: user.branchId,
    year: user.year,
    bio: user.bio,
    avatarInitials: user.avatarInitials,
    tier: tierInfo.tier,
    approvedClips: approvedClips.length,
    totalCreditsEarned,
    avgRating,
    completedSessions,
    totalClosedBookings,
    reliabilityRate: tierInfo.reliabilityRate,
    rateCapPerHour: tierInfo.rateCapPerHour,
    visibilityBoost: tierInfo.visibilityBoost,
    nextTierHint: tierInfo.nextTierHint,
  };
}

export function checkSlotConflict(
  existingSlots: TutoringSlot[],
  mentorId: string,
  startTimeIso: string,
  durationMinutes: number,
): boolean {
  const candidateStart = new Date(startTimeIso).getTime();
  if (Number.isNaN(candidateStart)) return true;
  const candidateEnd = candidateStart + durationMinutes * 60_000;

  return existingSlots.some((slot) => {
    if (slot.mentorId !== mentorId || slot.status === 'CANCELLED') return false;
    const slotStart = new Date(slot.startTime).getTime();
    const slotEnd = slotStart + slot.durationMinutes * 60_000;
    return candidateStart < slotEnd && candidateEnd > slotStart;
  });
}

export function validateCancellationCutoff(
  startTimeIso: string,
  nowIso: string,
  cutoffHours = 6,
): { allowedForAutoRefund: boolean; hoursRemaining: number } {
  const startMs = new Date(startTimeIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  const hoursRemaining = Math.round(((startMs - nowMs) / 3_600_000) * 10) / 10;
  return {
    allowedForAutoRefund: hoursRemaining >= cutoffHours,
    hoursRemaining,
  };
}

export function canTransitionEscrow(
  current: EscrowStatus,
  target: EscrowStatus,
  actorRole: Role,
): { ok: boolean; reason?: string } {
  if (current === 'RELEASED' || current === 'REFUNDED') {
    return { ok: false, reason: `Escrow is already finalized as ${current}.` };
  }

  if (current === 'HELD') {
    if (target === 'RELEASED' || target === 'REFUNDED' || target === 'DISPUTED') {
      return { ok: true };
    }
  }

  if (current === 'DISPUTED') {
    if (actorRole !== 'MODERATOR') {
      return { ok: false, reason: 'Only a Moderator can resolve a disputed escrow.' };
    }
    if (target === 'RELEASED' || target === 'REFUNDED') {
      return { ok: true };
    }
  }

  return { ok: false, reason: `Invalid escrow transition from ${current} to ${target}.` };
}

export function validateSessionReview(
  ratingRaw: unknown,
  reviewRaw: unknown,
): { ok: true; rating: number; review: string } | { ok: false; error: string } {
  const rating = Number(ratingRaw);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Rating must be a whole number between 1 and 5.' };
  }
  const review = String(reviewRaw ?? '').trim().slice(0, 500);
  if (review.length < 5) {
    return { ok: false, error: 'Please write at least 5 characters for your session review.' };
  }
  return { ok: true, rating, review };
}
