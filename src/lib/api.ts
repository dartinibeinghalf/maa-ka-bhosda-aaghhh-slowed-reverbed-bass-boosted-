import type {
  Booking,
  CatalogResponse,
  CreditBreakdown,
  CreditLedgerEntry,
  DemoAccountSummary,
  Doubt,
  EscrowStatus,
  FacultyMapping,
  MentorProfile,
  PerkItem,
  PerkRedemption,
  Role,
  SessionMode,
  SessionUser,
  TutoringSlot,
  VideoClip,
} from '../shared/types.ts';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let inMemoryAuthToken: string | null = null;

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'BranchDesk');
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') {
      inMemoryAuthToken = null;
    }
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface EnrichedSlot extends TutoringSlot {
  mentorProfile: MentorProfile | null;
}

export interface CreditsOverviewResponse {
  balance: number;
  ledger: CreditLedgerEntry[];
  perks: PerkItem[];
  redemptions: PerkRedemption[];
  mentorProfile: MentorProfile | null;
}

export const api = {
  getMe: () => apiFetch<{ user: SessionUser | null }>('/api/auth/me'),

  getDemoAccounts: () =>
    apiFetch<{ accounts: DemoAccountSummary[] }>('/api/auth/demo-accounts'),

  login: async (email: string, password: string) => {
    const res = await apiFetch<{ user: SessionUser; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) inMemoryAuthToken = res.token;
    return { user: res.user };
  },

  demoLogin: async (role: Role, branchId?: string, userId?: string) => {
    const res = await apiFetch<{ user: SessionUser; token?: string }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role, branchId, userId }),
    });
    if (res.token) inMemoryAuthToken = res.token;
    return { user: res.user };
  },

  logout: async () => {
    inMemoryAuthToken = null;
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  getCatalog: () => apiFetch<CatalogResponse>('/api/catalog'),

  getDoubts: (params: Record<string, string>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => Boolean(v)),
    ).toString();
    return apiFetch<{ doubts: Doubt[] }>(`/api/doubts${qs ? `?${qs}` : ''}`);
  },

  createDoubt: (payload: {
    title: string;
    description: string;
    attachmentUrl?: string;
    urgency: string;
    examTag: string;
    courseCode: string;
    syllabusUnit: string;
    examModule: string;
    facultyName: string;
  }) =>
    apiFetch<{ doubt: Doubt }>('/api/doubts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimDoubt: (id: string) =>
    apiFetch<{ doubt: Doubt }>(`/api/doubts/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
    }),

  resolveDoubt: (
    id: string,
    payload: {
      resolutionType: 'CLIP' | 'SESSION';
      resolutionClipId?: string;
      resolutionSlotId?: string;
    },
  ) =>
    apiFetch<{ doubt: Doubt }>(`/api/doubts/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteDoubt: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/doubts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getClips: (params: Record<string, string>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => Boolean(v)),
    ).toString();
    return apiFetch<{ clips: VideoClip[] }>(`/api/clips${qs ? `?${qs}` : ''}`);
  },

  createClip: (payload: {
    title: string;
    summary: string;
    clipType: string;
    durationMinutes: number;
    courseCode: string;
    syllabusUnit: string;
    examModule: string;
    facultyName: string;
    doubtId?: string | null;
    chapters: { timestamp: string; title: string }[];
  }) =>
    apiFetch<{ clip: VideoClip }>('/api/clips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  upvoteClip: (id: string) =>
    apiFetch<{ clip: VideoClip }>(`/api/clips/${encodeURIComponent(id)}/upvote`, {
      method: 'POST',
    }),

  rateClip: (id: string, stars: number) =>
    apiFetch<{ clip: VideoClip }>(`/api/clips/${encodeURIComponent(id)}/rate`, {
      method: 'POST',
      body: JSON.stringify({ stars }),
    }),

  moderateClip: (id: string, decision: 'APPROVE' | 'REJECT', reason?: string) =>
    apiFetch<{
      clip: VideoClip;
      ledgerEntry: (CreditLedgerEntry & { breakdown: CreditBreakdown | null }) | null;
    }>(`/api/clips/${encodeURIComponent(id)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    }),

  professorReviewClip: (id: string, decision: 'ENDORSE' | 'FLAG', note?: string) =>
    apiFetch<{ clip: VideoClip }>(`/api/clips/${encodeURIComponent(id)}/professor-review`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    }),

  getCredits: () => apiFetch<CreditsOverviewResponse>('/api/credits'),

  redeemPerk: (perkId: string) =>
    apiFetch<{
      balance: number;
      redemption: PerkRedemption;
      ledgerEntry: CreditLedgerEntry;
    }>('/api/credits/redeem', {
      method: 'POST',
      body: JSON.stringify({ perkId }),
    }),

  getSlots: (params: Record<string, string>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => Boolean(v)),
    ).toString();
    return apiFetch<{ slots: EnrichedSlot[] }>(`/api/slots${qs ? `?${qs}` : ''}`);
  },

  createSlot: (payload: {
    title: string;
    courseCode: string;
    syllabusUnit: string;
    examModule: string;
    facultyName: string;
    startTime: string;
    durationMinutes: number;
    price: number;
  }) =>
    apiFetch<{ slot: TutoringSlot }>('/api/slots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelSlot: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/slots/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getBookings: () => apiFetch<{ bookings: Booking[] }>('/api/bookings'),

  bookSlot: (slotId: string, sessionMode: SessionMode = 'ONLINE') =>
    apiFetch<{ booking: Booking; slot: TutoringSlot }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ slotId, sessionMode }),
    }),

  saveBookingWorkspace: (
    id: string,
    payload: { sessionNotes?: string; whiteboardSnapshot?: string },
  ) =>
    apiFetch<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}/workspace`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  escrowAction: (
    id: string,
    payload: {
      action: 'RELEASE' | 'CANCEL_REFUND' | 'RESCHEDULE' | 'DISPUTE' | 'MODERATOR_RESOLVE';
      reason?: string;
      newStartTime?: string;
      targetStatus?: EscrowStatus;
      note?: string;
    },
  ) =>
    apiFetch<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}/escrow`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewBooking: (id: string, rating: number, review: string) =>
    apiFetch<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating, review }),
    }),

  upsertFaculty: (payload: {
    name: string;
    branchId: string;
    courseCodes: string[];
    examPattern: string;
    gradingNuance: string;
  }) =>
    apiFetch<{ facultyMapping: FacultyMapping }>('/api/moderator/faculty', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  upsertCourse: (payload: {
    code: string;
    title: string;
    branchId: string;
    semester: number;
    units: string[];
    examModules: string[];
  }) =>
    apiFetch<{ course: unknown }>('/api/moderator/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProfessorFacultyTags: (payload: {
    topicTags: string[];
    examPattern?: string;
    gradingNuance?: string;
    courseCodes?: string[];
  }) =>
    apiFetch<{ facultyMapping: FacultyMapping }>('/api/professor/faculty-tags', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
