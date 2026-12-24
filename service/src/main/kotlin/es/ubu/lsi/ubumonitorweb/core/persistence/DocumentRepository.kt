/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.persistence

/**
 * Storage-agnostic repository contract for key-based and field-based persistence operations.
 *
 * @param T entity type managed by this repository.
 */
interface DocumentRepository<T : Any> {
  /**
   * Retrieves all persisted entities in this repository.
   *
   * @return list containing every stored entity.
   */
  fun findAll(): List<T>

  /**
   * Retrieves an entity by its unique identifier.
   *
   * @param id unique identifier of the entity.
   * @return the matching entity, or `null` if no record exists for [id].
   */
  fun findById(id: String): T?

  /**
   * Retrieves all entities where the given [field] equals [value].
   *
   * @param field name of the indexed or stored property to filter on.
   * @param value target value to match.
   * @return list of matching entities.
   */
  fun findBy(
    field: String,
    value: Any,
  ): List<T>

  /**
   * Persists the given [entity], inserting a new record or replacing an existing one (upsert).
   *
   * @param entity entity instance to persist.
   */
  fun save(entity: T)

  /**
   * Deletes the entity associated with the given [id], if present.
   *
   * @param id unique identifier of the entity to remove.
   */
  fun deleteById(id: String)
}
