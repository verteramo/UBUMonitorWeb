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
   * Retrieves the stored preferences for the currently authenticated user.
   *
   * @returns Observable emitting the user's preferences.
   */
  getPreferences<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.session.preferences);
  }

  /**
   * Synchronizes the active user's preferences with the backend.
   *
   * @param preferences Key-value object containing the current preferences.
   * @returns Observable that completes once persistence finishes.
   */
  setPreferences<T>(preferences: T): Observable<void> {
    return this.http.put<void>(env.endpoints.session.preferences, preferences);
  }
}
