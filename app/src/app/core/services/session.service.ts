/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Session management service.
 */
@Service()
export class SessionService {
  private http = inject(HttpClient);

  /**
   * Retrieves stored preferences for currently authenticated user.
   *
   * @template T Type of user preferences object.
   * @returns Observable emitting user preferences.
   */
  getPreferences<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.session.preferences);
  }

  /**
   * Synchronizes active user preferences with backend.
   *
   * @template T Type of user preferences object.
   * @param preferences Key-value object containing current preferences.
   * @returns Observable that completes once persistence finishes.
   */
  setPreferences<T>(preferences: T): Observable<void> {
    return this.http.put<void>(env.endpoints.session.preferences, preferences);
  }
}
