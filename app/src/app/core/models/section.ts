/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Module } from './module';

/**
 * Structural section grouping modules within a Moodle course.
 */
export type Section = {
  id: number;
  name: string | null;
  order: number | null;
  isVisible: boolean;
  isUserVisible: boolean;
  modules: Module[];
};
