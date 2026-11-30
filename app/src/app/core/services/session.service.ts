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
 * Session and user persistent storage service.
 */
@Service()
export class SessionService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves persisted storage data for the authenticated user.
   *
   * @template T Type of the user storage object.
   * @returns Observable emitting the user storage data.
   */
  getStorage<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.session.storage);
  }

  /**
   * Persists user storage state in the backend.
   *
   * @template T Type of the user storage object.
   * @param storage User storage state to persist.
   * @returns Observable completing once persistence finishes.
   */
  setStorage<T>(storage: T): Observable<void> {
    return this.http.put<void>(env.endpoints.session.storage, storage);
  }
}
