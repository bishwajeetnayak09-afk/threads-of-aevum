#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Node.js is required to play locally, but was not found."
  echo "Please install Node.js LTS from: https://nodejs.org/"
  echo ""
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
echo "Keep this terminal open while playing, and press Ctrl+C when done."
echo ""
npm run preview -- --open
