/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Pipe, PipeTransform } from '@angular/core';
import { resolveComponentIconUrl } from '@shared/utils/module-icon.util';

/**
 * Pure pipe that transforms a Moodle component label into its local SVG asset path.
 */
@Pipe({
  name: 'componentIcon',
  standalone: true,
})
export class ComponentIconPipe implements PipeTransform {
  /**
   * Transforms a component label into a local SVG icon URL.
   *
   * @param value Raw Moodle component label.
   * @returns Local `/modules/<type>.svg` path, or `null` when unmapped or empty.
   */
  transform(value: string | null | undefined): string | null {
    return resolveComponentIconUrl(value);
  }
}
