import React, { useEffect, useState } from 'react';
import { Mic, Plus, Square, Trash2, Video, X } from 'lucide-react';
import type { Course, Doubt, FacultyMapping, VideoClip } from '../shared/types.ts';
import { api, ApiError } from '../lib/api.ts';

interface CoRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (clip: VideoClip) => void;
  courses: Course[];
  facultyMappings: FacultyMapping[];
  defaultBranchId: string;
  linkedDoubt?: Doubt | null;
}

export function CoRecordModal({
  isOpen,
  onClose,
  onCreated,
  courses,
  facultyMappings,
  defaultBranchId,
  linkedDoubt,
}: CoRecordModalProps) {
  const scopedCourses = courses.filter((c) => c.branchId === defaultBranchId);
  const initialCourse =
    courses.find((c) => c.code === linkedDoubt?.courseCode) ??
    scopedCourses[0] ??
    courses[0];

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [clipType, setClipType] = useState(linkedDoubt ? 'DOUBT_SOLUTION' : 'CONCEPT');
  const [courseCode, setCourseCode] = useState(initialCourse?.code ?? '');
  const [syllabusUnit, setSyllabusUnit] = useState(
    linkedDoubt?.syllabusUnit ?? initialCourse?.units[0] ?? '',
  );
  const [examModule, setExamModule] = useState(
    linkedDoubt?.examModule ?? initialCourse?.examModules[0] ?? '',
  );
  const [facultyName, setFacultyName] = useState(linkedDoubt?.facultyName ?? '');
  const [durationMinutes, setDurationMinutes] = useState(8);
  const [chapters, setChapters] = useState<{ timestamp: string; title: string }[]>([
    { timestamp: '00:00', title: 'Concept setup & faculty rubric framing' },
    { timestamp: '03:20', title: 'Step-by-step worked example' },
  ]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [hasRecordedTake, setHasRecordedTake] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (linkedDoubt) {
      setTitle(`Solution: ${linkedDoubt.title.slice(0, 68)}`);
      setSummary(
        `Co-recorded response addressing ${linkedDoubt.authorName}'s doubt on ${linkedDoubt.syllabusUnit} for ${linkedDoubt.facultyName}.`,
      );
      setClipType('DOUBT_SOLUTION');
      setCourseCode(linkedDoubt.courseCode);
      setSyllabusUnit(linkedDoubt.syllabusUnit);
      setExamModule(linkedDoubt.examModule);
      setFacultyName(linkedDoubt.facultyName);
    } else {
      const c = scopedCourses[0] ?? courses[0];
      const fac = facultyMappings.find((f) => f.courseCodes.includes(c?.code ?? ''));
      setTitle('');
      setSummary('');
      setClipType('CONCEPT');
      setCourseCode(c?.code ?? '');
      setSyllabusUnit(c?.units[0] ?? '');
      setExamModule(c?.examModules[0] ?? '');
      setFacultyName(fac?.name ?? facultyMappings[0]?.name ?? '');
    }
    setIsRecording(false);
    setRecordedSeconds(0);
    setHasRecordedTake(false);
    setError(null);
  }, [isOpen, linkedDoubt]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  if (!isOpen) return null;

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

  function addChapter() {
    const mins = String(chapters.length * 3).padStart(2, '0');
    setChapters([...chapters, { timestamp: `${mins}:00`, title: 'Key exam takeaway' }]);
  }

  function formatTimer(secs: number) {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { clip } = await api.createClip({
        title,
        summary,
        clipType,
        durationMinutes,
        courseCode,
        syllabusUnit,
        examModule,
        facultyName,
        doubtId: linkedDoubt?.id ?? null,
        chapters,
      });
      onCreated(clip);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit clip.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="corecord-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="corecord-modal-title" className="text-lg font-bold text-slate-900">
              Guided Co-Recording Studio
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {linkedDoubt
                ? `Resolving doubt by ${linkedDoubt.authorName} · ${linkedDoubt.courseCode}`
                : 'Record a topic-scoped clip with syllabus tags and chapter timestamps.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close co-recording studio"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Simulated / Live Co-Recording Deck */}
          <div className="bg-slate-900 text-slate-100 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                <Video className="w-5 h-5 text-blue-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  {isRecording
                    ? 'Recording Whiteboard & Audio Track'
                    : hasRecordedTake
                      ? 'Take Captured & Ready for Tagging'
                      : 'Co-Recording Capture Deck'}
                </p>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  Duration: {formatTimer(recordedSeconds)} · Target {durationMinutes}m clip
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => setIsRecording(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  {hasRecordedTake ? 'Re-record Take' : 'Start Recording'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsRecording(false);
                    setHasRecordedTake(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  Stop Capture
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="clip-course" className="block text-xs font-medium text-slate-700 mb-1">
                Course Code
              </label>
              <select
                id="clip-course"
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
              <label htmlFor="clip-faculty" className="block text-xs font-medium text-slate-700 mb-1">
                Faculty Name
              </label>
              <select
                id="clip-faculty"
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
            <div>
              <label htmlFor="clip-unit" className="block text-xs font-medium text-slate-700 mb-1">
                Syllabus Unit
              </label>
              <select
                id="clip-unit"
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
              <label htmlFor="clip-module" className="block text-xs font-medium text-slate-700 mb-1">
                Exam Module
              </label>
              <select
                id="clip-module"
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="clip-title" className="block text-xs font-medium text-slate-700 mb-1">
                Clip Title
              </label>
              <input
                id="clip-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Master Theorem Extended Case 2 Proof"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="clip-type" className="block text-xs font-medium text-slate-700 mb-1">
                Clip Format
              </label>
              <select
                id="clip-type"
                value={clipType}
                onChange={(e) => setClipType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="CONCEPT">Concept Explanation</option>
                <option value="EXAM_WALKTHROUGH">Past Exam Walkthrough</option>
                <option value="LAB_DEMO">Lab Demo</option>
                <option value="DOUBT_SOLUTION">Doubt Solution</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-3">
              <label htmlFor="clip-summary" className="block text-xs font-medium text-slate-700 mb-1">
                Topic Summary &amp; Professor Rubric Notes (min 25 chars)
              </label>
              <textarea
                id="clip-summary"
                rows={2}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Explain what exam nuance or derivation this clip resolves..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="clip-duration" className="block text-xs font-medium text-slate-700 mb-1">
                Minutes
              </label>
              <input
                id="clip-duration"
                type="number"
                min={1}
                max={45}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-700">Chapter Timestamps</span>
              <button
                type="button"
                onClick={addChapter}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Chapter
              </button>
            </div>
            <div className="space-y-2">
              {chapters.map((ch, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Chapter ${idx + 1} timestamp`}
                    value={ch.timestamp}
                    onChange={(e) => {
                      const next = [...chapters];
                      next[idx] = { ...ch, timestamp: e.target.value };
                      setChapters(next);
                    }}
                    className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    aria-label={`Chapter ${idx + 1} title`}
                    value={ch.title}
                    onChange={(e) => {
                      const next = [...chapters];
                      next[idx] = { ...ch, title: e.target.value };
                      setChapters(next);
                    }}
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  {chapters.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove chapter ${idx + 1}`}
                      onClick={() => setChapters(chapters.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit for Moderation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
