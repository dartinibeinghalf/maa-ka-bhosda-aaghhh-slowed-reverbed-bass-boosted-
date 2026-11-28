export type Role = 'JUNIOR' | 'SENIOR' | 'PROFESSOR' | 'MODERATOR';

export const ROLE_LEVEL: Record<Role, number> = {
  JUNIOR: 1,
  SENIOR: 2,
  PROFESSOR: 3,
  MODERATOR: 4,
};

export interface SessionUser {
  userId: string;
  name: string;
  email: string;
  role: Role;
  branchId: string;
  year: number;
  assignedCourses?: string[];
}

export interface UserRecord extends SessionUser {
  passwordHash: string;
  bio: string;
  avatarInitials: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  semesters: number[];
}

export interface Course {
  code: string;
  title: string;
  branchId: string;
  semester: number;
  units: string[];
  examModules: string[];
}

export interface FacultyMapping {
  id: string;
  name: string;
  branchId: string;
  courseCodes: string[];
  examPattern: string;
  gradingNuance: string;
  topicTags?: string[];
}

export type DoubtUrgency = 'NORMAL' | 'EXAM_WEEK' | 'URGENT';
export type DoubtStatus = 'OPEN' | 'CLAIMED' | 'RESOLVED';

export interface Doubt {
  id: string;
  title: string;
  description: string;
  attachmentUrl: string | null;
  urgency: DoubtUrgency;
  examTag: string;
  branchId: string;
  courseCode: string;
  syllabusUnit: string;
  examModule: string;
  facultyName: string;
  authorId: string;
  authorName: string;
  status: DoubtStatus;
  claimedById: string | null;
  claimedByName: string | null;
  resolutionType: 'CLIP' | 'SESSION' | null;
  resolutionClipId: string | null;
  resolutionSlotId: string | null;
  createdAt: string;
}

export type ClipType =
  | 'CONCEPT'
  | 'EXAM_WALKTHROUGH'
  | 'LAB_DEMO'
  | 'DOUBT_SOLUTION';

export type ClipModerationStatus =
  | 'PENDING_REVIEW'
  | 'FLAGGED'
  | 'APPROVED'
  | 'REJECTED';

export interface VideoClipChapter {
  timestamp: string;
  title: string;
}

export interface ClipRating {
  userId: string;
  stars: number;
}

export interface VideoClip {
  id: string;
  title: string;
  summary: string;
  clipType: ClipType;
  durationMinutes: number;
  branchId: string;
  courseCode: string;
  syllabusUnit: string;
  examModule: string;
  facultyName: string;
  authorId: string;
  authorName: string;
  doubtId: string | null;
  thumbnailUrl: string;
  chapters: VideoClipChapter[];
  ratings: ClipRating[];
  upvoterIds: string[];
  moderationStatus: ClipModerationStatus;
  flagReason: string | null;
  syllabusAccuracyStatus?: 'UNVERIFIED' | 'ENDORSED' | 'FLAGGED_SYLLABUS';
  syllabusReviewedBy?: string | null;
  syllabusNote?: string | null;
  creditsAwarded: number;
  createdAt: string;
  approvedAt: string | null;
}

export interface CreditBreakdown {
  baseCredits: number;
  durationBonus: number;
  avgRating: number;
  ratingMultiplier: number;
  upvoteBonus: number;
  totalCredits: number;
  formulaSummary: string;
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  type: 'CLIP_EARN' | 'REDEMPTION' | 'BONUS';
  amount: number;
  balanceAfter: number;
  referenceId: string;
  description: string;
  breakdown: CreditBreakdown | null;
  createdAt: string;
}

export interface PerkItem {
  id: string;
  title: string;
  category: 'CERTIFICATE' | 'MOCK_INTERVIEW' | 'PREP_BUNDLE' | 'VISIBILITY_BOOST';
  costCredits: number;
  description: string;
  fulfillmentNote: string;
}

export interface PerkRedemption {
  id: string;
  userId: string;
  perkId: string;
  perkTitle: string;
  costCredits: number;
  status: 'ISSUED' | 'SCHEDULED';
  code: string;
  createdAt: string;
}

export type MentorTier = 'BRONZE' | 'SILVER' | 'GOLD';

export interface MentorProfile {
  userId: string;
  name: string;
  branchId: string;
  year: number;
  bio: string;
  avatarInitials: string;
  tier: MentorTier;
  approvedClips: number;
  totalCreditsEarned: number;
  avgRating: number;
  completedSessions: number;
  totalClosedBookings: number;
  reliabilityRate: number;
  rateCapPerHour: number;
  visibilityBoost: number;
  nextTierHint: string;
}

export type SlotStatus = 'OPEN' | 'BOOKED' | 'CANCELLED';
export type SessionMode = 'ONLINE' | 'OFFLINE';

export interface TutoringSlot {
  id: string;
  mentorId: string;
  mentorName: string;
  branchId: string;
  courseCode: string;
  syllabusUnit: string;
  examModule: string;
  facultyName: string;
  title: string;
  startTime: string;
  durationMinutes: number;
  price: number;
  status: SlotStatus;
  createdAt: string;
}

export type EscrowStatus = 'HELD' | 'RELEASED' | 'REFUNDED' | 'DISPUTED';

export interface Booking {
  id: string;
  slotId: string;
  juniorId: string;
  juniorName: string;
  mentorId: string;
  mentorName: string;
  branchId: string;
  courseCode: string;
  syllabusUnit: string;
  facultyName: string;
  title: string;
  startTime: string;
  durationMinutes: number;
  sessionMode: SessionMode;
  meetLink: string | null;
  meetingLocation: string | null;
  amount: number;
  escrowStatus: EscrowStatus;
  sessionNotes: string;
  whiteboardSnapshot: string | null;
  disputeReason: string | null;
  noShowReportedBy: string | null;
  rescheduleNote: string | null;
  resolutionNote: string | null;
  juniorRating?: number | null;
  juniorReview?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAccountSummary {
  userId: string;
  name: string;
  role: Role;
  branchId: string;
  assignedCourses?: string[];
}

export interface CatalogResponse {
  branches: Branch[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  mentors: MentorProfile[];
}
