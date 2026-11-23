/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * System persistent settings service.
 */
@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves current persisted application settings.
   *
   * @template T Expected type of deserialized settings object.
   * @returns Observable emitting deserialized settings object.
   */
  getSettings<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.system.settings);
  }

  /**
   * Overwrites and persists complete application settings state.
   *
   * @template T Type of settings object to persist.
   * @param settings Complete settings object to store.
   * @returns Observable that completes once persistence finishes.
   */
  setSettings<T>(settings: T): Observable<void> {
    return this.http.put<void>(env.endpoints.system.settings, settings);
  }
}
