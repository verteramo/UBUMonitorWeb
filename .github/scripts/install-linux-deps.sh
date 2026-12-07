#!/usr/bin/env bash
#
# This file is part of UBUMonitorWeb.
#
# @author Marcelo Verteramo Pérsico
#

# Installs required system and WebKitGTK dependencies for building Tauri on Ubuntu/Debian.

set -euo pipefail

sudo apt-get update
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
