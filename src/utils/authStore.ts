export interface StoredCitizenAccount {
  phone: string;
  name: string;
  passwordHash: string;
  createdAt: number;
}

const ACCOUNTS_STORAGE_KEY = 'vaanisetu_citizen_accounts_v1';

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return `+91${digits.slice(-10)}`;
  }
  return `+91${digits}`;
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
    // Fall back when SubtleCrypto is unavailable in insecure contexts
  }
  return fallbackHash(payload);
}

export function accountExists(phone: string): boolean {
  const normalized = normalizeIndianPhone(phone);
  const map = readAccountsMap();
  return Boolean(map[normalized]);
}

export function getAccount(phone: string): StoredCitizenAccount | null {
  const normalized = normalizeIndianPhone(phone);
  const map = readAccountsMap();
  return map[normalized] ?? null;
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

