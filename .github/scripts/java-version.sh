#!/usr/bin/env bash
#
# This file is part of UBUMonitorWeb.
#
# @author Marcelo Verteramo Pérsico
#

# Extracts the Java version defined in the Gradle version catalog (libs.versions.toml).

set -euo pipefail

TOML_FILE="${1:-gradle/libs.versions.toml}"

if [[ ! -f "$TOML_FILE" ]]; then
  echo "Error: File $TOML_FILE not found" >&2
  exit 1
fi

JAVA_VERSION=$(sed -nE 's/^java[[:space:]]*=[[:space:]]*"([^"]+)".*/\1/p' "$TOML_FILE" | head -n1)

if [[ -z "$JAVA_VERSION" ]]; then
  echo "Error: Key 'java' not found in $TOML_FILE" >&2
  exit 1
fi

echo "$JAVA_VERSION"
