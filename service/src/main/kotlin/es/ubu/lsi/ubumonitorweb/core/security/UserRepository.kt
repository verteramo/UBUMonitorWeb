/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository

/**
 * Spring Data JPA repository for managing [UserEntity] persistence.
 *
 * @see UserEntity
 * @see UserService
 */
@Repository
interface UserRepository : JpaRepository<UserEntity, String>
