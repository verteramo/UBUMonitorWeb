/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.crypto

/**
 * Contract for stateless symmetric encryption and decryption strategies.
 *
 * @see AesGcmStrategy
 */
interface CipherStrategy {
  /**
   * Encrypts plaintext [data] using the provided symmetric [key].
   *
   * @param data plaintext bytes to encrypt.
   * @param key symmetric encryption key bytes.
   * @return encrypted payload bytes.
   */
  fun encrypt(
    data: ByteArray,
    key: ByteArray,
  ): ByteArray

  /**
   * Decrypts [encryptedData] using the provided symmetric [key].
   *
   * @param encryptedData encrypted payload bytes.
   * @param key symmetric decryption key bytes.
   * @return decrypted plaintext bytes.
   */
  fun decrypt(
    encryptedData: ByteArray,
    key: ByteArray,
  ): ByteArray
}
