#!/usr/bin/env bash
# The whole Magic Boba release in one command, on the Mac, from magic_boba/:  npm run ship
# Checks the settings, gets the latest code, runs the tests, writes ship.config.json into the project,
# generates the Xcode project, builds, uploads to App Store Connect (TestFlight) and sends the store text.
# Submitting for review stays one click in App Store Connect.
set -euo pipefail
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8   # fastlane needs a UTF-8 locale
# Wrapped in a function so bash reads it all before git pull can change this file.
main() {
  cd "$(dirname "$0")/../.."
  cfg() { node -e "const c=require('./ship.config.json').ship||{}; const v=c['$1']; if (Array.isArray(v)) console.log(v.join('\n')); else if (v) console.log(v);"; }
  hooks() { local cmd; while IFS= read -r cmd; do if [ -n "$cmd" ]; then bash -c "$cmd"; fi; done < <(cfg "$1"); }

  echo "== Checking the setup"
  command -v fastlane >/dev/null || { echo "fastlane isn't installed. Run: brew install fastlane"; exit 1; }
  command -v xcodegen >/dev/null || { echo "XcodeGen isn't installed. Run: brew install xcodegen"; exit 1; }
  command -v python3 >/dev/null || { echo "python3 is needed to bundle the game (comes with Xcode's command line tools)"; exit 1; }
  [ -f fastlane/asc_api_key.json ] || { echo "No fastlane/asc_api_key.json. Run: npm run key -- <ISSUER_ID>"; exit 1; }
  node scripts/ship/apply-config.mjs --check || { echo "Fill in ship.config.json first. Nothing was built."; exit 1; }
  hooks prepare

  echo "== Getting the latest code"
  git pull --ff-only

  local test; test="$(cfg test)"
  if [ -n "$test" ]; then
    echo "== Checking the game (tests)"
    bash -c "$test" >/dev/null || { echo "Tests failed. Nothing was uploaded. See: $test"; exit 1; }
  fi

  echo "== Writing ship.config.json into the project"
  node scripts/ship/apply-config.mjs --strict

  echo "== Is this version still open on App Store Connect?"
  fastlane preflight

  echo "== Bundling the game and generating the Xcode project"
  python3 ios/build_web.py
  (cd ios && xcodegen generate --quiet)

  echo "== Building and uploading (takes a few minutes)"
  fastlane ship

  echo "== Sending the store text"
  fastlane metadata

  echo
  echo "Done. Next, in App Store Connect: wait for the 'finished processing' email, pick the new build"
  echo "on the version page, then Add for Review → Submit."
}
main "$@"
exit
