'use strict';
// the same page twice: /apps/sigils for the owner, /sigils for anyone when it's
// open. visitors get the maker and nothing that lives on the ship
const ROOT = document.documentElement.dataset, HOST = ROOT.host, VISITOR = ROOT.base === '/sigils';
const API = '/apps/sigils/api/', KEEP = VISITOR ? 'sigils-visitor' : 'sigils';
let open = ROOT.public === 'yes';
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const clone = (o) => JSON.parse(JSON.stringify(o));

const START = {
  ship: '', frame: 'square', corner: 0,
  sig: { x: 0, y: 0, size: 75, rot: 0 },
  shapes: { c: '#ffffff', a: 100 },
  lines: { on: true, link: true, c: '#000000', a: 100, w: 4 },
  plate: { c: '#000000', a: 100, kind: 'full', pad: 33, round: 0 },
  back: { kind: 'none', c: '#ff7a59', c2: '#7b4dff', angle: 135, iw: 0, ih: 0, zoom: 100, x: 0, y: 0, blur: 0, dim: 0 },
};
let D = clone(START), ship = null, me = '';
let pic = null;            // the background picture, an <img> on a data: address
let saved = [], openId = null, dirty = false, grab = 'sig', px = 1024;

// ---------------------------------------------------------------- the panel
const ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4" cy="4" r="2"/><circle cx="4" cy="12" r="2"/><path d="M5.6 5.2 14 12M5.6 10.8 14 4"/></svg>';
const range = (k, label, lo, hi, unit = '') => `<label class="row"><span>${label}</span><input type="range" data-k="${k}" min="${lo}" max="${hi}" data-unit="${unit}"><output></output></label>`;
const colour = (k, name) => `<input type="color" data-k="${k}" aria-label="${name}"><input class="hex" data-hex="${k}" aria-label="${name}, hex" maxlength="7" spellcheck="false">`;
const ink = (k, name) => `<div class="ink">${colour(k + '.c', name + ' colour')}<input type="range" data-k="${k}.a" min="0" max="100" data-unit="%" aria-label="${name} opacity"><output></output><button class="ib cut" data-cut="${k}" title="Cut through" aria-label="Cut ${name.toLowerCase()} through">${ICON}</button></div>`;
const seg = (k, opts, label) => `<div class="seg" role="group" aria-label="${label}" data-seg="${k}">${opts.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>`;

$('#panel').innerHTML = `
<section><h2>Looks</h2><div id="looks"></div></section>
<section><h2>Shapes</h2>${ink('shapes', 'Shapes')}</section>
<section><h2>Lines ${seg('lineMode', [['link', 'Match plate'], ['own', 'Own'], ['off', 'Off']], 'Lines')}</h2><div data-show="own">${ink('lines', 'Lines')}</div><div data-show="lines">${range('lines.w', 'Weight', 1, 14)}</div></section>
<section><h2>Plate ${seg('plate.kind', [['full', 'Full'], ['card', 'Card']], 'Plate')}</h2>${ink('plate', 'Plate')}<div data-show="card">${range('plate.pad', 'Margin', 0, 120, '%')}${range('plate.round', 'Corners', 0, 50, '%')}</div></section>
<section><h2>Background ${seg('back.kind', [['none', 'None'], ['colour', 'Colour'], ['gradient', 'Fade'], ['picture', 'Picture']], 'Background')}</h2>
  <div class="two" data-show="colour">${colour('back.c', 'Background colour')}<span class="two" data-show="gradient">${colour('back.c2', 'Second colour')}</span></div>
  <div data-show="gradient">${range('back.angle', 'Angle', 0, 360, '°')}</div>
  <div data-show="picture"><button id="choose">Choose a picture</button></div>
  <div data-show="pic">${range('back.zoom', 'Zoom', 20, 500, '%')}${range('back.blur', 'Blur', 0, 60)}${range('back.dim', 'Darken', 0, 90, '%')}</div></section>
<section><h2>Placement <button id="centre" style="margin-left:auto">Centre</button></h2>${range('sig.size', 'Size', 10, 150, '%')}${range('sig.rot', 'Turn', -180, 180, '°')}</section>
<section><h2>Canvas ${seg('frame', [['square', 'Square'], ['wide', 'Wide'], ['phone', 'Tall']], 'Canvas')}</h2>${range('corner', 'Corners', 0, 50, '%')}</section>
<section><h2>Export ${`<select id="px" aria-label="Longest side">${[256, 512, 1024, 2048, 4096].map((n) => `<option${n === 1024 ? ' selected' : ''} value="${n}">${n} px</option>`).join('')}</select>`}</h2><div class="two"><button class="primary" id="png">Download PNG</button><button id="svg">SVG</button><button id="clip">Copy</button></div>${VISITOR ? '' : `<div class="two"><button id="face">Use as profile picture</button><button id="unface" hidden>Put the old one back</button></div>`}</section>
${VISITOR ? '' : `<section><h2>Public page <div class="seg" role="group" aria-label="Public page" id="pub"><button data-v="no">Off</button><button data-v="yes">On</button></div></h2><div class="two" id="publink" hidden><a href="/sigils" target="_blank" class="ell"></a><button id="pubcopy">Copy link</button></div></section>`}
<section id="savedbox" hidden><h2>Saved</h2><div id="saved"></div></section>`;

const at = (k) => k.split('.').reduce((o, p) => o[p], D);
function put(k, v) { const p = k.split('.'), l = p.pop(); p.reduce((o, q) => o[q], D)[l] = v; }
const segValue = (k) => k === 'lineMode' ? (!D.lines.on ? 'off' : D.lines.link ? 'link' : 'own') : at(k);

function syncPanel() {
  for (const el of $$('[data-k]')) {
    const v = at(el.dataset.k); if (el.value !== String(v)) el.value = v;
    if (el.type === 'range') { const cut = el.dataset.k.endsWith('.a') && !v; el.parentNode.querySelector('output').textContent = cut ? 'cut' : v + el.dataset.unit; }
  }
  for (const el of $$('[data-hex]')) if (el !== document.activeElement) el.value = at(el.dataset.hex);
  for (const s of $$('[data-seg]')) { const v = segValue(s.dataset.seg); for (const b of s.children) { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); } }
  for (const b of $$('[data-cut]')) { const on = !at(b.dataset.cut).a; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  const k = D.back.kind, show = { own: D.lines.on && !D.lines.link, lines: D.lines.on, card: D.plate.kind === 'card', colour: k === 'colour' || k === 'gradient', gradient: k === 'gradient', picture: k === 'picture', pic: hasPic(D) };
  for (const el of $$('[data-show]')) el.hidden = !show[el.dataset.show];
  $('#choose').textContent = hasPic(D) ? 'Change picture' : 'Choose a picture';
  $('#grab').hidden = !hasPic(D); if (!hasPic(D)) grab = 'sig';
  for (const b of $('#grab').children) { b.classList.toggle('on', b.dataset.v === grab); b.setAttribute('aria-pressed', b.dataset.v === grab); }
  $('#copyof').hidden = !openId;
  if (!VISITOR) syncShare();
}

// ---------------------------------------------------------------- drawing
let queued = false, viewPic = null;
function changed() { dirty = true; keepDraft(); paint(); }
function paint() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } }
function draw() {
  syncPanel();
  const [W, H] = FRAMES[D.frame], v = $('#view'), back = $('#vback');
  v.setAttribute('viewBox', `0 0 ${W} ${H}`);
  $('#paper').style.setProperty('--ar', W / H);
  $('#paper').style.borderRadius = D.corner ? `${D.corner * Math.min(1, H / W)}% / ${D.corner * Math.min(1, W / H)}%` : '';
  // a big picture is slow to parse, so its element stays and only moves
  if (hasPic(D) && viewPic && viewPic === pic) {
    const g = picBox(D), im = $('image', back);
    for (const a of ['x', 'y']) im.setAttribute(a, g[a]);
    im.setAttribute('width', g.w); im.setAttribute('height', g.h);
    if (D.back.blur) im.setAttribute('filter', 'url(#bv)'); else im.removeAttribute('filter');
    $('feGaussianBlur', back).setAttribute('stdDeviation', D.back.blur);
    const f = $('filter', back); f.setAttribute('x', -W); f.setAttribute('y', -H); f.setAttribute('width', W * 3); f.setAttribute('height', H * 3);
    const r = $('rect', back); r.setAttribute('width', W); r.setAttribute('height', H); r.setAttribute('opacity', D.back.dim / 100);
  } else if (hasPic(D) && pic) {
    back.innerHTML = backLayer({ ...D, back: { ...D.back, blur: D.back.blur || 1, dim: D.back.dim || 1 } }, 'v', pic.src);
    viewPic = pic; paint();
  } else { viewPic = null; back.innerHTML = backLayer(D, 'v', ''); }
  if (ship) $('#vsig').innerHTML = sigilLayer(D, ship.syl, 'v');
  drawLooks();
}

// each look only touches opacity and lines, so your colours stay
const LOOKS = [
  ['Solid', { shapes: 100, plate: 100, lines: 'link' }],
  ['Window', { shapes: 0, plate: 100, lines: 'link' }],
  ['Bare', { shapes: 100, plate: 0, lines: 'link' }],
  ['Stencil', { shapes: 100, plate: 100, lines: 'cut' }],
  ['Glass', { shapes: 100, plate: 35, lines: 'link' }],
];
function wear(d, l) {
  d.shapes.a = l.shapes; d.plate.a = l.plate; d.lines.on = true; d.lines.link = l.lines === 'link'; d.lines.a = l.lines === 'cut' ? 0 : 100;
}
let looksKey = '';
function drawLooks() {
  if (!ship) return;
  const key = [ship.name, D.shapes.c, D.plate.c, D.lines.w].join(); if (key === looksKey) return; looksKey = key;
  $('#looks').innerHTML = LOOKS.map(([name, l], i) => {
    const d = clone(START); d.shapes.c = D.shapes.c; d.plate.c = D.plate.c; d.lines.w = D.lines.w; wear(d, l);
    return `<button data-look="${i}">${wrapSvg(d, sigilLayer(d, ship.syl, 'l' + i), 'l' + i, 64).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"')}${name}</button>`;
  }).join('');
}

// ---------------------------------------------------------------- panel events
const panel = $('#panel');
panel.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.k) { put(t.dataset.k, t.type === 'range' ? +t.value : t.value); changed(); }
  else if (t.dataset.hex) { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(t.value.trim()); if (m) { put(t.dataset.hex, '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase()); changed(); } }
  else if (t.id === 'px') px = +t.value;
});
panel.addEventListener('focusout', (e) => { if (e.target.dataset.hex) e.target.value = at(e.target.dataset.hex); });
const wasAt = {};
panel.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const s = b.closest('[data-seg]');
  if (s) {
    const k = s.dataset.seg, v = b.dataset.v;
    if (k === 'lineMode') { D.lines.on = v !== 'off'; D.lines.link = v !== 'own'; } else put(k, v);
    changed(); if (k === 'back.kind' && v === 'picture' && !hasPic(D)) { if (pic) usePic(pic); else $('#file').click(); }
  } else if (b.dataset.cut) {
    const k = b.dataset.cut, o = at(k); if (o.a) { wasAt[k] = o.a; o.a = 0; } else o.a = wasAt[k] || 100; changed();
  } else if (b.dataset.look) { wear(D, LOOKS[b.dataset.look][1]); changed(); }
  else if (b.id === 'choose') $('#file').click();
  else if (b.id === 'centre') { Object.assign(D.sig, { x: 0, y: 0, rot: 0 }); changed(); }
  else if (b.id === 'png') exportPng(); else if (b.id === 'svg') exportSvg(); else if (b.id === 'clip') copyPng();
  else if (b.id === 'face') setFace(); else if (b.id === 'unface') putBack();
  else if (b.closest('#pub')) setPublic(b.dataset.v === 'yes'); else if (b.id === 'pubcopy') copyLink();
  else if (b.dataset.open) openSaved(b.dataset.open); else if (b.dataset.del) removeSaved(b);
});

// ---------------------------------------------------------------- moving things on the canvas
const view = $('#view');
$('#grab').onclick = (e) => { if (e.target.dataset.v) { grab = e.target.dataset.v; syncPanel(); } };
const SNAP = 14;
view.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  view.setPointerCapture(e.pointerId);
  const k = FRAMES[D.frame][0] / view.getBoundingClientRect().width, o = grab === 'back' ? D.back : D.sig;
  const from = grab === 'back' ? picBox(D) : null, x0 = from ? from.ox : o.x, y0 = from ? from.oy : o.y;
  const move = (m) => {
    let x = x0 + (m.clientX - e.clientX) * k, y = y0 + (m.clientY - e.clientY) * k;
    if (!from) { const [W, H] = FRAMES[D.frame]; if (Math.abs(x) < SNAP) x = 0; if (Math.abs(y) < SNAP) y = 0; x = Math.max(-W / 2, Math.min(W / 2, x)); y = Math.max(-H / 2, Math.min(H / 2, y)); }
    o.x = Math.round(x); o.y = Math.round(y); changed();
  };
  const up = () => { view.removeEventListener('pointermove', move); view.removeEventListener('pointerup', up); view.removeEventListener('pointercancel', up); };
  view.addEventListener('pointermove', move); view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
});
view.addEventListener('wheel', (e) => {
  e.preventDefault();
  const f = Math.exp(-e.deltaY * (e.deltaMode ? .03 : .0012)), step = (o, k, lo, hi) => { let v = Math.round(o[k] * f); if (v === o[k]) v += f > 1 ? 1 : -1; o[k] = Math.max(lo, Math.min(hi, v)); };
  if (grab === 'back') step(D.back, 'zoom', 20, 500); else step(D.sig, 'size', 10, 150);
  changed();
}, { passive: false });

// ---------------------------------------------------------------- the background picture
const MAXPIC = 2400;
function usePic(img) { pic = img; Object.assign(D.back, { kind: 'picture', iw: img.naturalWidth, ih: img.naturalHeight, x: 0, y: 0, zoom: 100 }); grab = 'sig'; changed(); keepPic(); }
async function readPic(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return say('That isn’t a picture', true);
  const url = URL.createObjectURL(file);
  try {
    const i = await loadImg(url), iw = i.naturalWidth || 1024, ih = i.naturalHeight || 1024, k = Math.min(1, MAXPIC / Math.max(iw, ih));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(iw * k)); cv.height = Math.max(1, Math.round(ih * k));
    const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, cv.width, cv.height);
    let clear = false;
    if (file.type !== 'image/jpeg') { const p = x.getImageData(0, 0, cv.width, cv.height).data; for (let n = 3; n < p.length; n += 4) if (p[n] < 250) { clear = true; break; } }
    usePic(await loadImg(cv.toDataURL(clear ? 'image/png' : 'image/jpeg', .9))); say('');
  } catch (e) { say(e.message, true); } finally { URL.revokeObjectURL(url); }
}
$('#file').onchange = (e) => { readPic(e.target.files[0]); e.target.value = ''; };
const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragover', (e) => { if (hasFile(e)) { e.preventDefault(); $('#drop').hidden = false; } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('#drop').hidden = true; });
addEventListener('drop', (e) => { if (hasFile(e)) { e.preventDefault(); $('#drop').hidden = true; readPic(e.dataTransfer.files[0]); } });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); readPic(f); } });

// ---------------------------------------------------------------- the ship
let sayTimer;
function say(t, bad, brief) { const n = $('#note'); n.textContent = t; n.classList.toggle('bad', !!bad); clearTimeout(sayTimer); if (brief) sayTimer = setTimeout(() => { n.textContent = ''; }, 2500); }
function setShip(text, tidy) {
  const r = readShip(text), box = $('#ship');
  box.classList.toggle('bad', !!r.error && !!text.trim());
  if (r.error) { if (tidy) say(r.error, true); return false; }
  say(''); if (tidy) box.value = r.name;
  if (D.ship !== r.name) { ship = r; D.ship = r.name; changed(); } else ship = r;
  return true;
}
$('#ship').oninput = (e) => setShip(e.target.value);
$('#ship').onchange = (e) => setShip(e.target.value, true);
$('#ship').onfocus = (e) => e.target.select();
$('#who').onsubmit = (e) => { e.preventDefault(); setShip($('#ship').value, true); };
$('#mine').onclick = () => setShip(me, true);
$('#random').onclick = () => setShip(randomShip(), true);

// ---------------------------------------------------------------- export
const fileName = (ext) => `sigil-${D.ship.slice(1)}.${ext}`;
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
const pngBlob = async () => { const c = await toCanvas(D, ship.syl, pic, px); return new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('Too big for this browser, try a smaller size')), 'image/png')); };
async function exportPng() { try { download(await pngBlob(), fileName('png')); } catch (e) { say(e.message, true); } }
function exportSvg() { download(new Blob([fullSvg(D, ship.syl, pic ? pic.src : '', 'x', px)], { type: 'image/svg+xml' }), fileName('svg')); }
async function copyPng() { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob() })]); say('Copied', false, true); } catch (e) { say('Couldn’t copy: ' + e.message, true); } }
if (!navigator.clipboard || !window.ClipboardItem) $('#clip').hidden = true;   // browsers only allow it over https

// ---------------------------------------------------------------- sharing
function syncShare() {
  for (const b of $('#pub').children) { const on = (b.dataset.v === 'yes') === open; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('#publink').hidden = !open; $('#publink a').textContent = location.host + '/sigils';
  $('#pubcopy').hidden = !navigator.clipboard; $('#unface').hidden = !oldFace();
}
async function setPublic(on) { try { await call('public/' + (on ? 'on' : 'off'), 'POST'); open = on; syncPanel(); } catch (e) { say(e.message, true); } }
async function copyLink() { try { await navigator.clipboard.writeText(location.origin + '/sigils'); say('Copied', false, true); } catch (e) { say('Couldn’t copy: ' + e.message, true); } }

// other ships fetch the picture from this address, so it has to be one they can reach
const reachable = () => location.protocol === 'https:' && /\.[a-z]{2,}$/i.test(location.hostname) && !/\.(local|lan|home|internal|localhost|ts\.net)$/i.test(location.hostname);
const oldFace = () => { try { return JSON.parse(localStorage.getItem('sigils-old-face')); } catch { return null; } };
async function avatarNow() {
  const r = await fetch('/~/scry/contacts/v1/self.json'); if (!r.ok) throw new Error('Your ship has no Tlon profile. Install %groups first');
  return (await r.json()).avatar?.value || null;
}
// change only the picture; %contacts leaves the rest of the profile alone
async function setAvatar(url) {
  const r = await fetch('/~/channel/sigils-' + Date.now(), { method: 'PUT', body: JSON.stringify([
    { id: 1, action: 'poke', ship: HOST.slice(1), app: 'contacts', mark: 'contact-action-1', json: { self: { avatar: url ? { type: 'look', value: url } : null } } },
    { id: 2, action: 'delete' }]) });
  if (!r.ok) throw new Error('The ship didn’t take that (' + r.status + ')');
  for (let i = 0; i < 20; i++) { if (await avatarNow() === url) return; await new Promise((ok) => setTimeout(ok, 250)); }
  throw new Error('Your profile didn’t change. Try again');
}
async function faceBlob() {   // 512 px, the middle square
  const [W, H] = FRAMES[D.frame], side = 512, big = await toCanvas(D, ship.syl, pic, Math.round(side * Math.max(W, H) / Math.min(W, H)));
  const cv = document.createElement('canvas'); cv.width = cv.height = side;
  const x = cv.getContext('2d'); x.drawImage(big, (side - big.width) / 2, (side - big.height) / 2);
  const p = x.getImageData(0, 0, side, side).data; let clear = false; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) { clear = true; break; }
  return new Promise((ok) => cv.toBlob(ok, clear ? 'image/png' : 'image/jpeg', .92));
}
async function withFace(f) { const bs = [$('#face'), $('#unface')]; bs.forEach((b) => { b.disabled = true; }); try { await f(); } catch (e) { say(e.message, true); } bs.forEach((b) => { b.disabled = false; }); syncPanel(); }
const setFace = () => withFace(async () => {
  if (!reachable()) throw new Error('Open Sigils at your ship’s public https address to do this');
  const was = await avatarNow(), mine = location.origin + '/sigils/me/';
  const blob = await faceBlob(), r = await fetch(API + 'face', { method: 'POST', headers: { 'content-type': blob.type }, body: blob });
  if (!r.ok) throw new Error('The ship didn’t take that (' + r.status + ')');
  if (!was?.startsWith(mine)) localStorage.setItem('sigils-old-face', JSON.stringify({ url: was }));
  await setAvatar(mine + Date.now().toString(36)); say('That’s your profile picture now', false, true);
});
const putBack = () => withFace(async () => { await setAvatar(oldFace().url); localStorage.removeItem('sigils-old-face'); await call('face', 'DELETE'); say('Your old picture is back', false, true); });

// ---------------------------------------------------------------- saved on the ship
async function call(path, method = 'GET', body) {
  const r = await fetch(API + path, { method, body });
  if (r.status === 409) throw new Error('200 designs is the limit. Delete one first');
  if (r.status === 413) throw new Error('That picture is too big to save');
  if (!r.ok || r.redirected) throw new Error('The ship didn’t take that (' + r.status + ')');
  return r;
}
async function save(asNew) {
  const id = !asNew && openId || 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d = clone(D), buttons = [$('#save'), $('#copyof')];
  buttons.forEach((b) => { b.disabled = true; });
  try {
    const cv = await toCanvas(d, ship.syl, pic, 160), meta = { id, ship: d.ship, at: Date.now(), thumb: cv.toDataURL('image/webp', .8) };
    dirty = false;
    await call('design/' + id, 'POST', JSON.stringify({ v: 1, design: d, pic: hasPic(d) ? pic.src : null }));
    await call('meta/' + id, 'POST', JSON.stringify(meta));
    openId = id; saved = [meta, ...saved.filter((s) => s.id !== id)]; listSaved(); keepDraft(); say('Saved', false, true);
  } catch (e) { dirty = true; say(e.message, true); }
  buttons.forEach((b) => { b.disabled = false; }); syncPanel();
}
$('#save').onclick = () => save(false); $('#copyof').onclick = () => save(true);
function listSaved() {
  $('#savedbox').hidden = !saved.length;
  $('#saved').innerHTML = saved.map((s) => `<div class="${s.id === openId ? 'now' : ''}"><button class="open" data-open="${esc(s.id)}" title="${esc(s.ship)}"><img src="${esc(s.thumb)}" alt="">${esc(s.ship)}</button><button class="del" data-del="${esc(s.id)}" aria-label="Delete ${esc(s.ship)}">✕</button></div>`).join('');
}
const okToLeave = () => VISITOR || !dirty || confirm('Your changes aren’t saved. Leave them behind?');
// lay a stored design over the defaults, so older ones still open when options are added
const over = (base, o) => { const r = clone(base); for (const k in r) if (o && o[k] !== undefined) r[k] = r[k] && typeof r[k] === 'object' ? over(r[k], o[k]) : o[k]; return r; };
async function wearDesign(d, src) {
  pic = src ? await loadImg(src) : null; D = over(START, d); if (!pic) Object.assign(D.back, { iw: 0, ih: 0 });
  ship = readShip(D.ship); $('#ship').value = D.ship; $('#ship').classList.remove('bad'); grab = 'sig';
}
async function openSaved(id) {
  if (!okToLeave()) return;
  try { const o = await (await call('design/' + id)).json(); await wearDesign(o.design, o.pic); openId = id; dirty = false; keepDraft(); keepPic(); listSaved(); say(''); paint(); } catch (e) { say(e.message, true); }
}
async function removeSaved(b) {
  if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Delete'; setTimeout(() => { b.classList.remove('sure'); b.textContent = '✕'; }, 3000); return; }
  const id = b.dataset.del;
  try { await call('design/' + id, 'DELETE'); saved = saved.filter((s) => s.id !== id); if (openId === id) { openId = null; dirty = true; keepDraft(); } listSaved(); syncPanel(); } catch (e) { say(e.message, true); }
}
$('#fresh').onclick = () => { if (!okToLeave()) return; const s = D.ship; D = clone(START); D.ship = s; pic = null; openId = null; dirty = false; grab = 'sig'; keepDraft(); keepPic(); listSaved(); paint(); };

// ---------------------------------------------------------------- the draft, kept in this browser
let draftTimer;
function keepDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(writeDraft, 300); }
function writeDraft() { try { localStorage.setItem(KEEP + '-draft', JSON.stringify({ d: D, openId, dirty })); } catch {} }
addEventListener('pagehide', writeDraft);
const db = () => new Promise((ok, no) => { const r = indexedDB.open(KEEP, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function keepPic() { try { const s = (await db()).transaction('k', 'readwrite').objectStore('k'); if (pic) s.put(pic.src, 'pic'); else s.delete('pic'); } catch {} }
const draftPic = async () => { try { const s = (await db()).transaction('k').objectStore('k'); return await new Promise((ok) => { const r = s.get('pic'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); } catch { return null; } };

// ---------------------------------------------------------------- vantage: wear its colours in its window
function look(m) { const root = document.documentElement; root.classList.toggle('light', !!m.light); for (const k in m.vars) if (/^--[a-z0-9-]+$/.test(k)) root.style.setProperty(k, m.vars[k]); }
addEventListener('message', (e) => { if (parent !== window && e.source === parent && e.origin === location.origin && e.data?.vantage === 'theme' && e.data.vars) look(e.data); });
if (parent !== window) parent.postMessage({ vantage: 'app', can: ['theme'] }, location.origin);

if (VISITOR) $('#save').hidden = true;
(async () => {
  const [who, list, src] = await Promise.all([fetch('/~/name').then((r) => r.text()).catch(() => ''), VISITOR ? [] : call('designs').then((r) => r.json()).catch((e) => { say(e.message, true); return []; }), draftPic()]);
  const w = readShip(who); me = w.name && w.kind !== 'comet' || !VISITOR ? w.name || '' : ''; $('#mine').hidden = !me;
  saved = list.sort((a, b) => b.at - a.at);
  let kept; try { kept = JSON.parse(localStorage.getItem(KEEP + '-draft')); } catch {}
  if (kept?.d && !readShip(kept.d.ship || '').error) { await wearDesign(kept.d, src).catch(() => wearDesign(kept.d)); dirty = !!kept.dirty; openId = saved.some((s) => s.id === kept.openId) ? kept.openId : null; }
  else { D.ship = me || HOST; ship = readShip(D.ship); $('#ship').value = D.ship; }
  listSaved(); draw();
})();
