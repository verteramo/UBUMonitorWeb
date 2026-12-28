/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Snapshot } from '@core/models/course';
import { CourseDataset } from '@core/services/course.service';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Snapshot persistence, decryption, renaming, and deletion service.
 */
@Service()
export class SnapshotService {
  private readonly http = inject(HttpClient);

  /**
   * Persists the currently cached course dataset as an encrypted snapshot with the given name.
   *
   * @param courseId Course identifier.
   * @param name User-defined snapshot name.
   * @param passphrase Optional user-supplied passphrase used when remote secret storage is unavailable.
   * @returns Observable emitting the saved snapshot metadata.
   */
  saveSnapshot(courseId: number, name: string, passphrase?: string): Observable<Snapshot> {
    return this.http.post<Snapshot>(
      `${env.endpoints.courses}/${courseId}/snapshots/${encodeURIComponent(name)}`,
      null,
      passphrase ? { params: { passphrase } } : undefined,
    );
  }

  /**
   * Loads a previously persisted snapshot for the specified course.
   *
   * @param courseId Course identifier.
   * @param name Snapshot name to load.
   * @param passphrase Optional user-supplied passphrase required when the snapshot was encrypted with one.
   * @returns Observable emitting the restored course dataset.
   */
  loadSnapshot(courseId: number, name: string, passphrase?: string): Observable<CourseDataset> {
    return this.http.get<CourseDataset>(
      `${env.endpoints.courses}/${courseId}/snapshots/${encodeURIComponent(name)}`,
      passphrase ? { params: { passphrase } } : undefined,
    );
  }

  /**
   * Renames a persisted snapshot for the specified course.
   *
   * @param courseId Course identifier.
   * @param oldName Current snapshot name.
   * @param newName Desired new snapshot name.
   * @returns Observable emitting the updated snapshot metadata.
   */
  renameSnapshot(courseId: number, oldName: string, newName: string): Observable<Snapshot> {
    return this.http.patch<Snapshot>(
      `${env.endpoints.courses}/${courseId}/snapshots/${encodeURIComponent(oldName)}`,
      null,
      { params: { newName } },
    );
  }

  /**
   * Deletes a persisted snapshot for the specified course.
   *
   * @param courseId Course identifier.
   * @param name Snapshot name to delete.
   * @returns Observable completing once the snapshot is deleted.
   */
  deleteSnapshot(courseId: number, name: string): Observable<void> {
    return this.http.delete<void>(
      `${env.endpoints.courses}/${courseId}/snapshots/${encodeURIComponent(name)}`,
    );
  }
}
