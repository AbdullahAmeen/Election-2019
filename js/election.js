(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var features = window.PROVINCES.features;
  var P = features.map(function (f) { return f.properties; });
  var byName = {};
  P.forEach(function (p) {
    byName[p.name] = p;
    p.g = p.ghani / p.votes; p.a = p.abdullah / p.votes; p.o = p.others / p.votes;
    p.lead = p.g - p.a;
  });
  var sum = function (k) { return P.reduce(function (t, p) { return t + p[k]; }, 0); };
  var T = { votes: sum('votes'), ghani: sum('ghani') };
  var byVotes = P.slice().sort(function (a, b) { return b.votes - a.votes; });

  var num = function (n) { return n.toLocaleString('en-US'); };
  var pct = function (x) { return (x * 100).toFixed(1) + '%'; };
  var pts = function (p) { return (Math.abs(p.lead) * 100).toFixed(1) + ' points'; };
  var leader = function (p) { return p.lead > 0 ? 'Ghani' : 'Abdullah'; };

  var mode = 'lead', selected = null, dari = false;

  /* ---------- Colours: each returns the name of a CSS variable ---------- */
  function step(x, breaks) { var i = 0; while (i < breaks.length && x >= breaks[i]) i++; return i; }
  function colour(p) {
    if (mode === 'lead') return (p.lead > 0 ? '--g' : '--a') + [1, 3, 4, 5][step(Math.abs(p.lead), [.1, .3, .6])];
    if (mode === 'votes') return '--v' + (1 + step(p.votes, [10000, 30000, 60000, 100000]));
    if (mode === 'ghani') return '--g' + (1 + step(p.g, [.2, .4, .6, .8]));
    if (mode === 'abdullah') return '--a' + (1 + step(p.a, [.2, .4, .6, .8]));
    return '--land';
  }

  /* ---------- Map ---------- */
  var map = L.map('map', { zoomSnap: 0, zoomDelta: .5, attributionControl: false, scrollWheelZoom: false, zoomControl: false, maxBoundsViscosity: .8 });
  L.control.zoom({ position: 'topleft' }).addTo(map);
  map.createPane('bubbles').style.zIndex = 450;
  map.createPane('names').style.zIndex = 500;       // above the bubbles, below the tooltip
  map.getPane('names').style.pointerEvents = 'none';

  function tip(p) {
    return '<b>' + p.name + '</b><br>' + leader(p) + ' led by ' + pts(p) +
      '<br>Ghani ' + pct(p.g) + ', Abdullah ' + pct(p.a) + '<br>' + num(p.votes) + ' votes';
  }
  var layers = {}, bubbles = {};
  // One tooltip shared by every province, so two can never be open together.
  var tooltip = L.tooltip({ className: 'tip', direction: 'auto', opacity: 1, offset: [14, 0] });
  var hovered = null;
  function hover(name, latlng) {
    hovered = name;
    outline();
    if (name) tooltip.setContent(tip(byName[name])).setLatLng(latlng).addTo(map); else tooltip.remove();
  }
  function wire(layer, p) {
    layer.on('click', function () { select(selected === p.name ? null : p.name); });
    if (!window.matchMedia('(hover: hover)').matches) return;   // on touch screens the panel shows the details
    layer.on('mouseover', function (e) { hover(p.name, e.latlng); });
    layer.on('mousemove', function (e) { tooltip.setLatLng(e.latlng); });
    layer.on('mouseout', function () { if (hovered === p.name) hover(null); });
  }
  var geo = L.geoJSON(window.PROVINCES, {
    style: { weight: 1, fillOpacity: 1, opacity: 1 },
    onEachFeature: function (f, l) { layers[f.properties.name] = l; wire(l, f.properties); }
  }).addTo(map);

  // Biggest first, so small bubbles stay on top and clickable.
  var bubbleGroup = L.layerGroup(byVotes.map(function (p) {
    var c = L.circleMarker([p.at[1], p.at[0]], { pane: 'bubbles', weight: 1.5, fillOpacity: .9, opacity: 1 });
    bubbles[p.name] = c; wire(c, p); return c;
  }));

  var bounds = geo.getBounds(), home = 6;
  function radius(p) { return Math.sqrt(p.votes / 349082) * map.getSize().x * .062 * Math.pow(2, (map.getZoom() - home) * .6); }

  // Outlines sit in their own layer above the provinces and ignore the mouse.
  map.createPane('outlines').style.zIndex = 420;
  var outlines = [0, 1].map(function () { return L.polygon([], { pane: 'outlines', interactive: false, fill: false }).addTo(map); });
  function outline() {
    [selected, hovered].forEach(function (name, i) {
      outlines[i].setLatLngs(name ? layers[name].getLatLngs() : []);
      outlines[i].getElement().style.stroke = 'var(--ink)';
      outlines[i].getElement().style.strokeWidth = i ? 1.8 : 3;
    });
    P.forEach(function (p) {
      var e = bubbles[p.name].getElement(), on = p.name === selected || p.name === hovered;
      if (e) { e.style.stroke = on ? 'var(--ink)' : 'var(--card)'; e.style.strokeWidth = on ? 2.5 : 1.5; }
    });
  }

  /* Labels: largest provinces first, skipping any that do not fit or would collide. */
  var labels = L.layerGroup().addTo(map);
  var ruler = document.createElement('canvas').getContext('2d');
  function drawLabels() {
    labels.clearLayers();
    ruler.font = '600 12px Instrument, Vazirmatn, sans-serif';
    var placed = [];
    P.slice().sort(function (a, b) { return (b.name === selected) - (a.name === selected) || (mode === 'bubbles' ? b.votes - a.votes : b.km2 - a.km2); }).forEach(function (p) {
      var text = dari ? p.dari : p.name, w = ruler.measureText(text).width + 6;
      var b = layers[p.name].getBounds();
      var room = map.latLngToLayerPoint(b.getSouthEast()).x - map.latLngToLayerPoint(b.getNorthWest()).x;
      if (w > room * 1.15 && p.name !== selected && mode !== 'bubbles') return;
      var c = map.latLngToLayerPoint([p.at[1], p.at[0]]), dy = 0, fill = colour(p);
      var ink = /[45]$/.test(fill) ? '--card' : '--ink';
      if (mode === 'bubbles') {                     // inside a big bubble, below a small one
        var r = radius(p);
        if (r * 2 > w + 4) { ink = '--on'; fill = p.lead > 0 ? '--ghani' : '--abdullah'; } else dy = r + 9;
      }
      var box = [c.x - w / 2, c.y + dy - 8, c.x + w / 2, c.y + dy + 8];
      if (placed.some(function (q) { return box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]; })) return;
      placed.push(box);
      L.marker([p.at[1], p.at[0]], { interactive: false, keyboard: false, pane: 'names',
        icon: L.divIcon({ className: 'plabel', iconSize: [0, 0], html: '<span style="top:' + dy + 'px;color:var(' + ink + ');--halo:var(' + fill + ')">' + text + '</span>' }) }).addTo(labels);
    });
  }

  function paint() {
    if (mode === 'bubbles') bubbleGroup.addTo(map); else bubbleGroup.remove();
    P.forEach(function (p) {
      var e = layers[p.name].getElement();
      e.style.fill = 'var(' + colour(p) + ')'; e.style.stroke = 'var(--card)';
      if (mode === 'bubbles') {
        bubbles[p.name].setRadius(radius(p));
        bubbles[p.name].getElement().style.fill = p.lead > 0 ? 'var(--ghani)' : 'var(--abdullah)';
      }
    });
    outline(); legend(); drawLabels();
  }

  function legend() {
    var h = '';
    var cells = function (v, steps) { return steps.map(function (s) { return '<i style="background:var(--' + v + s + ')"></i>'; }).join(''); };
    var caps = function (a) { return a.map(function (t) { return '<small>' + t + '</small>'; }).join(''); };
    if (mode === 'lead') {
      h = '<b>Lead, in percentage points</b><div class="row"><span>Ghani</span>' + cells('g', [1, 3, 4, 5]) + '</div>' +
        '<div class="row"><span>Abdullah</span>' + cells('a', [1, 3, 4, 5]) + '</div>' +
        '<div class="row"><span></span>' + caps(['0–10', '10–30', '30–60', '60+']) + '</div>';
    } else if (mode === 'bubbles') {
      h = '<b>Votes cast</b><div class="sizes">' + [10000, 100000, 300000].map(function (v) {
        var d = 2 * radius({ votes: v });
        return '<span><i style="width:' + d + 'px;height:' + d + 'px"></i><small>' + num(v) + '</small></span>';
      }).join('') + '</div><span><i class="key sg"></i>Ghani led</span> &nbsp; <span><i class="key sa"></i>Abdullah led</span>';
    } else {
      var votes = mode === 'votes';
      h = '<b>' + (votes ? 'Votes cast' : (mode === 'ghani' ? 'Ghani' : 'Abdullah') + '’s share of the vote') + '</b><div class="row seq">' +
        cells(votes ? 'v' : mode[0], [1, 2, 3, 4, 5]) + '</div><div class="row seq">' +
        caps(votes ? ['Under 10k', '10–30k', '30–60k', '60–100k', '100k+'] : ['0–20%', '20–40%', '40–60%', '60–80%', '80%+']) + '</div>';
    }
    $('legend').innerHTML = h;
  }

  function fit() {
    map.invalidateSize({ animate: false });
    map.setMinZoom(0);
    var small = map.getSize().x < 600;
    var pad = small ? [10, 10] : [24, 24];
    home = map.getBoundsZoom(bounds, false, L.point(pad[0] * 2, pad[1] * 2));
    map.setView(bounds.getCenter(), home, { animate: false });
    map.setMinZoom(home); map.setMaxZoom(home + 4);
    map.setMaxBounds(bounds.pad(.35));
    touchDrag();
  }
  // On phones a one-finger swipe scrolls the page until the map is zoomed in.
  function touchDrag() {
    if (!L.Browser.mobile) return;
    if (map.getZoom() > home + .1) map.dragging.enable(); else map.dragging.disable();
  }
  map.on('zoomend', function () { touchDrag(); if (mode === 'bubbles') paint(); else drawLabels(); });

  /* Mouse wheel: one half-level step per notch, centred on the pointer.
     At the zoom limits the wheel is left alone, so the page scrolls normally. */
  (function () {
    var STEP = .5, NOTCH = 100, RESET = 250, acc = 0, last = 0, target = null, anchor = null;
    function apply() {
      if (target === null || map._animatingZoom) return;
      if (Math.abs(map.getZoom() - target) < .01) { target = null; return; }
      map.setZoomAround(anchor, target);
    }
    map.on('zoomend', apply);
    map.getContainer().addEventListener('wheel', function (e) {
      var from = target !== null ? target : map.getZoom();
      if (e.deltaY > 0 ? from <= map.getMinZoom() + .01 : from >= map.getMaxZoom() - .01) { acc = 0; return; }
      e.preventDefault();
      var now = Date.now();
      if (now - last > RESET) acc = 0;
      last = now;
      acc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY;
      var notches = acc > 0 ? Math.floor(acc / NOTCH) : Math.ceil(acc / NOTCH);
      if (!notches) return;
      acc -= notches * NOTCH;
      target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), from - notches * STEP));
      anchor = map.mouseEventToContainerPoint(e);
      apply();
    }, { passive: false });
  })();

  /* ---------- Side panel ---------- */
  function bar(name, share, votes, cls) {
    return '<div><div class="top"><span>' + name + '</span><small>' + num(votes) + ' votes</small><b>' + pct(share) + '</b></div>' +
      '<div class="track"><i class="' + cls + '" style="width:' + share * 100 + '%"></i></div></div>';
  }
  function row(k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function panel() {
    var p = byName[selected], h;
    if (!p) {
      var ab = sum('abdullah'), ot = sum('others');
      var close = P.slice().sort(function (a, b) { return Math.abs(a.lead) - Math.abs(b.lead); });
      h = '<div class="names"><h3>Afghanistan</h3><span class="fa" lang="fa" dir="rtl">افغانستان</span></div>' +
        '<p class="where">34 provinces</p><p class="verdict">Choose a province on the map to see how it voted.</p><div class="bars">' +
        bar('Ghani', T.ghani / T.votes, T.ghani, 'sg') + bar('Abdullah', ab / T.votes, ab, 'sa') + bar('Others', ot / T.votes, ot, 'so') + '</div><dl>' +
        row('Most votes', byVotes[0].name) + row('Fewest votes', byVotes[33].name) +
        row('Closest', close[0].name + ', ' + pts(close[0])) + row('Widest lead', close[33].name + ', ' + pts(close[33])) + '</dl>';
    } else {
      var without = (T.ghani - p.ghani) / (T.votes - p.votes);
      h = '<div class="names"><h3>' + p.name + '</h3><span class="fa" lang="fa" dir="rtl">' + p.dari + '</span></div>' +
        '<p class="where">' + p.region + ' region</p><p class="verdict">' + leader(p) + ' led by <strong>' + pts(p) + '</strong>, or ' +
        num(Math.abs(p.ghani - p.abdullah)) + ' votes.</p><div class="bars">' +
        bar('Ghani', p.g, p.ghani, 'sg') + bar('Abdullah', p.a, p.abdullah, 'sa') + bar('Others', p.o, p.others, 'so') + '</div><dl>' +
        row('Votes cast', num(p.votes)) + row('Share of national vote', pct(p.votes / T.votes)) +
        row('Rank by votes', (byVotes.indexOf(p) + 1) + ' of 34') + row('Area', num(p.km2) + ' km²') +
        row('Ghani nationally without it', (without * 100).toFixed(2) + '%') + '</dl>' +
        '<button type="button" class="link" id="clear">Back to all Afghanistan</button>';
    }
    $('panel').innerHTML = h;
    if (p) $('clear').onclick = function () { select(null); $('pick').focus({ preventScroll: true }); };
  }

  /* ---------- Comparison ---------- */
  var table = false;
  function rank() {
    var key = $('sort').value, reg = $('region').value;
    var list = P.filter(function (p) { return !reg || p.region === reg; }).sort(function (a, b) {
      return key === 'name' ? a.name.localeCompare(b.name) : key === 'others' ? b.o - a.o : b[key] - a[key];
    });
    $('rank').innerHTML = table
      ? '<div class="scroll"><table><thead><tr><th scope="col">Province</th><th scope="col">Region</th><th scope="col">Votes</th><th scope="col">Ghani</th><th scope="col">%</th><th scope="col">Abdullah</th><th scope="col">%</th><th scope="col">Others</th><th scope="col">%</th></tr></thead><tbody>' +
        list.map(function (p) {
          return '<tr><th scope="row">' + [p.name + '</th>', p.region, num(p.votes), num(p.ghani), pct(p.g), num(p.abdullah), pct(p.a), num(p.others), pct(p.o)].join('<td>') + '</tr>';
        }).join('') + '</tbody></table></div>'
      : '<div class="prow head" aria-hidden="true"><span>Province</span><span>Ghani</span><span></span><span>Abdullah</span><span>Votes cast</span></div>' +
        list.map(function (p) {
          return '<button type="button" class="prow" data-p="' + p.name + '" title="Others: ' + pct(p.o) + '" aria-label="' + p.name + ': Ghani ' + pct(p.g) + ', Abdullah ' + pct(p.a) + ', others ' + pct(p.o) + ', ' + num(p.votes) + ' votes">' +
            '<span class="n">' + p.name + '</span><span>' + Math.round(p.g * 100) + '%</span><span class="stack">' +
            '<i class="sg" style="flex:' + p.g + '"></i><i class="so" style="flex:' + p.o + '"></i><i class="sa" style="flex:' + p.a + '"></i></span>' +
            '<span>' + Math.round(p.a * 100) + '%</span><span>' + num(p.votes) + '</span></button>';
        }).join('');
    mark();
  }
  function mark() {
    document.querySelectorAll('button.prow').forEach(function (b) { b.classList.toggle('on', b.dataset.p === selected); });
  }

  /* ---------- Shared state ---------- */
  function select(name) {
    selected = name || null;
    outline();
    $('pick').value = selected || '';
    panel(); drawLabels(); mark();
  }
  function setMode(m) {
    mode = m;
    document.querySelectorAll('.modes button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m); });
    paint();
  }
  function goToMap() { $('explore').scrollIntoView({ block: 'start' }); }

  document.querySelectorAll('.modes button').forEach(function (b) { b.onclick = function () { setMode(b.dataset.mode); }; });
  document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { setMode(b.dataset.mode); select(b.dataset.go); goToMap(); }; });
  $('rank').onclick = function (e) { var b = e.target.closest('button.prow'); if (b) { select(b.dataset.p); goToMap(); } };
  $('pick').onchange = function () { select(this.value); };
  $('sort').onchange = $('region').onchange = rank;
  $('view').onclick = function () { table = !table; this.textContent = table ? 'Show bars' : 'Show vote counts'; rank(); };
  $('lang').onclick = function () {
    dari = !dari;
    this.textContent = dari ? 'English' : 'دری'; this.lang = dari ? 'en' : 'fa';
    this.setAttribute('aria-label', 'Show province names in ' + (dari ? 'English' : 'Dari'));
    drawLabels();
  };
  var root = document.documentElement;
  function themeText() { $('theme').textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'; }
  $('theme').onclick = function () {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    themeText();
  };

  var option = function (v) { return '<option>' + v + '</option>'; };
  $('pick').insertAdjacentHTML('beforeend', P.map(function (p) { return p.name; }).sort().map(option).join(''));
  $('region').insertAdjacentHTML('beforeend', P.map(function (p) { return p.region; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).sort().map(option).join(''));

  // Final results, 18 February 2020.
  var field = [['Gulbuddin Hekmatyar', 70241], ['Rahmatullah Nabil', 33919], ['Faramarz Tamanna', 18063], ['Sayed Noorullah Jalili', 15519], ['Abdul Latif Pedram', 12608], ['Enayatullah Hafiz', 11375], ['Mohammad Hakim Torsan', 6500], ['Ahmad Wali Massoud', 3942], ['Mohammad Shahab Hakimi', 3318], ['Ghulam Farooq Najrabi', 1608], ['Mohammad Hanif Atmar', 1567], ['Noor Rahman Lewal', 855]];
  $('field').innerHTML = field.map(function (c) {
    return '<div class="frow" title="' + (c[1] / 18239.48).toFixed(2) + '% of valid votes">' + c[0] + '<span><i style="width:' + c[1] / 70241 * 78 + '%"></i>' + num(c[1]) + '</span></div>';
  }).join('');

  themeText(); panel(); fit(); paint(); rank();
  if (document.fonts) document.fonts.ready.then(drawLabels);
  var timer, width = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === width) return;       // ignore phone toolbars showing and hiding
    width = window.innerWidth; clearTimeout(timer);
    timer = setTimeout(function () { fit(); paint(); }, 150);
  });
})();
