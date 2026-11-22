/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Converts string to `PascalCase` by capitalizing initial letter of each word segment
 * and lowercasing remaining characters.
 *
 * Examples:
 * ```text
 * double-barrel = DoubleBarrel
 * DOUBLE-BARREL = DoubleBarrel
 * DoUbLE-BaRRel = DoubleBarrel
 * double barrel = DoubleBarrel
 * ```
 *
 * @author Kobi
 * @see https://stackoverflow.com/a/4068586/9687629
 * @license https://creativecommons.org/licenses/by-sa/2.5/
 * @param value Input string to convert.
 * @returns String formatted in `PascalCase`.
 */
export function toPascalCase(value: string): string {
  return value.replace(/(\w)(\w*)/g, function (_, g1: string, g2: string) {
    return g1.toUpperCase() + g2.toLowerCase();
  });
}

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
 * Parses HTML fragment, resolves relative anchor `href` attributes against base URL,
 * and sets `target` attribute on resolved links.
 *
 * @param html Raw HTML string to process.
 * @param baseUrl Base host URL used to resolve relative paths.
 * @param target Anchor `target` attribute value applied to resolved links (defaults to `'_self'`).
 * @returns Serialized inner HTML with resolved anchor URLs.
 */
export function resolveRelativeLinks(
  html: string,
  baseUrl: string,
  target: string = '_self',
): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href');
    if (href && !href.startsWith('http://') && !href.startsWith('https://')) {
      const separator = href.startsWith('/') ? '' : '/';
      anchor.setAttribute('href', `${cleanUrl(baseUrl)}${separator}${href}`);
      anchor.setAttribute('target', target);
    }
  });

  return doc.body.innerHTML;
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
