/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Moodle course activity module or resource.
 */
export type Module = {
  id: number;
  sectionId: number;
  url: string | null;
  name: string;
  type: string;
  plural: string;
  purpose: string;
  completion: number;
  isVisible: boolean;
  isUserVisible: boolean;
  sinceTs: number | null;
  untilTs: number | null;
};
