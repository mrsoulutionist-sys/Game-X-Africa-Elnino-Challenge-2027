import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import fallbackFirebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_DOOR3_PROGRESS,
  type CompostContainerType,
  type Door3ProgressState,
  type DripBottleType,
  type MulchMaterialType,
} from '../workshop/compostData';
import {
  createEmptyTier,
  type CropId,
  type TierSaveState,
  type WeatherMode,
} from '../workshop/crops';
import type { BuildStepId } from '../workshop/steps';
import {
  calculateEcoBuilderPoints,
  sanitizeBuiltRacks,
  type BuiltRackRecord,
} from '../workshop/rackMaterials';
import {
  DEFAULT_SOLAR_PROGRESS,
  type SolarProgressState,
  type SolarStepNumber,
  type SolarWiringMode,
} from '../workshop/solarData';
import {
  createDefaultVerticalRacks,
  sanitizeVerticalRacks,
  type VerticalTowerRackSlot,
} from '../workshop/verticalRacks';
import { syncLeaderboardStudent } from './leaderboardService';
import {
  clearAllPlayerLocalStorage,
  getActivePilotResetCutoffMs,
  isFirestoreDocPreReset,
  setPilotResetState,
  timestampToMillis,
} from './pilotReset';

export type ActiveZone = 'kitchen' | 'garden' | 'compost' | 'solar';

export const SCHOOL_GRADES = [
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export type SchoolGrade = (typeof SCHOOL_GRADES)[number];

export const SUPPORTER_ROLES = [
  { id: 'parent', label: 'Parent / Guardian' },
  { id: 'sponsor', label: 'Community Sponsor' },
  { id: 'teacher', label: 'Teacher / Educator' },
  { id: 'family', label: 'Friends & Family' },
] as const;

export type SupporterRole = (typeof SUPPORTER_ROLES)[number]['id'];

export interface StudentLoginMetadata {
  schoolName: string;
  grade: SchoolGrade;
  teacherName?: string;
}

export interface ParentProfile {
  parentKey: string;
  role: SupporterRole;
  pseudonym: string;
  schoolName: string;
  schoolKey: string;
  grades: SchoolGrade[];
  walletBalanceZar?: number;
}

export interface ParentLoginPayload {
  role?: SupporterRole;
  pseudonym: string;
  passcode: string;
  schoolName: string;
  grades: SchoolGrade[];
}

export interface FarmerProfile {
  farmerKey: string;
  farmerName: string;
  activeZone: ActiveZone;
  kitchenStep: BuildStepId;
  rackSize: number;
  tiers: TierSaveState[];
  totalHarvestedCount: number;
  jojoInstalled: boolean;
  jojoLitres: number;
  jojoCapacity: number;
  shadeClothInstalled: boolean;
  windbreakInstalled: boolean;
  stormBraceInstalled: boolean;
  weatherMode: WeatherMode;
  litresSaved: number;
  foodServings: number;
  door3: Door3ProgressState;
  compostYieldsSinceRefresh: number;
  compostCycleCount: number;
  bestCompetitionMs?: number | null;
  builtRacks: BuiltRackRecord[];
  ecoBuilderPoints: number;
  verticalRacks: VerticalTowerRackSlot[];
  solar: SolarProgressState;
  role?: 'student';
  schoolName?: string;
  schoolKey?: string;
  grade?: SchoolGrade;
  teacherName?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

const envMeta = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

const firebaseConfig = {
  apiKey: envMeta.VITE_FIREBASE_API_KEY || fallbackFirebaseConfig.apiKey,
  authDomain: envMeta.VITE_FIREBASE_AUTH_DOMAIN || fallbackFirebaseConfig.authDomain,
  projectId: envMeta.VITE_FIREBASE_PROJECT_ID || fallbackFirebaseConfig.projectId,
  storageBucket: envMeta.VITE_FIREBASE_STORAGE_BUCKET || fallbackFirebaseConfig.storageBucket,
  messagingSenderId:
    envMeta.VITE_FIREBASE_MESSAGING_SENDER_ID || fallbackFirebaseConfig.messagingSenderId,
  appId: envMeta.VITE_FIREBASE_APP_ID || fallbackFirebaseConfig.appId,
  firestoreDatabaseId:
    envMeta.VITE_FIREBASE_DATABASE_ID || fallbackFirebaseConfig.firestoreDatabaseId,
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

let activeFarmerKeyForErrors: string | null = null;
const farmersNeedingCreatedAtBackfill = new Set<string>();
const usersNeedingCreatedAtBackfill = new Set<string>();
const parentsNeedingCreatedAtBackfill = new Set<string>();

function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const currentUser = auth.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: activeFarmerKeyForErrors ?? currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function logFirestoreListenerError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.warn('Firestore Listener Warning: ', JSON.stringify(errInfo));
}

export function formatAuthErrorMessage(error: unknown, fallback: string): string {
  const code = (error as { code?: string } | null)?.code ?? '';
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In or click Forgot Password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Incorrect email or password. Use "Forgot Password?" to receive a reset link via email.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a minute and try again.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return 'Email & Password sign-in is not enabled in Firebase Console yet (Authentication -> Sign-in method -> Email/Password). Use Name + Passcode below or ask your admin to enable it.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This website domain is not yet added under Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Unable to reach the authentication server right now. Check your internet connection and try again.';
  }

  const raw = error instanceof Error ? error.message : String(error ?? '');
  let inner = raw;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        inner = parsed.error;
      }
    } catch {
      // keep raw
    }
  }
  const lower = inner.toLowerCase();
  if (
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('unavailable') ||
    lower.includes('failed to get document')
  ) {
    return 'Unable to reach the farm server right now. Check your internet connection and try again.';
  }
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Account verification was blocked by server security rules. Double-check your details, or refresh and try again.';
  }
  if (inner && !inner.trim().startsWith('{')) {
    return inner;
  }
  return fallback;
}

export type ActiveSessionDescriptor =
  | { role: 'student'; key: string }
  | { role: 'parent'; key: string }
  | { role: 'admin'; key: string };

const ACTIVE_SESSION_STORAGE_KEY = 'gamex_elnino_active_session_v1';

export function saveActiveSession(session: ActiveSessionDescriptor): void {
  if (typeof window === 'undefined') return;
  if (!/^[a-f0-9]{64}$/.test(session.key)) return;
  const serialized = JSON.stringify(session);
  try {
    window.sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore quota/private mode errors
  }
  try {
    window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore quota/private mode errors
  }
}

export function loadActiveSession(): ActiveSessionDescriptor | null {
  if (typeof window === 'undefined') return null;
  const tryParse = (raw: string | null): ActiveSessionDescriptor | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<ActiveSessionDescriptor>;
      if (
        (parsed.role === 'student' || parsed.role === 'parent' || parsed.role === 'admin') &&
        typeof parsed.key === 'string' &&
        /^[a-f0-9]{64}$/.test(parsed.key)
      ) {
        return { role: parsed.role, key: parsed.key };
      }
    } catch {
      // ignore invalid JSON
    }
    return null;
  };
  try {
    const fromSession = tryParse(window.sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY));
    if (fromSession) return fromSession;
  } catch {
    // ignore
  }
  try {
    return tryParse(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearActiveSession(): void {
  if (typeof window === 'undefined') return;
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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

function fallbackSha256Hex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (c * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (c ^ 0x5a), 0x27d4eb2f) >>> 0;
  }
  const seg = (n: number) => n.toString(16).padStart(8, '0');
  return (seg(h1) + seg(h2) + seg(h3) + seg(h4)).repeat(2);
}

async function sha256Material(material: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(material);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fallbackSha256Hex(material);
}

export async function deriveFarmerKey(farmerName: string, passcode: string): Promise<string> {
  const normalizedName = farmerName.trim().toLowerCase();
  return sha256Material(`gamex-elnino-farmer:${normalizedName}\0${passcode}`);
}

export async function deriveParentKey(pseudonym: string, passcode: string): Promise<string> {
  const normalizedName = pseudonym.trim().toLowerCase();
  return sha256Material(`gamex-elnino-parent:${normalizedName}\0${passcode}`);
}

export async function deriveAdminKey(adminName: string, passcode: string): Promise<string> {
  const normalizedName = adminName.trim().toLowerCase();
  return sha256Material(`gamex-elnino-admin:${normalizedName}\0${passcode}`);
}

export async function deriveAuthAccountKey(firebaseUid: string): Promise<string> {
  return sha256Material(`gamex-elnino-auth-uid:${firebaseUid.trim()}`);
}

export async function signOutFirebaseAuth(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // ignore sign-out errors
  }
}

export async function sendEmailPasswordReset(rawEmail: string): Promise<void> {
  const cleanEmail = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export function normalizeSchoolKey(schoolName: string): string {
  return schoolName.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 100);
}

const VALID_KITCHEN_STEPS: Set<BuildStepId> = new Set([
  'GET_SAW',
  'CUT_AND_ASSEMBLE_PVC',
  'FIT_END_CAPS',
  'GET_DRILL',
  'DRILL_PORTS',
  'INSERT_NET_CUPS',
  'GET_WICKS',
  'THREAD_WICKS_AND_PLANT',
  'FILL_AT_SINK',
  'POUR_AND_GROW',
  'COMPLETE',
]);

const VALID_WEATHER_MODES: Set<WeatherMode> = new Set([
  'normal',
  'rain_storm',
  'windy',
  'elnino_watch',
  'heatwave',
]);
const VALID_DRIP_BOTTLES: Set<DripBottleType> = new Set([
  'clear_soda',
  'green_sparkling',
  'clear_water',
]);
const VALID_COMPOST_CONTAINERS: Set<CompostContainerType> = new Set(['bucket', 'crate', 'pallet']);
const VALID_MULCH_MATERIALS: Set<MulchMaterialType> = new Set(['cardboard', 'newspaper']);

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeDoor3(data: Record<string, unknown>): Door3ProgressState {
  const rawBottle = data.door3DripBottleType;
  const dripBottleType =
    typeof rawBottle === 'string' && VALID_DRIP_BOTTLES.has(rawBottle as DripBottleType)
      ? (rawBottle as DripBottleType)
      : null;

  const rawContainer = data.door3CompostContainer;
  const compostContainer =
    typeof rawContainer === 'string' && VALID_COMPOST_CONTAINERS.has(rawContainer as CompostContainerType)
      ? (rawContainer as CompostContainerType)
      : null;

  const rawMulch = data.door3MulchMaterial;
  const mulchMaterial =
    typeof rawMulch === 'string' && VALID_MULCH_MATERIALS.has(rawMulch as MulchMaterialType)
      ? (rawMulch as MulchMaterialType)
      : null;

  return {
    dripBottleType,
    dripStep: clampInt(data.door3DripStep, 0, 4, 0),
    compostContainer,
    compostStep: clampInt(data.door3CompostStep, 0, 6, 0),
    compostRejectTested: clampInt(data.door3CompostRejectTested, 0, 4, 0),
    mulchMaterial,
    mulchStep: clampInt(data.door3MulchStep, 0, 4, 0),
  };
}

function serializeDoor3(door3: Door3ProgressState) {
  return {
    door3DripBottleType:
      door3.dripBottleType && VALID_DRIP_BOTTLES.has(door3.dripBottleType)
        ? door3.dripBottleType
        : null,
    door3DripStep: clampInt(door3.dripStep, 0, 4, 0),
    door3CompostContainer:
      door3.compostContainer && VALID_COMPOST_CONTAINERS.has(door3.compostContainer)
        ? door3.compostContainer
        : null,
    door3CompostStep: clampInt(door3.compostStep, 0, 6, 0),
    door3CompostRejectTested: clampInt(door3.compostRejectTested, 0, 4, 0),
    door3MulchMaterial:
      door3.mulchMaterial && VALID_MULCH_MATERIALS.has(door3.mulchMaterial)
        ? door3.mulchMaterial
        : null,
    door3MulchStep: clampInt(door3.mulchStep, 0, 4, 0),
  };
}

function sanitizeSolar(data: Record<string, unknown>): SolarProgressState {
  const wiringMode: SolarWiringMode = data.solarWiringMode === 'parallel' ? 'parallel' : 'series';
  return {
    step: clampInt(data.solarStep, 1, 5, 1) as SolarStepNumber,
    framePartsDone: clampInt(data.solarFrameParts, 0, 4, 0),
    panelPartsDone: clampInt(data.solarPanelParts, 0, 3, 0),
    wiringMode,
    wiredStage: clampInt(data.solarWiredStage, 0, 4, 0),
    tiltDeg: clampInt(data.solarTiltDeg, 0, 75, DEFAULT_SOLAR_PROGRESS.tiltDeg),
    azimuthDeg: clampInt(data.solarAzimuthDeg, -90, 90, DEFAULT_SOLAR_PROGRESS.azimuthDeg),
    dustLevel: clampInt(data.solarDustLevel, 0, 100, 0),
    yieldsSinceClean: clampInt(data.yieldsSinceSolarClean, 0, 50, 0),
    cleanCount: clampInt(data.solarCleanCount, 0, 10000, 0),
  };
}

function hasNonDefaultSolar(solar: SolarProgressState): boolean {
  return (
    solar.step !== DEFAULT_SOLAR_PROGRESS.step ||
    solar.framePartsDone !== DEFAULT_SOLAR_PROGRESS.framePartsDone ||
    solar.panelPartsDone !== DEFAULT_SOLAR_PROGRESS.panelPartsDone ||
    solar.wiringMode !== DEFAULT_SOLAR_PROGRESS.wiringMode ||
    solar.wiredStage !== DEFAULT_SOLAR_PROGRESS.wiredStage ||
    solar.tiltDeg !== DEFAULT_SOLAR_PROGRESS.tiltDeg ||
    solar.azimuthDeg !== DEFAULT_SOLAR_PROGRESS.azimuthDeg ||
    solar.dustLevel !== DEFAULT_SOLAR_PROGRESS.dustLevel ||
    solar.yieldsSinceClean !== DEFAULT_SOLAR_PROGRESS.yieldsSinceClean ||
    solar.cleanCount !== DEFAULT_SOLAR_PROGRESS.cleanCount
  );
}

function serializeSolar(solar: SolarProgressState) {
  return {
    solarStep: clampInt(solar.step, 1, 5, 1),
    solarFrameParts: clampInt(solar.framePartsDone, 0, 4, 0),
    solarPanelParts: clampInt(solar.panelPartsDone, 0, 3, 0),
    solarWiringMode: solar.wiringMode === 'parallel' ? 'parallel' : 'series',
    solarWiredStage: clampInt(solar.wiredStage, 0, 4, 0),
    solarTiltDeg: clampInt(solar.tiltDeg, 0, 75, DEFAULT_SOLAR_PROGRESS.tiltDeg),
    solarAzimuthDeg: clampInt(solar.azimuthDeg, -90, 90, DEFAULT_SOLAR_PROGRESS.azimuthDeg),
    solarDustLevel: clampInt(solar.dustLevel, 0, 100, 0),
    yieldsSinceSolarClean: clampInt(solar.yieldsSinceClean, 0, 50, 0),
    solarCleanCount: clampInt(solar.cleanCount, 0, 10000, 0),
  };
}

function sanitizeTiers(rawTiers: unknown, rackSize: number): TierSaveState[] {
  const clampedSize = Math.max(1, Math.min(6, Math.round(rackSize || 2)));
  const arr = Array.isArray(rawTiers) ? rawTiers : [];
  const result: TierSaveState[] = [];
  for (let i = 0; i < clampedSize; i++) {
    const src = arr[i] as Partial<TierSaveState> | undefined;
    result.push({
      tierIndex: i,
      pipeInstalled: Boolean(src?.pipeInstalled),
      cropId: typeof src?.cropId === 'string' ? (src.cropId as CropId) : null,
      plantedAtMs:
        typeof src?.plantedAtMs === 'number' && Number.isFinite(src.plantedAtMs)
          ? Math.round(src.plantedAtMs)
          : null,
      wateredAtMs:
        typeof src?.wateredAtMs === 'number' && Number.isFinite(src.wateredAtMs)
          ? Math.round(src.wateredAtMs)
          : null,
      waterDurationHours:
        typeof src?.waterDurationHours === 'number' &&
        Number.isFinite(src.waterDurationHours) &&
        src.waterDurationHours > 0
          ? src.waterDurationHours
          : 84,
      harvested: Boolean(src?.harvested),
    });
  }
  return result;
}

const VALID_SCHOOL_GRADES: Set<SchoolGrade> = new Set(SCHOOL_GRADES);
const VALID_SUPPORTER_ROLES: Set<SupporterRole> = new Set([
  'parent',
  'sponsor',
  'teacher',
  'family',
]);

async function fetchLatestPilotResetCutoffMs(): Promise<number> {
  try {
    const snap = await getDoc(doc(db, 'system_config', 'global'));
    if (snap.exists()) {
      const d = snap.data() as Record<string, unknown>;
      const pilotEpoch =
        typeof d.pilotEpoch === 'number' && Number.isFinite(d.pilotEpoch)
          ? Math.max(0, Math.round(d.pilotEpoch))
          : 0;
      const pilotResetAtMs =
        typeof d.pilotResetAtMs === 'number' && Number.isFinite(d.pilotResetAtMs)
          ? Math.max(0, Math.round(d.pilotResetAtMs))
          : 0;
      const pilotResetTimestampMs = timestampToMillis(d.pilotResetTimestamp) ?? 0;
      setPilotResetState({ pilotEpoch, pilotResetAtMs, pilotResetTimestampMs });
      return getActivePilotResetCutoffMs();
    }
  } catch {
    // fallback to in-memory pilot reset cutoff
  }
  return getActivePilotResetCutoffMs();
}

function clearSinglePlayerLocalCaches(playerKey: string): void {
  if (typeof window === 'undefined') return;
  const prefixes = [
    'emberward_badges_v1_',
    'gxa_vertical_racks_',
    'gxa_biolab_v1_',
    'gxa_kitchen_build_opt_',
  ];
  for (const prefix of prefixes) {
    try {
      window.localStorage.removeItem(`${prefix}${playerKey}`);
    } catch {
      // ignore storage errors
    }
  }
}

function buildFreshFarmerProfile(
  farmerKey: string,
  farmerName: string,
  meta?: {
    schoolName?: string;
    schoolKey?: string;
    grade?: SchoolGrade;
    teacherName?: string;
  }
): FarmerProfile {
  const initialRackSize = 2;
  return {
    farmerKey,
    farmerName,
    activeZone: 'kitchen',
    kitchenStep: 'GET_SAW',
    rackSize: initialRackSize,
    tiers: sanitizeTiers([], initialRackSize),
    totalHarvestedCount: 0,
    jojoInstalled: false,
    jojoLitres: 18,
    jojoCapacity: 60,
    shadeClothInstalled: false,
    windbreakInstalled: false,
    stormBraceInstalled: false,
    weatherMode: 'normal',
    litresSaved: 0,
    foodServings: 0,
    door3: { ...DEFAULT_DOOR3_PROGRESS },
    compostYieldsSinceRefresh: 0,
    compostCycleCount: 0,
    bestCompetitionMs: null,
    builtRacks: [],
    ecoBuilderPoints: 0,
    verticalRacks: createDefaultVerticalRacks(farmerName),
    solar: { ...DEFAULT_SOLAR_PROGRESS },
    role: 'student',
    ...(meta?.schoolName ? { schoolName: meta.schoolName } : {}),
    ...(meta?.schoolKey ? { schoolKey: meta.schoolKey } : {}),
    ...(meta?.grade ? { grade: meta.grade } : {}),
    ...(meta?.teacherName ? { teacherName: meta.teacherName } : {}),
  };
}

async function syncUnifiedUserAccount(params: {
  uid: string;
  name: string;
  role: 'student' | SupporterRole;
  schoolId: string;
  schoolName: string;
  grade: string;
  grades?: SchoolGrade[];
  initialWalletBalanceZar?: number;
  initialAdoptedPets?: unknown[];
  resetCutoffMs?: number;
}): Promise<{ walletBalanceZar: number }> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const safeName = params.name.trim().slice(0, 40) || 'Farmer';
  const safeSchoolName = params.schoolName.trim().slice(0, 100);
  const safeSchoolId = params.schoolId.trim().slice(0, 100);
  const safeGrade = params.grade.trim().slice(0, 120) || 'Grade 4';

  if (snap.exists()) {
    const existing = snap.data() as Record<string, unknown>;
    const docPreReset = isFirestoreDocPreReset(existing, params.resetCutoffMs, 'updatedAt');
    if (!existing.createdAt) {
      usersNeedingCreatedAtBackfill.add(params.uid);
    }

    if (docPreReset) {
      const resetWallet = 0;
      const resetPayload: Record<string, unknown> = {
        name: safeName,
        role: params.role,
        schoolId: safeSchoolId,
        schoolName: safeSchoolName,
        grade: safeGrade,
        walletBalanceZar: resetWallet,
        adoptedPets: [],
        ownedPetIds: [],
        updatedAt: serverTimestamp(),
      };
      if (params.grades && params.grades.length > 0) {
        resetPayload.grades = params.grades;
      }
      if (!existing.createdAt || usersNeedingCreatedAtBackfill.has(params.uid)) {
        resetPayload.createdAt = serverTimestamp();
      }
      try {
        await updateDoc(ref, resetPayload);
        usersNeedingCreatedAtBackfill.delete(params.uid);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      return { walletBalanceZar: resetWallet };
    }

    const existingWallet =
      typeof existing.walletBalanceZar === 'number' && Number.isFinite(existing.walletBalanceZar)
        ? Math.max(0, existing.walletBalanceZar)
        : 0;
    const resolvedWallet = Math.max(existingWallet, params.initialWalletBalanceZar ?? 0);

    const updatePayload: Record<string, unknown> = {
      name: safeName,
      role: params.role,
      schoolId: safeSchoolId,
      schoolName: safeSchoolName,
      grade: safeGrade,
      updatedAt: serverTimestamp(),
    };
    if (!existing.createdAt || usersNeedingCreatedAtBackfill.has(params.uid)) {
      updatePayload.createdAt = serverTimestamp();
    }
    if (params.grades && params.grades.length > 0) {
      updatePayload.grades = params.grades;
    }
    if (resolvedWallet !== existingWallet) {
      updatePayload.walletBalanceZar = resolvedWallet;
    }
    if (
      Array.isArray(params.initialAdoptedPets) &&
      params.initialAdoptedPets.length > 0 &&
      (!Array.isArray(existing.adoptedPets) || existing.adoptedPets.length === 0)
    ) {
      updatePayload.adoptedPets = params.initialAdoptedPets;
      updatePayload.ownedPetIds = params.initialAdoptedPets
        .map((p) => (p && typeof p === 'object' ? (p as { id?: string }).id : null))
        .filter((id): id is string => typeof id === 'string');
    }

    try {
      await updateDoc(ref, updatePayload);
      usersNeedingCreatedAtBackfill.delete(params.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    return { walletBalanceZar: resolvedWallet };
  }

  const walletBalanceZar = Math.max(0, params.initialWalletBalanceZar ?? 0);
  const freshDoc: Record<string, unknown> = {
    uid: params.uid,
    name: safeName,
    role: params.role,
    schoolId: safeSchoolId,
    schoolName: safeSchoolName,
    grade: safeGrade,
    walletBalanceZar,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.grades && params.grades.length > 0) {
    freshDoc.grades = params.grades;
  }
  if (Array.isArray(params.initialAdoptedPets) && params.initialAdoptedPets.length > 0) {
    freshDoc.adoptedPets = params.initialAdoptedPets;
    freshDoc.ownedPetIds = params.initialAdoptedPets
      .map((p) => (p && typeof p === 'object' ? (p as { id?: string }).id : null))
      .filter((id): id is string => typeof id === 'string');
  } else {
    freshDoc.adoptedPets = [];
    freshDoc.ownedPetIds = [];
  }

  try {
    await setDoc(ref, freshDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return { walletBalanceZar };
}

function hydrateFarmerProfileFromDoc(
  farmerKey: string,
  fallbackName: string,
  data: Record<string, unknown>
): FarmerProfile {
  if (!data.createdAt) {
    farmersNeedingCreatedAtBackfill.add(farmerKey);
  }
  const rackSize =
    typeof data.rackSize === 'number' ? Math.max(1, Math.min(6, Math.round(data.rackSize))) : 2;
  const rawStep = String(data.kitchenStep || 'GET_SAW') as BuildStepId;
  const kitchenStep: BuildStepId = VALID_KITCHEN_STEPS.has(rawStep) ? rawStep : 'GET_SAW';
  const activeZone: ActiveZone =
    data.activeZone === 'garden'
      ? 'garden'
      : data.activeZone === 'compost'
        ? 'compost'
        : data.activeZone === 'solar'
          ? 'solar'
          : 'kitchen';
  const rawWeather = String(data.weatherMode || 'normal') as WeatherMode;
  const weatherMode: WeatherMode = VALID_WEATHER_MODES.has(rawWeather) ? rawWeather : 'normal';
  const jojoCapacity =
    typeof data.jojoCapacity === 'number'
      ? Math.max(20, Math.min(500, data.jojoCapacity))
      : 60;
  const jojoLitres =
    typeof data.jojoLitres === 'number'
      ? Math.max(0, Math.min(jojoCapacity, data.jojoLitres))
      : 18;

  const resolvedSchoolName =
    typeof data.schoolName === 'string' && data.schoolName.trim() ? data.schoolName.trim() : undefined;
  const resolvedSchoolKey =
    typeof data.schoolKey === 'string' && data.schoolKey.trim()
      ? data.schoolKey.trim()
      : resolvedSchoolName
        ? normalizeSchoolKey(resolvedSchoolName)
        : undefined;
  const resolvedGrade =
    typeof data.grade === 'string' && VALID_SCHOOL_GRADES.has(data.grade as SchoolGrade)
      ? (data.grade as SchoolGrade)
      : undefined;
  const resolvedTeacher =
    typeof data.teacherName === 'string' && data.teacherName.trim()
      ? data.teacherName.trim()
      : undefined;

  const resolvedFarmerName = String(data.farmerName || fallbackName).slice(0, 40) || 'Farmer';
  const sanitizedTiers = sanitizeTiers(data.tiers, rackSize);
  const sanitizedBuiltRacks = sanitizeBuiltRacks(
    data.builtRacks,
    sanitizedTiers,
    rackSize,
    resolvedFarmerName
  );
  const resolvedEcoPoints = calculateEcoBuilderPoints(
    sanitizedBuiltRacks,
    data.ecoBuilderPoints
  );

  return {
    farmerKey,
    farmerName: resolvedFarmerName,
    activeZone,
    kitchenStep,
    rackSize,
    tiers: sanitizedTiers,
    totalHarvestedCount:
      typeof data.totalHarvestedCount === 'number' ? Math.max(0, data.totalHarvestedCount) : 0,
    jojoInstalled: Boolean(data.jojoInstalled),
    jojoLitres,
    jojoCapacity,
    shadeClothInstalled: Boolean(data.shadeClothInstalled),
    windbreakInstalled: Boolean(data.windbreakInstalled),
    stormBraceInstalled: Boolean(data.stormBraceInstalled),
    weatherMode,
    litresSaved: typeof data.litresSaved === 'number' ? Math.max(0, data.litresSaved) : 0,
    foodServings:
      typeof data.foodServings === 'number' ? Math.max(0, Math.round(data.foodServings)) : 0,
    door3: sanitizeDoor3(data),
    compostYieldsSinceRefresh: clampInt(data.compostYieldsSinceRefresh, 0, 50, 0),
    compostCycleCount: clampInt(data.compostCycleCount, 0, 10000, 0),
    bestCompetitionMs:
      typeof data.bestCompetitionMs === 'number' && data.bestCompetitionMs >= 0
        ? Math.min(86400000, Math.round(data.bestCompetitionMs))
        : null,
    builtRacks: sanitizedBuiltRacks,
    ecoBuilderPoints: resolvedEcoPoints,
    verticalRacks: createDefaultVerticalRacks(resolvedFarmerName),
    solar: sanitizeSolar(data),
    role: 'student',
    ...(resolvedSchoolName ? { schoolName: resolvedSchoolName } : {}),
    ...(resolvedSchoolKey ? { schoolKey: resolvedSchoolKey } : {}),
    ...(resolvedGrade ? { grade: resolvedGrade } : {}),
    ...(resolvedTeacher ? { teacherName: resolvedTeacher } : {}),
  };
}

function getVerticalRacksLocalStorageKey(farmerKey: string): string {
  return `gxa_vertical_racks_${farmerKey}`;
}

function readCachedVerticalRacks(
  farmerKey: string,
  fallbackBuilderName: string
): VerticalTowerRackSlot[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getVerticalRacksLocalStorageKey(farmerKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeVerticalRacks(parsed, fallbackBuilderName);
  } catch {
    return null;
  }
}

function writeCachedVerticalRacks(farmerKey: string, slots: VerticalTowerRackSlot[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getVerticalRacksLocalStorageKey(farmerKey), JSON.stringify(slots));
  } catch {
    // ignore storage quota errors
  }
}

const verticalRacksDocExists = new Set<string>();

export async function loadVerticalRacks(
  farmerKey: string,
  fallbackBuilderName = 'Farmer',
  resetCutoffMs?: number
): Promise<VerticalTowerRackSlot[]> {
  const cached = readCachedVerticalRacks(farmerKey, fallbackBuilderName);
  if (!/^[a-f0-9]{64}$/.test(farmerKey)) {
    return cached ?? createDefaultVerticalRacks(fallbackBuilderName);
  }
  const path = `farmers/${farmerKey}/vertical_racks/slots`;
  try {
    const snap = await getDoc(doc(db, 'farmers', farmerKey, 'vertical_racks', 'slots'));
    if (snap.exists()) {
      verticalRacksDocExists.add(farmerKey);
      const d = snap.data() as Record<string, unknown>;
      if (isFirestoreDocPreReset(d, resetCutoffMs, 'updatedAt')) {
        const freshSlots = createDefaultVerticalRacks(fallbackBuilderName);
        writeCachedVerticalRacks(farmerKey, freshSlots);
        return freshSlots;
      }
      const sanitized = sanitizeVerticalRacks(d.slots, fallbackBuilderName);
      writeCachedVerticalRacks(farmerKey, sanitized);
      return sanitized;
    }
    if (cached) return cached;
    return createDefaultVerticalRacks(fallbackBuilderName);
  } catch (err) {
    logFirestoreListenerError(err, OperationType.GET, path);
    return cached ?? createDefaultVerticalRacks(fallbackBuilderName);
  }
}

export async function saveVerticalRacks(
  farmerKey: string,
  slots: VerticalTowerRackSlot[],
  fallbackBuilderName = 'Farmer'
): Promise<VerticalTowerRackSlot[]> {
  const cleanSlots = sanitizeVerticalRacks(slots, fallbackBuilderName);
  writeCachedVerticalRacks(farmerKey, cleanSlots);
  if (!/^[a-f0-9]{64}$/.test(farmerKey)) {
    return cleanSlots;
  }
  const path = `farmers/${farmerKey}/vertical_racks/slots`;
  const ref = doc(db, 'farmers', farmerKey, 'vertical_racks', 'slots');
  try {
    if (!verticalRacksDocExists.has(farmerKey)) {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        verticalRacksDocExists.add(farmerKey);
      }
    }

    if (verticalRacksDocExists.has(farmerKey)) {
      await updateDoc(ref, {
        farmerKey,
        slots: cleanSlots,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        farmerKey,
        slots: cleanSlots,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      verticalRacksDocExists.add(farmerKey);
    }
  } catch (err) {
    logFirestoreListenerError(
      err,
      verticalRacksDocExists.has(farmerKey) ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
  return cleanSlots;
}

export async function restoreFarmerByKey(farmerKey: string): Promise<FarmerProfile | null> {
  if (!/^[a-f0-9]{64}$/.test(farmerKey)) return null;
  activeFarmerKeyForErrors = farmerKey;
  const path = `farmers/${farmerKey}`;
  try {
    const cutoffMs = await fetchLatestPilotResetCutoffMs();
    const snap = await getDoc(doc(db, 'farmers', farmerKey));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (isFirestoreDocPreReset(data, cutoffMs, 'updatedAt')) {
      clearAllPlayerLocalStorage();
      return null;
    }
    const hydrated = hydrateFarmerProfileFromDoc(farmerKey, 'Farmer', data);
    hydrated.verticalRacks = await loadVerticalRacks(farmerKey, hydrated.farmerName, cutoffMs);
    return hydrated;
  } catch (err) {
    logFirestoreListenerError(err, OperationType.GET, path);
    return null;
  }
}

export async function loginOrCreateFarmer(
  rawName: string,
  passcode: string,
  meta?: StudentLoginMetadata
): Promise<{ profile: FarmerProfile; isReturning: boolean }> {
  const farmerName = rawName.trim().slice(0, 40) || 'Farmer';
  const farmerKey = await deriveFarmerKey(farmerName, passcode);
  activeFarmerKeyForErrors = farmerKey;

  const cleanSchoolName = meta ? meta.schoolName.trim().slice(0, 100) : '';
  const schoolKey = cleanSchoolName ? normalizeSchoolKey(cleanSchoolName) : '';
  const cleanGrade = meta && VALID_SCHOOL_GRADES.has(meta.grade) ? meta.grade : undefined;
  const cleanTeacherName = meta?.teacherName ? meta.teacherName.trim().slice(0, 60) : '';

  const cutoffMs = await fetchLatestPilotResetCutoffMs();
  const path = `farmers/${farmerKey}`;
  const ref = doc(db, 'farmers', farmerKey);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    if (!data.createdAt) {
      farmersNeedingCreatedAtBackfill.add(farmerKey);
    }

    if (isFirestoreDocPreReset(data, cutoffMs, 'updatedAt')) {
      clearSinglePlayerLocalCaches(farmerKey);
      const baseProfile = hydrateFarmerProfileFromDoc(farmerKey, farmerName, data);
      const resolvedSchoolName = cleanSchoolName || baseProfile.schoolName;
      const resolvedSchoolKey = schoolKey || baseProfile.schoolKey;
      const resolvedGrade = cleanGrade || baseProfile.grade;
      const resolvedTeacher = cleanTeacherName || baseProfile.teacherName;
      const resetProfile = buildFreshFarmerProfile(farmerKey, farmerName, {
        schoolName: resolvedSchoolName,
        schoolKey: resolvedSchoolKey,
        grade: resolvedGrade,
        teacherName: resolvedTeacher,
      });

      const { door3, solar, verticalRacks, ...baseFields } = resetProfile;
      const resetDocPayload: Record<string, unknown> = {
        ...baseFields,
        ...serializeDoor3(door3),
        ...serializeSolar(solar),
        updatedAt: serverTimestamp(),
      };
      if (!data.createdAt) {
        resetDocPayload.createdAt = serverTimestamp();
      }
      try {
        await updateDoc(ref, resetDocPayload);
        farmersNeedingCreatedAtBackfill.delete(farmerKey);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      await saveVerticalRacks(farmerKey, verticalRacks, resetProfile.farmerName);
      await syncUnifiedUserAccount({
        uid: farmerKey,
        name: resetProfile.farmerName,
        role: 'student',
        schoolId: resolvedSchoolKey ?? 'community',
        schoolName: resolvedSchoolName ?? 'Community School',
        grade: resolvedGrade ?? 'Grade 4',
        resetCutoffMs: cutoffMs,
      });
      void syncLeaderboardStudent(resetProfile).catch((err) => {
        console.error('Failed to sync reset student to leaderboard:', err);
      });
      return { profile: resetProfile, isReturning: false };
    }

    if (cleanSchoolName && cleanGrade) {
      const metadataChanged =
        data.role !== 'student' ||
        data.schoolName !== cleanSchoolName ||
        data.schoolKey !== schoolKey ||
        data.grade !== cleanGrade ||
        (Boolean(cleanTeacherName) && data.teacherName !== cleanTeacherName) ||
        !data.createdAt;
      if (metadataChanged) {
        const studentMetaUpdate: Record<string, unknown> = {
          role: 'student',
          schoolName: cleanSchoolName,
          schoolKey,
          grade: cleanGrade,
          updatedAt: serverTimestamp(),
        };
        if (cleanTeacherName) {
          studentMetaUpdate.teacherName = cleanTeacherName;
        }
        if (!data.createdAt) {
          studentMetaUpdate.createdAt = serverTimestamp();
        }
        try {
          await updateDoc(ref, studentMetaUpdate);
          farmersNeedingCreatedAtBackfill.delete(farmerKey);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    }

    const baseProfile = hydrateFarmerProfileFromDoc(farmerKey, farmerName, data);
    const resolvedSchoolName = cleanSchoolName || baseProfile.schoolName;
    const resolvedSchoolKey = schoolKey || baseProfile.schoolKey;
    const resolvedGrade = cleanGrade || baseProfile.grade;
    const resolvedTeacher = cleanTeacherName || baseProfile.teacherName;

    const loadedVerticalRacks = await loadVerticalRacks(farmerKey, baseProfile.farmerName, cutoffMs);
    const profile: FarmerProfile = {
      ...baseProfile,
      verticalRacks: loadedVerticalRacks,
      ...(resolvedSchoolName ? { schoolName: resolvedSchoolName } : {}),
      ...(resolvedSchoolKey ? { schoolKey: resolvedSchoolKey } : {}),
      ...(resolvedGrade ? { grade: resolvedGrade } : {}),
      ...(resolvedTeacher ? { teacherName: resolvedTeacher } : {}),
    };

    await syncUnifiedUserAccount({
      uid: farmerKey,
      name: profile.farmerName,
      role: 'student',
      schoolId: resolvedSchoolKey ?? 'community',
      schoolName: resolvedSchoolName ?? 'Community School',
      grade: resolvedGrade ?? 'Grade 4',
      resetCutoffMs: cutoffMs,
    });

    void syncLeaderboardStudent(profile).catch((err) => {
      console.error('Failed to sync returning student to leaderboard:', err);
    });

    return { profile, isReturning: true };
  }

  const initialRackSize = 2;
  const freshProfile: FarmerProfile = {
    farmerKey,
    farmerName,
    activeZone: 'kitchen',
    kitchenStep: 'GET_SAW',
    rackSize: initialRackSize,
    tiers: sanitizeTiers([], initialRackSize),
    totalHarvestedCount: 0,
    jojoInstalled: false,
    jojoLitres: 18,
    jojoCapacity: 60,
    shadeClothInstalled: false,
    windbreakInstalled: false,
    stormBraceInstalled: false,
    weatherMode: 'normal',
    litresSaved: 0,
    foodServings: 0,
    door3: { ...DEFAULT_DOOR3_PROGRESS },
    compostYieldsSinceRefresh: 0,
    compostCycleCount: 0,
    bestCompetitionMs: null,
    builtRacks: [],
    ecoBuilderPoints: 0,
    verticalRacks: createDefaultVerticalRacks(farmerName),
    solar: { ...DEFAULT_SOLAR_PROGRESS },
    role: 'student',
    ...(cleanSchoolName ? { schoolName: cleanSchoolName, schoolKey } : {}),
    ...(cleanGrade ? { grade: cleanGrade } : {}),
    ...(cleanTeacherName ? { teacherName: cleanTeacherName } : {}),
  };

  try {
    const { door3, solar, verticalRacks: _verticalRacks, ...baseFields } = freshProfile;
    await setDoc(ref, {
      ...baseFields,
      ...serializeDoor3(door3),
      ...(hasNonDefaultSolar(solar) ? serializeSolar(solar) : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    farmersNeedingCreatedAtBackfill.delete(farmerKey);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await syncUnifiedUserAccount({
    uid: farmerKey,
    name: freshProfile.farmerName,
    role: 'student',
    schoolId: schoolKey || 'community',
    schoolName: cleanSchoolName || 'Community School',
    grade: cleanGrade ?? 'Grade 4',
  });

  void syncLeaderboardStudent(freshProfile).catch((err) => {
    console.error('Failed to sync new student to leaderboard:', err);
  });

  return { profile: freshProfile, isReturning: false };
}

export async function restoreParentByKey(parentKey: string): Promise<ParentProfile | null> {
  if (!/^[a-f0-9]{64}$/.test(parentKey)) return null;
  activeFarmerKeyForErrors = parentKey;
  const path = `parents/${parentKey}`;
  try {
    const cutoffMs = await fetchLatestPilotResetCutoffMs();
    const snap = await getDoc(doc(db, 'parents', parentKey));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    if (isFirestoreDocPreReset(d, cutoffMs, 'updatedAt')) {
      clearAllPlayerLocalStorage();
      return null;
    }
    if (!d.createdAt) {
      parentsNeedingCreatedAtBackfill.add(parentKey);
    }
    const cleanRole: SupporterRole =
      typeof d.role === 'string' && VALID_SUPPORTER_ROLES.has(d.role as SupporterRole)
        ? (d.role as SupporterRole)
        : 'parent';
    const rawGrades = Array.isArray(d.grades) ? d.grades : [];
    const cleanGrades: SchoolGrade[] = rawGrades.filter(
      (g): g is SchoolGrade => typeof g === 'string' && VALID_SCHOOL_GRADES.has(g as SchoolGrade)
    );
    if (cleanGrades.length === 0) cleanGrades.push('Grade 4');
    const wallet =
      typeof d.walletBalanceZar === 'number' && Number.isFinite(d.walletBalanceZar)
        ? Math.max(0, d.walletBalanceZar)
        : 0;
    const schoolName = typeof d.schoolName === 'string' && d.schoolName.trim() ? d.schoolName.trim() : 'Community School';
    return {
      parentKey,
      role: cleanRole,
      pseudonym: typeof d.pseudonym === 'string' && d.pseudonym.trim() ? d.pseudonym.trim() : 'Parent',
      schoolName,
      schoolKey:
        typeof d.schoolKey === 'string' && d.schoolKey.trim()
          ? d.schoolKey.trim()
          : normalizeSchoolKey(schoolName),
      grades: cleanGrades,
      walletBalanceZar: wallet,
    };
  } catch (err) {
    logFirestoreListenerError(err, OperationType.GET, path);
    return null;
  }
}

export async function loginOrCreateParent(
  payload: ParentLoginPayload
): Promise<{ profile: ParentProfile; isReturning: boolean }> {
  const pseudonym = payload.pseudonym.trim().slice(0, 40) || 'Parent';
  const schoolName = payload.schoolName.trim().slice(0, 100);
  const schoolKey = normalizeSchoolKey(schoolName);
  const cleanRole: SupporterRole =
    payload.role && VALID_SUPPORTER_ROLES.has(payload.role) ? payload.role : 'parent';

  const cleanGrades: SchoolGrade[] = [];
  for (const g of payload.grades) {
    if (VALID_SCHOOL_GRADES.has(g) && !cleanGrades.includes(g)) {
      cleanGrades.push(g);
    }
  }
  if (cleanGrades.length === 0) {
    cleanGrades.push('Grade 4');
  }

  const parentKey = await deriveParentKey(pseudonym, payload.passcode);
  activeFarmerKeyForErrors = parentKey;

  const cutoffMs = await fetchLatestPilotResetCutoffMs();
  const path = `parents/${parentKey}`;
  const ref = doc(db, 'parents', parentKey);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const existingData = snap.data() as Record<string, unknown>;
    const docPreReset = isFirestoreDocPreReset(existingData, cutoffMs, 'updatedAt');
    const existingWallet = docPreReset
      ? 0
      : typeof existingData.walletBalanceZar === 'number' &&
          Number.isFinite(existingData.walletBalanceZar)
        ? Math.max(0, existingData.walletBalanceZar)
        : 0;
    const existingPets = docPreReset
      ? []
      : Array.isArray(existingData.adoptedPets)
        ? (existingData.adoptedPets as unknown[])
        : [];

    const parentUpdate: Record<string, unknown> = {
      role: cleanRole,
      pseudonym,
      schoolName,
      schoolKey,
      grades: cleanGrades,
      ...(docPreReset ? { walletBalanceZar: 0, adoptedPets: [] } : {}),
      updatedAt: serverTimestamp(),
    };
    if (!existingData.createdAt || parentsNeedingCreatedAtBackfill.has(parentKey)) {
      parentUpdate.createdAt = serverTimestamp();
    }

    try {
      await updateDoc(ref, parentUpdate);
      parentsNeedingCreatedAtBackfill.delete(parentKey);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    const synced = await syncUnifiedUserAccount({
      uid: parentKey,
      name: pseudonym,
      role: cleanRole,
      schoolId: schoolKey,
      schoolName,
      grade: cleanGrades.join(', '),
      grades: cleanGrades,
      initialWalletBalanceZar: existingWallet,
      initialAdoptedPets: existingPets,
      resetCutoffMs: cutoffMs,
    });

    const profile: ParentProfile = {
      parentKey,
      role: cleanRole,
      pseudonym,
      schoolName,
      schoolKey,
      grades: cleanGrades,
      walletBalanceZar: docPreReset ? 0 : synced.walletBalanceZar,
    };
    return { profile, isReturning: !docPreReset };
  }

  const profile: ParentProfile = {
    parentKey,
    role: cleanRole,
    pseudonym,
    schoolName,
    schoolKey,
    grades: cleanGrades,
    walletBalanceZar: 0,
  };

  try {
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    parentsNeedingCreatedAtBackfill.delete(parentKey);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await syncUnifiedUserAccount({
    uid: parentKey,
    name: pseudonym,
    role: cleanRole,
    schoolId: schoolKey,
    schoolName,
    grade: cleanGrades.join(', '),
    grades: cleanGrades,
    initialWalletBalanceZar: 0,
    initialAdoptedPets: [],
  });

  return { profile, isReturning: false };
}

export interface EmailStudentAuthPayload {
  mode: 'signin' | 'register';
  email: string;
  password: string;
  farmerName?: string;
  meta?: StudentLoginMetadata;
}

export interface EmailParentAuthPayload {
  mode: 'signin' | 'register';
  email: string;
  password: string;
  role?: SupporterRole;
  pseudonym?: string;
  schoolName?: string;
  grades?: SchoolGrade[];
}

export async function checkEmailAccountRoleConflict(
  accountKey: string,
  expectedRole: 'student' | 'parent' | 'admin'
): Promise<void> {
  if (expectedRole !== 'student') {
    const farmerSnap = await getDoc(doc(db, 'farmers', accountKey));
    if (farmerSnap.exists()) {
      await signOutFirebaseAuth();
      throw new Error(
        'This email is registered as a Student account. Please switch to the Student tab.'
      );
    }
  }
  if (expectedRole !== 'parent') {
    const parentSnap = await getDoc(doc(db, 'parents', accountKey));
    if (parentSnap.exists()) {
      await signOutFirebaseAuth();
      throw new Error(
        'This email is registered as a Parent/Supporter account. Please switch to the Parent tab.'
      );
    }
  }
  if (expectedRole !== 'admin') {
    const adminSnap = await getDoc(doc(db, 'admins', accountKey));
    if (adminSnap.exists()) {
      await signOutFirebaseAuth();
      throw new Error(
        'This email is registered as an Admin account. Please switch to the Admin tab.'
      );
    }
  }
}

export async function loginOrRegisterStudentWithEmail(
  payload: EmailStudentAuthPayload
): Promise<{ profile: FarmerProfile; isReturning: boolean }> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (payload.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const emailPrefixName = cleanEmail.split('@')[0]?.slice(0, 40) || 'Farmer';
  const requestedName = (payload.farmerName ?? '').trim().slice(0, 40);
  const cleanSchoolName = payload.meta ? payload.meta.schoolName.trim().slice(0, 100) : '';
  const schoolKey = cleanSchoolName ? normalizeSchoolKey(cleanSchoolName) : '';
  const cleanGrade =
    payload.meta && VALID_SCHOOL_GRADES.has(payload.meta.grade) ? payload.meta.grade : undefined;
  const cleanTeacherName = payload.meta?.teacherName
    ? payload.meta.teacherName.trim().slice(0, 60)
    : '';

  if (payload.mode === 'register') {
    if (!requestedName) {
      throw new Error('Please enter your Farmer Name to create your account.');
    }
    if (!cleanSchoolName) {
      throw new Error('Please enter your School Name to create your account.');
    }
  }

  const credential =
    payload.mode === 'register'
      ? await createUserWithEmailAndPassword(auth, cleanEmail, payload.password)
      : await signInWithEmailAndPassword(auth, cleanEmail, payload.password);

  if (payload.mode === 'register' && requestedName) {
    await updateProfile(credential.user, { displayName: requestedName }).catch(() => {});
  }

  const farmerKey = await deriveAuthAccountKey(credential.user.uid);
  activeFarmerKeyForErrors = farmerKey;

  await checkEmailAccountRoleConflict(farmerKey, 'student');

  const cutoffMs = await fetchLatestPilotResetCutoffMs();
  const path = `farmers/${farmerKey}`;
  const ref = doc(db, 'farmers', farmerKey);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const fallbackDisplayName =
    requestedName || credential.user.displayName?.trim().slice(0, 40) || emailPrefixName;

  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    if (!data.createdAt) {
      farmersNeedingCreatedAtBackfill.add(farmerKey);
    }

    if (isFirestoreDocPreReset(data, cutoffMs, 'updatedAt')) {
      clearSinglePlayerLocalCaches(farmerKey);
      const baseProfile = hydrateFarmerProfileFromDoc(farmerKey, fallbackDisplayName, data);
      const resolvedSchoolName = cleanSchoolName || baseProfile.schoolName;
      const resolvedSchoolKey = schoolKey || baseProfile.schoolKey;
      const resolvedGrade = cleanGrade || baseProfile.grade;
      const resolvedTeacher = cleanTeacherName || baseProfile.teacherName;
      const resetProfile = buildFreshFarmerProfile(farmerKey, baseProfile.farmerName || fallbackDisplayName, {
        schoolName: resolvedSchoolName,
        schoolKey: resolvedSchoolKey,
        grade: resolvedGrade,
        teacherName: resolvedTeacher,
      });

      const { door3, solar, verticalRacks, ...baseFields } = resetProfile;
      const resetDocPayload: Record<string, unknown> = {
        ...baseFields,
        ...serializeDoor3(door3),
        ...serializeSolar(solar),
        updatedAt: serverTimestamp(),
      };
      if (!data.createdAt) {
        resetDocPayload.createdAt = serverTimestamp();
      }
      try {
        await updateDoc(ref, resetDocPayload);
        farmersNeedingCreatedAtBackfill.delete(farmerKey);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      await saveVerticalRacks(farmerKey, verticalRacks, resetProfile.farmerName);
      await syncUnifiedUserAccount({
        uid: farmerKey,
        name: resetProfile.farmerName,
        role: 'student',
        schoolId: resolvedSchoolKey ?? 'community',
        schoolName: resolvedSchoolName ?? 'Community School',
        grade: resolvedGrade ?? 'Grade 4',
        resetCutoffMs: cutoffMs,
      });
      void syncLeaderboardStudent(resetProfile).catch((err) => {
        console.error('Failed to sync reset email student to leaderboard:', err);
      });
      return { profile: resetProfile, isReturning: false };
    }

    if (cleanSchoolName && cleanGrade) {
      const metadataChanged =
        data.role !== 'student' ||
        data.schoolName !== cleanSchoolName ||
        data.schoolKey !== schoolKey ||
        data.grade !== cleanGrade ||
        (Boolean(cleanTeacherName) && data.teacherName !== cleanTeacherName) ||
        !data.createdAt;
      if (metadataChanged) {
        const studentMetaUpdate: Record<string, unknown> = {
          role: 'student',
          schoolName: cleanSchoolName,
          schoolKey,
          grade: cleanGrade,
          updatedAt: serverTimestamp(),
        };
        if (cleanTeacherName) {
          studentMetaUpdate.teacherName = cleanTeacherName;
        }
        if (!data.createdAt) {
          studentMetaUpdate.createdAt = serverTimestamp();
        }
        try {
          await updateDoc(ref, studentMetaUpdate);
          farmersNeedingCreatedAtBackfill.delete(farmerKey);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    }

    const baseProfile = hydrateFarmerProfileFromDoc(farmerKey, fallbackDisplayName, data);
    const resolvedSchoolName = cleanSchoolName || baseProfile.schoolName;
    const resolvedSchoolKey = schoolKey || baseProfile.schoolKey;
    const resolvedGrade = cleanGrade || baseProfile.grade;
    const resolvedTeacher = cleanTeacherName || baseProfile.teacherName;

    const loadedVerticalRacks = await loadVerticalRacks(farmerKey, baseProfile.farmerName, cutoffMs);
    const profile: FarmerProfile = {
      ...baseProfile,
      verticalRacks: loadedVerticalRacks,
      ...(resolvedSchoolName ? { schoolName: resolvedSchoolName } : {}),
      ...(resolvedSchoolKey ? { schoolKey: resolvedSchoolKey } : {}),
      ...(resolvedGrade ? { grade: resolvedGrade } : {}),
      ...(resolvedTeacher ? { teacherName: resolvedTeacher } : {}),
    };

    await syncUnifiedUserAccount({
      uid: farmerKey,
      name: profile.farmerName,
      role: 'student',
      schoolId: resolvedSchoolKey ?? 'community',
      schoolName: resolvedSchoolName ?? 'Community School',
      grade: resolvedGrade ?? 'Grade 4',
      resetCutoffMs: cutoffMs,
    });

    void syncLeaderboardStudent(profile).catch((err) => {
      console.error('Failed to sync email student to leaderboard:', err);
    });

    return { profile, isReturning: true };
  }

  const initialRackSize = 2;
  const freshProfile: FarmerProfile = {
    farmerKey,
    farmerName: fallbackDisplayName,
    activeZone: 'kitchen',
    kitchenStep: 'GET_SAW',
    rackSize: initialRackSize,
    tiers: sanitizeTiers([], initialRackSize),
    totalHarvestedCount: 0,
    jojoInstalled: false,
    jojoLitres: 18,
    jojoCapacity: 60,
    shadeClothInstalled: false,
    windbreakInstalled: false,
    stormBraceInstalled: false,
    weatherMode: 'normal',
    litresSaved: 0,
    foodServings: 0,
    door3: { ...DEFAULT_DOOR3_PROGRESS },
    compostYieldsSinceRefresh: 0,
    compostCycleCount: 0,
    bestCompetitionMs: null,
    builtRacks: [],
    ecoBuilderPoints: 0,
    verticalRacks: createDefaultVerticalRacks(fallbackDisplayName),
    solar: { ...DEFAULT_SOLAR_PROGRESS },
    role: 'student',
    ...(cleanSchoolName ? { schoolName: cleanSchoolName, schoolKey } : {}),
    ...(cleanGrade ? { grade: cleanGrade } : {}),
    ...(cleanTeacherName ? { teacherName: cleanTeacherName } : {}),
  };

  try {
    const { door3, solar, verticalRacks: _verticalRacks, ...baseFields } = freshProfile;
    await setDoc(ref, {
      ...baseFields,
      ...serializeDoor3(door3),
      ...(hasNonDefaultSolar(solar) ? serializeSolar(solar) : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    farmersNeedingCreatedAtBackfill.delete(farmerKey);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await syncUnifiedUserAccount({
    uid: farmerKey,
    name: freshProfile.farmerName,
    role: 'student',
    schoolId: schoolKey || 'community',
    schoolName: cleanSchoolName || 'Community School',
    grade: cleanGrade ?? 'Grade 4',
  });

  void syncLeaderboardStudent(freshProfile).catch((err) => {
    console.error('Failed to sync new email student to leaderboard:', err);
  });

  return { profile: freshProfile, isReturning: false };
}

export async function loginOrRegisterParentWithEmail(
  payload: EmailParentAuthPayload
): Promise<{ profile: ParentProfile; isReturning: boolean }> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (payload.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const emailPrefixName = cleanEmail.split('@')[0]?.slice(0, 40) || 'Parent';
  const requestedPseudonym = (payload.pseudonym ?? '').trim().slice(0, 40);
  const requestedSchoolName = (payload.schoolName ?? '').trim().slice(0, 100);
  const cleanRole: SupporterRole =
    payload.role && VALID_SUPPORTER_ROLES.has(payload.role) ? payload.role : 'parent';

  const cleanGrades: SchoolGrade[] = [];
  for (const g of payload.grades ?? []) {
    if (VALID_SCHOOL_GRADES.has(g) && !cleanGrades.includes(g)) {
      cleanGrades.push(g);
    }
  }

  if (payload.mode === 'register') {
    if (!requestedPseudonym) {
      throw new Error('Please enter a Supporter / Parent name.');
    }
    if (!requestedSchoolName) {
      throw new Error("Please enter your child's School Name.");
    }
  }

  const credential =
    payload.mode === 'register'
      ? await createUserWithEmailAndPassword(auth, cleanEmail, payload.password)
      : await signInWithEmailAndPassword(auth, cleanEmail, payload.password);

  if (payload.mode === 'register' && requestedPseudonym) {
    await updateProfile(credential.user, { displayName: requestedPseudonym }).catch(() => {});
  }

  const parentKey = await deriveAuthAccountKey(credential.user.uid);
  activeFarmerKeyForErrors = parentKey;

  await checkEmailAccountRoleConflict(parentKey, 'parent');

  const cutoffMs = await fetchLatestPilotResetCutoffMs();
  const path = `parents/${parentKey}`;
  const ref = doc(db, 'parents', parentKey);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const existingData = snap.data() as Record<string, unknown>;
    const docPreReset = isFirestoreDocPreReset(existingData, cutoffMs, 'updatedAt');
    const existingWallet = docPreReset
      ? 0
      : typeof existingData.walletBalanceZar === 'number' &&
          Number.isFinite(existingData.walletBalanceZar)
        ? Math.max(0, existingData.walletBalanceZar)
        : 0;
    const existingPets = docPreReset
      ? []
      : Array.isArray(existingData.adoptedPets)
        ? (existingData.adoptedPets as unknown[])
        : [];
    const existingSchoolName =
      typeof existingData.schoolName === 'string' && existingData.schoolName.trim()
        ? existingData.schoolName.trim()
        : 'Community School';
    const existingGrades = Array.isArray(existingData.grades)
      ? (existingData.grades as unknown[]).filter(
          (g): g is SchoolGrade => typeof g === 'string' && VALID_SCHOOL_GRADES.has(g as SchoolGrade)
        )
      : [];

    const resolvedRole: SupporterRole =
      payload.role && VALID_SUPPORTER_ROLES.has(payload.role)
        ? payload.role
        : typeof existingData.role === 'string' &&
            VALID_SUPPORTER_ROLES.has(existingData.role as SupporterRole)
          ? (existingData.role as SupporterRole)
          : 'parent';
    const resolvedPseudonym =
      requestedPseudonym ||
      (typeof existingData.pseudonym === 'string' && existingData.pseudonym.trim()
        ? existingData.pseudonym.trim()
        : credential.user.displayName?.trim().slice(0, 40) || emailPrefixName);
    const resolvedSchoolName = requestedSchoolName || existingSchoolName;
    const resolvedSchoolKey = normalizeSchoolKey(resolvedSchoolName);
    const resolvedGrades =
      cleanGrades.length > 0
        ? cleanGrades
        : existingGrades.length > 0
          ? existingGrades
          : (['Grade 4'] as SchoolGrade[]);

    const parentUpdate: Record<string, unknown> = {
      role: resolvedRole,
      pseudonym: resolvedPseudonym,
      schoolName: resolvedSchoolName,
      schoolKey: resolvedSchoolKey,
      grades: resolvedGrades,
      ...(docPreReset ? { walletBalanceZar: 0, adoptedPets: [] } : {}),
      updatedAt: serverTimestamp(),
    };
    if (!existingData.createdAt || parentsNeedingCreatedAtBackfill.has(parentKey)) {
      parentUpdate.createdAt = serverTimestamp();
    }

    try {
      await updateDoc(ref, parentUpdate);
      parentsNeedingCreatedAtBackfill.delete(parentKey);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    const synced = await syncUnifiedUserAccount({
      uid: parentKey,
      name: resolvedPseudonym,
      role: resolvedRole,
      schoolId: resolvedSchoolKey,
      schoolName: resolvedSchoolName,
      grade: resolvedGrades.join(', '),
      grades: resolvedGrades,
      initialWalletBalanceZar: existingWallet,
      initialAdoptedPets: existingPets,
      resetCutoffMs: cutoffMs,
    });

    return {
      profile: {
        parentKey,
        role: resolvedRole,
        pseudonym: resolvedPseudonym,
        schoolName: resolvedSchoolName,
        schoolKey: resolvedSchoolKey,
        grades: resolvedGrades,
        walletBalanceZar: docPreReset ? 0 : synced.walletBalanceZar,
      },
      isReturning: !docPreReset,
    };
  }

  const finalPseudonym =
    requestedPseudonym || credential.user.displayName?.trim().slice(0, 40) || emailPrefixName;
  const finalSchoolName = requestedSchoolName || 'Community School';
  const finalSchoolKey = normalizeSchoolKey(finalSchoolName);
  const finalGrades: SchoolGrade[] = cleanGrades.length > 0 ? cleanGrades : ['Grade 4'];

  const profile: ParentProfile = {
    parentKey,
    role: cleanRole,
    pseudonym: finalPseudonym,
    schoolName: finalSchoolName,
    schoolKey: finalSchoolKey,
    grades: finalGrades,
    walletBalanceZar: 0,
  };

  try {
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    parentsNeedingCreatedAtBackfill.delete(parentKey);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await syncUnifiedUserAccount({
    uid: parentKey,
    name: finalPseudonym,
    role: cleanRole,
    schoolId: finalSchoolKey,
    schoolName: finalSchoolName,
    grade: finalGrades.join(', '),
    grades: finalGrades,
    initialWalletBalanceZar: 0,
    initialAdoptedPets: [],
  });

  return { profile, isReturning: false };
}

interface CoalescedFarmerWrite {
  inFlight: Promise<void> | null;
  pendingProfile: FarmerProfile | null;
  debounceTimer: number | null;
  waiters: Array<{ resolve: () => void; reject: (err: unknown) => void }>;
}

const farmerWriteQueues = new Map<string, CoalescedFarmerWrite>();

function buildFarmerUpdatePayload(profile: FarmerProfile): {
  updateFields: Record<string, unknown>;
  normalizedProfile: FarmerProfile;
} {
  const rackSize = clampInt(profile.rackSize, 1, 6, 2);
  const cleanTiers = sanitizeTiers(profile.tiers, rackSize);
  const cleanBuiltRacks = sanitizeBuiltRacks(
    profile.builtRacks,
    cleanTiers,
    rackSize,
    profile.farmerName
  );
  const cleanEcoBuilderPoints = calculateEcoBuilderPoints(
    cleanBuiltRacks,
    profile.ecoBuilderPoints
  );
  const jojoCapacity =
    typeof profile.jojoCapacity === 'number' && Number.isFinite(profile.jojoCapacity)
      ? Math.max(20, Math.min(500, Math.round(profile.jojoCapacity * 10) / 10))
      : 60;
  const jojoLitres =
    typeof profile.jojoLitres === 'number' && Number.isFinite(profile.jojoLitres)
      ? Math.max(0, Math.min(jojoCapacity, Math.round(profile.jojoLitres * 10) / 10))
      : 0;
  const litresSaved =
    typeof profile.litresSaved === 'number' && Number.isFinite(profile.litresSaved)
      ? Math.max(0, Math.min(1000000, Math.round(profile.litresSaved * 10) / 10))
      : 0;
  const activeZone: ActiveZone =
    profile.activeZone === 'garden' ||
    profile.activeZone === 'compost' ||
    profile.activeZone === 'solar'
      ? profile.activeZone
      : 'kitchen';
  const kitchenStep: BuildStepId = VALID_KITCHEN_STEPS.has(profile.kitchenStep)
    ? profile.kitchenStep
    : 'GET_SAW';
  const cleanName = profile.farmerName.trim().slice(0, 40) || 'Farmer';
  const cleanSolar = profile.solar ?? DEFAULT_SOLAR_PROGRESS;
  const cleanDoor3 = profile.door3 ?? DEFAULT_DOOR3_PROGRESS;

  const cleanVerticalRacks = sanitizeVerticalRacks(profile.verticalRacks, cleanName);

  const updateFields: Record<string, unknown> = {
    farmerName: cleanName,
    activeZone,
    kitchenStep,
    rackSize,
    tiers: cleanTiers,
    builtRacks: cleanBuiltRacks,
    ecoBuilderPoints: cleanEcoBuilderPoints,
    totalHarvestedCount: clampInt(profile.totalHarvestedCount, 0, 100000, 0),
    jojoInstalled: Boolean(profile.jojoInstalled),
    jojoLitres,
    jojoCapacity,
    shadeClothInstalled: Boolean(profile.shadeClothInstalled),
    windbreakInstalled: Boolean(profile.windbreakInstalled),
    stormBraceInstalled: Boolean(profile.stormBraceInstalled),
    weatherMode: VALID_WEATHER_MODES.has(profile.weatherMode) ? profile.weatherMode : 'normal',
    litresSaved,
    foodServings: clampInt(profile.foodServings, 0, 1000000, 0),
    ...serializeDoor3(cleanDoor3),
    ...(activeZone === 'solar' || hasNonDefaultSolar(cleanSolar) ? serializeSolar(cleanSolar) : {}),
    compostYieldsSinceRefresh: clampInt(profile.compostYieldsSinceRefresh, 0, 50, 0),
    compostCycleCount: clampInt(profile.compostCycleCount, 0, 10000, 0),
    bestCompetitionMs:
      typeof profile.bestCompetitionMs === 'number' &&
      Number.isFinite(profile.bestCompetitionMs) &&
      profile.bestCompetitionMs >= 0
        ? Math.min(86400000, Math.round(profile.bestCompetitionMs))
        : null,
    updatedAt: serverTimestamp(),
  };

  if (farmersNeedingCreatedAtBackfill.has(profile.farmerKey)) {
    updateFields.createdAt = serverTimestamp();
  }

  return {
    updateFields,
    normalizedProfile: {
      ...profile,
      farmerName: cleanName,
      activeZone,
      kitchenStep,
      rackSize,
      tiers: cleanTiers,
      builtRacks: cleanBuiltRacks,
      ecoBuilderPoints: cleanEcoBuilderPoints,
      verticalRacks: cleanVerticalRacks,
      jojoLitres,
      jojoCapacity,
      litresSaved,
    },
  };
}

async function executeFarmerSaveOnce(profile: FarmerProfile): Promise<void> {
  activeFarmerKeyForErrors = profile.farmerKey;
  const path = `farmers/${profile.farmerKey}`;
  const ref = doc(db, 'farmers', profile.farmerKey);
  const { updateFields, normalizedProfile } = buildFarmerUpdatePayload(profile);

  try {
    await updateDoc(ref, updateFields);
    farmersNeedingCreatedAtBackfill.delete(profile.farmerKey);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === 'not-found') {
      try {
        await setDoc(ref, {
          farmerKey: profile.farmerKey,
          role: 'student',
          ...(profile.schoolName ? { schoolName: profile.schoolName.trim().slice(0, 100) } : {}),
          ...(profile.schoolKey ? { schoolKey: profile.schoolKey.trim().slice(0, 100) } : {}),
          ...(profile.grade && VALID_SCHOOL_GRADES.has(profile.grade) ? { grade: profile.grade } : {}),
          ...(profile.teacherName ? { teacherName: profile.teacherName.trim().slice(0, 60) } : {}),
          ...updateFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        farmersNeedingCreatedAtBackfill.delete(profile.farmerKey);
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    } else {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  await saveVerticalRacks(
    profile.farmerKey,
    normalizedProfile.verticalRacks,
    normalizedProfile.farmerName
  );

  void syncLeaderboardStudent(normalizedProfile).catch((err) => {
    console.error('Failed to sync student progress to leaderboard:', err);
  });
}

function drainFarmerWriteQueue(farmerKey: string): void {
  const queue = farmerWriteQueues.get(farmerKey);
  if (!queue || queue.inFlight || !queue.pendingProfile) return;

  const profileToSave = queue.pendingProfile;
  const waitersToResolve = queue.waiters;
  queue.pendingProfile = null;
  queue.waiters = [];

  queue.inFlight = executeFarmerSaveOnce(profileToSave)
    .then(() => {
      for (const w of waitersToResolve) w.resolve();
    })
    .catch((err) => {
      for (const w of waitersToResolve) w.reject(err);
    })
    .finally(() => {
      queue.inFlight = null;
      if (queue.pendingProfile) {
        drainFarmerWriteQueue(farmerKey);
      } else if (queue.debounceTimer === null) {
        farmerWriteQueues.delete(farmerKey);
      }
    });
}

export function saveFarmerProgress(
  profile: FarmerProfile,
  options?: { coalesceMs?: number }
): Promise<void> {
  const farmerKey = profile.farmerKey;
  let queue = farmerWriteQueues.get(farmerKey);
  if (!queue) {
    queue = {
      inFlight: null,
      pendingProfile: null,
      debounceTimer: null,
      waiters: [],
    };
    farmerWriteQueues.set(farmerKey, queue);
  }

  queue.pendingProfile = profile;
  const coalesceMs = options?.coalesceMs ?? 0;

  return new Promise<void>((resolve, reject) => {
    queue!.waiters.push({ resolve, reject });
    if (queue!.debounceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(queue!.debounceTimer);
      queue!.debounceTimer = null;
    }
    if (coalesceMs > 0 && typeof window !== 'undefined') {
      queue!.debounceTimer = window.setTimeout(() => {
        if (queue) queue.debounceTimer = null;
        drainFarmerWriteQueue(farmerKey);
      }, coalesceMs);
    } else {
      drainFarmerWriteQueue(farmerKey);
    }
  });
}

export function resizeTierArray(existing: TierSaveState[], nextSize: number): TierSaveState[] {
  const clamped = Math.max(1, Math.min(6, Math.round(nextSize)));
  const next: TierSaveState[] = [];
  for (let i = 0; i < clamped; i++) {
    next.push(existing[i] ? { ...existing[i], tierIndex: i } : createEmptyTier(i));
  }
  return next;
}
