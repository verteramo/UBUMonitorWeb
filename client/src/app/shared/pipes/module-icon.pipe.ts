/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Pipe, PipeTransform } from '@angular/core';
import { resolveModuleIconUrl } from '@shared/utils/module-icon.util';

/**
 * Pure pipe that transforms a Moodle module `type` into its local SVG asset path.
 */
@Pipe({
  name: 'moduleIcon',
  standalone: true,
})
export class ModuleIconPipe implements PipeTransform {
  /**
   * Transforms a module type into a local SVG icon URL.
   *
   * @param value Raw Moodle module `type`.
   * @returns Local `/modules/<type>.svg` path, or `null` when empty.
   */
  transform(value: string | null | undefined): string | null {
    return resolveModuleIconUrl(value);
  }
}
