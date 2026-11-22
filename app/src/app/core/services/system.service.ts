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
 * System persistent storage service.
 */
@Service()
export class SystemService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves current global system storage state.
   *
   * @template T Expected type of deserialized storage object.
   * @returns Observable emitting deserialized storage object.
   */
  getStorage<T>(): Observable<T> {
    return this.http.get<T>(env.endpoints.system.storage);
  }

  /**
   * Overwrites and persists complete state of global system storage.
   *
   * @template T Type of storage object to persist.
   * @param storage Complete storage object to store.
   * @returns Observable that completes once persistence finishes.
   */
  setStorage<T>(storage: T): Observable<void> {
    return this.http.put<void>(env.endpoints.system.storage, storage);
  }
}
