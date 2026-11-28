import React, { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import type {
  Booking,
  CatalogResponse,
  DemoAccountSummary,
  Doubt,
  SessionUser,
  VideoClip,
} from './shared/types.ts';
import { hasRoleAtLeast } from './shared/logic.ts';
import { api, ApiError, type CreditsOverviewResponse, type EnrichedSlot } from './lib/api.ts';
import { SignInView } from './components/SignInView.tsx';
import { TopBar, type WorkspaceTab } from './components/TopBar.tsx';
import { FilterToolbar, type AcademicFilterState } from './components/FilterToolbar.tsx';
import { DoubtQueueView } from './components/DoubtQueueView.tsx';
import { ClipLibraryView } from './components/ClipLibraryView.tsx';
import { TutoringMarketplaceView } from './components/TutoringMarketplaceView.tsx';
import { CreditsPerksView } from './components/CreditsPerksView.tsx';
import { ModeratorPanelView } from './components/ModeratorPanelView.tsx';
import { ProfessorPanelView } from './components/ProfessorPanelView.tsx';

function parseTabFromHash(): WorkspaceTab {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === 'clips') return 'clips';
  if (hash === 'tutoring') return 'tutoring';
  if (hash === 'professor') return 'professor';
  if (hash === 'credits') return 'credits';
  if (hash === 'moderator') return 'moderator';
  return 'doubts';
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(parseTabFromHash);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [slots, setSlots] = useState<EnrichedSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [creditsData, setCreditsData] = useState<CreditsOverviewResponse | null>(null);
  const [prefillDoubt, setPrefillDoubt] = useState<Doubt | null>(null);
  const [inSessionRoom, setInSessionRoom] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [filters, setFilters] = useState<AcademicFilterState>({
    branchId: 'cse',
    courseCode: '',
    syllabusUnit: '',
    examModule: '',
    facultyName: '',
    q: '',
  });

  useEffect(() => {
    function onHashChange() {
      setActiveTab(parseTabFromHash());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function navigateTo(tab: WorkspaceTab) {
    setActiveTab(tab);
    window.location.hash = `#/${tab}`;
  }

  useEffect(() => {
    let cancelled = false;
    async function initAuth() {
      try {
        const [{ user: currentUser }, accountsRes] = await Promise.all([
          api.getMe(),
          api.getDemoAccounts().catch(() => ({ accounts: [] })),
        ]);
        if (cancelled) return;
        setDemoAccounts(accountsRes.accounts);
        if (currentUser) {
          setUser(currentUser);
          setFilters((prev) => ({ ...prev, branchId: currentUser.branchId }));
        } else {
          const params = new URLSearchParams(window.location.search);
          if (params.get('autostart') === '1') {
            const { user: demoUser } = await api.demoLogin('JUNIOR');
            if (!cancelled) {
              setUser(demoUser);
              setFilters((prev) => ({ ...prev, branchId: demoUser.branchId }));
            }
          }
        }
      } catch {
        // Unauthenticated
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    }
    initAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const filterParams = {
        branchId: filters.branchId,
        courseCode: filters.courseCode,
        syllabusUnit: filters.syllabusUnit,
        examModule: filters.examModule,
        facultyName: filters.facultyName,
        q: filters.q,
      };

      const [catRes, doubtsRes, clipsRes, slotsRes, bookingsRes] = await Promise.all([
        api.getCatalog(),
        api.getDoubts(filterParams),
        api.getClips(filterParams),
        api.getSlots({
          branchId: filters.branchId,
          courseCode: filters.courseCode,
          facultyName: filters.facultyName,
        }),
        api.getBookings(),
      ]);

      setCatalog(catRes);
      setDoubts(doubtsRes.doubts);
      setClips(clipsRes.clips);
      setSlots(slotsRes.slots);
      setBookings(bookingsRes.bookings);

      if (user.role === 'MODERATOR') {
        const credRes = await api.getCredits();
        setCreditsData(credRes);
      } else {
        setCreditsData(null);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setCatalog(null);
        setCreditsData(null);
      } else {
        setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace data.');
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, [user, filters]);

  useEffect(() => {
    if (user) {
      refreshWorkspace();
    }
  }, [user, refreshWorkspace]);

  function handleAuthenticated(nextUser: SessionUser) {
    setUser(nextUser);
    setFilters({
      branchId: nextUser.branchId,
      courseCode: '',
      syllabusUnit: '',
      examModule: '',
      facultyName: '',
      q: '',
    });
    if (nextUser.role === 'MODERATOR') {
      navigateTo('moderator');
    } else if (nextUser.role === 'PROFESSOR') {
      navigateTo('professor');
    } else {
      navigateTo('doubts');
    }
  }

  async function handleSwitchProfile(account: DemoAccountSummary) {
    try {
      const { user: nextUser } = await api.demoLogin(
        account.role,
        account.branchId,
        account.userId,
      );
      handleAuthenticated(nextUser);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to switch demo profile.');
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setCatalog(null);
    setCreditsData(null);
    window.location.hash = '';
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Loading BranchDesk workspace...
      </div>
    );
  }

  if (!user) {
    return <SignInView onAuthenticated={handleAuthenticated} />;
  }

  // Route Guard: Block non-moderators from moderator panel & credits; require >= PROFESSOR for professor console
  const moderatorBlocked = activeTab === 'moderator' && !hasRoleAtLeast(user.role, 'MODERATOR');
  const creditsBlocked = activeTab === 'credits' && user.role !== 'MODERATOR';
  const professorBlocked = activeTab === 'professor' && !hasRoleAtLeast(user.role, 'PROFESSOR');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        user={user}
        activeTab={activeTab}
        demoAccounts={demoAccounts}
        onSwitchProfile={handleSwitchProfile}
        onNavigate={navigateTo}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 space-y-6">
        {catalog &&
          activeTab !== 'moderator' &&
          activeTab !== 'credits' &&
          activeTab !== 'professor' &&
          !(activeTab === 'tutoring' && inSessionRoom) && (
          <FilterToolbar
            filters={filters}
            onChange={setFilters}
            branches={catalog.branches}
            courses={catalog.courses}
            facultyMappings={catalog.facultyMappings}
            userBranchId={user.branchId}
          />
        )}

        {workspaceError && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {workspaceError}
          </div>
        )}

        {loadingWorkspace && !catalog && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
            Loading branch courses and mentoring queues...
          </div>
        )}

        {moderatorBlocked || creditsBlocked || professorBlocked ? (
          <section
            role="alert"
            className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3"
          >
            <Lock className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-slate-900">Protected Role Route</h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Your current account role ({user.role}) does not have permission to access this view.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('doubts')}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Return to Doubt Queue
            </button>
          </section>
        ) : (
          catalog && (
            <>
              {activeTab === 'doubts' && (
                <DoubtQueueView
                  user={user}
                  doubts={doubts}
                  courses={catalog.courses}
                  facultyMappings={catalog.facultyMappings}
                  onRefresh={refreshWorkspace}
                  onInviteSessionFromDoubt={(doubt) => {
                    setPrefillDoubt(doubt);
                    navigateTo('tutoring');
                  }}
                  onClipCreated={() => {
                    // refreshed via onRefresh inside DoubtQueueView
                  }}
                />
              )}

              {activeTab === 'clips' && (
                <ClipLibraryView
                  user={user}
                  clips={clips}
                  courses={catalog.courses}
                  facultyMappings={catalog.facultyMappings}
                  onRefresh={refreshWorkspace}
                />
              )}

              {activeTab === 'tutoring' && (
                <TutoringMarketplaceView
                  user={user}
                  slots={slots}
                  bookings={bookings}
                  mentors={catalog.mentors}
                  courses={catalog.courses}
                  facultyMappings={catalog.facultyMappings}
                  prefillDoubt={prefillDoubt}
                  onClearPrefill={() => setPrefillDoubt(null)}
                  onRefresh={refreshWorkspace}
                  onSessionRoomActive={setInSessionRoom}
                />
              )}

              {activeTab === 'professor' && (
                <ProfessorPanelView
                  user={user}
                  doubts={doubts}
                  clips={clips}
                  courses={catalog.courses}
                  facultyMappings={catalog.facultyMappings}
                  onRefresh={refreshWorkspace}
                />
              )}

              {activeTab === 'credits' && (
                <CreditsPerksView data={creditsData} onRefresh={refreshWorkspace} />
              )}

              {activeTab === 'moderator' && (
                <ModeratorPanelView
                  clips={clips}
                  bookings={bookings}
                  branches={catalog.branches}
                  courses={catalog.courses}
                  facultyMappings={catalog.facultyMappings}
                  mentors={catalog.mentors}
                  onRefresh={refreshWorkspace}
                />
              )}
            </>
          )
        )}
      </main>
    </div>
  );
}
