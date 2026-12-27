/* Liest die Textebene eines PDF im Browser, ohne Bibliothek und ohne etwas zu verschicken. Reicht für Laborbefunde und andere Tabellen; gescannte Seiten haben keinen Text. */
'use strict';
const PdfText = (() => {
  const Name = class { constructor(n) { this.n = n; } }, Ref = class { constructor(n) { this.r = n; } }, Op = class { constructor(o) { this.o = o; } }, END = new Op('');
  const WS = /[\0\t\n\f\r ]/, DEL = /[()<>[\]{}/%]/, latin = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return s; }, bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));
  /** Zerlegt PDF-Schreibweise in Zahlen, Texte (als {s}), Namen, Listen, Verzeichnisse und Befehle */
  class Lexer {
    constructor(s, i = 0) { this.s = s; this.i = i; }
    skip() { const { s } = this; for (; ;) { const c = s[this.i]; if (c === undefined) return; if (c === '%') { while (this.i < s.length && !/[\r\n]/.test(s[this.i])) this.i++; } else if (WS.test(c)) this.i++; else return; } }
    next() {
      this.skip(); const { s } = this, c = s[this.i]; if (c === undefined) return END;
      if (c === '(') return this.str(); if (c === '<') { if (s[this.i + 1] === '<') { this.i += 2; return this.dict(); } const e = s.indexOf('>', this.i), x = s.slice(this.i + 1, e < 0 ? s.length : e).replace(/[^0-9a-f]/gi, ''); this.i = e < 0 ? s.length : e + 1; return { s: (x.length % 2 ? x + '0' : x).replace(/../g, h => String.fromCharCode(parseInt(h, 16))) }; }
      if (c === '[') { this.i++; const a = []; for (; ;) { const v = this.val(); if (v === END || (v instanceof Op && v.o === ']')) return a; a.push(v); } }
      if (c === '/') { let j = ++this.i; while (j < s.length && !WS.test(s[j]) && !DEL.test(s[j])) j++; const n = s.slice(this.i, j).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); this.i = j; return new Name(n); }
      if (c === '>' && s[this.i + 1] === '>') { this.i += 2; return new Op('>>'); } if (DEL.test(c)) { this.i++; return new Op(c); }
      let j = this.i; while (j < s.length && !WS.test(s[j]) && !DEL.test(s[j])) j++; const w = s.slice(this.i, j); this.i = j; if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) return +w; return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : new Op(w);
    }
    /** Wert mit Verweisen wie „12 0 R“ */
    val() { const v = this.next(); if (typeof v === 'number' && Number.isInteger(v) && v >= 0) { const m = /^\s+\d+\s+R(?![A-Za-z])/.exec(this.s.slice(this.i, this.i + 24)); if (m) { this.i += m[0].length; return new Ref(v); } } return v; }
    dict() { const d = {}; for (; ;) { const k = this.next(); if (!(k instanceof Name)) { if (k === END || (k instanceof Op && k.o === '>>')) return d; continue; } const v = this.val(); if (v instanceof Op) return d; d[k.n] = v; } }
    str() { const { s } = this; let o = '', depth = 1; for (this.i++; this.i < s.length; this.i++) { const c = s[this.i]; if (c === '\\') { const e = s[++this.i], oct = /^[0-7]{1,3}/.exec(s.slice(this.i, this.i + 3))?.[0]; if (oct) { o += String.fromCharCode(parseInt(oct, 8) & 255); this.i += oct.length - 1; } else if (e === '\r') { if (s[this.i + 1] === '\n') this.i++; } else if (e !== '\n') o += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[e] ?? e ?? ''; } else if (c === '(') { depth++; o += c; } else if (c === ')') { if (!--depth) { this.i++; break; } o += c; } else o += c; } return { s: o }; }
  }
  async function inflate(b) { const d = new DecompressionStream('deflate'), w = d.writable.getWriter(); w.write(b).catch(() => { }); w.close().catch(() => { }); const r = d.readable.getReader(), o = []; let n = 0; try { for (; ;) { const { done, value } = await r.read(); if (done) break; o.push(value); if ((n += value.length) > 60e6) break; } } catch { } const x = new Uint8Array(sum(o, p => p.length)); let i = 0; for (const p of o) { x.set(p, i); i += p.length; } return x; }
  class Doc {
    constructor(b) { this.b = b; this.s = latin(b); this.o = new Map(); }
    get(v) { for (let i = 0; v instanceof Ref && i < 20; i++) v = this.o.get(v.r)?.v; return v; }
    async open() {
      const re = /(?:^|[\0\s>])(\d+)\s+\d+\s+obj\b/g; if (!/%PDF-/.test(this.s.slice(0, 1100))) throw Error('kein PDF');
      for (let m; (m = re.exec(this.s));) { const l = new Lexer(this.s, m.index + m[0].length), v = l.val(); l.skip(); const o = { v }; if (this.s.startsWith('stream', l.i)) { let a = l.i + 6; if (this.s[a] === '\r') a++; if (this.s[a] === '\n') a++; o.at = a; const len = typeof v?.Length === 'number' ? v.Length : -1; o.end = len >= 0 && /^\s*endstream/.test(this.s.slice(a + len, a + len + 14)) ? a + len : Math.max(a, this.s.indexOf('endstream', a)); re.lastIndex = o.end; } else re.lastIndex = Math.max(re.lastIndex, l.i); this.o.set(+m[1], o); }
      if (/\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(this.s)) throw Error('Passwort');
      for (const o of [...this.o.values()]) if (o.v?.Type?.n === 'ObjStm') { const t = latin(await this.data(o)), l = new Lexer(t), h = []; for (let i = 0; i < this.get(o.v.N); i++) h.push([l.next(), l.next()]); for (const [n, at] of h) if (typeof n === 'number') this.o.set(n, { v: new Lexer(t, this.get(o.v.First) + at).val() }); }
      return this;
    }
    async data(o) { if (o?.at == null) return new Uint8Array(); const raw = this.b.subarray(o.at, o.end), f = [this.get(o.v.Filter)].flat().map(x => this.get(x)?.n).filter(Boolean); if (!f.length) return raw; let x = raw; for (const n of f) { if (n === 'FlateDecode' || n === 'Fl') x = await inflate(x); else if (n === 'ASCIIHexDecode') x = bytes(new Lexer('<' + latin(x)).next().s); else if (n === 'ASCII85Decode' || n === 'A85') x = a85(latin(x)); else return new Uint8Array(); } return x; }
    pages() { const o = [], seen = new Set(), go = (r, res) => { const p = this.get(r); if (!p || seen.has(p)) return; seen.add(p); res = this.get(p.Resources) || res; const k = this.get(p.Kids); if (Array.isArray(k)) k.forEach(x => go(x, res)); else o.push([p, res || {}]); }, c = [...this.o.values()].findLast(x => x.v?.Type?.n === 'Catalog'); if (c) go(c.v.Pages, null); if (!o.length) for (const x of this.o.values()) if (x.v?.Type?.n === 'Page') go(x.v, null); return o; }
  }
  const a85 = s => { const o = []; let t = 0, n = 0; for (const c of s.replace(/^\s*<~/, '')) { if (c === '~') break; if (/\s/.test(c)) continue; if (c === 'z' && !n) { o.push(0, 0, 0, 0); continue; } t = t * 85 + c.charCodeAt(0) - 33; if (++n === 5) { o.push(t / 2 ** 24 & 255, t >>> 16 & 255, t >>> 8 & 255, t & 255); t = n = 0; } } if (n > 1) { const k = n; for (; n < 5; n++) t = t * 85 + 84; o.push(...[t / 2 ** 24 & 255, t >>> 16 & 255, t >>> 8 & 255].slice(0, k - 1)); } return new Uint8Array(o); };
  const GLYPH = { adieresis: 'ä', odieresis: 'ö', udieresis: 'ü', Adieresis: 'Ä', Odieresis: 'Ö', Udieresis: 'Ü', germandbls: 'ß', mu: 'µ', micro: 'µ', mu1: 'µ', less: '<', greater: '>', lessequal: '≤', greaterequal: '≥', plus: '+', hyphen: '-', minus: '-', endash: '–', emdash: '—', space: ' ', period: '.', comma: ',', colon: ':', semicolon: ';', slash: '/', percent: '%', parenleft: '(', parenright: ')', asterisk: '*', degree: '°', underscore: '_', bracketleft: '[', bracketright: ']', bar: '|', exclam: '!', equal: '=', gamma: 'γ', arrowup: '↑', arrowdown: '↓', twosuperior: '²', threesuperior: '³', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
  async function font(doc, f) {
    f = doc.get(f) || {}; const two = f.Subtype?.n === 'Type0', map = {}, w = {}, u16 = s => { let o = ''; for (let i = 0; i + 1 < s.length; i += 2) o += String.fromCharCode(s.charCodeAt(i) << 8 | s.charCodeAt(i + 1)); return o; }, code = s => { let n = 0; for (const c of s) n = n * 256 + c.charCodeAt(0); return n; }; let dw = two ? 1000 : 500, len = two ? 2 : 1;
    if (f.ToUnicode instanceof Ref) { const l = new Lexer(latin(await doc.data(doc.o.get(f.ToUnicode.r)))); let st = []; for (let t; (t = l.next()) !== END;) { if (!(t instanceof Op)) { st.push(t); continue; } if (t.o === 'endcodespacerange' && st[0]?.s) len = st.at(-1).s.length; if (t.o === 'endbfchar') for (let i = 0; i + 1 < st.length; i += 2) map[code(st[i].s)] = u16(st[i + 1].s || ''); if (t.o === 'endbfrange') for (let i = 0; i + 2 < st.length; i += 3) { const a = code(st[i].s), b = Math.min(code(st[i + 1].s), a + 65535), d = st[i + 2]; for (let c = a; c <= b; c++) { if (Array.isArray(d)) map[c] = u16(d[c - a]?.s || ''); else { const s = u16(d.s || ''); map[c] = s.slice(0, -1) + String.fromCharCode(s.charCodeAt(s.length - 1) + c - a); } } } st = []; } }
    if (two) { const d = doc.get(doc.get(f.DescendantFonts)?.[0]) || {}, W = doc.get(d.W) || []; dw = doc.get(d.DW) ?? 1000; for (let i = 0; i < W.length;) { const a = doc.get(W[i]), b = doc.get(W[i + 1]); if (Array.isArray(b)) { b.forEach((x, j) => { w[a + j] = doc.get(x); }); i += 2; } else { for (let c = a; c <= Math.min(b, a + 65535); c++) w[c] = doc.get(W[i + 2]); i += 3; } } }
    else { const e = doc.get(f.Encoding), dec = new TextDecoder(e?.n === 'MacRomanEncoding' || doc.get(e?.BaseEncoding)?.n === 'MacRomanEncoding' ? 'macintosh' : 'windows-1252'); for (let c = 32; c < 256; c++) map[c] ??= dec.decode(new Uint8Array([c])); let c = 0; for (const x of doc.get(e?.Differences) || []) { if (typeof x === 'number') c = x; else if (x instanceof Name) { const n = x.n, u = /^uni([0-9A-F]{4})/i.exec(n); if (!f.ToUnicode) map[c] = GLYPH[n] || (u ? String.fromCharCode(parseInt(u[1], 16)) : n.length === 1 ? n : ''); c++; } } (doc.get(f.Widths) || []).forEach((x, i) => { w[(doc.get(f.FirstChar) || 0) + i] = doc.get(x); }); const k = f.Subtype?.n === 'Type3' ? (doc.get(f.FontMatrix)?.[0] || .001) * 1000 : 1; if (k !== 1) for (const i in w) w[i] *= k; }
    return s => { const o = []; for (let i = 0; i + len <= s.length; i += len) { const c = code(s.slice(i, i + len)); o.push([map[c] ?? '', (w[c] ?? dw) / 1000, len === 1 && c === 32]); } return o; };
  }
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]], I = [1, 0, 0, 1, 0, 0];
  /** Alle Textstücke einer Seite mit Ort und Höhe */
  async function run(doc, src, res, ctm, out, depth = 0) {
    const l = new Lexer(src), fonts = {}, F = doc.get(res.Font) || {}, X = doc.get(res.XObject) || {}, stack = []; let a = [], g = { m: ctm, f: null, z: 1, tc: 0, tw: 0, th: 1, tl: 0, rise: 0 }, tm = I, lm = I;
    const show = s => { if (!g.f || s == null) return; const u = mul([g.z * g.th, 0, 0, g.z, 0, g.rise], mul(tm, g.m)); let t = '', x = 0; for (const [c, w, sp] of g.f(s)) { t += c; x += (w * g.z + g.tc + (sp ? g.tw : 0)) * g.th; } const e = mul([1, 0, 0, 1, x, 0], mul(tm, g.m)); if (t.trim()) out.push({ t, x: u[4], y: u[5], e: e[4], ey: e[5], h: Math.hypot(u[2], u[3]) }); else if (t) out.push({ t: ' ', x: u[4], y: u[5], e: e[4], ey: e[5], h: Math.hypot(u[2], u[3]) }); tm = mul([1, 0, 0, 1, x, 0], tm); }, line = (x, y) => { lm = tm = mul([1, 0, 0, 1, x, y], lm); };
    for (let t, n = 0; (t = l.next()) !== END && n < 3e6; n++) {
      if (!(t instanceof Op)) { a.push(t); continue; } const v = a; a = [];
      switch (t.o) {
        case 'q': stack.push({ ...g }); break; case 'Q': g = stack.pop() || g; break; case 'cm': if (v.length === 6) g.m = mul(v, g.m); break; case 'BT': tm = lm = I; break;
        case 'Tf': { const k = v[0]?.n; g.z = v[1] || 1; g.f = fonts[k] ??= await font(doc, F[k]); break; } case 'Tc': g.tc = v[0]; break; case 'Tw': g.tw = v[0]; break; case 'Tz': g.th = v[0] / 100; break; case 'TL': g.tl = v[0]; break; case 'Ts': g.rise = v[0]; break;
        case 'Td': line(v[0], v[1]); break; case 'TD': g.tl = -v[1]; line(v[0], v[1]); break; case 'Tm': if (v.length === 6) tm = lm = v; break; case 'T*': line(0, -g.tl); break;
        case 'Tj': show(v[0]?.s); break; case "'": line(0, -g.tl); show(v[0]?.s); break; case '"': g.tw = v[0]; g.tc = v[1]; line(0, -g.tl); show(v[2]?.s); break; case 'TJ': for (const x of v[0] || []) if (typeof x === 'number') tm = mul([1, 0, 0, 1, -x / 1000 * g.z * g.th, 0], tm); else show(x.s); break;
        case 'BI': { const e = l.s.slice(l.i).search(/[\s]EI(?=[\s])/); l.i = e < 0 ? l.s.length : l.i + e + 3; break; }
        case 'Do': { const r = X[v[0]?.n], o = r instanceof Ref ? doc.o.get(r.r) : null; if (o?.v?.Subtype?.n === 'Form' && depth < 6) await run(doc, latin(await doc.data(o)), doc.get(o.v.Resources) || res, mul(doc.get(o.v.Matrix) || I, g.m), out, depth + 1); break; }
      }
    }
  }
  /** Setzt Textstücke zu Tabellenzeilen zusammen, von oben nach unten und links nach rechts */
  function rows(l) {
    const r = []; if (!l.length) return r; const turned = l.filter(p => Math.abs(p.ey - p.y) > Math.abs(p.e - p.x)).length > l.length / 2; if (turned) l = l.map(p => p.ey > p.y ? { ...p, x: p.y, e: p.ey, y: -p.x } : { ...p, x: -p.y, e: -p.ey, y: p.x });
    for (const p of [...l].sort((a, b) => b.y - a.y || a.x - b.x)) { const q = r.findLast(z => Math.abs(z.y - p.y) < .35 * Math.min(z.h, p.h)); if (q) q.l.push(p); else r.push({ y: p.y, h: p.h, l: [p] }); }
    return r.map(z => { let s = '', e = null; for (const p of z.l.sort((a, b) => a.x - b.x)) { if (e != null && p.x - e > .16 * p.h && !s.endsWith(' ')) s += ' '; s += p.t; e = Math.max(e ?? p.e, p.e); } return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }
  return {
    MAX_PAGES: 10, rows,
    /** Zeilen aller Seiten; wirft bei Passwort oder kaputter Datei */
    async read(buf) { const doc = await new Doc(new Uint8Array(buf)).open(), o = []; for (const [p, res] of doc.pages().slice(0, this.MAX_PAGES)) { let src = ''; for (const c of [p.Contents instanceof Ref && !Array.isArray(doc.get(p.Contents)) ? p.Contents : doc.get(p.Contents)].flat()) if (c instanceof Ref) src += latin(await doc.data(doc.o.get(c.r))) + '\n'; const out = []; await run(doc, src, res, I, out); o.push(...rows(out)); } return o; },
  };
})();
