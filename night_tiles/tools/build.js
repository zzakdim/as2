/* node tools/build.js [out.html]: folds the game, its fonts and its pictures into one HTML file that runs from anywhere. */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../game'), out = process.argv[2] || path.join(__dirname, '../dist/index.html');
const uri = f => `data:${f.endsWith('.woff2') ? 'font/woff2' : 'image/webp'};base64,` + fs.readFileSync(path.join(root, f)).toString('base64'), count = {};
let css = fs.readFileSync(path.join(root, 'style.css'), 'utf8').replace(/url\(([^)]+)\)/g, (_, f) => { count[f] = (count[f] || 0) + 1; return `url(${uri(f)})`; });
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log(out, (html.length / 1048576).toFixed(2) + ' MB');
