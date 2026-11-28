import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { firebaseAuth, isFirebaseConfigured } from '../services/firebase';

export interface StoredCitizenAccount {
  phone: string;
  name: string;
  passwordHash: string;
  createdAt: number;
}

export interface AuthResult {
  ok: boolean;
  uid?: string;
  name?: string;
  phone?: string;
  error?: string;
}

const ACCOUNTS_STORAGE_KEY = 'vaanisetu_citizen_accounts_v1';

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return `+91${digits.slice(-10)}`;
  }
  return `+91${digits}`;
}

function phoneToFirebaseEmail(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(-10);
  return `91${digits}@phone.vaanisetu.app`;
}

function readAccountsMap(): Record<string, StoredCitizenAccount> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StoredCitizenAccount>;
  } catch {
    return {};
  }
}

function writeAccountsMap(map: Record<string, StoredCitizenAccount>): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function fallbackHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashPassword(password: string, phone: string): Promise<string> {
  const payload = `vaanisetu:${phone}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fall back when SubtleCrypto is unavailable
  }
  return fallbackHash(payload);
}

export function accountExists(phone: string): boolean {
  const normalized = normalizeIndianPhone(phone);
  const map = readAccountsMap();
  return Boolean(map[normalized]);
}

export async function createAccount(
  phone: string,
  password: string,
  name?: string
): Promise<StoredCitizenAccount> {
  const normalized = normalizeIndianPhone(phone);
  const passwordHash = await hashPassword(password, normalized);
  const account: StoredCitizenAccount = {
    phone: normalized,
    name: (name || '').trim() || `Citizen (${normalized.slice(-4)})`,
    passwordHash,
    createdAt: Date.now()
  };

  const map = readAccountsMap();
  map[normalized] = account;
  writeAccountsMap(map);
  return account;
}

export async function verifyPassword(
  phone: string,
  password: string
): Promise<StoredCitizenAccount | null> {
  const normalized = normalizeIndianPhone(phone);
  const map = readAccountsMap();
  const existing = map[normalized];
  if (!existing) return null;

  const candidateHash = await hashPassword(password, normalized);
  return candidateHash === existing.passwordHash ? existing : null;
}

/**
 * Hybrid Cloud + Offline Sign-In:
 * Uses Firebase Auth when configured & online, with automatic localStorage fallback.
 */
export async function signInWithPhonePassword(
  phone: string,
  password: string
): Promise<AuthResult> {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const displayPhone = `+91 ${digits}`;

  if (isFirebaseConfigured && firebaseAuth) {
    try {
      const cred = await signInWithEmailAndPassword(
        firebaseAuth,
        phoneToFirebaseEmail(digits),
        password
      );
      const displayName =
        cred.user.displayName || `Citizen (${digits.slice(-4)})`;
      await createAccount(digits, password, displayName);
      return {
        ok: true,
        uid: cred.user.uid,
        name: displayName,
        phone: displayPhone
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';

      if (code === 'auth/network-request-failed') {
        const local = await verifyPassword(digits, password);
        if (local) {
          return { ok: true, name: local.name, phone: displayPhone };
        }
        return { ok: false, error: 'Offline and no cached local account found.' };
      }

      if (code === 'auth/user-not-found') {
        return {
          ok: false,
          error: 'No account found for this number. Switch to Create Account.'
        };
      }
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        return {
          ok: false,
          error: 'Incorrect phone number or password. Switch to Create Account if new.'
        };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to sign in.'
      };
    }
  }

  // Zero-Key Local Fallback
  if (!accountExists(digits)) {
    return {
      ok: false,
      error: 'No account found for this number. Switch to Create Account.'
    };
  }
  const local = await verifyPassword(digits, password);
  if (!local) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }
  return { ok: true, name: local.name, phone: displayPhone };
}

/**
 * Hybrid Cloud + Offline Account Creation (called after OTP verification):
 * Creates the user in Firebase Auth (cross-device) and caches locally for offline use.
 */
export async function createPhoneAccount(
  phone: string,
  password: string,
  name?: string
): Promise<AuthResult> {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const displayPhone = `+91 ${digits}`;
  const cleanName = (name || '').trim() || `Citizen (${digits.slice(-4)})`;

  if (isFirebaseConfigured && firebaseAuth) {
    try {
      const cred = await createUserWithEmailAndPassword(
        firebaseAuth,
        phoneToFirebaseEmail(digits),
        password
      );
      if (name?.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      }
      await createAccount(digits, password, cleanName);
      return {
        ok: true,
        uid: cred.user.uid,
        name: cleanName,
        phone: displayPhone
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';

      if (code === 'auth/email-already-in-use') {
        return {
          ok: false,
          error: 'An account already exists for this number. Switch to Sign In.'
        };
      }
      if (code !== 'auth/network-request-failed') {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to create account.'
        };
      }
    }
  }

  const local = await createAccount(digits, password, cleanName);
  return { ok: true, name: local.name, phone: displayPhone };
}
