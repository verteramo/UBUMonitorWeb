/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.persistence

import org.dizitart.no2.Nitrite
import org.dizitart.no2.filters.FluentFilter.where
import org.dizitart.no2.repository.ObjectRepository

/**
 * Nitrite-backed implementation of [DocumentRepository] wrapping an [ObjectRepository].
 *
 * @param T entity type stored in the underlying Nitrite collection.
 * @param nitrite active embedded [Nitrite] database instance.
 * @param type runtime class of [T] used to resolve the target collection.
 */
class NitriteDocumentRepository<T : Any>(
  nitrite: Nitrite,
  type: Class<T>,
) : DocumentRepository<T> {
  private val collection: ObjectRepository<T> = nitrite.getRepository(type)

  /**
   * Retrieves all persisted entities in the underlying Nitrite collection.
   *
   * @return list containing every stored entity.
   */
  override fun findAll(): List<T> = collection.find().toList()

  /**
   * Retrieves an entity by its unique identifier.
   *
   * @param id unique identifier of the entity.
   * @return matching entity, or `null` if no record exists for [id].
   */
  override fun findById(id: String): T? = collection.getById(id)

  /**
   * Retrieves all entities where the given [field] equals [value].
   *
   * @param field name of the indexed or stored property to filter on.
   * @param value target value to match.
   * @return list of matching entities.
   */
  override fun findBy(
    field: String,
    value: Any,
  ): List<T> = collection.find(where(field).eq(value)).toList()

  /**
   * Persists the given [entity], inserting a new record or replacing an existing one (upsert).
   *
   * @param entity entity instance to persist.
   */
  override fun save(entity: T) {
    collection.update(entity, true)
  }

  /**
   * Deletes the entity associated with the given [id], if present.
   *
   * @param id unique identifier of the entity to remove.
   */
  override fun deleteById(id: String) {
    collection.remove(where("id").eq(id))
  }
}
