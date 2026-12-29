import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  db,
  logFirestoreListenerError,
  OperationType,
} from '../firebase/firebaseClient';
import {
  isFirestoreDocPreReset,
  isPreResetMs,
} from '../firebase/pilotReset';
import {
  getBadgeDefinition,
  normalizeBadgeId,
  type BadgeMap,
  type EarnedBadgeRecord,
} from './badgeConfig';

const STORAGE_PREFIX = 'emberward_badges_v1_';
const VALID_FARMER_KEY_RE = /^[a-f0-9]{64}$/;
const VALID_BADGE_ID_RE = /^badge_[a-z0-9_]{2,56}$/;

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function sanitizeNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.slice(0, 500);
}

function sanitizePositiveInt(raw: unknown, fallback = 1): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(1, Math.min(100000, Math.round(raw)));
}

function sanitizeTimestampMs(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return fallback;
  return Math.round(raw);
}

function sanitizeBadgeRecord(raw: unknown, fallbackBadgeId?: string): EarnedBadgeRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rawId = typeof r.badgeId === 'string' && r.badgeId.trim() ? r.badgeId : fallbackBadgeId;
  if (!rawId) return null;

  const badgeId = normalizeBadgeId(rawId);
  if (!VALID_BADGE_ID_RE.test(badgeId)) return null;

  const def = getBadgeDefinition(badgeId, typeof r.roomSlug === 'string' ? r.roomSlug : undefined);
  const now = Date.now();
  const firstEarnedAtMs = sanitizeTimestampMs(r.firstEarnedAtMs, now);
  const lastVerifiedAtMs = Math.max(
    firstEarnedAtMs,
    sanitizeTimestampMs(r.lastVerifiedAtMs, firstEarnedAtMs)
  );

  return {
    badgeId,
    roomSlug:
      typeof r.roomSlug === 'string' && r.roomSlug.trim()
        ? r.roomSlug.trim().toLowerCase().slice(0, 40)
        : def.roomSlug,
    title:
      typeof r.title === 'string' && r.title.trim()
        ? r.title.trim().slice(0, 60)
        : def.title,
    firstEarnedAtMs,
    lastVerifiedAtMs,
    completionCount: sanitizePositiveInt(r.completionCount, 1),
    portfolioNote: sanitizeNote(r.portfolioNote),
  };
}

/**
 * Safely merges two badge records idempotently:
 * - Preserves the earliest `firstEarnedAtMs`.
 * - Advances `lastVerifiedAtMs`.
 * - Keeps the highest `completionCount`.
 * - Retains non-empty portfolio notes without wiping them.
 */
export function mergeBadgeRecord(
  existing: EarnedBadgeRecord | undefined,
  incoming: EarnedBadgeRecord
): EarnedBadgeRecord {
  if (!existing) return incoming;
  const firstEarnedAtMs = Math.min(existing.firstEarnedAtMs, incoming.firstEarnedAtMs);
  const lastVerifiedAtMs = Math.max(existing.lastVerifiedAtMs, incoming.lastVerifiedAtMs);
  const completionCount = Math.max(existing.completionCount, incoming.completionCount);
  const portfolioNote =
    incoming.portfolioNote && incoming.lastVerifiedAtMs >= existing.lastVerifiedAtMs
      ? incoming.portfolioNote
      : existing.portfolioNote || incoming.portfolioNote;

  return {
    badgeId: existing.badgeId,
    roomSlug: existing.roomSlug || incoming.roomSlug,
    title: existing.title || incoming.title,
    firstEarnedAtMs,
    lastVerifiedAtMs,
    completionCount,
    portfolioNote,
  };
}

export function mergeBadgeMaps(localMap: BadgeMap, remoteMap: BadgeMap): BadgeMap {
  const merged: BadgeMap = {};
  const allKeys = new Set([...Object.keys(localMap), ...Object.keys(remoteMap)]);
  for (const rawKey of allKeys) {
    const id = normalizeBadgeId(rawKey);
    const a = localMap[rawKey];
    const b = remoteMap[rawKey];
    if (a && b) {
      merged[id] = mergeBadgeRecord(a, b);
    } else if (a) {
      merged[id] = { ...a, badgeId: id };
    } else if (b) {
      merged[id] = { ...b, badgeId: id };
    }
  }
  return merged;
}

export function loadLocalBadges(userId: string): BadgeMap {
  if (!userId || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: BadgeMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const clean = sanitizeBadgeRecord(v, k);
      if (clean && !isPreResetMs(clean.lastVerifiedAtMs)) {
        result[clean.badgeId] = mergeBadgeRecord(result[clean.badgeId], clean);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLocalBadges(userId: string, badges: BadgeMap): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(badges));
  } catch {
    // Ignore storage quota or restricted browser errors safely
  }
}

export async function fetchRemoteBadges(farmerKey: string): Promise<BadgeMap> {
  if (!VALID_FARMER_KEY_RE.test(farmerKey)) return {};
  const path = `farmers/${farmerKey}/badges`;
  try {
    const q = query(
      collection(db, 'farmers', farmerKey, 'badges'),
      where('farmerKey', '==', farmerKey),
      limit(50)
    );
    const snap = await getDocs(q);
    const map: BadgeMap = {};
    snap.forEach((docSnap) => {
      const rawData = docSnap.data() as Record<string, unknown>;
      if (isFirestoreDocPreReset(rawData, undefined, 'updatedAt')) {
        return;
      }
      const clean = sanitizeBadgeRecord(rawData, docSnap.id);
      if (clean) {
        map[clean.badgeId] = mergeBadgeRecord(map[clean.badgeId], clean);
      }
    });
    return map;
  } catch (err) {
    logFirestoreListenerError(err, OperationType.LIST, path);
    return {};
  }
}

export async function persistRemoteBadge(
  farmerKey: string,
  badge: EarnedBadgeRecord,
  options?: { overwriteNote?: boolean }
): Promise<void> {
  if (!VALID_FARMER_KEY_RE.test(farmerKey)) return;
  const canonicalId = normalizeBadgeId(badge.badgeId);
  if (!VALID_BADGE_ID_RE.test(canonicalId)) return;

  const path = `farmers/${farmerKey}/badges/${canonicalId}`;
  const ref = doc(db, 'farmers', farmerKey, 'badges', canonicalId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const d = snap.data() as Record<string, unknown>;
        if (isFirestoreDocPreReset(d, undefined, 'updatedAt')) {
          tx.update(ref, {
            roomSlug: badge.roomSlug.slice(0, 40),
            title: badge.title.slice(0, 60),
            firstEarnedAtMs: badge.firstEarnedAtMs,
            lastVerifiedAtMs: Math.max(badge.firstEarnedAtMs, badge.lastVerifiedAtMs),
            completionCount: sanitizePositiveInt(badge.completionCount, 1),
            portfolioNote: sanitizeNote(badge.portfolioNote),
            updatedAt: serverTimestamp(),
          });
          return;
        }
        const existingFirst = sanitizeTimestampMs(d.firstEarnedAtMs, badge.firstEarnedAtMs);
        const existingLast = Math.max(
          existingFirst,
          sanitizeTimestampMs(d.lastVerifiedAtMs, existingFirst)
        );
        const existingCount = sanitizePositiveInt(d.completionCount, 1);
        const existingNote = sanitizeNote(d.portfolioNote);

        const nextFirst = existingFirst; // Keep immutable on Firestore
        const nextLast = Math.max(existingLast, badge.lastVerifiedAtMs, nextFirst);
        const nextCount = Math.max(existingCount, badge.completionCount);
        const nextNote = options?.overwriteNote
          ? sanitizeNote(badge.portfolioNote)
          : existingNote || sanitizeNote(badge.portfolioNote);

        if (
          d.lastVerifiedAtMs === nextLast &&
          d.completionCount === nextCount &&
          existingNote === nextNote
        ) {
          return;
        }

        tx.update(ref, {
          lastVerifiedAtMs: nextLast,
          completionCount: nextCount,
          portfolioNote: nextNote,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      tx.set(ref, {
        farmerKey,
        badgeId: canonicalId,
        roomSlug: badge.roomSlug.slice(0, 40),
        title: badge.title.slice(0, 60),
        firstEarnedAtMs: badge.firstEarnedAtMs,
        lastVerifiedAtMs: Math.max(badge.firstEarnedAtMs, badge.lastVerifiedAtMs),
        completionCount: sanitizePositiveInt(badge.completionCount, 1),
        portfolioNote: sanitizeNote(badge.portfolioNote),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    logFirestoreListenerError(err, OperationType.WRITE, path);
  }
}
