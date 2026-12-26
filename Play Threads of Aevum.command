#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Node.js is required to play locally, but was not found on this Mac."
  echo "Please install Node.js LTS from: https://nodejs.org/"
  echo "After installing Node.js, double-click this file again."
  echo ""
  read -r -p "Press Enter to close..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing game dependencies for first-time setup..."
  npm install
fi

if [ ! -f "dist/index.html" ]; then
  echo "Preparing local game build..."
  npm run build
fi

echo ""
echo "Starting Threads of Aevum locally in your browser..."
echo "Keep this window open while playing, and close it when you are done."
echo ""
npm run preview -- --open
