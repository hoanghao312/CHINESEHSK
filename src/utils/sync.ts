import { SavedWord, Folder, Token } from "../types";

export const isUntouchedSampleWord = (w: SavedWord): boolean => {
  if (!w?.id || !w.id.startsWith("sample-")) return false;
  return (
    !w.isKnown &&
    !w.folderId &&
    !w.lastModified &&
    !(w as any).lastResetAt &&
    (w.repetitionCountZhVi || 0) === 0 &&
    (w.repetitionCountViZh || 0) === 0
  );
};

export const mergeSavedWords = (local: SavedWord[], cloud: SavedWord[], deletedIds: string[] = []): SavedWord[] => {
  const deletedSet = new Set(Array.isArray(deletedIds) ? deletedIds : []);
  const safeLocal = Array.isArray(local) ? local : [];
  const safeCloud = Array.isArray(cloud) ? cloud : [];

  const normalizeWord = (w: SavedWord, idx: number, prefix: string): SavedWord | null => {
    if (!w || typeof w !== "object") return null;
    const id = typeof w.id === "string" && w.id ? w.id : (w.text ? `${prefix}-${w.text}` : `${prefix}-${idx}`);
    return w.id === id ? w : { ...w, id };
  };

  const pickPreferred = (a: SavedWord, b: SavedWord): SavedWord => {
    const aReset = (a as any).lastResetAt || 0;
    const bReset = (b as any).lastResetAt || 0;
    const aMod = a.lastModified || a.savedAt || 0;
    const bMod = b.lastModified || b.savedAt || 0;

    // Preserve explicit progress resets that happened more recently than the peer's modification
    if (aReset > bMod && aReset >= bReset) return a;
    if (bReset > aMod && bReset > aReset) return b;

    const aReps = (a.repetitionCountZhVi || 0) + (a.repetitionCountViZh || 0);
    const bReps = (b.repetitionCountZhVi || 0) + (b.repetitionCountViZh || 0);
    if (aReps !== bReps) {
      return aReps > bReps ? a : b;
    }
    return aMod >= bMod ? a : b;
  };

  const map = new Map<string, SavedWord>();
  safeCloud.forEach((raw, idx) => {
    const w = normalizeWord(raw, idx, "cloud");
    if (w && !deletedSet.has(w.id) && (!w.text || !deletedSet.has(w.text))) {
      map.set(w.id, w);
    }
  });

  // Ignore untouched starter sample words when cloud already has real words
  const effectiveLocal = map.size > 0
    ? safeLocal.filter((w) => !isUntouchedSampleWord(w))
    : safeLocal;

  effectiveLocal.forEach((raw, idx) => {
    const w = normalizeWord(raw, idx, "local");
    if (!w) return;
    const existing = map.get(w.id);
    if (!existing) {
      map.set(w.id, w);
    } else {
      map.set(w.id, pickPreferred(w, existing));
    }
  });
  
  // Deduplicate by text as well, keeping the preferred version
  const uniqueByText = new Map<string, SavedWord>();
  for (const w of map.values()) {
    const textKey = w.text || w.id;
    const existing = uniqueByText.get(textKey);
    if (!existing) {
      uniqueByText.set(textKey, w);
    } else {
      uniqueByText.set(textKey, pickPreferred(w, existing));
    }
  }
  
  const result = Array.from(uniqueByText.values());
  result.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  return result;
};

export const mergeFolders = (local: Folder[], cloud: Folder[], deletedFolderIds: string[] = []): Folder[] => {
  const deletedSet = new Set(Array.isArray(deletedFolderIds) ? deletedFolderIds : []);
  const safeLocal = Array.isArray(local) ? local : [];
  const safeCloud = Array.isArray(cloud) ? cloud : [];
  const map = new Map<string, Folder>();
  safeCloud.forEach(f => {
    if (f?.id && !deletedSet.has(f.id)) map.set(f.id, f);
  });
  safeLocal.forEach(f => {
    if (!f?.id) return;
    const existing = map.get(f.id);
    if (!existing) {
      map.set(f.id, f);
    } else {
      const localTs = (f as any).updatedAt || f.createdAt || 0;
      const cloudTs = (existing as any).updatedAt || existing.createdAt || 0;
      if (localTs >= cloudTs) {
        map.set(f.id, f);
      }
    }
  });
  return Array.from(map.values());
};

export const mergeMissingWords = (local: Token[], cloud: Token[]): Token[] => {
  const safeLocal = Array.isArray(local) ? local : [];
  const safeCloud = Array.isArray(cloud) ? cloud : [];
  const map = new Map<string, Token>();
  safeCloud.forEach(t => { if (t?.text) map.set(t.text, t); });
  safeLocal.forEach(t => {
    if (t?.text && !map.has(t.text)) map.set(t.text, t);
  });
  return Array.from(map.values());
};

export const mergeCustomDict = (
  local: Record<string, Partial<Token>>,
  cloud: Record<string, Partial<Token>>
): Record<string, Partial<Token>> => {
  const cleanEntry = (entry: Partial<Token> | undefined): Partial<Token> => {
    const out: Record<string, any> = {};
    if (!entry || typeof entry !== 'object') return out;
    for (const k of Object.keys(entry)) {
      const v = (entry as Record<string, any>)[k];
      if (v !== undefined) out[k] = v;
    }
    return out;
  };

  const merged: Record<string, Partial<Token>> = {};
  if (cloud && typeof cloud === 'object') {
    for (const key of Object.keys(cloud)) {
      merged[key] = cleanEntry(cloud[key]);
    }
  }
  if (local && typeof local === 'object') {
    for (const key of Object.keys(local)) {
      const cleanLocal = cleanEntry(local[key]);
      if (merged[key]) {
        merged[key] = { ...merged[key], ...cleanLocal };
      } else {
        merged[key] = cleanLocal;
      }
    }
  }
  return merged;
};

export const mergeLessons = (local: any[], cloud: any[], deletedLessonIds: string[] = []): any[] => {
  const deletedSet = new Set(Array.isArray(deletedLessonIds) ? deletedLessonIds : []);
  const safeLocal = Array.isArray(local) ? local : [];
  const safeCloud = Array.isArray(cloud) ? cloud : [];
  const map = new Map<string, any>();
  safeCloud.forEach(l => {
    if (l?.id && !deletedSet.has(l.id)) map.set(l.id, l);
  });
  safeLocal.forEach(l => {
    if (!l?.id) return;
    if (!map.has(l.id)) {
      map.set(l.id, l);
    } else {
      const existing = map.get(l.id);
      const localModified = l.updatedAt || l.savedAt || 0;
      const cloudModified = existing.updatedAt || existing.savedAt || 0;
      if (localModified >= cloudModified) {
        map.set(l.id, l);
      }
    }
  });
  const result = Array.from(map.values());
  result.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  return result;
};
