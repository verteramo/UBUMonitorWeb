/*
 * Este fichero forma parte de UBUMonitorWeb.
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
 * Servicio de cursos.
 */
@Service()
export class CourseService {
  private http = inject(HttpClient);

  /**
   * Obtiene un observable con la información solicitada.
   *
   * @param endpoint Subruta.
   * @param defaultValue Valor por defecto en caso de error de permisos.
   * @returns Observable con la información solicitada.
   */
  private getData<T>(endpoint: string, defaultValue: T): Observable<T> {
    return this.http
      .get<T>(`${env.endpoints.courses}/${endpoint}`)
      .pipe(defaultIfStatus(HttpStatusCode.Forbidden, defaultValue));
  }

  /**
   * Obtiene la lista de cursos en los que el usuario está enrolado.
   *
   * @returns Lista de cursos.
   */
  getCourses(): Observable<Course[]> {
    return this.http.get<Course[]>(env.endpoints.courses);
  }

  /**
   * Obtiene la lista de participantes de un curso determinado.
   *
   * @param id ID del curso.
   * @returns Lista de participantes del curso.
   */
  getParticipants(id: number): Observable<Participant[]> {
    return this.getData<Participant[]>(`${id}/participants`, []);
  }

  /**
   * Obtiene la lista de secciones de un curso determinado.
   *
   * @param id ID del curso.
   * @returns Lista de secciones del curso.
   */
  getSections(id: number): Observable<Section[]> {
    return this.getData<Section[]>(`${id}/sections`, []);
  }

  /**
   * Obtiene la lista de calificaciones de un curso determinado.
   *
   * @param id ID del curso.
   * @returns Lista de calificaciones del curso.
   */
  getGrades(id: number): Observable<Grade[]> {
    return this.getData<Grade[]>(`${id}/grades`, []);
  }

  /**
   * Obtiene la lista de registros de log de un curso determinado.
   *
   * @param id ID del curso.
   * @returns Respuesta del endpoint que contiene los registros de log, y componentes y eventos disponibles.
   */
  getLogRecords(id: number): Observable<LogRecord[]> {
    return this.getData<LogRecord[]>(`${id}/logs`, []);
  }

  /**
   * Obtiene la lista de eventos de un curso determinado.
   *
   * @param id ID del curso.
   * @returns Lista de eventos del curso.
   */
  getCalendarEvents(id: number): Observable<CalendarEvent[]> {
    return this.getData<CalendarEvent[]>(`${id}/events`, []);
  }

  /**
   * Obtiene el estado de finalización de actividades de un usuario en un curso
   * determinado.
   *
   * @param courseId ID del curso.
   * @param userId ID del usuario.
   * @returns Estado de finalización de actividades del usuario.
   */
  getCompletion(courseId: number, userId: number): Observable<Completion[]> {
    return this.getData<Completion[]>(`${courseId}/completion/${userId}`, []);
  }
}
