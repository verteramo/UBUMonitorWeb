/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Pipe, PipeTransform } from '@angular/core';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

@Pipe({
  name: 'timeAgo',
  standalone: true,
})
export class TimeAgoPipe implements PipeTransform {
  transform(value: number | null): string {
    if (value) {
      const diff = Date.now() - value * 1000;

      if (diff >= DAY_MS) {
        const days = Math.floor(diff / DAY_MS);
        return days === 1 ? $localize`1 day` : $localize`${days} days`;
      }

      if (diff >= HOUR_MS) {
        const hours = Math.floor(diff / HOUR_MS);
        return hours === 1 ? $localize`1 hour` : $localize`${hours} hours`;
      }

      if (diff >= MINUTE_MS) {
        const minutes = Math.floor(diff / MINUTE_MS);
        return minutes === 1 ? $localize`1 minute` : $localize`${minutes} minutes`;
      }

      return $localize`Just now`;
    }

    return $localize`Never`;
  }
}
