// /*
// * This file is part of UBUMonitorWeb.
// *
// * @author Marcelo Verteramo Pérsico
// */
//
// package es.ubu.lsi.ubumonitorweb.feature.course
//
// import es.ubu.lsi.ubumonitorweb.core.cache.CacheService
// import es.ubu.lsi.ubumonitorweb.core.concurrent.VirtualThreadExecutor
// import es.ubu.lsi.ubumonitorweb.core.logs.LogRecordService
// import es.ubu.lsi.ubumonitorweb.core.system.MarkdownService
// import es.ubu.lsi.ubumonitorweb.moodle.client.CoreBadgesClient
// import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCourseClient
// import es.ubu.lsi.ubumonitorweb.moodle.client.CoreEnrolClient
// import io.mockk.every
// import io.mockk.mockk
// import io.mockk.verify
// import org.junit.jupiter.api.Assertions.assertEquals
// import org.junit.jupiter.api.Test
// import org.springframework.http.HttpStatus
// import org.springframework.web.client.HttpClientErrorException
// import java.time.ZoneId
//
// /**
// * Unit tests for [CourseService] orchestration, partitioned caching, and graceful degradation.
// */
// class CourseServiceTest {
//  private val coreEnrolClient = mockk<CoreEnrolClient>()
//  private val coreCourseClient = mockk<CoreCourseClient>()
//  private val coreBadgesClient = mockk<CoreBadgesClient>()
//  private val logRecordService = mockk<LogRecordService>()
//  private val markdownService = MarkdownService()
//  private val cacheService = CacheService()
//  private val executor = VirtualThreadExecutor()
//
//  private val courseService =
//    CourseService(
//      coreEnrolClient,
//      coreCourseClient,
//      coreBadgesClient,
//      logRecordService,
//      markdownService,
//      cacheService,
//      executor,
//    )
//
//  /**
//   * Verifies that [CourseService.getCourse] degrades gracefully to empty collections
//   * when Moodle sub-resources fail with `403 Forbidden`, caching the partial snapshot.
//   */
//  @Test
//  fun `getCourse degrades gracefully when sections or logs return 403`() {
//    every { coreEnrolClient.getEnrolledUsers(10) } returns emptyList()
//    every { coreCourseClient.getContents(10) } throws HttpClientErrorException(HttpStatus.FORBIDDEN)
//    every { logRecordService.getLogRecords(10, any()) } throws HttpClientErrorException(HttpStatus.FORBIDDEN)
//
//    val dataset = courseService.getCourse("uid-1", 10, "https://moodle.example.com", ZoneId.of("UTC"))
//
//    assertEquals(emptyList<Any>(), dataset.participants)
//    assertEquals(emptyList<Any>(), dataset.sections)
//    assertEquals(emptyList<Any>(), dataset.logRecords)
//    verify(exactly = 1) { coreCourseClient.getContents(10) }
//  }
// }
