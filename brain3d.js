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
