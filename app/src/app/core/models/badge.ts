/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Earned Moodle badge awarded to a user.
 */
export type Badge = {
  id: number;
  name: string;
  picture: string | null;
  url: string;
};
