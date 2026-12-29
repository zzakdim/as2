// Counts the App Store text in store/events/*/ against Apple's limits. Run: node store/check-event.cjs
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'events'); let bad = 0;
const check = (what, s, max) => { const n = [...s].length; if (n > max || !n) bad++; console.log(`${n > max || !n ? 'BAD' : 'ok '} ${String(n).padStart(4)}/${max} ${what}`); };
for (const d of fs.readdirSync(dir)) {
  const ev = fs.readFileSync(path.join(dir, d, 'IN-APP-EVENT.md'), 'utf8').split('## Text')[1].split('\n## ')[0].split('\n').filter(l => l.startsWith('| ')).slice(1);
  for (const l of ev) { const [loc, name, short, long] = l.split('|').slice(1, -1).map(s => s.trim()); check(loc + ' name', name, 30); check(loc + ' short', short, 50); check(loc + ' long', long, 120); }
  const f = path.join(dir, d, 'NOMINATION.md'); if (!fs.existsSync(f)) continue; const t = fs.readFileSync(f, 'utf8');
  check('nomination name', /Nomination name \| (.*?) \|/.exec(t)[1], 60); check('nomination description', t.split('## Description')[1].split('\n## ')[0].trim(), 1000); check('nomination details', t.split('## Helpful details')[1].trim(), 500);
}
process.exit(bad ? 1 : 0);
