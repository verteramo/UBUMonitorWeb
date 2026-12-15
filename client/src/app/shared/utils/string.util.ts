/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Common name particles (prepositions, articles, and nobiliary connectors) kept in lowercase
 * when appearing after the first word of a normalized personal name.
 */
const NAME_PARTICLES = new Set([
  'a',
  'al',
  'da',
  'das',
  'de',
  'del',
  'della',
  'delle',
  'dello',
  'des',
  'di',
  'do',
  'dos',
  'du',
  'e',
  'el',
  'i',
  'la',
  'las',
  'le',
  'les',
  'lo',
  'los',
  'van',
  'von',
  'y',
]);

/** Matches Unicode letter sequences while preserving whitespace, hyphens, and apostrophes. */
const WORD_PATTERN = /\p{L}+/gu;

/**
 * Capitalizes first character of input string while leaving remaining characters unchanged.
 *
 * @param value Input string to capitalize.
 * @returns String with uppercase initial character.
 */
export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Formats personal names into smart title case without mutating intentional mixed casing
 * (e.g., `'McDonald'`, `'De la Cruz'`, `'O'Connor'`).
 *
 * - Returns mixed-case inputs trimmed as-is so deliberate capitalization is preserved.
 * - Normalizes uniform ALL-CAPS (`'MARLA OLMEDO'`, `'MARÍA DE LOS ÁNGELES'`) or all-lowercase
 *   (`'marla olmedo'`) strings into proper name capitalization.
 * - Capitalizes segments separated by whitespace, hyphens (`'Pérez-Gómez'`), or apostrophes
 *   (`'O'Connor'`, `'D'Angelo'`), keeping internal particles (`'de'`, `'del'`, `'la'`, `'los'`,
 *   `'y'`, etc.) in lowercase unless they appear at the beginning of the string.
 *
 * @param value Raw personal name string from Moodle or user input.
 * @param locale Optional BCP 47 locale tag for locale-aware case conversion.
 * @returns Normalized personal name string, or an empty string when input is nullish or blank.
 */
export function formatProperName(value: string | null | undefined, locale?: string): string {
  if (!value) {
    return '';
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  const lower = trimmed.toLocaleLowerCase(locale);
  const upper = trimmed.toLocaleUpperCase(locale);

  // Preserve intentional mixed case (e.g., "McDonald", "De la Cruz", "Van der Waals")
  if (trimmed !== lower && trimmed !== upper) {
    return trimmed;
  }

  let isFirstWord = true;

  return lower.replace(WORD_PATTERN, (word, offset: number) => {
    const prevChar = offset > 0 ? lower[offset - 1] : '';
    const isAfterJoiner = prevChar === '-' || prevChar === "'" || prevChar === '’';
    const currentIsFirst = isFirstWord;
    isFirstWord = false;

    if (!currentIsFirst && !isAfterJoiner && NAME_PARTICLES.has(word)) {
      return word;
    }

    const [firstChar = '', ...rest] = Array.from(word);
    return firstChar.toLocaleUpperCase(locale) + rest.join('');
  });
}

/**
 * Removes trailing forward slash from URL string if present.
 *
 * @param url URL string to normalize.
 * @returns Normalized URL string without trailing slash.
 */
export function cleanUrl(url: string): string {
  return url.replace(/\/$/, '');
}

/**
 * Extracts decoded value of specified parameter from URI or query-like string
 * (e.g., `'param1=value1&param2=value2'` -> `'value1'`).
 *
 * @param uri Encoded URI or parameter string to inspect.
 * @param paramName Name of parameter to extract.
 * @returns Matched parameter value, or `undefined` if absent.
 */
export function getURIParam(uri: string, paramName: string): string | undefined {
  return decodeURIComponent(uri).match(new RegExp(`${paramName}=([^&/]+)`))?.[1];
}

/**
 * Computes an unsigned 32-bit FNV-1a integer hash for a given string.
 * Deterministic across sessions, runs, and platforms.
 *
 * @param value Input string to hash.
 * @returns Unsigned 32-bit integer hash (`0` to `4_294_967_295`).
 */
export function fnv1aHash(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
