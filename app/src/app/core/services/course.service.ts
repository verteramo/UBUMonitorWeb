/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient, HttpStatusCode } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Course } from '@core/models/course';
import { LogRecord } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { defaultIfStatus } from '@core/operators/default-if-status.operator';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Course data service.
 */
@Service()
export class CourseService {
  private http = inject(HttpClient);

  /**
   * Fetches a course sub-resource, falling back to {@link defaultValue} on `403 Forbidden`.
   *
   * @template T Type of data emitted by the observable.
   * @param endpoint Sub-path relative to the courses endpoint.
   * @param defaultValue Fallback value emitted when access is forbidden.
   * @returns Observable emitting the course data or fallback value.
   */
  private getData<T>(endpoint: string, defaultValue: T): Observable<T> {
    return this.http
      .get<T>(`${env.endpoints.courses}/${endpoint}`)
      .pipe(defaultIfStatus(HttpStatusCode.Forbidden, defaultValue));
  }

  /**
   * Retrieves courses in which the current user is enrolled.
   *
   * @returns Observable emitting enrolled courses.
   */
  getCourses(): Observable<Course[]> {
    return this.http.get<Course[]>(env.endpoints.courses);
  }

  /**
   * Evicts all cached courses and datasets for the current user on the backend.
   *
   * @returns Observable completing once the backend cache has been evicted.
   */
  refreshCourses(): Observable<void> {
    return this.http.post<void>(`${env.endpoints.courses}/refresh`, null);
  }

  /**
   * Evicts all cached datasets for a specific course on the backend.
   *
   * @param id Course identifier.
   * @returns Observable completing once the course cache has been evicted.
   */
  refreshCourse(id: number): Observable<void> {
    return this.http.post<void>(`${env.endpoints.courses}/${id}/refresh`, null);
  }

  /**
   * Retrieves participants enrolled in a course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course participants.
   */
  getParticipants(id: number): Observable<Participant[]> {
    return this.getData<Participant[]>(`${id}/participants`, []);
  }

  /**
   * Retrieves sections of a course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course sections.
   */
  getSections(id: number): Observable<Section[]> {
    return this.getData<Section[]>(`${id}/sections`, []);
  }

  /**
   * Retrieves activity log records for a course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course log records.
   */
  getLogRecords(id: number): Observable<LogRecord[]> {
    return this.getData<LogRecord[]>(`${id}/logs`, []);
  }
}
