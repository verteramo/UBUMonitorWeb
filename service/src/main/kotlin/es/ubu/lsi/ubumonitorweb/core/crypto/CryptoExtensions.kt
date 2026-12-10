/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.crypto

import java.nio.charset.Charset
import java.security.MessageDigest
import java.util.HexFormat

/**
 * Extension properties and functions for cryptographic hashing and binary encoding.
 */
object CryptoExtensions {
  /**
   * Computes a cryptographic digest of this byte array using the specified [algorithm].
   *
   * @param algorithm standard JCA message digest algorithm name (e.g., `"SHA-256"`, `"MD5"`).
   * @return resulting hash bytes.
   */
  fun ByteArray.digest(algorithm: String): ByteArray = MessageDigest.getInstance(algorithm).digest(this)

  /**
   * Computes a cryptographic digest of this string encoded with [charset] using the specified [algorithm].
   *
   * @param algorithm standard JCA message digest algorithm name (e.g., `"SHA-256"`, `"MD5"`).
   * @param charset character encoding used to convert the string to bytes (defaults to UTF-8).
   * @return resulting hash bytes.
   */
  fun String.digest(
    algorithm: String,
    charset: Charset = Charsets.UTF_8,
  ): ByteArray = toByteArray(charset).digest(algorithm)

  /**
   * Computes the 128-bit MD5 digest of this string encoded with [charset].
   *
   * @param charset character encoding used to convert the string to bytes (defaults to UTF-8).
   * @return 128-bit MD5 hash bytes.
   */
  fun String.md5(charset: Charset = Charsets.UTF_8): ByteArray = digest("MD5", charset)

  /**
   * Computes the 256-bit SHA-256 digest of this string encoded with [charset].
   *
   * @param charset character encoding used to convert the string to bytes (defaults to UTF-8).
   * @return 256-bit SHA-256 hash bytes.
   */
  fun String.sha256(charset: Charset = Charsets.UTF_8): ByteArray = digest("SHA-256", charset)

  /**
   * Lowercase hexadecimal string representation of this byte array.
   */
  val ByteArray.hexString: String get() = HexFormat.of().formatHex(this)
}
