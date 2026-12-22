// Reads ship.config.json from the project root (the folder npm runs in).
import { readFileSync, existsSync } from 'node:fs';

export function loadConfig() {
  if (!existsSync('ship.config.json')) {
    console.error('No ship.config.json here. Run from the project root, or copy shipping-kit/ship.config.example.json there and fill it in.');
    process.exit(1);
  }
  return JSON.parse(readFileSync('ship.config.json', 'utf8'));
}

export function loadKey() {
  try { return JSON.parse(readFileSync('fastlane/asc_api_key.json', 'utf8')); } catch (e) {
    console.error('No fastlane/asc_api_key.json. Run: node scripts/ship/asc-key.mjs <ISSUER_ID>');
    process.exit(1);
  }
}
