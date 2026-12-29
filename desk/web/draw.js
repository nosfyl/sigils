/* names, and turning a design into SVG or a canvas. no page code in here.

   the trick for clean see-through parts: the sigil is drawn twice. once in full
   solid colour, and once in greys where the grey is each part's opacity. the
   second drawing is the mask for the first. so a part at 0 is a real hole, right
   through to the background, with no seams where two parts meet. */
'use strict';
const PRE = 'dozmarbinwansamlitsighidfidlissogdirwacsabwissibrigsoldopmodfoglidhopdardorlorhodfolrintogsilmirholpaslacrovlivdalsatlibtabhanticpidtorbolfosdotlosdilforpilramtirwintadbicdifrocwidbisdasmidloprilnardapmolsanlocnovsitnidtipsicropwitnatpanminritpodmottamtolsavposnapnopsomfinfonbanmorworsipronnorbotwicsocwatdolmagpicdavbidbaltimtasmalligsivtagpadsaldivdactansidfabtarmonranniswolmispallasdismaprabtobrollatlonnodnavfignomnibpagsopralbilhaddocridmocpacravripfaltodtiltinhapmicfanpattaclabmogsimsonpinlomrictapfirhasbosbatpochactidhavsaplindibhosdabbitbarracparloddosbortochilmactomdigfilfasmithobharmighinradmashalraglagfadtopmophabnilnosmilfopfamdatnoldinhatnacrisfotribhocnimlarfitwalrapsarnalmoslandondanladdovrivbacpollaptalpitnambonrostonfodponsovnocsorlavmatmipfip'.match(/.../g);
const SUF = 'zodnecbudwessevpersutletfulpensytdurwepserwylsunrypsyxdyrnuphebpeglupdepdysputlughecryttyvsydnexlunmeplutseppesdelsulpedtemledtulmetwenbynhexfebpyldulhetmevruttylwydtepbesdexsefwycburderneppurrysrebdennutsubpetrulsynregtydsupsemwynrecmegnetsecmulnymtevwebsummutnyxrextebfushepbenmuswyxsymselrucdecwexsyrwetdylmynmesdetbetbeltuxtugmyrpelsyptermebsetdutdegtexsurfeltudnuxruxrenwytnubmedlytdusnebrumtynseglyxpunresredfunrevrefmectedrusbexlebduxrynnumpyxrygryxfeptyrtustyclegnemfermertenlusnussyltecmexpubrymtucfyllepdebbermughuttunbylsudpemdevlurdefbusbeprunmelpexdytbyttyplevmylwedducfurfexnulluclennerlexrupnedlecrydlydfenwelnydhusrelrudneshesfetdesretdunlernyrsebhulrylludremlysfynwerrycsugnysnyllyndyndemluxfedsedbecmunlyrtesmudnytbyrsenwegfyrmurtelreptegpecnelnevfes'.match(/.../g);
const isPre = new Set(PRE), isSuf = new Set(SUF);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const randomShip = () => '~' + pick(PRE) + pick(SUF) + '-' + pick(PRE) + pick(SUF);

// '~sampel-palnet' -> { name, syl, kind }, or { error }
function readShip(text) {
  const t = text.trim().toLowerCase().replace(/^~/, '');
  if (!t) return { error: 'Type a ship name' };
  if (/[^a-z\-_^]/.test(t)) return { error: 'Names only have letters and dashes' };
  const flat = t.replace(/[^a-z]/g, '');
  const kind = { 3: 'galaxy', 6: 'star', 12: 'planet', 18: 'moon', 24: 'moon', 48: 'comet' }[flat.length];
  if (!kind) return { error: 'Not a full ship name' };
  const syl = flat.match(/.../g);
  for (let i = 0; i < syl.length; i++) {
    const suf = kind === 'galaxy' || i % 2;
    if (!(suf ? isSuf : isPre).has(syl[i])) return { error: `“${syl[i]}” can’t go there in a ship name` };
  }
  if (kind === 'star' && syl[0] === 'doz') return { error: `That’s the galaxy ~${syl[1]}` };
  if (kind !== 'star' && kind !== 'galaxy' && syl[0] + syl[1] === 'dozzod') return { error: 'Names don’t start with dozzod' };
  const words = kind === 'galaxy' ? [flat] : flat.match(/.{6}/g);
  const name = '~' + (kind === 'comet' ? words.slice(0, 4).join('-') + '--' + words.slice(4).join('-') : words.join('-'));
  return { name, syl, kind };
}

// one word to a row, so a moon is its own word on top of its planet's sigil.
// comets are too tall for that and get four across.
const gridOf = (n) => n === 1 ? [1, 1] : n === 16 ? [4, 4] : [2, n / 2];

const artCache = new Map();
function symbol(s, detail) {
  const k = s + detail;
  if (!artCache.has(k)) {
    const svg = urbitSigil({ point: s, size: 256, space: 'none', detail: detail ? 'default' : 'none', foreground: '@FG', background: '@BG' });
    artCache.set(k, svg.match(/<g transform='[^']*'>([\s\S]*?)<\/g>/)[1]);
  }
  return artCache.get(k);
}
function art(syl, fg, bg, weight, detail) {
  const [cols] = gridOf(syl.length);
  return syl.map((s, i) => `<g transform="translate(${i % cols * 128} ${Math.floor(i / cols) * 128})">`
    + symbol(s, detail).replaceAll('@FG', fg).replaceAll('@BG', bg).replace(/stroke-width='4'/g, `stroke-width='${weight}'`) + '</g>').join('');
}

const FRAMES = { square: [1000, 1000], wide: [1778, 1000], phone: [1000, 1778] };
const n2 = (n) => +n.toFixed(2);

// the box round the symbols, in canvas units. a planet at size 75 matches Tlon's own margins
function sigilBox(d, syl) {
  const [cols, rows] = gridOf(syl.length), [W, H] = FRAMES[d.frame];
  const k = Math.min(W, H) * d.sig.size / 100 / (Math.max(2, cols, rows) * 128);
  return { k, w: cols * 128 * k, h: rows * 128 * k, cx: W / 2 + d.sig.x, cy: H / 2 + d.sig.y, side: Math.max(2, cols, rows) * 128 * k };
}

// what colour and opacity each part ends up with
function inks(d) {
  const S = { ...d.shapes }, P = { ...d.plate }, L = d.lines.on && !d.lines.link ? { c: d.lines.c, a: d.lines.a } : { c: P.c, a: P.a };
  // a hole takes a neighbour's colour, or its old colour shows as a fringe round the edge
  if (!S.a) S.c = P.a ? P.c : L.c;
  if (!P.a) P.c = S.a ? S.c : L.c;
  if (!L.a) L.c = S.a ? S.c : P.c;
  return { S, P, L };
}

function sigilLayer(d, syl, uid) {
  const [W, H] = FRAMES[d.frame], b = sigilBox(d, syl), { S, P, L } = inks(d);
  const grey = (a) => { const v = Math.round(a * 2.55); return `rgb(${v},${v},${v})`; };
  const w = d.lines.on ? d.lines.w : 0;
  const spin = `rotate(${d.sig.rot} ${n2(b.cx)} ${n2(b.cy)})`;
  const put = `translate(${n2(b.cx - b.w / 2)} ${n2(b.cy - b.h / 2)}) scale(${+b.k.toFixed(5)})`;
  const side = b.side * (1 + d.plate.pad / 100), full = `width="${W}" height="${H}"`;
  const plate = d.plate.kind === 'full' ? `<rect ${full} fill="${grey(P.a)}"/>`
    : `<rect x="${n2(b.cx - side / 2)}" y="${n2(b.cy - side / 2)}" width="${n2(side)}" height="${n2(side)}" rx="${n2(side * d.plate.round / 100)}" transform="${spin}" fill="${grey(P.a)}"/>`;
  // lines run a little past the shapes. that only shows once they differ from the plate, so then trim them
  const trim = d.lines.on && !d.lines.link;
  const draw = (fg, bg) => `<g transform="${spin} ${put}"${trim ? ` mask="url(#t${uid})"` : ''}>${art(syl, fg, bg, w, d.lines.on)}</g>`;
  const [cols, rows] = gridOf(syl.length), area = `x="-20" y="-20" width="${cols * 128 + 40}" height="${rows * 128 + 40}"`;
  return (trim ? `<mask id="t${uid}" maskUnits="userSpaceOnUse" ${area}>${art(syl, '#fff', '#fff', 0, false)}</mask>` : '') + `<mask id="m${uid}" maskUnits="userSpaceOnUse" x="0" y="0" ${full}><rect ${full} fill="#000"/>${plate}${draw(grey(S.a), grey(L.a))}</mask>`
    + `<g mask="url(#m${uid})"><rect ${full} fill="${P.c}"/>${draw(S.c, L.c)}</g>`;
}

// where the picture goes. zoom 100 just covers the frame, plus room for the blur's soft edge
function picBox(d) {
  const [W, H] = FRAMES[d.frame], p = d.back, m = p.blur * 5;
  const s = Math.max((W + m) / p.iw, (H + m) / p.ih) * p.zoom / 100, w = p.iw * s, h = p.ih * s;
  const lim = (big, frame) => big >= frame + m ? (big - frame - m) / 2 : Math.abs(frame - big) / 2;
  const lx = lim(w, W), ly = lim(h, H), cl = (v, l) => Math.max(-l, Math.min(l, v));
  const ox = cl(p.x, lx), oy = cl(p.y, ly);
  return { x: (W - w) / 2 + ox, y: (H - h) / 2 + oy, w, h, ox, oy };
}
function gradEnds(d) {
  const [W, H] = FRAMES[d.frame], a = d.back.angle * Math.PI / 180, c = Math.sin(a), s = -Math.cos(a);
  const r = (Math.abs(W * c) + Math.abs(H * s)) / 2;
  return [W / 2 - c * r, H / 2 - s * r, W / 2 + c * r, H / 2 + s * r].map(n2);
}
const hasPic = (d) => d.back.kind === 'picture' && !!d.back.iw;

function backLayer(d, uid, href) {
  const [W, H] = FRAMES[d.frame], b = d.back, full = `width="${W}" height="${H}"`;
  if (b.kind === 'colour') return `<rect ${full} fill="${b.c}"/>`;
  if (b.kind === 'gradient') {
    const [x1, y1, x2, y2] = gradEnds(d);
    return `<linearGradient id="g${uid}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop stop-color="${b.c}"/><stop offset="1" stop-color="${b.c2}"/></linearGradient><rect ${full} fill="url(#g${uid})"/>`;
  }
  if (!hasPic(d)) return '';
  const g = picBox(d);
  return `<filter id="b${uid}" filterUnits="userSpaceOnUse" x="${-W}" y="${-H}" width="${W * 3}" height="${H * 3}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${b.blur}"/></filter>`
    + `<image href="${href}" x="${n2(g.x)}" y="${n2(g.y)}" width="${n2(g.w)}" height="${n2(g.h)}" preserveAspectRatio="none"${b.blur ? ` filter="url(#b${uid})"` : ''}/>`
    + (b.dim ? `<rect ${full} fill="#000" opacity="${b.dim / 100}"/>` : '');
}
const cornerOf = (d) => Math.min(...FRAMES[d.frame]) * d.corner / 100;

function wrapSvg(d, inner, uid, px, corner) {
  const [W, H] = FRAMES[d.frame], r = corner ? cornerOf(d) : 0, k = px / Math.max(W, H);
  if (r) inner = `<clipPath id="c${uid}"><rect width="${W}" height="${H}" rx="${n2(r)}"/></clipPath><g clip-path="url(#c${uid})">${inner}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${Math.round(W * k)}" height="${Math.round(H * k)}">${inner}</svg>`;
}
const fullSvg = (d, syl, href, uid = 'x', px = 1024) => wrapSvg(d, backLayer(d, uid, href) + sigilLayer(d, syl, uid), uid, px, true);

const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file isn’t a picture this browser can read')); i.src = src; });
const svgUrl = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);

async function toCanvas(d, syl, pic, px) {
  const [W, H] = FRAMES[d.frame], k = px / Math.max(W, H), cv = document.createElement('canvas');
  cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const x = cv.getContext('2d'), r = cornerOf(d);
  x.imageSmoothingQuality = 'high';
  x.scale(cv.width / W, cv.height / H);
  if (hasPic(d) && pic) {
    const g = picBox(d), b = d.back;
    if (b.blur && !('filter' in x)) {   // older Safari: let the SVG do the blur
      const i = await loadImg(svgUrl(wrapSvg(d, backLayer({ ...d, back: { ...b, dim: 0 } }, 'p', pic.src), 'p', px)));
      await i.decode?.().catch(() => {}); x.drawImage(i, 0, 0, W, H);
    } else {
      if (b.blur) x.filter = `blur(${b.blur * k}px)`;
      x.drawImage(pic, g.x, g.y, g.w, g.h);
      if (b.blur) x.filter = 'none';
    }
    if (b.dim) { x.fillStyle = `rgba(0,0,0,${b.dim / 100})`; x.fillRect(0, 0, W, H); }
  } else if (d.back.kind === 'colour') { x.fillStyle = d.back.c; x.fillRect(0, 0, W, H); }
  else if (d.back.kind === 'gradient') { const g = x.createLinearGradient(...gradEnds(d)); g.addColorStop(0, d.back.c); g.addColorStop(1, d.back.c2); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  x.drawImage(await loadImg(svgUrl(wrapSvg(d, sigilLayer(d, syl, 's'), 's', px))), 0, 0, W, H);
  // round the corners last and all at once, or the picture peeks out along the edge
  if (r) { x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(0, 0, W, H, r); x.fill(); }
  return cv;
}
