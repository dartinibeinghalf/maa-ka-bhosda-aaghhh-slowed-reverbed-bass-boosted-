import React, { useState } from 'react';
import { CalendarPlus, CheckCircle2, ExternalLink, MessageSquarePlus, Trash2, Video } from 'lucide-react';
import type { Course, Doubt, FacultyMapping, SessionUser, VideoClip } from '../shared/types.ts';
import { api, ApiError } from '../lib/api.ts';
import { CoRecordModal } from './CoRecordModal.tsx';

interface DoubtQueueViewProps {
  user: SessionUser;
  doubts: Doubt[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  onRefresh: () => Promise<void>;
  onInviteSessionFromDoubt: (doubt: Doubt) => void;
  onClipCreated: (clip: VideoClip) => void;
}

export function DoubtQueueView({
  user,
  doubts,
  courses,
  facultyMappings,
  onRefresh,
  onInviteSessionFromDoubt,
  onClipCreated,
}: DoubtQueueViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLAIMED' | 'RESOLVED'>('ALL');
  const [askOpen, setAskOpen] = useState(false);
  const [coRecordDoubt, setCoRecordDoubt] = useState<Doubt | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const defaultCourse =
    courses.find((c) => c.branchId === user.branchId) ?? courses[0];
  const defaultFaculty =
    facultyMappings.find((f) => f.courseCodes.includes(defaultCourse?.code ?? '')) ??
    facultyMappings[0];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [urgency, setUrgency] = useState<'NORMAL' | 'EXAM_WEEK' | 'URGENT'>('EXAM_WEEK');
  const [examTag, setExamTag] = useState('Midterm Prep');
  const [courseCode, setCourseCode] = useState(defaultCourse?.code ?? '');
  const [syllabusUnit, setSyllabusUnit] = useState(defaultCourse?.units[0] ?? '');
  const [examModule, setExamModule] = useState(defaultCourse?.examModules[0] ?? '');
  const [facultyName, setFacultyName] = useState(defaultFaculty?.name ?? '');
  const [submitting, setSubmitting] = useState(false);

  const canClaimOrResolve = user.role === 'SENIOR' || user.role === 'MODERATOR';

  const visibleDoubts = doubts.filter((d) =>
    statusFilter === 'ALL' ? true : d.status === statusFilter,
  );

  const selectedCourse = courses.find((c) => c.code === courseCode) ?? courses[0];
  const matchingFaculty = facultyMappings.filter(
    (f) => !courseCode || f.courseCodes.includes(courseCode),
  );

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

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createDoubt({
        title,
        description,
        attachmentUrl,
        urgency,
        examTag,
        courseCode,
        syllabusUnit,
        examModule,
        facultyName,
      });
      setTitle('');
      setDescription('');
      setAttachmentUrl('');
      setAskOpen(false);
      setFeedback('Doubt posted to your branch queue.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post doubt.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaim(doubtId: string) {
    setError(null);
    setBusyId(doubtId);
    try {
      await api.claimDoubt(doubtId);
      setFeedback('Doubt claimed. Reply with a co-recorded clip or invite to a 1-on-1 session.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not claim doubt.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(doubt: Doubt) {
    setError(null);
    setBusyId(doubt.id);
    try {
      await api.deleteDoubt(doubt.id);
      setFeedback(`Removed doubt "${doubt.title}" from the queue.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete doubt.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Branch Doubt Queue</h1>
          <p className="text-sm text-slate-600 mt-1">
            Syllabus-tagged questions mapped to professor exam patterns and grading rubrics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAskOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
          {askOpen ? 'Close Form' : 'Post a Doubt'}
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-4">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium text-emerald-800 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {askOpen && (
        <form
          onSubmit={handleAskSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">New Syllabus-Tagged Doubt</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="doubt-course" className="block text-xs font-medium text-slate-700 mb-1">
                Course Code
              </label>
              <select
                id="doubt-course"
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
              <label htmlFor="doubt-unit" className="block text-xs font-medium text-slate-700 mb-1">
                Syllabus Unit
              </label>
              <select
                id="doubt-unit"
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
              <label htmlFor="doubt-module" className="block text-xs font-medium text-slate-700 mb-1">
                Exam Module
              </label>
              <select
                id="doubt-module"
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
              <label htmlFor="doubt-faculty" className="block text-xs font-medium text-slate-700 mb-1">
                Faculty Name
              </label>
              <select
                id="doubt-faculty"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="doubt-title" className="block text-xs font-medium text-slate-700 mb-1">
                Doubt Title
              </label>
              <input
                id="doubt-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize the exact concept or question step..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="doubt-urgency" className="block text-xs font-medium text-slate-700 mb-1">
                Urgency
              </label>
              <select
                id="doubt-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as 'NORMAL' | 'EXAM_WEEK' | 'URGENT')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="NORMAL">Normal</option>
                <option value="EXAM_WEEK">Exam Week</option>
                <option value="URGENT">Urgent (Tomorrow)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="doubt-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Details &amp; Attempted Steps
            </label>
            <textarea
              id="doubt-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share where you got stuck and what the faculty grading rubric expects..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="doubt-examtag" className="block text-xs font-medium text-slate-700 mb-1">
                Exam / Sheet Tag
              </label>
              <input
                id="doubt-examtag"
                type="text"
                value={examTag}
                onChange={(e) => setExamTag(e.target.value)}
                placeholder="e.g. Midterm Sheet #3"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="doubt-attachment" className="block text-xs font-medium text-slate-700 mb-1">
                Notes / Image URL (optional, https://)
              </label>
              <input
                id="doubt-attachment"
                type="url"
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://notes.example.edu/sheet4"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAskOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Posting...' : 'Publish Doubt'}
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['ALL', 'OPEN', 'CLAIMED', 'RESOLVED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status === 'ALL' ? `All (${doubts.length})` : status}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Showing {visibleDoubts.length} doubts
        </span>
      </div>

      {visibleDoubts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">No doubts match your filters</p>
          <p className="text-sm text-slate-600 mt-1">
            Clear a course/faculty filter or post a new syllabus-tagged doubt.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleDoubts.map((doubt) => (
            <article
              key={doubt.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{doubt.courseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doubt.syllabusUnit}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doubt.examModule}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700 font-medium">{doubt.facultyName}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{doubt.title}</h3>
                </div>

                <div className="text-right shrink-0 text-xs font-medium">
                  {doubt.status === 'OPEN' && (
                    <span className="text-blue-700">Open Queue</span>
                  )}
                  {doubt.status === 'CLAIMED' && (
                    <span className="text-amber-700">Claimed by {doubt.claimedByName}</span>
                  )}
                  {doubt.status === 'RESOLVED' && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Resolved ({doubt.resolutionType === 'SESSION' ? '1-on-1 Session' : 'Clip Reply'})
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{doubt.description}</p>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Asked by {doubt.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{doubt.examTag}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      doubt.urgency === 'URGENT'
                        ? 'text-red-700 font-semibold'
                        : doubt.urgency === 'EXAM_WEEK'
                          ? 'text-amber-700 font-medium'
                          : 'text-slate-600'
                    }
                  >
                    {doubt.urgency === 'URGENT'
                      ? 'Urgent'
                      : doubt.urgency === 'EXAM_WEEK'
                        ? 'Exam Week'
                        : 'Normal'}
                  </span>
                  {doubt.attachmentUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={doubt.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                      >
                        Notes Link
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(doubt.authorId === user.userId || user.role === 'MODERATOR') && (
                    <button
                      type="button"
                      aria-label={`Delete doubt: ${doubt.title}`}
                      disabled={busyId === doubt.id}
                      onClick={() => handleDelete(doubt)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {busyId === doubt.id ? 'Deleting...' : 'Delete'}
                    </button>
                  )}

                  {canClaimOrResolve && doubt.status !== 'RESOLVED' && (
                    <>
                      {doubt.status === 'OPEN' && (
                        <button
                          type="button"
                          disabled={busyId === doubt.id}
                          onClick={() => handleClaim(doubt.id)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          {busyId === doubt.id ? 'Claiming...' : 'Claim Doubt'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setCoRecordDoubt(doubt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" aria-hidden="true" />
                        Reply with Clip
                      </button>
                      <button
                        type="button"
                        onClick={() => onInviteSessionFromDoubt(doubt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        Invite to 1-on-1
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <CoRecordModal
        isOpen={coRecordDoubt !== null}
        onClose={() => setCoRecordDoubt(null)}
        onCreated={async (clip) => {
          onClipCreated(clip);
          setFeedback(
            `Clip "${clip.title}" submitted (${clip.moderationStatus.replace('_', ' ')}) and linked to doubt.`,
          );
          await onRefresh();
        }}
        courses={courses}
        facultyMappings={facultyMappings}
        defaultBranchId={user.branchId}
        linkedDoubt={coRecordDoubt}
      />
    </div>
  );
}
