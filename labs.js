// NEUROVERSE: Memory Lab and computational models.
(function () {
const { C, MONO, fit, loop } = window.NV;

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

function initMemory($) {
  // ---- A: Hebbian ----
  const hcv = $('#hebbCv'), pre = ['Bell', 'Light', 'Food'], col = [C.amber, '#8fb3ff', C.teal];
  let w = [0.1, 0.1, 1], fl = [0, 0, 0, 0], pulses = [], trials = 0;
  const TH = 0.5;
  function present(x) {
    const post = x.reduce((a, xi, i) => a + xi * w[i], 0) >= TH ? 1 : 0;
    x.forEach((xi, i) => { if (xi) { fl[i] = 1; pulses.push({ i, t: 0 }); } });
    if (post) setTimeout(() => (fl[3] = 1), 450);
    for (let i = 0; i < 2; i++) w[i] = Math.max(0.02, Math.min(1, w[i] + 0.18 * x[i] * post * (1 - w[i]) - 0.01 * (1 - x[i])));
    trials++;
    $('#hebbOut').textContent = `Trial ${trials} · output ${post ? 'FIRED' : 'silent'} · bell weight ${w[0].toFixed(2)} · light ${w[1].toFixed(2)} (fires at ≥ ${TH})`;
  }
  $('#hebbPair').onclick = () => present([1, 0, 1]);
  $('#hebbBell').onclick = () => present([1, 0, 0]);
  $('#hebbLight').onclick = () => present([0, 1, 0]);
  $('#hebbReset').onclick = () => { w = [0.1, 0.1, 1]; trials = 0; $('#hebbOut').textContent = 'Weights reset.'; };
  function drawHebb(dt) {
    const { ctx, w: W, h: H } = fit(hcv), px = W * 0.2, ox = W * 0.76, oy = H / 2, ys = [H * 0.22, H * 0.5, H * 0.78];
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.font = MONO; ctx.lineCap = 'round';
    ys.forEach((y, i) => { ctx.strokeStyle = col[i]; ctx.globalAlpha = 0.35 + 0.5 * w[i]; ctx.lineWidth = 1 + 12 * w[i]; ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(ox - 26, oy); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = C.text; ctx.fillText('w ' + w[i].toFixed(2), (px + ox) / 2 - 20, (y + oy) / 2 - 10); });
    pulses = pulses.filter(p => (p.t += dt / 450) < 1);
    for (const p of pulses) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + (ox - 26 - px) * p.t, ys[p.i] + (oy - ys[p.i]) * p.t, 4, 0, 7); ctx.fill(); }
    const node = (x, y, r, c, f, label) => { ctx.globalAlpha = 0.25 + f * 0.6; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r + f * 10, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = C.muted; ctx.fillText(label, x - r, y + r + 18); };
    ys.forEach((y, i) => node(px, y, 14, col[i], fl[i], pre[i]));
    node(ox, oy, 24, C.pink, fl[3], 'Output (salivate)');
    fl = fl.map(f => Math.max(0, f - dt / 600));
  }

  // ---- B: Hopfield ----
  const N = 8, hop = $('#hopCv'), EX = [
    ['..####..', '.#....#.', '#.#..#.#', '#......#', '#.#..#.#', '#..##..#', '.#....#.', '..####..'],
    ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
    ['#......#', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '#......#']];
  let grid = new Int8Array(N * N).fill(-1), pats = [], Wm = null, recall = null, paint = 0;
  const fromRows = rows => Int8Array.from(rows.join(''), ch => (ch === '#' ? 1 : -1));
  function train() { const n = N * N; Wm = new Float32Array(n * n); for (const p of pats) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) Wm[i * n + j] += p[i] * p[j] / n; }
  function thumbs() {
    const box = $('#hopStored'); box.textContent = '';
    pats.forEach((p, k) => { const c = document.createElement('canvas'); c.width = c.height = 8; c.title = 'Load pattern ' + (k + 1); const x = c.getContext('2d');
      p.forEach((v, i) => { x.fillStyle = v > 0 ? C.teal : '#2a2536'; x.fillRect(i % 8, (i / 8) | 0, 1, 1); });
      c.style.imageRendering = 'pixelated'; c.onclick = () => { grid = p.slice(); }; box.appendChild(c); });
    $('#hopOut').textContent = `${pats.length} / 5 patterns stored. Tap a thumbnail to load it.`;
  }
  EX.forEach(e => pats.push(fromRows(e))); train(); thumbs();
  const cell = e => { const r = hop.getBoundingClientRect(), S = Math.min(r.width, r.height), x = Math.floor((e.clientX - r.left - (r.width - S) / 2) / S * N), y = Math.floor((e.clientY - r.top - (r.height - S) / 2) / S * N); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; };
  hop.addEventListener('pointerdown', e => { const i = cell(e); if (i < 0) return; recall = null; paint = -grid[i]; grid[i] = paint; hop.setPointerCapture(e.pointerId); });
  hop.addEventListener('pointermove', e => { if (!paint) return; const i = cell(e); if (i >= 0) grid[i] = paint; });
  hop.addEventListener('pointerup', () => (paint = 0));
  $('#hopStore').onclick = () => { if (pats.length >= 5) { $('#hopOut').textContent = 'Memory full: 5 patterns is the reliable limit for 64 neurons. Forget all to start again.'; return; } pats.push(grid.slice()); train(); thumbs(); };
  $('#hopNoise').onclick = () => { recall = null; for (let i = 0; i < 64; i++) if (Math.random() < 0.2) grid[i] *= -1; };
  $('#hopHalf').onclick = () => { recall = null; for (let i = 32; i < 64; i++) grid[i] = -1; };
  $('#hopClear').onclick = () => { recall = null; grid.fill(-1); };
  $('#hopForget').onclick = () => { pats = []; Wm = null; thumbs(); };
  $('#hopRecall').onclick = () => { if (!pats.length) { $('#hopOut').textContent = 'Store a pattern first.'; return; } recall = { order: [...Array(64).keys()].sort(() => Math.random() - 0.5), k: 0, changed: 0, sweeps: 0, hot: -1 }; };
  function stepRecall() {
    for (let s = 0; s < 3 && recall; s++) {
      const i = recall.order[recall.k]; let hsum = 0; for (let j = 0; j < 64; j++) hsum += Wm[i * 64 + j] * grid[j];
      const nv = hsum >= 0 ? 1 : -1; if (nv !== grid[i]) { grid[i] = nv; recall.changed++; } recall.hot = i;
      if (++recall.k === 64) { recall.k = 0; recall.sweeps++;
        if (!recall.changed || recall.sweeps > 8) { const ov = pats.map(p => Math.abs(p.reduce((a, v, j) => a + v * grid[j], 0)) / 64), b = ov.indexOf(Math.max(...ov));
          $('#hopOut').textContent = `Settled after ${recall.sweeps} sweeps · closest to pattern ${b + 1} (${Math.round(ov[b] * 100)}% match)`; recall = null; }
        else recall.changed = 0; }
    }
  }
  function drawHop() {
    if (recall) stepRecall();
    const { ctx, w: W, h: H } = fit(hop), S = Math.min(W, H), c = S / N, x0 = (W - S) / 2, y0 = (H - S) / 2;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 64; i++) { const x = x0 + (i % N) * c, y = y0 + ((i / N) | 0) * c;
      ctx.fillStyle = grid[i] > 0 ? C.teal : '#262131'; ctx.fillRect(x + 2, y + 2, c - 4, c - 4);
      if (recall && recall.hot === i) { ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, c - 4, c - 4); } }
  }

  // ---- C: Ebbinghaus ----
  const ecv = $('#ebbCv'), DAYS = 60; let reviews = [1, 3, 7, 14, 30];
  const ret = (t, revs) => { let S = 1.5, lastR = 0; for (const r of revs) { if (r > t) break; S *= 2.2; lastR = r; } return Math.exp(-(t - lastR) / S); };
  ecv.addEventListener('click', e => { const r = ecv.getBoundingClientRect(), d = Math.round((e.clientX - r.left - 40) / (r.width - 56) * DAYS);
    if (d < 1 || d > DAYS) return; const k = reviews.findIndex(x => Math.abs(x - d) <= 1); if (k >= 0) reviews.splice(k, 1); else reviews.push(d); reviews.sort((a, b) => a - b); });
  $('#ebbSugg').onclick = () => (reviews = [1, 3, 7, 14, 30]); $('#ebbClear').onclick = () => (reviews = []);
  function drawEbb() {
    const { ctx, w: W, h: H } = fit(ecv), X = d => 40 + d / DAYS * (W - 56), Y = r => 14 + (1 - r) * (H - 44);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.font = MONO;
    [0, .5, 1].forEach(r => { ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(40, Y(r)); ctx.lineTo(W - 16, Y(r)); ctx.stroke(); ctx.fillStyle = C.muted; ctx.fillText(r * 100 + '%', 2, Y(r) + 4); });
    [0, 10, 20, 30, 40, 50, 60].forEach(d => ctx.fillText('d' + d, X(d) - 8, H - 10));
    const curve = (revs, col, dash) => { ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 600; i++) { const d = i / 10, y = Y(ret(d, revs)); i ? ctx.lineTo(X(d), y) : ctx.moveTo(X(d), y); } ctx.stroke(); ctx.setLineDash([]); };
    curve([], C.muted, [3, 4]); curve(reviews, C.amber, []);
    ctx.fillStyle = C.teal; reviews.forEach(d => { ctx.beginPath(); ctx.arc(X(d), Y(1), 5, 0, 7); ctx.fill(); });
    ctx.fillStyle = C.text; ctx.fillText(`Day 60: ${Math.round(ret(60, reviews) * 100)}% with ${reviews.length} reviews · ${Math.round(ret(60, []) * 100)}% without`, 48, 12 + 14);
  }
  // reminders
  const DAY = 864e5, today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function renderRem() {
    const list = $('#remList'), rs = store.get('nv-reminders', []); list.textContent = '';
    rs.forEach((r, k) => {
      const next = r.days.map(d => r.start + d * DAY).find(t => t >= today()), li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), x = document.createElement('button');
      b.textContent = r.topic;
      s.textContent = next === undefined ? 'All reviews done' : next === today() ? 'Review due today' : 'Next review ' + new Date(next).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      if (next === today()) s.className = 'due';
      x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + r.topic); x.onclick = () => { rs.splice(k, 1); store.set('nv-reminders', rs); renderRem(); };
      li.append(b, s, x); list.appendChild(li);
    });
  }
  $('#remAdd').onclick = () => { const t = $('#remTopic').value.trim(); if (!t) return; const rs = store.get('nv-reminders', []); rs.push({ topic: t, start: today(), days: [1, 3, 7, 14, 30] }); store.set('nv-reminders', rs); $('#remTopic').value = ''; renderRem(); };
  renderRem();
