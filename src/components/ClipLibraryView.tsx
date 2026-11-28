import React, { useState } from 'react';
import { Play, Star, Video, X } from 'lucide-react';
import type { Course, FacultyMapping, SessionUser, VideoClip } from '../shared/types.ts';
import { getAverageRating } from '../shared/logic.ts';
import { api, ApiError } from '../lib/api.ts';
import { CoRecordModal } from './CoRecordModal.tsx';

interface ClipLibraryViewProps {
  user: SessionUser;
  clips: VideoClip[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  onRefresh: () => Promise<void>;
}

export function ClipLibraryView({
  user,
  clips,
  courses,
  facultyMappings,
  onRefresh,
}: ClipLibraryViewProps) {
  const [studioOpen, setStudioOpen] = useState(false);
  const [activeClip, setActiveClip] = useState<VideoClip | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canCreateClip = user.role === 'SENIOR' || user.role === 'MODERATOR';

  async function handleRate(clipId: string, stars: number) {
    setError(null);
    try {
      const { clip } = await api.rateClip(clipId, stars);
      if (activeClip?.id === clip.id) setActiveClip(clip);
      setFeedback(`Saved ${stars}-star rating for "${clip.title}".`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save rating.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Topic-Scoped Video Clips</h1>
          <p className="text-sm text-slate-600 mt-1">
            Short exam walkthroughs, lab demos, and doubt replies tagged to professor rubrics.
          </p>
        </div>
        {canCreateClip && (
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Video className="w-4 h-4" aria-hidden="true" />
            Record New Clip
          </button>
        )}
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

      {clips.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">No clips match your filters</p>
          <p className="text-sm text-slate-600 mt-1">
            Adjust Course, Unit, Exam Module, or Faculty filters above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clips.map((clip) => {
            const avgRating = getAverageRating(clip.ratings);
            const userRating = clip.ratings.find((r) => r.userId === user.userId)?.stars ?? 0;

            return (
              <article
                key={clip.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-slate-100 border-b border-slate-200">
                    {!failedThumbs[clip.id] ? (
                      <img
                        src={clip.thumbnailUrl}
                        alt={clip.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedThumbs((prev) => ({ ...prev, [clip.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                        {clip.courseCode} Walkthrough
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex items-end justify-between p-3">
                      <span className="text-xs font-mono font-medium text-white tabular-nums">
                        {clip.courseCode} · {clip.durationMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveClip(clip);
                          setActiveChapterIdx(0);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        Watch
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span>{clip.examModule}</span>
                      <span aria-hidden="true">·</span>
                      <span>{clip.facultyName}</span>
                      {clip.moderationStatus !== 'APPROVED' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              clip.moderationStatus === 'FLAGGED'
                                ? 'text-red-700 font-semibold'
                                : clip.moderationStatus === 'REJECTED'
                                  ? 'text-slate-600 font-semibold'
                                  : 'text-amber-700 font-semibold'
                            }
                          >
                            {clip.moderationStatus.replace('_', ' ')}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {clip.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {clip.summary}
                    </p>
                    {clip.syllabusAccuracyStatus === 'ENDORSED' && (
                      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        Syllabus Endorsed{clip.syllabusReviewedBy ? ` by ${clip.syllabusReviewedBy}` : ''}
                      </p>
                    )}
                    {clip.syllabusAccuracyStatus === 'FLAGGED_SYLLABUS' && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Syllabus Review Flagged{clip.syllabusReviewedBy ? ` by ${clip.syllabusReviewedBy}` : ''}
                      </p>
                    )}
                    {clip.flagReason && (
                      <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                        Flag: {clip.flagReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <div className="text-slate-600 truncate">
                    By <span className="font-medium text-slate-900">{clip.authorName}</span>
                    {user.role === 'MODERATOR' && clip.creditsAwarded > 0 && (
                      <span className="ml-1.5 font-mono tabular-nums text-emerald-700">
                        (+{clip.creditsAwarded} cr)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0" aria-label="Rate clip">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} stars for ${clip.title}`}
                        onClick={() => handleRate(clip.id, star)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            star <= (userRating || Math.round(avgRating))
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-1 font-mono tabular-nums text-slate-600">
                      {avgRating > 0 ? avgRating.toFixed(1) : '—'}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Clip Player Modal */}
      {activeClip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clip-player-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {activeClip.courseCode} · {activeClip.syllabusUnit} · {activeClip.facultyName}
                </p>
                <h2 id="clip-player-title" className="text-lg font-bold text-slate-900">
                  {activeClip.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close clip player"
                onClick={() => setActiveClip(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-7 bg-slate-900 text-white p-6 flex flex-col justify-between min-h-[260px]">
                <div>
                  <span className="text-xs font-mono text-blue-400">
                    Chapter {activeChapterIdx + 1} of {activeClip.chapters.length} ·{' '}
                    {activeClip.chapters[activeChapterIdx]?.timestamp ?? '00:00'}
                  </span>
                  <h3 className="text-xl font-bold mt-2">
                    {activeClip.chapters[activeChapterIdx]?.title ?? activeClip.title}
                  </h3>
                  <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                    {activeClip.summary}
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>Mentor: {activeClip.authorName}</span>
                  <span className="font-mono tabular-nums">{activeClip.durationMinutes}m total</span>
                </div>
              </div>

              <div className="md:col-span-5 p-5 border-t md:border-t-0 md:border-l border-slate-200 space-y-4">
                <h3 className="text-xs font-semibold text-slate-700">Chapter Timestamps</h3>
                <div className="space-y-1.5">
                  {activeClip.chapters.map((ch, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveChapterIdx(idx)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2.5 cursor-pointer ${
                        activeChapterIdx === idx
                          ? 'bg-blue-50 text-blue-800 font-medium border border-blue-200'
                          : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                      }`}
                    >
                      <span className="font-mono tabular-nums text-slate-500">{ch.timestamp}</span>
                      <span className="truncate">{ch.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <CoRecordModal
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        onCreated={async (clip) => {
          setFeedback(
            `Submitted "${clip.title}" with status ${clip.moderationStatus.replace('_', ' ')}.`,
          );
          await onRefresh();
        }}
        courses={courses}
        facultyMappings={facultyMappings}
        defaultBranchId={user.branchId}
      />
    </div>
  );
}
