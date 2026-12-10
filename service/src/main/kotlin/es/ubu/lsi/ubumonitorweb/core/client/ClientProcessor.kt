/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProperties.Profile.Provider.Location
import jakarta.servlet.http.HttpServletRequest
import org.springframework.context.ApplicationContext
import org.springframework.core.MethodParameter
import org.springframework.core.annotation.AnnotatedElementUtils
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.stereotype.Component
import org.springframework.web.bind.annotation.CookieValue
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.util.DefaultUriBuilderFactory
import java.lang.reflect.AnnotatedElement
import java.lang.reflect.Method

/**
 * Processor for injecting [ClientProfile] profile metadata into outgoing [HttpRequestValues].
 *
 * Resolves static configuration values, dynamic [PropertyProvider] beans, forwarded headers,
 * and body serialization rules defined in [ClientProperties] for the target profile.
 *
 * @param request incoming HTTP servlet request.
 * @param context Spring application context for resolving property provider beans.
 * @param properties global HTTP client configuration properties.
 *
 * @see ClientProfile
 * @see ClientProperties
 * @see PropertyProvider
 */
@Component
class ClientProcessor(
  private val request: HttpServletRequest,
  private val context: ApplicationContext,
  private val properties: ClientProperties,
) : HttpRequestValues.Processor {
  companion object {
    /**
     * Resolves the HTTP parameter name for request injection.
     *
     * Infers the name from [RequestHeader], [RequestParam], or [CookieValue] annotations,
     * falling back to [MethodParameter.getParameterName].
     *
     * ```kotlin
     * @RequestParam("httpParamName") paramName: String // -> "httpParamName"
     * @RequestParam paramName: String                  // -> "paramName"
     * ```
     */
    val MethodParameter.httpParamName: String?
      get() =
        (
          getParameterAnnotation(RequestHeader::class.java)?.run { value.ifBlank { name } }
            ?: getParameterAnnotation(RequestParam::class.java)?.run { value.ifBlank { name } }
            ?: getParameterAnnotation(CookieValue::class.java)?.run { value.ifBlank { name } }
        )?.takeIf { it.isNotBlank() } ?: parameterName
  }

  /**
   * Profile name declared on the annotated element, or `null` if absent.
   */
  private val AnnotatedElement.profileName: String?
    get() =
      AnnotatedElementUtils.getMergedAnnotation(this, ClientProfile::class.java)?.profileName?.takeIf {
        it.isNotBlank()
      }

  /**
   * Whether this string represents the `Content-Type` header (case-insensitive).
   */
  private val String.isContentTypeHeader: Boolean
    get() = equals(HttpHeaders.CONTENT_TYPE, ignoreCase = true)

  /**
   * Whether this method parameter represents the `Content-Type` header.
   */
  private val MethodParameter.isContentTypeHeader: Boolean
    get() =
      getParameterAnnotation(RequestHeader::class.java)
        ?.let { it.value.ifBlank { it.name } }
        ?.ifBlank { parameterName }
        ?.isContentTypeHeader ?: false

  /**
   * Resolved `Content-Type` header extracted from static map entries, or `null` if not provided.
   */
  private val Map<String, String>.headerContentType: String?
    get() = entries.firstOrNull { it.key.isContentTypeHeader }?.value

  /**
   * Resolved `Content-Type` header extracted from method arguments, or `null` if not provided.
   */
  private val Map<MethodParameter, Any?>.paramContentType: String?
    get() = entries.firstOrNull { it.key.isContentTypeHeader }?.value?.toString()

  /**
   * Forwarded `Content-Type` header from the incoming request, or `null` if not configured for forwarding.
   */
  private val ClientProperties.Profile.forwardedContentType: String?
    get() = forwardHeaders.firstOrNull { it.isContentTypeHeader }?.let { request.getHeader(it) }

  /**
   * Whether the media type string includes [MediaType.APPLICATION_JSON].
   */
  private val String.isJsonMediaType: Boolean
    get() = MediaType.parseMediaType(this).includes(MediaType.APPLICATION_JSON)

  /**
   * Populates the outgoing request values using the metadata from the resolved client profile.
   *
   * If the profile is not defined in the configuration, the application must fail fast
   * at startup rather than silently proceeding with an unconfigured client. See the `init`
   * block in [ClientProperties] for related inheritance validation.
   *
   * @param method target client interface method.
   * @param parameters method parameter descriptors.
   * @param arguments method invocation arguments.
   * @param requestValues builder for the outgoing HTTP request values.
   */
  override fun process(
    method: Method,
    parameters: Array<out MethodParameter>,
    arguments: Array<out Any?>,
    requestValues: HttpRequestValues.Builder,
  ) {
    method
      .run { profileName ?: declaringClass.profileName }
      ?.let { properties[it] }
      ?.let { profile ->
        // Map method parameters to their runtime arguments.
        val paramsMap = parameters.zip(arguments).toMap()

        // Set the HTTP method (defaulting to GET).
        requestValues.setHttpMethod(profile.method ?: HttpMethod.GET)

        /*
         * Site URL resolution and configuration:
         * 1. Retrieve the site URL provider bean.
         * 2. Resolve it using the method and parameter map.
         * 3. Convert the resolved value to a string and append the profile endpoint.
         * 4. Build a DefaultUriBuilderFactory and assign it to requestValues.
         */
        profile.siteUrlProvider
          ?.let { context.getBean(it) }
          ?.invoke(method, paramsMap)
          ?.toString()
          ?.let { it + profile.endpoint }
          ?.let { DefaultUriBuilderFactory(it) }
          ?.let { requestValues.setUriBuilderFactory(it) }

        // Inject static headers and cookies directly into the outgoing request.
        profile.headers.forEach(requestValues::addHeader)
        profile.cookies.forEach(requestValues::addCookie)

        /*
         * Accumulate static and dynamic parameters in a mutable map before deciding how to
         * serialize them based on the resolved Content-Type:
         * - Query/form parameters: added as standard request parameters.
         * - application/json (on POST): serialized as a JSON object (or singleton list) in the body.
         */
        val params = profile.params.toMutableMap()
        val contentType =
          paramsMap.paramContentType ?: profile.forwardedContentType ?: profile.headers.headerContentType

        /*
         * Dynamic property injection via providers:
         * Headers and cookies are added immediately, while parameters are accumulated in the map.
         * If the method signature defines a parameter with the same HTTP name, the method argument
         * takes precedence and the provider is skipped.
         */
        profile.providers.forEach { (name, provider) ->
          if (parameters.none { it.httpParamName == name }) {
            context.getBean(provider.bean).invoke(method, paramsMap)?.let {
              when (provider.location) {
                Location.HEADER -> requestValues.addHeader(name, it.toString())
                Location.COOKIE -> requestValues.addCookie(name, it.toString())
                Location.PARAM -> params[name] = it
              }
            }
          }
        }

        // Serialize parameters as a JSON body for JSON POST requests; otherwise add as request parameters.
        if (requestValues.httpMethod == HttpMethod.POST && contentType?.isJsonMediaType == true) {
          requestValues.setBodyValue(if (profile.multiple == true) listOf(params) else params)
        } else {
          params.forEach { (name, value) -> requestValues.addRequestParameter(name, value.toString()) }
        }

        // Forward configured headers from the incoming servlet request when present.
        profile.forwardHeaders.forEach { name ->
          request.getHeader(name)?.takeIf { it.isNotBlank() }?.let { value ->
            requestValues.addHeader(name, value)
          }
        }

        // Store the target Method as a local request attribute for downstream interceptors.
        requestValues.addAttribute("Method", method)
      }
  }
}
