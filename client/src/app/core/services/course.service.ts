/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Course } from '@core/models/course';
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
 * Course data and cache management service.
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
