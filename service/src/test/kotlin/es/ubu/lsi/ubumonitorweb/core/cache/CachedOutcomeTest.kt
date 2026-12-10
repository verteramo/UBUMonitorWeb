// /*
// * This file is part of UBUMonitorWeb.
// *
// * @author Marcelo Verteramo Pérsico
// */
//
// package es.ubu.lsi.ubumonitorweb.core.cache
//
// import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.catchClientError
// import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.getOrDefault
// import org.junit.jupiter.api.Assertions.assertEquals
// import org.junit.jupiter.api.Assertions.assertThrows
// import org.junit.jupiter.api.Test
// import org.springframework.http.HttpStatus
// import org.springframework.web.client.HttpClientErrorException
//
// /**
// * Unit tests for [CachedOutcome] negative-caching helpers and fallback extensions.
// */
// class CachedOutcomeTest {
//  /**
//   * Verifies that non-401 client errors (e.g., `404 Not Found`) are captured as [CachedOutcome.ClientError]
//   * and resolve to the configured fallback value via [getOrDefault].
//   */
//  @Test
//  fun `catchClientError captures 404 and returns fallback value`() {
//    val outcome =
//      catchClientError<List<String>> {
//        throw HttpClientErrorException(HttpStatus.NOT_FOUND)
//      }
//
//    assertEquals(emptyList<String>(), outcome.getOrDefault(emptyList()))
//  }
//
//  /**
//   * Verifies that `401 Unauthorized` exceptions are not swallowed by [catchClientError]
//   * so session expiration can propagate to the security layer.
//   */
//  @Test
//  fun `catchClientError rethrows 401 Unauthorized`() {
//    assertThrows(HttpClientErrorException::class.java) {
//      catchClientError<String> {
//        throw HttpClientErrorException(HttpStatus.UNAUTHORIZED)
//      }
//    }
//  }
// }
