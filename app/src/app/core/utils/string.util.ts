/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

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
