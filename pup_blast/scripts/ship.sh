#!/usr/bin/env bash
# The whole release in one command, on the Mac, from anywhere:
#   cd ~/as2/pup_blast && npm run ship
# Gets the latest code, checks it, builds the iPhone app, uploads it to App Store Connect,
# and sends the store text (every language). Submitting for review stays a click in App Store Connect.
set -euo pipefail
# Wrapped in a function so bash reads it all before git pull can change this file.
main() {
  cd "$(dirname "$0")/.."

  echo "== Dropping Xcode's local edits (the setup step below puts them back)"
  git checkout -- ios/
  rm -rf "ios/App/Pup Blast Stickers"

  echo "== Getting the latest code"
  git pull --ff-only

  echo "== Installing packages"
  npm install --no-audit --no-fund

  echo "== Checking the game (tests)"
  npm test --silent >/dev/null || { echo "Tests failed. Nothing was uploaded. Send Claude the output of: npm test"; exit 1; }

  echo "== Copying the game into the iPhone project"
  npx cap sync ios
  node scripts/ios-setup.mjs >/dev/null

  echo "== Building and uploading (takes a few minutes)"
  fastlane ship

  echo "== Sending the store text (all languages)"
  fastlane deliver

  echo
  echo "Done. Next, in App Store Connect: wait for the 'finished processing' email, pick the new build"
  echo "on the version page, then Add for Review → Submit."
}
main "$@"
exit
