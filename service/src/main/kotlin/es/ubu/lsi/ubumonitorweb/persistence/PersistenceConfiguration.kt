/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.persistence

import es.ubu.lsi.ubumonitorweb.core.persistence.DocumentRepository
import es.ubu.lsi.ubumonitorweb.core.persistence.NitriteDocumentRepository
import org.dizitart.no2.Nitrite
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * Spring configuration exposing storage-agnostic [DocumentRepository] beans
 * for the application's persisted document types.
 *
 * @param nitrite active embedded [Nitrite] database instance.
 */
@Configuration
class PersistenceConfiguration(
  private val nitrite: Nitrite,
) {
  /**
   * Exposes a [DocumentRepository] for [UserDocument] entities.
   *
   * @return repository for managing global user records.
   */
  @Bean
  fun userRepository(): DocumentRepository<UserDocument> = NitriteDocumentRepository(nitrite, UserDocument::class.java)

  /**
   * Exposes a [DocumentRepository] for [SiteDocument] entities.
   *
   * @return repository for managing site-scoped encrypted session vaults.
   */
  @Bean
  fun siteRepository(): DocumentRepository<SiteDocument> = NitriteDocumentRepository(nitrite, SiteDocument::class.java)

  /**
   * Exposes a [DocumentRepository] for [CourseDocument] entities.
   *
   * @return repository for managing encrypted course dataset snapshots.
   */
  @Bean
  fun courseRepository(): DocumentRepository<CourseDocument> =
    NitriteDocumentRepository(nitrite, CourseDocument::class.java)
}
