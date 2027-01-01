// The web's own icons and empty-state drawings, as absolute M/L/C/Z paths that
// SwiftUI can draw without an SVG parser. `sync.mjs` checks the result for drift.
const number = /[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/iy;
function tokens(d) {
  const out = []; let at = 0, command = '', count = 0;
  while (at < d.length) {
    if (/[\s,]/.test(d[at])) { at++; continue; }
    if (/[a-z]/i.test(d[at]) && d[at] !== 'e') { command = d[at++]; count = 0; out.push(command); continue; }
    // An arc's two flags are single digits and may touch what follows them.
    if (/a/i.test(command) && [3, 4].includes(count % 7)) { out.push(Number(d[at++])); count++; continue; }
    number.lastIndex = at;
    const m = number.exec(d);
    if (!m) throw new Error(`Unreadable path at ${at}: ${d}`);
    out.push(Number(m[0])); at = number.lastIndex; count++;
  }
  return out;
}
function arc(x1, y1, rx, ry, turn, large, sweep, x2, y2) {
  if (!rx || !ry) return [['L', x2, y2]];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const f = turn * Math.PI / 180, cos = Math.cos(f), sin = Math.sin(f);
  const px = cos * (x1 - x2) / 2 + sin * (y1 - y2) / 2, py = -sin * (x1 - x2) / 2 + cos * (y1 - y2) / 2;
  const grow = Math.sqrt(px * px / (rx * rx) + py * py / (ry * ry));
  if (grow > 1) { rx *= grow; ry *= grow; }
  const under = rx * rx * py * py + ry * ry * px * px;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - under) / (under || 1)));
  const ox = k * rx * py / ry, oy = -k * ry * px / rx;
  const cx = cos * ox - sin * oy + (x1 + x2) / 2, cy = sin * ox + cos * oy + (y1 + y2) / 2;
  const from = Math.atan2((py - oy) / ry, (px - ox) / rx);
  let span = Math.atan2((-py - oy) / ry, (-px - ox) / rx) - from;
  if (sweep && span < 0) span += 2 * Math.PI;
  if (!sweep && span > 0) span -= 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2) - 1e-9)), step = span / parts;
  const t = 4 / 3 * Math.tan(step / 4);
  const at = (a) => [cx + rx * Math.cos(a) * cos - ry * Math.sin(a) * sin, cy + rx * Math.cos(a) * sin + ry * Math.sin(a) * cos];
  const lean = (a) => [-rx * Math.sin(a) * cos - ry * Math.cos(a) * sin, -rx * Math.sin(a) * sin + ry * Math.cos(a) * cos];
  return Array.from({ length: parts }, (_, i) => {
    const a = from + i * step, b = a + step, [ax, ay] = at(a), [bx, by] = at(b), [adx, ady] = lean(a), [bdx, bdy] = lean(b);
    return ['C', ax + t * adx, ay + t * ady, bx - t * bdx, by - t * bdy, bx, by];
  });
}
export function absolute(d, { scale = 1, dx = 0, dy = 0 } = {}) {
  const t = tokens(d), out = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, last = '', hx = 0, hy = 0, command = '';
  const next = () => { const v = t[i++]; if (typeof v !== 'number') throw new Error(`Short path: ${d}`); return v; };
  while (i < t.length) {
    if (typeof t[i] === 'string') command = t[i++];
    else if (command === 'M') command = 'L'; else if (command === 'm') command = 'l';
    const rel = command === command.toLowerCase(), C = command.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') { out.push(['Z']); x = sx; y = sy; }
    else if (C === 'M') { x = ox + next(); y = oy + next(); sx = x; sy = y; out.push(['M', x, y]); }
    else if (C === 'L') { x = ox + next(); y = oy + next(); out.push(['L', x, y]); }
    else if (C === 'H') { x = ox + next(); out.push(['L', x, y]); }
    else if (C === 'V') { y = oy + next(); out.push(['L', x, y]); }
    else if (C === 'C' || C === 'S') {
      const a = C === 'C' ? [ox + next(), oy + next()] : last === 'C' ? [2 * x - hx, 2 * y - hy] : [x, y];
      hx = ox + next(); hy = oy + next(); x = ox + next(); y = oy + next();
      out.push(['C', ...a, hx, hy, x, y]);
    } else if (C === 'A') {
      const [rx, ry, turn, large, sweep] = [next(), next(), next(), next(), next()], ex = ox + next(), ey = oy + next();
      out.push(...arc(x, y, rx, ry, turn, large, sweep, ex, ey)); x = ex; y = ey;
    } else throw new Error(`Path command ${command} is not drawn here: ${d}`);
    last = C === 'S' ? 'C' : C;
  }
  const round = (v) => String(Math.round(v * 1000) / 1000).replace(/^-0$/, '0');
  return out.map(([c, ...v]) => c + v.map((n, k) => round(n * scale + (k % 2 ? dy : dx))).join(' ')).join('');
}
const attributes = (s) => Object.fromEntries([...s.matchAll(/([a-z0-9-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
function outline(tag, a) {
  const n = (k) => Number(a[k] ?? 0);
  if (tag === 'path') return a.d;
  if (tag === 'line') return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
  if (tag === 'polyline') return 'M' + a.points.trim().split(/[\s,]+/).join(' ');
  if (tag === 'circle') { const [x, y, r] = [n('cx'), n('cy'), n('r')]; return `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`; }
  const [x, y, w, h] = [n('x'), n('y'), n('width'), n('height')], r = Math.min(Number(a.rx ?? a.ry ?? 0), w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}
/** One glyph's marks: `f` fills; otherwise a stroke width, and dashes after it. */
function glyph(name, body) {
  const marks = []; let group = {};
  for (const m of body.matchAll(/<(\/?)(g|path|circle|line|rect|polyline)\b([^>]*)>/g)) {
    if (m[2] === 'g') { group = m[1] ? {} : attributes(m[3]); continue; }
    const a = { ...group, ...attributes(m[3]) };
    if ((a.stroke && a.stroke !== 'currentColor') || a['fill-rule']) throw new Error(`${name} is not one colour`);
    marks.push([a.stroke ? [a['stroke-width'], ...(a['stroke-dasharray'] ?? '').split(' ').filter(Boolean)].join(' ') : 'f', absolute(outline(m[2], a))]);
  }
  return marks;
}
export function drawings({ glyphs, icons, art, artNames }) {
  const shapes = new Map([...glyphs.matchAll(/^ {2}(\w+): \{\n {4}vb: '([^']+)',\n {4}body: `([^`]*)`/gm)].map((m) => [m[1], m]));
  const named = [...new Set([...icons.slice(icons.indexOf('var web: String')).matchAll(/^ {4}case \.[^:]+: "([a-zA-Z]+)"/gm)].map((m) => m[1]))].sort();
  if (!named.length) throw new Error('No web icon names were found in Icons.swift.');
  const text = (marks) => marks.map(([k, d]) => `("${k}", "${d}")`).join(', ');
  let swift = '// Generated from web/src/ui/glyphs.tsx and web/src/ui/illustrations by\n// ios/scripts/drawings.mjs. Icons are Lucide\'s (ISC); see LUCIDE-LICENSE. Do not edit.\nimport CoreGraphics\n\nenum Drawings {\n  typealias Mark = (style: String, path: String)\n  static let glyphs: [String: (box: CGRect, marks: [Mark])] = [\n';
  for (const name of named) {
    const shape = shapes.get(name);
    if (!shape) throw new Error(`The web has no icon called ${name}.`);
    const marks = name === 'send' ? sendMarks(shape[3]) : glyph(name, shape[3]);
    const [x, y, w, h] = (name === 'send' ? '0 0 24 24' : shape[2]).split(' ');
    swift += `    "${name}": (CGRect(x: ${x}, y: ${y}, width: ${w}, height: ${h}), [${text(marks)}]),\n`;
  }
  swift += '  ]\n  static let art: [String: (box: CGRect, marks: [Mark])] = [\n';
  for (const name of artNames) {
    const { box, marks } = art(name); const [x, y, w, h] = box.split(' ');
    swift += `    "${name}": (CGRect(x: ${x}, y: ${y}, width: ${w}, height: ${h}), [${text(marks.map(([d, kind]) => [kind, absolute(d)]))}]),\n`;
  }
  return swift + '  ]\n}\n';
}
// The web draws a filled disc with a plane on it. Here the button is the disc,
// so only the plane is taken, at the weight every other icon has.
const sendMarks = (body) => [...body.matchAll(/<path d="([^"]*)"/g)].map((m) => ['1.8', absolute(m[1])]);
