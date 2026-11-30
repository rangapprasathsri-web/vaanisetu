import { CitizenProfile, VaaniSessionState } from '../types';

const DB_NAME = 'vaanisetu_offline_db';
const DB_VERSION = 2;
const STORE_NAME = 'sessions';
const SESSION_KEY = 'active_session_v2';
const FALLBACK_LS_KEY = 'vaanisetu_session_fallback_v2';

export const EMPTY_PROFILE: CitizenProfile = {
  citizenName: '',
  state: '',
  familyIncome: null,
  landholdingAcres: null,
  cropType: '',
  course: '',
  courseLabel: '',
  category: '',
  marksPercent: null,
  gender: '',
  govtSchool: null,
  firstGeneration: null,
  tradeType: '',
  age: null,
  familyInGovtService: null,
  sector: '',
  hasDisability: null,
  isOrphanOrMartyrChild: null,
  isWidow: null,
  isPregnantOrLactating: null,
  isShgMember: null,
  isRuralHousehold: null
};

export const DEFAULT_SESSION_STATE: VaaniSessionState = {
  persona: 'student',
  counselorCategory: 'student',
  language: 'en',
  profile: { ...EMPTY_PROFILE },
  slotConfidence: {},
  confirmedLowConfSlots: [],
  transcript: [],
  isConfirmed: false,
  counselorQueue: [],
  ttsEnabled: true,
  simulatedOffline: false,
  updatedAt: Date.now()
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadSessionFromIndexedDb(): Promise<VaaniSessionState> {
  try {
    const db = await openDatabase();
    return await new Promise<VaaniSessionState>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SESSION_KEY);
      req.onsuccess = () => {
        if (req.result) {
          resolve({
            ...DEFAULT_SESSION_STATE,
            ...req.result,
            profile: { ...EMPTY_PROFILE, ...(req.result.profile ?? {}) }
          });
        } else {
          resolve({ ...DEFAULT_SESSION_STATE });
        }
      };
      req.onerror = () => resolve({ ...DEFAULT_SESSION_STATE });
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VaaniSessionState>;
        return {
          ...DEFAULT_SESSION_STATE,
          ...parsed,
          profile: { ...EMPTY_PROFILE, ...(parsed.profile ?? {}) }
        };
      }
    } catch {
      // Ignore storage parsing errors
    }
    return { ...DEFAULT_SESSION_STATE };
  }
}

export async function saveSessionToIndexedDb(
  state: VaaniSessionState
): Promise<{ ok: boolean; error?: string }> {
  const payload: VaaniSessionState = {
    ...state,
    // Keep transcript bounded to avoid unbounded IndexedDB growth
    transcript: state.transcript.slice(-80),
    updatedAt: Date.now()
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, SESSION_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return { ok: true };
  } catch (err) {
    // Handle QuotaExceededError gracefully by trimming transcript and retrying localStorage
    const compactPayload: VaaniSessionState = {
      ...payload,
      transcript: payload.transcript.slice(-15)
    };
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(compactPayload));
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Storage quota exceeded'
      };
    }
  }
}
