export interface PilotResetState {
  pilotEpoch: number;
  pilotResetAtMs: number;
  pilotResetTimestampMs: number;
}

const CLIENT_PILOT_EPOCH_KEY = 'gamex_elnino_pilot_epoch_v1';

const PLAYER_LOCAL_KEY_PREFIXES = [
  'emberward_badges_v1_',
  'gxa_vertical_racks_',
  'gxa_biolab_v1_',
  'gxa_kitchen_build_opt_',
];

const ACTIVE_SESSION_STORAGE_KEY = 'gamex_elnino_active_session_v1';

let currentState: PilotResetState = {
  pilotEpoch: 0,
  pilotResetAtMs: 0,
  pilotResetTimestampMs: 0,
};

const listeners = new Set<(state: PilotResetState) => void>();

export function timestampToMillis(val: unknown): number | null {
  if (!val) return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: () => number }).toMillis === 'function'
  ) {
    try {
      const ms = (val as { toMillis: () => number }).toMillis();
      return typeof ms === 'number' && Number.isFinite(ms) ? ms : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function getPilotResetState(): PilotResetState {
  return currentState;
}

export function setPilotResetState(next: PilotResetState): void {
  const safeEpoch =
    typeof next.pilotEpoch === 'number' && Number.isFinite(next.pilotEpoch)
      ? Math.max(0, Math.round(next.pilotEpoch))
      : 0;
  const safeResetAtMs =
    typeof next.pilotResetAtMs === 'number' && Number.isFinite(next.pilotResetAtMs)
      ? Math.max(0, Math.round(next.pilotResetAtMs))
      : 0;
  const safeServerMs =
    typeof next.pilotResetTimestampMs === 'number' && Number.isFinite(next.pilotResetTimestampMs)
      ? Math.max(0, Math.round(next.pilotResetTimestampMs))
      : 0;

  const changed =
    currentState.pilotEpoch !== safeEpoch ||
    currentState.pilotResetAtMs !== safeResetAtMs ||
    currentState.pilotResetTimestampMs !== safeServerMs;

  currentState = {
    pilotEpoch: safeEpoch,
    pilotResetAtMs: safeResetAtMs,
    pilotResetTimestampMs: safeServerMs,
  };

  if (changed) {
    for (const cb of listeners) {
      try {
        cb(currentState);
      } catch {
        // isolate listener errors
      }
    }
  }
}

export function subscribePilotResetChange(cb: (state: PilotResetState) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Returns the authoritative reset cutoff in ms.
 * Prefers Firestore's server timestamp (`pilotResetTimestampMs`) so comparisons
 * against `doc.updatedAt` use the exact same server clock across all devices.
 */
export function getActivePilotResetCutoffMs(overrideCutoffMs?: number): number {
  if (typeof overrideCutoffMs === 'number' && Number.isFinite(overrideCutoffMs) && overrideCutoffMs > 0) {
    return overrideCutoffMs;
  }
  if (currentState.pilotResetTimestampMs > 0) {
    return currentState.pilotResetTimestampMs;
  }
  return currentState.pilotResetAtMs > 0 ? currentState.pilotResetAtMs : 0;
}

export function isPreResetMs(
  timestampMs: number | null | undefined,
  overrideCutoffMs?: number
): boolean {
  const cutoff = getActivePilotResetCutoffMs(overrideCutoffMs);
  if (cutoff <= 0) return false;
  if (timestampMs == null || !Number.isFinite(timestampMs)) return true;
  return timestampMs < cutoff;
}

export function isFirestoreDocPreReset(
  data: Record<string, unknown> | undefined | null,
  overrideCutoffMs?: number,
  timestampField: 'updatedAt' | 'createdAt' | 'harvestedAt' | 'soldAt' = 'updatedAt'
): boolean {
  const cutoff = getActivePilotResetCutoffMs(overrideCutoffMs);
  if (cutoff <= 0) return false;
  if (!data) return true;
  const serverMs = timestampToMillis(data[timestampField]);
  if (serverMs == null) return true;
  return serverMs < cutoff;
}

export function getStoredClientPilotEpoch(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(CLIENT_PILOT_EPOCH_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setStoredClientPilotEpoch(epoch: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLIENT_PILOT_EPOCH_KEY, String(Math.max(0, Math.round(epoch))));
  } catch {
    // ignore storage errors
  }
}

/**
 * Clears all player-scoped local browser data (badges, Bio Lab, vertical racks,
 * kitchen build option, and optionally the active player session) without
 * touching PWA notification prefs, device settings, or an active Admin session.
 */
export function clearAllPlayerLocalStorage(options?: { preserveAdminSession?: boolean }): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (PLAYER_LOCAL_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }

  if (!options?.preserveAdminSession) {
    try {
      window.sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
