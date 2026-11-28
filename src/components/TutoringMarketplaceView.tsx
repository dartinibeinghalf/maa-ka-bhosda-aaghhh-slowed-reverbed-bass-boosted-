import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  PenTool,
  ShieldCheck,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type {
  Booking,
  Course,
  Doubt,
  FacultyMapping,
  MentorProfile,
  SessionMode,
  SessionUser,
} from '../shared/types.ts';
import { calculateBookingAmount, isValidHttpUrl } from '../shared/logic.ts';
import { api, ApiError, type EnrichedSlot } from '../lib/api.ts';
import { SessionWhiteboardRoom } from './SessionWhiteboardRoom.tsx';

interface TutoringMarketplaceViewProps {
  user: SessionUser;
  slots: EnrichedSlot[];
  bookings: Booking[];
  mentors: MentorProfile[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  prefillDoubt: Doubt | null;
  onClearPrefill: () => void;
  onRefresh: () => Promise<void>;
  onSessionRoomActive: (active: boolean) => void;
}

export function TutoringMarketplaceView({
  user,
  slots,
  bookings,
  mentors,
  courses,
  facultyMappings,
  prefillDoubt,
  onClearPrefill,
  onRefresh,
  onSessionRoomActive,
}: TutoringMarketplaceViewProps) {
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const defaultCourse =
    courses.find((c) => c.branchId === user.branchId) ?? courses[0];
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState(defaultCourse?.code ?? '');
  const [syllabusUnit, setSyllabusUnit] = useState(defaultCourse?.units[0] ?? '');
  const [examModule, setExamModule] = useState(defaultCourse?.examModules[0] ?? '');
  const [facultyName, setFacultyName] = useState(facultyMappings[0]?.name ?? '');
  const [startTime, setStartTime] = useState(
    new Date(Date.now() + 48 * 3_600_000).toISOString().slice(0, 16),
  );
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [price, setPrice] = useState(25);

  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [slotModes, setSlotModes] = useState<Record<string, SessionMode>>({});
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [copiedBookingId, setCopiedBookingId] = useState<string | null>(null);
  const [submittingSlot, setSubmittingSlot] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onSessionRoomActive(activeBookingId !== null);
    return () => onSessionRoomActive(false);
  }, [activeBookingId, onSessionRoomActive]);

  useEffect(() => {
    if (!prefillDoubt) return;
    setScheduleOpen(true);
    setTitle(`1-on-1 Help: ${prefillDoubt.title.slice(0, 60)}`);
    setCourseCode(prefillDoubt.courseCode);
    setSyllabusUnit(prefillDoubt.syllabusUnit);
    setExamModule(prefillDoubt.examModule);
    setFacultyName(prefillDoubt.facultyName);
    onClearPrefill();
  }, [prefillDoubt]);

  const activeBooking = bookings.find((b) => b.id === activeBookingId) ?? null;

  if (activeBooking) {
    return (
      <SessionWhiteboardRoom
        user={user}
        booking={activeBooking}
        onBack={() => setActiveBookingId(null)}
        onUpdated={async () => {
          await onRefresh();
        }}
      />
    );
  }

  const isSeniorOrMod = user.role === 'SENIOR' || user.role === 'MODERATOR';
  const myMentorProfile = mentors.find((m) => m.userId === user.userId);
  const selectedCourse = courses.find((c) => c.code === courseCode) ?? courses[0];
  const matchingFaculty = facultyMappings.filter(
    (f) => !courseCode || f.courseCodes.includes(courseCode),
  );

  const openSlots = slots
    .filter((s) => s.status === 'OPEN')
    .filter((s) => (!maxPrice ? true : s.price <= Number(maxPrice)));

  const upcomingCount = bookings.filter(
    (b) => b.escrowStatus === 'HELD' || b.escrowStatus === 'DISPUTED',
  ).length;
  const completedCount = bookings.filter(
    (b) => b.escrowStatus === 'RELEASED' || b.escrowStatus === 'REFUNDED',
  ).length;
  const visibleBookings = bookings.filter((b) => {
    if (bookingFilter === 'upcoming') {
      return b.escrowStatus === 'HELD' || b.escrowStatus === 'DISPUTED';
    }
    if (bookingFilter === 'completed') {
      return b.escrowStatus === 'RELEASED' || b.escrowStatus === 'REFUNDED';
    }
    return true;
  });

  function handleCourseChange(nextCode: string) {
    setCourseCode(nextCode);
    const nextCourse = courses.find((c) => c.code === nextCode);
    if (nextCourse) {
      setSyllabusUnit(nextCourse.units[0] ?? '');
      setExamModule(nextCourse.examModules[0] ?? '');
    }
    const fac = facultyMappings.find((f) => f.courseCodes.includes(nextCode));
    if (fac) setFacultyName(fac.name);
  }

  async function handleCreateSlot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmittingSlot(true);
    try {
      await api.createSlot({
        title,
        courseCode,
        syllabusUnit,
        examModule,
        facultyName,
        startTime: new Date(startTime).toISOString(),
        durationMinutes,
        price,
      });
      setTitle('');
      setScheduleOpen(false);
      setFeedback('Published new 1-on-1 tutoring slot.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create slot.');
    } finally {
      setSubmittingSlot(false);
    }
  }

  async function handleCopyMeetLink(bookingId: string, meetLink: string) {
    try {
      await navigator.clipboard?.writeText(meetLink);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; still confirm action visually
    }
    setCopiedBookingId(bookingId);
    setTimeout(() => {
      setCopiedBookingId((prev) => (prev === bookingId ? null : prev));
    }, 2000);
  }

  async function handleBookSlot(slotId: string) {
    setError(null);
    setBusySlotId(slotId);
    const mode: SessionMode = slotModes[slotId] ?? 'ONLINE';
    try {
      const { booking } = await api.bookSlot(slotId, mode);
      setConfirmedBooking(booking);
      setFeedback(
        `${mode} session booked! $${booking.amount} placed in HELD escrow. Open the Session Room when ready.`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to book slot.');
    } finally {
      setBusySlotId(null);
    }
  }

  async function handleCancelSlot(slotId: string) {
    setError(null);
    try {
      await api.cancelSlot(slotId);
      setFeedback('Open slot cancelled.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to cancel slot.');
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Paid 1-on-1 Tutoring &amp; Escrow</h1>
          <p className="text-sm text-slate-600 mt-1">
            Mentors are ranked by Bronze, Silver, and Gold tier visibility. Funds remain in escrow until completion.
          </p>
        </div>
        {isSeniorOrMod && (
          <button
            type="button"
            onClick={() => setScheduleOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            {scheduleOpen ? 'Close Scheduler' : 'Schedule 1-on-1 Slot'}
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Senior Slot Scheduler */}
      {scheduleOpen && isSeniorOrMod && (
        <form
          onSubmit={handleCreateSlot}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Publish Availability Window</h2>
            {myMentorProfile && (
              <span className="text-xs font-mono text-slate-600">
                {myMentorProfile.tier} Tier Cap: ${myMentorProfile.rateCapPerHour}/hr max
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="slot-course" className="block text-xs font-medium text-slate-700 mb-1">
                Course Code
              </label>
              <select
                id="slot-course"
                value={courseCode}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="slot-unit" className="block text-xs font-medium text-slate-700 mb-1">
                Syllabus Unit
              </label>
              <select
                id="slot-unit"
                value={syllabusUnit}
                onChange={(e) => setSyllabusUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(selectedCourse?.units ?? []).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="slot-module" className="block text-xs font-medium text-slate-700 mb-1">
                Exam Module
              </label>
              <select
                id="slot-module"
                value={examModule}
                onChange={(e) => setExamModule(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(selectedCourse?.examModules ?? []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="slot-faculty" className="block text-xs font-medium text-slate-700 mb-1">
                Faculty Name
              </label>
              <select
                id="slot-faculty"
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(matchingFaculty.length > 0 ? matchingFaculty : facultyMappings).map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="slot-title" className="block text-xs font-medium text-slate-700 mb-1">
                Session Topic Title
              </label>
              <input
                id="slot-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Recurrence Proofs & Midterm Mock Critique"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="slot-start" className="block text-xs font-medium text-slate-700 mb-1">
                Start Date &amp; Time
              </label>
              <input
                id="slot-start"
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="slot-dur" className="block text-xs font-medium text-slate-700 mb-1">
                  Mins
                </label>
                <select
                  id="slot-dur"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                >
                  <option value={30}>30m</option>
                  <option value={45}>45m</option>
                  <option value={60}>60m</option>
                  <option value={90}>90m</option>
                </select>
              </div>
              <div>
                <label htmlFor="slot-price" className="block text-xs font-medium text-slate-700 mb-1">
                  Price ($)
                </label>
                <input
                  id="slot-price"
                  type="number"
                  min={5}
                  max={150}
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingSlot}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submittingSlot ? 'Publishing...' : 'Publish Slot'}
            </button>
          </div>
        </form>
      )}

      {/* Tiered Mentor Visibility Strip */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">Tiered Branch Mentors</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {mentors.map((mentor) => (
            <div
              key={mentor.userId}
              className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{mentor.name}</span>
                <span
                  className={`text-xs font-mono font-bold ${
                    mentor.tier === 'GOLD'
                      ? 'text-amber-700'
                      : mentor.tier === 'SILVER'
                        ? 'text-slate-700'
                        : 'text-orange-700'
                  }`}
                >
                  {mentor.tier} TIER · {mentor.visibilityBoost}x
                </span>
              </div>
              <p className="text-xs text-slate-600">{mentor.bio}</p>
              <div className="pt-2 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                {user.role === 'MODERATOR' && (
                  <>
                    <span>{mentor.totalCreditsEarned} cr</span>
                    <span>·</span>
                  </>
                )}
                <span>{mentor.avgRating > 0 ? `${mentor.avgRating.toFixed(1)}★` : 'New'}</span>
                <span>·</span>
                <span>{mentor.reliabilityRate}% reliable</span>
                <span>·</span>
                <span>Cap ${mentor.rateCapPerHour}/hr</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Open Slots Marketplace */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-bold text-slate-900">Available 1-on-1 Slots</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="max-price-filter" className="text-xs text-slate-600">
              Max Price ($)
            </label>
            <input
              id="max-price-filter"
              type="number"
              min={5}
              max={150}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Any"
              className="w-24 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        {openSlots.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No open tutoring slots match your current filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {openSlots.map((slot) => {
              const selectedMode: SessionMode = slotModes[slot.id] ?? 'ONLINE';
              const onlineAmount = calculateBookingAmount(slot.price, 'ONLINE');
              const offlineAmount = calculateBookingAmount(slot.price, 'OFFLINE');
              const activeAmount = selectedMode === 'OFFLINE' ? offlineAmount : onlineAmount;

              return (
                <article
                  key={slot.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">
                        {slot.courseCode} · {slot.examModule}
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        Online ${onlineAmount} / Offline ${offlineAmount} · {slot.durationMinutes}m
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{slot.title}</h3>
                    <p className="text-xs text-slate-600">
                      {slot.syllabusUnit} · {slot.facultyName}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {new Date(slot.startTime).toLocaleString()}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-700">
                        Mentor: <strong>{slot.mentorName}</strong>
                        {slot.mentorProfile && (
                          <span className="ml-1.5 text-slate-500 font-mono">
                            ({slot.mentorProfile.tier})
                          </span>
                        )}
                      </span>

                      {slot.mentorId !== user.userId && (
                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              setSlotModes((prev) => ({ ...prev, [slot.id]: 'ONLINE' }))
                            }
                            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                              selectedMode === 'ONLINE'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600'
                            }`}
                          >
                            Online (${onlineAmount})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSlotModes((prev) => ({ ...prev, [slot.id]: 'OFFLINE' }))
                            }
                            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                              selectedMode === 'OFFLINE'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600'
                            }`}
                          >
                            Offline (${offlineAmount})
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end">
                      {slot.mentorId === user.userId ? (
                        <button
                          type="button"
                          onClick={() => handleCancelSlot(slot.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancel Slot
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busySlotId === slot.id}
                          onClick={() => handleBookSlot(slot.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {busySlotId === slot.id
                            ? 'Booking...'
                            : `Book Session (${selectedMode === 'OFFLINE' ? 'Offline' : 'Online'} · $${activeAmount})`}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bookings & Session Rooms */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Your Bookings &amp; Session Rooms</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setBookingFilter('all')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                bookingFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingFilter('upcoming')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                bookingFilter === 'upcoming' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Upcoming &amp; Active ({upcomingCount})
            </button>
            <button
              type="button"
              onClick={() => setBookingFilter('completed')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                bookingFilter === 'completed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Completed &amp; Reviewed ({completedCount})
            </button>
          </div>
        </div>
        {visibleBookings.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No sessions match this filter.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {visibleBookings.map((b) => (
              <div
                key={b.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">
                      {b.branchId.toUpperCase()} · {b.courseCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{b.facultyName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(b.startTime).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{b.title}</p>
                    <p className="text-xs text-slate-600">
                      Mentor: {b.mentorName} · Junior: {b.juniorName} ·{' '}
                      <span className="font-mono font-medium text-slate-800">{b.sessionMode ?? 'ONLINE'}</span> ·{' '}
                      <span
                        className={`font-mono font-semibold ${
                          b.escrowStatus === 'RELEASED'
                            ? 'text-emerald-700'
                            : b.escrowStatus === 'DISPUTED'
                              ? 'text-red-700'
                              : b.escrowStatus === 'REFUNDED'
                                ? 'text-slate-600'
                                : 'text-amber-700'
                        }`}
                      >
                        Escrow {b.escrowStatus} (${b.amount})
                      </span>
                    </p>
                    {b.juniorRating && (
                      <p className="text-xs text-slate-700 flex flex-wrap items-center gap-1.5 pt-0.5">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
                        <span className="font-mono font-semibold text-slate-900">
                          {b.juniorRating}/5
                        </span>
                        {b.juniorReview && <span className="text-slate-600">— “{b.juniorReview}”</span>}
                      </p>
                    )}
                    {b.whiteboardSnapshot && (
                      <p className="text-xs text-blue-700">
                        Includes pre-drawn whiteboard diagram &amp; structured revision notes
                      </p>
                    )}
                    {(b.sessionMode ?? 'ONLINE') === 'ONLINE' &&
                      b.meetLink &&
                      isValidHttpUrl(b.meetLink) && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 pt-1">
                          <Video className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          <span className="font-mono text-slate-600 break-all">{b.meetLink}</span>
                          <a
                            href={b.meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            Join Google Meet
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyMeetLink(b.id, b.meetLink!)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-300 rounded bg-slate-50 hover:bg-slate-100 cursor-pointer"
                          >
                            {copiedBookingId === b.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                Copy Link
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveBookingId(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
                          >
                            <PenTool className="w-3 h-3" aria-hidden="true" />
                            {b.escrowStatus === 'RELEASED'
                              ? 'View Notes & Whiteboard'
                              : 'Launch Demo Room / Whiteboard'}
                          </button>
                        </div>
                      )}
                    {b.sessionMode === 'OFFLINE' && b.meetingLocation && (
                      <p className="flex items-center gap-1.5 text-xs text-slate-700 pt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span>
                          Campus Location: <strong>{b.meetingLocation}</strong>
                        </span>
                      </p>
                    )}
                  </div>

                {((b.sessionMode ?? 'ONLINE') !== 'ONLINE' ||
                  !b.meetLink ||
                  !isValidHttpUrl(b.meetLink)) && (
                  <button
                    type="button"
                    onClick={() => setActiveBookingId(b.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                    {b.escrowStatus === 'RELEASED'
                      ? 'View Notes & Whiteboard'
                      : 'Launch Demo Room / Whiteboard'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {confirmedBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-confirmed-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="booking-confirmed-title" className="text-base font-bold text-slate-900">
                  Session Booking Confirmed
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {confirmedBooking.courseCode} · {confirmedBooking.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close confirmation modal"
                onClick={() => setConfirmedBooking(null)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span>Session Mode</span>
                <span className="font-mono font-semibold text-slate-900">
                  {confirmedBooking.sessionMode}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Escrow Status</span>
                <span className="font-mono font-semibold text-amber-700">
                  {confirmedBooking.escrowStatus} (${confirmedBooking.amount})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Scheduled Time</span>
                <span className="font-mono text-slate-900 text-right tabular-nums">
                  {new Date(confirmedBooking.startTime).toLocaleString()} ({confirmedBooking.durationMinutes}m)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Mentor</span>
                <span className="font-medium text-slate-900">{confirmedBooking.mentorName}</span>
              </div>
            </div>

            {confirmedBooking.sessionMode === 'ONLINE' &&
              confirmedBooking.meetLink &&
              isValidHttpUrl(confirmedBooking.meetLink) && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2 text-xs">
                  <p className="font-semibold text-blue-900 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                    Google Meet Room
                  </p>
                  <p className="font-mono text-blue-800 break-all">{confirmedBooking.meetLink}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={confirmedBooking.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      Join Google Meet
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyMeetLink(confirmedBooking.id, confirmedBooking.meetLink!)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                    >
                      {copiedBookingId === confirmedBooking.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          Copied Link
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copy Link
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = confirmedBooking.id;
                        setConfirmedBooking(null);
                        setActiveBookingId(id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                      Launch Demo Room / Whiteboard
                    </button>
                  </div>
                </div>
              )}

            {confirmedBooking.sessionMode === 'OFFLINE' && confirmedBooking.meetingLocation && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1 text-xs text-emerald-900">
                <p className="font-semibold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Campus Meeting Location
                </p>
                <p className="font-medium text-sm">{confirmedBooking.meetingLocation}</p>
                <p className="text-emerald-800 font-mono">
                  Meet at {new Date(confirmedBooking.startTime).toLocaleString()}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              {confirmedBooking.sessionMode === 'OFFLINE' && (
                <button
                  type="button"
                  onClick={() => {
                    const id = confirmedBooking.id;
                    setConfirmedBooking(null);
                    setActiveBookingId(id);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Launch Demo Room / Whiteboard
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
