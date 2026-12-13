#!/usr/bin/env bash
# UrbanMove Taxi - installs dependencies (first run only) and opens the menu
set -e

# always run from this script's folder
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js not found. Install it from https://nodejs.org and try again."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies..."
  npm install
fi

npm start
