/**
 * Clean cloud-ready repository seam.
 * V1 implementations are local-only (localStorage/IndexedDB). Swap this single
 * adapter file for Supabase/Firebase later without touching screens or engine.
 * Never commit API keys or secrets; inject credentials at deploy time.
 */
import {
  continueAsGuest,
  getCurrentUser,
  login,
  loginWithGoogle,
  logout,
  signup,
  type AuthUser,
} from './auth';
import { getProfile, saveProfile, type UserProfile } from './profile';
import { clearAllLocalData, getScans, saveScan } from './storage';
import type { ScanResult } from '../scan';
import { computeStreak, getDayRecord, getLast7Days, getPlan, savePlan, setHabitDone, clearRoutineData, type DayRecord, type RoutinePlan } from './routine';

export interface AuthRepo {
  login(email: string, password: string): Promise<AuthUser>;
  signup(email: string, password: string): Promise<AuthUser>;
  loginWithGoogle(): Promise<AuthUser>;
  continueAsGuest(): Promise<AuthUser>;
  logout(): Promise<void>;
  getCurrentUser(): AuthUser | null;
}

export interface ProfileRepo {
  get(): UserProfile;
  save(patch: Partial<UserProfile>): UserProfile;
}

export interface ScanHistoryRepo {
  list(): Promise<ScanResult[]>;
  save(scan: ScanResult): Promise<void>;
}

export interface RoutineRepo {
  getDay(key: string): Promise<DayRecord>;
  setHabit(key: string, habitId: string, done: boolean): Promise<DayRecord>;
  last7Days(): Promise<DayRecord[]>;
  streak(): Promise<number>;
  getPlan(): Promise<RoutinePlan | null>;
  savePlan(plan: RoutinePlan): Promise<void>;
}

export interface Backend {
  auth: AuthRepo;
  profile: ProfileRepo;
  scans: ScanHistoryRepo;
  routine: RoutineRepo;
  deleteAllLocalData(): Promise<void>;
}

export const localBackend: Backend = {
  auth: { login, signup, loginWithGoogle, continueAsGuest, logout, getCurrentUser },
  profile: { get: getProfile, save: saveProfile },
  scans: { list: getScans, save: saveScan },
  routine: {
    getDay: getDayRecord,
    setHabit: setHabitDone,
    last7Days: getLast7Days,
    streak: computeStreak,
    getPlan,
    savePlan,
  },
  deleteAllLocalData: async () => {
    await Promise.all([clearAllLocalData(), clearRoutineData()]);
  },
};

/** Replace this export with a cloud adapter (e.g. supabaseBackend) when ready. */
export const backend: Backend = localBackend;
