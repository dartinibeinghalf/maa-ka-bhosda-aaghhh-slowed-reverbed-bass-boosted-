import React, { useState } from 'react';
import { Award, Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { CreditsOverviewResponse } from '../lib/api.ts';
import { api, ApiError } from '../lib/api.ts';

interface CreditsPerksViewProps {
  data: CreditsOverviewResponse | null;
  onRefresh: () => Promise<void>;
}

export function CreditsPerksView({ data, onRefresh }: CreditsPerksViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyPerkId, setBusyPerkId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        Loading credit ledger and mentor tier status...
      </div>
    );
  }

  async function handleRedeem(perkId: string) {
    setError(null);
    setFeedback(null);
    setBusyPerkId(perkId);
    try {
      const res = await api.redeemPerk(perkId);
      setFeedback(
        `Redeemed "${res.redemption.perkTitle}" — Code: ${res.redemption.code}. Remaining balance: ${res.balance} cr.`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to redeem perk.');
    } finally {
      setBusyPerkId(null);
    }
  }

  const profile = data.mentorProfile;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Credits, Ledger &amp; Mentor Perks</h1>
          <p className="text-sm text-slate-600 mt-1">
            Approved clips award weighted credits based on duration and junior star ratings.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Available Credits</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {data.balance} cr
            </p>
          </div>
          {profile && (
            <div className="pl-6 border-l border-slate-200">
              <p className="text-xs text-slate-500">Mentor Tier</p>
              <p className="text-base font-bold text-blue-700">
                {profile.tier} · ${profile.rateCapPerHour}/hr cap
              </p>
            </div>
          )}
        </div>
      </div>

      {profile && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-2 md:grid-cols-5 gap-6">
          <div>
            <p className="text-xs text-slate-500">Approved Clips</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
              {profile.approvedClips}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Junior Rating</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
              {profile.avgRating > 0 ? `${profile.avgRating.toFixed(1)} / 5.0` : 'Unrated'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">1-on-1 Reliability</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
              {profile.reliabilityRate}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Search Boost</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
              {profile.visibilityBoost}x
            </p>
          </div>
          <div className="col-span-2 md:col-span-1">
            <p className="text-xs text-slate-500">Tier Progression</p>
            <p className="text-xs text-slate-700 mt-1 leading-relaxed">{profile.nextTierHint}</p>
          </div>
        </section>
      )}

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

      {/* Redemption Catalog */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Redemption Catalog</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.perks.map((perk) => {
            const canAfford = data.balance >= perk.costCredits;
            return (
              <div
                key={perk.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-base font-semibold text-slate-900">{perk.title}</h3>
                    <span className="text-sm font-bold font-mono tabular-nums text-blue-700 shrink-0">
                      {perk.costCredits} cr
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{perk.description}</p>
                  <p className="text-xs text-slate-500 mt-2">{perk.fulfillmentNote}</p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!canAfford || busyPerkId === perk.id}
                    onClick={() => handleRedeem(perk.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-45 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {busyPerkId === perk.id
                      ? 'Redeeming...'
                      : canAfford
                        ? 'Redeem Perk'
                        : `Need ${perk.costCredits - data.balance} more cr`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Redemptions */}
      {data.redemptions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Your Redeemed Perks</h2>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {data.redemptions.map((r) => (
              <div key={r.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="font-medium text-slate-900">{r.perkTitle}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
                  <span>Code: {r.code}</span>
                  <span>-{r.costCredits} cr</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Immutable Credit Ledger */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Immutable Credit Ledger</h2>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Change</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.ledger.map((entry) => {
                  const isExpanded = expandedId === entry.id;
                  return (
                    <React.Fragment key={entry.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-slate-900">{entry.description}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                            entry.amount >= 0 ? 'text-emerald-700' : 'text-slate-700'
                          }`}
                        >
                          {entry.amount >= 0 ? `+${entry.amount}` : entry.amount} cr
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {entry.balanceAfter} cr
                        </td>
                        <td className="py-3 px-4 text-right">
                          {entry.breakdown ? (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                            >
                              Details
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && entry.breakdown && (
                        <tr className="bg-slate-50">
                          <td colSpan={5} className="px-4 py-3 text-xs font-mono text-slate-700">
                            {entry.breakdown.formulaSummary}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
