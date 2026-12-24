/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Course, Snapshot } from '@core/models/course';
import { LogEntry } from '@core/models/log-entry';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Aggregated course dataset snapshot returned by the backend.
 */
export type CourseDataset = {
  /** Enrolled course participants (empty if access is forbidden). */
  participants: Participant[];
  /** Structural sections and modules of the course (empty if access is forbidden). */
  sections: Section[];
  /** Parsed course activity log entries (empty if access is forbidden). */
  logEntries: LogEntry[];
  /** Epoch timestamp in milliseconds when the dataset was synchronized from Moodle. */
  fetchedAt: number;
};

/**
 * Course data, cache, and snapshot management service.
 */
@Service()
export class CourseService {
  private readonly http = inject(HttpClient);

  /**
   * Retrieves all courses in which the current user is enrolled, including available snapshots.
   *
   * @returns Observable emitting enrolled courses.
   */
  getCourses(): Observable<Course[]> {
    return this.http.get<Course[]>(env.endpoints.courses);
  }

  /**
   * Evicts all cached courses and course datasets for the current user on the backend.
   *
   * @returns Observable completing once the backend cache has been evicted.
   */
  evictCourses(): Observable<void> {
    return this.http.delete<void>(env.endpoints.courses);
  }

  /**
   * Retrieves the aggregated course dataset (participants, sections, logs, and sync timestamp)
   * in a single request.
   *
   * @param id Course identifier.
   * @returns Observable emitting the aggregated course dataset.
   */
  getCourse(id: number): Observable<CourseDataset> {
    return this.http.get<CourseDataset>(`${env.endpoints.courses}/${id}`);
  }

  /**
   * Evicts all cached datasets for a specific course on the backend.
   *
   * @param id Course identifier.
   * @returns Observable completing once the course cache has been evicted.
   */
  evictCourse(id: number): Observable<void> {
    return this.http.delete<void>(`${env.endpoints.courses}/${id}`);
  }

  /**
   * Persists the currently cached course dataset as an encrypted snapshot with the given name.
   *
   * @param id Course identifier.
   * @param name User-defined snapshot name.
   * @returns Observable emitting the saved snapshot metadata.
   */
  saveSnapshot(id: number, name: string): Observable<Snapshot> {
    return this.http.post<Snapshot>(
      `${env.endpoints.courses}/${id}/snapshots/${encodeURIComponent(name)}`,
      null,
    );
  }

  /**
   * Loads a previously persisted snapshot for the specified course.
   *
   * @param id Course identifier.
   * @param name Snapshot name to load.
   * @returns Observable emitting the restored course dataset.
   */
  loadSnapshot(id: number, name: string): Observable<CourseDataset> {
    return this.http.get<CourseDataset>(
      `${env.endpoints.courses}/${id}/snapshots/${encodeURIComponent(name)}`,
    );
  }

  /**
   * Renames a persisted snapshot for the specified course.
   *
   * @param id Course identifier.
   * @param oldName Current snapshot name.
   * @param newName Desired new snapshot name.
   * @returns Observable emitting the updated snapshot metadata.
   */
  renameSnapshot(id: number, oldName: string, newName: string): Observable<Snapshot> {
    return this.http.patch<Snapshot>(
      `${env.endpoints.courses}/${id}/snapshots/${encodeURIComponent(oldName)}`,
      null,
      { params: { newName } },
    );
  }

  /**
   * Deletes a persisted snapshot for the specified course.
   *
   * @param id Course identifier.
   * @param name Snapshot name to delete.
   * @returns Observable completing once the snapshot is deleted.
   */
  deleteSnapshot(id: number, name: string): Observable<void> {
    return this.http.delete<void>(
      `${env.endpoints.courses}/${id}/snapshots/${encodeURIComponent(name)}`,
    );
  }

  /**
   * Updates the favourite status of the specified course in Moodle.
   *
   * @param id Course identifier.
   * @param favourite Target favourite state.
   * @returns Observable completing once Moodle updates the flag.
   */
  setFavourite(id: number, favourite: boolean): Observable<void> {
    return this.http.put<void>(`${env.endpoints.courses}/${id}/favourite`, null, {
      params: { favourite },
    });
  }
}
