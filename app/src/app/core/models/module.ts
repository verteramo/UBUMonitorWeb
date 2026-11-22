/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

export type Module = {
  id: number;
  sectionId: number;
  url: string | null;
  name: string;
  type: string;
  plural: string;
  purpose: string;
  picture: string;
  completion: number;
  isVisible: boolean;
  isUserVisible: boolean;
  sinceTs: number | null;
  untilTs: number | null;
};
