/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */


/**
 * Enrolled course participant.
 */
export type Participant = {
  id: number;
  username: string | null;
  email: string | null;
  fullName: string;
  picture: string | null;
  firstAccessTs: number | null;
  lastAccessTs: number | null;
  lastCourseAccessTs: number | null;
  country: string | null;
  phones: string[];
  groups: string[];
  roles: string[];
  courses: string[];
};
