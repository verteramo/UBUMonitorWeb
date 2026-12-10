/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.locale

import org.springframework.context.MessageSource
import org.springframework.context.i18n.LocaleContextHolder
import org.springframework.stereotype.Service

/**
 * Service for resolving internationalized messages using Spring's [MessageSource].
 *
 * Automatically resolves messages based on the current request's locale managed by [LocaleContextHolder].
 *
 * @property messageSource underlying message source for retrieving localized text.
 *
 * @see MessageSource
 * @see LocaleContextHolder
 */
@Service
class I18nService(
  private val messageSource: MessageSource,
) {
  /**
   * Resolves a localized message for the given [message] definition and optional formatting [args].
   *
   * Allows invoking instances of this service directly as a function (e.g., `i18n(Message.WELCOME)`).
   *
   * @param message message definition containing the localization code.
   * @param args optional arguments to format placeholders within the resolved message.
   * @return localized and formatted message string.
   */
  operator fun invoke(
    message: Message,
    vararg args: Any,
  ): String = messageSource.getMessage(message.code, args, LocaleContextHolder.getLocale())
}
