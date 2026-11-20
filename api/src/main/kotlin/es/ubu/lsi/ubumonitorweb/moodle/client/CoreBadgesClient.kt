package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.Client
import org.springframework.web.service.annotation.PostExchange

@Client("webservice-client")
interface CoreBadgesClient {
  @PostExchange
  fun getUserBadges(): Any
}
