/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

const COMPONENT_TO_MODULE_TYPE: Record<string, string> = {
  assignment: 'assign',
  book: 'book',
  choice: 'choice',
  'external tool': 'lti',
  forum: 'forum',
  glossary: 'glossary',
  h5p: 'h5pactivity',
  'h5p package': 'h5pactivity',
  page: 'page',
  quiz: 'quiz',
};

/**
 * Resolves the local SVG asset path for a Moodle module type (aligned with `mod/*` directories).
 *
 * @param type Raw Moodle module `type` (e.g. `'assign'`, `'book'`, `'h5pactivity'`).
 * @returns Local `/modules/<type>.svg` path, or `null` when empty.
 */
export function resolveModuleIconUrl(type: string | null | undefined): string | null {
  const normalized = type?.trim().toLowerCase();
  return normalized ? `/assets/modules/${normalized}.svg` : null;
}

/**
 * Resolves the local SVG asset path for a Moodle log component when it maps to a module icon.
 *
 * @param component Raw Moodle component label (e.g. `'Assignment'`, `'Quiz'`, `'System'`).
 * @returns Local `/modules/<type>.svg` path, or `null` when unmapped or empty.
 */
export function resolveComponentIconUrl(component: string | null | undefined): string | null {
  const normalized = component?.trim().toLowerCase();
  return normalized ? resolveModuleIconUrl(COMPONENT_TO_MODULE_TYPE[normalized]) : null;
}
