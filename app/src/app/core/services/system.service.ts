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
 * System preferences service.
 */
@Service()
export class SystemService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves the current system preferences.
   *
   * @template T Expected type of the deserialized preferences object.
   * @returns Observable emitting the deserialized preferences object.
   */
  getPreferences<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.system.preferences);
  }

  /**
   * Overwrites and persists the complete state of system preferences.
   *
   * @template T Type of the preferences object to persist.
   * @param preferences Complete preferences object to store.
   * @returns Observable that completes once persistence finishes.
   */
  setPreferences<T>(preferences: T): Observable<void> {
    return this.http.put<void>(env.endpoints.system.preferences, preferences);
  }
}
