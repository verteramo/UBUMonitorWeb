/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

/**
 * Named cache regions for Moodle datasets, paired with scope metadata for bulk eviction.
 *
 * @property cacheName Spring cache region identifier.
 * @property courseScoped whether entries belong to a specific course and should be evicted on course refresh.
 */
enum class CacheRegion(
  val cacheName: String,
  val courseScoped: Boolean,
) {
  USER_COURSES(Names.USER_COURSES, courseScoped = false),
  USER_BADGES(Names.USER_BADGES, courseScoped = false),
  COURSE_PARTICIPANTS(Names.COURSE_PARTICIPANTS, courseScoped = true),
  COURSE_SECTIONS(Names.COURSE_SECTIONS, courseScoped = true),
  COURSE_GRADES(Names.COURSE_GRADES, courseScoped = true),
  COURSE_EVENTS(Names.COURSE_EVENTS, courseScoped = true),
  COURSE_LOGS(Names.COURSE_LOGS, courseScoped = true),
  COURSE_COMPLETION(Names.COURSE_COMPLETION, courseScoped = true),
  ;

  /** Compile-time string constants for `@Cacheable` annotations. */
  object Names {
    const val USER_COURSES = "userCourses"
    const val USER_BADGES = "userBadges"
    const val COURSE_PARTICIPANTS = "courseParticipants"
    const val COURSE_SECTIONS = "courseSections"
    const val COURSE_GRADES = "courseGrades"
    const val COURSE_EVENTS = "courseEvents"
    const val COURSE_LOGS = "courseLogs"
    const val COURSE_COMPLETION = "courseCompletion"
  }
}
