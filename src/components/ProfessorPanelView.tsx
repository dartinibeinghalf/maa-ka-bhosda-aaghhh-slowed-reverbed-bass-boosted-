import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Flag, Tag } from 'lucide-react';
import type {
  Course,
  Doubt,
  FacultyMapping,
  SessionUser,
  VideoClip,
} from '../shared/types.ts';
import { api, ApiError } from '../lib/api.ts';

interface ProfessorPanelViewProps {
  user: SessionUser;
  doubts: Doubt[];
  clips: VideoClip[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  onRefresh: () => Promise<void>;
}

export function ProfessorPanelView({
  user,
  doubts,
  clips,
  courses,
  facultyMappings,
  onRefresh,
}: ProfessorPanelViewProps) {
  const [scope, setScope] = useState<'assigned' | 'branch'>('assigned');
  const [tab, setTab] = useState<'doubts' | 'clips' | 'tags'>('doubts');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingTags, setSavingTags] = useState(false);
  const [clipNotes, setClipNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ownMapping = facultyMappings.find(
    (f) => f.name.toLowerCase() === user.name.toLowerCase(),
  );

  const assignedCourses =
    user.assignedCourses && user.assignedCourses.length > 0
      ? user.assignedCourses
      : ownMapping?.courseCodes ?? [];

  const [topicTagsInput, setTopicTagsInput] = useState(
    (ownMapping?.topicTags ?? []).join(', '),
  );
  const [courseCodesInput, setCourseCodesInput] = useState(
    (ownMapping?.courseCodes ?? assignedCourses).join(', '),
  );
  const [examPatternInput, setExamPatternInput] = useState(
    ownMapping?.examPattern ?? '',
  );
  const [gradingNuanceInput, setGradingNuanceInput] = useState(
    ownMapping?.gradingNuance ?? '',
  );

  useEffect(() => {
    setTopicTagsInput((ownMapping?.topicTags ?? []).join(', '));
    setCourseCodesInput((ownMapping?.courseCodes ?? assignedCourses).join(', '));
    setExamPatternInput(ownMapping?.examPattern ?? '');
    setGradingNuanceInput(ownMapping?.gradingNuance ?? '');
  }, [ownMapping?.id, ownMapping?.topicTags, ownMapping?.courseCodes, ownMapping?.examPattern, ownMapping?.gradingNuance, user.userId]);

  const branchDoubts = doubts.filter((d) => d.branchId === user.branchId);
  const scopedDoubts =
    scope === 'assigned' && assignedCourses.length > 0
      ? branchDoubts.filter((d) => assignedCourses.includes(d.courseCode))
      : branchDoubts;

  const branchClips = clips.filter((c) => c.branchId === user.branchId);
  const scopedClips =
    scope === 'assigned' && assignedCourses.length > 0
      ? branchClips.filter((c) => assignedCourses.includes(c.courseCode))
      : branchClips;

  const branchCourses = courses.filter((c) => c.branchId === user.branchId);

  async function handleClipReview(clipId: string, decision: 'ENDORSE' | 'FLAG') {
    setError(null);
    setFeedback(null);
    const note = (clipNotes[clipId] ?? '').trim();
    if (decision === 'FLAG' && note.length < 5) {
      setError('Enter a syllabus note (at least 5 characters) before flagging a clip.');
      return;
    }
    setBusyId(clipId);
    try {
      const { clip } = await api.professorReviewClip(clipId, decision, note || undefined);
      setFeedback(
        decision === 'ENDORSE'
          ? `Endorsed "${clip.title}" for syllabus accuracy.`
          : `Flagged "${clip.title}" for syllabus review.`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit syllabus review.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveTags(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSavingTags(true);
    try {
      const topicTags = topicTagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const courseCodes = courseCodesInput
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      const { facultyMapping } = await api.updateProfessorFacultyTags({
        topicTags,
        courseCodes,
        examPattern: examPatternInput.trim() || undefined,
        gradingNuance: gradingNuanceInput.trim() || undefined,
      });
      setFeedback(
        `Saved ${facultyMapping.topicTags?.length ?? 0} topic tags for ${facultyMapping.name}.`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save faculty topic tags.');
    } finally {
      setSavingTags(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Professor Academic Console</h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.name} · {user.branchId.toUpperCase()} · Assigned Courses:{' '}
            <span className="font-mono text-slate-900">
              {assignedCourses.length > 0 ? assignedCourses.join(', ') : 'All Department Courses'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setScope('assigned')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              scope === 'assigned' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            My Assigned Courses
          </button>
          <button
            type="button"
            onClick={() => setScope('branch')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              scope === 'branch' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            All {user.branchId.toUpperCase()} Items
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('doubts')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'doubts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Course-Aligned Doubts ({scopedDoubts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('clips')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'clips' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Clip Syllabus Review ({scopedClips.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('tags')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'tags' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Faculty Topic Tags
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

      {tab === 'doubts' && (
        <div className="space-y-4">
          {scopedDoubts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              No doubts found for this course scope.
            </div>
          ) : (
            scopedDoubts.map((doubt) => (
              <article
                key={doubt.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                    <span className="font-semibold text-slate-800">{doubt.courseCode}</span>
                    <span>·</span>
                    <span>{doubt.syllabusUnit}</span>
                    <span>·</span>
                    <span>{doubt.examModule}</span>
                    <span>·</span>
                    <span>{doubt.facultyName}</span>
                  </div>
                  <span className="font-mono font-semibold text-slate-700">
                    {doubt.status} · {doubt.urgency}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  {doubt.title}
                </h2>
                <p className="text-sm text-slate-700">{doubt.description}</p>
                <p className="text-xs text-slate-500">
                  Posted by <strong>{doubt.authorName}</strong>
                  {doubt.claimedByName ? ` · Claimed by ${doubt.claimedByName}` : ''}
                </p>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'clips' && (
        <div className="space-y-4">
          {scopedClips.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              No video clips found for this course scope.
            </div>
          ) : (
            scopedClips.map((clip) => (
              <article
                key={clip.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-slate-500">
                      {clip.courseCode} · {clip.syllabusUnit} · {clip.examModule} · {clip.durationMinutes} min
                    </p>
                    <h2 className="text-base font-bold text-slate-900 mt-0.5">{clip.title}</h2>
                    <p className="text-xs text-slate-600">
                      By <strong>{clip.authorName}</strong> · Tagged Faculty: {clip.facultyName} · Status:{' '}
                      <span className="font-mono">{clip.moderationStatus}</span>
                    </p>
                  </div>
                  <div className="text-xs font-mono font-semibold">
                    {clip.syllabusAccuracyStatus === 'ENDORSED' && (
                      <span className="text-emerald-700">
                        SYLLABUS ENDORSED{clip.syllabusReviewedBy ? ` (${clip.syllabusReviewedBy})` : ''}
                      </span>
                    )}
                    {clip.syllabusAccuracyStatus === 'FLAGGED_SYLLABUS' && (
                      <span className="text-red-700">
                        SYLLABUS FLAGGED{clip.syllabusReviewedBy ? ` (${clip.syllabusReviewedBy})` : ''}
                      </span>
                    )}
                    {(!clip.syllabusAccuracyStatus || clip.syllabusAccuracyStatus === 'UNVERIFIED') && (
                      <span className="text-slate-500">UNVERIFIED</span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-700">{clip.summary}</p>

                {clip.syllabusNote && (
                  <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <strong>Syllabus Note:</strong> {clip.syllabusNote}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    aria-label={`Syllabus review note for ${clip.title}`}
                    value={clipNotes[clip.id] ?? ''}
                    onChange={(e) =>
                      setClipNotes((prev) => ({ ...prev, [clip.id]: e.target.value }))
                    }
                    placeholder="Optional endorsement note or required flag reason..."
                    className="flex-1 min-w-[220px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={busyId === clip.id}
                    onClick={() => handleClipReview(clip.id, 'ENDORSE')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Endorse Syllabus Accuracy
                  </button>
                  <button
                    type="button"
                    disabled={busyId === clip.id}
                    onClick={() => handleClipReview(clip.id, 'FLAG')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    Flag for Syllabus Review
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'tags' && (
        <form
          onSubmit={handleSaveTags}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Manage My Faculty Topic Tags &amp; Rubric</h2>
          </div>
          <p className="text-xs text-slate-600">
            Update topic tags and exam nuances for {user.name}. Available branch courses:{' '}
            <span className="font-mono">{branchCourses.map((c) => c.code).join(', ')}</span>.
          </p>

          <div>
            <label htmlFor="prof-topic-tags" className="block text-xs font-medium text-slate-700 mb-1">
              Topic Tags (comma-separated)
            </label>
            <input
              id="prof-topic-tags"
              type="text"
              required
              value={topicTagsInput}
              onChange={(e) => setTopicTagsInput(e.target.value)}
              placeholder="Dynamic Programming, Recurrence Proofs, Graph Shortest Paths"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="prof-course-codes" className="block text-xs font-medium text-slate-700 mb-1">
              Tagged Course Codes (comma-separated)
            </label>
            <input
              id="prof-course-codes"
              type="text"
              value={courseCodesInput}
              onChange={(e) => setCourseCodesInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="prof-exam-pattern" className="block text-xs font-medium text-slate-700 mb-1">
              Exam Pattern Notes
            </label>
            <input
              id="prof-exam-pattern"
              type="text"
              value={examPatternInput}
              onChange={(e) => setExamPatternInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="prof-grading-nuance" className="block text-xs font-medium text-slate-700 mb-1">
              Grading Nuance
            </label>
            <input
              id="prof-grading-nuance"
              type="text"
              value={gradingNuanceInput}
              onChange={(e) => setGradingNuanceInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {ownMapping?.topicTags && ownMapping.topicTags.length > 0 && (
            <div className="text-xs text-slate-600">
              Active Tags:{' '}
              <span className="font-mono text-slate-800">
                {ownMapping.topicTags.join(' · ')}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={savingTags}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
          >
            {savingTags ? 'Saving...' : 'Save Faculty Topic Tags'}
          </button>
        </form>
      )}
    </div>
  );
}
