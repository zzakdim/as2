// Puts the whole game into one HTML file (dist/index.html), for the server and for sharing a playable link.
// Run: node hidden_role/build.js
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'game');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
html = html.replace(/<script src="([\w.]+)"><\/script>/g, (_, f) => '<script>\n' + fs.readFileSync(path.join(dir, f), 'utf8') + '</script>');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
console.log('dist/index.html', Math.round(html.length / 1024) + ' KB');
