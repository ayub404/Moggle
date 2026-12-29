/**
 * Auth service — clean provider interface, local persistence for V1.
 *
 * No hardcoded/fake users: sign-up creates a real local account record
 * (salted password hash, never the plain password) and login verifies
 * against it. The session persists in localStorage, so it survives reloads
 * like a real provider session would.
 *
 * To swap in Firebase Auth / Supabase later, reimplement the methods of
 * `authService` below against that SDK — callers (App/AuthScreen) only use
 * this interface and should not need to change.
 */

export type AuthProvider = 'password' | 'google' | 'guest';

export interface AuthUser {
  id: string;
  email: string; // '' for guests
  displayName: string;
  provider: AuthProvider;
  isGuest: boolean;
  createdAt: string;
}

export interface AuthService {
  login(email: string, password: string): Promise<AuthUser>;
  signup(email: string, password: string): Promise<AuthUser>;
  loginWithGoogle(): Promise<AuthUser>;
  continueAsGuest(): Promise<AuthUser>;
  logout(): Promise<void>;
  getCurrentUser(): AuthUser | null;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

const USERS_KEY = 'facemetric.auth.users.v1';
const SESSION_KEY = 'facemetric.auth.session.v1';

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // storage unavailable (private mode etc.) — session simply won't persist
  }
}

function readSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as AuthUser;
    if (!user || typeof user.id !== 'string' || typeof user.provider !== 'string') return null;
    return user;
  } catch {
    return null;
  }
}

function writeSession(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

function newId(prefix: string): string {
  const rand = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

/**
 * SHA-256(salt + password) where WebCrypto is available (HTTPS / localhost /
 * Android WebView). The fallback is a non-cryptographic digest used ONLY in
 * insecure contexts so local dev still works — it is not real security;
 * the provider swap (Firebase/Supabase) replaces this entirely.
 */
async function hashPassword(salt: string, password: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const input = `${salt}:${password}`;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ code, 0x85ebca6b) >>> 0;
  }
  return `fnv:${h1.toString(16)}:${h2.toString(16)}`;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assertValidCredentials(email: string, password: string): string {
  const normalized = normalizeEmail(email);
  if (!EMAIL_RE.test(normalized)) throw new AuthError('Enter a valid email address.');
  if (password.length < 6) throw new AuthError('Password must be at least 6 characters.');
  return normalized;
}

function toAuthUser(stored: StoredUser): AuthUser {
  return {
    id: stored.id,
    email: stored.email,
    displayName: stored.email.split('@')[0] || stored.email,
    provider: 'password',
    isGuest: false,
    createdAt: stored.createdAt,
  };
}

export const authService: AuthService = {
  async signup(email, password) {
    const normalized = assertValidCredentials(email, password);
    const users = readUsers();
    if (users.some((u) => u.email === normalized)) {
      throw new AuthError('An account with this email already exists. Try logging in.');
    }
    const salt = newId('salt');
    const stored: StoredUser = {
      id: newId('user'),
      email: normalized,
      salt,
      passwordHash: await hashPassword(salt, password),
      createdAt: new Date().toISOString(),
    };
    users.push(stored);
    writeUsers(users);
    const user = toAuthUser(stored);
    writeSession(user);
    return user;
  },

  async login(email, password) {
    const normalized = normalizeEmail(email);
    if (!EMAIL_RE.test(normalized)) throw new AuthError('Enter a valid email address.');
    if (!password) throw new AuthError('Enter your password.');
    const stored = readUsers().find((u) => u.email === normalized);
    if (!stored) throw new AuthError('No account found for this email. Try signing up first.');
    if ((await hashPassword(stored.salt, password)) !== stored.passwordHash) {
      throw new AuthError('Incorrect password. Please try again.');
    }
    const user = toAuthUser(stored);
    writeSession(user);
    return user;
  },

  async loginWithGoogle() {
    // STUB: plug in Firebase/Supabase Google sign-in here, e.g. build the
    // provider request, await the credential, map it to AuthUser, persist
    // the session with writeSession(user), and return the user.
    throw new AuthError(
      'Google sign-in is not configured yet. Add Firebase/Supabase credentials in src/services/auth.ts (loginWithGoogle) to enable it.',
    );
  },

  async continueAsGuest() {
    const existing = readSession();
    if (existing?.isGuest) return existing;
    const user: AuthUser = {
      id: newId('guest'),
      email: '',
      displayName: 'Guest',
      provider: 'guest',
      isGuest: true,
      createdAt: new Date().toISOString(),
    };
    writeSession(user);
    return user;
  },

  async logout() {
    writeSession(null);
  },

  getCurrentUser() {
    return readSession();
  },
};

// Named convenience exports (the interface surface App/screens use).
export const login = authService.login;
export const signup = authService.signup;
export const loginWithGoogle = authService.loginWithGoogle;
export const continueAsGuest = authService.continueAsGuest;
export const logout = authService.logout;
export const getCurrentUser = authService.getCurrentUser;

export default authService;
