/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import org.springframework.http.HttpStatus
import org.springframework.security.core.AuthenticationException
import org.springframework.web.bind.annotation.ResponseStatus

/**
 * Authentication exception for signaling a conflicting or incomplete Moodle session state,
 * mapped to HTTP `409 Conflict`.
 *
 * @param message detail message describing the session conflict.
 *
 * @see AuthService
 */
@ResponseStatus(HttpStatus.CONFLICT)
class SessionConflictException(
  message: String,
) : AuthenticationException(message)
