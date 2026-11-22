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
 * Session management and user persistent storage service.
 */
@Service()
export class SessionService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves stored key-value data for currently authenticated user.
   *
   * @template T Type of user storage object.
   * @returns Observable emitting user storage data.
   */
  getStorage<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.session.storage);
  }

  /**
   * Synchronizes active user storage state with backend.
   *
   * @template T Type of user storage object.
   * @param storage Key-value object containing current user storage state.
   * @returns Observable that completes once persistence finishes.
   */
  setStorage<T>(storage: T): Observable<void> {
    return this.http.put<void>(env.endpoints.session.storage, storage);
  }
}
