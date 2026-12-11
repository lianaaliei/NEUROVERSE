// NEUROVERSE: neuron firing, spiking network and Hodgkin–Huxley simulations.
(function () {
const C = { bg: '#1b1824', line: '#2f2a3b', text: '#ece8f3', muted: '#a49fb3', amber: '#f0a04b', teal: '#4fd1c5', pink: '#e07aa8', yellow: '#ffd36e', cyan: '#7fe8ff' };
const MONO = '12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';

function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w, h };
}
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const randn = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(6.2832 * Math.random());

// A loop that runs only while its view is visible.
function loop(fn) {
  let on = false, last = 0;
  const f = t => { if (!on) return; fn(Math.min(50, t - (last || t)), t); last = t; requestAnimationFrame(f); };
  return { start() { if (!on) { on = true; last = 0; requestAnimationFrame(f); } }, stop() { on = false; } };
}

// ---------------- Neuron view ----------------
function initNeuron(cv, stepsEl, fireBtn) {
  let L, st = null, tFire = -1e9, now = 0, off = null, lastStep = -1;
  const steps = [...stepsEl.children];
  function tree(x, y, ang, len, depth, r, out, w) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    out.push([x, y, x2, y2, w]);
    if (depth > 0) for (const s of [-1, 1]) tree(x2, y2, ang + s * (0.25 + r() * 0.45), len * (0.62 + r() * 0.18), depth - 1, r, out, w * 0.7);
    return out;
  }
  function layout() {
    const { w, h } = fit(cv), portrait = w < 820, H = portrait ? h * 0.56 : h, W = portrait ? w : w - 370;
    const s = Math.min(W, H) / 600, r = rng(7);
    const A = { x: W * 0.2, y: H * 0.5 }, B = { x: W * 0.84, y: H * 0.5 };
    const dA = [], dB = [];
    for (let k = 0; k < 6; k++) tree(A.x, A.y, Math.PI * (0.55 + k * 0.18) + r() * 0.2, 70 * s, 4, r, dA, 4 * s);
    const tips = [];
    for (let k = -1; k <= 1; k++) { const tx = W * 0.66, ty = B.y + k * 70 * s; dB.push([B.x, B.y, tx, ty, 4 * s]); tips.push({ x: tx, y: ty }); }
    for (let k = 0; k < 4; k++) tree(B.x, B.y, -Math.PI * 0.35 + k * 0.23 * Math.PI, 55 * s, 3, r, dB, 3.5 * s);
    const axon = []; const x0 = A.x + 14 * s, x1 = W * 0.56;
    for (let i = 0; i <= 60; i++) { const t = i / 60; axon.push({ x: x0 + (x1 - x0) * t, y: A.y + Math.sin(t * 6) * 10 * s * (1 - t) }); }
    const terms = tips.map(p => { const e = { x: p.x - 13 * s, y: p.y }, a = axon[60], pts = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push({ x: a.x + (e.x - a.x) * t, y: a.y + (e.y - a.y) * (t * t * (3 - 2 * t)) }); } return pts; });
    L = { w, h, W, H, s, A, B, dA, dB, tips, axon, terms };
    // static glow layer
    off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
    const o = off.getContext('2d'), d = cv.width / w; o.setTransform(d, 0, 0, d, 0, 0); o.globalCompositeOperation = 'lighter'; o.lineCap = 'round';
    const strokeSet = (segs, col) => { for (const [a, al] of [[5, 0.05], [2.2, 0.12], [1, 0.8]]) { o.strokeStyle = col; o.globalAlpha = al; for (const g of segs) { o.lineWidth = g[4] * a; o.beginPath(); o.moveTo(g[0], g[1]); o.lineTo(g[2], g[3]); o.stroke(); } } };
    strokeSet(dA, C.teal); strokeSet(dB, '#5fb8ff');
    const path = (pts, col, wd) => { for (const [a, al] of [[5, 0.05], [2.2, 0.14], [1, 0.85]]) { o.strokeStyle = col; o.globalAlpha = al; o.lineWidth = wd * a; o.beginPath(); pts.forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y)); o.stroke(); } };
    path(axon, C.cyan, 3 * s); terms.forEach(t => path(t, C.cyan, 2 * s));
    o.globalAlpha = 0.35; o.strokeStyle = '#d8f6ff';   // myelin sheaths
    for (let i = 4; i < 56; i += 8) { o.lineWidth = 9 * s; o.beginPath(); o.moveTo(axon[i].x, axon[i].y); o.lineTo(axon[i + 6].x, axon[i + 6].y); o.stroke(); }
    o.globalAlpha = 1;
    terms.forEach(t => { const p = t[20]; glowDot(o, p.x, p.y, 8 * s, C.yellow, 0.8); });
    glowDot(o, A.x, A.y, 22 * s, C.yellow, 1); glowDot(o, B.x, B.y, 18 * s, '#5fb8ff', 0.9);
  }
  function glowDot(o, x, y, r, col, a) {
    const g = o.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    o.globalAlpha = a; o.fillStyle = g; o.beginPath(); o.arc(x, y, r * 3, 0, 7); o.fill(); o.globalAlpha = 1;
  }
  const along = (pts, t) => { const f = Math.max(0, Math.min(1, t)) * (pts.length - 1), i = Math.floor(f), j = Math.min(i + 1, pts.length - 1), u = f - i; return { x: pts[i].x + (pts[j].x - pts[i].x) * u, y: pts[i].y + (pts[j].y - pts[i].y) * u }; };
  function fire() { if (now - tFire > 4600) { tFire = now; st = Array.from({ length: 36 }, () => ({ k: Math.floor(Math.random() * 3), d: Math.random() * 0.5, j: (Math.random() - 0.5) })); } }
  cv.addEventListener('click', fire); fireBtn.addEventListener('click', fire);
  new ResizeObserver(() => off && layout()).observe(cv);
  const lp = loop((dt, t) => {
    now = t; if (!off) layout();
    const { ctx, w, h } = fit(cv), { s, A, B, axon, terms, tips, dA } = L, e = (now - tFire) / 1000;
    ctx.fillStyle = '#17141f'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(off, 0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    let step = -1;
    if (e >= 0 && e < 4.6) {
      step = e < 0.6 ? 0 : e < 1 ? 1 : e < 2.1 ? 2 : e < 2.5 ? 3 : e < 3.3 ? 4 : 5;
      if (e < 0.7) for (let i = 0; i < dA.length; i += 3) { const g = dA[i], u = Math.min(1, e / 0.6); glowDot(ctx, g[2] + (A.x - g[2]) * u, g[3] + (A.y - g[3]) * u, 2.5 * s, C.teal, 0.6 * (1 - u * 0.5)); }
      if (e > 0.4 && e < 1.4) glowDot(ctx, A.x, A.y, 30 * s, C.yellow, Math.sin(Math.PI * (e - 0.4)) * 0.9);
      if (e > 0.9 && e < 2.2) { const u = (e - 0.9) / 1.0;
        if (u <= 1) for (let k = 0; k < 6; k++) { const p = along(axon, u - k * 0.02); glowDot(ctx, p.x, p.y, (7 - k) * s, '#ffffff', 0.7 - k * 0.1); }
        else terms.forEach(t => { const p = along(t, (u - 1) / 0.2); glowDot(ctx, p.x, p.y, 6 * s, '#ffffff', 0.8); }); }
      if (e > 2.1 && e < 2.8) terms.forEach(t => glowDot(ctx, t[20].x, t[20].y, 12 * s, C.amber, Math.sin(Math.PI * (e - 2.1) / 0.7)));
      if (e > 2.25 && e < 3.6) for (const q of st) { const u = (e - 2.25 - q.d * 0.6) / 0.7; if (u < 0 || u > 1.2) continue;
        const a = terms[q.k][20], b = tips[q.k]; glowDot(ctx, a.x + (b.x - a.x) * Math.min(u, 1), a.y + q.j * 14 * s * Math.sin(Math.PI * Math.min(u, 1)), 1.6 * s, C.amber, u > 1 ? 1.2 - u : 0.9); }
      if (e > 3.1 && e < 4.4) { const u = (e - 3.1) / 0.6; tips.forEach(p => glowDot(ctx, p.x + (B.x - p.x) * Math.min(1, u), p.y + (B.y - p.y) * Math.min(1, u), 3 * s, '#5fb8ff', 0.8));
        if (u > 0.8) glowDot(ctx, B.x, B.y, 26 * s, '#5fb8ff', Math.max(0, Math.sin(Math.PI * (u - 0.8) / 1.4))); }
    }
    ctx.globalCompositeOperation = 'source-over';
    drawInset(ctx, e, s);
    ctx.font = MONO; ctx.fillStyle = C.muted;
    ctx.fillText('NEURON A', A.x - 30 * s, A.y + 90 * s); ctx.fillText('NEURON B', B.x - 30 * s, B.y + 110 * s);
    ctx.fillText(e > 0.9 && e < 2.1 ? 'membrane: +40 mV (spike)' : 'membrane: −70 mV (rest)', 16, 24);
    if (step !== lastStep) { steps.forEach((li, i) => li.classList.toggle('on', i === step)); lastStep = step; }
  });
  function drawInset(ctx, e, s) {
    const R = Math.max(60, 80 * s), cx = R + 16, cy = L.H - R - 16; if (L.H < 260) return;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = '#211d2b'; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); ctx.clip();
    ctx.fillStyle = 'rgba(127,232,255,.18)'; ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.55, R * 0.8, R * 0.42, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(95,184,255,.18)'; ctx.fillRect(cx - R, cy + R * 0.18, 2 * R, R);
    ctx.fillStyle = C.teal; for (let i = -3; i <= 3; i++) ctx.fillRect(cx + i * R * 0.2 - 3, cy + R * 0.14, 6, 6);
    const rel = e > 2.1 && e < 3.6;
    for (let i = 0; i < 7; i++) { const vx = cx + (i - 3) * R * 0.18, vy = cy - R * 0.45 + (i % 2) * R * 0.15 + (rel ? Math.min(1, (e - 2.1) / 0.4) * R * 0.25 : 0);
      ctx.strokeStyle = C.amber; ctx.beginPath(); ctx.arc(vx, vy, R * 0.07, 0, 7); ctx.stroke(); }
    if (rel && st) { ctx.fillStyle = C.amber; for (const q of st) { const u = Math.max(0, Math.min(1, (e - 2.4 - q.d * 0.5) / 0.6)); ctx.beginPath(); ctx.arc(cx + q.j * R * 1.4, cy - R * 0.1 + u * R * 0.26, 2.2, 0, 7); ctx.fill(); } }
    ctx.restore(); ctx.font = MONO; ctx.fillStyle = C.muted; ctx.fillText('SYNAPSE ×100,000', cx - R * 0.9, cy - R - 6);
  }
  return { start() { lp.start(); if (tFire < 0) setTimeout(fire, 400); }, stop: lp.stop };
}

// ---------------- Spiking network (LIF) ----------------
function initCircuits($) {
  const net = $('#netCv'), ras = $('#rasterCv'), rate = $('#rateCv');
  const P = { N: 80, E: 0.8, p: 0.1, I: 16, S: 8 }, dt = 0.5, tau = 20, EL = -65, VT = -50, VR = -65, REF = 2;
  let n, v, isE, xy, out, last, stimU, spikes, bins, binAcc, t = 0, paused = false, edges = null;
  function build() {
    n = P.N; const r = rng(42 + n); v = new Float32Array(n).map(() => EL + Math.random() * 15);
    isE = Array.from({ length: n }, (_, i) => i < Math.round(n * P.E));
    xy = Array.from({ length: n }, (_, i) => { const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / n) * 0.9; return [0.5 + rr * Math.cos(a) * 0.5, 0.5 + rr * Math.sin(a) * 0.5]; });
    out = Array.from({ length: n }, (_, i) => { const o = []; for (let j = 0; j < n; j++) if (j !== i && r() < P.p) o.push(j); return o; });
    last = new Float32Array(n).fill(-1e9); stimU = new Float32Array(n); spikes = []; bins = []; binAcc = 0; edges = null;
  }
  function step() {
    const fired = [];
    for (let i = 0; i < n; i++) {
      if (t - last[i] < REF) continue;
      const I = P.I + (t < stimU[i] ? 40 : 0);
      v[i] += (dt / tau) * (-(v[i] - EL) + I) + P.S * Math.sqrt(dt / tau) * randn();
      if (v[i] >= VT) { v[i] = VR; last[i] = t; fired.push(i); }
    }
    for (const i of fired) { const w = isE[i] ? 1.6 : -6.5; for (const j of out[i]) if (t - last[j] >= REF) v[j] += w; spikes.push([t, i]); }
    binAcc += fired.length; t += dt;
    if (Math.round(t / dt) % 20 === 0) { bins.push(binAcc / (n * 0.01)); binAcc = 0; if (bins.length > 200) bins.shift(); }
  }
  function drawNet() {
    const { ctx, w, h } = fit(net), S = Math.min(w, h);
    const X = i => (w - S) / 2 + xy[i][0] * S, Y = i => (h - S) / 2 + xy[i][1] * S;
    if (!edges || edges.width !== net.width) {
      edges = document.createElement('canvas'); edges.width = net.width; edges.height = net.height;
      const o = edges.getContext('2d'), d = net.width / w; o.setTransform(d, 0, 0, d, 0, 0); o.lineWidth = 0.6;
      for (let i = 0; i < n; i++) { o.strokeStyle = isE[i] ? 'rgba(79,209,197,.07)' : 'rgba(224,122,168,.09)'; for (const j of out[i]) { o.beginPath(); o.moveTo(X(i), Y(i)); o.lineTo(X(j), Y(j)); o.stroke(); } }
    }
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); ctx.drawImage(edges, 0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const f = Math.exp(-(t - last[i]) / 25), col = isE[i] ? C.teal : C.pink;
      if (f > 0.05) { ctx.globalAlpha = f * 0.5; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(i), Y(i), 6 + f * 8, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 0.35 + 0.65 * Math.max(f, (v[i] - EL) / (VT - EL) * 0.5); ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(X(i), Y(i), isE[i] ? 4 : 4.5, 0, 7); ctx.fill();
      if (t < stimU[i]) { ctx.globalAlpha = 1; ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(i), Y(i), 9, 0, 7); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function drawRaster() {
    const { ctx, w, h } = fit(ras); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    while (spikes.length && spikes[0][0] < t - 1000) spikes.shift();
    for (const [st, i] of spikes) { ctx.fillStyle = isE[i] ? C.teal : C.pink; ctx.fillRect(((st - t + 1000) / 1000) * w, (i / n) * (h - 4) + 2, 2, Math.max(1.5, h / n - 0.5)); }
    const r = fit(rate), c2 = r.ctx; c2.fillStyle = C.bg; c2.fillRect(0, 0, r.w, r.h);
    const mx = Math.max(20, ...bins); c2.strokeStyle = C.line; c2.beginPath(); c2.moveTo(0, r.h - 16); c2.lineTo(r.w, r.h - 16); c2.stroke();
    c2.strokeStyle = C.amber; c2.lineWidth = 1.5; c2.beginPath();
    bins.forEach((b, i) => { const x = (i / 199) * r.w, y = r.h - 16 - (b / mx) * (r.h - 30); i ? c2.lineTo(x, y) : c2.moveTo(x, y); }); c2.stroke();
    c2.font = MONO; c2.fillStyle = C.muted; c2.fillText(mx.toFixed(0) + ' Hz', 6, 14); c2.fillText('−2 s', 6, r.h - 3); c2.fillText('now', r.w - 30, r.h - 3);
    const avg = bins.slice(-20).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(20, bins.length));
    $('#rateOut').textContent = avg.toFixed(1) + ' Hz';
  }
  net.addEventListener('pointerdown', e => {
    const r = net.getBoundingClientRect(), S = Math.min(r.width, r.height);
    const px = (e.clientX - r.left - (r.width - S) / 2) / S, py = (e.clientY - r.top - (r.height - S) / 2) / S;
    let best = -1, bd = 0.004; for (let i = 0; i < n; i++) { const d = (xy[i][0] - px) ** 2 + (xy[i][1] - py) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best >= 0) stimU[best] = t + 60;
  });
  const bind = (id, outId, key, f, fmt) => { const el = $(id), o = $(outId); const u = () => { P[key] = f(+el.value); o.textContent = fmt(P[key]); }; el.addEventListener('input', () => { u(); if (key === 'N' || key === 'E' || key === 'p') build(); }); u(); };
  bind('#nN', '#nOut', 'N', x => x, x => x); bind('#nE', '#eOut', 'E', x => x / 100, x => Math.round(x * 100) + '%');
  bind('#nP', '#pOut', 'p', x => x / 100, x => x.toFixed(2)); bind('#nI', '#iOut', 'I', x => x, x => x + ' mV');
  bind('#nS', '#sOut', 'S', x => x, x => x + ' mV');
  $('#netRebuild').onclick = build;
  $('#netPause').onclick = e => { paused = !paused; e.target.textContent = paused ? 'Run' : 'Pause'; };
  build();
  const hh = initHH($);
  const lp = loop(() => { if (!paused) for (let k = 0; k < 33; k++) step(); drawNet(); drawRaster(); hh.frame(); });
  return lp;
}

// ---------------- Hodgkin–Huxley ----------------
function initHH($) {
  const cv = $('#hhCv'), dt = 0.01;
  let V = -65, m = 0.053, h = 0.596, nn = 0.317, t = 0, pulseU = -1, Iset = 0, buf = [], spikes = [];
  const ex = (x, y) => Math.abs(x) < 1e-6 ? y : x / (1 - Math.exp(-x / y));
  $('#hhI').addEventListener('input', e => { Iset = e.target.value / 10; $('#hhIOut').textContent = Iset.toFixed(1); });
  $('#hhIOut').textContent = '0.0';
  $('#hhPulse').onclick = () => { pulseU = t + 1; };
  function sim(ms) {
    for (let k = 0; k < ms / dt; k++) {
      const an = 0.01 * ex(V + 55, 10), bn = 0.125 * Math.exp(-(V + 65) / 80), am = 0.1 * ex(V + 40, 10), bm = 4 * Math.exp(-(V + 65) / 18), ah = 0.07 * Math.exp(-(V + 65) / 20), bh = 1 / (1 + Math.exp(-(V + 35) / 10));
      const I = Iset + (t < pulseU ? 40 : 0);
      const Iion = 120 * m ** 3 * h * (V - 50) + 36 * nn ** 4 * (V + 77) + 0.3 * (V + 54.387);
      const pv = V; V += dt * (I - Iion);
      m += dt * (am * (1 - m) - bm * m); h += dt * (ah * (1 - h) - bh * h); nn += dt * (an * (1 - nn) - bn * nn);
      if (pv < 0 && V >= 0) spikes.push(t);
      t += dt; if (k % 10 === 0) buf.push([t, V, m, h, nn, I]);
    }
    while (buf.length && buf[0][0] < t - 100) buf.shift();
    while (spikes.length && spikes[0] < t - 100) spikes.shift();
  }
  function frame() {
    sim(0.5);
    const { ctx, w, h: H } = fit(cv), gates = $('#hhGates').checked, top = 18, bot = gates ? H * 0.62 : H - 22;
    const X = tt => ((tt - t + 100) / 100) * (w - 50) + 44, Y = v => top + ((50 - v) / 130) * (bot - top);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, H); ctx.font = MONO;
    for (const s of spikes) { ctx.fillStyle = 'rgba(164,159,179,.12)'; ctx.fillRect(X(s + 1), top, X(s + 8) - X(s + 1), bot - top); }
    if (spikes.length) { const s = spikes[spikes.length - 1]; ctx.fillStyle = C.muted; ctx.fillText('refractory', X(s + 1) + 2, bot - 6); ctx.fillStyle = C.amber; ctx.fillText('spike', X(s) - 18, top + 10); }
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; [40, 0, -40, -80].forEach(v => { ctx.beginPath(); ctx.moveTo(44, Y(v)); ctx.lineTo(w, Y(v)); ctx.stroke(); ctx.fillStyle = C.muted; ctx.fillText(v + '', 4, Y(v) + 4); });
    ctx.setLineDash([3, 4]); ctx.strokeStyle = C.amber; ctx.beginPath(); ctx.moveTo(44, Y(-55)); ctx.lineTo(w, Y(-55)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.amber; ctx.fillText('threshold ≈ −55 mV', w - 140, Y(-55) - 5);
    const line = (k, col, yf) => { ctx.strokeStyle = col; ctx.beginPath(); buf.forEach((b, i) => { const x = X(b[0]), y = yf(b[k]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); };
    ctx.lineWidth = 2; line(1, C.teal, Y); ctx.lineWidth = 1.2;
    if (gates) { const gy = g => H - 20 - g * (H - 30 - bot - 12);
      line(2, C.amber, gy); line(3, C.pink, gy); line(4, '#8fb3ff', gy);
      ctx.fillStyle = C.amber; ctx.fillText('m (Na open)', 48, bot + 22); ctx.fillStyle = C.pink; ctx.fillText('h (Na inactivation)', 150, bot + 22); ctx.fillStyle = '#8fb3ff'; ctx.fillText('n (K open)', 300, bot + 22); }
    ctx.fillStyle = C.text; ctx.fillText('V = ' + V.toFixed(1) + ' mV', w - 120, 14); ctx.fillStyle = C.muted; ctx.fillText('mV · last 100 ms', 48, 12);
  }
  return { frame };
}
Object.assign(window.NV, { C, MONO, fit, rng, loop, initNeuron, initCircuits });
})();
