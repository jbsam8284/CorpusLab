/* CorpusLab charts: plain SVG and HTML, no chart library. Colours come from the CSS variables, so they follow light and dark themes. */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function fmt(v, dp) { return isFinite(v) ? Number(v.toFixed(dp == null ? 1 : dp)).toLocaleString('en-IN', { maximumFractionDigits: dp == null ? 1 : dp }) : '–'; }

  // Horizontal bars. rows: [{label, value, text, cls}]
  function bars(rows, o) {
    o = o || {};
    var max = o.max || rows.reduce(function (m, r) { return Math.max(m, r.value); }, 0) || 1;
    return '<div class="ranking' + (o.compact ? ' compact' : '') + '">' + rows.map(function (r) {
      var w = Math.max(0, Math.min(100, r.value / max * 100));
      return '<div class="rankrow"><span class="nm" title="' + esc(r.label) + '">' + esc(r.label) + '</span><span class="bar"><span class="fill ' + (r.cls || 's1') + '" style="width:' + w.toFixed(1) + '%"></span></span><span class="val">' + esc(r.text != null ? r.text : fmt(r.value)) + '</span></div>';
    }).join('') + '</div>';
  }

  // Two-sided bars for keywords: rows [{label, value (signed), text}]
  function diverging(left, right, o) {
    o = o || {};
    var max = 0;
    left.concat(right).forEach(function (r) { max = Math.max(max, Math.abs(r.value)); });
    max = max || 1;
    function side(list, cls, title) {
      return '<div class="div-side"><p class="div-title"><span class="swatch ' + cls + '"></span>' + esc(title) + '</p>' + (list.length ? list.map(function (r) {
        return '<div class="rankrow"><span class="nm" title="' + esc(r.label) + '">' + esc(r.label) + '</span><span class="bar"><span class="fill ' + cls + '" style="width:' + (Math.abs(r.value) / max * 100).toFixed(1) + '%"></span></span><span class="val">' + esc(r.text) + '</span></div>';
      }).join('') : '<p class="muted small">None at this level.</p>') + '</div>';
    }
    return '<div class="div-chart">' + side(left, 's1', o.leftTitle || '') + side(right, 's2', o.rightTitle || '') + '</div>';
  }

  // Histogram of sentence lengths for one or two groups. groups: [{name, values, cls}]
  function histogram(groups, o) {
    o = o || {};
    var all = [];
    groups.forEach(function (g) { all = all.concat(g.values); });
    if (!all.length) return '';
    var step = o.step || 5, top = Math.min(o.cap || 80, Math.max.apply(null, all));
    var nb = Math.max(1, Math.ceil((top + 1) / step));
    var hist = groups.map(function (g) {
      var h = new Array(nb).fill(0);
      g.values.forEach(function (v) { h[Math.min(nb - 1, Math.floor(v / step))]++; });
      return h.map(function (c) { return g.values.length ? c / g.values.length * 100 : 0; });
    });
    var maxP = 0; hist.forEach(function (h) { h.forEach(function (p) { maxP = Math.max(maxP, p); }); });
    maxP = Math.ceil(maxP / 5) * 5 || 5;
    var W = 640, H = 240, l = 44, r = 10, t = 12, b = 42, pw = W - l - r, ph = H - t - b, bw = pw / nb, inner = bw * 0.84 / groups.length;
    var s = ['<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Sentence lengths') + '">'];
    for (var k = 0; k <= 4; k++) {
      var y = t + ph - ph * k / 4;
      s.push('<line class="grid" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/><text class="tick" x="' + (l - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(maxP * k / 4) + '%</text>');
    }
    hist.forEach(function (h, gi) {
      h.forEach(function (p, i) {
        var x = l + i * bw + bw * 0.08 + gi * inner, hh = ph * p / maxP;
        s.push('<rect class="bar-r ' + groups[gi].cls + '" x="' + x.toFixed(1) + '" y="' + (t + ph - hh).toFixed(1) + '" width="' + Math.max(1, inner - 1).toFixed(1) + '" height="' + hh.toFixed(1) + '"><title>' + esc(groups[gi].name) + ': ' + (i * step) + (i === nb - 1 ? '+' : '–' + (i * step + step - 1)) + ' words, ' + fmt(p) + '%</title></rect>');
      });
    });
    var every = nb > 12 ? 2 : 1;
    for (var i = 0; i < nb; i += every) s.push('<text class="tick" x="' + (l + i * bw + bw / 2).toFixed(1) + '" y="' + (t + ph + 16) + '" text-anchor="middle">' + (i * step) + (i === nb - 1 ? '+' : '') + '</text>');
    s.push('<text class="axis-title" x="' + (l + pw / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(o.xTitle || 'Words in the sentence') + '</text></svg>');
    return '<div class="chart-box">' + s.join('') + '</div>';
  }

  // Dispersion plot: one row per text, a tick for each hit. rows: [{name, pos:[0..1], hits, cls}]
  function dispersion(rows, o) {
    o = o || {};
    if (!rows.length) return '';
    var rowH = 26, l = 0, W = 640, H = rows.length * rowH + 22;
    var s = ['<svg class="chart disp" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Where the word comes in each text') + '">'];
    rows.forEach(function (r, i) {
      var y = i * rowH + 4;
      s.push('<rect class="disp-bg" x="' + l + '" y="' + y + '" width="' + (W - l) + '" height="' + (rowH - 8) + '" rx="3"/>');
      r.pos.forEach(function (p) { var x = l + 2 + p * (W - l - 4); s.push('<line class="disp-hit ' + (r.cls || 's1') + '" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y + '" y2="' + (y + rowH - 8) + '"/>'); });
    });
    s.push('<text class="tick" x="' + l + '" y="' + (H - 4) + '">Start of text</text><text class="tick" x="' + W + '" y="' + (H - 4) + '" text-anchor="end">End</text></svg>');
    return s.join('');
  }

  root.CLCharts = { esc: esc, fmt: fmt, bars: bars, diverging: diverging, histogram: histogram, dispersion: dispersion };
})(typeof window !== 'undefined' ? window : this);
