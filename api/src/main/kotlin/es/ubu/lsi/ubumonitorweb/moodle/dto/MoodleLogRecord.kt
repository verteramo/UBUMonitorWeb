/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

import com.fasterxml.jackson.annotation.JsonProperty

/**
 * Raw CSV row DTO representing an activity log record exported by Moodle.
 *
 * @property time formatted timestamp string from the CSV `Time` column.
 * @property component Moodle component name from the CSV `Component` column.
 * @property eventname event name from the CSV `Event name` column.
 * @property description raw event description from the CSV `Description` column.
 * @property origin request origin source from the CSV `Origin` column.
 * @property ipaddress client IP address from the CSV `IP address` column.
 */
data class MoodleLogRecord(
  @JsonProperty("Time") val time: String,
  @JsonProperty("Component") val component: String,
  @JsonProperty("Event name") val eventname: String,
  @JsonProperty("Description") val description: String,
  @JsonProperty("Origin") val origin: String,
  @JsonProperty("IP address") val ipaddress: String,
)
