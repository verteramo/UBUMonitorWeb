/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.report

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.domain.LogEntry
import es.ubu.lsi.ubumonitorweb.moodle.client.web.ReportClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleLogEntry
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.annotation.RegisterReflection
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import tools.jackson.dataformat.csv.CsvMapper
import tools.jackson.dataformat.csv.CsvSchema
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.regex.Pattern

/**
 * Service responsible for retrieving, parsing, and transforming Moodle activity log entries into domain entries.
 *
 * Fetches raw CSV log entries via [ReportClient], deserializes rows into [MoodleLogEntry] objects,
 * extracts structured attributes via [LogMapper], logs a summary warning report for any
 * unmapped log events encountered, and guarantees descending chronological ordering by [LogEntry.timestamp].
 *
 * @property reportClient HTTP client for fetching raw Moodle log entries.
 * @property logMapper mapper for extracting typed attributes from log descriptions.
 * @property csvMapper CSV mapper for deserializing raw CSV payloads.
 *
 * @see ReportClient
 * @see LogMapper
 * @see LogEntry
 */

@Service
@Loggable
@RegisterReflection(
  classes = [MoodleLogEntry::class],
  memberCategories = [MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS],
)
@ImportHttpServices(
  ReportClient::class,
)
class ReportService(
  private val reportClient: ReportClient,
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
   * Converts this Moodle log entry DTO into a domain [LogEntry].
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
   * Retrieves and transforms course log entries into domain [LogEntry] objects localized to [timezone],
   * optionally restricted to entries occurring at or after [sinceTimestamp], and guaranteed to be ordered
   * by descending [LogEntry.timestamp].
   *
   * @param id Moodle course identifier.
   * @param timezone target time zone used to parse log timestamps into epoch seconds.
   * @param sinceTimestamp optional inclusive Unix timestamp (in seconds) used to fetch incremental log entries.
   * @return list of parsed domain [LogEntry] items sorted by descending timestamp.
   */
  fun getLogEntries(
    id: Int,
    timezone: ZoneId,
    sinceTimestamp: Long? = null,
  ): List<LogEntry> {
    val stats: MutableStatsMap = mutableMapOf()
    val formatter = dateTimeFormatter.withZone(timezone)
    var previousTimestamp = Long.MAX_VALUE
    var isDescending = true

    val logEntries =
      reportClient
        .getLogEntries(id, date = sinceTimestamp)
        .csvToSequence<MoodleLogEntry>()
        .map { rawEntry ->
          rawEntry.toLogEntry(formatter, rawEntry.resolveAttributes(stats)).also { entry ->
            if (isDescending && entry.timestamp > previousTimestamp) {
              isDescending = false
            }
            previousTimestamp = entry.timestamp
          }
        }.filter { entry -> sinceTimestamp == null || entry.timestamp >= sinceTimestamp }
        .toList()
        .let { entries -> if (isDescending) entries else entries.sortedByDescending { it.timestamp } }

    logReport(stats)

    return logEntries
  }
}
