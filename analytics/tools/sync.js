#!/usr/bin/env node
// Copies the analytics clients into every game, and (with --endpoint URL) sets the Worker's ingest URL in
// all of them first. The tests in ../test fail when a game's copy differs from the source here.
//   node analytics/tools/sync.js
//   node analytics/tools/sync.js --endpoint https://game-stats.example.workers.dev/e
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const client = path.join(__dirname, '..', 'client');
const TARGETS = require('./targets.json');

const i = process.argv.indexOf('--endpoint');
if (i > 0) {
  const url = process.argv[i + 1] || '';
  if (!/^https:\/\/[^\s"'`]+\/e$/.test(url)) { console.error('The endpoint must be an https URL ending in /e'); process.exit(1); }
  const js = path.join(client, 'home-analytics.js');
  fs.writeFileSync(js, fs.readFileSync(js, 'utf8').replace(/const ENDPOINT = '[^']*';/, `const ENDPOINT = '${url}';`));
  const sw = path.join(client, 'HomeAnalyticsSink.swift');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/static let endpoint = "[^"]*"/, `static let endpoint = "${url}"`));
  console.log('Endpoint set to', url);
}

for (const [file, dirs] of Object.entries(TARGETS)) {
  for (const dir of dirs) {
    fs.copyFileSync(path.join(client, file), path.join(root, dir, file));
    console.log('copied', file, '->', dir);
  }
}
