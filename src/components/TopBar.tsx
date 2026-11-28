import React from 'react';
import { LogOut } from 'lucide-react';
import type { DemoAccountSummary, SessionUser } from '../shared/types.ts';

export type WorkspaceTab =
  | 'doubts'
  | 'clips'
  | 'tutoring'
  | 'professor'
  | 'credits'
  | 'moderator';

interface TopBarProps {
  user: SessionUser;
  activeTab: WorkspaceTab;
  demoAccounts: DemoAccountSummary[];
  onSwitchProfile: (account: DemoAccountSummary) => void;
  onNavigate: (tab: WorkspaceTab) => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  activeTab,
  demoAccounts,
  onSwitchProfile,
  onNavigate,
  onLogout,
}: TopBarProps) {
  const navItems: { id: WorkspaceTab; label: string }[] = [
    { id: 'doubts', label: 'Doubt Queue' },
    { id: 'clips', label: 'Clip Library' },
    { id: 'tutoring', label: '1-on-1 Tutoring' },
  ];

  if (user.role === 'PROFESSOR' || user.role === 'MODERATOR') {
    navItems.push({ id: 'professor', label: 'Professor Console' });
  }

  // Moderator-only governance & credits tabs
  if (user.role === 'MODERATOR') {
    navItems.push({ id: 'credits', label: 'Credits & Perks' });
    navItems.push({ id: 'moderator', label: 'Moderator Panel' });
  }

  return (
    <header className="w-full bg-white border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-6 py-3.5 flex items-center justify-between gap-6">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('doubts')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          BranchDesk
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav aria-label="Primary workspace navigation" className="flex items-center gap-6 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-blue-700 border-blue-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Demo profile switcher & sign-out action */}
        <div className="flex items-center gap-3 shrink-0">
          {demoAccounts.length > 0 && (
            <select
              aria-label="Switch demo profile"
              value={user.userId}
              onChange={(e) => {
                const target = demoAccounts.find((a) => a.userId === e.target.value);
                if (target && target.userId !== user.userId) {
                  onSwitchProfile(target);
                }
              }}
              className="hidden md:block max-w-[230px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            >
              {demoAccounts.map((acc) => (
                <option key={acc.userId} value={acc.userId}>
                  {acc.name} · {acc.role} ({acc.branchId.toUpperCase()})
                </option>
              ))}
            </select>
          )}
          <span className="hidden xl:inline text-xs text-slate-600 whitespace-nowrap shrink-0">
            <span className="font-mono font-medium text-slate-800">{user.role}</span>
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
