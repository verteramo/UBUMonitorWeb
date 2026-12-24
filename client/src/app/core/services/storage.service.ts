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
 * Persistent key-value storage service for both global (public) and user-scoped (private) data.
 */
@Service()
export class StorageService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves persisted global application settings.
   *
   * @template T Type of the public storage object.
   * @returns Observable emitting the global storage entries.
   */
  getPublic<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.storage.public);
  }

  /**
   * Persists global application settings in the backend.
   *
   * @template T Type of the public storage object.
   * @param storage Global storage state to persist.
   * @returns Observable completing once persistence finishes.
   */
  setPublic<T>(storage: T): Observable<void> {
    return this.http.put<void>(env.endpoints.storage.public, storage);
  }

  /**
   * Retrieves persisted storage data for the authenticated user.
   *
   * @template T Type of the private user storage object.
   * @returns Observable emitting the user storage data.
   */
  getPrivate<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.storage.private);
  }

  /**
   * Persists private user storage state in the backend.
   *
   * @template T Type of the private user storage object.
   * @param storage User storage state to persist.
   * @returns Observable completing once persistence finishes.
   */
  setPrivate<T>(storage: T): Observable<void> {
    return this.http.put<void>(env.endpoints.storage.private, storage);
  }
}
