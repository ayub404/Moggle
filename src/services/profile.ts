/**
 * Local-first user profile used only for neutral wellness context and
 * guidance tone. Never uploaded. Editable later in Profile/Settings.
 */

export type SkinType = 'Oily' | 'Dry' | 'Combination' | 'Normal' | 'Sensitive';
export type StylingPreset = 'Masculine' | 'Feminine' | 'Neutral';
export type GoalId = 'skin' | 'jawline' | 'eyesSleep' | 'posture' | 'hair' | 'consistency';

export interface UserProfile {
  name: string;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  goals: GoalId[];
  skinType: SkinType | null;
  stylingPreset: StylingPreset;
  onboardingComplete: boolean;
  updatedAt: number;
}

export const PROFILE_KEY = 'facemetric.profile';

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  age: null,
  heightCm: null,
  weightKg: null,
  goals: [],
  skinType: null,
  stylingPreset: 'Neutral',
  onboardingComplete: false,
  updatedAt: 0,
};

export const GOAL_OPTIONS: Array<{ id: GoalId; label: string }> = [
  { id: 'skin', label: 'Skin Clarity' },
  { id: 'jawline', label: 'Jawline & Grooming' },
  { id: 'eyesSleep', label: 'Eye Area & Sleep' },
  { id: 'posture', label: 'Posture & Symmetry' },
  { id: 'hair', label: 'Hair Framing' },
  { id: 'consistency', label: 'Daily Consistency' },
];

export const SKIN_TYPES: SkinType[] = ['Oily', 'Dry', 'Combination', 'Normal', 'Sensitive'];
export const STYLING_PRESETS: StylingPreset[] = ['Masculine', 'Feminine', 'Neutral'];

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function getProfile(): UserProfile {
  const s = storage();
  if (!s) return { ...DEFAULT_PROFILE };
  try {
    const raw = s.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return { ...DEFAULT_PROFILE, ...parsed, goals: Array.isArray(parsed.goals) ? parsed.goals : [] };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(patch: Partial<UserProfile>): UserProfile {
  const next: UserProfile = { ...getProfile(), ...patch, updatedAt: Date.now() };
  storage()?.setItem(PROFILE_KEY, JSON.stringify(next));
  return next;
}

export function hasCompletedOnboarding(): boolean {
  return getProfile().onboardingComplete;
}

export function isMinor(profile: UserProfile = getProfile()): boolean {
  return profile.age !== null && profile.age > 0 && profile.age < 18;
}

export function displayName(profile: UserProfile = getProfile()): string {
  return profile.name.trim() || 'there';
}

export function clearProfile(): void {
  storage()?.removeItem(PROFILE_KEY);
}
