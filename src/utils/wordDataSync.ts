import { pinyin as computePinyin } from 'pinyin-pro';
import { SavedWord, Token } from '../types';
import { getHskLevel } from './hskLookup';

export const PLACEHOLDER_TRANSLATIONS = new Set([
  '(Chuẩn bị bổ sung nghĩa)',
  '(Chưa cấp nghĩa)',
  '(Chưa có nghĩa)',
  '(Từ chưa rõ nghĩa)',
]);

export function isValidPinyin(val?: string | null): val is string {
  const trimmed = (val || '').trim();
  return Boolean(trimmed) && trimmed !== '?';
}

export function isValidTranslation(val?: string | null): val is string {
  const trimmed = (val || '').trim();
  return Boolean(trimmed) && !PLACEHOLDER_TRANSLATIONS.has(trimmed);
}

export function isValidPartOfSpeech(val?: string | null, strict = false): val is string {
  const trimmed = (val || '').trim();
  if (!trimmed) return false;
  if (strict && trimmed === 'Từ vựng') return false;
  return true;
}

export function resolveSyncedWordData(
  text: string,
  sources: {
    savedWord?: Partial<SavedWord> | null;
    customEntry?: Partial<Token> | null;
    extraEntry?: Partial<Token> | null;
    token?: Partial<Token> | null;
  }
) {
  const { savedWord, customEntry, extraEntry, token } = sources;

  const pickValid = (
    validator: (v?: string | null) => boolean,
    candidates: Array<string | undefined | null>
  ): string | undefined => {
    for (const c of candidates) {
      if (validator(c)) return c!.trim();
    }
    return undefined;
  };

  let resolvedPinyin = pickValid(isValidPinyin, [
    savedWord?.pinyin,
    customEntry?.pinyin,
    extraEntry?.pinyin,
    token?.pinyin,
  ]);

  if (!resolvedPinyin && text && /[\u4e00-\u9fa5]/.test(text)) {
    try {
      const autoPy = computePinyin(text);
      if (isValidPinyin(autoPy)) {
        resolvedPinyin = autoPy;
      }
    } catch {}
  }

  const resolvedTranslation = pickValid(isValidTranslation, [
    savedWord?.translation,
    customEntry?.translation,
    extraEntry?.translation,
    token?.translation,
  ]);

  const resolvedPartOfSpeech =
    pickValid((v) => isValidPartOfSpeech(v, true), [
      savedWord?.partOfSpeech,
      customEntry?.partOfSpeech,
      extraEntry?.partOfSpeech,
      token?.partOfSpeech,
    ]) ||
    pickValid((v) => isValidPartOfSpeech(v, false), [
      savedWord?.partOfSpeech,
      customEntry?.partOfSpeech,
      extraEntry?.partOfSpeech,
      token?.partOfSpeech,
    ]);

  const resolvedHskLevel =
    pickValid((v) => Boolean(v?.trim()), [
      savedWord?.hskLevel,
      customEntry?.hskLevel,
      extraEntry?.hskLevel,
      token?.hskLevel,
    ]) || getHskLevel(text);

  const resolvedExample =
    savedWord?.example ||
    customEntry?.example ||
    extraEntry?.example ||
    token?.example;

  return {
    pinyin: resolvedPinyin,
    translation: resolvedTranslation,
    partOfSpeech: resolvedPartOfSpeech,
    hskLevel: resolvedHskLevel,
    example: resolvedExample,
  };
}

export function mergeTokenWithDictionaries(
  token: Token,
  savedWord?: Partial<SavedWord> | null,
  customEntry?: Partial<Token> | null,
  extraEntry?: Partial<Token> | null
): Token {
  if (token.type !== 'word') return token;
  const synced = resolveSyncedWordData(token.text, {
    savedWord,
    customEntry,
    extraEntry,
    token,
  });

  return {
    ...token,
    ...(synced.pinyin ? { pinyin: synced.pinyin } : {}),
    ...(synced.translation ? { translation: synced.translation } : {}),
    ...(synced.partOfSpeech ? { partOfSpeech: synced.partOfSpeech } : {}),
    ...(synced.hskLevel ? { hskLevel: synced.hskLevel } : {}),
    ...(synced.example ? { example: synced.example } : {}),
  };
}

/**
 * Default vocabulary ordering:
 * 0 = Active unknown words (!isKnown && !isSuspended) — always first, including newly added unknown words
 * 1 = Suspended unknown words (!isKnown && isSuspended) — stand after active unknown words
 * 2 = Known words (isKnown) — always stand after all unknown words
 * Within each group: HSK level ascending (no HSK = 3.5), then newest savedAt first.
 */
export function compareWordsDefaultOrder(a: Partial<SavedWord>, b: Partial<SavedWord>): number {
  const getStatusTier = (word: Partial<SavedWord>) => {
    if (word.isKnown) return 2;
    if (word.isSuspended) return 1;
    return 0;
  };

  const tierDiff = getStatusTier(a) - getStatusTier(b);
  if (tierDiff !== 0) return tierDiff;

  const getHskWeight = (level?: string) => {
    if (!level) return 3.5;
    const match = level.match(/HSK\s*(\d+)/i);
    if (match) return parseInt(match[1], 10);
    return 3.5;
  };

  const weightDiff = getHskWeight(a.hskLevel) - getHskWeight(b.hskLevel);
  if (weightDiff !== 0) return weightDiff;

  return (b.savedAt || 0) - (a.savedAt || 0);
}
