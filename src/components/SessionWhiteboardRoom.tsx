import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  Eraser,
  ImageDown,
  RotateCcw,
  Save,
  Star,
  XCircle,
} from 'lucide-react';
import type { Booking, SessionUser } from '../shared/types.ts';
import { isValidHttpUrl } from '../shared/logic.ts';
import { api, ApiError } from '../lib/api.ts';

interface SessionWhiteboardRoomProps {
  user: SessionUser;
  booking: Booking;
  onBack: () => void;
  onUpdated: (booking: Booking) => void;
}

const PEN_COLORS = [
  { label: 'Slate Ink', hex: '#0f172a' },
  { label: 'Cobalt Blue', hex: '#2563eb' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Crimson', hex: '#dc2626' },
];

export function SessionWhiteboardRoom({
  user,
  booking,
  onBack,
  onUpdated,
}: SessionWhiteboardRoomProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [penColor, setPenColor] = useState('#0f172a');
  const [lineWidth, setLineWidth] = useState(3);
  const [eraserMode, setEraserMode] = useState(false);

  const [notes, setNotes] = useState(booking.sessionNotes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [escrowBusy, setEscrowBusy] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStartTime, setNewStartTime] = useState(
    new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 16),
  );

  const [reviewRating, setReviewRating] = useState<number>(booking.juniorRating ?? 5);
  const [reviewText, setReviewText] = useState<string>(booking.juniorReview ?? '');
  const [reviewBusy, setReviewBusy] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNotes(booking.sessionNotes);
    setReviewRating(booking.juniorRating ?? 5);
    setReviewText(booking.juniorReview ?? '');
  }, [booking.id, booking.sessionNotes, booking.juniorRating, booking.juniorReview]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid for academic diagram alignment
    ctx.fillStyle = '#e2e8f0';
    for (let x = 24; x < canvas.width; x += 24) {
      for (let y = 24; y < canvas.height; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    if (booking.whiteboardSnapshot) {
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
      };
      img.src = booking.whiteboardSnapshot;
    }

    return () => {
      cancelled = true;
    };
  }, [booking.id]);

  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasCoords(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (eraserMode ? 12 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = eraserMode ? '#ffffff' : penColor;
    ctx.fill();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = eraserMode ? '#ffffff' : penColor;
    ctx.lineWidth = eraserMode ? 14 : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPointRef.current = pt;
  }

  function handlePointerUp() {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#e2e8f0';
    for (let x = 24; x < canvas.width; x += 24) {
      for (let y = 24; y < canvas.height; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }

  function exportCanvasPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `branchdesk-whiteboard-${booking.courseCode.toLowerCase()}.png`;
    link.click();
    setFeedback('Whiteboard snapshot exported as PNG.');
  }

  function downloadSessionSummary() {
    const lines = [
      `BranchDesk 1-on-1 Session Summary`,
      `==================================================`,
      `Title: ${booking.title}`,
      `Course: ${booking.courseCode} (${booking.syllabusUnit})`,
      `Faculty Rubric: ${booking.facultyName}`,
      `Mentor: ${booking.mentorName}`,
      `Learner: ${booking.juniorName}`,
      `Scheduled Time: ${new Date(booking.startTime).toLocaleString()} (${booking.durationMinutes} min · ${booking.sessionMode ?? 'ONLINE'})`,
      booking.sessionMode === 'OFFLINE' && booking.meetingLocation
        ? `Campus Location: ${booking.meetingLocation}`
        : booking.meetLink
          ? `Google Meet: ${booking.meetLink}`
          : '',
      `Escrow Status: ${booking.escrowStatus} ($${booking.amount})`,
      booking.juniorRating
        ? `Junior Rating: ${booking.juniorRating}/5 — "${booking.juniorReview ?? ''}"`
        : '',
      ``,
      `Session Notes:`,
      `--------------------------------------------------`,
      notes,
      ``,
      `Generated from BranchDesk Session Workspace`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `branchdesk-summary-${booking.courseCode.toLowerCase()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded session summary text file.');
  }

  async function handleSaveWorkspace() {
    setError(null);
    setSavingNotes(true);
    try {
      const snapshot = canvasRef.current?.toDataURL('image/png');
      const { booking: updated } = await api.saveBookingWorkspace(booking.id, {
        sessionNotes: notes,
        whiteboardSnapshot: snapshot,
      });
      onUpdated(updated);
      setFeedback('Session notes and whiteboard snapshot saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save workspace.');
    } finally {
      setSavingNotes(false);
    }
  }

  async function runEscrowAction(
    action: 'RELEASE' | 'CANCEL_REFUND' | 'RESCHEDULE' | 'DISPUTE',
    extra: { reason?: string; newStartTime?: string } = {},
  ) {
    setError(null);
    setEscrowBusy(true);
    try {
      const { booking: updated } = await api.escrowAction(booking.id, {
        action,
        ...extra,
      });
      onUpdated(updated);
      setDisputeOpen(false);
      setRescheduleOpen(false);
      setFeedback(`Escrow status updated to ${updated.escrowStatus}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Escrow action failed.');
    } finally {
      setEscrowBusy(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setReviewBusy(true);
    try {
      const { booking: updated } = await api.reviewBooking(booking.id, reviewRating, reviewText);
      onUpdated(updated);
      setFeedback('Session rating and review saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save session review.');
    } finally {
      setReviewBusy(false);
    }
  }

  const isJuniorOrMod = user.userId === booking.juniorId || user.role === 'MODERATOR';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Bookings
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{booking.title}</h1>
            <p className="text-xs text-slate-600">
              {booking.courseCode} · {booking.facultyName} · Mentor {booking.mentorName} · Junior{' '}
              {booking.juniorName} · {new Date(booking.startTime).toLocaleString()}
              {booking.sessionMode === 'OFFLINE' && booking.meetingLocation
                ? ` · ${booking.meetingLocation}`
                : ''}
            </p>
            {(booking.sessionMode ?? 'ONLINE') === 'ONLINE' &&
              booking.meetLink &&
              isValidHttpUrl(booking.meetLink) && (
                <a
                  href={booking.meetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-blue-700 hover:underline"
                >
                  Meet: {booking.meetLink}
                </a>
              )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`text-xs font-mono font-semibold px-3 py-1.5 rounded-lg border ${
              booking.escrowStatus === 'RELEASED'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : booking.escrowStatus === 'DISPUTED'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : booking.escrowStatus === 'REFUNDED'
                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            Escrow ({booking.sessionMode ?? 'ONLINE'}): {booking.escrowStatus} · ${booking.amount}
          </span>

          <button
            type="button"
            onClick={downloadSessionSummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Session Summary
          </button>
        </div>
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

      {/* Simulated In-App Demo Session Banner */}
      <section
        aria-label="Simulated Demo Session Room"
        className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="space-y-1">
          <p className="font-semibold text-sm">
            Simulated Demo Session Room · {booking.sessionMode ?? 'ONLINE'} ({booking.durationMinutes}m)
          </p>
          <p className="text-slate-300 font-mono tabular-nums">
            Scheduled: {new Date(booking.startTime).toLocaleString()} · Mentor {booking.mentorName} &amp;{' '}
            {booking.juniorName}
          </p>
        </div>
        {(booking.sessionMode ?? 'ONLINE') === 'ONLINE' &&
        booking.meetLink &&
        isValidHttpUrl(booking.meetLink) ? (
          <a
            href={booking.meetLink}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg"
          >
            Join Google Meet
          </a>
        ) : booking.meetingLocation ? (
          <span className="px-3 py-1.5 font-mono bg-slate-800 rounded-lg text-emerald-300">
            Location: {booking.meetingLocation}
          </span>
        ) : null}
      </section>

      {/* Main Split: Whiteboard + Live Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Whiteboard Stage */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
            <div className="flex items-center gap-2">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={`Select ${c.label} pen`}
                  onClick={() => {
                    setEraserMode(false);
                    setPenColor(c.hex);
                  }}
                  className={`w-6 h-6 rounded-md border cursor-pointer ${
                    !eraserMode && penColor === c.hex
                      ? 'ring-2 ring-blue-600 ring-offset-1 border-slate-900'
                      : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <select
                aria-label="Stroke width"
                value={lineWidth}
                onChange={(e) => setLineWidth(Number(e.target.value))}
                className="ml-2 px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value={2}>Fine (2px)</option>
                <option value={4}>Medium (4px)</option>
                <option value={8}>Bold (8px)</option>
              </select>
              <button
                type="button"
                onClick={() => setEraserMode((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                  eraserMode
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                Eraser
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
              <button
                type="button"
                onClick={exportCanvasPng}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
                Export PNG
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-100 flex-1 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              data-testid="session-whiteboard"
              width={760}
              height={420}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-auto bg-white border border-slate-200 rounded-lg touch-none cursor-crosshair"
            />
          </div>
        </section>

        {/* Live Session Notes */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="session-notes-editor" className="text-sm font-bold text-slate-900">
                Live Session Notes
              </label>
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveWorkspace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {savingNotes ? 'Saving...' : 'Save Notes & Board'}
              </button>
            </div>
            <textarea
              id="session-notes-editor"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={13}
              className="flex-1 w-full p-3 text-sm border border-slate-300 rounded-lg font-sans leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Escrow Controls */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h2 className="text-xs font-semibold text-slate-700">Escrow &amp; Session Resolution</h2>

            {booking.escrowStatus === 'HELD' ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  {isJuniorOrMod && (
                    <button
                      type="button"
                      disabled={escrowBusy}
                      onClick={() => runEscrowAction('RELEASE')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Confirm &amp; Release Escrow
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={escrowBusy}
                    onClick={() => setRescheduleOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                    Reschedule
                  </button>
                  <button
                    type="button"
                    disabled={escrowBusy}
                    onClick={() => runEscrowAction('CANCEL_REFUND')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Cancel Before Cutoff
                  </button>
                  <button
                    type="button"
                    disabled={escrowBusy}
                    onClick={() => setDisputeOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Report No-Show / Dispute
                  </button>
                </div>

                {rescheduleOpen && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-end gap-2">
                    <div className="flex-1 min-w-[180px]">
                      <label htmlFor="reschedule-dt" className="block text-xs text-slate-600 mb-1">
                        New Start Time
                      </label>
                      <input
                        id="reschedule-dt"
                        type="datetime-local"
                        value={newStartTime}
                        onChange={(e) => setNewStartTime(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        runEscrowAction('RESCHEDULE', {
                          newStartTime: new Date(newStartTime).toISOString(),
                        })
                      }
                      className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md cursor-pointer"
                    >
                      Save New Time
                    </button>
                  </div>
                )}

                {disputeOpen && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2">
                    <label htmlFor="dispute-reason" className="block text-xs font-medium text-red-900">
                      Describe no-show or session issue for Moderator review
                    </label>
                    <textarea
                      id="dispute-reason"
                      rows={2}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="e.g. Mentor did not join within 15 minutes..."
                      className="w-full px-2.5 py-1.5 text-xs border border-red-300 rounded-md bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => runEscrowAction('DISPUTE', { reason: disputeReason })}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                    >
                      Submit Dispute to Moderator
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  {booking.resolutionNote ||
                    booking.disputeReason ||
                    `Escrow state is ${booking.escrowStatus}.`}
                </p>

                {booking.escrowStatus === 'RELEASED' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    {booking.juniorRating ? (
                      <div className="text-xs text-slate-700 space-y-1">
                        <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                          Junior Review: {booking.juniorRating}/5
                        </p>
                        {booking.juniorReview && <p>“{booking.juniorReview}”</p>}
                      </div>
                    ) : null}

                    {isJuniorOrMod && !booking.juniorRating && (
                      <form onSubmit={handleSubmitReview} className="space-y-2">
                        <p className="text-xs font-semibold text-slate-800">
                          Rate &amp; Review Completed Session
                        </p>
                        <div className="flex items-center gap-2">
                          <label htmlFor="session-rating" className="text-xs text-slate-600">
                            Rating
                          </label>
                          <select
                            id="session-rating"
                            value={reviewRating}
                            onChange={(e) => setReviewRating(Number(e.target.value))}
                            className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} / 5
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          placeholder="Share how the notes and whiteboard walkthrough helped..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                        />
                        <button
                          type="submit"
                          disabled={reviewBusy}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer disabled:opacity-60"
                        >
                          {reviewBusy ? 'Saving...' : 'Submit Review'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
