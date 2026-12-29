#!/bin/bash
# Creates a self-signed certificate for local use. Browsers show a warning for it.
# For the internal network, create both files with mkcert or your own authority instead.
set -euo pipefail
# Git Bash would rewrite "/CN=localhost" as a Windows path
export MSYS_NO_PATHCONV=1

cd "$(dirname "$0")/.."
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  -keyout certs/localhost-key.pem -out certs/localhost.pem
