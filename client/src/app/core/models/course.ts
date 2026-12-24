/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Metadata describing a persisted course dataset snapshot.
 */
export type Snapshot = {
  name: string;
  timestamp: number;
};

/**
 * Moodle course.
 */
export type Course = {
  id: number;
  name: string;
  lang: string | null;
  picture: string | null;
  category: string | null;
  summary: string | null;
  enrolledUserCount: number | null;
  progress: number | null;
  isCompleted: boolean;
  isVisible: boolean;
  isHidden: boolean;
  isFavourite: boolean;
  startDateTs: number | null;
  endDateTs: number | null;
  lastAccessTs: number | null;
  url: string;
  snapshots: Snapshot[];
};
