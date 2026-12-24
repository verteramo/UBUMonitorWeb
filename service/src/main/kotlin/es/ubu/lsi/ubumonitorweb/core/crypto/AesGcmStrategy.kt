/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.crypto

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.stereotype.Component
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Strategy for encrypting and decrypting data using the AES algorithm in GCM mode.
 *
 * Enabled by default or when the `umw.core.crypto.cipher-strategy` property is set to `aes-gcm`.
 * Prepends a random 12-byte initialization vector to the resulting ciphertext and authentication tag.
 *
 * @see CipherStrategy
 */
@Component
@ConditionalOnProperty(
  name = ["umw.core.crypto.cipher-strategy"],
  havingValue = "aes-gcm",
  matchIfMissing = true,
)
class AesGcmStrategy : CipherStrategy {
  /**
   * Initialization vector size in bytes.
   */
  private val ivSize = 12

  /**
   * Authentication tag length in bits.
   */
  private val tagLength = 128

  /**
   * Symmetric encryption algorithm name.
   */
  private val algorithm = "AES"

  /**
   * Cipher transformation specification.
   */
  private val transformation = "AES/GCM/NoPadding"

  /**
   * Encrypts [data] using AES-GCM, prepending a randomly generated initialization vector.
   *
   * @param data plaintext bytes to encrypt.
   * @param key symmetric encryption key bytes.
   * @return encrypted payload containing the initialization vector followed by the ciphertext and tag.
   */
  override fun encrypt(
    data: ByteArray,
    key: ByteArray,
  ): ByteArray {
    val secretKey = SecretKeySpec(key, algorithm)
    val iv = ByteArray(ivSize).apply { SecureRandom().nextBytes(this) }
    val cipher =
      Cipher.getInstance(transformation).apply { init(Cipher.ENCRYPT_MODE, secretKey, GCMParameterSpec(tagLength, iv)) }

    return iv + cipher.doFinal(data)
  }

  /**
   * Decrypts an AES-GCM [encryptedData] payload prefixed with its initialization vector.
   *
   * @param encryptedData encrypted bytes starting with the initialization vector.
   * @param key symmetric decryption key bytes.
   * @return decrypted plaintext bytes.
   */
  override fun decrypt(
    encryptedData: ByteArray,
    key: ByteArray,
  ): ByteArray {
    val secretKey = SecretKeySpec(key, algorithm)
    val iv = encryptedData.copyOfRange(0, ivSize)
    val cipherText = encryptedData.copyOfRange(ivSize, encryptedData.size)
    val cipher =
      Cipher.getInstance(transformation).apply { init(Cipher.DECRYPT_MODE, secretKey, GCMParameterSpec(tagLength, iv)) }

    return cipher.doFinal(cipherText)
  }
}
