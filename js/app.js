/* JB Corpus app: screens, saving and reports. The maths lives in corpus.js, the examples in templates.js. */
(function () {
  'use strict';

  var M = window.CLMaths, D = window.CLData, C = window.CLCharts, esc = C.esc;
  var STORE = 'cl-studies-v1', THEME = 'cl-theme';
  var main = document.getElementById('main');

  var STEPS = [['texts', 'Texts'], ['style', 'Style'], ['words', 'Words'], ['kwic', 'Concordance'], ['col', 'Collocates'], ['keys', 'Keywords'], ['sim', 'Similarity'], ['report', 'Report']];
  var MAX_CHARS = 3000000, MAX_TEXTS = 200, KWIC_SHOW = 300;

  // ---------- saving ----------
  var items = load();
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE) || '[]');
      return Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(items)); }
    catch (e) { toast('This device has no room to save more texts. Save the study as a file, or delete an old study.'); }
  }
  var saveTimer = null;
  function touch(d) { d.updated = new Date().toISOString(); clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); }
  function find(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function str(v, max, d) { return typeof v === 'string' ? v.slice(0, max) : (d || ''); }
  function num(v, d, lo, hi) { if (typeof v !== 'number' || !isFinite(v)) return d; return Math.min(hi, Math.max(lo, v)); }
  function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }

  function cleanGroup(g, def) {
    g = g || {};
    var used = 0;
    return {
      name: str(g.name, 80, def) || def,
      texts: (Array.isArray(g.texts) ? g.texts : []).slice(0, MAX_TEXTS).map(function (t) {
        t = t || {};
        var body = str(t.text, Math.max(0, MAX_CHARS - used));
        used += body.length;
        return { id: str(t.id, 20) || uid(), name: str(t.name, 120, 'Text') || 'Text', text: body, v: 0 };
      })
    };
  }
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var Df = D.DEFAULTS, d = {};
    d.id = typeof raw.id === 'string' && /^[a-z0-9]{4,20}$/.test(raw.id) ? raw.id : uid();
    d.title = str(raw.title, 120, 'Corpus study') || 'Corpus study';
    d.template = str(raw.template, 20, 'custom');
    d.guide = str(raw.guide, 1200);
    d.created = str(raw.created, 40, new Date().toISOString());
    d.updated = str(raw.updated, 40, d.created);
    d.example = !!raw.example; d.hideExample = !!raw.hideExample;
    d.A = cleanGroup(raw.A, 'Corpus A'); d.B = cleanGroup(raw.B, 'Corpus B');
    var o = raw.opt || {};
    d.opt = { lower: typeof o.lower === 'boolean' ? o.lower : Df.opt.lower, numbers: typeof o.numbers === 'boolean' ? o.numbers : Df.opt.numbers };
    var w = raw.words || {}, wd = Df.words;
    d.words = { corpus: pick(w.corpus, ['A', 'B', 'AB'], wd.corpus), n: pick(w.n, [1, 2, 3], wd.n), stop: typeof w.stop === 'boolean' ? w.stop : wd.stop,
      minFreq: num(w.minFreq, wd.minFreq, 1, 1000), filter: str(w.filter, 60), show: pick(w.show, [25, 50, 100, 250], wd.show), terms: str(w.terms, 4000, wd.terms) };
    var k = raw.kwic || {}, kd = Df.kwic;
    d.kwic = { q: str(k.q, 80, kd.q), corpus: pick(k.corpus, ['A', 'B', 'AB'], kd.corpus), width: pick(k.width, [3, 4, 6, 8, 10, 12], kd.width),
      sort: pick(k.sort, ['text', 'L1', 'L2', 'R1', 'R2'], kd.sort), withWord: str(k.withWord, 60), span: pick(k.span, [1, 2, 3, 4, 5, 6, 8, 10], kd.span) };
    var c = raw.col || {}, cd = Df.col;
    d.col = { q: str(c.q, 60, cd.q), corpus: pick(c.corpus, ['A', 'B', 'AB'], cd.corpus), L: pick(c.L, [0, 1, 2, 3, 4, 5, 6, 8], cd.L), R: pick(c.R, [0, 1, 2, 3, 4, 5, 6, 8], cd.R),
      minO: pick(c.minO, [1, 2, 3, 5, 10], cd.minO), stop: typeof c.stop === 'boolean' ? c.stop : cd.stop, measure: pick(c.measure, ['dice', 'mi', 't', 'll'], cd.measure) };
    var y = raw.keys || {}, yd = Df.keys;
    d.keys = { mode: pick(y.mode, ['AB', 'text'], yd.mode), text: str(y.text, 20), minFreq: pick(y.minFreq, [1, 2, 3, 5, 10, 20], yd.minFreq),
      p: pick(y.p, [0.05, 0.01, 0.001, 0.0001], yd.p), names: typeof y.names === 'boolean' ? y.names : yd.names };
    var s = raw.sim || {};
    d.sim = { model: str(s.model, 20), top: pick(s.top, [50, 100, 150, 200], Df.sim.top) };
    return d;
  }

  function fetchText(file) {
    return fetch(file).then(function (r) { if (!r.ok) throw new Error('missing'); return r.text(); });
  }
  function fromTemplate(t) {
    var now = new Date().toISOString(), Df = D.DEFAULTS;
    var raw = {
      id: uid(), title: t.id === 'custom' ? 'New corpus study' : t.title, template: t.id, guide: t.guide, created: now, updated: now, example: t.id !== 'custom',
      A: { name: t.A.name, texts: [] }, B: { name: t.B.name, texts: [] },
      opt: copy(Df.opt), words: Object.assign(copy(Df.words), t.words), kwic: Object.assign(copy(Df.kwic), t.kwic), col: Object.assign(copy(Df.col), t.col),
      keys: Object.assign(copy(Df.keys), t.keys), sim: Object.assign(copy(Df.sim), { model: '' })
    };
    var jobs = [];
    ['A', 'B'].forEach(function (g) {
      t[g].files.forEach(function (f) {
        jobs.push(fetchText(f.file).then(function (txt) {
          var parts = f.split ? M.splitText(txt, f.split, f.prefix) : [{ name: f.name, text: txt.trim() }];
          if (f.only) parts = parts.filter(function (p) { return f.only.indexOf(p.name) >= 0; });
          if (f.skip) parts = parts.filter(function (p) { return f.skip.indexOf(p.name) < 0; });
          return { g: g, parts: parts };
        }));
      });
    });
    return Promise.all(jobs).then(function (res) {
      res.forEach(function (r) { r.parts.forEach(function (p) { raw[r.g].texts.push({ id: uid(), name: p.name, text: p.text }); }); });
      var d = clean(raw);
      if (t.sim && t.sim.model) {
        var bits = t.sim.model.split(':'), grp = d[bits[0]];
        var hit = grp && grp.texts.filter(function (x) { return x.name === bits[1]; })[0];
        if (hit) d.sim.model = hit.id;
      }
      return d;
    });
  }

  // ---------- analysis (kept in memory) ----------
  var cache = {};
  function optKey(d) { return (d.opt.lower ? 'l' : 'c') + (d.opt.numbers ? 'n' : 'w'); }
  function an(d, t) {
    var key = t.id + ':' + t.v + ':' + t.text.length + ':' + optKey(d);
    if (!cache[key]) cache[key] = M.analyse(t.text, d.opt);
    return cache[key];
  }
  function hasB(d) { return d.B.texts.length > 0; }
  function hasA(d) { return d.A.texts.length > 0; }
  function effCorpus(d, c) { if (!hasB(d)) return 'A'; if (!hasA(d)) return 'B'; return c; }
  function groupItems(d, which) {
    var out = [];
    ['A', 'B'].forEach(function (g) {
      if (which.indexOf(g) < 0) return;
      d[g].texts.forEach(function (t) { out.push({ a: an(d, t), name: t.name, group: g, t: t }); });
    });
    return out;
  }
  function allItems(d) { return groupItems(d, 'AB'); }
  function corpusName(d, c) { return c === 'AB' ? (hasA(d) && hasB(d) ? 'all the texts' : d[hasA(d) ? 'A' : 'B'].name) : d[c].name; }
  function tokensOf(list) { return list.reduce(function (s, it) { return s + it.a.words.length; }, 0); }
  function groupCls(g) { return g === 'B' ? 's2' : 's1'; }
  function mergeFreq(list) {
    var f = Object.create(null), caps = Object.create(null), mid = Object.create(null), n = 0;
    list.forEach(function (it) {
      var a = it.a; n += a.words.length;
      for (var k in a.lowFreq) f[k] = (f[k] || 0) + a.lowFreq[k];
      for (var c in a.caps) caps[c] = (caps[c] || 0) + a.caps[c];
      for (var m in a.mid) mid[m] = (mid[m] || 0) + a.mid[m];
    });
    return { f: f, n: n, caps: caps, mid: mid };
  }

  // ---------- formatting ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function plural(n, one, many) { return n0(n) + ' ' + (n === 1 ? one : many); }
  function n0(v) { return isFinite(v) ? Math.round(v).toLocaleString('en-IN') : '–'; }
  function n1(v) { return isFinite(v) ? (Math.round(v * 10) / 10).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '–'; }
  function n2(v) { return isFinite(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–'; }
  function pct(v, dp) { return isFinite(v) ? (v * 100).toFixed(dp || 0) + '%' : '–'; }
  function q(s) { return '“' + s + '”'; }
  function listWords(arr, n) {
    arr = arr.slice(0, n || arr.length).map(q);
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  function listPlain(arr) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]; }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n0(n) + ' times'; }
  function stars(p) { return p < 0.0001 ? '****' : p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : ''; }
  function slug(s) { return (s || 'corpus-study').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'corpus-study'; }
  function dateText(iso) { try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 3400);
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function csv(rows) {
    return '﻿' + rows.map(function (r) {
      return r.map(function (v) {
        var s = v == null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  // ---------- small building blocks ----------
  function seg(path, cur, opts, redraw) {
    return '<div class="seg" role="group">' + opts.map(function (o) {
      return '<button type="button" data-act="set" data-path="' + path + '" data-val="' + esc(o[0]) + '" data-kind="' + (typeof o[0] === 'number' ? 'num' : 'str') + '" data-redraw="' + (redraw || 'step') + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function selectEl(path, cur, opts, redraw, label) {
    return '<select data-path="' + path + '" data-kind="' + (typeof opts[0][0] === 'number' ? 'num' : 'str') + '" data-redraw="' + (redraw || 'res') + '"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function check(path, on, label, redraw) {
    return '<label class="check"><input type="checkbox" data-path="' + path + '" data-kind="bool" data-redraw="' + (redraw || 'res') + '"' + (on ? ' checked' : '') + '> ' + esc(label) + '</label>';
  }
  function corpusSeg(d, path, cur, redraw) {
    if (!hasA(d) || !hasB(d)) return '';
    return '<div class="field"><span>Texts to use</span>' + seg(path, cur, [['A', d.A.name], ['B', d.B.name], ['AB', 'Both']], redraw || 'step') + '</div>';
  }
  function tiles(list) {
    return '<div class="tiles">' + list.map(function (t) {
      return '<div class="tile' + (t.cls ? ' ' + t.cls : '') + '"><span class="t-label">' + esc(t.label) + '</span><span class="t-value">' + esc(t.value) + '</span>' + (t.sub ? '<span class="t-sub">' + esc(t.sub) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function plainBox(sentences) {
    sentences = sentences.filter(Boolean);
    return sentences.length ? '<div class="plain-words"><p class="eyebrow">In plain words</p>' + sentences.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' : '';
  }
  function emptyNote(msg) { return '<div class="card"><p class="muted">' + esc(msg) + '</p></div>'; }
  function needTexts(d) {
    if (hasA(d) || hasB(d)) return '';
    return '<div class="card"><p>There are no texts yet.</p><p><a class="primary btn" href="#/s/' + esc(d.id) + '/texts">Add texts</a></p></div>';
  }
  function dispRows(perText, groups) {
    return perText.map(function (p) {
      var lines = p.pos.map(function (x) { var X = (2 + x * 596).toFixed(1); return '<line class="disp-hit" x1="' + X + '" x2="' + X + '" y1="1" y2="17"/>'; }).join('');
      return '<div class="disp-row ' + groupCls(p.group) + '"><span class="nm" title="' + esc(p.name) + '">' + esc(p.name) + ' <span class="muted small">(' + n0(p.hits) + ')</span></span>' +
        '<svg viewBox="0 0 600 18" preserveAspectRatio="none" aria-hidden="true"><rect class="disp-bg" x="0" y="0" width="600" height="18" rx="3"/>' + lines + '</svg></div>';
    }).join('');
  }

  // ---------- results: style ----------
  function styleData(d) {
    var rows = allItems(d).map(function (it) { return { it: it, s: M.styleOf([it.a]) }; });
    var gA = hasA(d) ? M.styleOf(groupItems(d, 'A').map(function (i) { return i.a; })) : null;
    var gB = hasB(d) ? M.styleOf(groupItems(d, 'B').map(function (i) { return i.a; })) : null;
    return { rows: rows, A: gA, B: gB };
  }
  function styleWords(d, sd) {
    var out = [], A = sd.A, B = sd.B;
    function grade(s) { return 'school grade ' + n1(s.fk); }
    if (A && B) {
      out.push(d.A.name + ' averages ' + n1(A.sentMean) + ' words a sentence and ' + d.B.name + ' ' + n1(B.sentMean) + '. On the Flesch scale ' + d.A.name + ' reads as ' + M.fleschBand(A.fre) + ' (' + n0(A.fre) + ', about ' + grade(A) + ') and ' + d.B.name + ' as ' + M.fleschBand(B.fre) + ' (' + n0(B.fre) + ', ' + grade(B) + ').');
      var harder = A.fk > B.fk ? d.A.name : d.B.name, diff = Math.abs(A.fk - B.fk);
      if (diff >= 1) out.push(harder + ' is harder to read by about ' + n0(diff) + ' school ' + (Math.round(diff) === 1 ? 'year' : 'years') + ', mostly because of ' + (Math.abs(A.sentMean - B.sentMean) / Math.max(A.sentMean, B.sentMean) > Math.abs(A.syllablesPerWord - B.syllablesPerWord) / Math.max(A.syllablesPerWord, B.syllablesPerWord) ? 'longer sentences' : 'longer words') + '.');
      else out.push('The two groups are about equally easy to read.');
      if (isFinite(A.sttr) && isFinite(B.sttr)) {
        var dv = A.sttr - B.sttr;
        out.push(Math.abs(dv) < 0.015 ? 'Their vocabulary is about equally varied: in every 100 words each uses about ' + n0(A.sttr * 100) + ' different words.' :
          (dv > 0 ? d.A.name : d.B.name) + ' uses the more varied vocabulary: ' + n0(Math.max(A.sttr, B.sttr) * 100) + ' different words in every 100, against ' + n0(Math.min(A.sttr, B.sttr) * 100) + '.');
      }
    } else {
      var G = A || B, name = A ? d.A.name : d.B.name;
      if (!G || !G.tokens) return [];
      out.push(name + ' averages ' + n1(G.sentMean) + ' words a sentence and reads as ' + M.fleschBand(G.fre) + ' on the Flesch scale (' + n0(G.fre) + ', about school grade ' + n1(G.fk) + ').');
    }
    var rows = sd.rows.filter(function (r) { return r.s.sentences > 0 && r.s.tokens >= 30; });
    if (rows.length >= 3) {
      rows.sort(function (x, y) { return y.s.fre - x.s.fre; });
      out.push('The easiest text is ' + rows[0].it.name + ' (' + n0(rows[0].s.fre) + ', ' + M.fleschBand(rows[0].s.fre) + ') and the hardest is ' + rows[rows.length - 1].it.name + ' (' + n0(rows[rows.length - 1].s.fre) + ', ' + M.fleschBand(rows[rows.length - 1].s.fre) + ').');
      var longS = rows.slice().sort(function (x, y) { return y.s.sentMean - x.s.sentMean; })[0];
      out.push(longS.it.name + ' has the longest sentences, ' + n1(longS.s.sentMean) + ' words on average.');
      var rich = rows.filter(function (r) { return isFinite(r.s.sttr); }).sort(function (x, y) { return y.s.sttr - x.s.sttr; });
      if (rich.length >= 3) out.push('The most varied vocabulary is in ' + rich[0].it.name + ' and the least varied in ' + rich[rich.length - 1].it.name + '.');
    }
    return out;
  }
  function styleTable(d, sd, forFile) {
    var many = sd.rows.length > 40 && !forFile;
    var rows = many ? sd.rows.slice(0, 40) : sd.rows;
    function row(label, s, cls, strong) {
      return '<tr' + (strong ? ' class="total"' : '') + '><td>' + (cls ? '<span class="swatch ' + cls + '"></span>' : '') + (strong ? '<strong>' + esc(label) + '</strong>' : esc(label)) + '</td><td class="num">' + n0(s.tokens) + '</td><td class="num">' + n0(s.sentences) + '</td><td class="num">' + n1(s.sentMean) + '</td><td class="num">' + n1(s.wordLen) + '</td><td class="num">' + pct(s.longPct) + '</td><td class="num">' + (isFinite(s.sttr) ? n0(s.sttr * 100) : '–') + '</td><td class="num">' + pct(s.density) + '</td><td class="num">' + n0(s.fre) + '</td><td class="num">' + n1(s.fk) + '</td></tr>';
    }
    var body = rows.map(function (r) { return row(r.it.name, r.s, groupCls(r.it.group)); }).join('');
    var foot = (sd.A ? row(d.A.name + ' (all)', sd.A, 's1', true) : '') + (sd.B ? row(d.B.name + ' (all)', sd.B, 's2', true) : '');
    return '<div class="table-wrap"><table class="' + (forFile ? 'mini' : 'data') + ' style-t"><thead><tr><th>Text</th><th class="num">Words</th><th class="num">Sentences</th><th class="num">Words a sentence</th><th class="num">Letters a word</th><th class="num">Long words<small>7+ letters</small></th><th class="num">Different words<small>in each 100</small></th><th class="num">Content words</th><th class="num">Reading ease<small>Flesch</small></th><th class="num">Grade<small>Flesch–Kincaid</small></th></tr></thead><tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table></div>' +
      (many ? '<p class="small muted">Showing the first 40 texts; the report and the CSV file have them all.</p>' : '') +
      '<p class="small muted">Different words in each 100 is the standardised type–token ratio, the average over every block of 100 running words, so long and short texts can be compared; it needs at least 100 words. Content words are those outside the list of common little words (the, of, and, she…).</p>';
  }
  function readabilityTable(d, sd) {
    var cols = [];
    if (sd.A) cols.push([d.A.name, sd.A]);
    if (sd.B) cols.push([d.B.name, sd.B]);
    var lines = [['Flesch reading ease', 'fre', 0, 'Higher is easier; 60–70 is plain English'], ['Flesch–Kincaid grade', 'fk', 1, 'US school grade'], ['Gunning fog index', 'fog', 1, 'Years of schooling'], ['SMOG grade', 'smog', 1, 'Years of schooling'], ['Coleman–Liau index', 'cli', 1, 'From letters, not syllables'], ['Automated readability index', 'ari', 1, 'From letters, not syllables'],
      ['Syllables a word', 'syllablesPerWord', 2, ''], ['Words used once (hapax)', 'hapaxPct', -1, 'Share of different words'], ["Yule's K", 'yule', 0, 'Lower means a richer vocabulary'], ['Longest sentence (words)', 'sentMax', 0, '']];
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Measure</th>' + cols.map(function (c) { return '<th class="num">' + esc(c[0]) + '</th>'; }).join('') + '<th>What it means</th></tr></thead><tbody>' +
      lines.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td>' + cols.map(function (c) { var v = c[1][l[1]]; return '<td class="num">' + (l[2] === -1 ? pct(v) : l[2] === 0 ? n0(v) : l[2] === 2 ? n2(v) : n1(v)) + '</td>'; }).join('') + '<td class="small muted">' + esc(l[3]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function styleCard(d, forFile) {
    var sd = styleData(d), G = [];
    if (!sd.rows.length) return '';
    [['A', sd.A], ['B', sd.B]].forEach(function (x) {
      if (!x[1]) return;
      G.push({ label: d[x[0]].name + ': words a sentence', value: n1(x[1].sentMean), sub: plural(x[1].sentences, 'sentence', 'sentences') });
      G.push({ label: d[x[0]].name + ': reading ease', value: n0(x[1].fre), sub: cap(M.fleschBand(x[1].fre)) + ', grade ' + n1(x[1].fk) });
    });
    var hist = [];
    if (sd.A) hist.push({ name: d.A.name, values: sd.A.sentLens, cls: 's1' });
    if (sd.B) hist.push({ name: d.B.name, values: sd.B.sentLens, cls: 's2' });
    var bars = sd.rows.length >= 2 && sd.rows.length <= 30 ? '<h3>Reading ease of each text</h3><p class="small muted">Flesch reading ease: 90–100 very easy, 60–70 plain English, below 30 very difficult.</p>' +
      C.bars(sd.rows.map(function (r) { return { label: r.it.name, value: Math.max(0, r.s.fre), text: n0(r.s.fre), cls: groupCls(r.it.group) }; }), { max: 100 }) : '';
    return '<section class="card"><h2>Sentences, words and reading level</h2>' + plainBox(styleWords(d, sd)) + tiles(G) + styleTable(d, sd, forFile) +
      '<h3>How long the sentences are</h3><p class="small muted">Share of sentences of each length.</p>' + C.histogram(hist, { label: 'Sentence lengths' }) +
      (hist.length > 1 ? '<ul class="legend">' + hist.map(function (h) { return '<li><span class="swatch ' + h.cls + '"></span>' + esc(h.name) + '</li>'; }).join('') + '</ul>' : '') +
      bars + '<h3>Readability and vocabulary measures</h3>' + readabilityTable(d, sd) + '</section>';
  }

  // ---------- results: words ----------
  function wordData(d) {
    var c = effCorpus(d, d.words.corpus), list = groupItems(d, c);
    var wl = M.wordList(list.map(function (i) { return i.a; }), { n: d.words.n, stop: d.words.stop, minFreq: d.words.minFreq });
    var f = d.words.filter.trim().toLowerCase();
    var rows = f ? wl.rows.filter(function (r) { return r.item.indexOf(f) >= 0; }) : wl.rows;
    return { c: c, list: list, wl: wl, rows: rows };
  }
  function nWord(n) { return n === 1 ? 'word' : n === 2 ? 'two-word phrase' : 'three-word phrase'; }
  function wordWords(d, w) {
    var out = [], rows = w.wl.rows, name = corpusName(d, w.c), n = d.words.n;
    if (!rows.length) return ['No ' + nWord(n) + 's to count with these settings.'];
    var top = rows.slice(0, 5).map(function (r) { return r.item; });
    out.push('The most common ' + (d.words.stop && n === 1 ? 'content ' : '') + nWord(n) + 's in ' + name + ' are ' + listWords(top) + '. ' + cap(q(rows[0].item)) + ' comes ' + times(rows[0].freq) + ', ' + n1(rows[0].per1000) + ' in every 1,000 words.');
    if (w.list.length >= 3) {
      var wide = rows.filter(function (r) { return r.docs === w.list.length; }).slice(0, 4).map(function (r) { return r.item; });
      if (wide.length) out.push(cap(listWords(wide)) + (wide.length === 1 ? ' appears' : ' appear') + ' in every one of the ' + n0(w.list.length) + ' texts.');
      else out.push(cap(q(rows[0].item)) + ' appears in ' + n0(rows[0].docs) + ' of the ' + n0(w.list.length) + ' texts.');
    }
    if (n === 1 && !d.words.stop) {
      var all = M.wordList(w.list.map(function (i) { return i.a; }), { n: 1 }), half = 0, cum = 0;
      for (var i = 0; i < all.rows.length; i++) { cum += all.rows[i].freq; if (cum >= all.total / 2) { half = i + 1; break; } }
      if (half) out.push('Just ' + n0(half) + ' different words make up half of all ' + n0(all.total) + ' running words, as Zipf’s law predicts: a few words are used very often and most words rarely.');
    }
    var once = rows.filter(function (r) { return r.freq === 1; }).length;
    if (n === 1 && rows.length > 20) out.push(n0(once) + ' of the ' + n0(rows.length) + ' different words (' + pct(once / rows.length) + ') come only once.');
    return out;
  }
  function wordTable(d, w, limit) {
    var rows = w.rows.slice(0, limit), nt = w.list.length;
    return '<div class="table-wrap"><table class="mini"><thead><tr><th class="num">#</th><th>' + cap(nWord(d.words.n)) + '</th><th class="num">Times</th><th class="num">In every 1,000 words</th><th class="num">Texts</th></tr></thead><tbody>' +
      rows.map(function (r, i) { return '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(r.item) + '</td><td class="num">' + n0(r.freq) + '</td><td class="num">' + n2(r.per1000) + '</td><td class="num">' + n0(r.docs) + ' of ' + n0(nt) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function termData(d) {
    var c = effCorpus(d, d.words.corpus), list = groupItems(d, c);
    var terms = d.words.terms.split(/\n|,/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 60);
    return { list: list, rows: terms.length ? M.termCounts(list, terms) : [] };
  }
  function termWords(d, td) {
    var r = td.rows, n = td.list.length;
    if (!r.length) return [];
    var used = r.filter(function (x) { return x.docs > 0; });
    if (!used.length) return ['None of these terms appears in the texts.'];
    function inT(x) { return q(x.term) + ' (' + plural(x.docs, 'text', 'texts') + ')'; }
    var out = ['Of your terms, ' + q(used[0].term) + ' is the most widespread: it appears in ' + n0(used[0].docs) + ' of the ' + n0(n) + ' texts (' + pct(used[0].docs / n) + ')' + (used[1] ? ', then ' + inT(used[1]) : '') + (used[2] ? ' and ' + inT(used[2]) : '') + '.'];
    var none = r.filter(function (x) { return !x.docs; }).map(function (x) { return x.term; });
    var rare = used.filter(function (x) { return x.docs === 1; }).map(function (x) { return x.term; });
    if (rare.length) out.push(cap(listWords(rare, 4)) + (rare.length === 1 ? ' appears' : ' appear') + ' in only one text.');
    if (none.length) out.push(cap(listWords(none, 4)) + ' ' + (none.length === 1 ? 'does' : 'do') + ' not appear at all.');
    return out;
  }
  function termTable(td) {
    var n = td.list.length;
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Term</th><th class="num">Texts that use it</th><th class="num">Share of texts</th><th class="num">Times</th></tr></thead><tbody>' +
      td.rows.map(function (r) { return '<tr><td>' + esc(r.term) + '</td><td class="num">' + n0(r.docs) + ' of ' + n0(n) + '</td><td class="num"><span class="cov-bar"><span style="width:' + (n ? r.docs / n * 100 : 0).toFixed(0) + '%"></span></span>' + pct(n ? r.docs / n : 0) + '</td><td class="num">' + n0(r.hits) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }

  // ---------- results: concordance ----------
  function kwicData(d) {
    var c = effCorpus(d, d.kwic.corpus), list = groupItems(d, c);
    return { c: c, list: list, r: M.concordance(list, { q: d.kwic.q, width: d.kwic.width, sort: d.kwic.sort, withWord: d.kwic.withWord, span: d.kwic.span }) };
  }
  function topCounts(lines, key, n) {
    var f = {};
    lines.forEach(function (l) { if (l[key]) f[l[key]] = (f[l[key]] || 0) + 1; });
    return Object.keys(f).sort(function (a, b) { return f[b] - f[a] || (a < b ? -1 : 1); }).slice(0, n).map(function (k) { return [k, f[k]]; });
  }
  function kwicWords(d, k) {
    var r = k.r, out = [], term = d.kwic.q.trim();
    if (!term) return ['Type a word or phrase to see every place it is used. Use * for any ending, as in “walk*”.'];
    if (!r.total) return [q(term) + (d.kwic.withWord ? ' near ' + q(d.kwic.withWord) : '') + ' does not appear in ' + corpusName(d, k.c) + '.'];
    out.push(cap(q(term)) + (d.kwic.withWord ? ' near ' + q(d.kwic.withWord) : '') + ' comes ' + times(r.total) + ' in ' + corpusName(d, k.c) + ', ' + n2(r.total / Math.max(1, r.tokens) * 1000) + ' in every 1,000 words.');
    if (k.c === 'AB') {
      var gs = ['A', 'B'].map(function (g) {
        var pts = r.perText.filter(function (p) { return p.group === g; }), h = 0, t = 0;
        pts.forEach(function (p) { h += p.hits; t += p.tokens; });
        return { g: g, rate: t ? h / t * 1000 : 0, hits: h };
      });
      var hi = gs[0].rate >= gs[1].rate ? gs[0] : gs[1], lo = hi === gs[0] ? gs[1] : gs[0];
      if (lo.rate > 0 && hi.rate / lo.rate >= 1.5) out.push(d[hi.g].name + ' uses it ' + n1(hi.rate / lo.rate) + ' times as often as ' + d[lo.g].name + ' (' + n2(hi.rate) + ' against ' + n2(lo.rate) + ' in every 1,000 words).');
      else if (lo.rate === 0) out.push('Only ' + d[hi.g].name + ' uses it.');
      else out.push('Both groups use it about equally often.');
    }
    var used = r.perText.filter(function (p) { return p.hits; });
    if (r.perText.length >= 3) out.push('It appears in ' + n0(used.length) + ' of the ' + n0(r.perText.length) + ' texts' + (used.length ? '; most often in ' + used.slice().sort(function (a, b) { return b.per1000 - a.per1000; })[0].name : '') + '.');
    var R1 = topCounts(r.lines, 'R1', 3), L1 = topCounts(r.lines, 'L1', 3);
    if (R1.length && r.total >= 5) out.push('The words that most often come straight after it are ' + listWords(R1.map(function (x) { return x[0]; })) + (L1.length ? ', and straight before it ' + listWords(L1.map(function (x) { return x[0]; })) : '') + '.');
    return out;
  }
  function kwicLines(lines, limit, forFile) {
    lines = lines.slice(0, limit);
    if (forFile) return '<div class="table-wrap"><table class="kwic"><tbody>' + lines.map(function (l) { return '<tr><td class="kl">' + esc(l.left) + '</td><td class="kk">' + esc(l.key) + '</td><td class="kr">' + esc(l.right) + '</td><td class="small muted">' + esc(l.text) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return '<div class="kwic-list">' + lines.map(function (l) {
      return '<div class="kwic-line' + (l.group === 'B' ? ' g2' : '') + '"><span class="kl"><span>' + esc(l.left) + '</span></span><span class="kk">' + esc(l.key) + '</span><span class="kr">' + esc(l.right) + '</span><span class="kt" title="' + esc(l.text) + '">' + esc(l.text) + '</span></div>';
    }).join('') + '</div>';
  }

  // ---------- results: collocates ----------
  var MEASURES = { dice: ['logDice', 'Balances how often and how exclusively the words go together. Good for most uses.'], mi: ['MI score', 'Mutual information: favours rare, exclusive partners.'], t: ['t-score', 'Favours frequent partners: how sure we are they go together.'], ll: ['Log-likelihood', 'How unlikely the pairing is by chance (above 3.84 is significant at p < 0.05).'] };
  function colData(d) {
    var c = effCorpus(d, d.col.corpus), list = groupItems(d, c);
    var r = M.collocates(list, { q: d.col.q, L: d.col.L, R: d.col.R, minO: d.col.minO, stop: d.col.stop });
    var m = d.col.measure;
    r.rows.sort(function (x, y) { return y[m] - x[m] || y.O - x.O; });
    if (m === 'mi') r.rows = r.rows.filter(function (x) { return x.mi > 0; });
    return { c: c, r: r, list: list };
  }
  function colWords(d, k) {
    var r = k.r, node = d.col.q.trim(), out = [];
    if (!node) return ['Type one word to see the words that keep it company.'];
    if (/\s/.test(node)) return ['Collocates work with a single word. Use * for any ending, as in “grind*”.'];
    if (!d.col.L && !d.col.R) return ['Choose at least one word before or after.'];
    if (!r.fn) return [q(node) + ' does not appear in ' + corpusName(d, k.c) + '.'];
    if (!r.rows.length) return [cap(q(node)) + ' comes ' + times(r.fn) + ', but no word comes near it at least ' + times(d.col.minO) + '. Lower the “At least together” setting or widen the window.'];
    var top = r.rows.slice(0, 6).map(function (x) { return x.item; });
    out.push('In ' + corpusName(d, k.c) + ', ' + q(node) + ' (' + times(r.fn) + ') keeps company most with ' + listWords(top) + ', ranked by ' + MEASURES[d.col.measure][0] + '.');
    var byT = r.rows.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 3).map(function (x) { return x.item; });
    var byMI = r.rows.filter(function (x) { return x.mi > 0; }).sort(function (a, b) { return b.mi - a.mi; }).slice(0, 3).map(function (x) { return x.item; });
    if (d.col.measure !== 't' && byT.length) out.push('The most frequent, dependable partners (t-score) are ' + listWords(byT) + '.');
    if (d.col.measure !== 'mi' && byMI.length) out.push('The most exclusive partners (MI score) are ' + listWords(byMI) + '; these are rarer words that, when they appear, are usually near ' + q(node) + '.');
    var after = r.rows.slice(0, 8).filter(function (x) { return x.leftShare <= 0.2; }).map(function (x) { return x.item; }).slice(0, 3);
    var before = r.rows.slice(0, 8).filter(function (x) { return x.leftShare >= 0.8; }).map(function (x) { return x.item; }).slice(0, 3);
    if (before.length) out.push(cap(listWords(before)) + ' usually ' + (before.length === 1 ? 'comes' : 'come') + ' before it' + (after.length ? ', and ' + listWords(after) + ' after it' : '') + '.');
    else if (after.length) out.push(cap(listWords(after)) + ' usually ' + (after.length === 1 ? 'comes' : 'come') + ' after it.');
    return out;
  }
  function colTable(d, k, limit, withLinks) {
    var m = d.col.measure;
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Word</th><th class="num">Together</th><th class="num">Expected by chance</th><th class="num">Word’s total</th><th class="num">logDice</th><th class="num">MI</th><th class="num">t-score</th><th class="num">Log-likelihood</th><th>Usually</th></tr></thead><tbody>' +
      k.r.rows.slice(0, limit).map(function (x) {
        var side = x.leftShare >= 0.7 ? 'before' : x.leftShare <= 0.3 ? 'after' : 'either side';
        return '<tr><td>' + (withLinks ? '<button type="button" class="link-btn" data-act="kwic-with" data-w="' + esc(x.item) + '" title="Read these lines">' + esc(x.item) + '</button>' : esc(x.item)) + '</td><td class="num">' + n0(x.O) + '</td><td class="num">' + n2(x.E) + '</td><td class="num">' + n0(x.fc) + '</td>' +
          ['dice', 'mi', 't', 'll'].map(function (k2) { return '<td class="num">' + (k2 === m ? '<strong>' + n2(x[k2]) + '</strong>' : n2(x[k2])) + '</td>'; }).join('') + '<td>' + side + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---------- results: keywords ----------
  function keyData(d) {
    var ta, tb, la, lb;
    if (d.keys.mode === 'text' || !hasA(d) || !hasB(d)) {
      var all = allItems(d);
      if (all.length < 2) return { error: 'Keywords need two groups of texts, or at least two texts so that one can be compared with the rest.' };
      var target = all.filter(function (x) { return x.t.id === d.keys.text; })[0] || all[0];
      la = target.t.name; lb = 'the other texts';
      ta = [target]; tb = all.filter(function (x) { return x !== target; });
    } else { la = d.A.name; lb = d.B.name; ta = groupItems(d, 'A'); tb = groupItems(d, 'B'); }
    var A = mergeFreq(ta), B = mergeFreq(tb), caps = Object.create(null), mid = Object.create(null);
    [A, B].forEach(function (x) { for (var k in x.caps) caps[k] = (caps[k] || 0) + x.caps[k]; for (var m in x.mid) mid[m] = (mid[m] || 0) + x.mid[m]; });
    var r = M.keyness(A.f, A.n, B.f, B.n, { minFreq: d.keys.minFreq, p: d.keys.p, caps: d.opt.lower ? caps : null, mid: mid });
    if (!d.keys.names) { r.A = r.A.filter(function (x) { return !x.name; }); r.B = r.B.filter(function (x) { return !x.name; }); }
    return { r: r, la: la, lb: lb, na: A.n, nb: B.n };
  }
  function keyWords(d, k) {
    if (k.error) return [k.error];
    var r = k.r, out = [], p = d.keys.p;
    var pText = 'p < ' + String(p);
    if (!r.A.length && !r.B.length) return ['No word is used significantly more in either set at ' + pText + '. Try a looser level, or add more text: small texts give few keywords.'];
    function plainList(rows) { return rows.filter(function (x) { return !x.name; }).slice(0, 6).map(function (x) { return x.item; }); }
    var a = plainList(r.A), b = plainList(r.B);
    if (a.length) out.push('Compared with ' + k.lb + ', ' + k.la + ' uses ' + listWords(a) + ' much more often.');
    if (b.length) out.push(cap(k.lb) + ' use' + (k.lb === 'the other texts' ? '' : 's') + ' ' + listWords(b) + ' more.');
    out.push(n0(r.A.length) + ' words stand out in ' + k.la + ' and ' + n0(r.B.length) + ' in ' + k.lb + ' (log-likelihood, ' + pText + ', of ' + n0(r.tested) + ' words tested).');
    var names = r.A.concat(r.B).filter(function (x) { return x.name; }).slice(0, 4).map(function (x) { return cap(x.item); });
    if (names.length && d.keys.names) out.push('Some keywords are names, such as ' + listPlain(names) + '; they show what each text is about rather than how it is written. Untick “Include names” to leave them out.');
    var fn = r.A.concat(r.B).filter(function (x) { return M.isStop(x.item) && !x.name; }).slice(0, 4).map(function (x) { return x.item; });
    if (fn.length) out.push('Little words such as ' + listWords(fn) + ' are among the keywords too. Differences in these everyday words are often the clearest sign of a writer’s style.');
    return out;
  }
  function keyTable(k, rows, limit, label) {
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Word</th><th class="num">' + esc(k.la) + '<small>times</small></th><th class="num">per 1,000</th><th class="num">' + esc(cap(k.lb)) + '<small>times</small></th><th class="num">per 1,000</th><th class="num">Log-likelihood</th><th class="num">Log ratio</th></tr></thead><tbody>' +
      (rows.length ? rows.slice(0, limit).map(function (x) {
        return '<tr><td>' + esc(x.item) + (x.name ? '<span class="tag">name</span>' : '') + '</td><td class="num">' + n0(x.a) + '</td><td class="num">' + n2(x.pa) + '</td><td class="num">' + n0(x.b) + '</td><td class="num">' + n2(x.pb) + '</td><td class="num">' + n2(x.ll) + ' ' + stars(x.p) + '</td><td class="num">' + (x.lr > 0 ? '+' : '') + n2(x.lr) + '</td></tr>';
      }).join('') : '<tr><td colspan="7" class="muted">' + esc(label) + '</td></tr>') + '</tbody></table></div>';
  }

  // ---------- results: similarity ----------
  function heat(names, M2, kind) {
    // kind 'delta': lower = closer; 'cos': higher = closer
    var vals = [];
    M2.forEach(function (r, i) { r.forEach(function (v, j) { if (i !== j && isFinite(v)) vals.push(v); }); });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    function shade(v) {
      if (!isFinite(v)) return '';
      var t = hi > lo ? (v - lo) / (hi - lo) : 0.5;
      if (kind === 'delta') t = 1 - t;
      return 'background: color-mix(in srgb, var(--brand) ' + Math.round(8 + t * 62) + '%, var(--surface));' + (t > 0.62 ? 'color: var(--on-brand);' : '');
    }
    return '<div class="table-wrap"><table class="heat"><thead><tr><th></th>' + names.map(function (n) { return '<th title="' + esc(n.name) + '"><span class="swatch ' + groupCls(n.group) + '"></span>' + esc(n.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      M2.map(function (r, i) {
        return '<tr><th title="' + esc(names[i].name) + '"><span class="swatch ' + groupCls(names[i].group) + '"></span>' + esc(names[i].name) + '</th>' + r.map(function (v, j) { return i === j ? '<td class="hc muted">·</td>' : '<td class="hc" style="' + shade(v) + '">' + n2(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function nearest(M2, i, lowIsClose) {
    var best = -1, bv = lowIsClose ? Infinity : -Infinity;
    M2[i].forEach(function (v, j) { if (j === i || !isFinite(v)) return; if (lowIsClose ? v < bv : v > bv) { bv = v; best = j; } });
    return best;
  }
  function simData(d) {
    var all = allItems(d).filter(function (x) { return x.a.words.length > 0; });
    var out = { all: all };
    if (all.length >= 3) out.delta = M.burrowsDelta(all.map(function (x) { return x.a; }), d.sim.top);
    if (all.length >= 2) out.cos = M.cosineMatrix(all.map(function (x) { return x.a; }));
    var model = all.filter(function (x) { return x.t.id === d.sim.model; })[0];
    if (model) {
      out.model = model;
      out.others = all.filter(function (x) { return x !== model; });
      out.cov = M.modelCoverage(model.a, out.others.map(function (x) { return x.a; }), 25);
    }
    return out;
  }
  function groupingSentence(d, s, Mx, lowIsClose, what) {
    if (d.A.texts.length < 2 || d.B.texts.length < 2) return '';
    var same = 0;
    s.all.forEach(function (x, i) { var j = nearest(Mx, i, lowIsClose); if (j >= 0 && s.all[j].group === x.group) same++; });
    if (same === s.all.length) return 'By ' + what + ', every text is closest to another text from its own group, so the two groups really do differ.';
    if (same >= s.all.length * 0.7) return 'By ' + what + ', most texts (' + n0(same) + ' of ' + n0(s.all.length) + ') are closest to a text from their own group.';
    return 'By ' + what + ', only ' + n0(same) + ' of ' + n0(s.all.length) + ' texts are closest to a text from their own group, so the groups do not separate clearly.';
  }
  function simWords(d, s) {
    var out = [];
    if (s.cov) {
      var rows = s.cov.rows.map(function (r, i) { return { r: r, it: s.others[i] }; }).sort(function (a, b) { return b.r.share - a.r.share; });
      if (rows.length && rows[0].r.share === 0) out.push('None of the other texts uses the key terms of ' + s.model.t.name + '.');
      else if (rows.length) {
        out.push('Against the ' + s.cov.terms.length + ' key terms of ' + s.model.t.name + ', ' + rows[0].it.name + ' covers the most (' + pct(rows[0].r.share) + ') and ' + rows[rows.length - 1].it.name + ' the fewest (' + pct(rows[rows.length - 1].r.share) + ').');
        var off = rows.filter(function (x) { return x.r.cos < 0.3; }).map(function (x) { return x.it.name; });
        if (off.length) out.push(listPlain(off) + (off.length === 1 ? ' shares' : ' share') + ' little vocabulary with ' + s.model.t.name + ' and may be off the topic.');
        out.push('Coverage counts shared words, not quality: a good answer in different words scores lower, so read the low scorers before marking them down.');
      }
    }
    if (s.delta) {
      var pairs = [];
      s.all.forEach(function (x, i) { var j = nearest(s.delta.matrix, i, true); if (j > i || nearest(s.delta.matrix, j, true) !== i) pairs.push(x.t.name + ' is closest in style to ' + s.all[j].t.name); });
      var g = groupingSentence(d, s, s.delta.matrix, true, 'style');
      if (g) out.push(g);
      if (s.all.length <= 6) out.push(pairs.slice(0, 4).join('; ') + '.');
    }
    if (s.cos && !s.cov) {
      var best = { v: -1 };
      s.cos.forEach(function (r, i) { r.forEach(function (v, j) { if (j > i && v > best.v) best = { v: v, i: i, j: j }; }); });
      if (best.v >= 0) out.push('By content, the two most alike texts are ' + s.all[best.i].t.name + ' and ' + s.all[best.j].t.name + ' (similarity ' + n2(best.v) + ' on a scale of 0 to 1).');
      var gc = groupingSentence(d, s, s.cos, false, 'content');
      if (gc && s.all.length >= 3) out.push(gc);
    }
    return out;
  }
  function covTable(s) {
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Text</th><th class="num">Key terms used</th><th class="num">Similarity<small>0 to 1</small></th><th class="num">Words</th><th>Key terms missing</th></tr></thead><tbody>' +
      s.cov.rows.map(function (r, i) { return { r: r, it: s.others[i] }; }).sort(function (a, b) { return b.r.share - a.r.share; }).map(function (x) {
        return '<tr><td><span class="swatch ' + groupCls(x.it.group) + '"></span>' + esc(x.it.name) + '</td><td class="num"><span class="cov-bar"><span style="width:' + (x.r.share * 100).toFixed(0) + '%"></span></span>' + pct(x.r.share) + '</td><td class="num">' + n2(x.r.cos) + '</td><td class="num">' + n0(x.r.tokens) + '</td><td class="small">' + esc(x.r.missing.slice(0, 10).join(', ')) + (x.r.missing.length > 10 ? '…' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function nearestList(s, Mx, lowIsClose) {
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Text</th><th>Closest text</th><th class="num">Score</th></tr></thead><tbody>' + s.all.map(function (x, i) {
      var j = nearest(Mx, i, lowIsClose); return '<tr><td><span class="swatch ' + groupCls(x.group) + '"></span>' + esc(x.t.name) + '</td><td>' + (j >= 0 ? '<span class="swatch ' + groupCls(s.all[j].group) + '"></span>' + esc(s.all[j].t.name) : '–') + '</td><td class="num">' + (j >= 0 ? n2(Mx[i][j]) : '–') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  // ---------- screens ----------
  var current = { d: null, step: null };
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (parts[0] === 's' && parts[1]) {
      var d = find(parts[1]);
      if (!d) { go('#/'); return; }
      var step = STEPS.some(function (s) { return s[0] === parts[2]; }) ? parts[2] : 'texts';
      renderItem(d, step);
    } else if (parts[0] === 'about') renderAbout();
    else renderHome();
  }
  function headline(d) {
    var nt = d.A.texts.length + d.B.texts.length, words = 0;
    d.A.texts.concat(d.B.texts).forEach(function (t) { words += an(d, t).words.length; });
    return plural(nt, 'text', 'texts') + ' · ' + plural(words, 'word', 'words');
  }
  function renderHome() {
    current.d = null;
    document.title = 'JB Corpus';
    var list = items.slice().sort(function (a, b) { return a.updated < b.updated ? 1 : -1; }), html = [];
    html.push('<section class="hero"><h1>Read thousands of words at once, and see what a writer really does.</h1>' +
      '<p>Count words and phrases, read every use of a word in context, find the words that keep each other company, compare two sets of texts to find their keywords, measure sentence length and reading level, and see which texts are alike in style. For literature, essays, speeches, adverts and reviews.</p>' +
      '<div class="hero-actions"><button type="button" class="primary" data-act="new" data-t="custom">New corpus study</button>' +
      '<button type="button" class="secondary" data-act="import">Open a study file</button></div></section>');
    html.push('<section class="install-banner" id="install-banner" hidden><div><strong>Install JB Corpus</strong><p>Add it to your home screen. It works without internet, in class too.</p></div><button type="button" class="primary" id="install-main">Install app</button></section>');
    if (list.length) {
      html.push('<h2 class="section-title">Your studies</h2><ul class="decision-list">');
      list.forEach(function (d) {
        html.push('<li class="decision-card"><a href="#/s/' + esc(d.id) + '/texts"><strong>' + esc(d.title) + '</strong><span class="muted small">' + esc(d.A.name + (hasB(d) ? ' and ' + d.B.name : '')) + ' · ' + esc(dateText(d.updated)) + '</span>' +
          '<span class="small res-line">' + esc(headline(d)) + '</span></a><button type="button" class="icon-btn" data-act="delete" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '" title="Delete">✕</button></li>');
      });
      html.push('</ul>');
    }
    html.push('<h2 class="section-title">Start from a real-life example</h2><ul class="template-grid">');
    D.TEMPLATES.forEach(function (t) {
      html.push('<li><button type="button" class="template" data-act="new" data-t="' + t.id + '"><span class="t-mark" aria-hidden="true">' + esc(t.mark) + '</span><strong>' + esc(t.title) + '</strong><span class="muted small">' + esc(t.blurb) + '</span></button></li>');
    });
    html.push('</ul><p class="footnote">Your texts are kept on this device only. Nothing is sent anywhere. The novels and speeches are in the public domain; the essays, job adverts and reviews are invented samples. <a href="#/about">How JB Corpus works</a></p>');
    main.innerHTML = html.join('');
    refreshInstall();
  }
  function renderAbout() {
    current.d = null;
    document.title = 'How it works · JB Corpus';
    main.innerHTML = '<article class="prose"><p><a href="#/" class="back">← All studies</a></p><h1>How JB Corpus works</h1>' +
      '<h2>Words and sentences</h2><p>A word is a run of letters, with apostrophes and hyphens inside it kept (“don’t”, “self-discipline”) and short abbreviations such as “B.Tech” kept whole. Numbers are left out unless you choose to count them. Capitals are treated as the same word unless you turn that off. A sentence ends at a full stop, question mark or exclamation mark followed by a space, or at a blank line; common abbreviations (Mr., Dr., St., e.g.) and initials do not end a sentence.</p>' +
      '<h2>Reading level</h2><p>Syllables are counted by a standard rule of thumb for English spelling. Flesch reading ease = 206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ words); Flesch–Kincaid grade = 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59; Gunning fog = 0.4 × (words ÷ sentences + 100 × words of three or more syllables ÷ words); SMOG = 1.043 × √(words of three or more syllables × 30 ÷ sentences) + 3.1291; Coleman–Liau = 0.0588 × letters per 100 words − 0.296 × sentences per 100 words − 15.8; automated readability index = 4.71 × letters per word + 0.5 × words per sentence − 21.43. These formulas were made for modern English prose, so treat them as a guide for older texts and for poetry.</p>' +
      '<h2>Vocabulary</h2><p>The type–token ratio is different words ÷ running words. It falls as a text gets longer, so JB Corpus also gives the standardised ratio: the average over every block of 100 running words. Hapax legomena are words used only once. Yule’s K = 10,000 × (Σ m² Vm − N) ÷ N², where Vm is the number of words used m times; it hardly depends on text length, and lower means a richer vocabulary. Content words are all words outside a list of about 250 common function words.</p>' +
      '<h2>Concordance</h2><p>Every use of the word or phrase is shown with the words around it (keyword in context). Lines can be sorted by the word just before or after, which brings out patterns. * stands for any letters and ? for one letter. The plot shows where in each text the word comes.</p>' +
      '<h2>Collocates</h2><p>For each word within the window around the search word, JB Corpus counts how often the two come together (O) and how often they would by chance (E = frequency of the search word × frequency of the other word × window size ÷ words in the corpus). MI = log₂(O ÷ E); t-score = (O − E) ÷ √O; logDice = 14 + log₂(2O ÷ (f₁ + f₂)), from Rychlý (2008); log-likelihood from the 2 × 2 table of together and apart.</p>' +
      '<h2>Keywords</h2><p>Each word’s frequency in one set of texts is compared with another. The log-likelihood G² = 2 Σ O ln(O ÷ E), as used by Rayson and Garside (2000), tests whether the difference could be chance: above 3.84 is significant at p &lt; 0.05, 6.63 at p &lt; 0.01, 10.83 at p &lt; 0.001 and 15.13 at p &lt; 0.0001. The log ratio (Hardie 2014) is log₂ of the ratio of the two relative frequencies, so +1 means twice as common; a zero is replaced by 0.5. A word is marked as a name when it nearly always has a capital letter in mid-sentence.</p>' +
      '<h2>Similarity</h2><p>Style: Burrows’ Delta, used in authorship studies. The relative frequencies of the most common words in all the texts are turned into z-scores, and the distance between two texts is the mean absolute difference of their z-scores. Smaller means closer in style. Content: cosine similarity of the counts of content words, from 0 (nothing shared) to 1 (the same mix). Model answer: the key terms are the content words used at least twice in the chosen text (up to 25); JB Corpus shows what share of them each other text uses.</p>' +
      '<h2>Example texts</h2><p>The novels are from Project Gutenberg (Pride and Prejudice, Persuasion, Great Expectations and Oliver Twist; opening chapters only, to keep the app small) and are in the public domain. The inaugural addresses are from the C-SPAN corpus as distributed with the Natural Language Toolkit; they are works of the United States government and in the public domain. The student essays, model answer, job adverts and customer reviews were written for JB Corpus and do not describe real people, companies or products.</p>' +
      '<p class="muted">JB Corpus counts words; it does not understand them. Read the lines behind any number before you draw a conclusion.</p></article>';
  }
  function itemHeader(d, step) {
    var tabs = STEPS.map(function (s, i) {
      return '<a href="#/s/' + esc(d.id) + '/' + s[0] + '" class="tab' + (s[0] === step ? ' active' : '') + '"' + (s[0] === step ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span>' + s[1] + '</a>';
    }).join('');
    return '<div class="dhead"><a href="#/" class="back">← All studies</a>' +
      '<div class="title-row"><input class="title-input" data-path="title" data-kind="str" data-redraw="none" value="' + esc(d.title) + '" aria-label="Study name" maxlength="120">' +
      '<details class="menu"><summary aria-label="More actions">⋯</summary><div class="menu-list">' +
      '<button type="button" data-act="export">Save as a file</button><button type="button" data-act="csv">Download the tables (CSV)</button>' +
      '<button type="button" data-act="duplicate">Make a copy</button><button type="button" data-act="delete" data-id="' + esc(d.id) + '">Delete</button></div></details></div>' +
      '<nav class="tabs" aria-label="Steps">' + tabs + '</nav></div>' +
      (d.example && !d.hideExample ? '<div class="example-banner" role="note"><p>This is a ready-made example. Change the texts or add your own.</p><div><button type="button" class="link-btn" data-act="hide-example">Hide this</button></div></div>' : '');
  }
  function stepNav(d, step) {
    var i = STEPS.findIndex(function (s) { return s[0] === step; }), prev = STEPS[i - 1], next = STEPS[i + 1];
    return '<div class="step-nav">' + (prev ? '<a class="secondary btn" href="#/s/' + esc(d.id) + '/' + prev[0] + '">← ' + prev[1] + '</a>' : '<span></span>') +
      (next ? '<a class="primary btn" href="#/s/' + esc(d.id) + '/' + next[0] + '">' + next[1] + ' →</a>' : '<span></span>') + '</div>';
  }
  function renderItem(d, step) {
    current.d = d; current.step = step;
    document.title = d.title + ' · JB Corpus';
    main.innerHTML = itemHeader(d, step) + '<div id="step" class="step"></div>' + stepNav(d, step);
    renderStep();
    var act = main.querySelector('.tab.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  var STEP_FN = {}, RES_FN = {};
  function renderStep() {
    var el = document.getElementById('step');
    if (!el || !current.d) return;
    var y = window.scrollY;
    el.innerHTML = STEP_FN[current.step](current.d);
    window.scrollTo(0, y);
  }
  function refreshResults() {
    var el = document.getElementById('res');
    if (!el || !current.d) { renderStep(); return; }
    if (RES_FN[current.step]) el.innerHTML = RES_FN[current.step](current.d);
    else renderStep();
  }

  // Texts
  var splitMode = 'one';
  function groupCard(d, g) {
    var G = d[g], words = 0;
    G.texts.forEach(function (t) { words += an(d, t).words.length; });
    var rows = G.texts.map(function (t, i) {
      return '<li class="text-row"><div class="text-top"><input class="name-in" data-path="' + g + '.texts.' + i + '.name" data-kind="str" data-redraw="none" value="' + esc(t.name) + '" aria-label="Name of text ' + (i + 1) + '" maxlength="120">' +
        '<span class="wc">' + plural(an(d, t).words.length, 'word', 'words') + '</span>' +
        (hasA(d) || g === 'A' ? '<button type="button" class="icon-btn" data-act="move-text" data-g="' + g + '" data-i="' + i + '" title="Move to ' + esc(d[g === 'A' ? 'B' : 'A'].name) + '" aria-label="Move ' + esc(t.name) + ' to ' + esc(d[g === 'A' ? 'B' : 'A'].name) + '">⇄</button>' : '') +
        '<button type="button" class="icon-btn" data-act="del-text" data-g="' + g + '" data-i="' + i + '" title="Remove" aria-label="Remove ' + esc(t.name) + '">✕</button></div>' +
        '<details' + (t.text ? '' : ' open') + '><summary>Read or edit</summary><textarea data-path="' + g + '.texts.' + i + '.text" data-kind="body" aria-label="Text of ' + esc(t.name) + '" placeholder="Paste the text here">' + esc(t.text) + '</textarea></details></li>';
    }).join('');
    return '<section class="card corpus-card ' + groupCls(g) + '"><h2><span class="group-dot"></span>Group ' + g + '</h2>' +
      '<label class="field"><span>Name of this group</span><input class="name-in" data-path="' + g + '.name" data-kind="str" data-redraw="none" value="' + esc(G.name) + '" maxlength="80"></label>' +
      '<p class="muted small">' + plural(G.texts.length, 'text', 'texts') + ' · ' + plural(words, 'word', 'words') + '</p>' +
      (rows ? '<ul class="text-list">' + rows + '</ul>' : '<p class="muted">' + (g === 'B' ? 'Optional. Add texts here to compare two groups, for example two authors, or good and bad reviews.' : 'No texts yet.') + '</p>') +
      '<div class="add-row"><button type="button" class="secondary small-btn" data-act="add-text" data-g="' + g + '">Paste a text</button><button type="button" class="secondary small-btn" data-act="open-txt" data-g="' + g + '">Open .txt files</button></div></section>';
  }
  STEP_FN.texts = function (d) {
    var total = 0;
    allItems(d).forEach(function (it) { total += it.a.words.length; });
    var words = [];
    if (!hasA(d) && !hasB(d)) words.push('Add one or more texts to group A to start. Put texts in group B as well to compare two groups.');
    else {
      words.push(d.A.name + ': ' + plural(d.A.texts.length, 'text', 'texts') + (hasB(d) ? '; ' + d.B.name + ': ' + plural(d.B.texts.length, 'text', 'texts') : '') + '; ' + plural(total, 'word', 'words') + ' in all.');
      if (!hasB(d)) words.push('Keywords will compare one text with the others. Add texts to group B to compare two groups instead.');
      if (total > 0 && total < 2000) words.push('This is a small corpus. Counts and readability work at any size, but keywords and collocations become more reliable with a few thousand words or more.');
    }
    return (d.guide ? '<div class="guide"><p class="eyebrow">About this example</p><p>' + esc(d.guide) + '</p></div>' : '') + plainBox(words) + groupCard(d, 'A') + groupCard(d, 'B') +
      '<section class="card"><h2>Opening files</h2><label class="field wide"><span>When opening a .txt file</span>' +
      '<select id="split-mode" aria-label="How to split a file"><option value="one"' + (splitMode === 'one' ? ' selected' : '') + '>Each file is one text</option><option value="heading"' + (splitMode === 'heading' ? ' selected' : '') + '>Start a new text at each line beginning ###</option><option value="blank"' + (splitMode === 'blank' ? ' selected' : '') + '>Each paragraph is a text (for reviews, answers, posts)</option></select></label>' +
      '<p class="small muted">Plain text files (.txt) in UTF-8. You can select several files at once. To use a Word or PDF file, copy its text and paste it.</p>' +
      '<h3>Counting</h3><div class="toggles">' + check('opt.lower', d.opt.lower, 'Treat capitals as the same word', 'step') + check('opt.numbers', d.opt.numbers, 'Count numbers as words', 'step') + '</div></section>';
  };

  // Style
  STEP_FN.style = function (d) { return needTexts(d) || styleCard(d, false); };

  // Words
  STEP_FN.words = function (d) {
    if (needTexts(d)) return needTexts(d);
    return '<section class="card"><h2>Word list</h2><div class="controls">' + corpusSeg(d, 'words.corpus', d.words.corpus, 'step') +
      '<div class="field"><span>Count</span>' + seg('words.n', d.words.n, [[1, 'Words'], [2, 'Two-word phrases'], [3, 'Three-word phrases']], 'res') + '</div></div>' +
      '<div class="controls"><label class="field grow"><span>Find in the list</span><input type="search" data-path="words.filter" data-kind="str" data-live="1" data-redraw="res" value="' + esc(d.words.filter) + '" placeholder="Part of a word"></label>' +
      '<label class="field"><span>Show</span>' + selectEl('words.show', d.words.show, [[25, 'Top 25'], [50, 'Top 50'], [100, 'Top 100'], [250, 'Top 250']], 'res', 'How many to show') + '</label></div>' +
      check('words.stop', d.words.stop, 'Leave out common little words (the, of, and…)', 'res') +
      '<div id="res">' + RES_FN.words(d) + '</div></section>' +
      '<section class="card"><h2>Count your own list</h2><p class="small muted">One word or phrase on each line, for example skills, themes or product features. * stands for any ending (“manag*” finds manage, manager, management).</p>' +
      '<textarea class="terms" data-path="words.terms" data-kind="str" data-redraw="terms" aria-label="Your list of words">' + esc(d.words.terms) + '</textarea>' +
      '<div class="btn-row"><button type="button" class="secondary small-btn" data-act="count-terms">Count</button></div><div id="terms-res">' + termsBlock(d) + '</div></section>';
  };
  RES_FN.words = function (d) {
    var w = wordData(d);
    return plainBox(wordWords(d, w)) + (w.rows.length ? C.bars(w.rows.slice(0, 15).map(function (r) { return { label: r.item, value: r.freq, text: n0(r.freq), cls: d.words.corpus === 'B' && hasB(d) && hasA(d) ? 's2' : 's1' }; })) : '') +
      (w.rows.length ? wordTable(d, w, d.words.show) + '<p class="small muted">' + n0(w.rows.length) + ' different ' + nWord(d.words.n) + 's' + (d.words.filter ? ' match' : '') + ' in ' + plural(w.wl.total, 'word', 'words') + ' of text.</p><div class="btn-row"><button type="button" class="secondary small-btn" data-act="csv-words">Download the full list (CSV)</button></div>' : '<p class="muted">Nothing found.</p>');
  };
  function termsBlock(d) {
    var td = termData(d);
    if (!td.rows.length) return '';
    return plainBox(termWords(d, td)) + termTable(td);
  }

  // Concordance
  STEP_FN.kwic = function (d) {
    if (needTexts(d)) return needTexts(d);
    return '<section class="card"><h2>Concordance</h2><p class="small muted">Every use of a word or phrase, with the words around it. * stands for any letters.</p>' +
      '<form class="search-row" data-form="kwic"><input type="search" data-path="kwic.q" data-kind="str" data-redraw="none" value="' + esc(d.kwic.q) + '" placeholder="Word or phrase" aria-label="Word or phrase to find" enterkeyhint="search"><button type="submit" class="primary">Find</button></form>' +
      '<div class="controls mt">' + corpusSeg(d, 'kwic.corpus', d.kwic.corpus, 'res') +
      '<label class="field"><span>Sort lines by</span>' + selectEl('kwic.sort', d.kwic.sort, [['text', 'Order in the texts'], ['L1', 'Word just before'], ['L2', 'Two words before'], ['R1', 'Word just after'], ['R2', 'Two words after']], 'res') + '</label>' +
      '<label class="field"><span>Words each side</span>' + selectEl('kwic.width', d.kwic.width, [[3, '3'], [4, '4'], [6, '6'], [8, '8'], [10, '10'], [12, '12']], 'res') + '</label></div>' +
      '<div class="controls"><label class="field grow"><span>Only lines with this word near it <small>(optional)</small></span><input type="search" data-path="kwic.withWord" data-kind="str" data-redraw="res" value="' + esc(d.kwic.withWord) + '" placeholder="For example: very"></label>' +
      '<label class="field"><span>Within</span>' + selectEl('kwic.span', d.kwic.span, [[1, '1 word'], [2, '2 words'], [3, '3 words'], [4, '4 words'], [5, '5 words'], [6, '6 words'], [8, '8 words'], [10, '10 words']], 'res') + '</label></div>' +
      '<div id="res">' + RES_FN.kwic(d) + '</div></section>';
  };
  RES_FN.kwic = function (d) {
    var k = kwicData(d), r = k.r;
    var html = plainBox(kwicWords(d, k));
    if (!r.total) return html;
    html += '<h3>Where it comes in each text</h3>' + dispRows(r.perText.slice(0, 40)) + (r.perText.length > 40 ? '<p class="small muted">Showing the first 40 texts.</p>' : '');
    var L1 = topCounts(r.lines, 'L1', 6), R1 = topCounts(r.lines, 'R1', 6);
    html += '<div class="mini-lists"><div><p class="lbl">Most common word before</p><ol>' + L1.map(function (x) { return '<li>' + esc(x[0]) + ' <span class="muted small">(' + x[1] + ')</span></li>'; }).join('') + '</ol></div><div><p class="lbl">Most common word after</p><ol>' + R1.map(function (x) { return '<li>' + esc(x[0]) + ' <span class="muted small">(' + x[1] + ')</span></li>'; }).join('') + '</ol></div></div>';
    html += '<h3>' + plural(r.total, 'line', 'lines') + '</h3>' + kwicLines(r.lines, KWIC_SHOW) + (r.total > KWIC_SHOW ? '<p class="small muted">Showing the first ' + KWIC_SHOW + '. The CSV file has every line.</p>' : '') +
      '<div class="btn-row"><button type="button" class="secondary small-btn" data-act="csv-kwic">Download the lines (CSV)</button></div>';
    return html;
  };

  // Collocates
  STEP_FN.col = function (d) {
    if (needTexts(d)) return needTexts(d);
    return '<section class="card"><h2>Collocates</h2><p class="small muted">The words that keep a word company, and how much more often than chance.</p>' +
      '<form class="search-row" data-form="col"><input type="search" data-path="col.q" data-kind="str" data-redraw="none" value="' + esc(d.col.q) + '" placeholder="One word" aria-label="Word to study" enterkeyhint="search"><button type="submit" class="primary">Find</button></form>' +
      '<div class="controls mt">' + corpusSeg(d, 'col.corpus', d.col.corpus, 'res') +
      '<label class="field"><span>Words before</span>' + selectEl('col.L', d.col.L, [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8']], 'res') + '</label>' +
      '<label class="field"><span>Words after</span>' + selectEl('col.R', d.col.R, [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8']], 'res') + '</label>' +
      '<label class="field"><span>At least together</span>' + selectEl('col.minO', d.col.minO, [[1, 'Once'], [2, 'Twice'], [3, '3 times'], [5, '5 times'], [10, '10 times']], 'res') + '</label></div>' +
      '<div class="field"><span>Rank by</span>' + seg('col.measure', d.col.measure, [['dice', 'logDice'], ['mi', 'MI'], ['t', 't-score'], ['ll', 'Log-likelihood']], 'res') + '</div>' +
      check('col.stop', d.col.stop, 'Leave out common little words', 'res') + '<div id="res">' + RES_FN.col(d) + '</div></section>';
  };
  RES_FN.col = function (d) {
    var k = colData(d), m = d.col.measure;
    var html = plainBox(colWords(d, k));
    if (!k.r.rows.length) return html;
    return html + '<p class="small muted">' + esc(MEASURES[m][0]) + ': ' + esc(MEASURES[m][1]) + '</p>' +
      C.bars(k.r.rows.slice(0, 15).map(function (x) { return { label: x.item, value: Math.max(0, x[m]), text: n2(x[m]) }; })) +
      colTable(d, k, 50, true) + '<p class="small muted">Tap a word to read the lines where the two come together.</p><div class="btn-row"><button type="button" class="secondary small-btn" data-act="csv-col">Download the table (CSV)</button></div>';
  };

  // Keywords
  STEP_FN.keys = function (d) {
    if (needTexts(d)) return needTexts(d);
    var all = allItems(d), both = hasA(d) && hasB(d), mode = both ? d.keys.mode : 'text';
    return '<section class="card"><h2>Keywords</h2><p class="small muted">Words used significantly more in one set of texts than in another.</p><div class="controls">' +
      (both ? '<div class="field"><span>Compare</span>' + seg('keys.mode', d.keys.mode, [['AB', d.A.name + ' with ' + d.B.name], ['text', 'One text with the rest']], 'step') + '</div>' : '') +
      (mode === 'text' ? '<label class="field grow"><span>Text</span>' + selectEl('keys.text', d.keys.text || (all[0] && all[0].t.id), all.map(function (x) { return [x.t.id, x.t.name]; }), 'res', 'Text to compare') + '</label>' : '') + '</div>' +
      '<div class="controls"><label class="field"><span>Significance</span>' + selectEl('keys.p', d.keys.p, [[0.05, 'p < 0.05'], [0.01, 'p < 0.01'], [0.001, 'p < 0.001'], [0.0001, 'p < 0.0001']], 'res') + '</label>' +
      '<label class="field"><span>Word used at least</span>' + selectEl('keys.minFreq', d.keys.minFreq, [[1, 'Once'], [2, 'Twice'], [3, '3 times'], [5, '5 times'], [10, '10 times'], [20, '20 times']], 'res') + '</label></div>' +
      check('keys.names', d.keys.names, 'Include names', 'res') + '<div id="res">' + RES_FN.keys(d) + '</div></section>';
  };
  RES_FN.keys = function (d) {
    var k = keyData(d);
    if (k.error) return plainBox([k.error]);
    var r = k.r;
    return plainBox(keyWords(d, k)) +
      C.diverging(r.A.slice(0, 12).map(function (x) { return { label: x.item, value: x.ll, text: n0(x.ll) }; }), r.B.slice(0, 12).map(function (x) { return { label: x.item, value: x.ll, text: n0(x.ll) }; }), { leftTitle: 'More in ' + k.la, rightTitle: 'More in ' + k.lb }) +
      '<p class="small muted">Bars show the log-likelihood: the longer, the less likely the difference is chance. Log ratio +1 means twice as common, +2 four times.</p>' +
      '<h3>More in ' + esc(k.la) + '</h3>' + keyTable(k, r.A, 50, 'None at this level.') + '<h3>More in ' + esc(k.lb) + '</h3>' + keyTable(k, r.B, 50, 'None at this level.') +
      '<p class="small muted">* p &lt; 0.05, ** p &lt; 0.01, *** p &lt; 0.001, **** p &lt; 0.0001. With many words tested, a few will pass p &lt; 0.05 by chance, so the stricter levels are safer.</p><div class="btn-row"><button type="button" class="secondary small-btn" data-act="csv-keys">Download all words tested (CSV)</button></div>';
  };

  // Similarity
  STEP_FN.sim = function (d) {
    if (needTexts(d)) return needTexts(d);
    var all = allItems(d);
    return '<section class="card"><h2>Similarity</h2><p class="small muted">Which texts are alike in style and in content, and how much of a model text each one covers.</p><div class="controls">' +
      '<label class="field grow"><span>Compare every text with a model text <small>(optional)</small></span>' + selectEl('sim.model', d.sim.model, [['', 'No model text']].concat(all.map(function (x) { return [x.t.id, x.t.name]; })), 'res', 'Model text') + '</label>' +
      '<label class="field"><span>Style from the commonest</span>' + selectEl('sim.top', d.sim.top, [[50, '50 words'], [100, '100 words'], [150, '150 words'], [200, '200 words']], 'res') + '</label></div>' +
      '<div id="res">' + RES_FN.sim(d) + '</div></section>';
  };
  function simBlocks(d, s, forFile) {
    var html = '';
    if (s.cov) html += '<h3>Against the model: ' + esc(s.model.t.name) + '</h3><p class="small muted">Key terms: ' + esc(s.cov.terms.join(', ')) + '.</p>' + covTable(s);
    var names = s.all.map(function (x) { return { name: x.t.name, group: x.group }; });
    if (s.delta) {
      html += '<h3>Style (Burrows’ Delta)</h3><p class="small muted">From the ' + n0(s.delta.features) + ' commonest words. Smaller numbers and darker cells mean closer in style.</p>' +
        (s.all.length <= 15 ? heat(names, s.delta.matrix, 'delta') : nearestList(s, s.delta.matrix, true));
    } else if (s.all.length < 3) html += '<p class="muted small">Style needs at least three texts.</p>';
    if (s.cos) html += '<h3>Content (shared vocabulary)</h3><p class="small muted">Cosine similarity of content words, from 0 (nothing shared) to 1. Darker cells mean more alike.</p>' + (s.all.length <= 15 ? heat(names, s.cos, 'cos') : nearestList(s, s.cos, false));
    return html;
  }
  RES_FN.sim = function (d) {
    var s = simData(d);
    if (s.all.length < 2) return plainBox(['Similarity needs at least two texts.']);
    return plainBox(simWords(d, s)) + simBlocks(d, s, false);
  };

  // Report
  function reportBody(d) {
    var parts = [];
    parts.push('<header class="r-head"><p class="r-brand">JB Corpus report</p><h1>' + esc(d.title) + '</h1><p class="muted">' + esc(dateText(new Date().toISOString())) + ' · ' + esc(headline(d)) + '</p></header>');
    if (d.guide) parts.push('<p>' + esc(d.guide) + '</p>');
    var tl = '<div class="table-wrap"><table class="mini"><thead><tr><th>Group</th><th>Text</th><th class="num">Words</th></tr></thead><tbody>' +
      allItems(d).map(function (it) { return '<tr><td><span class="swatch ' + groupCls(it.group) + '"></span>' + esc(d[it.group].name) + '</td><td>' + esc(it.name) + '</td><td class="num">' + n0(it.a.words.length) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (allItems(d).length > 12) {
      tl = '<div class="table-wrap"><table class="mini"><thead><tr><th>Group</th><th class="num">Texts</th><th class="num">Words</th><th class="num">Shortest</th><th class="num">Longest</th></tr></thead><tbody>' +
        ['A', 'B'].filter(function (g) { return d[g].texts.length; }).map(function (g) {
          var ws = groupItems(d, g).map(function (it) { return it.a.words.length; });
          return '<tr><td><span class="swatch ' + groupCls(g) + '"></span>' + esc(d[g].name) + '</td><td class="num">' + n0(ws.length) + '</td><td class="num">' + n0(ws.reduce(function (x, y) { return x + y; }, 0)) + '</td><td class="num">' + n0(Math.min.apply(null, ws)) + '</td><td class="num">' + n0(Math.max.apply(null, ws)) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    parts.push('<section><h2>Texts</h2>' + tl + '</section>');
    if (!allItems(d).length) return '<article class="report">' + parts.join('') + '</article>';
    parts.push('<section>' + styleCard(d, true).replace(/<section class="card">/, '').replace(/<\/section>$/, '') + '</section>');
    var w = wordData(d);
    parts.push('<section><h2>Word list: ' + esc(corpusName(d, w.c)) + '</h2>' + plainBox(wordWords(d, w)) + wordTable(d, w, 30) + '</section>');
    var td = termData(d);
    if (td.rows.length) parts.push('<section><h2>Your list of terms</h2>' + plainBox(termWords(d, td)) + termTable(td) + '</section>');
    if (d.kwic.q.trim()) {
      var k = kwicData(d);
      parts.push('<section><h2>Concordance: ' + esc(q(d.kwic.q.trim())) + '</h2>' + plainBox(kwicWords(d, k)) + (k.r.total ? dispRows(k.r.perText.slice(0, 40)) + kwicLines(k.r.lines, 25, true) + (k.r.total > 25 ? '<p class="small muted">First 25 of ' + n0(k.r.total) + ' lines.</p>' : '') : '') + '</section>');
    }
    if (d.col.q.trim()) {
      var c = colData(d);
      parts.push('<section><h2>Collocates of ' + esc(q(d.col.q.trim())) + '</h2><p class="small muted">Window: ' + d.col.L + ' words before and ' + d.col.R + ' after. Ranked by ' + esc(MEASURES[d.col.measure][0]) + '.</p>' + plainBox(colWords(d, c)) + (c.r.rows.length ? colTable(d, c, 20, false) : '') + '</section>');
    }
    var ky = keyData(d);
    parts.push('<section><h2>Keywords' + (ky.error ? '' : ': ' + esc(ky.la) + ' and ' + esc(ky.lb)) + '</h2>' + plainBox(keyWords(d, ky)) + (ky.error ? '' :
      C.diverging(ky.r.A.slice(0, 10).map(function (x) { return { label: x.item, value: x.ll, text: n0(x.ll) }; }), ky.r.B.slice(0, 10).map(function (x) { return { label: x.item, value: x.ll, text: n0(x.ll) }; }), { leftTitle: 'More in ' + ky.la, rightTitle: 'More in ' + ky.lb }) +
      '<h3>More in ' + esc(ky.la) + '</h3>' + keyTable(ky, ky.r.A, 20, 'None at this level.') + '<h3>More in ' + esc(ky.lb) + '</h3>' + keyTable(ky, ky.r.B, 20, 'None at this level.') +
      '<p class="small muted">Log-likelihood at p &lt; ' + d.keys.p + '; words used at least ' + times(d.keys.minFreq) + '. * p &lt; 0.05, ** p &lt; 0.01, *** p &lt; 0.001, **** p &lt; 0.0001.</p>') + '</section>');
    var s = simData(d);
    if (s.all.length >= 2) parts.push('<section><h2>Similarity</h2>' + plainBox(simWords(d, s)) + simBlocks(d, s, true) + '</section>');
    parts.push('<footer class="r-foot"><p>Made with JB Corpus. Words are counted as runs of letters; readability by the Flesch, Flesch–Kincaid, Gunning fog, SMOG, Coleman–Liau and automated readability formulas; keywords by log-likelihood (Rayson and Garside 2000) and log ratio (Hardie 2014); collocations by MI, t-score, logDice and log-likelihood; style similarity by Burrows’ Delta. ' +
      (d.example ? 'The example texts are public-domain works (novels from Project Gutenberg, US inaugural addresses) or invented samples (essays, job adverts, reviews). ' : '') + 'Counts describe the words, not their meaning: read the lines behind a number before drawing a conclusion.</p></footer>');
    return '<article class="report">' + parts.join('') + '</article>';
  }
  STEP_FN.report = function (d) {
    return '<div class="btn-row report-actions"><button type="button" class="primary" data-act="report-download">Download report</button><button type="button" class="secondary" data-act="print">Print or save as PDF</button>' +
      '<button type="button" class="secondary" data-act="csv">Download tables (CSV)</button><button type="button" class="secondary" data-act="export">Save study as a file</button></div>' +
      '<p class="small muted">The report is a web page you can open on any device, email or print. It uses the searches and settings you chose on each tab. The CSV opens in Excel or Google Sheets. The study file, with all the texts, opens again in JB Corpus.</p>' + reportBody(d);
  };
  var reportCss = null;
  function getReportCss() {
    if (reportCss) return Promise.resolve(reportCss);
    return fetch('css/report.css').then(function (r) { return r.text(); }).then(function (t) { reportCss = t; return t; });
  }

  // CSV files
  function csvWords(d) {
    var w = wordData(d), rows = [['Rank', cap(nWord(d.words.n)), 'Times', 'Per 1,000 words', 'Texts']];
    w.rows.forEach(function (r, i) { rows.push([i + 1, r.item, r.freq, r.per1000.toFixed(3), r.docs]); });
    return rows;
  }
  function csvKwic(d) {
    var k = kwicData(d), rows = [['Text', 'Group', 'Before', 'Match', 'After']];
    k.r.lines.forEach(function (l) { rows.push([l.text, d[l.group].name, l.left, l.key, l.right]); });
    return rows;
  }
  function csvCol(d) {
    var k = colData(d), rows = [['Word', 'Together', 'Expected', 'Word total', 'logDice', 'MI', 't-score', 'Log-likelihood', 'Share before']];
    k.r.rows.forEach(function (x) { rows.push([x.item, x.O, x.E.toFixed(3), x.fc, x.dice.toFixed(3), x.mi.toFixed(3), x.t.toFixed(3), x.ll.toFixed(3), x.leftShare.toFixed(2)]); });
    return rows;
  }
  function csvKeys(d) {
    var k = keyData(d);
    if (k.error) return [[k.error]];
    var rows = [['Word', 'Name', k.la + ' times', k.la + ' per 1,000', k.lb + ' times', k.lb + ' per 1,000', 'Log-likelihood', 'p', 'Log ratio', 'More in']];
    k.r.all.forEach(function (x) { rows.push([x.item, x.name ? 'yes' : '', x.a, x.pa.toFixed(3), x.b, x.pb.toFixed(3), x.ll.toFixed(3), x.p.toExponential(3), x.lr.toFixed(3), x.dir === 'A' ? k.la : k.lb]); });
    return rows;
  }
  function csvAll(d) {
    var rows = [['JB Corpus', d.title], []];
    var sd = styleData(d);
    rows.push(['Style'], ['Text', 'Group', 'Words', 'Different words', 'Sentences', 'Words a sentence', 'Letters a word', 'Long words %', 'Different words in each 100', 'Content words %', 'Flesch reading ease', 'Flesch-Kincaid grade', 'Gunning fog', 'SMOG', 'Coleman-Liau', 'ARI', "Yule's K"]);
    function srow(name, g, s) { rows.push([name, g, s.tokens, s.types, s.sentences, s.sentMean.toFixed(2), s.wordLen.toFixed(2), (s.longPct * 100).toFixed(1), isFinite(s.sttr) ? (s.sttr * 100).toFixed(1) : '', (s.density * 100).toFixed(1), s.fre.toFixed(1), s.fk.toFixed(1), s.fog.toFixed(1), s.smog.toFixed(1), s.cli.toFixed(1), s.ari.toFixed(1), s.yule.toFixed(1)]); }
    sd.rows.forEach(function (r) { srow(r.it.name, d[r.it.group].name, r.s); });
    if (sd.A) srow(d.A.name + ' (all)', d.A.name, sd.A);
    if (sd.B) srow(d.B.name + ' (all)', d.B.name, sd.B);
    rows.push([], ['Word list']); rows = rows.concat(csvWords(d).slice(0, 501));
    if (d.kwic.q.trim()) { rows.push([], ['Concordance: ' + d.kwic.q]); rows = rows.concat(csvKwic(d)); }
    if (d.col.q.trim()) { rows.push([], ['Collocates: ' + d.col.q]); rows = rows.concat(csvCol(d)); }
    rows.push([], ['Keywords']); rows = rows.concat(csvKeys(d).slice(0, 1001));
    return rows;
  }

  // ---------- input ----------
  function setPath(obj, path, val) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { o = o[/^\d+$/.test(ks[i]) ? +ks[i] : ks[i]]; if (o == null) return; }
    o[/^\d+$/.test(ks[ks.length - 1]) ? +ks[ks.length - 1] : ks[ks.length - 1]] = val;
  }
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[/^\d+$/.test(k) ? +k : k]; }, obj); }
  function redraw(kind) {
    if (kind === 'none') return;
    if (kind === 'step') renderStep();
    else if (kind === 'terms') { var el = document.getElementById('terms-res'); if (el) el.innerHTML = termsBlock(current.d); }
    else refreshResults();
  }
  var liveTimer = null;
  function applyInput(t, final) {
    var d = current.d, path = t.getAttribute('data-path');
    if (!d || !path) return;
    var kind = t.getAttribute('data-kind'), val;
    if (kind === 'bool') val = t.checked;
    else if (kind === 'num') val = Number(t.value);
    else if (kind === 'body') {
      if (!final) return;
      var tx = getPath(d, path.replace(/\.text$/, ''));
      if (!tx) return;
      var room = MAX_CHARS - totalChars(d) + tx.text.length;
      tx.text = t.value.slice(0, Math.max(0, room)); tx.v = (tx.v || 0) + 1;
      if (t.value.length > room) toast('That is more text than JB Corpus can keep in one study. The end was cut.');
      touch(d); renderStep(); return;
    } else val = t.value;
    if (path === 'title') { d.title = String(val).slice(0, 120) || 'Corpus study'; document.title = d.title + ' · JB Corpus'; touch(d); return; }
    setPath(d, path, val);
    if (path === 'opt.lower' || path === 'opt.numbers') cache = {};
    touch(d);
    var rd = t.getAttribute('data-redraw') || 'res';
    if (t.getAttribute('data-live')) { clearTimeout(liveTimer); liveTimer = setTimeout(function () { redraw(rd); }, final ? 0 : 250); return; }
    if (final || kind === 'bool') redraw(rd);
  }
  function totalChars(d) { var n = 0; d.A.texts.concat(d.B.texts).forEach(function (t) { n += t.text.length; }); return n; }
  main.addEventListener('input', function (e) { if (e.target.matches('[data-path]')) applyInput(e.target, false); });
  main.addEventListener('change', function (e) {
    if (e.target.id === 'split-mode') { splitMode = e.target.value; return; }
    if (e.target.matches('[data-path]') && e.target.type !== 'search') applyInput(e.target, true);
    else if (e.target.matches('[data-path]')) applyInput(e.target, true);
  });
  main.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    var inp = f.querySelector('[data-path]');
    if (inp && current.d) { setPath(current.d, inp.getAttribute('data-path'), inp.value.trim()); if (f.getAttribute('data-form') === 'kwic') current.d.kwic.withWord = current.d.kwic.withWord || ''; touch(current.d); refreshResults(); if (inp.blur && window.innerWidth < 600) inp.blur(); }
  });
  main.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('input[data-path]') && !e.target.closest('form')) { e.preventDefault(); applyInput(e.target, true); }
  });

  function closeMenus() { main.querySelectorAll('details.menu[open]').forEach(function (m) { m.open = false; }); }
  var pendingGroup = 'A';
  document.addEventListener('click', function (e) {
    if (!e.target.closest('details.menu')) closeMenus();
    var btn = e.target.closest('[data-act]');
    if (!btn || btn.tagName === 'SELECT') return;
    var act = btn.getAttribute('data-act'), d = current.d;
    if (act === 'new') {
      var t = D.TEMPLATES.filter(function (x) { return x.id === btn.getAttribute('data-t'); })[0] || D.TEMPLATES[D.TEMPLATES.length - 1];
      btn.disabled = true;
      if (t.id !== 'custom') toast('Loading the texts…');
      fromTemplate(t).then(function (nd) { items.push(nd); save(); document.getElementById('toast').hidden = true; go('#/s/' + nd.id + '/texts'); })
        .catch(function () { btn.disabled = false; toast('The example texts could not be loaded. Open JB Corpus once with internet so it can keep them.'); });
    } else if (act === 'import') document.getElementById('import-file').click();
    else if (act === 'delete') {
      var id = btn.getAttribute('data-id'), it = find(id);
      if (it && confirm('Delete “' + it.title + '”? This cannot be undone.')) { items = items.filter(function (x) { return x.id !== id; }); save(); closeMenus(); go('#/'); }
    } else if (act === 'export' && d) {
      download(slug(d.title) + '.corpuslab.json', JSON.stringify({ app: 'CorpusLab', version: 1, study: d }), 'application/json'); closeMenus();
    } else if (act === 'csv' && d) { download(slug(d.title) + '.csv', csv(csvAll(d)), 'text/csv;charset=utf-8'); closeMenus(); }
    else if (act === 'csv-words' && d) download(slug(d.title) + '-words.csv', csv(csvWords(d)), 'text/csv;charset=utf-8');
    else if (act === 'csv-kwic' && d) download(slug(d.title) + '-concordance.csv', csv(csvKwic(d)), 'text/csv;charset=utf-8');
    else if (act === 'csv-col' && d) download(slug(d.title) + '-collocates.csv', csv(csvCol(d)), 'text/csv;charset=utf-8');
    else if (act === 'csv-keys' && d) download(slug(d.title) + '-keywords.csv', csv(csvKeys(d)), 'text/csv;charset=utf-8');
    else if (act === 'duplicate' && d) {
      var cp = clean(copy(d)); cp.id = uid(); cp.title = d.title + ' (copy)'; cp.created = cp.updated = new Date().toISOString();
      items.push(cp); save(); closeMenus(); go('#/s/' + cp.id + '/texts'); toast('Copy made.');
    } else if (act === 'hide-example' && d) { d.hideExample = true; touch(d); var bn = main.querySelector('.example-banner'); if (bn) bn.remove(); }
    else if (act === 'set' && d) {
      var path = btn.getAttribute('data-path'), val = btn.getAttribute('data-val');
      setPath(d, path, btn.getAttribute('data-kind') === 'num' ? Number(val) : val); touch(d);
      var rd = btn.getAttribute('data-redraw') || 'step';
      if (rd === 'res') btn.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      redraw(rd);
    } else if (act === 'add-text' && d) {
      var g = btn.getAttribute('data-g');
      if (d.A.texts.length + d.B.texts.length >= MAX_TEXTS) { toast('A study can hold up to ' + MAX_TEXTS + ' texts.'); return; }
      d[g].texts.push({ id: uid(), name: 'Text ' + (d[g].texts.length + 1), text: '', v: 0 }); touch(d); renderStep();
      var tas = main.querySelectorAll('textarea[data-path^="' + g + '.texts."]'); if (tas.length) tas[tas.length - 1].focus();
    } else if (act === 'open-txt' && d) { pendingGroup = btn.getAttribute('data-g'); document.getElementById('txt-file').click(); }
    else if (act === 'del-text' && d) {
      var gg = btn.getAttribute('data-g'), ii = +btn.getAttribute('data-i'), tt = d[gg].texts[ii];
      if (tt && (!tt.text || confirm('Remove “' + tt.name + '”?'))) { d[gg].texts.splice(ii, 1); touch(d); renderStep(); }
    } else if (act === 'move-text' && d) {
      var from = btn.getAttribute('data-g'), to = from === 'A' ? 'B' : 'A', mi = +btn.getAttribute('data-i');
      var mv = d[from].texts.splice(mi, 1)[0]; if (mv) d[to].texts.push(mv); touch(d); renderStep();
    } else if (act === 'count-terms' && d) { var ta = main.querySelector('textarea.terms'); if (ta) { d.words.terms = ta.value.slice(0, 4000); touch(d); } redraw('terms'); }
    else if (act === 'kwic-with' && d) {
      d.kwic.q = d.col.q; d.kwic.withWord = btn.getAttribute('data-w'); d.kwic.span = Math.max(d.col.L, d.col.R) || 4; d.kwic.corpus = d.col.corpus; d.kwic.sort = 'text';
      touch(d); go('#/s/' + d.id + '/kwic');
    } else if (act === 'print') window.print();
    else if (act === 'report-download' && d) {
      getReportCss().then(function (css) {
        var html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.title) + ' · JB Corpus report</title><style>' + css + '</style></head><body>' + reportBody(d) + '</body></html>';
        download(slug(d.title) + '-report.html', html, 'text/html');
      }).catch(function () { toast('The report could not be made. Try again.'); });
    }
  });

  document.getElementById('txt-file').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []), d = current.d, g = pendingGroup;
    e.target.value = '';
    if (!d || !files.length) return;
    var room = MAX_CHARS - totalChars(d), added = 0, skipped = 0;
    Promise.all(files.map(function (f) {
      return new Promise(function (res) {
        if (f.size > 4e6) { skipped++; res(null); return; }
        var r = new FileReader();
        r.onload = function () { res({ name: f.name.replace(/\.[^.]+$/, ''), text: String(r.result || '') }); };
        r.onerror = function () { skipped++; res(null); };
        r.readAsText(f);
      });
    })).then(function (list) {
      list.forEach(function (f) {
        if (!f) return;
        var parts = splitMode === 'one' ? [{ name: f.name, text: f.text.trim() }] : M.splitText(f.text, splitMode, f.name);
        parts.forEach(function (p) {
          if (!p.text || d.A.texts.length + d.B.texts.length >= MAX_TEXTS || p.text.length > room) { skipped++; return; }
          room -= p.text.length;
          d[g].texts.push({ id: uid(), name: p.name.slice(0, 120), text: p.text, v: 0 }); added++;
        });
      });
      touch(d); renderStep();
      toast(plural(added, 'text', 'texts') + ' added' + (skipped ? '; ' + plural(skipped, 'file or part', 'files or parts') + ' left out (too large or too many)' : '') + '.');
    });
  });

  document.getElementById('import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8e6) { toast('That file is too large to be a JB Corpus study.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || data.app !== 'CorpusLab' || !data.study) throw new Error('bad');
        var d = clean(data.study);
        if (!d) throw new Error('bad');
        if (find(d.id)) d.id = uid();
        items.push(d); save(); toast('Opened “' + d.title + '”.'); go('#/s/' + d.id + '/texts');
      } catch (err) { toast('That file is not a JB Corpus study.'); }
    };
    reader.readAsText(file);
  });

  // ---------- theme ----------
  var themeBtn = document.getElementById('theme');
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
    themeBtn.textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
    themeBtn.setAttribute('aria-label', 'Theme: ' + themeBtn.textContent + '. Change theme');
  }
  themeBtn.addEventListener('click', function () {
    var cur = localStorage.getItem(THEME) || 'auto', next = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
    try { localStorage.setItem(THEME, next); } catch (e) {}
    applyTheme(next);
  });
  applyTheme(localStorage.getItem(THEME) || 'auto');

  // ---------- install ----------
  var installPrompt = null, workerReady = !('serviceWorker' in navigator), ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isInstalled() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function refreshInstall() {
    var can = !isInstalled() && ((installPrompt !== null && workerReady) || isIOS);
    var banner = document.getElementById('install-banner'), top = document.getElementById('install-top');
    if (banner) banner.hidden = !can;
    if (top) top.hidden = !can || !!banner;
  }
  function startInstall() {
    if (installPrompt) { var p = installPrompt; p.prompt(); p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') installPrompt = null; refreshInstall(); }); return; }
    if (isIOS) { var dlg = document.getElementById('ios-install'); if (dlg && dlg.showModal) dlg.showModal(); else alert('To install: tap Share, then Add to Home Screen.'); }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installPrompt = e; refreshInstall(); });
  window.addEventListener('appinstalled', function () { installPrompt = null; refreshInstall(); });
  document.addEventListener('click', function (e) { var t = e.target; if (t && (t.id === 'install-main' || t.id === 'install-top')) startInstall(); });
  window.addEventListener('hashchange', function () { refreshInstall(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function () { workerReady = true; refreshInstall(); });
  }

  window.addEventListener('hashchange', route);
  route();
})();
