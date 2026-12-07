#!/usr/bin/env bash
set -euo pipefail

VERSION="$1"
TARGET_OS="$2"

mkdir -p dist/package
ZIP_NAME="$(pwd)/dist/ubumonitorweb-${VERSION}-tauri-${TARGET_OS}.zip"

# Copia el ejecutable principal y librerías en target/release
find tauri/target/release -maxdepth 1 -type f \
  ! -name "*.d" ! -name "*.pdb" ! -name "*.lib" ! -name "*.exp" \
  -exec cp {} dist/package/ \;

# Incluye los binarios del sidecar preparados para Tauri
if [ -d "tauri/binaries" ]; then
  cp -r tauri/binaries/* dist/package/
fi

cd dist/package
if [ "${RUNNER_OS:-}" == "Windows" ]; then
  7z a -tzip "$ZIP_NAME" ./*
else
  zip -r "$ZIP_NAME" ./*
fi
