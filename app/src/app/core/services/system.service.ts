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
 * System persistent settings service.
 */
@Service()
export class SystemService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves persisted application settings.
   *
   * @template T Type of the settings object.
   * @returns Observable emitting the application settings.
   */
  getSettings<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.system.settings);
  }

  /**
   * Persists application settings in the backend.
   *
   * @template T Type of the settings object.
   * @param settings Application settings to persist.
   * @returns Observable completing once persistence finishes.
   */
  setSettings<T>(settings: T): Observable<void> {
    return this.http.put<void>(env.endpoints.system.settings, settings);
  }
}
