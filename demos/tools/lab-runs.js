/* =====================================================================
 *  lab-runs.js: does a code change touch anything a recorded lab ran?
 *
 *  tools/snapshot.js keeps, with each recording, the source of every file the
 *  lab loaded and V8's count for every function in it. The comparison replays
 *  the same sweep, so a change that no executed function contains or reads
 *  cannot alter it. touched(rec, tree) returns the reasons it might, [] for none.
 *
 *    rec    { files: { rel: sha }, fns: { rel: [[start, end, count]] }, src(sha) → text }
 *    tree   { sha(rel) → sha | null, read(rel) → text }: gitTree(ref), workTree(dir)
 *    rel    a path from the repo root
 *
 *  What counts, file by file, comments and layout ignored:
 *    a function whose own text changed (nested functions judged apart)   if it ran
 *    a top-level const, class or import whose value changed              if a function that ran,
 *                                                                        or load-time code, reads it
 *    a top-level { } table that only gained rows                         if one of those reads it whole:
 *                                                                        T[key] and T.key find the row they did
 *    a changed top-level statement                                       always
 *    a new function, const or export                                     never: only changed code reaches it
 *    a loaded page or JSON file                                          always
 *    CSS, images and fonts                                               never: a recording holds none of them
 *
 *  A value handed on at load through a function's private state is the one path it
 *  does not follow. `compare all` before a merge is the backstop.
 *
 *  The parser is the Babel inside Playwright. Without it every changed file counts.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

let babelParse = null;
try { ({ babelParse } = require(path.join(path.dirname(require.resolve('playwright/package.json')), 'lib/transform/babelBundle.js'))); } catch { /* touched() then counts whole files */ }

const ROOT = path.join(__dirname, '..', '..');
const shaOf = (buf) => { const b = Buffer.from(buf); return crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); };   // git's blob id

function gitTree(ref) {
  const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const ids = new Map(git(['ls-tree', '-r', ref]).split('\n').filter(Boolean).map((l) => { const [meta, p] = l.split('\t'); return [p, meta.split(' ')[2]]; }));
  const text = new Map();
  return {
    sha: (rel) => ids.get(rel) || null,
    read(rel) { const id = ids.get(rel); if (!id) return null; if (!text.has(id)) text.set(id, git(['cat-file', 'blob', id])); return text.get(id); },
  };
}
function workTree(dir = ROOT) {
  const at = (rel) => { try { return fs.readFileSync(path.join(dir, rel)); } catch { return null; } };
  return { sha: (rel) => { const b = at(rel); return b && shaOf(b); }, read: (rel) => { const b = at(rel); return b && b.toString('utf8'); } };
}

/* ------------------------------------------------------------ one file, parsed */

const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod']);
const SKIP = new Set(['type', 'start', 'end', 'loc', 'range', 'extra', 'leadingComments', 'trailingComments', 'innerComments', 'comments', 'tokens', 'errors']);
const kids = (n) => Object.keys(n).filter((k) => !SKIP.has(k));

const names = (pat) => (!pat ? [] : pat.type === 'Identifier' ? [pat.name]
  : pat.type === 'ObjectPattern' ? pat.properties.flatMap((p) => names(p.value || p.argument))
    : pat.type === 'ArrayPattern' ? pat.elements.flatMap(names) : pat.type === 'AssignmentPattern' ? names(pat.left) : pat.type === 'RestElement' ? names(pat.argument) : []);

/** The names a function, block or loop declares for what is inside it. */
function declares(n) {
  const of = (d) => (!d ? [] : d.type === 'VariableDeclaration' ? d.declarations.flatMap((v) => names(v.id)) : d.id && /Declaration$/.test(d.type) ? [d.id.name] : []);
  if (FN.has(n.type)) return [...n.params.flatMap(names), ...(n.type === 'FunctionExpression' && n.id ? [n.id.name] : [])];
  if (n.type === 'BlockStatement') return n.body.flatMap(of);
  if (n.type === 'SwitchStatement') return n.cases.flatMap((c) => c.consequent.flatMap(of));
  if (n.type === 'CatchClause') return names(n.param);
  return /^For/.test(n.type) ? of(n.init || n.left) : [];
}

/** A node's text without comments or layout, each function inside it a ƒ, plus those functions,
 *  the names from outside it reads and the files it imports at run time. */
const owned = new WeakMap(), around = new WeakMap();   // around: function → the scopes it sits in
function own(node) {
  if (owned.has(node)) return owned.get(node);
  const fns = [], reads = [], imports = [];
  let scope = around.get(node) || null;
  const read = (r) => { for (let s = scope; s; s = s.up) if (s.has.has(r[0])) return; reads.push(r); };
  const show = (n, top) => {
    if (n === null || typeof n !== 'object' || Array.isArray(n) || (!top && FN.has(n.type))) return write(n, top);
    const ns = declares(n);
    if (!ns.length) return write(n, top);
    scope = { has: new Set(ns), up: scope };
    const t = write(n, top);
    scope = scope.up;
    return t;
  };
  const write = (n, top) => {
    if (n === null || typeof n !== 'object') return JSON.stringify(n) ?? '';
    if (Array.isArray(n)) return '[' + n.map((x) => show(x)).join() + ']';
    if (!top && FN.has(n.type)) {
      fns.push(n);
      around.set(n, scope);
      return n.key ? `ƒ${n.computed ? '[' + show(n.key) + ']' : n.key.name ?? n.key.value ?? ''}` : 'ƒ';
    }
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier') return `${n.id.name}=${show(n.init)}`;
    if (n.type === 'Identifier' || n.type === 'JSXIdentifier') read([n.name]);
    if (n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression') {
      const named = !n.computed && n.property.name, dot = n.optional ? '?.' : '.';
      const at = n.object.type === 'Identifier' ? (read([n.object.name, named || null, true]), n.object.name) : show(n.object);
      return named ? `(${at}${dot}${named})` : `(${at}${dot}[${show(n.property)}])`;
    }
    if (n.type === 'BinaryExpression' && n.operator === 'in' && n.right.type === 'Identifier') { read([n.right.name, null, true]); return `(${show(n.left)} in ${n.right.name})`; }
    if (n.type === 'ObjectProperty' && !n.computed && !n.shorthand) return `${n.key.name ?? JSON.stringify(n.key.value)}:${show(n.value)}`;
    if (n.type === 'CallExpression' && n.callee.type === 'Import' && n.arguments[0]?.type === 'StringLiteral') imports.push(n.arguments[0].value);
    if (n.type === 'ImportExpression' && n.source?.type === 'StringLiteral') imports.push(n.source.value);
    return `${n.type}{${kids(n).map((k) => show(n[k])).join()}}`;
  };
  const o = { text: show(node, true), fns, reads, imports };
  owned.set(node, o);
  return o;
}

const parsed = new Map();
/** { decls: Map name → { node, fn }, loose: [statement], imports: Map local → [from, name | '*'],
 *    exports: Map name → [from | null, name], stars: [from], links: [from] } */
function parse(text, rel) {
  const id = shaOf(text) + rel;
  if (parsed.has(id)) return parsed.get(id);
  const ast = babelParse(text, path.join(ROOT, rel), true);
  const m = { decls: new Map(), loose: [], imports: new Map(), exports: new Map(), stars: [], links: [] };
  const declare = (d) => {
    if (d.type === 'VariableDeclaration') return d.declarations.flatMap((v) => { const ns = names(v.id); ns.forEach((n) => m.decls.set(n, { node: v })); return ns; });
    m.decls.set(d.id.name, { node: d, fn: d.type === 'FunctionDeclaration' });
    return [d.id.name];
  };
  for (const s of (ast.program || ast).body) {
    if (s.source) m.links.push(s.source.value);
    if (s.type === 'ImportDeclaration') {
      for (const x of s.specifiers) m.imports.set(x.local.name, [s.source.value, x.type === 'ImportNamespaceSpecifier' ? '*' : x.type === 'ImportDefaultSpecifier' ? 'default' : x.imported.name ?? x.imported.value]);
    } else if (s.type === 'ExportAllDeclaration') m.stars.push(s.source.value);
    else if (s.type === 'ExportNamedDeclaration') {
      if (s.declaration) declare(s.declaration).forEach((n) => m.exports.set(n, [null, n]));
      for (const x of s.specifiers) m.exports.set(x.exported.name ?? x.exported.value, [s.source ? s.source.value : null, x.type === 'ExportNamespaceSpecifier' ? '*' : x.local.name ?? x.local.value]);
    } else if (s.type === 'ExportDefaultDeclaration') { m.decls.set('default', { node: s.declaration, fn: FN.has(s.declaration.type) }); m.exports.set('default', [null, 'default']); }
    else if (s.type === 'VariableDeclaration' || s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') declare(s);
    else if (s.type !== 'EmptyStatement') m.loose.push(s);
  }
  parsed.set(id, m);
  return m;
}

/* ------------------------------------------------------------ names across files */

const isJS = (rel) => /\.m?js$/.test(rel);
const join = (from, ref) => (ref.startsWith('.') ? path.posix.join(path.posix.dirname(from), ref.split(/[?#]/)[0]) : ref.startsWith('/') ? ref.slice(1).split(/[?#]/)[0] : null);

/** Where names lead in one version of the code: read(rel) → text | null. */
function linker(read) {
  const memo = (f) => { const m = new Map(); return (a, b) => { const k = `${a}#${b}`; if (!m.has(k)) m.set(k, f(a, b)); return m.get(k); }; };
  const mod = memo((rel) => { const t = rel && isJS(rel) ? read(rel) : null; return t == null ? null : parse(t, rel); });
  /** 'file#name' where an export is declared, 'file#*' for a namespace, or null. */
  function exported(rel, name, seen = new Set()) {
    if (name === '*') return `${rel}#*`;
    const k = `${rel}#${name}`, m = mod(rel);
    if (!m || seen.has(k)) return null;
    seen.add(k);
    const e = m.exports.get(name);
    if (e) return e[0] ? exported(join(rel, e[0]), e[1], seen) : m.imports.has(e[1]) ? local(rel, e[1], seen) : `${rel}#${e[1]}`;
    for (const s of m.stars) { const r = exported(join(rel, s), name, seen); if (r) return r; }
    return null;
  }
  /** What a name written in rel means: 'file#name', a package's 'three#V', or 'global#name'. */
  function local(rel, name, seen) {
    const m = mod(rel), i = m && m.imports.get(name);
    if (!i) return m && m.decls.has(name) ? `${rel}#${name}` : `global#${name}`;
    const from = join(rel, i[0]);
    return from ? exported(from, i[1], seen) || `${from}#${i[1]}` : `${i[0]}#${i[1]}`;
  }
  return { mod, exported: memo((rel, name) => exported(rel, name)), local: memo((rel, name) => local(rel, name)) };
}

/* ------------------------------------------------------------ the question */

const PURE = new Set(['Object', 'Array', 'Math', 'Number', 'String', 'JSON', 'Set', 'Map', 'Symbol']);
const METHOD = new Set(['forEach', 'map', 'filter', 'reduce', 'push', 'set', 'add', 'entries', 'keys', 'values', 'join', 'slice', 'includes', 'split', 'concat', 'flatMap', 'sort']);
/** A top-level statement that only fills in tables: every call in it is a built-in's. */
function plain(node) {
  let ok = true;
  (function walk(n) {
    if (!ok || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'CallExpression' || n.type === 'NewExpression' || n.type === 'OptionalCallExpression') {
      const c = n.callee;
      if (!(c.type === 'Identifier' ? PURE.has(c.name) : c.property && !c.computed && (METHOD.has(c.property.name) || PURE.has(c.object.name)))) ok = false;
    }
    kids(n).forEach((k) => walk(n[k]));
  })(node);
  return ok;
}

/** The tables a top-level loop fills by key, T[k] = …, when it does nothing else; or null. */
function fills(node) {
  const out = new Set();
  let ok = true;
  (function walk(n) {
    if (!ok || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'AssignmentExpression') { if (n.operator === '=' && n.left.type === 'MemberExpression' && n.left.computed && n.left.object.type === 'Identifier') out.add(n.left.object.name); else ok = false; }
    if (n.type === 'UpdateExpression' || (n.type === 'UnaryExpression' && n.operator === 'delete')) ok = false;
    if (n.type === 'CallExpression' && !(n.callee.object?.name === 'Object' && ['entries', 'keys', 'values'].includes(n.callee.property.name))) ok = false;
    kids(n).forEach((k) => walk(n[k]));
  })(node);
  return ok ? out : null;
}
/** Is declaration b the table a, its rows as they were, with more? */
function gained(a, b) {
  const [ra, rb] = [a, b].map((d) => (d.init?.type === 'ObjectExpression' && d.init.properties.every((p) => p.type !== 'SpreadElement' && !p.computed) ? d.init.properties : null));
  if (!ra || !rb || rb.length <= ra.length) return false;
  const key = (p) => String(p.key.name ?? p.key.value), rows = new Map(rb.map((p) => [key(p), p]));
  const same = (x, y) => { const ox = own(x), oy = own(y); return x.type === y.type && ox.text === oy.text && ox.fns.length === oy.fns.length && ox.fns.every((f, i) => same(f, oy.fns[i])); };
  return ra.every((p) => rows.has(key(p)) && same(p, rows.get(key(p))));
}

function touched(rec, tree) {
  const why = new Set();
  const diff = Object.keys(rec.files).filter((rel) => rec.files[rel] !== tree.sha(rel) && !/\.(css|png|jpe?g|webp|svg|gif|ico|woff2?|ttf|mp3)$/.test(rel));
  if (!diff.length) return [];
  for (const rel of diff) if (!isJS(rel) || !babelParse || !rec.fns[rel]) why.add(`${rel} (whole file)`);
  if (why.size) return [...why];

  const read = (rel) => (rec.files[rel] ? rec.src(rec.files[rel]) : null);
  const A = linker(read), B = linker((rel) => tree.read(rel));
  const loaded = Object.keys(rec.files).filter((rel) => isJS(rel) && rec.fns[rel]);

  /* Did a function run? V8's ranges and the parser's agree on where a function ends; several
     arrows can end together, so they pair up by length. One V8 left out goes by its parent. */
  const ranIn = new Map();
  function ran(rel) {
    if (ranIn.has(rel)) return ranIn.get(rel);
    const byEnd = (list, end, len) => { const m = new Map(); for (const x of list) { if (!m.has(end(x))) m.set(end(x), []); m.get(end(x)).push(x); } for (const l of m.values()) l.sort((a, b) => len(b) - len(a)); return m; };
    const m = A.mod(rel), all = [], parent = new Map();
    const collect = (node, up) => { for (const f of own(node).fns) { all.push(f); parent.set(f, up); collect(f, f); } };
    for (const d of new Set([...m.decls.values()].map((x) => x.node))) { if (FN.has(d.type)) { all.push(d); parent.set(d, null); collect(d, d); } else collect(d, null); }
    m.loose.forEach((s) => collect(s, null));
    const v8 = byEnd(rec.fns[rel], (r) => r[1], (r) => r[1] - r[0]), mine = byEnd(all, (f) => f.end, (f) => f.end - f.start);
    const known = new Map();
    for (const [end, fs_] of mine) { const rs = v8.get(end) || []; if (rs.length >= fs_.length) { const off = rs.length - fs_.length; fs_.forEach((f, i) => known.set(f, rs[i + off][2] > 0)); } }
    const is = (f) => (f == null ? true : known.has(f) ? known.get(f) : is(parent.get(f)));
    ranIn.set(rel, { is, all });
    return ranIn.get(rel);
  }
  const label = (f, up) => f.id?.name || f.key?.name || f.key?.value || up || 'a function';

  const taint = new Map();   // declaration → 'changed' | 'grown', a table that only gained rows
  const mark = (k, how = 'changed') => { if (taint.get(k) === how || taint.get(k) === 'changed') return false; taint.set(k, how); return true; };
  /** Functions of two nodes with equal own text, paired; a changed one that ran is a reason. */
  function pair(rel, a, b, name) {
    if (a.length !== b.length) return false;
    a.forEach((fa, i) => {
      const oa = own(fa), ob = own(b[i]), n = label(fa, name);
      if (oa.text !== ob.text) { if (ran(rel).is(fa)) why.add(`${n} (${rel})`); } else pair(rel, oa.fns, ob.fns, n);
    });
    return true;
  }
  for (const rel of diff) {
    const a = A.mod(rel), b = B.mod(rel) || { decls: new Map(), loose: [] };   // a deleted file declares nothing
    for (const [name, da] of a.decls) {
      const db = b.decls.get(name);
      if (!db) { mark(`${rel}#${name}`); continue; }
      if (da.fn && db.fn) { pair(rel, [da.node], [db.node], name); continue; }
      if (gained(da.node, db.node)) { mark(`${rel}#${name}`, 'grown'); continue; }
      const oa = own(da.node), ob = own(db.node);
      if (oa.text !== ob.text || !pair(rel, oa.fns, ob.fns, name)) mark(`${rel}#${name}`);
    }
    const la = a.loose.map(own), lb = b.loose.map(own);
    if (la.length !== lb.length || la.some((x, i) => x.text !== lb[i].text)) why.add(`load-time code (${rel})`);
    else la.forEach((x, i) => pair(rel, x.fns, lb[i].fns, 'load-time code'));
  }
  /* An import that now leads elsewhere, in any loaded file. */
  for (const rel of loaded) {
    const m = A.mod(rel), n = B.mod(rel);
    for (const [name] of m.imports) if (n && n.imports.has(name) && A.local(rel, name) !== B.local(rel, name)) mark(`${rel}#${name}`);
    for (const [name] of m.imports) if (n && !n.imports.has(name) && n.decls.has(name)) mark(`${rel}#${name}`);
  }
  /* A module that is new to the lab runs its top level at load. */
  const seen = new Set(loaded), stack = [];
  const link = (rel) => { const m = B.mod(rel); if (m) for (const l of m.links) { const r = join(rel, l); if (r && !seen.has(r)) { seen.add(r); stack.push(r); } } };
  diff.forEach(link);
  while (stack.length) {
    const rel = stack.pop(), m = B.mod(rel);
    if (!m) continue;
    if (m.loose.some((s) => !plain(s) || own(s).reads.some(([n]) => m.imports.has(n)))) why.add(`load-time code (${rel}, new)`);
    link(rel);
  }

  /* Who reads a changed value: load-time code passes it on, a function that ran is a reason. */
  const reads = (rel, o) => {   // → [name, how], a change before a gain
    let grown = null;
    const hit = (k, name, keyed) => { const how = taint.get(k); if (how === 'grown' && !keyed) grown = [name, how]; return how === 'changed' ? [name, how] : null; };
    if (!taint.size) return null;
    for (const [n, prop, keyed] of o.reads) {
      const at = hit(`${rel}#${n}`, n, keyed), to = A.local(rel, n), there = at || hit(to, n, keyed);
      if (there) return there;
      if (to.endsWith('#*')) {
        const file = to.slice(0, -2);
        const r = prop ? hit(A.exported(file, prop), `${n}.${prop}`) : [...taint.keys()].some((t) => reaches(file, t)) && [n, 'changed'];
        if (r) return r;
      }
    }
    for (const i of o.imports) { const f = join(rel, i); if (f && [...taint.keys()].some((t) => reaches(f, t))) return [i, 'changed']; }
    return grown;
  };
  const reachMemo = new Map();
  function reaches(file, t) {   // does file export the declaration t, under any name?
    const k = file + ' ' + t;
    if (reachMemo.has(k)) return reachMemo.get(k);
    const go = (f, seenF) => {
      if (seenF.has(f)) return false;
      seenF.add(f);
      const m = A.mod(f);
      return !!m && ([...m.exports.keys()].some((n) => A.exported(f, n) === t) || m.stars.some((s) => go(join(f, s), seenF)));
    };
    const r = go(file, new Set());
    reachMemo.set(k, r);
    return r;
  }
  for (let grew = taint.size > 0; grew;) {
    grew = false;
    for (const rel of loaded) {
      const m = A.mod(rel);
      for (const [name, d] of m.decls) {
        const k = `${rel}#${name}`;
        if (!d.fn && taint.get(k) !== 'changed' && reads(rel, own(d.node)) && mark(k)) grew = true;
      }
      for (const s of m.loose) {
        const o = own(s), hit = reads(rel, o);
        if (!hit) continue;
        const by = hit[1] === 'grown' && fills(s);
        if (by) for (const n of by) grew = mark(A.local(rel, n), 'grown') || grew;
        else if (!plain(s)) why.add(`${hit[0]}, read by load-time code (${rel})`);
        else for (const [n] of o.reads) if (!PURE.has(n)) { const k = A.local(rel, n); if (!k.endsWith('#*')) grew = mark(k) || grew; }
      }
    }
  }
  if (taint.size) for (const rel of loaded) for (const f of ran(rel).all) if (ran(rel).is(f)) { const hit = reads(rel, own(f)); if (hit) why.add(`${hit[0]}, read by ${label(f)} (${rel})`); }
  return [...why];
}

module.exports = { touched, gitTree, workTree, shaOf, canParse: !!babelParse };
