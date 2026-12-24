const DEFS = `<defs><filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.1"/></filter></defs>`;
/* one sheet: cells of w x h, n across */
let SHEET = null;
function sheet(list, w, h, n, draw, scale) { const rows = Math.ceil(list.length / n); SHEET = { ids: list, w, h, cols: n, rows }; document.body.innerHTML = `<svg width="${w * n * scale}" height="${h * rows * scale}" viewBox="0 0 ${w * n} ${h * rows}">${DEFS}<g filter="url(#ink)">${list.map((k, i) => `<g transform="translate(${i % n * w} ${Math.floor(i / n) * h})">${draw(k)}</g>`).join('')}</g></svg>`; }
const SHEETS = { charms: z => sheet(Object.keys(Data.CHARMS), BOXW, BOXH, 10, box, z) };
Object.assign(SHEETS, { guests: z => sheet(Object.keys(Data.GUESTS).concat('regular1', 'regular2', 'regular3'), GW, GH, 5, guest, z), lords: z => sheet(Object.keys(Data.LANDLORDS).concat('owner'), LW, LH, 5, lord, z) });
const nums = n => Array.from({ length: n }, (_, i) => i);
Object.assign(SHEETS, {
  faces: z => sheet(nums(35), TW, TH, 9, face, z), tins: z => sheet(Object.keys(Data.TINS), TINW, TINH, 5, tin, z),
  lamps: z => sheet(nums(4), 80, 76, 4, lamp, z), icons: z => sheet(Object.keys(ICONS), 44, 44, 3, k => ICONS[k], z), clouds: z => sheet([0], CLOUDW, CLOUDH, 1, clouds, z), lid: z => sheet([0], LIDW, LIDH, 1, lid, z), roof: z => sheet(['plum', 'bare'], ROOFW, ROOFH, 2, small, z)
});
/* the icon has clean edges: stores and phones round it off themselves */
function iconSheet() { document.body.innerHTML = `<svg width="1024" height="1024" viewBox="0 0 256 256">${icon()}</svg>`; }
