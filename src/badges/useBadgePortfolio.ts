import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CORE_BADGE_DEFINITIONS,
  getBadgeDefinition,
  getBadgeIdForRoom,
  normalizeBadgeId,
  type BadgeMap,
  type EarnedBadgeRecord,
} from './badgeConfig';
import {
  fetchRemoteBadges,
  loadLocalBadges,
  mergeBadgeMaps,
  mergeBadgeRecord,
  persistRemoteBadge,
  saveLocalBadges,
} from './badgeStorage';

export interface BadgeCompletionSnapshot {
  buildRoomDone: boolean;
  compostDone: boolean;
  gardenDone: boolean;
  solarDone: boolean;
  bioLabDone: boolean;
  buildRoomCount?: number;
  compostCount?: number;
  gardenCount?: number;
  solarCount?: number;
  bioLabCount?: number;
}

interface UseBadgePortfolioParams {
  farmerKey: string | null;
  snapshot: BadgeCompletionSnapshot | null;
  pilotEpoch?: number;
}

interface PendingRevealState {
  badge: EarnedBadgeRecord;
  isFirstUnlock: boolean;
}

export function useBadgePortfolio({ farmerKey, snapshot, pilotEpoch = 0 }: UseBadgePortfolioParams) {
  const [badges, setBadges] = useState<BadgeMap>({});
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [pendingReveal, setPendingReveal] = useState<PendingRevealState | null>(null);
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [inspectBadgeId, setInspectBadgeId] = useState<string | null>(null);

  const badgesRef = useRef<BadgeMap>({});
  const prevSnapshotRef = useRef<BadgeCompletionSnapshot | null>(null);
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    badgesRef.current = badges;
  }, [badges]);

  // Hydrate & union-merge local + remote badges when farmerKey changes (idempotent across repeat logins)
  useEffect(() => {
    if (!farmerKey) {
      prevKeyRef.current = null;
      prevSnapshotRef.current = null;
      badgesRef.current = {};
      setBadges({});
      setHydratedKey(null);
      setPendingReveal(null);
      setPortfolioOpen(false);
      setInspectBadgeId(null);
      return;
    }

    let cancelled = false;
    prevKeyRef.current = farmerKey;
    prevSnapshotRef.current = null;
    setHydratedKey(null);

    const localMap = loadLocalBadges(farmerKey);
    badgesRef.current = localMap;
    setBadges(localMap);

    void (async () => {
      const remoteMap = await fetchRemoteBadges(farmerKey);
      if (cancelled) return;

      const merged = mergeBadgeMaps(badgesRef.current, remoteMap);
      badgesRef.current = merged;
      setBadges(merged);
      saveLocalBadges(farmerKey, merged);
      setHydratedKey(farmerKey);

      // Push any badges that were missing or ahead locally up to Firestore (idempotent tx)
      for (const badge of Object.values(merged)) {
        const remote = remoteMap[badge.badgeId];
        const needsPush =
          !remote ||
          remote.completionCount < badge.completionCount ||
          remote.lastVerifiedAtMs < badge.lastVerifiedAtMs ||
          (!remote.portfolioNote && Boolean(badge.portfolioNote));
        if (needsPush) {
          void persistRemoteBadge(farmerKey, badge);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [farmerKey, pilotEpoch]);

  const awardBadge = useCallback(
    (
      rawBadgeIdOrRoomSlug: string,
      options?: { reveal?: boolean; isReplay?: boolean; roomSlug?: string; minCount?: number }
    ): EarnedBadgeRecord | null => {
      if (!farmerKey) return null;
      const resolvedId = rawBadgeIdOrRoomSlug.startsWith('badge_')
        ? normalizeBadgeId(rawBadgeIdOrRoomSlug)
        : getBadgeIdForRoom(rawBadgeIdOrRoomSlug);
      const def = getBadgeDefinition(resolvedId, options?.roomSlug);
      const now = Date.now();
      const existing = badgesRef.current[def.badgeId];
      const isFirstUnlock = !existing;

      const nextCount = existing
        ? options?.isReplay
          ? Math.max(existing.completionCount + 1, options?.minCount ?? 1)
          : Math.max(existing.completionCount, options?.minCount ?? existing.completionCount)
        : Math.max(1, options?.minCount ?? 1);

      const candidate: EarnedBadgeRecord = existing
        ? mergeBadgeRecord(existing, {
            ...existing,
            lastVerifiedAtMs: now,
            completionCount: nextCount,
          })
        : {
            badgeId: def.badgeId,
            roomSlug: def.roomSlug,
            title: def.title,
            firstEarnedAtMs: now,
            lastVerifiedAtMs: now,
            completionCount: nextCount,
            portfolioNote: '',
          };

      const changed =
        !existing ||
        existing.completionCount !== candidate.completionCount ||
        existing.lastVerifiedAtMs !== candidate.lastVerifiedAtMs;

      if (changed) {
        const nextMap: BadgeMap = {
          ...badgesRef.current,
          [def.badgeId]: candidate,
        };
        badgesRef.current = nextMap;
        setBadges(nextMap);
        saveLocalBadges(farmerKey, nextMap);
        void persistRemoteBadge(farmerKey, candidate);
      }

      if (options?.reveal && (isFirstUnlock || options?.isReplay)) {
        setPendingReveal({ badge: candidate, isFirstUnlock });
      }

      return candidate;
    },
    [farmerKey]
  );

  // Passive room-completion watcher: silently backfills on login hydrate, reveals on live completion
  useEffect(() => {
    if (!farmerKey || !snapshot || hydratedKey !== farmerKey) return;

    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = snapshot;

    const entries: Array<{
      roomSlug: string;
      badgeId: string;
      done: boolean;
      prevDone: boolean;
      count: number;
      prevCount: number;
    }> = [
      {
        roomSlug: 'kitchen',
        badgeId: 'badge_build_room',
        done: snapshot.buildRoomDone,
        prevDone: prev?.buildRoomDone ?? false,
        count: snapshot.buildRoomCount ?? (snapshot.buildRoomDone ? 1 : 0),
        prevCount: prev?.buildRoomCount ?? (prev?.buildRoomDone ? 1 : 0),
      },
      {
        roomSlug: 'compost',
        badgeId: 'badge_compost',
        done: snapshot.compostDone,
        prevDone: prev?.compostDone ?? false,
        count: snapshot.compostCount ?? (snapshot.compostDone ? 1 : 0),
        prevCount: prev?.compostCount ?? (prev?.compostDone ? 1 : 0),
      },
      {
        roomSlug: 'garden',
        badgeId: 'badge_garden',
        done: snapshot.gardenDone,
        prevDone: prev?.gardenDone ?? false,
        count: snapshot.gardenCount ?? (snapshot.gardenDone ? 1 : 0),
        prevCount: prev?.gardenCount ?? (prev?.gardenDone ? 1 : 0),
      },
      {
        roomSlug: 'solar',
        badgeId: 'badge_solar',
        done: snapshot.solarDone,
        prevDone: prev?.solarDone ?? false,
        count: snapshot.solarCount ?? (snapshot.solarDone ? 1 : 0),
        prevCount: prev?.solarCount ?? (prev?.solarDone ? 1 : 0),
      },
      {
        roomSlug: 'biolab',
        badgeId: 'badge_diy_bio_lab',
        done: snapshot.bioLabDone,
        prevDone: prev?.bioLabDone ?? false,
        count: snapshot.bioLabCount ?? (snapshot.bioLabDone ? 1 : 0),
        prevCount: prev?.bioLabCount ?? (prev?.bioLabDone ? 1 : 0),
      },
    ];

    // First pass after login hydration: silently backfill any completed rooms missing from storage
    if (!prev) {
      for (const item of entries) {
        if (item.done && !badgesRef.current[item.badgeId]) {
          awardBadge(item.badgeId, {
            reveal: false,
            roomSlug: item.roomSlug,
            minCount: Math.max(1, item.count),
          });
        }
      }
      return;
    }

    // Active session pass: reveal newly unlocked badges or record idempotent replays
    let revealQueued = false;
    for (const item of entries) {
      const newlyCompleted = item.done && !item.prevDone;
      const replayed = item.done && item.count > item.prevCount;
      if (!newlyCompleted && !replayed) continue;

      const alreadyOwned = Boolean(badgesRef.current[item.badgeId]);
      const shouldReveal = !revealQueued && !alreadyOwned;
      awardBadge(item.badgeId, {
        reveal: shouldReveal,
        isReplay: alreadyOwned && (replayed || newlyCompleted),
        roomSlug: item.roomSlug,
        minCount: Math.max(1, item.count),
      });
      if (shouldReveal) {
        revealQueued = true;
      }
    }
  }, [farmerKey, hydratedKey, snapshot, awardBadge]);

  const updateBadgeNote = useCallback(
    (badgeId: string, note: string) => {
      if (!farmerKey) return;
      const canonicalId = normalizeBadgeId(badgeId);
      const existing = badgesRef.current[canonicalId];
      if (!existing) return;

      const cleanNote = note.slice(0, 500);
      const updated: EarnedBadgeRecord = {
        ...existing,
        portfolioNote: cleanNote,
        lastVerifiedAtMs: Math.max(existing.lastVerifiedAtMs, Date.now()),
      };
      const nextMap: BadgeMap = {
        ...badgesRef.current,
        [canonicalId]: updated,
      };
      badgesRef.current = nextMap;
      setBadges(nextMap);
      saveLocalBadges(farmerKey, nextMap);
      void persistRemoteBadge(farmerKey, updated, { overwriteNote: true });
    },
    [farmerKey]
  );

  const earnedBadgesList = useMemo(() => {
    const coreIds = new Set(CORE_BADGE_DEFINITIONS.map((d) => d.badgeId));
    const list: EarnedBadgeRecord[] = [];
    for (const def of CORE_BADGE_DEFINITIONS) {
      if (badges[def.badgeId]) list.push(badges[def.badgeId]);
    }
    for (const [id, rec] of Object.entries(badges)) {
      if (!coreIds.has(id)) list.push(rec);
    }
    return list;
  }, [badges]);

  const dismissReveal = useCallback(() => {
    setPendingReveal(null);
  }, []);

  const viewRevealedInProfile = useCallback(() => {
    const targetId = pendingReveal?.badge.badgeId ?? null;
    setPendingReveal(null);
    setPortfolioOpen(true);
    setInspectBadgeId(targetId);
  }, [pendingReveal]);

  const openPortfolio = useCallback((badgeId?: string | null) => {
    setPortfolioOpen(true);
    setInspectBadgeId(badgeId ?? null);
  }, []);

  const closePortfolio = useCallback(() => {
    setPortfolioOpen(false);
    setInspectBadgeId(null);
  }, []);

  return {
    badges,
    earnedBadgesList,
    earnedCount: earnedBadgesList.length,
    totalCoreCount: CORE_BADGE_DEFINITIONS.length,
    pendingReveal,
    portfolioOpen,
    inspectBadgeId,
    setInspectBadgeId,
    awardBadge,
    updateBadgeNote,
    dismissReveal,
    viewRevealedInProfile,
    openPortfolio,
    closePortfolio,
  };
}
