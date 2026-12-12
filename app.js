// NEUROVERSE: app shell, navigation, region details and live content.
(function () {
const { REGIONS, TASKS, FACTS, GLOSSARY, createBrain, initNeuron, initCircuits, initMemory, initModels } = window.NV;

const $ = s => document.querySelector(s);
const REG = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const isPhone = () => matchMedia('(max-width: 820px)').matches;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}

// ---------- live content (fetched each open, cached for offline) ----------
const mem = {}; let fetchedAt = null, liveFail = false;
const cache = { get(k) { try { return JSON.parse(localStorage.getItem('nv-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('nv-' + k, JSON.stringify(v)); } catch {} } };
function stamp(ok) {
  if (ok) fetchedAt = new Date(); else liveFail = true;
  $('#liveStatus').textContent = 'Live: Wikipedia & Europe PMC · ' + (fetchedAt ? 'fetched ' + fetchedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'offline, showing saved copies') + (liveFail && fetchedAt ? ' (some items from cache)' : '');
}
function live(key, url, parse) {
  if (mem[key]) return mem[key];
  return (mem[key] = (async () => {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status);
      const d = parse(await r.json()); cache.set(key, d); stamp(true); return d;
    } catch { stamp(false); return cache.get(key); }
  })());
}
const wiki = title => live('w-' + title, 'https://en.wikipedia.org/api/rest_v1/page/summary/' + title, j => ({ text: j.extract, thumb: j.thumbnail?.source, url: j.content_urls?.desktop?.page }));
const papers = r => {
  const q = encodeURIComponent(`"${r.name.replace(/\u2019/g, "'")}" AND brain`);
  return live('p-' + r.id, `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${q}&format=json&pageSize=5&sort=P_PDATE_D%20desc`,
    j => (j.resultList?.result || []).map(p => ({ title: p.title, journal: p.journalTitle || p.bookOrReportDetails?.publisher || p.source, year: p.pubYear, url: `https://europepmc.org/article/${p.source}/${p.id}` })));
};
async function prefetchAll() {
  const jobs = [...REGIONS.flatMap(r => [() => wiki(r.wiki), () => papers(r)]), ...GLOSSARY.map(g => () => wiki(g[1]))];
  const worker = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all([worker(), worker(), worker()]);
}
function wikiBlock(title) {
  const box = h('div', { class: 'wiki' }, h('p', { class: 'muted small' }, 'Loading summary…'));
  wiki(title).then(d => {
    box.textContent = '';
    if (!d || !d.text) { box.append(h('p', { class: 'muted small' }, 'Summary unavailable offline.')); return; }
    if (d.thumb) box.append(h('img', { src: d.thumb, alt: '', loading: 'lazy' }));
    box.append(h('div', {}, h('p', {}, d.text), d.url ? h('a', { href: d.url, target: '_blank', rel: 'noopener', class: 'small' }, 'Read on Wikipedia ↗') : null));
  });
  return box;
}

// ---------- brain view ----------
let brain, selected = null;
function renderDetails(id) {
  const r = REG[id], box = $('#details'); box.textContent = '';
  const lobe = r.lobe ? REG[r.lobe].name : r.group === 'Deep structures' ? 'Deep structure' : 'Major division';
  const list = h('ul', { class: 'papers' }, h('li', { class: 'muted' }, 'Loading latest papers…'));
  box.append(
    h('p', { class: 'lbl' }, lobe), h('h2', {}, r.name),
    r.ba ? h('div', { class: 'tags' }, h('span', { class: 'tag ba' }, 'Brodmann ' + r.ba)) : null,
    h('h3', {}, 'Function'), h('p', {}, r.fn),
    h('h3', {}, 'Key facts'), h('ul', {}, r.facts.map(f => h('li', {}, f))),
    h('h3', {}, 'Associated disorders'), h('div', { class: 'tags' }, r.disorders.map(d => h('span', { class: 'tag' }, d))),
    h('h3', {}, 'Wikipedia · live'), wikiBlock(r.wiki),
    h('h3', {}, 'Latest research · Europe PMC'), list);
  papers(r).then(ps => {
    list.textContent = '';
    if (!ps || !ps.length) { list.append(h('li', { class: 'muted' }, 'No papers available right now.')); return; }
    ps.forEach(p => list.append(h('li', {}, h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title || 'Untitled'), h('small', {}, [p.journal, p.year].filter(Boolean).join(' · ')))));
  });
}
function select(id, fromList) {
  selected = id; brain?.select(id);
  if (brain && REG[id].group === 'Deep structures' && !$('#showDeep').checked) { $('#showDeep').checked = true; brain.setDeep(true); }
  document.querySelectorAll('.reg').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  renderDetails(id);
  if (isPhone()) { $('#regionPanel').classList.remove('open'); $('#detailPanel').classList.add('open'); }
  if (!fromList) $('#detailPanel').scrollTop = 0;
}
function buildRegionList() {
  const box = $('#regionList');
  for (const g of ['Lobes', 'Cortical areas', 'Deep structures']) {
    box.append(h('p', { class: 'lbl group' }, g));
    REGIONS.filter(r => r.group === g).forEach(r => box.append(
      h('button', { class: 'reg', 'data-id': r.id, onclick: () => select(r.id, true) },
        h('span', { class: 'sw', style: `background:${r.color || REG[r.lobe].color}` }), r.name, r.ba ? h('span', { class: 'ba' }, r.ba) : null)));
  }
}
function initBrain() {
  const tip = $('#tip'), view = $('#v-brain');
  brain = createBrain($('#stage'), $('#labels'), {
    onHover(id, x, y) {
      if (!id) { tip.hidden = true; return; }
      const r = view.getBoundingClientRect();
      tip.hidden = false; tip.querySelector('.tip-text').textContent = REG[id].name;
      tip.style.left = x - r.left + 'px'; tip.style.top = y - r.top + 'px';
    },
    onSelect: id => select(id),
  });
  const seg = (sel, fn) => $(sel).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...e.currentTarget.children].forEach(x => x.classList.toggle('on', x === b)); fn(b); });
  const setHemi = v => { brain.setHemi(v); document.querySelectorAll('#hemi button').forEach(x => x.classList.toggle('on', x.dataset.hemi === v)); };
  seg('#views', b => { brain.setView(b.dataset.cam); if (b.dataset.cam === 'medial') setHemi('right'); });
  seg('#hemi', b => setHemi(b.dataset.hemi));
  $('#explode').oninput = e => brain.setExplode(e.target.value / 100);
  $('#showLabels').onchange = e => brain.setLabels(e.target.checked);
  $('#showDeep').onchange = e => brain.setDeep(e.target.checked);
  $('#autoRot').onchange = e => brain.setAutoRotate(e.target.checked);
  $('#openRegions').onclick = () => { $('#detailPanel').classList.remove('open'); $('#regionPanel').classList.toggle('open'); };
  document.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => $('#' + b.dataset.close).classList.remove('open')));
  buildRegionList();
