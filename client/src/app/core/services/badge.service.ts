/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Badge } from '@core/models/badge';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Badge service.
 */
@Injectable({ providedIn: 'root' })
export class BadgeService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves all badges awarded to the specified Moodle user.
   *
   * @param userId Numeric Moodle user identifier.
   * @returns Observable emitting the user's awarded badges.
   */
  getUserBadges(userId: number): Observable<Badge[]> {
    return this.http.get<Badge[]>(`${env.endpoints.badges}/users/${userId}`);
  }
}
