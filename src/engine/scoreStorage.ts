const STORAGE_KEY = 'musicroom_imported_score_v1';

export interface StoredScorePayload {
  id: string;
  fileName: string;
  musicXml: string;
  savedAt: number;
}

export function saveImportedScore(payload: StoredScorePayload): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore quota/storage errors safely
  }
}

export function loadImportedScore(): StoredScorePayload | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredScorePayload;
    if (parsed && typeof parsed.musicXml === 'string' && parsed.musicXml.includes('<score-partwise')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearImportedScore(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
