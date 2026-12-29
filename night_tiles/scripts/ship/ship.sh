#!/usr/bin/env bash
# The whole release in one command, on the Mac, from the project folder:  npm run ship
# Gets the latest code, checks it, builds the iPhone app, uploads it to App Store Connect and sends the
# store text (every language). Submitting for review stays one click in App Store Connect.
# Settings: ship.config.json (ship.test, ship.build, ship.prepare, ship.afterSync).
set -euo pipefail
# Wrapped in a function so bash reads it all before git pull can change this file.
main() {
  cd "$(dirname "$0")/../.."
  cfg() { node -e "const c=require('./ship.config.json').ship||{}; const v=c['$1']; if (Array.isArray(v)) console.log(v.join('\n')); else if (v) console.log(v);"; }
  hooks() { local cmd; while IFS= read -r cmd; do if [ -n "$cmd" ]; then bash -c "$cmd"; fi; done < <(cfg "$1"); }

  echo "== Checking the setup"
  command -v fastlane >/dev/null || { echo "fastlane isn't installed. Run: brew install fastlane"; exit 1; }
  [ -f fastlane/asc_api_key.json ] || { echo "No fastlane/asc_api_key.json. Run: node scripts/ship/asc-key.mjs <ISSUER_ID>"; exit 1; }

  echo "== Dropping Xcode's local edits (the setup step below puts them back)"
  git checkout -- ios/ 2>/dev/null || true
  hooks prepare

  echo "== Getting the latest code"
  git pull --ff-only

  echo "== Installing packages"
  npm install --no-audit --no-fund

  local test; test="$(cfg test)"
  if [ -n "$test" ]; then
    echo "== Checking the app (tests)"
    bash -c "$test" >/dev/null || { echo "Tests failed. Nothing was uploaded. See: $test"; exit 1; }
  fi
  local build; build="$(cfg build)"
  if [ -n "$build" ]; then echo "== Building the web app"; bash -c "$build"; fi

  echo "== Is this version still open on App Store Connect?"
  fastlane preflight

  echo "== Copying the app into the iPhone project"
  npx cap sync ios
  hooks afterSync

  echo "== Building and uploading (takes a few minutes)"
  fastlane ship

  echo "== Sending the store text (all languages)"
  fastlane metadata

  echo
  echo "Done. Next, in App Store Connect: wait for the 'finished processing' email, pick the new build"
  echo "on the version page, then Add for Review → Submit."
}
main "$@"
exit
