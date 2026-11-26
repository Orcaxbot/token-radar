// Token Radar dashboard: renders window.RADAR (data.js) with no network at all.
// Filters, sorting, tabs and the detail view all run in this file.
(function () {
  'use strict';

  var D = window.RADAR;
  if (!D || !Array.isArray(D.rows)) {
    document.body.innerHTML = '<p style="color:#f26d6d">The radar data did not load. Reload the page.</p>';
    return;
  }

  var WL = {};
  D.watchlist.forEach(function (s) { WL[s] = true; });

  /* ---------- small helpers ---------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(v) {
    if (v == null) return '—';
    var a = Math.abs(v);
    if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(v);
  }

  function moneyFull(v) {
    if (v == null) return '—';
    return '$' + Math.round(v).toLocaleString('en-US');
  }

  function pct(v) {
    if (v == null) return '—';
    var s = (v > 0 ? '+' : '') + v.toFixed(1) + '%';
    return '<span class="' + (v > 0 ? 'pos' : v < 0 ? 'neg' : '') + '">' + s + '</span>';
  }

  function age(v) {
    return v == null ? '—' : v + 'd';
  }

  function $(id) { return document.getElementById(id); }

  function params() {
    var p = new URLSearchParams(window.location.search);
    return {
      tab: p.get('tab') || 'board',
      q: p.get('q') || '',
      cat: p.get('cat') || '',
      chain: p.get('chain') || '',
      mintvl: p.get('mintvl') || '0',
      wl: p.get('filter') === 'watchlist',
      sort: p.get('sort') || 'rank',
      detail: p.get('detail') || '',
    };
  }

  var P = params();

  /* ---------- header counts ---------- */

  var liveMcap = D.live.reduce(function (s, r) { return s + (r.mcap_usd || 0); }, 0);
  $('counts').innerHTML =
    '<div><dt>Ranked</dt><dd>' + D.board_size + '</dd></div>' +
    '<div><dt>Watchlist</dt><dd>' + D.watchlist_size + '</dd></div>' +
    '<div><dt>Comparables</dt><dd>' + D.fit.fit.n + '</dd></div>' +
    '<div><dt>Snapshot</dt><dd>' + esc(D.as_of) + '</dd></div>' +
    '<div><dt>Live market cap</dt><dd>' + money(liveMcap) + '</dd></div>';

  $('foot').textContent =
    'Snapshot ' + D.as_of + ' · ' + D.source + ' · model ' + D.model_version +
    ' · fitted on ' + D.fit.fit.n + ' priced protocols · board of ' + D.board_size +
    ' pre-token protocols · values are comparables estimates, not price targets.';

  /* ---------- tabs ---------- */

  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('#tabs button'));
  function showTab(name) {
    tabBtns.forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    ['board', 'live', 'method'].forEach(function (t) {
      $('tab-' + t).hidden = t !== name;
    });
  }
  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); });
  });
  showTab(P.tab === 'live' || P.tab === 'method' ? P.tab : 'board');

  /* ---------- board: filters and sorting ---------- */

  var state = {
    q: P.q, cat: P.cat, chain: P.chain, mintvl: Number(P.mintvl) || 0,
    wl: P.wl, sort: P.sort, dir: 1,
  };

  // Fill the category and chain selects from the board itself.
  var cats = {}, chains = {};
  D.rows.forEach(function (r) {
    if (r.category) cats[r.category] = true;
    r.chains.forEach(function (c) { chains[c] = true; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c; $('cat').appendChild(o);
  });
  Object.keys(chains).sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c; $('chain').appendChild(o);
  });

  $('q').value = state.q;
  $('cat').value = state.cat;
  $('chain').value = state.chain;
  $('mintvl').value = String(state.mintvl);
  $('wl').checked = state.wl;
  $('sort').value = state.sort;

  var SORTS = {
    rank: function (r) { return r.rank; },
    implied: function (r) { return r.implied_value_usd; },
    tvl: function (r) { return r.tvl_usd; },
    growth: function (r) { return r.change_7d == null ? -Infinity : r.change_7d; },
    age: function (r) { return r.age_days == null ? -Infinity : r.age_days; },
  };

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.wl && !WL[r.slug]) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) === -1) return false;
      if (r.tvl_usd < state.mintvl) return false;
      if (q && r.name.toLowerCase().indexOf(q) === -1 && r.slug.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var key = SORTS[state.sort] || SORTS.rank;
    rows.sort(function (a, b) {
      var d = key(a) - key(b);
      if (d === 0) d = a.rank - b.rank;
      return d * state.dir;
    });
    return rows;
  }

  function render() {
    var rows = filtered();
    var wlCount = D.rows.filter(function (r) { return WL[r.slug]; }).length;
    $('shown').textContent = 'Showing ' + rows.length + ' of ' + D.board_size +
      ' ranked · ' + wlCount + ' on the watchlist · sorted by ' + state.sort +
      (state.dir < 0 ? ' (descending)' : ' (ascending)');
    $('rows').innerHTML = rows.map(function (r) {
      var badge = WL[r.slug] ? ' <span class="wl">WATCHLIST</span>' : '';
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td class="num">' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b>' + badge + '<span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 3).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num imp">' + money(r.implied_value_usd) + '</td></tr>';
    }).join('') || '<tr><td colspan="8">No protocol matches these filters.</td></tr>';
    Array.prototype.forEach.call($('rows').querySelectorAll('tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () { openDetail(tr.dataset.slug); });
    });
  }

  $('q').addEventListener('input', function () { state.q = this.value; render(); });
  $('cat').addEventListener('change', function () { state.cat = this.value; render(); });
  $('chain').addEventListener('change', function () { state.chain = this.value; render(); });
  $('mintvl').addEventListener('change', function () { state.mintvl = Number(this.value); render(); });
  $('wl').addEventListener('change', function () { state.wl = this.checked; render(); });
  $('sort').addEventListener('change', function () { state.sort = this.value; state.dir = 1; render(); });
  Array.prototype.forEach.call(document.querySelectorAll('#board thead th[data-k]'), function (th) {
    th.addEventListener('click', function () {
      var k = th.dataset.k;
      if (k === 'name' || k === 'category' || k === 'chains') return;
      if (state.sort === k) state.dir = -state.dir;
      else { state.sort = k; state.dir = k === 'rank' ? 1 : -1; }
      $('sort').value = state.sort;
      render();
    });
  });

  /* ---------- detail view ---------- */

  function catMultiple(category) {
    if (!category) return null;
    for (var i = 0; i < D.category_multiples.length; i++) {
      if (D.category_multiples[i].category === category) return D.category_multiples[i];
    }
    return null;
  }

  function openDetail(slug) {
    var r = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) r = D.rows[i];
    if (!r) return;
    var cm = catMultiple(r.category);
    var g = r.change_7d == null ? 0 : Math.min(D.model.growth_cap, Math.max(D.model.growth_floor, r.change_7d));
    var detail = $('detail');
    detail.hidden = false;
    detail.innerHTML =
      '<h2>' + esc(r.name) + ' <span class="slug">#' + r.rank + ' · ' + esc(r.slug) +
      (WL[r.slug] ? ' · WATCHLIST' : '') + '</span></h2>' +
      '<div class="grid">' +
      '<div class="stat"><div class="k">Implied value</div><div class="v">' + moneyFull(r.implied_value_usd) + '</div></div>' +
      '<div class="stat"><div class="k">TVL</div><div class="v">' + moneyFull(r.tvl_usd) + '</div></div>' +
      '<div class="stat"><div class="k">7-day change</div><div class="v">' + (r.change_7d == null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</div></div>' +
      '<div class="stat"><div class="k">Age</div><div class="v">' + age(r.age_days) + '</div></div>' +
      '<div class="stat"><div class="k">Category</div><div class="v">' + esc(r.category || '—') + '</div></div>' +
      '<div class="stat"><div class="k">Chains</div><div class="v">' + esc(r.chains.slice(0, 3).join(', ') || '—') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</div></div>' +
      '</div>' +
      '<h3>How the model gets ' + money(r.implied_value_usd) + '</h3>' +
      '<div class="formula">base      = exp(' + D.fit.fit.intercept.toFixed(4) + ' + ' + D.fit.fit.slope.toFixed(4) +
      ' × ln(' + moneyFull(r.tvl_usd) + ')) = ' + moneyFull(r.base_usd) + '\n' +
      'growth    = 1 + clamp(' + (r.change_7d == null ? '—' : r.change_7d.toFixed(1)) + '%, −60, 120) / 100 × 0.5 = ' + r.growth_multiplier.toFixed(4) + '\n' +
      'maturity  = 0.6 + min(' + (r.age_days == null ? '365 (age unknown)' : r.age_days) + ', 1095) / 1095 × 0.4 = ' + r.maturity_multiplier.toFixed(4) + '\n' +
      'implied   = ' + moneyFull(r.base_usd) + ' × ' + r.growth_multiplier.toFixed(4) + ' × ' + r.maturity_multiplier.toFixed(4) +
      ' = ' + moneyFull(r.implied_value_usd) + '</div>' +
      (cm
        ? '<p class="note">Category context: ' + esc(r.category) + ' protocols that already trade carry a median market-cap / TVL of ' +
          cm.median_multiple + ' across ' + cm.n + ' protocols (overall median ' + D.overall_median_multiple +
          '). The ranking does not use this multiple: it ranked worse held-out.</p>'
        : '<p class="note">No category multiple is shown: fewer than three priced ' + esc(r.category || 'uncategorized') +
          ' protocols exist, so the median would be noise.</p>') +
      '<h3>Farm plan</h3>' +
      '<ol class="steps">' + r.farm_steps.map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ol>' +
      '<p class="note">A plan, not a promise: a protocol can launch with no airdrop, and farming can return nothing. Never pay anyone to claim.</p>';
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    Array.prototype.forEach.call($('rows').querySelectorAll('tr'), function (tr) {
      tr.classList.toggle('sel', tr.dataset.slug === slug);
    });
  }

  /* ---------- live tokens ---------- */

  $('liverows').innerHTML = D.live.map(function (r) {
    var mult = r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + '×' : '—';
    return '<tr><td class="name"><b>' + esc(r.name) + '</b><span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + money(r.mcap_usd) + '</td>' +
      '<td class="num">' + mult + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td></tr>';
  }).join('');

  /* ---------- method ---------- */

  var f = D.fit;
  $('method').innerHTML =
    '<p>The board is a fitted comparables ranking. On the snapshot’s own priced protocols — those with a market cap and TVL — ' +
    'the model fits a log-log line by ordinary least squares, then scores every pre-token protocol from its TVL, its 7-day change and its age:</p>' +
    '<div class="formula">ln(mcap) = ' + f.fit.intercept.toFixed(4) + ' + ' + f.fit.slope.toFixed(4) + ' × ln(TVL)          fitted on ' + f.fit.n + ' priced protocols\n' +
    'implied = exp(a + b × ln(TVL)) × growth × maturity\n' +
    'growth   = 1 + clamp(change_7d, −60, 120) / 100 × 0.5\n' +
    'maturity = 0.6 + min(age_days, 1095) / 1095 × 0.4    (age unknown counts as 365 days)</div>' +
    '<p>Held out, the model is honest about its limits. Split the priced protocols in two by a hash of their slug, fit on one half and score the other, ' +
    'then swap: the median absolute log error is ' + f.median_abs_log_error + ' (about ×' + Math.exp(f.median_abs_log_error).toFixed(2) +
    '), and ' + Math.round(f.within_two_x * 100) + '% of estimates land within 2× of the real market cap. ' +
    'Fold one: ' + f.folds[0].train + ' trained, ' + f.folds[0].test + ' tested, median error ' + f.folds[0].median_abs_log_error +
    '. Fold two: ' + f.folds[1].train + ' trained, ' + f.folds[1].test + ' tested, median error ' + f.folds[1].median_abs_log_error + '.</p>' +
    '<p>Two terms were fitted and dropped because they ranked worse held-out: per-category median multiples and a chain-count term. ' +
    'The board is the house watchlist rule applied to every row: ' + D.watchlist_size + ' watchlist protocols plus ' +
    (D.board_size - D.watchlist_size) + ' more launchable protocols below the floor, ' + D.board_size + ' rows in all. ' +
    'Excluded: exchanges, wrapped or staked products of tokens that already trade, bridges, and versioned pools.</p>';

  $('catrows').innerHTML = D.category_multiples.map(function (c) {
    return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.n + '</td><td class="num">' + c.median_multiple + '×</td></tr>';
  }).join('');

  /* ---------- first paint ---------- */

  render();
  if (P.detail) {
    showTab('board');
    openDetail(P.detail);
  }
})();
