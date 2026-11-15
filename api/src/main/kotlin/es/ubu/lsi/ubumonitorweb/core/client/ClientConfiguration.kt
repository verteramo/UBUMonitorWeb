/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import org.apache.hc.client5.http.config.ConnectionConfig
import org.apache.hc.client5.http.cookie.BasicCookieStore
import org.apache.hc.client5.http.cookie.CookieStore
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient
import org.apache.hc.client5.http.impl.classic.HttpClients
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder
import org.apache.hc.client5.http.io.HttpClientConnectionManager
import org.apache.hc.client5.http.ssl.ClientTlsStrategyBuilder
import org.apache.hc.client5.http.ssl.DefaultHostnameVerifier
import org.apache.hc.client5.http.ssl.NoopHostnameVerifier
import org.apache.hc.client5.http.ssl.TlsSocketStrategy
import org.apache.hc.client5.http.ssl.TrustAllStrategy
import org.apache.hc.core5.http.HttpRequestInterceptor
import org.apache.hc.core5.http.HttpResponseInterceptor
import org.apache.hc.core5.ssl.SSLContexts
import org.apache.hc.core5.util.Timeout
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.client.BufferingClientHttpRequestFactory
import org.springframework.http.client.ClientHttpRequestFactory
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory
import org.springframework.web.client.support.RestClientHttpServiceGroupConfigurer
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.service.invoker.HttpServiceArgumentResolver
import javax.net.ssl.HostnameVerifier
import javax.net.ssl.SSLContext

/**
 * Global HTTP client configuration.
 *
 * Wires HTTP client infrastructure, TLS settings, connection pooling,
 * and declarative HTTP service groups.
 *
 * @param properties HTTP client configuration properties.
 *
 * @see ClientProperties
 */
@Configuration
@EnableConfigurationProperties(ClientProperties::class)
class ClientConfiguration(
  private val properties: ClientProperties,
) {
  /**
   * Creates an in-memory [CookieStore] that synchronizes cookies across HTTP clients.
   *
   * @return in-memory cookie store instance.
   */
  @Bean
  fun cookieStore(): CookieStore = BasicCookieStore()

  /**
   * Builds the [SSLContext] based on the configured trust strategy.
   *
   * @return configured SSL context.
   */
  @Bean
  fun sslContext(): SSLContext =
    SSLContexts
      .custom()
      .apply {
        if (properties.factory.sslTrustStrategy == ClientProperties.FactoryProperties.SslTrustStrategy.TRUST_ALL) {
          loadTrustMaterial(TrustAllStrategy.INSTANCE)
        }
      }.build()

  /**
   * Resolves the [HostnameVerifier] based on the configured SSL trust strategy.
   *
   * @return configured hostname verifier.
   */
  @Bean
  fun hostnameVerifier(): HostnameVerifier =
    when (properties.factory.sslTrustStrategy) {
      ClientProperties.FactoryProperties.SslTrustStrategy.STRICT -> DefaultHostnameVerifier()
      ClientProperties.FactoryProperties.SslTrustStrategy.TRUST_ALL -> NoopHostnameVerifier.INSTANCE
    }

  /**
   * Creates the [TlsSocketStrategy] using the given SSL context and hostname verifier.
   *
   * @param sslContext SSL context.
   * @param hostnameVerifier hostname verifier.
   * @return configured TLS socket strategy.
   */
  @Bean
  fun tlsStrategy(
    sslContext: SSLContext,
    hostnameVerifier: HostnameVerifier,
  ): TlsSocketStrategy =
    ClientTlsStrategyBuilder
      .create()
      .setSslContext(sslContext)
      .setHostnameVerifier(hostnameVerifier)
      .buildClassic()

  /**
   * Configures the [HttpClientConnectionManager] with the TLS strategy and connection timeouts.
   *
   * @param tlsStrategy TLS socket strategy.
   * @return configured HTTP connection manager.
   */
  @Bean
  fun httpClientConnectionManager(tlsStrategy: TlsSocketStrategy): HttpClientConnectionManager {
    val connectionConfig =
      ConnectionConfig
        .custom()
        .setConnectTimeout(
          Timeout.of(properties.factory.connectionTimeout),
        ).build()

    return PoolingHttpClientConnectionManagerBuilder
      .create()
      .setTlsSocketStrategy(tlsStrategy)
      .setDefaultConnectionConfig(connectionConfig)
      .build()
  }

  /**
   * Builds a [CloseableHttpClient] wired with the connection manager, cookie store, and interceptors.
   *
   * @param connectionManager HTTP connection manager.
   * @param cookieStore cookie store.
   * @param requestInterceptors Apache HTTP request interceptors.
   * @param responseInterceptors Apache HTTP response interceptors.
   * @return configured Apache HTTP client.
   */
  @Bean
  fun httpClient(
    connectionManager: HttpClientConnectionManager,
    cookieStore: CookieStore,
    requestInterceptors: Collection<HttpRequestInterceptor>,
    responseInterceptors: Collection<HttpResponseInterceptor>,
  ): CloseableHttpClient =
    HttpClients
      .custom()
      .setConnectionManager(connectionManager)
      .setDefaultCookieStore(cookieStore)
      .apply {
        requestInterceptors.forEach(::addRequestInterceptorLast)
        responseInterceptors.forEach(::addResponseInterceptorLast)
      }.build()

  /**
   * Builds a [BufferingClientHttpRequestFactory] with configured read and connection request timeouts.
   *
   * @param httpClient Apache HTTP client.
   * @return buffered HTTP request factory.
   */
  @Bean
  fun clientHttpRequestFactory(httpClient: CloseableHttpClient): ClientHttpRequestFactory {
    val requestFactory =
      HttpComponentsClientHttpRequestFactory(httpClient).apply {
        setReadTimeout(properties.factory.readTimeout)
        setConnectionRequestTimeout(properties.factory.connectionTimeout)
      }
    return BufferingClientHttpRequestFactory(requestFactory)
  }

  /**
   * Configures HTTP service groups with the request factory, custom resolvers, processors, and interceptors.
   *
   * @param factory HTTP request factory.
   * @param resolvers custom argument resolvers.
   * @param processors request values processors.
   * @param interceptors Spring client request interceptors.
   * @return configured [RestClientHttpServiceGroupConfigurer].
   */
  @Bean
  fun clientGroupConfigurer(
    factory: ClientHttpRequestFactory,
    resolvers: List<HttpServiceArgumentResolver>,
    processors: List<HttpRequestValues.Processor>,
    interceptors: List<ClientHttpRequestInterceptor>,
  ) = RestClientHttpServiceGroupConfigurer { groups ->
    groups.forEachGroup { _, clientBuilder, factoryBuilder ->
      clientBuilder.requestFactory(factory).requestInterceptors { it.addAll(interceptors) }
      resolvers.forEach(factoryBuilder::customArgumentResolver)
      processors.forEach(factoryBuilder::httpRequestValuesProcessor)
    }
  }
}
