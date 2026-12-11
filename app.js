// Creator Ads Panel: filters, ad details and notes.
// The default view is already in index.html (written by build.py); this script adds the rest.
(function () {
  const el = id => document.getElementById(id);
  const DATA = JSON.parse(el('panel-data').textContent || '{}');
  if (!DATA.ads) return;

  const ADS = DATA.ads.ads;
  const SNAP = DATA.ads.snapshot_date;
  const ROLES = (DATA.notes && DATA.notes.roles) || {};
  const NOTES = ((DATA.notes && DATA.notes.notes) || []).slice();
  const CREC = (DATA.creators && DATA.creators.creators) || {};
  const DAY = 86400000;
  const LS_KEY = 'creator-ads-panel-notes';
  let MODE = 'browser'; // 'server' when opened through serve.py

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = iso => { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; };
  const daysLive = iso => Math.max(0, Math.round((Date.parse(SNAP) - Date.parse(iso)) / DAY));
  const liveText = d => d === 0 ? 'Started today' : d + (d === 1 ? ' day' : ' days') + ' live';
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const TYPE = { creator: 'Creator', brand: 'Brand', 'sub-brand': 'Sub-brand', partner: 'Partner', unknown: 'Other' };
  const nameOf = a => a.partner_type === 'creator' ? a.partner : a.advertiser;
  const mediaText = a => a.media === 'video' ? 'Video' + (a.video_length ? ' ' + a.video_length : '') : 'Image';
  const byId = {}; ADS.forEach(a => { byId[a.library_id] = a; });
  // One retry for a missing image, then fall back to the placeholder (on GitHub Pages there are no images).
  const RETRY = "if(!this.dataset.r){this.dataset.r=1;this.src+='?r'}else{this.remove()}";

  // ---- notes -------------------------------------------------------------
  const localNotes = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; } };
  let notesByAd = {};
  function indexNotes() {
    notesByAd = {};
    NOTES.concat(MODE === 'browser' ? localNotes() : []).forEach(n => { (notesByAd[n.library_id] = notesByAd[n.library_id] || []).push(n); });
  }
  const notesOf = id => notesByAd[id] || [];
  indexNotes();

  // ---- creators ----------------------------------------------------------
  const creatorAds = ADS.filter(a => a.partner_type === 'creator');
  const creatorNames = [...new Set(creatorAds.map(a => a.partner))];
  function creatorStats(name) {
    const list = creatorAds.filter(a => a.partner === name);
    const s = slug(name);
    return {
      name, list, ads: list.length,
      video: list.filter(a => a.media === 'video').length,
      image: list.filter(a => a.media === 'image').length,
      best: Math.min(...list.map(a => a.rank)),
      first: list.map(a => a.started).sort()[0],
      own: list.filter(a => a.landing_page.includes(s)).length,
      notes: list.reduce((n, a) => n + notesOf(a.library_id).length, 0),
    };
  }

  // ---- state & filters ---------------------------------------------------
  const DEFAULT = { type: 'all', q: '', creator: '', media: 'all', lp: '', started: 'all', notes: 'all', sort: 'rank' };
  const state = Object.assign({}, DEFAULT);
  let shown = ADS.slice();

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = ADS.filter(a =>
      (state.type === 'all' || a.partner_type === state.type) &&
      (!state.creator || a.partner === state.creator) &&
      (state.media === 'all' || a.media === state.media) &&
      (!state.lp || a.landing_page === state.lp) &&
      (state.started === 'all' || (state.started === '7' ? daysLive(a.started) <= 7 : daysLive(a.started) > 7)) &&
      (state.notes === 'all' || (state.notes === 'with' ? notesOf(a.library_id).length > 0 : notesOf(a.library_id).length === 0)) &&
      (!q || (a.advertiser + ' ' + a.text + ' ' + a.landing_page).toLowerCase().includes(q))
    );
    if (state.sort === 'longest') list = list.slice().sort((x, y) => x.started.localeCompare(y.started) || x.rank - y.rank);
    else if (state.sort === 'newest') list = list.slice().sort((x, y) => y.started.localeCompare(x.started) || x.rank - y.rank);
    else list = list.slice().sort((x, y) => x.rank - y.rank);
    return list;
  }

  function thumbInner(a) {
    const video = a.media === 'video';
    return '<span class="ph"><b>' + (video ? '▶' : '▢') + '</b>' + esc(mediaText(a)) + '</span>' +
      '<img src="data/thumbs/' + esc(a.library_id) + '.jpg" alt="" loading="lazy" onerror="' + RETRY + '">';
  }

  function cardHtml(a) {
    const video = a.media === 'video';
    const n = notesOf(a.library_id).length;
    return '<article class="card" data-id="' + esc(a.library_id) + '" tabindex="0">' +
      '<div class="cthumb">' + thumbInner(a) +
        '<span class="cbadge ' + esc(a.partner_type) + '">' + esc(TYPE[a.partner_type] || a.partner_type) + '</span>' +
        (video && a.video_length ? '<span class="len">' + esc(a.video_length) + '</span>' : '') +
        (n ? '<span class="nbadge">' + n + (n === 1 ? ' note' : ' notes') + '</span>' : '') +
      '</div>' +
      '<div class="cname">' + esc(nameOf(a)) + '</div>' +
      '<div class="cmeta">' + fmtDate(a.started) + ' · ' + (video ? 'Video' : 'Image') + '</div>' +
      '<div class="cmeta">' + liveText(daysLive(a.started)) + ' · #' + a.rank + '</div>' +
      '</article>';
  }

  function renderTypes() {
    const counts = { all: ADS.length };
    ADS.forEach(a => { counts[a.partner_type] = (counts[a.partner_type] || 0) + 1; });
    el('types').innerHTML = [['all', 'All'], ['creator', 'Creator'], ['brand', 'Brand'], ['sub-brand', 'Sub-brand']]
      .filter(([k]) => counts[k])
      .map(([k, l]) => '<button class="chip" data-type="' + k + '" aria-pressed="' + (state.type === k) + '">' + l + ' <span>' + counts[k] + '</span></button>')
      .join('');
  }

  function renderGrid() {
    shown = filtered();
    el('count').textContent = 'Showing ' + shown.length + ' of ' + ADS.length + ' ads';
    el('grid').innerHTML = shown.map(cardHtml).join('') || '<p class="hint">No ads match these filters.</p>';
  }

  function renderCreators() {
    el('creators').innerHTML = creatorNames.map(creatorStats)
      .sort((x, y) => y.ads - x.ads || x.best - y.best)
      .map(c =>
        '<tr data-creator="' + esc(c.name) + '" tabindex="0"><td>' + esc(c.name) + '</td>' +
        '<td class="num">' + c.ads + '</td><td class="num">' + c.video + '</td><td class="num">' + c.image + '</td>' +
        '<td class="num">#' + c.best + '</td><td>' + fmtDate(c.first) + '</td><td class="num">' + daysLive(c.first) + ' days</td>' +
        '<td>' + (c.own ? '<span class="yes">Yes, ' + c.own + ' of ' + c.ads + ' ads</span>' : '<span style="color:var(--text-3)">No</span>') + '</td>' +
        '<td class="num">' + c.notes + '</td></tr>'
      ).join('');
  }

  function fillSelects() {
    el('f-creator').innerHTML = '<option value="">All</option>' + creatorNames.map(creatorStats)
      .sort((x, y) => y.ads - x.ads || x.name.localeCompare(y.name))
      .map(c => '<option value="' + esc(c.name) + '">' + esc(c.name) + ' (' + c.ads + ')</option>').join('');
    const lps = {}; ADS.forEach(a => { lps[a.landing_page] = (lps[a.landing_page] || 0) + 1; });
    el('f-lp').innerHTML = '<option value="">All</option>' + Object.entries(lps).sort((x, y) => y[1] - x[1])
      .map(([lp, n]) => '<option value="' + esc(lp) + '">' + esc(lp.replace(/^[^/]+\/pages\//, '')) + ' (' + n + ')</option>').join('');
  }

  function syncControls() {
    el('q').value = state.q;
    el('f-creator').value = state.creator;
    el('f-media').value = state.media;
    el('f-lp').value = state.lp;
    el('f-started').value = state.started;
    el('f-notes').value = state.notes;
    el('f-sort').value = state.sort;
  }

  function update() { renderTypes(); renderGrid(); renderCreators(); syncControls(); }

  // ---- drawer ------------------------------------------------------------
  let nav = [], cur = -1;

  function creatorBox(name, currentId) {
    const c = creatorStats(name);
    const rec = CREC[name];
    const otherNotes = [];
    c.list.filter(x => x.library_id !== currentId).forEach(x => notesOf(x.library_id).forEach(n => otherNotes.push({ n, a: x })));
    const otherHtml = otherNotes.length
      ? '<dt>Notes on other ads</dt><dd>' + otherNotes.map(({ n, a }) =>
          '<div class="onote"><button class="linkbtn" data-open="' + esc(a.library_id) + '">#' + a.rank + '</button> ' +
          '<span class="role ' + esc(n.role) + '"><i></i>' + esc(ROLES[n.role] || n.role) + '</span> ' +
          esc(n.text.length > 140 ? n.text.slice(0, 140) + '…' : n.text) + '</div>').join('') + '</dd>'
      : '';
    return '<details class="box" open><summary>About this creator: ' + esc(name) + '</summary>' +
      (rec && rec.key_rule ? '<p class="key">' + esc(rec.key_rule) + '</p>' : '') +
      '<dl class="kv">' +
        '<dt>Ads running</dt><dd>' + c.ads + ' (video ' + c.video + ', image ' + c.image + ')</dd>' +
        '<dt>First started</dt><dd>' + fmtDate(c.first) + ' · ' + liveText(daysLive(c.first)) + '</dd>' +
        '<dt>Own landing page</dt><dd>' + (c.own ? 'Yes, ' + c.own + ' of ' + c.ads + ' ads' : 'No') + '</dd>' +
        (rec && rec.rights ? '<dt>Usage rights</dt><dd>' + esc(rec.rights) + '</dd>' : '') +
        (rec && rec.notes ? '<dt>What to know</dt><dd>' + esc(rec.notes) + '</dd>' : '') +
        otherHtml +
      '</dl>' +
      (rec ? (rec.example ? '<p class="muted">Example record (fictional).</p>' : '') :
        '<p class="muted">No creator record yet. When a note mentions usage rights or a rule for this creator, Claude Code adds it here.</p>') +
      '</details>';
  }

  function noteHtml(n) {
    return '<div class="note"><span class="role ' + esc(n.role) + '"><i></i>' + esc(ROLES[n.role] || n.role) + '</span>' +
      '<span class="date">' + (n.date ? fmtDate(n.date) : '') + '</span>' +
      (n.example ? '<span class="tag">example</span>' : '') +
      (n.local ? '<span class="tag">only in this browser</span>' : '') +
      (n.status === 'new' && !n.local ? '<span class="tag">new</span>' : '') +
      '<p>' + esc(n.text) + '</p>' +
      (n.status === 'processed' && n.outcome ? '<div class="outcome">Done: ' + esc(n.outcome) + '</div>' : '') +
      '</div>';
  }

  function drawerHtml(a) {
    const d = daysLive(a.started);
    const notes = notesOf(a.library_id);
    const others = a.partner_type === 'creator' ? creatorAds.filter(x => x.partner === a.partner && x.library_id !== a.library_id) : [];
    const versions = a.multiple_versions ? 'Multiple versions' : 'One version';
    const same = a.same_creative_count ? a.same_creative_count + ' ads use this creative and text' : '';
    const roleOpts = Object.keys(ROLES).map(k => '<option value="' + esc(k) + '">' + esc(ROLES[k]) + '</option>').join('');
    const hint = MODE === 'server'
      ? 'Saved to data/notes.json. Claude Code picks it up when you ask it to look at the notes.'
      : 'Demo: your note stays in this browser only.';
    return (a.partner_type === 'creator' ? creatorBox(a.partner, a.library_id) : '') +
      '<div class="adblock">' +
        '<a class="thumb big" href="' + esc(a.ad_library_url) + '" target="_blank" rel="noopener" aria-label="Open this ad in the Ad Library">' + thumbInner(a) +
          (a.media === 'video' && a.video_length ? '<span class="len">' + esc(a.video_length) + '</span>' : '') + '</a>' +
        '<dl class="kv">' +
          '<dt>Ad</dt><dd><a href="' + esc(a.ad_library_url) + '" target="_blank" rel="noopener">Open in Ad Library ↗</a></dd>' +
          '<dt>Library ID</dt><dd><code>' + esc(a.library_id) + '</code><button class="copy" data-copy="' + esc(a.library_id) + '">Copy</button></dd>' +
          '<dt>Advertiser</dt><dd>' + esc(a.advertiser) + '</dd>' +
          '<dt>Type</dt><dd>' + esc(TYPE[a.partner_type] || a.partner_type) + '</dd>' +
          '<dt>Media</dt><dd>' + esc(mediaText(a)) + '</dd>' +
          '<dt>Started</dt><dd>' + fmtDate(a.started) + '</dd>' +
          '<dt>Landing page</dt><dd><a href="https://' + esc(a.landing_page) + '" target="_blank" rel="noopener">' + esc(a.landing_page) + '</a></dd>' +
        '</dl>' +
      '</div>' +
      '<details class="textbox" open><summary>Ad text</summary><div class="body">' +
        a.text.split(' | ').map(esc).join('<br>') +
        '<p class="muted">Cut at about 260 characters. The full text is in the Ad Library.</p></div></details>' +
      '<h4>What the Ad Library shows</h4>' +
      '<div class="rtiles">' +
        '<div class="rtile"><div class="num">' + d + (d === 1 ? ' day' : ' days') + '</div><div class="sub">live since ' + fmtDate(a.started) + '</div></div>' +
        '<div class="rtile"><div class="num">#' + a.rank + '</div><div class="sub">position of ' + ADS.length + ' (impressions order)</div></div>' +
        '<div class="rtile"><div class="num">' + (a.multiple_versions ? 'Multi' : 'Single') + '</div><div class="sub">' + esc(versions) + (same ? ' · ' + esc(same) : '') + '</div></div>' +
      '</div>' +
      (others.length ? '<h4>Other ads from ' + esc(a.partner) + '</h4><div class="mini">' +
        others.map(o => '<button data-open="' + esc(o.library_id) + '" title="#' + o.rank + ' · ' + fmtDate(o.started) + '"><span class="thumb">' + thumbInner(o) + '</span></button>').join('') +
        '</div>' : '') +
      '<h4>Notes</h4>' +
      '<div id="dnotes">' + (notes.length ? notes.map(noteHtml).join('') : '<p class="muted" style="margin-top:0">No notes yet.</p>') + '</div>' +
      '<form class="noteform" id="noteform">' +
        '<div class="frm"><label class="flabel" for="nrole">Role</label><select id="nrole" name="role">' + roleOpts + '</select></div>' +
        '<textarea name="text" required maxlength="2000" placeholder="Your note on this ad: use it in ads? Which product? Anything to cut?"></textarea>' +
        '<div class="frm"><button type="submit" class="primary">Add note</button><span class="savehint" id="savehint">' + esc(hint) + '</span></div>' +
      '</form>';
  }

  function show(i) {
    cur = i;
    const a = nav[cur];
    el('dtitle').textContent = nameOf(a) + ' · ' + fmtDate(a.started);
    el('dbody').innerHTML = drawerHtml(a);
    el('dbody').scrollTop = 0;
    el('prev').disabled = cur <= 0;
    el('next').disabled = cur >= nav.length - 1;
  }

  function openAd(id, list) {
    nav = list && list.length ? list : shown;
    let i = nav.findIndex(a => a.library_id === id);
    if (i < 0) { nav = [byId[id]]; i = 0; }
    el('drawer').hidden = false;
    el('backdrop').hidden = false;
    show(i);
  }

  function closeDrawer() { el('drawer').hidden = true; el('backdrop').hidden = true; }

  async function addNote(a, role, text, hintEl) {
    const note = { library_id: a.library_id, role, text, date: new Date().toISOString().slice(0, 10) };
    if (MODE === 'server') {
      const r = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(note) });
      if (!r.ok) throw new Error(await r.text());
      NOTES.push(await r.json());
    } else {
      const list = localNotes();
      list.push(Object.assign({ id: 'local-' + Date.now(), local: true, status: 'new' }, note));
      localStorage.setItem(LS_KEY, JSON.stringify(list));
    }
    indexNotes();
    renderGrid();
    renderCreators();
  }

  // ---- events ------------------------------------------------------------
  el('types').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (!b) return; state.type = b.dataset.type; if (state.type !== 'creator' && state.type !== 'all') state.creator = ''; update(); });
  el('q').addEventListener('input', e => { state.q = e.target.value; renderGrid(); });
  [['f-creator', 'creator'], ['f-media', 'media'], ['f-lp', 'lp'], ['f-started', 'started'], ['f-notes', 'notes'], ['f-sort', 'sort']].forEach(([id, key]) =>
    el(id).addEventListener('change', e => { state[key] = e.target.value; if (key === 'creator' && state.creator) state.type = 'creator'; update(); }));
  el('clear').addEventListener('click', () => { Object.assign(state, DEFAULT); update(); });

  const openFromCard = e => { const c = e.target.closest('.card'); if (c) openAd(c.dataset.id); };
  el('grid').addEventListener('click', openFromCard);
  el('grid').addEventListener('keydown', e => { if (e.key === 'Enter') openFromCard(e); });

  const pickCreator = tr => { state.creator = tr.dataset.creator; state.type = 'creator'; update(); el('filters').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  el('creators').addEventListener('click', e => { const tr = e.target.closest('tr'); if (tr) pickCreator(tr); });
  el('creators').addEventListener('keydown', e => { const tr = e.target.closest('tr'); if (tr && e.key === 'Enter') pickCreator(tr); });

  el('prev').addEventListener('click', () => { if (cur > 0) show(cur - 1); });
  el('next').addEventListener('click', () => { if (cur < nav.length - 1) show(cur + 1); });
  el('close').addEventListener('click', closeDrawer);
  el('backdrop').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', e => {
    if (el('drawer').hidden) return;
    if (e.key === 'Escape') closeDrawer();
    const typing = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if (!typing && e.key === 'ArrowLeft' && cur > 0) show(cur - 1);
    if (!typing && e.key === 'ArrowRight' && cur < nav.length - 1) show(cur + 1);
  });

  el('dbody').addEventListener('click', e => {
    const cp = e.target.closest('[data-copy]');
    if (cp) {
      const v = cp.dataset.copy;
      (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => { cp.textContent = 'Copied'; }, () => { cp.textContent = v; });
      return;
    }
    const op = e.target.closest('[data-open]');
    if (op) { const a = nav[cur]; openAd(op.dataset.open, creatorAds.filter(x => x.partner === a.partner)); }
  });

  el('dbody').addEventListener('submit', async e => {
    if (e.target.id !== 'noteform') return;
    e.preventDefault();
    const f = e.target;
    const text = f.text.value.trim();
    if (!text) return;
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await addNote(nav[cur], f.role.value, text);
      show(cur);
    } catch (err) {
      btn.disabled = false;
      el('savehint').textContent = 'Could not save the note: ' + err.message;
    }
  });

  // ---- start -------------------------------------------------------------
  fillSelects();
  update();
  fetch('api/ping').then(r => r.ok ? r.json() : null).then(j => {
    if (j && j.ok) { MODE = 'server'; indexNotes(); update(); }
  }).catch(() => {});
})();
