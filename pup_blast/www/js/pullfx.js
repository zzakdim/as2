// The Pup-a-Matic pull sequence: crank, capsule drop, rarity build-up, crack, burst, reveal.
// Pure presentation. main.js passes in what it needs through `ctx`.
(function (root) {
  'use strict';

  const ORDER = ['common', 'rare', 'epic', 'legendary'];
  const COLORS = { common: '#7fd99e', rare: '#5ab8ff', epic: '#b77cff', legendary: '#ffcc33' };
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const rank = (r) => ORDER.indexOf(r);

  const PAW = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="5.2" ry="4.4"/><circle cx="5.5" cy="9.5" r="2.4"/><circle cx="9.6" cy="5.6" r="2.4"/><circle cx="14.4" cy="5.6" r="2.4"/><circle cx="18.5" cy="9.5" r="2.4"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1 C13 9 15 11 23 12 C15 13 13 15 12 23 C11 15 9 13 1 12 C9 11 11 9 12 1 Z"/></svg>';

  // Flying paws, stars and confetti from the center of `host`.
  function burst(host, color, count, spread) {
    if (reduced()) return;
    const box = document.createElement('div');
    box.className = 'particles';
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      const kind = i % 3;
      p.className = 'pt ' + ['paw', 'star', 'bit'][kind];
      if (kind < 2) p.innerHTML = kind === 0 ? PAW : STAR;
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const d = (spread || 140) * (0.55 + Math.random() * 0.6);
      p.style.setProperty('--dx', Math.cos(a) * d + 'px');
      p.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
      p.style.setProperty('--r', (Math.random() * 540 - 270) + 'deg');
      p.style.setProperty('--s', (0.7 + Math.random() * 0.8).toFixed(2));
      p.style.color = i % 4 === 0 ? '#ffffff' : color;
      p.style.animationDelay = Math.random() * 80 + 'ms';
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(() => box.remove(), 1500);
  }

  function flash(color) {
    if (reduced()) return;
    const f = document.createElement('div');
    f.className = 'screen-flash';
    f.style.setProperty('--fc', color);
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 700);
  }

  function restart(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  const capsuleHtml = (extra) => `
    <div class="cap ${extra || ''}" style="--cc:#dcd8ee">
      <div class="cap-top"><i class="cap-shine"></i></div>
      <div class="cap-band"></div>
      <div class="cap-bottom"></div>
      <svg class="cracks" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 50 L38 30 L42 18 M50 50 L66 34 L74 30 M50 50 L30 56 L18 52 M50 50 L64 66 L70 80"/></svg>
    </div>`;

  // --- Phase 1: the machine on the gacha screen cranks and drops a capsule.
  async function crank(machine, ctx) {
    if (!machine || reduced()) return;
    machine.classList.remove('cranking', 'dropping');
    void machine.getBoundingClientRect();
    machine.classList.add('cranking');
    for (let i = 0; i < 8; i++) {
      ctx.sfx.tick();
      if (i % 2 === 0) ctx.haptic('LIGHT');
      await wait(95);
    }
    machine.classList.add('dropping');
    await wait(280);
    ctx.sfx.thunk(); ctx.haptic('MEDIUM');
    await wait(260);
    machine.classList.remove('cranking', 'dropping');
  }

  // --- Phase 2: one capsule. Tap to build up through the rarities, then it bursts.
  function single(sheet, result, ctx) {
    return new Promise((resolve) => {
      sheet.innerHTML = `
        <div class="pull-stage">
          <div class="halo"></div>
          ${capsuleHtml('enter')}
          <p class="tap-hint">Tap to open</p>
        </div>`;
      const stage = sheet.querySelector('.pull-stage');
      const cap = stage.querySelector('.cap');
      const halo = stage.querySelector('.halo');
      let started = false;
      let fast = false;
      const target = rank(result.rarity);

      const go = async () => {
        if (started) { fast = true; return; }
        started = true;
        stage.querySelector('.tap-hint').classList.add('gone');
        cap.classList.remove('enter', 'idle');
        for (let step = 0; step <= target; step++) {
          const r = ORDER[step];
          cap.style.setProperty('--cc', COLORS[r]);
          halo.style.setProperty('--cc', COLORS[r]);
          restart(cap, 'jolt');
          restart(halo, 'ping');
          ctx.sfx.upgrade(step); ctx.haptic(step >= 2 ? 'HEAVY' : 'MEDIUM');
          if (step >= 2 && !fast) burst(stage, COLORS[r], 6 + step * 2, 70);
          await wait(fast ? 70 : 430 + step * 60);
        }
        if (target >= 2 && !fast) {
          cap.classList.add('charge');
          ctx.sfx.rattle();
          await wait(target === 3 ? 900 : 560);
        }
        cap.classList.add('cracking');
        ctx.sfx.tick(); ctx.haptic('MEDIUM');
        await wait(fast ? 80 : 280);
        cap.classList.add('open');
        ctx.sfx.pop(); ctx.haptic('HEAVY');
        flash(COLORS[result.rarity]);
        burst(stage, COLORS[result.rarity], 18 + target * 10, 150 + target * 30);
        await wait(fast ? 120 : 340);
        resolve();
      };
      stage.addEventListener('click', go);
      setTimeout(() => cap.classList.add('idle'), 520);
      setTimeout(() => { if (!started) go(); }, 4200);
    });
  }

  // --- Phase 3: the result card, staged so each beat lands on its own.
  function showResult(sheet, result, ctx) {
    const p = result.pup;
    const pw = ctx.power(p);
    const r = result.rarity;
    const n = ctx.stars(r);
    let progress;
    if (result.isNew) {
      progress = `<div class="lvl new"><b>New pup!</b></div>`;
    } else {
      const o = ctx.owned(p);
      const need = ctx.copiesToNext(p, result.leveledUp ? o.level - 1 : o.level);
      const line = result.leveledUp
        ? `Level ${o.level}! ${pw.name} ${ctx.charges(p, o.level)}× per game`
        : o.level >= ctx.maxLevel ? 'Max level' : `${need - o.dupes} more to level ${o.level + 1}`;
      // The copy bar fills from where it was to where it is now; a level-up fills it all the way.
      const from = result.leveledUp ? (need - 1) / need : Math.max(0, o.dupes - 1) / (need || 1);
      const to = result.leveledUp || o.level >= ctx.maxLevel ? 1 : o.dupes / need;
      const bar = `<span class="copybar"><i style="--from:${from.toFixed(3)};--to:${to.toFixed(3)}"></i></span>`;
      progress = `<div class="lvl${result.leveledUp ? ' up' : ''}"><b>${line}</b>${bar}<small>+${result.refund} bones</small></div>`;
    }
    const confettiN = { epic: 16, legendary: 34 }[r] || 0;
    const confetti = confettiN && !reduced()
      ? `<div class="confetti">${Array.from({ length: confettiN }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.18}s;--t:${2.2 + (i % 5) * 0.35}s;--c:${['#ffd04a', '#ff8fab', '#62bdff', '#fff'][i % 4]}"></i>`).join('')}</div>` : '';
    sheet.innerHTML = `
      <div class="result r-${r}">
        <div class="glowbg"></div>
        <div class="rays"></div>
        ${confetti}
        <div class="pup-pop">${ctx.renderPup(p)}</div>
        <span class="rarity-chip">${ctx.rarityLabel(r)}</span>
        <div class="banner">
          <h3>${p.name}</h3>
          <p class="breed">${p.breed} <span class="res-stars">${'<span>★</span>'.repeat(n)}</span></p>
        </div>
        ${progress}
        <p class="res-power"><b>${pw.name}</b> ${pw.desc}</p>
        <div class="stack res-actions">${ctx.actions(result)}</div>
      </div>`;
    ctx.sfx.fanfare(rank(r));
    const chip = sheet.querySelector('.rarity-chip');
    setTimeout(() => { chip.classList.add('in'); ctx.sfx.stamp(); ctx.haptic('MEDIUM'); }, reduced() ? 0 : 380);
    const stars = sheet.querySelectorAll('.res-stars span');
    stars.forEach((s, i) => setTimeout(() => { s.classList.add('in'); ctx.sfx.ding(i); ctx.haptic('LIGHT'); }, reduced() ? 0 : 640 + i * 140));
    const after = reduced() ? 0 : 700 + n * 140;
    setTimeout(() => {
      const st = sheet.querySelector('.lvl');
      if (st) { st.classList.add('in'); if (result.isNew || result.leveledUp) ctx.sfx.upgrade(3); }
    }, after);
    setTimeout(() => { const r = sheet.querySelector('.result'); if (r) r.classList.add('ready'); }, after + 250); // the player may have tapped on already
  }

  // --- Ten capsules: they drop in, then open one by one (tap one, or open all).
  function multi(sheet, results, ctx, kind) {
    const digging = kind === 'dig';
    return new Promise((resolve) => {
      sheet.innerHTML = `
        <p class="eyebrow">${digging ? 'Ten dig spots' : 'Ten pulls'}</p>
        <div class="multi-caps${digging ? ' yard-grid' : ''}">${results.map((_, i) => `<button type="button" class="slot-cap" data-i="${i}" style="animation-delay:${i * 70}ms">${digging ? moundMini() : capsuleHtml('mini')}</button>`).join('')}</div>
        <div class="stack"><button type="button" class="btn" data-act="openall">${digging ? 'Dig them all' : 'Open all'}</button></div>`;
      results.forEach((_, i) => setTimeout(() => { ctx.sfx.tick(); if (i % 3 === 0) ctx.haptic('LIGHT'); }, i * 70 + 200));
      const opened = new Set();
      let busy = false;
      const bestRank = Math.max(...results.map((x) => rank(x.rarity)));

      const openOne = async (i) => {
        if (opened.has(i)) return;
        opened.add(i);
        const res = results[i];
        const slot = sheet.querySelector(`.slot-cap[data-i="${i}"]`);
        const rk = rank(res.rarity);
        if (digging) {
          slot.style.setProperty('--cc', COLORS[res.rarity]);
          slot.classList.add('dug');
          ctx.sfx.dig(); ctx.haptic('LIGHT');
          dirtSpray(slot, 8, 40, '62%');
          await wait(rk >= 2 ? 420 : 220);
          ctx.sfx.upgrade(rk);
          ctx.sfx.pop(); ctx.haptic(rk >= 2 ? 'HEAVY' : 'LIGHT');
          burst(slot, COLORS[res.rarity], 6 + rk * 5, 50 + rk * 20);
          if (rk >= 2) flash(COLORS[res.rarity]);
          slot.insertAdjacentHTML('beforeend', ctx.miniCard(res));
          slot.classList.add('done');
          if (opened.size === results.length) finish();
          return;
        }
        const cap = slot.querySelector('.cap');
        cap.style.setProperty('--cc', COLORS[res.rarity]);
        restart(cap, 'jolt');
        ctx.sfx.upgrade(rk);
        await wait(rk >= 2 ? 300 : 120);
        cap.classList.add('open');
        ctx.sfx.pop(); ctx.haptic(rk >= 2 ? 'HEAVY' : 'LIGHT');
        burst(slot, COLORS[res.rarity], 6 + rk * 5, 50 + rk * 20);
        if (rk >= 2) flash(COLORS[res.rarity]);
        slot.insertAdjacentHTML('beforeend', ctx.miniCard(res));
        slot.classList.add('done');
        if (opened.size === results.length) finish();
      };

      let finished = false;
      const finish = () => {
        if (finished) return; // several digs can complete at once; celebrate once
        finished = true;
        const best = sheet.querySelectorAll('.slot-cap')[results.findIndex((x) => rank(x.rarity) === bestRank)];
        if (best) best.classList.add('best');
        ctx.sfx.fanfare(bestRank);
        const actions = sheet.querySelector('.stack');
        actions.innerHTML = ctx.multiActions();
        resolve();
      };

      sheet.onclick = async (e) => {
        const slot = e.target.closest('.slot-cap');
        if (slot) { openOne(Number(slot.dataset.i)); return; }
        if (e.target.closest('[data-act="openall"]') && !busy) {
          busy = true;
          e.target.closest('[data-act="openall"]').disabled = true;
          for (let i = 0; i < results.length; i++) {
            if (opened.has(i)) continue;
            await openOne(i);
            await wait(rank(results[i].rarity) >= 2 ? 360 : 150);
          }
        }
      };
    });
  }

  // ================================================================ dig
  // A backyard mound, dug out by your buddy.

  const DIRT = ['#8a5a36', '#a8714a', '#6b4329', '#5a3720'];

  function dirtSpray(host, count, spread, top) {
    if (reduced()) return;
    const box = document.createElement('div');
    box.className = 'particles dirt';
    if (top) box.style.top = top;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      p.className = 'pt clump';
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const d = (spread || 90) * (0.5 + Math.random() * 0.7);
      p.style.setProperty('--dx', Math.cos(a) * d + 'px');
      p.style.setProperty('--dy', Math.sin(a) * d + 'px');
      p.style.setProperty('--r', (Math.random() * 360) + 'deg');
      p.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2));
      p.style.background = i % 7 === 0 ? '#6cc47a' : DIRT[i % DIRT.length];
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(() => box.remove(), 1300);
  }

  const PAW_PATH = '<ellipse cx="0" cy="6" rx="9" ry="7.5"/><circle cx="-10" cy="-5" r="4"/><circle cx="-3.6" cy="-11" r="4"/><circle cx="3.6" cy="-11" r="4"/><circle cx="10" cy="-5" r="4"/>';

  // The yard scene, drawn in the pups' own style: colour-matched outlines, the same wobbly hand-drawn
  // line, layered shading. `peek` is the pup's SVG (drawn as a silhouette until it bursts out).
  // Class names and the hole's centre (150,163) are what the dig animation and CSS rely on.
  const SOIL = { lip: '#a8744a', dirt: '#93623e', deep: '#6e4529', line: '#4f3019', hi: '#c08e60' };
  const GRASS = { top: '#7fd58a', mid: '#5fbf72', edge: '#4aa560', line: '#2c7440', hi: '#a6e8ab' };
  const blades = (x, y, k) => {
    const g = [[-5, -13, -1], [0, -17, 0], [5, -12, 1]].map(([dx, h, lean]) =>
      `<path d="M${dx - 2.2} 0 C${dx - 2} ${h * 0.5} ${dx + lean * 3} ${h * 0.8} ${dx + lean * 4} ${h} C${dx + lean * 2 + 1.5} ${h * 0.6} ${dx + 2.4} ${h * 0.4} ${dx + 2.2} 0 Z"/>`).join('');
    return `<g transform="translate(${x} ${y}) scale(${k})" fill="${GRASS.edge}" stroke="${GRASS.line}" stroke-width="1.5" stroke-linejoin="round">${g}</g>`;
  };
  const flower = (x, y, c, k) => {
    const ring = shadeHex(c, -0.35);
    const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse rx="3.3" ry="4.6" cy="-4.4" transform="rotate(${a})" fill="${c}" stroke="${ring}" stroke-width="1.1"/>`).join('');
    return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 2 C0 8 -1 12 -2 15" stroke="${GRASS.line}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${petals}<circle r="2.6" fill="#ffc94a" stroke="#c98a1c" stroke-width="1"/><circle r=".9" cx="-.8" cy="-.8" fill="#fff6d0"/></g>`;
  };
  const pebble = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c || '#cfc3b4'}" stroke="#7d6e5f" stroke-width="1.2"/><ellipse cx="${x - rx * 0.3}" cy="${y - ry * 0.35}" rx="${rx * 0.35}" ry="${ry * 0.25}" fill="#fff" opacity=".55"/>`;
  function shadeHex(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
  }

  let yardCount = 0;
  function yardSvg(peek) {
    const u = 'y' + (++yardCount);
    const W = `filter="url(#yw-${u})"`;
    const S = `stroke="${SOIL.line}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
    const tufts = [[40, 152, 1], [64, 198, 0.9], [238, 198, 0.95], [262, 154, 1.05], [120, 210, 0.8], [192, 211, 0.85], [100, 128, 0.7], [206, 127, 0.7]]
      .map(([x, y, k]) => blades(x, y, k)).join('');
    const flowers = [[50, 176, '#ff8fab', 1], [252, 178, '#ffd04a', 1], [86, 206, '#ffffff', 0.85], [222, 132, '#b9a7ff', 0.7]]
      .map(([x, y, c, k]) => flower(x, y, c, k)).join('');
    return `<svg class="yard" viewBox="0 0 300 240" role="img" aria-label="A dirt mound in the backyard">
      <defs>
        <filter id="yw-${u}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
        <radialGradient id="yg-${u}" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="${GRASS.top}"/><stop offset=".6" stop-color="${GRASS.mid}"/><stop offset="1" stop-color="${GRASS.edge}"/></radialGradient>
        <linearGradient id="ys-${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SOIL.dirt}"/><stop offset="1" stop-color="${SOIL.deep}"/></linearGradient>
        <radialGradient id="yh-${u}" cx=".5" cy=".2" r=".9"><stop offset="0" stop-color="#3b2515"/><stop offset=".7" stop-color="#1a0f08"/><stop offset="1" stop-color="#0d0704"/></radialGradient>
        <linearGradient id="ym-${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SOIL.lip}"/><stop offset="1" stop-color="${SOIL.dirt}"/></linearGradient>
        <radialGradient id="dg-glow-${u}"><stop offset="0" style="stop-color:#fff"/><stop offset=".35" style="stop-color:var(--cc)"/><stop offset="1" style="stop-color:var(--cc);stop-opacity:0"/></radialGradient>
        <linearGradient id="dg-col-${u}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--cc);stop-opacity:.75"/><stop offset="1" style="stop-color:var(--cc);stop-opacity:0"/></linearGradient>
        <linearGradient id="yb-${u}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:#fff;stop-opacity:.95"/><stop offset=".25" style="stop-color:var(--cc);stop-opacity:.85"/><stop offset="1" style="stop-color:var(--cc);stop-opacity:0"/></linearGradient>
        <clipPath id="dg-clip-${u}"><rect x="0" y="0" width="300" height="163"/></clipPath>
        <clipPath id="ysc-${u}"><ellipse cx="150" cy="186" rx="140" ry="54"/></clipPath>
        <filter id="dg-sil-${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .14  0 0 0 1 0"/></filter>
      </defs>
      <ellipse cx="150" cy="214" rx="132" ry="26" fill="#000" opacity=".28"/>
      <g ${W}>
        <ellipse cx="150" cy="186" rx="140" ry="54" fill="url(#ys-${u})" ${S}/>
        <g clip-path="url(#ysc-${u})" fill="none" stroke="${SOIL.line}" stroke-width="1.6" stroke-linecap="round" opacity=".55">
          <path d="M22 200 C70 222 120 228 150 228 C190 228 240 220 280 200"/><path d="M40 214 C90 232 210 232 262 214" stroke-dasharray="14 9"/>
        </g>
        ${pebble(78, 222, 4, 2.6, '#b9ad9e')}${pebble(206, 226, 3.4, 2.2)}${pebble(140, 232, 2.6, 1.8, '#a89c8e')}
        <ellipse cx="150" cy="170" rx="140" ry="54" fill="url(#yg-${u})" stroke="${GRASS.line}" stroke-width="2.6"/>
        <path d="M22 160 C50 128 110 117 150 117 C196 117 252 130 278 160" stroke="${GRASS.hi}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="M40 186 C80 214 220 214 260 186 C230 204 180 214 150 214 C120 214 70 204 40 186 Z" fill="${GRASS.edge}" opacity=".55"/>
        <ellipse cx="96" cy="150" rx="26" ry="7" fill="${GRASS.hi}" opacity=".35"/><ellipse cx="214" cy="152" rx="20" ry="6" fill="${GRASS.hi}" opacity=".3"/>
        ${tufts}${flowers}${pebble(40, 190, 4.4, 3)}${pebble(268, 172, 3.6, 2.6, '#bfb3a5')}
      </g>
      <g class="pile pile-l" ${W}><path d="M42 174 C40 160 52 150 62 154 C66 144 82 146 84 156 C94 158 94 170 88 174 Z" fill="url(#ym-${u})" ${S}/><path d="M54 160 C58 156 64 156 66 160" stroke="${SOIL.hi}" stroke-width="2.2" fill="none" stroke-linecap="round"/>${pebble(76, 166, 2.6, 2)}</g>
      <g class="pile pile-r" ${W}><path d="M210 174 C206 160 220 150 230 155 C236 144 252 148 254 158 C262 160 262 170 256 174 Z" fill="url(#ym-${u})" ${S}/><path d="M224 161 C228 157 234 157 236 161" stroke="${SOIL.hi}" stroke-width="2.2" fill="none" stroke-linecap="round"/>${pebble(244, 167, 2.4, 1.8, '#bfb3a5')}</g>
      <g class="holeg" ${W}>
        <ellipse cx="150" cy="163" rx="76" ry="27" fill="${SOIL.lip}" ${S}/>
        <ellipse cx="150" cy="165" rx="64" ry="20" fill="url(#yh-${u})"/>
        <path d="M90 160 C104 148 196 148 210 160" stroke="${SOIL.deep}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>
        <path d="M112 150 c3 6 2 10 -1 14 M186 151 c-2 5 0 9 3 12" stroke="#c9a27a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>
      </g>
      <ellipse class="glow" cx="150" cy="163" rx="70" ry="26" fill="url(#dg-glow-${u})"/>
      <path class="column" d="M100 163 L118 20 L182 20 L200 163 Z" fill="url(#dg-col-${u})"/>
      <g class="beams">${[-56, -34, -14, 0, 14, 34, 56].map((a, i) => `<path d="M147 163 L${139 - (i % 2) * 4} -40 L${161 + (i % 2) * 4} -40 L153 163 Z" fill="url(#yb-${u})" opacity="${i % 2 ? 0.5 : 0.8}" transform="rotate(${a} 150 163)"/>`).join('')}</g>
      <g clip-path="url(#dg-clip-${u})"><g class="peek"><g filter="url(#dg-sil-${u})">${peek ? `<svg x="95" y="100" width="110" height="110" viewBox="0 0 120 120" overflow="visible">${peek}</svg>` : ''}</g></g></g>
      <g class="holeg" ${W}>
        <path d="M74 163 C76 182 112 192 150 192 C188 192 224 182 226 163 C218 176 186 184 150 184 C114 184 82 176 74 163 Z" fill="${SOIL.lip}" ${S}/>
        <path d="M96 178 C112 184 132 186 150 186" stroke="${SOIL.hi}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/>
        ${pebble(118, 184, 3, 2)}${pebble(184, 183, 2.6, 1.8, '#bfb3a5')}
      </g>
      <g class="mound" ${W}>
        <path d="M88 170 C84 152 98 138 114 140 C118 124 138 116 152 122 C166 112 190 120 192 138 C208 140 218 156 212 170 Q150 180 88 170 Z" fill="url(#ym-${u})" ${S}/>
        <path d="M96 166 Q150 176 206 166 C204 172 198 174 190 175 Q150 181 108 175 C100 174 96 171 96 166 Z" fill="${SOIL.deep}" opacity=".55"/>
        <path d="M108 146 C112 138 122 136 128 140 M150 128 C156 122 166 122 170 128 M184 142 C190 140 196 144 198 150" stroke="${SOIL.hi}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        ${pebble(126, 158, 3.6, 2.6)}${pebble(176, 150, 2.8, 2, '#bfb3a5')}${pebble(160, 164, 2.2, 1.6, '#a89c8e')}
        <circle cx="104" cy="160" r="2.2" fill="${SOIL.deep}"/><circle cx="196" cy="160" r="2" fill="${SOIL.deep}"/><circle cx="140" cy="134" r="1.8" fill="${SOIL.deep}"/>
        <g stroke-linecap="round"><path d="M136 132 l28 18 M164 132 l-28 18" stroke="${SOIL.line}" stroke-width="8"/><path d="M136 132 l28 18 M164 132 l-28 18" stroke="#fbeed2" stroke-width="4.6"/></g>
      </g>
      ${peek ? '' : `<g class="sign" ${W}>
        <path d="M243 120 h8 l-.6 58 h-6.8 Z" fill="#9a6232" stroke="#5a3519" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M246 128 v40" stroke="#7a4a24" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="221" y="95" width="54" height="36" rx="8" fill="#d79a5e" stroke="#5a3519" stroke-width="2.4"/>
        <path d="M226 104 C240 101 256 106 270 103 M226 122 C242 125 256 120 270 123" stroke="#b87a42" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <circle cx="227" cy="101" r="1.6" fill="#5a3519"/><circle cx="269" cy="101" r="1.6" fill="#5a3519"/>
        <g transform="translate(248 114) scale(.68)" fill="#7a4a24">${PAW_PATH}</g></g>
      <g transform="translate(64 198) rotate(-18)" ${W}><path d="M-14 -3 h28 a5 5 0 1 1 3 7 a5 5 0 1 1 -3 7 h-28 a5 5 0 1 1 -3 -7 a5 5 0 1 1 3 -7 z" fill="#fff4e2" stroke="#a8835a" stroke-width="2"/><path d="M-12 0 h22" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".9"/></g>`}
      <g class="swipe"><g fill="#f3d9b8" stroke="#6b4329" stroke-width="2">${PAW_PATH}</g></g>
    </svg>`;
  }

  // Every dig takes the same three taps, so the tap count never gives the rarity away. Your buddy
  // does the digging, each tap harder than the last. Then the light in the hole climbs through the
  // rarities, each step stamped on screen (sometimes it teases one more and fizzles; a Legendary gets a
  // blackout and a heartbeat first), the pup's ears peek out, and one last tap launches the pup free.
  const DIG_TAPS = 3;
  const TEASE = [0.4, 0.3, 0.25]; // chance the glow flickers toward the next rarity and falls back

  // Effects placed at a point of the stage (the hole), not its center.
  function fxAt(stage, pt, cls) {
    const el = document.createElement('div');
    el.className = 'fx-at' + (cls ? ' ' + cls : '');
    el.style.left = pt.x + 'px';
    el.style.top = pt.y + 'px';
    stage.appendChild(el);
    return el;
  }
  function shock(stage, pt, color, size, delay) {
    if (reduced()) return;
    const el = fxAt(stage, pt, 'shock');
    el.style.setProperty('--cc', color);
    el.style.setProperty('--sz', size + 'px');
    if (delay) el.style.animationDelay = delay + 'ms';
    setTimeout(() => el.remove(), 900 + (delay || 0));
  }
  // Sparkles drawn in toward the hole while it charges up. Returns a stop function.
  function charge(stage, pt, color) {
    if (reduced()) return () => {};
    const timer = setInterval(() => {
      for (let i = 0; i < 3; i++) {
        const el = fxAt(stage, pt, 'spark-in');
        const a = Math.random() * Math.PI * 2, d = 110 + Math.random() * 90;
        el.style.setProperty('--fx', Math.cos(a) * d + 'px');
        el.style.setProperty('--fy', Math.sin(a) * d * 0.7 - 30 + 'px');
        el.style.setProperty('--cc', Math.random() < 0.3 ? '#fff' : color());
        setTimeout(() => el.remove(), 650);
      }
    }, 90);
    return () => clearInterval(timer);
  }
  // A word stamped over the scene: "Dig!", then each rarity as the light reaches it.
  function stampWord(stage, html, color, size) {
    stage.querySelectorAll('.stamp-word').forEach((w) => w.remove());
    const el = document.createElement('div');
    el.className = 'stamp-word';
    el.style.setProperty('--cc', color);
    el.style.setProperty('--fs', size + 'px');
    el.style.setProperty('--tilt', (Math.random() * 10 - 5).toFixed(1) + 'deg');
    el.innerHTML = html;
    stage.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function dig(sheet, result, ctx) {
    return new Promise((resolve) => {
      const target = rank(result.rarity);
      const buddy = ctx.buddy && ctx.buddy();
      const modal = sheet.parentElement;
      sheet.innerHTML = `
        <div class="pull-stage dig-stage" style="--cc:#ffffff;--h:.05;--m:1;--p:0;--g:0">
          <div class="halo"></div>
          <div class="dig-scene">
            ${yardSvg(ctx.renderPup(result.pup, { plain: true }))}
            ${buddy ? `<div class="digger">${ctx.renderPup(buddy, { plain: true })}<i class="bang">!</i></div>` : ''}
          </div>
          <p class="tap-hint">Tap to dig!</p>
        </div>`;
      const stage = sheet.querySelector('.dig-stage');
      const yard = stage.querySelector('.yard');
      const halo = stage.querySelector('.halo');
      const hint = stage.querySelector('.tap-hint');
      const digger = stage.querySelector('.digger');
      let digs = 0;
      let phase = 'dig'; // dig → glow → peek → done
      let fast = false;
      let idle = null;
      let pullNow = null;
      let color = '#ffffff';

      const set = (k, v) => stage.style.setProperty(k, v);
      const sky = (c, a) => { if (modal) { modal.style.setProperty('--sky', c); modal.style.setProperty('--sky-a', a); } };
      if (modal) modal.classList.add('digging');
      sky('#6a5acd', '.25');
      const nap = (ms) => wait(fast ? Math.min(ms, 90) : ms);
      // The hole, in stage coordinates (the yard's viewBox puts it at 150,163 of 300x240).
      const hole = () => {
        const y = yard.getBoundingClientRect(), st = stage.getBoundingClientRect();
        return { x: y.left - st.left + y.width * 0.5, y: y.top - st.top + y.height * (163 / 240) };
      };
      const glowTo = (step, strength) => {
        color = COLORS[ORDER[step]];
        set('--cc', color);
        halo.style.setProperty('--cc', color);
        set('--g', strength.toFixed(2));
        restart(halo, 'ping');
        sky(color, (0.3 + step * 0.16).toFixed(2));
      };
      const react = (cls) => { if (digger) restart(digger, cls); };
      const shake = (n) => { stage.style.setProperty('--amp', n + 'px'); restart(stage, 'shake'); };
      const armIdle = () => { clearTimeout(idle); idle = setTimeout(() => { if (phase === 'dig') dig1(); }, 7000); };

      const dig1 = () => {
        digs++;
        armIdle();
        const swipe = yard.querySelector('.swipe');
        swipe.classList.remove('l', 'r');
        void swipe.getBoundingClientRect();
        swipe.classList.add(digs % 2 ? 'l' : 'r');
        restart(yard, 'thud');
        react('scoop');
        (ctx.sfx.digHit || ctx.sfx.dig)(digs - 1);
        ctx.haptic(digs >= DIG_TAPS ? 'HEAVY' : 'MEDIUM');
        shake(2 + digs * 2.5);
        const pt = hole();
        shock(stage, pt, '#c99a6b', 120 + digs * 50);
        dirtSpray(fxAt(stage, pt), 14 + digs * 6, 110 + digs * 30);
        const f = digs / DIG_TAPS;
        set('--h', (0.3 + f * 0.7).toFixed(2));
        set('--m', Math.max(0, 1 - f * 1.4).toFixed(2));
        set('--p', Math.min(1, f * 1.2).toFixed(2));
        if (digs === 2) { set('--g', '.25'); hint.textContent = 'One more!'; }
        else hint.textContent = 'Deeper!';
        if (digs >= DIG_TAPS) glow();
      };

      // The hole lights up and climbs, each rarity stamped on screen. Taps from here on speed it along.
      const glow = async () => {
        phase = 'glow';
        clearTimeout(idle);
        hint.classList.add('gone');
        await nap(300);
        ctx.sfx.thunk(); ctx.haptic('HEAVY');
        react('startle');
        glowTo(0, 0.55);
        const stopCharge = charge(stage, hole(), () => color);
        if (!fast) ctx.sfx.riser && ctx.sfx.riser(0.6 + target * 0.75);
        await nap(700);
        for (let step = 1; step <= target; step++) {
          if (step === 3 && !fast) {
            // Legendary: the lights go out, two heartbeats, then gold.
            stage.classList.add('blackout');
            set('--g', '.15');
            ctx.sfx.heart && ctx.sfx.heart(); ctx.haptic('HEAVY');
            await wait(330);
            ctx.haptic('HEAVY');
            await wait(420);
            stage.classList.remove('blackout');
          }
          glowTo(step, 0.6 + step * 0.13);
          ctx.sfx.upgrade(step); ctx.haptic(step >= 2 ? 'HEAVY' : 'MEDIUM');
          react('hop');
          restart(yard, 'thud');
          shake(3 + step * 3);
          const pt = hole();
          shock(stage, pt, color, 200 + step * 90);
          if (step >= 2) shock(stage, pt, '#ffffff', 160 + step * 80, 120);
          stampWord(stage, `<b>${ctx.rarityLabel(ORDER[step])}</b><i>${'!'.repeat(step)}</i>`, color, 40 + step * 10);
          if (step >= 2) { yard.classList.add('beaming'); stage.classList.add('rumble'); }
          if (!fast) burst(fxAt(stage, pt), color, 8 + step * 6, 110 + step * 30);
          if (step === 3) stage.classList.add('legend');
          await nap(620 + step * 170);
        }
        // The tease: the light flickers toward the next rarity... and settles back.
        if (target < 3 && !fast && Math.random() < TEASE[target]) {
          const now = COLORS[ORDER[target]];
          const next = COLORS[ORDER[target + 1]];
          ctx.sfx.rattle(); ctx.haptic('LIGHT');
          react('hop');
          for (let i = 0; i < 7; i++) {
            const c = i % 2 ? now : next;
            set('--cc', c); halo.style.setProperty('--cc', c);
            await wait(i < 4 ? 110 : 150);
          }
          glowTo(target, 0.6 + target * 0.13);
          ctx.sfx.tick();
          react('slump');
          await wait(450);
        }
        stopCharge();
        peek();
      };

      // Ears first. One more tap launches the pup out (or it hops out by itself).
      const peek = async () => {
        phase = 'peek';
        yard.classList.add('peeking');
        ctx.sfx.sniff();
        await nap(380);
        yard.classList.add('wiggle');
        hint.textContent = 'Tap to pull!';
        hint.classList.remove('gone');
        await new Promise((go) => { pullNow = go; setTimeout(go, fast ? 500 : 2600); });
        if (phase !== 'peek') return;
        phase = 'done';
        hint.classList.add('gone');
        react('cheer');
        yard.classList.add('burst');
        const pt = hole();
        const c = COLORS[result.rarity];
        // The pup itself flies up out of the hole toward the camera.
        if (!reduced()) {
          const fly = fxAt(stage, pt, 'launch');
          fly.innerHTML = ctx.renderPup(result.pup, { plain: true });
          fly.style.setProperty('--cc', c);
        }
        ctx.sfx.whoosh ? ctx.sfx.whoosh() : ctx.sfx.pop();
        ctx.haptic('HEAVY');
        shake(6 + target * 3);
        shock(stage, pt, c, 320 + target * 80);
        shock(stage, pt, '#ffffff', 260 + target * 60, 90);
        if (target >= 1) shock(stage, pt, c, 420 + target * 90, 180);
        stage.classList.add('launched');
        burst(fxAt(stage, pt), c, 22 + target * 12, 170 + target * 35);
        dirtSpray(fxAt(stage, pt), 22, 180);
        await wait(reduced() ? 0 : 380);
        ctx.sfx.boom ? ctx.sfx.boom(target) : ctx.sfx.pop();
        flash(c);
        await wait(reduced() ? 0 : 140);
        resolve();
      };

      stage.addEventListener('click', () => {
        if (phase === 'dig') dig1();
        else if (phase === 'glow') fast = true;
        else if (phase === 'peek' && pullNow) pullNow();
      });
      armIdle();
    });
  }

  function moundMini() {
    return `<svg class="mini-yard" viewBox="0 0 60 50" aria-hidden="true">
      <ellipse cx="30" cy="39" rx="28" ry="10" fill="${SOIL.deep}" stroke="${SOIL.line}" stroke-width="1.4"/>
      <ellipse cx="30" cy="36" rx="28" ry="10" fill="${GRASS.mid}" stroke="${GRASS.line}" stroke-width="1.6"/>
      <path d="M8 33 C16 28 44 28 52 33" stroke="${GRASS.hi}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>
      <ellipse class="mini-glow" cx="30" cy="34" rx="16" ry="6"/>
      <ellipse class="mini-hole" cx="30" cy="34" rx="12" ry="4.2" fill="#1a0f08" stroke="${SOIL.lip}" stroke-width="2"/>
      <path class="mini-mound" d="M14 36 C12 26 20 20 26 22 C28 15 38 15 40 22 C46 22 48 30 46 36 Q30 39 14 36 Z" fill="${SOIL.lip}" stroke="${SOIL.line}" stroke-width="1.6" stroke-linejoin="round"/>
      <path class="mini-mound" d="M25 24 l10 6 M35 24 l-10 6" stroke="#fbeed2" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`;
  }

  root.PB = root.PB || {};
  root.PB.PullFX = { crank, single, dig, showResult, multi, burst, flash, yardSvg, COLORS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
