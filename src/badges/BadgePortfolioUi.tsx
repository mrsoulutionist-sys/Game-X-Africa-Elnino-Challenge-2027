import React, { useEffect, useState } from 'react';
import { Award, Check, ChevronLeft, Lock, X } from 'lucide-react';
import { BadgeArtwork } from './badgeAssets';
import {
  CORE_BADGE_DEFINITIONS,
  getBadgeDefinition,
  type BadgeMap,
  type EarnedBadgeRecord,
} from './badgeConfig';

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-ZA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

interface BadgeRevealModalProps {
  badge: EarnedBadgeRecord | null;
  isFirstUnlock?: boolean;
  onClose: () => void;
  onViewInProfile: () => void;
}

export const BadgeRevealModal: React.FC<BadgeRevealModalProps> = ({
  badge,
  isFirstUnlock = true,
  onClose,
  onViewInProfile,
}) => {
  useEffect(() => {
    if (!badge) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [badge, onClose]);

  if (!badge) return null;
  const def = getBadgeDefinition(badge.badgeId, badge.roomSlug);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-reveal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl bg-slate-900 border border-amber-400/50 p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close badge reveal"
          className="absolute top-3.5 right-3.5 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs font-medium tracking-wide text-amber-300">
          {isFirstUnlock ? 'Milestone Badge Unlocked' : 'Milestone Verified'}
        </p>

        <div className="mt-5 mb-4 flex items-center justify-center">
          <div className="relative inline-flex items-center justify-center">
            <div className="badge-reveal-halo" aria-hidden="true" />
            <div className="badge-reveal-stage relative z-10 inline-flex items-center justify-center">
              <div className="badge-reveal-coin">
                <BadgeArtwork
                  badgeId={badge.badgeId}
                  title={def.title}
                  className="w-40 h-40 sm:w-44 sm:h-44"
                />
              </div>
              <div className="badge-shimmer-sweep" aria-hidden="true" />
            </div>
          </div>
        </div>

        <h2
          id="badge-reveal-title"
          className="text-xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {def.title}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {def.roomLabel}
          <span className="mx-1.5" aria-hidden="true">
            ·
          </span>
          GameX Africa Coin
        </p>
        <p className="mt-3 text-sm text-slate-300 leading-relaxed">{def.subtitle}</p>

        <div className="mt-6 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onViewInProfile}
            className="flex-1 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            View in Profile
          </button>
        </div>
      </div>
    </div>
  );
};

interface BadgePortfolioModalProps {
  open: boolean;
  farmerName: string;
  schoolName?: string;
  grade?: string;
  badges: BadgeMap;
  earnedBadgesList: EarnedBadgeRecord[];
  inspectBadgeId: string | null;
  onSelectInspectBadge: (badgeId: string | null) => void;
  onSaveNote: (badgeId: string, note: string) => void;
  onClose: () => void;
}

export const BadgePortfolioModal: React.FC<BadgePortfolioModalProps> = ({
  open,
  farmerName,
  schoolName,
  grade,
  badges,
  earnedBadgesList,
  inspectBadgeId,
  onSelectInspectBadge,
  onSaveNote,
  onClose,
}) => {
  const inspectedRecord = inspectBadgeId ? badges[inspectBadgeId] ?? null : null;
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    if (inspectedRecord) {
      setNoteDraft(inspectedRecord.portfolioNote ?? '');
      setNoteSaved(false);
    }
  }, [inspectedRecord?.badgeId, inspectedRecord?.portfolioNote]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectBadgeId) {
          onSelectInspectBadge(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, inspectBadgeId, onSelectInspectBadge, onClose]);

  if (!open) return null;

  const totalCore = CORE_BADGE_DEFINITIONS.length;
  const coreIds = new Set(CORE_BADGE_DEFINITIONS.map((d) => d.badgeId));
  const extraEarned = earnedBadgesList.filter((b) => !coreIds.has(b.badgeId));
  const inspectedDef = inspectedRecord
    ? getBadgeDefinition(inspectedRecord.badgeId, inspectedRecord.roomSlug)
    : null;

  const handleSaveNote = () => {
    if (!inspectedRecord) return;
    onSaveNote(inspectedRecord.badgeId, noteDraft);
    setNoteSaved(true);
    window.setTimeout(() => setNoteSaved(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header / Learner Profile Summary */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {inspectedRecord ? (
                <button
                  type="button"
                  onClick={() => onSelectInspectBadge(null)}
                  className="inline-flex items-center gap-1 -ml-1.5 px-2 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>All Badges</span>
                </button>
              ) : (
                <Award className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <h2
                id="portfolio-modal-title"
                className="text-lg sm:text-xl font-bold text-white truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {inspectedDef ? inspectedDef.title : 'Badges & Portfolio'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400 truncate">
              <span className="text-slate-200 font-medium">{farmerName}</span>
              {schoolName && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{schoolName}</span>
                </>
              )}
              {grade && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{grade}</span>
                </>
              )}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-300 font-mono tabular-nums">
                {earnedBadgesList.length}/{totalCore} earned
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Badges & Portfolio"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {inspectedRecord && inspectedDef ? (
            <div className="grid gap-6 sm:grid-cols-[200px_1fr] items-start">
              <div className="flex flex-col items-center">
                <div className="relative inline-flex items-center justify-center p-2">
                  <div className="badge-reveal-halo" aria-hidden="true" />
                  <div className="badge-inspect-coin relative z-10 inline-flex items-center justify-center">
                    <BadgeArtwork
                      badgeId={inspectedRecord.badgeId}
                      title={inspectedDef.title}
                      className="w-40 h-40 sm:w-44 sm:h-44"
                    />
                    <div className="badge-shimmer-sweep" aria-hidden="true" />
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-400 font-mono">
                  {inspectedRecord.badgeId}
                </p>
              </div>

              <div className="space-y-4 min-w-0">
                <div>
                  <p className="text-xs font-medium text-amber-300">{inspectedDef.roomLabel}</p>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                    {inspectedDef.subtitle}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-800 text-xs">
                  <div>
                    <dt className="text-slate-400">First earned</dt>
                    <dd className="mt-0.5 text-slate-100 font-medium tabular-nums">
                      {formatDate(inspectedRecord.firstEarnedAtMs)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Last verified</dt>
                    <dd className="mt-0.5 text-slate-100 font-medium tabular-nums">
                      {formatDate(inspectedRecord.lastVerifiedAtMs)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Completion count</dt>
                    <dd className="mt-0.5 text-amber-300 font-mono font-semibold tabular-nums">
                      {inspectedRecord.completionCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Status</dt>
                    <dd className="mt-0.5 text-emerald-400 font-medium">Earned</dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-slate-800">
                  <label
                    htmlFor="badge-portfolio-note"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Portfolio &amp; Evidence Notes
                  </label>
                  <textarea
                    id="badge-portfolio-note"
                    value={noteDraft}
                    maxLength={500}
                    rows={3}
                    onChange={(e) => {
                      setNoteDraft(e.target.value);
                      if (noteSaved) setNoteSaved(false);
                    }}
                    placeholder="Add build observations, harvest learnings, or evidence notes for your teacher..."
                    className="mt-2 w-full rounded-xl bg-slate-950 border border-slate-700/80 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 resize-none"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {noteDraft.length}/500
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                    >
                      {noteSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <span>Save Notes</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {earnedBadgesList.length === 0 && (
                <p className="text-sm text-slate-300 leading-relaxed">
                  Complete any room in the El Niño Challenge to mint your first embossed GameX
                  Africa coin badge.
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {CORE_BADGE_DEFINITIONS.map((def) => {
                  const earned = badges[def.badgeId];
                  if (earned) {
                    return (
                      <button
                        key={def.badgeId}
                        type="button"
                        onClick={() => onSelectInspectBadge(def.badgeId)}
                        className="group flex flex-col items-center text-center rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-amber-400/35 hover:border-amber-300/75 p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <div className="transition-transform duration-200 group-hover:scale-105">
                          <BadgeArtwork
                            badgeId={def.badgeId}
                            title={def.title}
                            className="w-20 h-20 sm:w-24 sm:h-24"
                          />
                        </div>
                        <span className="mt-2.5 text-sm font-semibold text-white leading-tight">
                          {def.title}
                        </span>
                        <span className="mt-1 text-xs text-slate-400">{def.roomLabel}</span>
                        <span className="mt-1 text-[11px] font-mono text-amber-300 tabular-nums">
                          {formatDate(earned.firstEarnedAtMs)}
                          {earned.completionCount > 1 ? ` · ×${earned.completionCount}` : ''}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={def.badgeId}
                      className="flex flex-col items-center text-center rounded-xl bg-slate-950/60 border border-slate-800 p-3.5"
                    >
                      <div className="relative flex items-center justify-center">
                        <BadgeArtwork
                          badgeId={def.badgeId}
                          title={def.title}
                          className="w-20 h-20 sm:w-24 sm:h-24"
                          locked
                        />
                        <Lock
                          className="w-5 h-5 text-slate-400 absolute"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="mt-2.5 text-sm font-medium text-slate-400 leading-tight">
                        {def.title}
                      </span>
                      <span className="mt-1 text-xs text-slate-500">{def.roomLabel}</span>
                      <span className="mt-1.5 text-[11px] text-slate-500 leading-snug">
                        {def.howToEarn}
                      </span>
                    </div>
                  );
                })}

                {extraEarned.map((rec) => {
                  const def = getBadgeDefinition(rec.badgeId, rec.roomSlug);
                  return (
                    <button
                      key={rec.badgeId}
                      type="button"
                      onClick={() => onSelectInspectBadge(rec.badgeId)}
                      className="group flex flex-col items-center text-center rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-amber-400/35 hover:border-amber-300/75 p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <div className="transition-transform duration-200 group-hover:scale-105">
                        <BadgeArtwork
                          badgeId={rec.badgeId}
                          title={def.title}
                          className="w-20 h-20 sm:w-24 sm:h-24"
                        />
                      </div>
                      <span className="mt-2.5 text-sm font-semibold text-white leading-tight">
                        {def.title}
                      </span>
                      <span className="mt-1 text-xs text-slate-400">{def.roomLabel}</span>
                      <span className="mt-1 text-[11px] font-mono text-amber-300 tabular-nums">
                        {formatDate(rec.firstEarnedAtMs)}
                        {rec.completionCount > 1 ? ` · ×${rec.completionCount}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
