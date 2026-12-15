/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Contract registered by an active visualization (chart or table) so the workspace toolbar
 * and contextual menus can trigger clipboard copy, unified export (`Export...`), and optional
 * temporally-expanded structured export (`Export detailed...`).
 */
export type VisualizationExportHandler = {
  /**
   * Captures the current visualization as a PNG image and copies it to the system clipboard.
   */
  readonly copyImage: () => Promise<void> | void;

  /**
   * Opens the native save dialog allowing the user to export the visualization in any
   * supported structured (`CSV`, `JSON`) or raster image (`PNG`, `JPEG`, `WebP`) format.
   */
  readonly exportFile: () => Promise<void> | void;

  /**
   * Optional handler opening the native save dialog exclusively for structured formats
   * (`CSV`, `JSON`) with timestamp columns split into atomic date/time fields.
   */
  readonly exportDetailedFile?: () => Promise<void> | void;
};
