import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Scale, ShieldAlert, XCircle } from 'lucide-react';
import type {
  Booking,
  Branch,
  Course,
  FacultyMapping,
  MentorProfile,
  VideoClip,
} from '../shared/types.ts';
import { calculateClipCredits, getAverageRating } from '../shared/logic.ts';
import { api, ApiError } from '../lib/api.ts';

interface ModeratorPanelViewProps {
  clips: VideoClip[];
  bookings: Booking[];
  branches: Branch[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  mentors: MentorProfile[];
  onRefresh: () => Promise<void>;
}

export function ModeratorPanelView({
  clips,
  bookings,
  branches,
  courses,
  facultyMappings,
  mentors,
  onRefresh,
}: ModeratorPanelViewProps) {
  const [tab, setTab] = useState<'clips' | 'disputes' | 'mappings'>('clips');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Faculty mapping form
  const [facName, setFacName] = useState('');
  const [facBranch, setFacBranch] = useState(branches[0]?.id ?? 'cse');
  const [facCourses, setFacCourses] = useState('CS201');
  const [facPattern, setFacPattern] = useState('');
  const [facNuance, setFacNuance] = useState('');

  // Course mapping form
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseBranch, setCourseBranch] = useState(branches[0]?.id ?? 'cse');
  const [courseSem, setCourseSem] = useState(4);
  const [courseUnits, setCourseUnits] = useState('');

  const reviewQueue = clips.filter(
    (c) => c.moderationStatus === 'PENDING_REVIEW' || c.moderationStatus === 'FLAGGED',
  );
  const disputedBookings = bookings.filter((b) => b.escrowStatus === 'DISPUTED');

  async function handleModerateClip(clipId: string, decision: 'APPROVE' | 'REJECT') {
    setError(null);
    setBusyId(clipId);
    try {
      const res = await api.moderateClip(
        clipId,
        decision,
        decision === 'REJECT' ? 'Flagged for off-syllabus or duplicate content.' : undefined,
      );
      if (decision === 'APPROVE' && res.ledgerEntry) {
        setFeedback(
          `Clip approved! Released +${res.ledgerEntry.amount} credits to ${res.clip.authorName}.`,
        );
      } else {
        setFeedback(`Clip marked as ${res.clip.moderationStatus}.`);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Moderation action failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveDispute(
    bookingId: string,
    targetStatus: 'RELEASED' | 'REFUNDED',
  ) {
    setError(null);
    setBusyId(bookingId);
    try {
      await api.escrowAction(bookingId, {
        action: 'MODERATOR_RESOLVE',
        targetStatus,
        note:
          targetStatus === 'RELEASED'
            ? 'Moderator reviewed session notes and released funds to mentor.'
            : 'Moderator upheld dispute and refunded escrow to junior.',
      });
      setFeedback(`Dispute resolved: Escrow ${targetStatus}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to resolve dispute.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddFaculty(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.upsertFaculty({
        name: facName,
        branchId: facBranch,
        courseCodes: facCourses
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
        examPattern: facPattern,
        gradingNuance: facNuance,
      });
      setFacName('');
      setFacPattern('');
      setFacNuance('');
      setFeedback('Saved faculty exam pattern mapping.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save faculty mapping.');
    }
  }

  async function handleAddCourse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.upsertCourse({
        code: courseCode,
        title: courseTitle,
        branchId: courseBranch,
        semester: courseSem,
        units: courseUnits
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        examModules: ['Quiz 1', 'Midterm', 'End-Sem Exam'],
      });
      setCourseCode('');
      setCourseTitle('');
      setCourseUnits('');
      setFeedback('Saved branch course mapping.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save course.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Department Moderator Console</h1>
        <p className="text-sm text-slate-600 mt-1">
          Protected governance workspace for clip credit approval, escrow disputes, and faculty-course mappings.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <h2 className="text-xs font-semibold text-slate-700">Mentor Credits Overview (Moderator-Only)</h2>
        <div className="flex flex-wrap gap-3 text-xs">
          {mentors.map((m) => (
            <div key={m.userId} className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono">
              <strong className="font-sans text-slate-900">{m.name}</strong> ({m.branchId.toUpperCase()} · {m.tier}) —{' '}
              <span className="text-emerald-700 font-semibold">{m.totalCreditsEarned} cr</span>
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('clips')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'clips' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Clip Review Queue ({reviewQueue.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('disputes')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'disputes'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Escrow Disputes ({disputedBookings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('mappings')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'mappings'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Faculty &amp; Course Mappings
        </button>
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

      {tab === 'clips' && (
        <div className="space-y-4">
          {reviewQueue.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              All submitted clips have been reviewed.
            </div>
          ) : (
            reviewQueue.map((clip) => {
              const preview = calculateClipCredits({
                durationMinutes: clip.durationMinutes,
                avgRating: getAverageRating(clip.ratings),
              });
              return (
                <article
                  key={clip.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 font-mono">
                        {clip.courseCode} · {clip.syllabusUnit} · {clip.facultyName} ·{' '}
                        {clip.durationMinutes} min
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{clip.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Submitted by <strong>{clip.authorName}</strong>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold ${
                        clip.moderationStatus === 'FLAGGED' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {clip.moderationStatus === 'FLAGGED' ? (
                        <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      )}
                      {clip.moderationStatus}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700">{clip.summary}</p>

                  {clip.flagReason && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                      Automated Quality Check: {clip.flagReason}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <span className="text-xs font-mono text-slate-600">
                      Projected Payout: {preview.formulaSummary}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === clip.id}
                        onClick={() => handleModerateClip(clip.id, 'REJECT')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === clip.id}
                        onClick={() => handleModerateClip(clip.id, 'APPROVE')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve &amp; Award {preview.totalCredits} cr
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'disputes' && (
        <div className="space-y-4">
          {disputedBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              No active escrow disputes in queue.
            </div>
          ) : (
            disputedBookings.map((b) => (
              <article
                key={b.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-slate-500">
                      {b.courseCode} · {b.facultyName} · ${b.amount} held in escrow
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">{b.title}</h3>
                    <p className="text-xs text-slate-600">
                      Junior: <strong>{b.juniorName}</strong> · Mentor: <strong>{b.mentorName}</strong>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-red-700">
                    <Scale className="w-4 h-4" aria-hidden="true" />
                    DISPUTED
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
                  <strong>Dispute Reason:</strong> {b.disputeReason}
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Session Notes Snapshot:</strong> {b.sessionNotes}
                </p>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => handleResolveDispute(b.id, 'REFUNDED')}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Refund Junior (${b.amount})
                  </button>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => handleResolveDispute(b.id, 'RELEASED')}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                  >
                    Release to Mentor (${b.amount})
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'mappings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddFaculty}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Add / Update Faculty Mapping</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mod-fac-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Faculty Name
                </label>
                <input
                  id="mod-fac-name"
                  type="text"
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="Dr. Ananya Rao"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="mod-fac-branch" className="block text-xs font-medium text-slate-700 mb-1">
                  Branch
                </label>
                <select
                  id="mod-fac-branch"
                  value={facBranch}
                  onChange={(e) => setFacBranch(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="mod-fac-courses" className="block text-xs font-medium text-slate-700 mb-1">
                Course Codes (comma-separated)
              </label>
              <input
                id="mod-fac-courses"
                type="text"
                required
                value={facCourses}
                onChange={(e) => setFacCourses(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="mod-fac-pattern" className="block text-xs font-medium text-slate-700 mb-1">
                Exam Pattern
              </label>
              <input
                id="mod-fac-pattern"
                type="text"
                required
                value={facPattern}
                onChange={(e) => setFacPattern(e.target.value)}
                placeholder="Focuses on proof derivations and multi-part case studies"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="mod-fac-nuance" className="block text-xs font-medium text-slate-700 mb-1">
                Grading Nuance
              </label>
              <input
                id="mod-fac-nuance"
                type="text"
                value={facNuance}
                onChange={(e) => setFacNuance(e.target.value)}
                placeholder="Requires explicit boundary conditions"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Save Faculty Mapping
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">Active Faculty ({facultyMappings.length})</h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {facultyMappings.map((f) => (
                  <li key={f.id}>
                    <strong className="text-slate-900">{f.name}</strong> ({f.courseCodes.join(', ')}) —{' '}
                    {f.examPattern}
                  </li>
                ))}
              </ul>
            </div>
          </form>

          <form
            onSubmit={handleAddCourse}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Add / Update Branch Course</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="mod-course-code" className="block text-xs font-medium text-slate-700 mb-1">
                  Course Code
                </label>
                <input
                  id="mod-course-code"
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="CS402"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="mod-course-branch" className="block text-xs font-medium text-slate-700 mb-1">
                  Branch
                </label>
                <select
                  id="mod-course-branch"
                  value={courseBranch}
                  onChange={(e) => setCourseBranch(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mod-course-sem" className="block text-xs font-medium text-slate-700 mb-1">
                  Semester
                </label>
                <input
                  id="mod-course-sem"
                  type="number"
                  min={1}
                  max={8}
                  value={courseSem}
                  onChange={(e) => setCourseSem(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="mod-course-title" className="block text-xs font-medium text-slate-700 mb-1">
                Course Title
              </label>
              <input
                id="mod-course-title"
                type="text"
                required
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Computer Networks"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="mod-course-units" className="block text-xs font-medium text-slate-700 mb-1">
                Syllabus Units (comma-separated)
              </label>
              <input
                id="mod-course-units"
                type="text"
                required
                value={courseUnits}
                onChange={(e) => setCourseUnits(e.target.value)}
                placeholder="Unit 1: TCP Congestion, Unit 2: Routing"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Save Course Mapping
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">Mapped Courses ({courses.length})</h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {courses.map((c) => (
                  <li key={c.code}>
                    <strong className="font-mono text-slate-900">{c.code}</strong> — {c.title} (Sem{' '}
                    {c.semester})
                  </li>
                ))}
              </ul>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
