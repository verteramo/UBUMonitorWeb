/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

/**
 * Annotation for wrapping a collection of request argument maps into a list of indexed request
 * envelopes (`index`, `methodname`, `args`) expected by Moodle's AJAX service endpoints
 * (`/lib/ajax/service.php` and `/lib/ajax/service-nologin.php`).
 *
 * The `methodname` entry is resolved automatically by
 * [es.ubu.lsi.ubumonitorweb.core.client.provider.FunctionProvider] from the declaring client
 * interface and target method name. Serialization format (such as JSON) is determined by the
 * client profile configuration, not by this annotation.
 *
 * ```kotlin
 * @ClientProfile("profile")
 * interface ExampleServiceClient {
 *   @PostExchange
 *   fun doAction(
 *     @AjaxRequestCollection
 *     requests: Collection<Map<String, Any?>> = listOf(emptyMap()),
 *   ): List<MoodleAjaxResponse<Any>>
 * }
 * ```
 *
 * Produces the following request body structure (serialized as JSON objects):
 *
 * ```json
 * [
 *   {
 *     "index": 0,
 *     "methodname": "example_service_do_action",
 *     "args": {}
 *   }
 * ]
 * ```
 *
 * @see AjaxRequestCollectionArgumentResolver
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.FunctionProvider
 */
@Target(AnnotationTarget.VALUE_PARAMETER)
annotation class AjaxRequestCollection
