#!/usr/bin/env bash
set -euo pipefail

if command -v libreoffice >/dev/null 2>&1 || command -v soffice >/dev/null 2>&1; then
  echo "LibreOffice is already installed."
  exit 0
fi

if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y --no-install-recommends libreoffice-calc libreoffice-core
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y libreoffice-calc
elif command -v apk >/dev/null 2>&1; then
  sudo apk add --no-cache libreoffice
elif command -v brew >/dev/null 2>&1; then
  brew install --cask libreoffice
else
  echo "Unsupported package manager; cannot install LibreOffice automatically." >&2
  exit 1
fi
