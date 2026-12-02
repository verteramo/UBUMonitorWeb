/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import es.ubu.lsi.ubumonitorweb.domain.User

/**
 * Contract implemented by all user-scoped cache keys to support bulk user eviction.
 *
 * @property uid canonical SHA-256 user identifier ([User.uid]).
 */
sealed interface UserScopedKey {
  val uid: String
}

/**
 * Contract implemented by course-scoped cache keys to support per-course invalidation.
 *
 * @property courseId Moodle course identifier.
 */
sealed interface CourseScopedKey : UserScopedKey {
  val courseId: Int
}

/**
 * Cache key isolating user-level resources (such as enrolled courses or badges) by [uid].
 *
 * @property uid canonical SHA-256 user identifier ([User.uid]).
 */
data class UserScopeKey(
  override val uid: String,
) : UserScopedKey {
  companion object {
    /** Creates a [UserScopeKey] from [user]. */
    fun from(user: User): UserScopeKey = UserScopeKey(user.uid)
  }
}

/**
 * Cache key isolating course-level resources (participants, sections, grades, events, logs)
 * by [uid] and [courseId].
 *
 * @property uid canonical SHA-256 user identifier ([User.uid]).
 * @property courseId Moodle course identifier.
 */
data class CourseScopeKey(
  override val uid: String,
  override val courseId: Int,
) : CourseScopedKey {
  companion object {
    /** Creates a [CourseScopeKey] from [user] and [courseId]. */
    fun from(
      user: User,
      courseId: Int,
    ): CourseScopeKey = CourseScopeKey(user.uid, courseId)
  }
}

/**
 * Cache key isolating activity completion statuses by requester [uid], [courseId], and [targetUserId].
 *
 * @property uid canonical SHA-256 requester identifier ([User.uid]).
 * @property courseId Moodle course identifier.
 * @property targetUserId Moodle user identifier whose completion statuses are queried.
 */
data class CompletionScopeKey(
  override val uid: String,
  override val courseId: Int,
  val targetUserId: Int,
) : CourseScopedKey {
  companion object {
    /** Creates a [CompletionScopeKey] from [user], [courseId], and [targetUserId]. */
    fun from(
      user: User,
      courseId: Int,
      targetUserId: Int,
    ): CompletionScopeKey = CompletionScopeKey(user.uid, courseId, targetUserId)
  }
}
