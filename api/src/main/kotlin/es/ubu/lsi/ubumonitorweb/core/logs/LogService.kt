/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import es.ubu.lsi.ubumonitorweb.core.cache.CacheRegion
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome
import es.ubu.lsi.ubumonitorweb.core.cache.catchForbidden
import es.ubu.lsi.ubumonitorweb.domain.LogEntry
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleLogEntry
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.annotation.RegisterReflection
import org.springframework.cache.annotation.Cacheable
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import tools.jackson.dataformat.csv.CsvMapper
import tools.jackson.dataformat.csv.CsvSchema
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.regex.Pattern

/**
 * Service responsible for retrieving, parsing, transforming, and caching Moodle logs into domain entries.
 *
 * Fetches raw CSV logs via [LogClient], deserializes entries into [MoodleLogEntry] objects,
 * extracts structured attributes via [LogMapper], caches parsed entries isolated per user via
 * [User.uid], and logs a summary warning report for any unmapped log events encountered.
 *
 * @property logClient HTTP client for fetching raw Moodle logs.
 * @property logMapper mapper for extracting typed attributes from log descriptions.
 * @property csvMapper CSV mapper for deserializing raw log payloads.
 *
 * @see LogClient
 * @see LogMapper
 * @see LogEntry
 * @see CacheRegion
 */
@Service
@RegisterReflection(
  classes = [MoodleLogEntry::class],
  memberCategories = [MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS],
)
@ImportHttpServices(LogClient::class)
class LogService(
  private val logClient: LogClient,
  private val logMapper: LogMapper,
  private val csvMapper: CsvMapper,
) {
  /**
   * Accumulator record for unmapped log event occurrences.
   *
   * @property description sample log description that failed to match any template.
   * @property patterns available templates registered for the component/event pair.
   * @property occurrences total number of times this unmapped event was encountered.
   */
  private data class UnmappedEventStat(
    val description: String,
    val patterns: Set<Pattern>,
    var occurrences: Int = 0,
  )

  /**
   * Read-only map of unmapped event statistics keyed by `(component, event)`.
   */
  private typealias StatsMap = Map<Pair<String, String>, UnmappedEventStat>

  /**
   * Mutable map of unmapped event statistics keyed by `(component, event)`.
   */
  private typealias MutableStatsMap = MutableMap<Pair<String, String>, UnmappedEventStat>

  /**
   * Logger instance.
   */
  private val logger = KotlinLogging.logger {}

  /**
   * Formatter for parsing Moodle log timestamp strings.
   */
  private val dateTimeFormatter = DateTimeFormatter.ofPattern("d/M/yy, H:mm[:ss]", Locale.ROOT)

  /**
   * Resolves structured attributes for this Moodle log entry, recording statistics if unmapped.
   *
   * @param stats mutable accumulator map for tracking unmapped events.
   * @return map of extracted attributes, or an empty map if no template matched.
   */
  private fun MoodleLogEntry.resolveAttributes(stats: MutableStatsMap): Map<String, Any> =
    when (val result = logMapper.map(component, eventname, description)) {
      is MappingResult.Mapped -> {
        result.attributes
      }

      // Increment occurrence count for unmapped component/event pairs and return empty attributes.
      is MappingResult.Unmapped -> {
        stats
          .getOrPut(Pair(component, eventname)) {
            UnmappedEventStat(result.description, result.patterns)
          }.occurrences++

        emptyMap()
      }
    }

  /**
   * Converts this Moodle log entry into a domain [LogEntry].
   *
   * @param formatter date-time formatter configured with the target time zone.
   * @param attributes extracted structured attributes.
   * @return mapped domain log entry.
   */
  private fun MoodleLogEntry.toLogEntry(
    formatter: DateTimeFormatter,
    attributes: Map<String, Any>,
  ) = LogEntry(
    timestamp = ZonedDateTime.parse(time, formatter).toEpochSecond(),
    component = component,
    event = eventname,
    origin = origin,
    ipAddress = ipaddress,
    attributes = attributes,
  )

  /**
   * Logs a warning report summarizing all unmapped events sorted by descending occurrence count.
   *
   * @param stats collected unmapped event statistics.
   */
  private fun logReport(stats: StatsMap) {
    if (stats.isNotEmpty()) {
      logger.warn {
        stats.entries.sortedByDescending { it.value.occurrences }.joinToString("\n") { (key, stat) ->
          """
          |
          | Event: [$key] (${stat.occurrences} occurrences)
          | - Description: ${stat.description}
          | - Templates (${stat.patterns.size}):
          | ${stat.patterns.joinToString("\n") { it.pattern() }}
          """.trimMargin()
        }
      }
    }
  }

  /**
   * Parses the CSV response body into a lazy sequence of [T], stripping any leading UTF-8 BOM character.
   *
   * @return sequence of deserialized [T] instances.
   */
  private inline fun <reified T> ResponseEntity<String>.csvToSequence(): Sequence<T> =
    csvMapper
      .readerFor(T::class.java)
      .with(CsvSchema.emptySchema().withHeader())
      .readValues<T>(body?.removePrefix("\uFEFF"))
      .asSequence()

  /**
   * Retrieves, transforms, and caches course logs (including `403 Forbidden` outcomes)
   * into domain [LogEntry] objects in [user]'s timezone.
   *
   * @param id course identifier.
   * @param user authenticated domain user providing identity and target timezone.
   * @return [CachedOutcome.Allowed] with log entries, or [CachedOutcome.Forbidden] if denied.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_LOGS],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CourseScopeKey(#user.uid, #id)",
  )
  fun getLogs(
    id: Int,
    user: User,
  ): CachedOutcome<List<LogEntry>> =
    catchForbidden {
      val stats: MutableStatsMap = mutableMapOf()
      val formatter = dateTimeFormatter.withZone(user.timezone)

      val logEntries =
        logClient
          .getLogs(id)
          .csvToSequence<MoodleLogEntry>()
          .map { it.toLogEntry(formatter, it.resolveAttributes(stats)) }
          .toList()

      logReport(stats)

      logEntries
    }
}
