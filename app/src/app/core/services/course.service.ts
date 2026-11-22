/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient, HttpStatusCode } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { CalendarEvent } from '@core/models/calendar-event';
import { Completion } from '@core/models/completion';
import { Course } from '@core/models/course';
import { Grade } from '@core/models/grade';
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
   * Fetches requested course sub-resource and falls back to default value on `403 Forbidden` errors.
   *
   * @template T Type of data emitted by observable.
   * @param endpoint Sub-path relative to base courses endpoint.
   * @param defaultValue Default fallback value emitted when access is forbidden.
   * @returns Observable emitting requested course data or fallback value.
   */
  private getData<T>(endpoint: string, defaultValue: T): Observable<T> {
    return this.http
      .get<T>(`${env.endpoints.courses}/${endpoint}`)
      .pipe(defaultIfStatus(HttpStatusCode.Forbidden, defaultValue));
  }

  /**
   * Retrieves list of courses in which current user is enrolled.
   *
   * @returns Observable emitting enrolled courses.
   */
  getCourses(): Observable<Course[]> {
    return this.http.get<Course[]>(env.endpoints.courses);
  }

  /**
   * Retrieves list of participants enrolled in specified course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course participants.
   */
  getParticipants(id: number): Observable<Participant[]> {
    return this.getData<Participant[]>(`${id}/participants`, []);
  }

  /**
   * Retrieves list of sections belonging to specified course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course sections.
   */
  getSections(id: number): Observable<Section[]> {
    return this.getData<Section[]>(`${id}/sections`, []);
  }

  /**
   * Retrieves grade records for specified course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course grades.
   */
  getGrades(id: number): Observable<Grade[]> {
    return this.getData<Grade[]>(`${id}/grades`, []);
  }

  /**
   * Retrieves activity log records for specified course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course log records.
   */
  getLogRecords(id: number): Observable<LogRecord[]> {
    return this.getData<LogRecord[]>(`${id}/logs`, []);
  }

  /**
   * Retrieves calendar events for specified course.
   *
   * @param id Course identifier.
   * @returns Observable emitting course calendar events.
   */
  getCalendarEvents(id: number): Observable<CalendarEvent[]> {
    return this.getData<CalendarEvent[]>(`${id}/events`, []);
  }

  /**
   * Retrieves activity completion states for specified user within given course.
   *
   * @param courseId Course identifier.
   * @param userId User identifier.
   * @returns Observable emitting user activity completion states.
   */
  getCompletion(courseId: number, userId: number): Observable<Completion[]> {
    return this.getData<Completion[]>(`${courseId}/completion/${userId}`, []);
  }
}
