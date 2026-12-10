// NEUROVERSE: procedural 3D brain (illustrative, not anatomically exact).
(function () {
const THREE = window.THREE, { OrbitControls } = THREE, { REGIONS } = window.NV;

const REG = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const LOBES = ['frontal', 'parietal', 'temporal', 'occipital'];
const AREAS = ['prefrontal', 'motor', 'broca', 'somato', 'supramarginal', 'angular', 'auditory', 'wernicke', 'visual'];
const AX = Object.fromEntries(AREAS.map((a, i) => [a, i]));

// ---- improved Perlin noise ----
const P = new Uint8Array(512);
{ const p = [...Array(256).keys()]; let s = 1337;
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + t * (b - a);
const grad = (h, x, y, z) => { const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
function noise(x, y, z) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  const X = fx & 255, Y = fy & 255, Z = fz & 255; x -= fx; y -= fy; z -= fz;
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  return lerp(lerp(lerp(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u), lerp(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    lerp(lerp(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u), lerp(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}
const clamp01 = t => Math.max(0, Math.min(1, t));
const sstep = t => { t = clamp01(t); return t * t * (3 - 2 * t); };

// ---- anatomy in unit-sphere coords: l lateral(+)/medial(-), y up, z front ----
const yS = z => -0.18 - 0.32 * z;   // lateral (Sylvian) fissure
const zC = y => 0.15 - 0.28 * y;     // central sulcus
function lobeOf(l, y, z) {
  if (z < -0.66 - 0.08 * y) return 3;
  if (y < yS(z) && z > -0.62 && z < 0.8) return 2;
  return z > zC(y) ? 0 : 1;
}
function areaOf(lobe, l, y, z, left) {
  const dc = z - zC(y), ds = y - yS(z);
  if (lobe === 0) {
    if (dc < 0.13 && y > -0.05) return AX.motor;
    if (left && z > 0.3 && z < 0.64 && ds > 0 && ds < 0.2 && l > 0.2) return AX.broca;
    if (z > 0.58) return AX.prefrontal;
  } else if (lobe === 1) {
    if (dc > -0.13 && y > -0.05) return AX.somato;
    if (z < -0.3 && ds > 0.1 && y < 0.5 && l > 0.15) return AX.angular;
    if (ds > 0 && ds < 0.32 && l > 0.15) return AX.supramarginal;
  } else if (lobe === 2) {
    if (ds > -0.13 && z > -0.15 && z < 0.25 && l > 0) return AX.auditory;
    if (left && ds > -0.16 && z <= -0.15 && z > -0.56 && l > 0) return AX.wernicke;
  } else if (z < -0.9 || (l < -0.4 && z < -0.76)) return AX.visual;
  return -1;
}
function shape(l, y, z) {
  let L = l > 0 ? l * 0.5 : l * 0.11, Y = y > 0 ? y * 0.62 : y * 0.42, Z = z * 0.96;
  const tw = sstep((yS(z) - y) / 0.25) * sstep((z + 0.62) / 0.25) * sstep((0.9 - z) / 0.25) * sstep((l + 0.3) / 0.4);
  Y -= 0.15 * tw; L += 0.04 * tw;
  const to = clamp01((-z - 0.35) / 0.65), tf = clamp01((z - 0.45) / 0.55);
  L *= 1 - 0.3 * to * to - 0.18 * tf * tf; Y *= 1 - 0.22 * to * to;
  if (y < 0) Y *= 1 - 0.45 * to - 0.3 * tf;
  // grooves: lateral fissure and central sulcus
  const gs = Math.exp(-(((y - yS(z)) / 0.05) ** 2)) * clamp01(l * 3) * sstep((z + 0.5) / 0.15) * sstep((0.8 - z) / 0.15);
  const gc = Math.exp(-(((z - zC(y)) / 0.03) ** 2)) * sstep((y - yS(z)) / 0.1);
  return [L, Y, Z, gs * 0.07 + gc * 0.03];
}

function mergeGeo(geo) {
  const p = geo.attributes.position.array, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.length; i += 3) {
    const k = Math.round(p[i] * 1e4) + ',' + Math.round(p[i + 1] * 1e4) + ',' + Math.round(p[i + 2] * 1e4);
    let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p[i], p[i + 1], p[i + 2]); }
    idx.push(j);
  }
  return { pos, idx };
}

function buildHemisphere(side, detail) {
  const { pos: unit, idx } = mergeGeo(new THREE.IcosahedronGeometry(1, detail));
  const n = unit.length / 3, pos = new Float32Array(n * 3), groove = new Float32Array(n);
  const lobe = new Uint8Array(n), area = new Int8Array(n), lat = new Float32Array(n), left = side === 1;
  for (let i = 0; i < n; i++) {
    const l = unit[i * 3] * side, y = unit[i * 3 + 1], z = unit[i * 3 + 2];
    const [L, Y, Z, g] = shape(l, y, z);
    pos[i * 3] = side * (0.125 + L); pos[i * 3 + 1] = Y; pos[i * 3 + 2] = Z;
    groove[i] = g; lat[i] = l;
    lobe[i] = lobeOf(l, y, z); area[i] = areaOf(lobe[i], l, y, z, left);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const nrm = geo.attributes.normal.array, ao = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const wx = noise(x * 1.4 + 11, y * 1.4, z * 1.4), wy = noise(x * 1.4, y * 1.4 + 23, z * 1.4), wz = noise(x * 1.4, y * 1.4, z * 1.4 + 37);
    const qx = x + 0.22 * wx, qy = y + 0.22 * wy, qz = z + 0.22 * wz;
    const a = Math.sqrt(Math.abs(noise(qx * 5.6, qy * 5.6, qz * 5.6))), b = Math.sqrt(Math.abs(noise(qx * 12 + 5, qy * 12, qz * 12)));
    const d = 0.05 * (a - 0.45) + 0.012 * (b - 0.45) - groove[i];
    pos[i * 3] += nrm[i * 3] * d; pos[i * 3 + 1] += nrm[i * 3 + 1] * d; pos[i * 3 + 2] += nrm[i * 3 + 2] * d;
    ao[i] = Math.min(1, 0.5 + 0.75 * a) * (1 - 2.5 * groove[i]);
  }
  geo.computeVertexNormals();
  const base = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.set(REG[LOBES[lobe[i]]].color);
    base[i * 3] = c.r * ao[i]; base[i * 3 + 1] = c.g * ao[i]; base[i * 3 + 2] = c.b * ao[i];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(base.slice(), 3));
  return { geo, idx, lobe, area, lat, base, n, side };
}

function createBrain(container, labelsEl, { onHover, onSelect }) {
  const mobile = matchMedia('(max-width: 820px)').matches || navigator.maxTouchPoints > 1;
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 2));
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#17141f');
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(3.6, 0.5, 0.2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.minDistance = 1.6; controls.maxDistance = 8; controls.autoRotateSpeed = 1.2;

  scene.add(new THREE.HemisphereLight('#fff4ea', '#3a2f48', 1.1));
  const key = new THREE.DirectionalLight('#fff1e2', 2.2); key.position.set(3, 4, 4); scene.add(key);
  const fill = new THREE.DirectionalLight('#b9b0ff', 0.8); fill.position.set(-4, 1, -2); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffd9c4', 1.0); rim.position.set(0, 2, -5); scene.add(rim);
  const camLight = new THREE.PointLight('#ffffff', 0.9, 0, 0); camera.add(camLight); scene.add(camera);

  const root = new THREE.Group(); root.position.y = 0.12; scene.add(root);
  const cortexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0, side: THREE.DoubleSide });
  const detail = mobile ? 44 : 60;
  const hemis = [1, -1].map(side => {
    const h = buildHemisphere(side, detail), group = new THREE.Group();
    h.meshes = LOBES.map((_, li) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', h.geo.attributes.position); g.setAttribute('normal', h.geo.attributes.normal); g.setAttribute('color', h.geo.attributes.color);
      const sub = [];
      for (let t = 0; t < h.idx.length; t += 3) if (h.lobe[h.idx[t]] === li) sub.push(h.idx[t], h.idx[t + 1], h.idx[t + 2]);
      g.setIndex(sub);
      const m = new THREE.Mesh(g, cortexMat); m.userData = { hemi: h }; group.add(m); return m;
    });
    h.group = group; root.add(group); return h;
  });

  // cerebellum: ellipsoid with fine folia
  const cg = new THREE.SphereGeometry(1, 160, 110), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const ang = Math.atan2(y + 0.4, z + 0.2), fol = Math.abs(Math.sin(ang * 26 + noise(x * 3, y * 3, z * 3) * 1.5));
    const vermis = 1 - 0.18 * Math.exp(-((x / 0.12) ** 2)) * (y > -0.2 ? 1 : 0.3);
    const r = (1 + 0.035 * Math.sqrt(fol)) * vermis;
    cp.setXYZ(i, x * 0.55 * r, y * 0.24 * r * (y > 0 ? 0.9 : 1), z * 0.3 * r);
  }
  cg.computeVertexNormals();
  const cereb = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: REG.cerebellum.color, roughness: 0.7, emissive: '#000000', side: THREE.DoubleSide }));
  cereb.position.set(0, -0.44, -0.6); cereb.rotation.x = 0.25; cereb.userData.id = 'cerebellum'; root.add(cereb);
  const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.12, -0.08), new THREE.Vector3(0, -0.42, -0.2), new THREE.Vector3(0, -0.75, -0.3), new THREE.Vector3(0, -1.05, -0.34)]);
  const sg = new THREE.TubeGeometry(stemCurve, 40, 0.12, 28, false), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const y = sp.getY(i), k = 0.75 + 0.35 * clamp01((y + 1.05) / 0.8) + 0.2 * Math.exp(-(((y + 0.42) / 0.1) ** 2)); sp.setX(i, sp.getX(i) * k); sp.setZ(i, (sp.getZ(i) - stemCurve.getPointAt(clamp01((-0.12 - y) / 0.93)).z) * k + stemCurve.getPointAt(clamp01((-0.12 - y) / 0.93)).z); }
  sg.computeVertexNormals();
  const stem = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: REG.brainstem.color, roughness: 0.6, emissive: '#000000' }));
  stem.userData.id = 'brainstem'; root.add(stem);

  // deep structures
  const deep = new THREE.Group(); deep.visible = false; root.add(deep);
  const sph = new THREE.SphereGeometry(1, 32, 20);
  const mk = (geo, id, p, s) => {
    const col = REG[id].color, m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, roughness: 0.4 }));
    m.position.set(...p); if (s) m.scale.set(...s); m.userData.id = id; deep.add(m); return m;
  };
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), 48, r, 14, false);
  for (const s of [1, -1]) {
    mk(sph, 'thalamus', [s * 0.085, -0.03, -0.05], [0.075, 0.07, 0.12]);
    mk(sph, 'amygdala', [s * 0.25, -0.34, 0.2], [0.055, 0.055, 0.06]);
    mk(tube([[s * .27, -.37, .13], [s * .27, -.31, -.08], [s * .21, -.19, -.27], [s * .12, -.05, -.35]], 0.035), 'hippocampus', [0, 0, 0]);
    mk(sph, 'basal-ganglia', [s * 0.22, -0.02, 0.1], [0.05, 0.1, 0.15]);
    mk(tube([[s * .12, .03, .36], [s * .15, .14, .18], [s * .16, .13, -.06], [s * .18, .02, -.26], [s * .22, -.12, -.2]], 0.028), 'basal-ganglia', [0, 0, 0]);
  }
  mk(sph, 'hypothalamus', [0, -0.18, 0.08], [0.055, 0.05, 0.06]);
  mk(tube([[0, -.03, .32], [0, .1, .38], [0, .18, .18], [0, .19, -.12], [0, .11, -.38], [0, -.02, -.33]], 0.035), 'corpus-callosum', [0, 0, 0], [4, 1, 1]);

  // label anchors: centroid of each region on the left hemisphere
  const anchors = {};
  { const h = hemis[0], pa = h.geo.attributes.position.array, acc = {};
    const add = (id, i) => { const a = acc[id] || (acc[id] = [0, 0, 0, 0]); a[0] += pa[i * 3]; a[1] += pa[i * 3 + 1]; a[2] += pa[i * 3 + 2]; a[3]++; };
    for (let i = 0; i < h.n; i++) { if (h.lat[i] < 0.25) continue; if (h.area[i] < 0) add(LOBES[h.lobe[i]], i); else add(AREAS[h.area[i]], i); }
    for (const id in acc) { const a = acc[id]; anchors[id] = new THREE.Vector3(a[0] / a[3] + 0.08, a[1] / a[3] + 0.12, a[2] / a[3]); }
    anchors.cerebellum = new THREE.Vector3(0.45, -0.38, -0.66); anchors.brainstem = new THREE.Vector3(0.1, -0.75, -0.18);
  }
  const labelEls = {};
  for (const id in anchors) { const s = document.createElement('span'); s.textContent = REG[id].name; labelsEl.appendChild(s); labelEls[id] = s; }
  labelsEl.hidden = true;

  // state
  let hover = null, selected = null, act = null, explode = 0, deepOn = false, running = false, tween = null;
  const glow = new THREE.Color('#4fd1c5'), amber = new THREE.Color('#f0a04b'), white = new THREE.Color('#ffffff');
  const match = (h, i, id) => id && (LOBES[h.lobe[i]] === id || (h.area[i] >= 0 && AREAS[h.area[i]] === id));
  function recolor() {
    for (const h of hemis) {
      const col = h.geo.attributes.color, a = col.array, b = h.base;
      for (let i = 0; i < h.n; i++) {
        let r = b[i * 3], g = b[i * 3 + 1], bl = b[i * 3 + 2];
        if (selected && match(h, i, selected)) { r = lerp(r, amber.r, 0.5); g = lerp(g, amber.g, 0.5); bl = lerp(bl, amber.b, 0.5); }
        if (hover && match(h, i, hover)) { r = lerp(r, white.r, 0.25); g = lerp(g, white.g, 0.25); bl = lerp(bl, white.b, 0.25); }
        if (act) { const w = Math.max(act[LOBES[h.lobe[i]]] || 0, h.area[i] >= 0 ? act[AREAS[h.area[i]]] || 0 : 0) * 0.85;
          if (w > 0) { r = lerp(r, glow.r, w); g = lerp(g, glow.g, w); bl = lerp(bl, glow.b, w); } }
        a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = bl;
      }
      col.needsUpdate = true;
    }
    for (const m of [cereb, stem, ...deep.children]) {
      const id = m.userData.id, w = act ? act[id] || 0 : 0, isDeep = m.parent === deep;
      const e = w > 0 ? glow : id === selected ? amber : id === hover ? white : REG[id].color;
      m.material.emissive.set(e);
      m.material.emissiveIntensity = isDeep ? 0.45 + w * 1.6 + (id === selected ? 0.6 : 0) + (id === hover ? 0.4 : 0) : (w > 0 ? w * 0.9 : id === selected ? 0.35 : id === hover ? 0.15 : 0);
      if (isDeep && w > 0) m.material.emissive.set(REG[id].color);
    }
  }

  function applyExplode() {
    const e = explode * 0.5, dirs = [[0, 0.15, 1], [0, 0.8, -0.3], [0.7, -0.6, 0.1], [0, 0.1, -1]];
    for (const h of hemis) {
      h.group.position.x = h.side * e * 0.4;
      h.meshes.forEach((m, i) => { const d = dirs[i]; m.position.set(h.side * d[0] * e, d[1] * e, d[2] * e); });
    }
    cereb.position.set(0, -0.44 - e * 0.6, -0.6 - e * 0.5); stem.position.y = -e * 0.9;
  }
  function setDeep(on) {
    deepOn = on; deep.visible = on;
    cortexMat.transparent = on; cortexMat.opacity = on ? 0.14 : 1; cortexMat.depthWrite = !on; cortexMat.needsUpdate = true;
    for (const m of [cereb, stem]) { m.material.transparent = on; m.material.opacity = on ? 0.3 : 1; m.material.depthWrite = !on; m.material.needsUpdate = true; }
  }

  // picking
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (deepOn) { const d = ray.intersectObjects(deep.children, false)[0]; if (d) return d.object.userData.id; }
    const targets = [cereb, stem, ...hemis.filter(h => h.group.visible).flatMap(h => h.meshes)];
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) return null;
    if (hit.object.userData.id) return hit.object.userData.id;
    const h = hit.object.userData.hemi, i = hit.face.a;
    return h.area[i] >= 0 ? AREAS[h.area[i]] : LOBES[h.lobe[i]];
  }
  const el = renderer.domElement; let down = null, pending = null;
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) pending = [e.clientX, e.clientY]; });
  function doHover() {
    if (!pending) return; const [x, y] = pending; pending = null;
    const id = pick(x, y);
    if (id !== hover) { hover = id; recolor(); el.style.cursor = id ? 'pointer' : 'grab'; }
    onHover(id, x, y);
  }
  el.addEventListener('pointerleave', () => { pending = null; hover = null; recolor(); onHover(null); });
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const id = pick(e.clientX, e.clientY);
    if (id) { if (e.pointerType !== 'mouse') { hover = id; onHover(id, e.clientX, e.clientY); } onSelect(id); }
  });

  const VIEWS = { lateral: [3.6, 0.5, 0.2], medial: [3.6, 0.3, 0.1], top: [0.01, 3.8, 0.35], front: [0.2, 0.4, 3.7], back: [0.2, 0.5, -3.7] };
  function setView(v) {
    const to = new THREE.Vector3(...VIEWS[v]);
    tween = { from: camera.position.clone(), to, t0: performance.now(), tgt0: controls.target.clone() };
  }

  const tmp = new THREE.Vector3(), cdir = new THREE.Vector3();
  function updateLabels() {
    if (labelsEl.hidden) return;
    const w = el.clientWidth, h = el.clientHeight;
    camera.getWorldDirection(cdir);
    for (const id in labelEls) {
      const s = labelEls[id], a = anchors[id];
      tmp.copy(a); tmp.x += hemis[0].group.position.x;
      const lobe = REG[id].lobe || id, li = LOBES.indexOf(lobe);
      if (li >= 0) tmp.add(hemis[0].meshes[li].position); else if (id === 'cerebellum') tmp.add(cereb.position).sub(new THREE.Vector3(0, -0.44, -0.6)); else tmp.y += stem.position.y;
      tmp.y += root.position.y;
      const nrmDot = (a.x) * -cdir.x + a.y * -cdir.y * 0.3 + a.z * -cdir.z * 0.3;
      const visible = hemis[0].group.visible && nrmDot > 0.02;
      tmp.project(camera);
      s.style.display = visible && tmp.z < 1 ? '' : 'none';
      s.style.left = ((tmp.x + 1) / 2) * w + 'px'; s.style.top = ((1 - tmp.y) / 2) * h + 'px';
    }
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h;
    camera.fov = w < h ? 52 : 36; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  function frame(now) {
    if (!running) return;
    if (tween) {
      const t = sstep((now - tween.t0) / 800), len = lerp(tween.from.length(), tween.to.length(), t);
      camera.position.lerpVectors(tween.from, tween.to, t).setLength(len);
      controls.target.lerpVectors(tween.tgt0, new THREE.Vector3(), t);
      if (t >= 1) tween = null;
    }
    doHover(); controls.update(); renderer.render(scene, camera); updateLabels();
    requestAnimationFrame(frame);
  }
  resize(); applyExplode();
  return {
    start() { if (!running) { running = true; resize(); requestAnimationFrame(frame); } },
    stop() { running = false; },
    setView,
    setHemi(v) { hemis[0].group.visible = v !== 'right'; hemis[1].group.visible = v !== 'left'; },
    setExplode(v) { explode = v; applyExplode(); },
    setLabels(on) { labelsEl.hidden = !on; },
    setDeep, setAutoRotate(on) { controls.autoRotate = on; },
    select(id) { selected = id; recolor(); },
    setActivity(a) { act = a; recolor(); },
  };
}
window.NV.createBrain = createBrain;
})();
