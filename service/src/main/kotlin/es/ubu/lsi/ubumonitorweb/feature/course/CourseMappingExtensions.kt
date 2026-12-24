/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.text.MarkdownService
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.preformatted
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.resolveRelativeUrls
import es.ubu.lsi.ubumonitorweb.domain.Badge
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.Module
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleModule
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSection
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser

/**
 * Extension functions for mapping raw Moodle course-related DTOs into normalized domain models.
 */
object CourseMappingExtensions {
  /**
   * Normalizes this course's summary into HTML according to Moodle's `summaryformat`
   * (`0` = MOODLE, `1` = HTML, `2` = PLAIN, `4` = MARKDOWN) and resolves relative URLs
   * against [siteUrl] when applicable.
   *
   * @param siteUrl base URL of the Moodle site used to resolve relative links and media.
   * @param markdownService service used to render Markdown summaries into HTML.
   * @return normalized HTML summary string, or `null` if the summary is blank.
   */
  private fun MoodleCourse.resolveSummary(
    siteUrl: String,
    markdownService: MarkdownService,
  ): String? =
    takeIf { summary.isNotBlank() }?.let {
      when (summaryformat) {
        0, 2 -> summary.preformatted
        1 -> summary.resolveRelativeUrls(siteUrl)
        4 -> markdownService.toHtml(summary).resolveRelativeUrls(siteUrl)
        else -> summary
      }
    }

  /**
   * Maps this [MoodleCourse] DTO into a normalized domain [Course], enriching it with the
   * resolved [categoryName] and normalizing its summary and cover image against [siteUrl].
   *
   * @param siteUrl base URL of the Moodle site used to resolve relative URLs and build the course link.
   * @param categoryName resolved display name of the course category, or `null` if unavailable.
   * @param markdownService service used to render Markdown course summaries to HTML.
   * @param resourceResolver component used to rewrite Moodle asset URLs into internal proxied endpoints.
   * @return normalized [Course] domain instance.
   */
  fun MoodleCourse.toCourse(
    siteUrl: String,
    categoryName: String?,
    markdownService: MarkdownService,
    resourceResolver: ResourceResolver,
  ): Course =
    Course(
      id = id,
      name = fullname,
      lang = lang?.takeIf { it.isNotBlank() },
      picture = resourceResolver.resolvePrivate(courseimage),
      category = categoryName,
      summary = resolveSummary(siteUrl, markdownService),
      enrolledUserCount = enrolledusercount,
      progress = progress,
      isCompleted = completed ?: false,
      isVisible = visible ?: true,
      isHidden = hidden ?: false,
      isFavourite = isfavourite ?: false,
      startDateTs = startdate?.takeIf { it > 0 },
      endDateTs = enddate?.takeIf { it > 0 },
      lastAccessTs = lastaccess?.takeIf { it > 0 },
      url = "$siteUrl/course/view.php?id=$id",
      snapshots = emptyList(),
    )

  /**
   * Maps this [MoodleUser] DTO into a normalized domain [Participant] enriched with [badges].
   *
   * @param badges list of awarded badges associated with this participant.
   * @param resourceResolver component used to rewrite Moodle avatar URLs into internal proxied endpoints.
   * @return normalized [Participant] domain instance.
   */
  fun MoodleUser.toParticipant(
    badges: List<Badge>,
    resourceResolver: ResourceResolver,
  ): Participant =
    Participant(
      id = id,
      username = username,
      email = email,
      fullName = fullname,
      picture = resourceResolver.resolvePrivate(profileimageurl),
      firstAccessTs = firstaccess,
      lastAccessTs = lastaccess,
      lastCourseAccessTs = lastcourseaccess,
      country = country,
      phones = setOfNotNull(phone1, phone2),
      groups = groups?.map { it.name }.orEmpty(),
      roles = roles?.map { it.shortname }.orEmpty(),
      courses = enrolledcourses?.map { it.fullname }.orEmpty(),
      badges = badges,
    )

  /**
   * Maps this [MoodleSection] DTO into a normalized domain [Section], propagating the
   * section identifier to each child module.
   *
   * @return normalized [Section] domain instance.
   */
  fun MoodleSection.toSection(): Section =
    Section(
      id = id,
      name = name,
      order = section,
      isVisible = visible == 1,
      isUserVisible = uservisible == true,
      modules = modules.map { it.toModule(id) },
    )

  /**
   * Maps this [MoodleModule] DTO into a normalized domain [Module] bound to [sectionId].
   *
   * @param sectionId parent course section identifier.
   * @return normalized [Module] domain instance.
   */
  fun MoodleModule.toModule(sectionId: Int): Module =
    Module(
      id = id,
      sectionId = sectionId,
      url = url,
      name = name,
      type = modname,
      purpose = purpose,
      plural = modplural,
      isVisible = visible == 1,
      isUserVisible = uservisible == true,
      completion = completion ?: 0,
      sinceTs = dates.getOrNull(0)?.let { it.timestamp + (it.relativeto ?: 0L) },
      untilTs = dates.getOrNull(1)?.let { it.timestamp + (it.relativeto ?: 0L) },
    )
}
