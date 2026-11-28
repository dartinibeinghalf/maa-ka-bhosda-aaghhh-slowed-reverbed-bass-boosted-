import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBookingAmount,
  calculateClipCredits,
  canTransitionEscrow,
  checkSlotConflict,
  computeMentorTier,
  detectClipFlags,
  hasRoleAtLeast,
  validateCancellationCutoff,
} from './logic.ts';

test('role hierarchy enforces JUNIOR < SENIOR < MODERATOR', () => {
  assert.equal(hasRoleAtLeast('JUNIOR', 'JUNIOR'), true);
  assert.equal(hasRoleAtLeast('JUNIOR', 'SENIOR'), false);
  assert.equal(hasRoleAtLeast('SENIOR', 'JUNIOR'), true);
  assert.equal(hasRoleAtLeast('SENIOR', 'MODERATOR'), false);
  assert.equal(hasRoleAtLeast('MODERATOR', 'SENIOR'), true);
  assert.equal(hasRoleAtLeast('MODERATOR', 'MODERATOR'), true);
});

test('credit calculation engine uses duration and single rating indicator', () => {
  const breakdown = calculateClipCredits({
    durationMinutes: 10,
    avgRating: 5,
  });
  // (20 + 40) * (0.7 + 0.8 = 1.5) = 90
  assert.equal(breakdown.baseCredits, 20);
  assert.equal(breakdown.durationBonus, 40);
  assert.equal(breakdown.ratingMultiplier, 1.5);
  assert.equal(breakdown.upvoteBonus, 0);
  assert.equal(breakdown.totalCredits, 90);
});

test('offline tutoring escrow price is strictly higher than online price', () => {
  const online = calculateBookingAmount(25, 'ONLINE');
  const offline = calculateBookingAmount(25, 'OFFLINE');
  assert.equal(online, 25);
  assert.equal(offline, 35);
  assert.ok(offline > online);
});

test('detectClipFlags catches duplicate titles in same course and short off-syllabus summaries', () => {
  const existing = [
    {
      id: 'clip-1',
      title: 'AVL Tree Rotations Walkthrough',
      courseCode: 'CS201',
      moderationStatus: 'APPROVED' as const,
    },
  ];

  const dup = detectClipFlags({
    title: 'avl tree rotations walkthrough',
    summary: 'Detailed explanation of LL, RR, LR, RL rotations for midterms.',
    courseCode: 'CS201',
    syllabusUnit: 'Unit 2: Balanced Trees',
    existingClips: existing,
  });
  assert.equal(dup.status, 'FLAGGED');
  assert.match(dup.flagReason ?? '', /duplicate/i);

  const shortFlag = detectClipFlags({
    title: 'Quick note',
    summary: 'Too short',
    courseCode: 'CS201',
    syllabusUnit: 'Unit 1',
    existingClips: existing,
  });
  assert.equal(shortFlag.status, 'FLAGGED');

  const clean = detectClipFlags({
    title: 'Dijkstra Shortest Path Proof',
    summary: 'Step-by-step greedy invariant proof aligned with Dr. Vance exam rubric.',
    courseCode: 'CS201',
    syllabusUnit: 'Unit 4: Graph Algorithms',
    existingClips: existing,
  });
  assert.equal(clean.status, 'PENDING_REVIEW');
  assert.equal(clean.flagReason, null);
});

test('computeMentorTier unlocks Bronze, Silver, and Gold rate caps', () => {
  const bronze = computeMentorTier({
    totalCreditsEarned: 40,
    avgRating: 4.2,
    completedSessions: 0,
    totalClosedBookings: 0,
  });
  assert.equal(bronze.tier, 'BRONZE');
  assert.equal(bronze.rateCapPerHour, 20);

  const silver = computeMentorTier({
    totalCreditsEarned: 140,
    avgRating: 4.3,
    completedSessions: 1,
    totalClosedBookings: 1,
  });
  assert.equal(silver.tier, 'SILVER');
  assert.equal(silver.rateCapPerHour, 35);

  const gold = computeMentorTier({
    totalCreditsEarned: 320,
    avgRating: 4.8,
    completedSessions: 4,
    totalClosedBookings: 4,
  });
  assert.equal(gold.tier, 'GOLD');
  assert.equal(gold.rateCapPerHour, 55);
  assert.equal(gold.reliabilityRate, 100);
});

test('checkSlotConflict prevents overlapping slots for same mentor', () => {
  const slots = [
    {
      id: 'slot-1',
      mentorId: 'u-senior-1',
      mentorName: 'Maya Lin',
      branchId: 'cse',
      courseCode: 'CS201',
      syllabusUnit: 'Unit 2',
      examModule: 'Midterm',
      facultyName: 'Dr. Elena Vance',
      title: 'Trees clinic',
      startTime: '2026-12-01T14:00:00.000Z',
      durationMinutes: 60,
      price: 25,
      status: 'OPEN' as const,
      createdAt: '2026-11-28T00:00:00.000Z',
    },
  ];

  assert.equal(
    checkSlotConflict(slots, 'u-senior-1', '2026-12-01T14:30:00.000Z', 45),
    true,
  );
  assert.equal(
    checkSlotConflict(slots, 'u-senior-1', '2026-12-01T15:00:00.000Z', 45),
    false,
  );
  assert.equal(
    checkSlotConflict(slots, 'u-senior-2', '2026-12-01T14:30:00.000Z', 45),
    false,
  );
});

test('escrow state machine and cancellation cutoff rules enforce transitions', () => {
  assert.equal(canTransitionEscrow('HELD', 'RELEASED', 'JUNIOR').ok, true);
  assert.equal(canTransitionEscrow('HELD', 'DISPUTED', 'JUNIOR').ok, true);
  assert.equal(canTransitionEscrow('DISPUTED', 'REFUNDED', 'JUNIOR').ok, false);
  assert.equal(canTransitionEscrow('DISPUTED', 'REFUNDED', 'MODERATOR').ok, true);
  assert.equal(canTransitionEscrow('RELEASED', 'REFUNDED', 'MODERATOR').ok, false);

  const earlyCancel = validateCancellationCutoff(
    '2026-12-01T18:00:00.000Z',
    '2026-12-01T08:00:00.000Z',
    6,
  );
  assert.equal(earlyCancel.allowedForAutoRefund, true);

  const lateCancel = validateCancellationCutoff(
    '2026-12-01T12:00:00.000Z',
    '2026-12-01T09:00:00.000Z',
    6,
  );
  assert.equal(lateCancel.allowedForAutoRefund, false);
});
