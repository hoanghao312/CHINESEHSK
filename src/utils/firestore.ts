import { getFirestore, doc, setDoc, getDoc, collection, getDocs, deleteDoc, setLogLevel, deleteField } from 'firebase/firestore';
setLogLevel('silent');
import { app, auth } from './auth';
import firebaseConfig from '../../firebase-applet-config.json';

const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  // Preserve Firebase sentinel objects (e.g. deleteField()) without cloning
  if (Object.getPrototypeOf(value) !== Object.prototype) {
    return value;
  }
  const clean: Record<string, any> = {};
  for (const key of Object.keys(value as Record<string, any>)) {
    const propVal = (value as Record<string, any>)[key];
    if (propVal !== undefined) {
      clean[key] = stripUndefinedDeep(propVal);
    }
  }
  return clean as T;
}

async function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) throw new Error("Aborted");
  let onAbort: (() => void) | null = null;
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => reject(new Error("Aborted"));
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([promise, abortPromise]);
  } finally {
    if (onAbort) {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

const MAX_MAIN_DOC_BYTES = 850_000;
const MAX_WORDS_PER_CHUNK = 100;
const MAX_CHUNK_BYTES = 650_000;

export interface CloudFetchStats {
  chunkDocs: number;
  chunkWords: number;
  legacyDocWords: number;
  legacySubcollectionWords: number;
  totalMerged: number;
  recordedTotalWordChunks: number;
  lessonCount?: number;
}

function getJsonByteLength(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value) ?? "").length;
  } catch {
    return 0;
  }
}

function compactMainDataForFirestore(rawInput: Record<string, any>): Record<string, any> {
  const rawMainData = { ...rawInput };
  delete rawMainData.savedWords;

  if (Array.isArray(rawMainData.savedLessons)) {
    rawMainData.savedLessons = rawMainData.savedLessons.map((l: any) => {
      const copy = { ...l };
      delete copy.tokens;
      return copy;
    });
  }

  const mainData = stripUndefinedDeep(rawMainData);

  // Guard against Firestore's 1 MiB per-document limit when customDict or missingWords grows large
  if (getJsonByteLength(mainData) > MAX_MAIN_DOC_BYTES && mainData.customDict && typeof mainData.customDict === 'object') {
    const compactedDict: Record<string, any> = {};
    for (const key of Object.keys(mainData.customDict)) {
      const entry = mainData.customDict[key];
      if (entry && typeof entry === 'object') {
        const { example, ...rest } = entry;
        compactedDict[key] = rest;
      }
    }
    mainData.customDict = compactedDict;
  }

  if (getJsonByteLength(mainData) > MAX_MAIN_DOC_BYTES && Array.isArray(mainData.historicalMissingWords)) {
    mainData.historicalMissingWords = mainData.historicalMissingWords.map((t: any) => {
      if (t && typeof t === 'object') {
        const { example, ...rest } = t;
        return rest;
      }
      return t;
    });
  }

  if (getJsonByteLength(mainData) > MAX_MAIN_DOC_BYTES && Array.isArray(mainData.historicalMissingWords) && mainData.historicalMissingWords.length > 300) {
    mainData.historicalMissingWords = mainData.historicalMissingWords.slice(-300);
  }

  mainData.savedWords = deleteField();
  return mainData;
}

function buildSafeWordChunks(rawWords: any[]): any[][] {
  const words = stripUndefinedDeep(rawWords).filter((w) => w && typeof w === "object");
  const chunks: any[][] = [];
  let currentChunk: any[] = [];
  let currentBytes = 16;

  for (let idx = 0; idx < words.length; idx++) {
    let word = words[idx];
    if (typeof word.id !== "string" || !word.id) {
      word = { ...word, id: word.text ? `saved-${word.text}-${idx}` : `saved-item-${idx}` };
    }

    let wordBytes = getJsonByteLength(word) + 2;
    if (wordBytes > MAX_CHUNK_BYTES && word.savedExercises) {
      const { savedExercises, ...lighterWord } = word;
      word = lighterWord;
      wordBytes = getJsonByteLength(word) + 2;
    }

    const wouldExceedCount = currentChunk.length >= MAX_WORDS_PER_CHUNK;
    const wouldExceedBytes = currentChunk.length > 0 && (currentBytes + wordBytes) > MAX_CHUNK_BYTES;

    if (wouldExceedCount || wouldExceedBytes) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentBytes = 16;
    }

    currentChunk.push(word);
    currentBytes += wordBytes;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}

export const syncDataToFirestore = async (
  data: any, 
  signal?: AbortSignal, 
  onProgress?: (progress: number, total: number) => void,
  onLessonProgress?: (progress: number, total: number) => void
) => {
  const user = auth.currentUser;
  if (!user) return;

  try {
    if (signal?.aborted) throw new Error("Aborted");

    const lessonTotal = Array.isArray(data?.savedLessons) ? data.savedLessons.length : 0;
    const totalWords = Array.isArray(data?.savedWords) ? data.savedWords.length : 0;
    if (onLessonProgress) onLessonProgress(0, lessonTotal);
    if (onProgress) onProgress(0, totalWords);
    
    // Upload main document (compacted safely under Firestore's 1 MiB limit)
    const mainData = compactMainDataForFirestore(data || {});
    await raceWithAbort(setDoc(doc(db, "users", user.uid), mainData, { merge: true }), signal);
    if (onLessonProgress) onLessonProgress(lessonTotal, lessonTotal);

    // Upload words in safe chunks (<= 100 words & <= 650 KiB each, respecting <= 250 rules cap & 1 MiB doc limit)
    if (data.savedWords && Array.isArray(data.savedWords)) {
      const chunks = buildSafeWordChunks(data.savedWords);
      const total = data.savedWords.length;
      const totalChunks = chunks.length;
      let completed = 0;

      if (onProgress) onProgress(0, total);

      const CONCURRENCY = 3;
      for (let c = 0; c < chunks.length; c += CONCURRENCY) {
        if (signal?.aborted) throw new Error("Aborted");
        const batch = chunks.slice(c, c + CONCURRENCY);
        await Promise.all(
          batch.map((chunk, offset) => {
            const chunkIndex = c + offset;
            const chunkRef = doc(db, "users", user.uid, "word_chunks", `chunk_${chunkIndex}`);
            return raceWithAbort(setDoc(chunkRef, { words: chunk }), signal).then(() => {
              completed += chunk.length;
              if (onProgress) onProgress(Math.min(completed, total), total);
            });
          })
        );
      }

      // Remove any stale chunk documents beyond totalChunks ONLY after all chunks succeeded
      try {
        const existingChunksSnap = await raceWithAbort(
          getDocs(collection(db, "users", user.uid, "word_chunks")),
          signal
        );
        const staleDeletes = existingChunksSnap.docs
          .filter((d) => {
            const match = /^chunk_(\d+)$/.exec(d.id);
            if (!match) return false;
            return parseInt(match[1], 10) >= totalChunks;
          })
          .map((d) => raceWithAbort(deleteDoc(d.ref), signal));
        if (staleDeletes.length > 0) {
          await Promise.all(staleDeletes);
        }
      } catch (cleanupErr: any) {
        if (cleanupErr?.message === "Aborted") throw cleanupErr;
      }
      
      // Save metadata about how many chunks we have
      await raceWithAbort(
        setDoc(doc(db, "users", user.uid), { totalWordChunks: totalChunks, hasMigratedToChunks: true }, { merge: true }),
        signal
      );
    }
  } catch (error: any) {
    if (error.message === "Aborted") {
      console.log("Đồng bộ bị hủy.");
      throw error;
    }
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      console.warn("Đã đạt giới hạn dung lượng đồng bộ Firestore miễn phí hằng ngày. Dữ liệu của bạn vẫn được lưu an toàn trên máy này.");
      throw new Error("QuotaExceeded");
    }
    console.warn("Lỗi đẩy dữ liệu:", error.message);
    throw error;
  }
};

export const fetchDataFromFirestore = async (
  signal?: AbortSignal,
  onProgress?: (progress: number, total: number) => void,
  options?: {
    includeLegacyWordsSubcollection?: boolean;
    onStats?: (stats: CloudFetchStats) => void;
    onLessonProgress?: (progress: number, total: number) => void;
  }
) => {
  const user = auth.currentUser;
  if (!user) return null;

  try {
    if (signal?.aborted) throw new Error("Aborted");
    const docRef = doc(db, "users", user.uid);
    const docSnap = await raceWithAbort(getDoc(docRef), signal);
    
    const data = docSnap.exists() ? docSnap.data() : {};
    const recordedTotalChunks = typeof data.totalWordChunks === "number" ? data.totalWordChunks : 0;
    const cloudLessonTotal = Array.isArray(data.savedLessons) ? data.savedLessons.length : 0;
    if (options?.onLessonProgress) {
      options.onLessonProgress(cloudLessonTotal, cloudLessonTotal);
    }

    // 1. Always read ALL documents in word_chunks instead of trusting totalWordChunks blindly
    let chunkWords: any[] = [];
    let chunkDocsCount = 0;
    const chunksRef = collection(db, "users", user.uid, "word_chunks");
    const chunksSnap = await raceWithAbort(getDocs(chunksRef), signal);
    chunkDocsCount = chunksSnap.docs.length;

    const sortedChunkDocs = [...chunksSnap.docs].sort((a, b) => {
      const ma = /^chunk_(\d+)$/.exec(a.id);
      const mb = /^chunk_(\d+)$/.exec(b.id);
      if (ma && mb) return parseInt(ma[1], 10) - parseInt(mb[1], 10);
      if (ma) return -1;
      if (mb) return 1;
      return a.id.localeCompare(b.id);
    });

    sortedChunkDocs.forEach((d, idx) => {
      const chunkData = d.data();
      if (chunkData && Array.isArray(chunkData.words)) {
        chunkWords = chunkWords.concat(chunkData.words);
      }
      if (onProgress) {
        onProgress(chunkWords.length, Math.max(chunkWords.length, recordedTotalChunks * 100));
      }
    });

    // Backup fallback: if collection query returned nothing while totalWordChunks > 0
    if (chunkWords.length === 0 && recordedTotalChunks > 0) {
      for (let i = 0; i < recordedTotalChunks; i++) {
        if (signal?.aborted) throw new Error("Aborted");
        const chunkRef = doc(db, "users", user.uid, "word_chunks", `chunk_${i}`);
        const chunkSnap = await raceWithAbort(getDoc(chunkRef), signal);
        if (chunkSnap.exists()) {
          chunkDocsCount++;
          const chunkData = chunkSnap.data();
          if (chunkData && Array.isArray(chunkData.words)) {
            chunkWords = chunkWords.concat(chunkData.words);
          }
        }
        if (onProgress) {
          onProgress(chunkWords.length, recordedTotalChunks * 200);
        }
      }
    }

    // 2. Read legacy users/{uid}/words subcollection if not yet migrated, chunks empty, or explicit full pull requested
    let subcollectionWords: any[] = [];
    if (chunkWords.length === 0 || !data.hasMigratedToChunks || options?.includeLegacyWordsSubcollection) {
      const wordsRef = collection(db, "users", user.uid, "words");
      const wordsSnap = await raceWithAbort(getDocs(wordsRef), signal);
      subcollectionWords = wordsSnap.docs.map((d: any) => {
        const raw = d.data() || {};
        return {
          ...raw,
          id: typeof raw.id === "string" && raw.id ? raw.id : d.id,
        };
      });
    }

    // 3. Merge legacy document words -> subcollection words -> chunk words (newest wins)
    const legacyWords = Array.isArray(data.savedWords) ? data.savedWords : [];
    const mergedWordsMap = new Map<string, any>();

    const upsertWord = (raw: any, idx: number, prefix: string) => {
      if (!raw || typeof raw !== "object") return;
      const resolvedId = typeof raw.id === "string" && raw.id
        ? raw.id
        : (raw.text ? `${prefix}-${raw.text}` : `${prefix}-${idx}`);
      const wordWithId = raw.id === resolvedId ? raw : { ...raw, id: resolvedId };
      mergedWordsMap.set(resolvedId, wordWithId);
    };

    legacyWords.forEach((w: any, i: number) => upsertWord(w, i, "legacy-doc"));
    subcollectionWords.forEach((w: any, i: number) => upsertWord(w, i, "legacy-sub"));
    chunkWords.forEach((w: any, i: number) => upsertWord(w, i, "chunk"));

    data.savedWords = Array.from(mergedWordsMap.values());

    const total = data.savedWords.length;
    if (options?.onStats) {
      options.onStats({
        chunkDocs: chunkDocsCount,
        chunkWords: chunkWords.length,
        legacyDocWords: legacyWords.length,
        legacySubcollectionWords: subcollectionWords.length,
        totalMerged: total,
        recordedTotalWordChunks: recordedTotalChunks,
        lessonCount: cloudLessonTotal,
      });
    }
    if (onProgress) {
      onProgress(total, total);
    }
    if (options?.onLessonProgress) {
      options.onLessonProgress(cloudLessonTotal, cloudLessonTotal);
    }

    return data;
  } catch (error: any) {
    if (error?.message === "Aborted") {
      throw error;
    }
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      console.warn("Đã đạt giới hạn dung lượng đồng bộ Firestore miễn phí hằng ngày. Dữ liệu của bạn vẫn được tải từ máy này.");
      throw new Error("QuotaExceeded");
    }
    console.warn("Lỗi tải dữ liệu:", error.message);
    throw error;
  }
};
