import React, { useEffect, useState } from 'react';
import { ArrowRight, BookCheck, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import type { DemoAccountSummary, Role, SessionUser } from '../shared/types.ts';
import { api, ApiError } from '../lib/api.ts';

interface SignInViewProps {
  onAuthenticated: (user: SessionUser) => void;
}

const ONBOARDING_BRANCHES = [
  { id: 'cse', label: 'CSE — Computer Science & Engineering' },
  { id: 'ece', label: 'ECE — Electronics & Communication' },
  { id: 'me', label: 'ME — Mechanical Engineering' },
  { id: 'civil', label: 'CIVIL — Civil Engineering' },
  { id: 'it', label: 'IT — Information Technology' },
];

export function SignInView({ onAuthenticated }: SignInViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('cse');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);
  const [selectedDemoUserId, setSelectedDemoUserId] = useState('');
  const [busyRole, setBusyRole] = useState<Role | 'FORM' | 'PICKER' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getDemoAccounts()
      .then((res) => {
        if (!cancelled) setDemoAccounts(res.accounts);
      })
      .catch(() => {
        // Fallback to role-level demo login
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const branchSenior = demoAccounts.find(
    (a) => a.role === 'SENIOR' && a.branchId === selectedBranchId,
  );
  const branchProfessor = demoAccounts.find(
    (a) => a.role === 'PROFESSOR' && a.branchId === selectedBranchId,
  );

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusyRole('FORM');
    try {
      const { user } = await api.login(email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setBusyRole(null);
    }
  }

  async function handleDemoLogin(role: Role, userId?: string) {
    setError(null);
    setBusyRole(userId ? 'PICKER' : role);
    try {
      const { user } = await api.demoLogin(role, selectedBranchId, userId);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start demo session.');
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            BranchDesk
          </span>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap shrink-0">Branch-Scoped Courses</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="whitespace-nowrap shrink-0">Faculty-Tagged Clips</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="whitespace-nowrap shrink-0">Escrowed 1-on-1 Sessions</span>
          </div>
          <a
            href="#demo-roles"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Choose Demo Role
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-8 lg:p-10">
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-3">
              Peer Academic Mentoring
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight max-w-xl [text-wrap:balance]">
              Branch-specific exam mentoring mapped to your exact faculty and syllabus.
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              Post syllabus-tagged doubts, learn from peer-recorded walkthroughs graded against real professor rubrics, and book escrowed 1-on-1 whiteboard sessions with verified seniors.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-200">
              <div>
                <p className="text-sm font-semibold text-slate-900">Faculty Tagging</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Filter every doubt and clip by Course Code, Unit, Exam Module, and Professor.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Verified Credits</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Seniors earn ledger credits from moderated clips and unlock Silver/Gold tiers.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Escrow Protection</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  1-on-1 session funds stay held until both whiteboard notes and completion confirm.
                </p>
              </div>
            </div>
          </div>

          <div className="relative h-56 lg:h-64 bg-slate-100 border-t border-slate-200">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_campus_mentoring_1795861144107.jpg"
                alt="Engineering students collaborating around a campus whiteboard"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-500 text-sm">
                Department Study Studio
              </div>
            )}
          </div>
        </section>

        <section
          id="demo-roles"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between"
        >
          <div>
            <h2 className="text-xl font-bold text-slate-900">Sign in to your workspace</h2>
            <p className="mt-1 text-sm text-slate-600">
              Use a pre-seeded campus role for instant preview or sign in with credentials.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="mt-5">
              <label htmlFor="onboarding-branch" className="block text-xs font-medium text-slate-700 mb-1">
                Select Your Branch (Onboarding)
              </label>
              <select
                id="onboarding-branch"
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ONBOARDING_BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 space-y-3">
              <button
                type="button"
                aria-label="Sign in as Junior"
                disabled={busyRole !== null}
                onClick={() => handleDemoLogin('JUNIOR')}
                className="w-full text-left p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4 disabled:opacity-60 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <BookOpen className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sign in as Junior</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Aarav Mehta · CSE Year 2 · Post doubts, watch clips, book 1-on-1s
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Sign in as Senior"
                disabled={busyRole !== null}
                onClick={() => handleDemoLogin('SENIOR', branchSenior?.userId)}
                className="w-full text-left p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4 disabled:opacity-60 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <GraduationCap className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sign in as Senior</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {branchSenior ? branchSenior.name : 'Maya Lin'} · {selectedBranchId.toUpperCase()} · Claim doubts, record clips &amp; tutor
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Sign in as Professor"
                disabled={busyRole !== null}
                onClick={() => handleDemoLogin('PROFESSOR', branchProfessor?.userId)}
                className="w-full text-left p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4 disabled:opacity-60 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <BookCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sign in as Professor</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {branchProfessor ? branchProfessor.name : 'Dr. Elena Vance'} · {selectedBranchId.toUpperCase()}
                      {branchProfessor?.assignedCourses?.length
                        ? ` (${branchProfessor.assignedCourses.join(', ')})`
                        : ''}{' '}
                      · Inspect doubts, endorse clips &amp; tags
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Sign in as Moderator"
                disabled={busyRole !== null}
                onClick={() => handleDemoLogin('MODERATOR')}
                className="w-full text-left p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4 disabled:opacity-60 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sign in as Moderator</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Prof. Vikram Rao · Review flagged clips, resolve disputes, map faculty
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {demoAccounts.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-200 flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor="demo-profile-picker" className="block text-xs font-medium text-slate-700 mb-1">
                    Or pick a specific Demo Profile
                  </label>
                  <select
                    id="demo-profile-picker"
                    value={selectedDemoUserId}
                    onChange={(e) => setSelectedDemoUserId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Select Senior, Professor, Junior, or Moderator...</option>
                    {demoAccounts.map((acc) => (
                      <option key={acc.userId} value={acc.userId}>
                        {acc.name} · {acc.role} ({acc.branchId.toUpperCase()}
                        {acc.assignedCourses?.length ? ` · ${acc.assignedCourses.join(', ')}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!selectedDemoUserId || busyRole !== null}
                  onClick={() => {
                    const target = demoAccounts.find((a) => a.userId === selectedDemoUserId);
                    if (target) handleDemoLogin(target.role, target.userId);
                  }}
                  className="px-3 py-2 text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-lg disabled:opacity-50 cursor-pointer shrink-0"
                >
                  Enter
                </button>
              </div>
            )}

            <div className="my-6 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-500">or campus email sign-in</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label htmlFor="signin-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Campus Email
                </label>
                <input
                  id="signin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav.cse@branchdesk.edu"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="signin-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  id="signin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (demo: campus2026)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={busyRole !== null}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60"
              >
                {busyRole === 'FORM' ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
