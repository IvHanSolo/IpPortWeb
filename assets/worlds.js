/* Ivan Philips Portfolio V2 — Split Page Worlds Runtime */
(() => {
  const WORLD = document.body.dataset.world || '';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ytId = u => (String(u || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/) || [])[1] || '';
  const ytEmbed = u => {
    const id = ytId(u);
    return id ? `https://www.youtube.com/embed/${id}?autoplay=0&rel=0` : u;
  };
  const ytThumb = o => (o.thumb || (ytId(o.embed) ? `https://i.ytimg.com/vi/${ytId(o.embed)}/hqdefault.jpg` : ''));

  const loadedFonts = new Set();
  const loadGFont = f => {
    if (!f || loadedFonts.has(f)) return;
    loadedFonts.add(f);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + '&display=swap';
    document.head.appendChild(l);
  };

  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  let pdfP = null;
  const loadPdf = () => pdfP || (pdfP = new Promise((ok, no) => {
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    const s = document.createElement('script');
    s.src = PDFJS + 'pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(window.pdfjsLib); };
    s.onerror = no;
    document.head.appendChild(s);
  }));

  const shuffleList = arr => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  /* ---- 1. Old-School YouTube (Videos: Coursework Ads & Visual Vignettes) ---- */
  function initYouTube(data) {
    const folders = (data.video?.folders || []).filter(f => !/^short films$/i.test(f.title));
    const rawAll = folders.flatMap(f => (f.items || []).map(x => ({ ...x, folder: f.title })));
    const all = shuffleList(rawAll);
    const scripts = data.writing?.items || [];
    const qs = new URLSearchParams(location.search);
    const qsFolder = qs.get('folder') || '';
    const qsPlay = qs.get('play') || '';

    let activeFolder = folders.find(f => f.title.toLowerCase() === qsFolder.toLowerCase())?.title || '';
    let activeIdx = qsPlay
      ? Math.max(0, all.findIndex(v => v.title.toLowerCase() === qsPlay.toLowerCase()))
      : (activeFolder ? Math.max(0, all.findIndex(v => v.folder === activeFolder)) : 0);
    let searchQ = '';

    const videoStats = {
      'Financial Management': { views: 4820, likes: 138 },
      Marketing: { views: 7190, likes: 214 },
      'Media Law': { views: 3940, likes: 112 },
      Coffee: { views: 9460, likes: 346 },
      'The Shortcut': { views: 12830, likes: 489 }
    };

    const videoThreads = {
      'Financial Management': [
        { user: '@FinClub_FLAME', color: '#167ac6', time: '1 year ago', text: 'Turning a finance syllabus concept into an actual ad pitch is super clean.' },
        { user: '@RohanK_MB', color: '#2e7d32', time: '9 months ago', text: 'Tight scripting on this one — gets the point across in seconds.' },
        { user: '@AdClassArchive', color: '#cc181e', time: '5 months ago', text: 'Way sharper pacing than standard coursework presentations.' }
      ],
      Marketing: [
        { user: '@BrandLabIN', color: '#cc181e', time: '1 year ago', text: 'Strong hook right out of the gate, classic spec-commercial energy.' },
        { user: '@MeeraVisuals', color: '#6a1b9a', time: '7 months ago', text: 'The product framing and comedic timing work really well together.' },
        { user: '@KabirEdits', color: '#00796b', time: '3 months ago', text: 'Clean cutdowns and audio mix on the punchline.' }
      ],
      'Media Law': [
        { user: '@MediaEthics101', color: '#1565c0', time: '11 months ago', text: 'Making Media Law feel watchable as a quick spot is no small feat.' },
        { user: '@SiddharthV', color: '#ef6c00', time: '6 months ago', text: 'Really clear premise — felt like a legit PSA campaign.' },
        { user: '@AnanyaScript', color: '#4527a0', time: '2 months ago', text: 'Short, punchy, and memorable.' }
      ],
      Coffee: [
        { user: '@MorningRoastCut', color: '#6d4c41', time: '1 year ago', text: 'The tactile sound design around the brew ritual makes the whole piece.' },
        { user: '@TaranColor', color: '#2e7d32', time: '8 months ago', text: 'Really cozy natural window tones and unhurried rhythm.' },
        { user: '@MinimalReels', color: '#cc181e', time: '4 months ago', text: 'Proves you only need one everyday moment to build a mood.' }
      ],
      'The Shortcut': [
        { user: '@NightCutFilms', color: '#111827', time: '1 year ago', text: 'That detour turn shifts the whole tone instantaneously — great micro-thriller!' },
        { user: '@AaravGaffer', color: '#b91c1c', time: '9 months ago', text: 'Low-light framing keeps the tension locked in right until the end.' },
        { user: '@ShortTakeMUM', color: '#167ac6', time: '3 months ago', text: 'Proof that tight editing beats runtime every time.' }
      ]
    };
    const extraComments = {};
    const likedMap = {};

    const root = document.getElementById('ytRoot');
    const draw = () => {
      const cur = all[activeIdx] || all[0];
      if (!cur) return;
      const filtered = all
        .map((v, i) => ({ v, i }))
        .filter(({ v }) => (!activeFolder || v.folder === activeFolder) && (!searchQ || `${v.title} ${v.desc || ''} ${v.folder}`.toLowerCase().includes(searchQ.toLowerCase())));

      const meta = videoStats[cur.title] || { views: 3250 + ((activeIdx * 917) % 6000), likes: 94 + ((activeIdx * 37) % 150) };
      const comments = [
        ...(extraComments[cur.title] || []),
        ...(videoThreads[cur.title] || [
          { user: '@MayaFrames', color: '#6a1b9a', time: '6 months ago', text: `Really liked the visual pacing in ${cur.title}.` },
          { user: '@IndieLensIN', color: '#ef6c00', time: '2 months ago', text: `Subscribed for more edits in ${cur.folder}!` }
        ])
      ];
      const matchingScript = scripts.find(s => s.title.toLowerCase() === cur.title.toLowerCase());
      const likes = meta.likes + (likedMap[cur.title] ? 1 : 0);
      const viewsStr = meta.views.toLocaleString('en-US');

      root.innerHTML = `
        <div>
          <div class="yt-stage"><iframe src="${esc(ytEmbed(cur.embed))}" title="${esc(cur.title)}" allowfullscreen></iframe></div>
          <div class="yt-box">
            <h1 class="yt-title">${esc(cur.title)}${cur.date ? ` (${esc(String(cur.date).slice(0, 4))})` : ''}</h1>
            <div class="yt-meta-row">
              <div class="yt-chan">
                <img class="yt-avatar" src="images/profile.webp" alt="Ivan Philips">
                <div><b style="display:block">Ivan Philips</b><span style="font-size:.78rem;color:#666">${esc(cur.folder)} · ${esc(viewsStr)} views</span></div>
                <span class="yt-sub-btn">Subscribed</span>
              </div>
              <div style="display:flex;gap:.45rem;flex-wrap:wrap">
                <button type="button" id="ytLike" class="yt-act-btn${likedMap[cur.title] ? ' on' : ''}">👍 ${likes}</button>
                ${matchingScript ? `<a class="yt-act-btn" href="writing.html?script=${encodeURIComponent(matchingScript.title)}">Read Script ↗</a>` : ''}
              </div>
            </div>
            <p class="yt-desc">${esc(cur.desc || 'Audio-visual project by Ivan Philips.')}</p>
          </div>
          <div class="yt-box">
            <b style="display:block;margin-bottom:.35rem">${comments.length} Comments</b>
            <form id="ytCmtForm" class="yt-cmt-form">
              <input id="ytCmtUser" type="text" placeholder="@YourHandle" maxlength="20" style="width:140px" required>
              <input id="ytCmtText" type="text" placeholder="Add a public comment..." maxlength="140" style="flex:1;min-width:180px" required>
              <button type="submit" class="yt-act-btn" style="background:#167ac6;color:#fff;border-color:#167ac6">Comment</button>
            </form>
            <div class="yt-cmt-list">
              ${comments.map(c => `<div class="yt-cmt">
                <span class="yt-cavatar" style="background:${c.color}">${esc(c.user.replace('@', '').slice(0, 1).toUpperCase())}</span>
                <div><b style="font-size:.82rem">${esc(c.user)}</b> <span style="font-size:.75rem;color:#777">${esc(c.time)}</span><div style="margin-top:.15rem">${esc(c.text)}</div></div>
              </div>`).join('')}
            </div>
          </div>
        </div>
        <aside>
          <div class="yt-chips">
            <button type="button" class="yt-chip${!activeFolder ? ' on' : ''}" data-yf="">All (${all.length})</button>
            ${folders.map(f => `<button type="button" class="yt-chip${activeFolder === f.title ? ' on' : ''}" data-yf="${esc(f.title)}">${esc(f.title)}</button>`).join('')}
          </div>
          <div class="yt-box" style="margin-top:0">
            <b style="display:block;margin-bottom:.6rem;font-size:.88rem;color:#555">${searchQ ? `Search Results (${filtered.length})` : 'Up Next Queue'}</b>
            <div class="yt-next-list">
              ${filtered.length ? filtered.map(({ v, i }) => `<button type="button" class="yt-next-item${i === activeIdx ? ' on' : ''}" data-yidx="${i}">
                <img src="${esc(ytThumb(v))}" alt="${esc(v.title)}">
                <div><b>${esc(v.title)}</b><span>${esc(v.folder)}</span></div>
              </button>`).join('') : '<p style="color:#777;margin:0">No matching videos.</p>'}
            </div>
          </div>
        </aside>`;

      document.getElementById('ytLike').onclick = () => { likedMap[cur.title] = !likedMap[cur.title]; draw(); };
      document.getElementById('ytCmtForm').onsubmit = e => {
        e.preventDefault();
        const u = document.getElementById('ytCmtUser').value.trim();
        const t = document.getElementById('ytCmtText').value.trim();
        if (!u || !t) return;
        extraComments[cur.title] = [{ user: u.startsWith('@') ? u : '@' + u, color: '#37474f', time: 'Just now', text: t }, ...(extraComments[cur.title] || [])];
        draw();
      };
      root.querySelectorAll('[data-yf]').forEach(b => b.onclick = () => { activeFolder = b.dataset.yf; draw(); });
      root.querySelectorAll('[data-yidx]').forEach(b => b.onclick = () => { activeIdx = +b.dataset.yidx; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    };

    const searchInput = document.getElementById('ytSearchIn');
    const searchForm = document.getElementById('ytSearchForm');
    if (searchInput) searchInput.oninput = () => { searchQ = searchInput.value.trim(); draw(); };
    if (searchForm) searchForm.onsubmit = e => { e.preventDefault(); searchQ = searchInput.value.trim(); draw(); };
    draw();
  }

  /* ---- 2. Noire Scroll-Reveal Graphic Novel (CSM) ---- */
  function initCsm(data) {
    const grp = (data.other || []).find(g => g.title === 'CSM');
    const items = grp?.items || [];
    const teaser = items[0] || { title: 'CSM', src: 'images/csm/csm-teaser.webp', desc: grp?.desc || '' };
    const notes = items[1] || { title: 'Concept Notes', src: 'images/csm/csm-concept-notes.webp', desc: '' };

    document.getElementById('csmRoot').innerHTML = `
      <section class="csm-hero" id="csmTop">
        <div>
          <p style="margin:0 0 .8rem;color:#f87171;letter-spacing:.22em;text-transform:uppercase;font-size:.78rem">Detective Noire · Graphic Novel</p>
          <img class="csm-title-img" src="${esc(teaser.src)}" alt="${esc(teaser.title)}">
          <h1 class="csm-h1">CSM</h1>
          <p style="max-width:52ch;margin:0 auto 1.2rem;color:rgba(241,236,225,.75)">${esc(teaser.desc || grp?.desc || '')}</p>
          <a href="#csmStory" class="world-pill" style="background:#b91c1c;border-color:#b91c1c;color:#fff">↓ Scroll Case File</a>
        </div>
      </section>
      <section class="csm-band" id="csmStory">
        <div class="csm-split">
          <div class="csm-sticky">
            <p style="color:#f87171;text-transform:uppercase;letter-spacing:.14em;font-size:.75rem;margin:0 0 .4rem">01 · Case Dossier</p>
            <h2 style="margin:0 0 .8rem;font:400 clamp(1.8rem,4vw,2.8rem)/1.05 'Anton',sans-serif;text-transform:uppercase">An Ongoing 5-Year Collaboration</h2>
            <p style="color:rgba(241,236,225,.78)">Written by Ivan Philips and illustrated by Soumitra Lovalekar. As you scroll down this page, panels, scene boards, and visual beats unfold progressively.</p>
          </div>
          <div>
            <article class="csm-panel csm-reveal">
              <img src="${esc(teaser.src)}" alt="CSM Title Artwork">
              <p style="margin:.65rem 0 0;font-size:.86rem;color:rgba(241,236,225,.72)"><b>Title Card:</b> Setting the monochrome noir atmosphere and detective tone.</p>
            </article>
            <article class="csm-panel csm-reveal">
              <img src="${esc(notes.src)}" alt="${esc(notes.title)}">
              <p style="margin:.65rem 0 0;font-size:.86rem;color:rgba(241,236,225,.72)"><b>${esc(notes.title)}:</b> ${esc(notes.desc || 'Storyboards, character sheets, and scene notes pinned during development.')}</p>
            </article>
          </div>
        </div>
      </section>
      <section class="csm-band" id="csmCredits">
        <p style="color:#f87171;text-transform:uppercase;letter-spacing:.14em;font-size:.75rem;margin:0 0 .5rem">02 · Creative Team</p>
        <h2 style="margin:0 0 1rem;font:400 2rem/1.1 'Anton',sans-serif;text-transform:uppercase">Credits &amp; Related Worlds</h2>
        <div style="display:flex;flex-wrap:wrap;gap:.75rem">
          <a href="album-art.html" class="world-pill">Album Art Player →</a>
          <a href="artwork.html" class="world-pill">Artwork →</a>
          <a href="writing.html" class="world-pill">Written Works →</a>
        </div>
      </section>`;

    const menuBtn = document.getElementById('csmMenuBtn');
    const drawer = document.getElementById('csmDrawer');
    const closeBtn = document.getElementById('csmDrawerClose');
    if (menuBtn && drawer) {
      menuBtn.onclick = () => { drawer.hidden = false; };
      closeBtn.onclick = () => { drawer.hidden = true; };
      drawer.querySelectorAll('a').forEach(a => a.onclick = () => { drawer.hidden = true; });
    }

    const bar = document.getElementById('csmBar');
    window.addEventListener('scroll', () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar && max > 0) bar.style.width = Math.min(100, (window.scrollY / max) * 100) + '%';
    });

    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) en.target.classList.add('shown'); });
    }, { threshold: 0.15 });
    document.querySelectorAll('.csm-reveal').forEach(el => io.observe(el));
  }

  /* ---- 3. Spotify / Music Player (Album Art) ---- */
  function initAlbumPlayer(data) {
    const grp = (data.other || []).find(g => g.title === 'Album Art');
    const albums = grp?.items || [];
    let alIdx = 0;
    let trackIdx = 0;
    let playing = false;

    const railList = document.getElementById('spotRailList');
    const canvas = document.getElementById('spotCanvas');
    const bar = document.getElementById('spotBar');

    const draw = () => {
      const al = albums[alIdx];
      if (!al) return;
      loadGFont(al.font);
      const pal = al.palette && al.palette.length ? al.palette : ['#2d3a4b', '#121212', '#1db954'];
      const tracks = Array.isArray(al.tracks) && al.tracks.length ? al.tracks : [al.title];
      if (trackIdx >= tracks.length) trackIdx = 0;

      canvas.style.background = `linear-gradient(180deg, ${pal[0]}55 0%, #121212 340px)`;
      railList.innerHTML = albums.map((a, i) => `
        <button type="button" class="spot-rail-btn${i === alIdx ? ' on' : ''}" data-sal="${i}">
          <img src="${esc(a.thumb || a.src)}" alt="${esc(a.title)}">
          <div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.title)}</b><span style="font-size:.74rem;opacity:.65">${esc(a.date || 'Concept')}</span></div>
        </button>`).join('');

      canvas.innerHTML = `
        <div class="spot-hero">
          <img class="spot-cover" src="${esc(al.src)}" alt="${esc(al.title)}">
          <div style="min-width:0;flex:1">
            <span style="text-transform:uppercase;font-size:.74rem;letter-spacing:.14em;color:#b3b3b3">Concept Album Sleeve${al.date ? ` · ${esc(al.date)}` : ''}</span>
            <h1 style="margin:.25rem 0 .35rem;font-size:clamp(2rem,4.5vw,3.4rem);line-height:1.05${al.font ? `;font-family:'${esc(al.font)}',Georgia,serif` : ''}">${esc(al.title)}</h1>
            <p style="margin:0;color:#d4d4d4">${esc(al.artist || 'Ivan Philips')} · ${tracks.length} tracks · Custom Typeface: ${esc(al.font || 'System')}</p>
            <div class="spot-swatches">${pal.map(c => `<i style="background:${esc(c)}" title="${esc(c)}"></i>`).join('')}</div>
          </div>
        </div>
        <p style="color:#b3b3b3;max-width:65ch;margin:1rem 0">${esc(al.desc || '')}</p>
        <div class="spot-tracks">
          ${tracks.map((tr, k) => `<button type="button" class="spot-row${k === trackIdx ? ' on' : ''}" data-str="${k}">
            <span>${k === trackIdx && playing ? '♫' : k + 1}</span>
            <span>${esc(tr)}</span>
            <span style="color:#9a9a9a;font-variant-numeric:tabular-nums">0${2 + (k % 3)}:${String(12 + ((k * 17) % 45)).padStart(2, '0')}</span>
          </button>`).join('')}
        </div>
        <h2 style="margin:1.5rem 0 .9rem;font-size:1.15rem">All Concept Covers (${albums.length})</h2>
        <div class="spot-grid">
          ${albums.map((a, i) => `<button type="button" class="spot-card${i === alIdx ? ' on' : ''}" data-sal="${i}">
            <img src="${esc(a.thumb || a.src)}" alt="${esc(a.title)}">
            <b style="display:block;font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.title)}</b>
            <span style="font-size:.78rem;color:#9a9a9a">${esc(a.artist || 'Ivan Philips')}</span>
          </button>`).join('')}
        </div>`;

      bar.innerHTML = `
        <div style="display:flex;align-items:center;gap:.75rem;min-width:0;flex:1">
          <img src="${esc(al.thumb || al.src)}" alt="" style="width:46px;height:46px;border-radius:4px;object-fit:cover;flex:none">
          <div style="min-width:0;flex:1"><b style="display:block;font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tracks[trackIdx])}</b><span style="display:block;font-size:.75rem;color:#a3a3a3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(al.title)} · ${esc(al.artist || 'Ivan Philips')}</span></div>
        </div>
        <div style="display:flex;align-items:center;gap:.85rem;flex:none">
          <button type="button" id="spotPrev" style="font-size:1rem">⏮</button>
          <button type="button" id="spotPlay" style="width:34px;height:34px;border-radius:50%;background:#1db954;color:#000;font-weight:800;display:grid;place-items:center">${playing ? '❚❚' : '▶'}</button>
          <button type="button" id="spotNext" style="font-size:1rem">⏭</button>
        </div>
        <div class="spot-bar-extra" style="display:flex;align-items:center;gap:.5rem;flex:none">
          <a href="photography.html" class="world-pill" style="font-size:.76rem;padding:.28rem .7rem">Images →</a>
        </div>`;

      document.querySelectorAll('[data-sal]').forEach(b => b.onclick = () => { alIdx = +b.dataset.sal; trackIdx = 0; draw(); });
      document.querySelectorAll('[data-str]').forEach(b => b.onclick = () => { trackIdx = +b.dataset.str; playing = true; draw(); });
      document.getElementById('spotPlay').onclick = () => { playing = !playing; draw(); };
      document.getElementById('spotPrev').onclick = () => { alIdx = (alIdx - 1 + albums.length) % albums.length; trackIdx = 0; draw(); };
      document.getElementById('spotNext').onclick = () => { alIdx = (alIdx + 1) % albums.length; trackIdx = 0; draw(); };
    };
    draw();
  }

  /* ---- 4. Online Library & Webreader (Written Works) ---- */
  function initWebreader(data) {
    const items = data.writing?.items || [];
    const qsScript = new URLSearchParams(location.search).get('script') || '';
    const qsIdx = qsScript ? items.findIndex(x => x.title.toLowerCase() === qsScript.toLowerCase()) : -1;
    let activeIdx = qsIdx >= 0 ? qsIdx : 0;
    let viewMode = qsIdx >= 0 ? 'reader' : 'shelf';
    let focusIdx = 0;
    let rTheme = 'warm';
    let fontSize = 17;

    const spineStyles = [
      { bg: '#5e1a24', w: 72, h: 336 },
      { bg: '#1d3c34', w: 62, h: 308 },
      { bg: '#22314a', w: 68, h: 326 },
      { bg: '#734a22', w: 58, h: 294 },
      { bg: '#27262c', w: 66, h: 318 }
    ];

    const drawer = document.getElementById('rdrDrawer');
    const docEl = document.getElementById('rdrDoc');
    const backShelfBtn = document.getElementById('rdrBackShelf');
    const smallBtn = document.getElementById('rdrSmall');
    const bigBtn = document.getElementById('rdrBig');

    const updatePreview = idx => {
      const box = document.getElementById('libPreview');
      const it = items[idx];
      if (!box || !it) return;
      box.innerHTML = `
        <div style="min-width:0;flex:1">
          <div style="font:600 .72rem/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.12em;color:#c2410c">${esc((it.tags || []).join(' · ') || 'Script')}</div>
          <strong style="display:block;font-size:1.2rem;margin:.2rem 0">${esc(it.title)}</strong>
          <p style="margin:0;font-size:.9rem;opacity:.8">${esc(it.desc || '')}</p>
        </div>
        <button type="button" class="world-pill" id="libOpenBtn" style="background:#c2410c;border-color:#c2410c;color:#fff">Read ${esc(it.title)} →</button>`;
      document.getElementById('libOpenBtn').onclick = () => { activeIdx = idx; viewMode = 'reader'; draw(); window.scrollTo({ top: 0 }); };
    };

    const draw = () => {
      document.body.dataset.rtheme = rTheme;
      const inReader = viewMode === 'reader';
      if (backShelfBtn) backShelfBtn.hidden = !inReader;
      if (smallBtn) smallBtn.hidden = !inReader;
      if (bigBtn) bigBtn.hidden = !inReader;
      docEl.classList.toggle('is-library', !inReader);

      document.getElementById('rdrDrawerList').innerHTML = items.map((it, i) => `
        <button type="button" data-ridx="${i}" style="display:block;width:100%;text-align:left;padding:.55rem .65rem;border-radius:6px;margin-bottom:.35rem;border:1px solid rgba(128,128,128,.22);background:${inReader && i === activeIdx ? 'rgba(194,65,12,.14)' : 'transparent'}">
          <b style="display:block">${esc(it.title)}</b>
          <small style="opacity:.7">${esc((it.tags || []).join(' · '))}</small>
        </button>`).join('');

      drawer.querySelectorAll('[data-ridx]').forEach(b => {
        b.onclick = () => { activeIdx = +b.dataset.ridx; viewMode = 'reader'; drawer.classList.remove('open'); draw(); window.scrollTo({ top: 0 }); };
      });

      if (!inReader) {
        docEl.style.fontSize = '16px';
        docEl.innerHTML = `
          <div class="lib-head">
            <p style="margin:0;color:#c2410c;font:600 .76rem/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.16em">Scripts &amp; Stories</p>
            <h1>Written Works Library</h1>
            <p>Pull any spine off the shelf to open its pages.</p>
          </div>
          <div class="lib-stage">
            <div class="lib-shelf" role="list" aria-label="Book spines">
              ${items.map((it, i) => {
                const st = spineStyles[i % spineStyles.length];
                return `<button type="button" class="lib-spine" role="listitem" data-spine="${i}" style="--sc:${st.bg};--sw:${st.w}px;--sh:${st.h}px" aria-label="Open ${esc(it.title)}">
                  <span class="lib-band"></span>
                  <span class="lib-num">0${i + 1}</span>
                  <span class="lib-title">${esc(it.title)}</span>
                  <span class="lib-band"></span>
                  <span class="lib-author">I.P.</span>
                </button>`;
              }).join('')}
            </div>
            <div class="lib-ledge" aria-hidden="true"></div>
          </div>
          <div class="lib-preview" id="libPreview"></div>`;

        updatePreview(focusIdx);
        docEl.querySelectorAll('[data-spine]').forEach(sp => {
          const i = +sp.dataset.spine;
          sp.onmouseenter = () => { focusIdx = i; updatePreview(i); };
          sp.onfocus = () => { focusIdx = i; updatePreview(i); };
          sp.onclick = () => { activeIdx = i; viewMode = 'reader'; draw(); window.scrollTo({ top: 0 }); };
        });
        return;
      }

      const cur = items[activeIdx];
      if (!cur) return;

      docEl.style.fontSize = fontSize + 'px';
      docEl.innerHTML = `
        <p style="margin:0;color:#c2410c;font:600 .78rem/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.14em">${esc((cur.tags || []).join(' · '))}</p>
        <h1 style="margin:.35rem 0 .6rem;font-size:clamp(2rem,5vw,3.1rem);line-height:1.08">${esc(cur.title)}</h1>
        <p style="margin:0 0 1rem;opacity:.82">${esc(cur.desc || '')}</p>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.25rem;font-family:system-ui,sans-serif">
          ${cur.pdf ? `<a class="world-pill" href="${esc(cur.pdf)}" download>Download PDF</a>` : ''}
          ${cur.watch ? `<a class="world-pill" href="short-films.html?play=${encodeURIComponent(cur.title)}">Watch Film ↗</a>` : ''}
          <a class="world-pill" href="https://substack.com/@ivanphilips" target="_blank" rel="noopener">Substack ↗</a>
        </div>
        <div class="rdr-pages" id="rdrPages"><p style="opacity:.7">Loading script pages inline...</p></div>`;

      const pagesEl = document.getElementById('rdrPages');
      if (cur.pdf) {
        loadPdf().then(lib => lib.getDocument({ url: cur.pdf, disableRange: true, disableStream: true }).promise)
          .then(async pdf => {
            if (!pagesEl.isConnected) return;
            pagesEl.innerHTML = '';
            const w = Math.min(pagesEl.clientWidth || 720, 760);
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            for (let p = 1; p <= pdf.numPages; p++) {
              if (!pagesEl.isConnected) return;
              const page = await pdf.getPage(p);
              const vp0 = page.getViewport({ scale: 1 });
              const vp = page.getViewport({ scale: (w / vp0.width) * dpr });
              const c = document.createElement('canvas');
              c.width = vp.width;
              c.height = vp.height;
              pagesEl.appendChild(c);
              await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            }
          })
          .catch(() => {
            if (pagesEl.isConnected) pagesEl.innerHTML = `<iframe src="${esc(cur.pdf)}" style="width:100%;height:78dvh;border:0;border-radius:6px"></iframe>`;
          });
      }
    };

    if (backShelfBtn) backShelfBtn.onclick = () => { viewMode = 'shelf'; draw(); window.scrollTo({ top: 0 }); };
    document.getElementById('rdrDrawerBtn').onclick = () => drawer.classList.toggle('open');
    document.getElementById('rdrDrawerClose').onclick = () => drawer.classList.remove('open');
    document.querySelectorAll('[data-rth]').forEach(b => b.onclick = () => { rTheme = b.dataset.rth; draw(); });
    if (smallBtn) smallBtn.onclick = () => { fontSize = Math.max(14, fontSize - 2); docEl.style.fontSize = fontSize + 'px'; };
    if (bigBtn) bigBtn.onclick = () => { fontSize = Math.min(24, fontSize + 2); docEl.style.fontSize = fontSize + 'px'; };
    draw();
  }

  /* ---- 5. Editorial Magazine (About Me) ---- */
  function initEditorialAbout(data) {
    const a = data.about || {};
    const body = data.pages?.about?.body || '';
    const renderEntry = e => `<div style="margin-bottom:1.1rem">
      <b style="display:block;font-size:1.02rem">${esc(e.role)}</b>
      <span style="font-size:.9rem;color:#555">${[e.org, e.when].filter(Boolean).map(esc).join(' · ')}</span>
      ${e.note ? `<p style="margin:.25rem 0 0;color:#555;font-size:.92rem">${esc(e.note)}</p>` : ''}
      ${(e.points || []).length ? `<ul style="margin:.35rem 0 0;padding-left:1.15rem;color:#333">${e.points.map(pt => `<li>${esc(pt)}</li>`).join('')}</ul>` : ''}
    </div>`;

    document.getElementById('edRoot').innerHTML = `
      <aside class="ed-side">
        <img src="${esc(a.photo || 'images/profile.webp')}" alt="Ivan Philips">
        <div class="ed-accent" style="font-weight:700;font-size:.86rem;letter-spacing:.04em;text-transform:uppercase">${esc(a.headline || '')}</div>
        <p style="margin:.55rem 0 .85rem;font-size:.92rem">${esc(a.brief || '')}</p>
        <div style="border-top:1px solid rgba(20,20,19,.15);padding-top:.7rem;font-size:.85rem;display:grid;gap:.35rem">
          <div><b>Email:</b> <a href="mailto:${esc(a.email || '')}" style="text-decoration:underline">${esc(a.email || '')}</a></div>
          <div><b>Phone:</b> <a href="tel:${esc(String(a.phone || '').replace(/[^+\d]/g, ''))}" style="text-decoration:underline">${esc(a.phone || '')}</a></div>
          <div><b>Instagram:</b> <a href="https://instagram.com/${esc(String(a.instagram || '').replace('@', ''))}" target="_blank" rel="noopener" style="text-decoration:underline">@${esc(String(a.instagram || '').replace('@', ''))}</a></div>
          <div><b>Location:</b> ${esc(a.location || '')}</div>
        </div>
      </aside>
      <div>
        <section id="edSummary">
          <p style="text-transform:uppercase;letter-spacing:.14em;font-size:.76rem;color:#1d4ed8;margin:0 0 .35rem">Profile</p>
          <h1 style="margin:0 0 .8rem;font:400 clamp(2.4rem,5vw,4rem)/.98 'Playfair Display',Georgia,serif">Ivan Philips</h1>
          <p style="font-size:1.08rem;line-height:1.7;margin:0">${esc(body)}</p>
        </section>
        <section class="ed-sec" id="edEdu"><h2>Education</h2>${(a.education || []).map(renderEntry).join('')}</section>
        ${(a.work || []).map((g, i) => `<section class="ed-sec" id="edGrp${i}">
          <h2>${esc(g.title)}</h2>
          ${(g.items || []).map(renderEntry).join('')}
          ${(g.tags || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:.45rem">${g.tags.map(t => `<span style="padding:.25rem .72rem;border:1px solid #141413;border-radius:999px;font-size:.84rem;background:#fff">${esc(t)}</span>`).join('')}</div>` : ''}
        </section>`).join('')}
      </div>`;
  }

  /* ---- 6. Typographic Dedication Wall (Special Thanks) ---- */
  function initDedicationThanks(data) {
    const items = data.thanks || [];
    const groups = [];
    let cur = null, sub = null;
    items.forEach(it => {
      if (it.h) { cur = { title: it.h, rows: [], subs: [] }; sub = null; groups.push(cur); }
      else if (it.n && it.g && !it.r) { sub = { title: it.n, rows: [] }; cur.subs.push(sub); }
      else if (it.n) { (sub || cur).rows.push(it); }
    });
    document.getElementById('dedMain').innerHTML = groups.map(grp => `
      <section class="ded-sec" id="ded-${esc(grp.title.toLowerCase())}">
        <h2>${esc(grp.title)}</h2>
        ${grp.rows.length ? `<div class="ded-grid">${grp.rows.map(r => `<article class="ded-card"><h3>${esc(r.n)}</h3>${r.r ? `<p>${esc(r.r)}</p>` : ''}</article>`).join('')}</div>` : ''}
        ${grp.subs.map(s => `<h3 style="margin:1.5rem 0 .8rem;font:400 1.4rem/1.1 'CF Kenjiro',Georgia,serif;color:#9a7b4f">${esc(s.title)}</h3>
          <div class="ded-grid">${s.rows.map(r => `<article class="ded-card"><h3>${esc(r.n)}</h3>${r.r ? `<p>${esc(r.r)}</p>` : ''}</article>`).join('')}</div>`).join('')}
      </section>`).join('') + `
      <section class="ded-sec" id="ded-type">
        <h2>Typeface Credits</h2>
        <div class="ded-grid">
          <article class="ded-card"><h3>Kenjiro (CF Kenjiro Demo)</h3><p>Indotype (Creatifont Studios)</p></article>
          <article class="ded-card"><h3>Logreto (Logreto Demo)</h3><p>Ghina Luthfiarieska — Font Liner (Fontliner)</p></article>
        </div>
      </section>`;
  }

  /* ---- 7. Academic Coursework Dossier (Assignments) ---- */
  function initAssignments(data) {
    const grp = (data.other || []).find(g => g.title === 'Assignments');
    const items = grp?.items || [];
    const root = document.getElementById('asgnList');
    const modal = document.getElementById('asgnModal');
    const modalTitle = document.getElementById('asgnModalTitle');
    const modalPages = document.getElementById('asgnModalPages');
    const modalDl = document.getElementById('asgnModalDl');

    root.innerHTML = items.map((it, idx) => `
      <article class="asgn-row">
        ${it.cover ? `<img src="${esc(it.cover)}" alt="${esc(it.title)}">` : `<div style="width:170px;height:122px;border-radius:4px;background:#ece9f5;display:grid;place-items:center;font-weight:700;color:#5b21b6">PDF</div>`}
        <div>
          <span style="font:600 .74rem/1 'Courier Prime',monospace;text-transform:uppercase;letter-spacing:.12em;color:#5b21b6">Dossier 0${idx + 1} · Coursework</span>
          <h2 style="margin:.25rem 0 .35rem;font:400 1.45rem/1.12 'Playfair Display',Georgia,serif">${esc(it.title)}</h2>
          <p style="margin:0;color:#4e4a59;font-size:.94rem">${esc(it.desc || '')}</p>
        </div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button type="button" class="world-pill" data-asgn-read="${idx}" style="background:#5b21b6;border-color:#5b21b6;color:#fff">Read PDF</button>
          <a class="world-pill" href="${esc(it.src)}" download>Download</a>
        </div>
      </article>`).join('');

    root.querySelectorAll('[data-asgn-read]').forEach(btn => {
      btn.onclick = () => {
        const it = items[+btn.dataset.asgnRead];
        if (!it) return;
        modalTitle.textContent = it.title;
        modalDl.href = it.src;
        modalPages.innerHTML = '<p style="color:#555">Rendering document pages...</p>';
        modal.hidden = false;
        loadPdf()
          .then(lib => lib.getDocument({ url: it.src, disableRange: true, disableStream: true }).promise)
          .then(async pdf => {
            if (modal.hidden) return;
            modalPages.innerHTML = '';
            const w = Math.min(modalPages.clientWidth || 780, 860);
            for (let p = 1; p <= pdf.numPages; p++) {
              if (modal.hidden) return;
              const page = await pdf.getPage(p);
              const vp0 = page.getViewport({ scale: 1 });
              const vp = page.getViewport({ scale: w / vp0.width });
              const c = document.createElement('canvas');
              c.width = vp.width;
              c.height = vp.height;
              c.style.cssText = 'width:100%;height:auto;display:block;margin-bottom:1rem;border-radius:4px;box-shadow:0 4px 16px rgba(0,0,0,.1)';
              modalPages.appendChild(c);
              await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            }
          })
          .catch(() => {
            modalPages.innerHTML = `<iframe src="${esc(it.src)}" style="width:100%;height:72dvh;border:0"></iframe>`;
          });
      };
    });

    const closeBtn = document.getElementById('asgnModalClose');
    if (closeBtn) closeBtn.onclick = () => { modal.hidden = true; modalPages.innerHTML = ''; };
    if (modal) modal.onclick = e => { if (e.target === modal) { modal.hidden = true; modalPages.innerHTML = ''; } };
  }

  /* ---- 8. Listening Room (Music) ---- */
  function initMusic() {
    const cues = [
      { title: 'Late Night Tape Loop 01', tag: 'Demo · Sound Experiment', dur: '02:48', desc: 'Placeholder slot for original ambient soundscapes, demos, and vocal takes.' },
      { title: 'Scene Underscore — Noir Sketch', tag: 'Score Study', dur: '03:15', desc: 'Placeholder slot for film score cues and rhythmic experiments.' },
      { title: 'Curated Playlists & Influences', tag: 'Listening Log', dur: '—', desc: 'Ready to embed Spotify / SoundCloud / audio files cleanly in this listening room.' }
    ];
    let cur = 0;
    let spinning = false;
    const eq = document.getElementById('musEq');
    const titleEl = document.getElementById('musTitle');
    const descEl = document.getElementById('musDesc');
    const btnEl = document.getElementById('musToggle');
    const listEl = document.getElementById('musTracks');

    const draw = () => {
      const c = cues[cur];
      titleEl.textContent = c.title;
      descEl.textContent = c.desc;
      eq.classList.toggle('paused', !spinning);
      btnEl.textContent = spinning ? '❚❚ Pause Visualizer' : '▶ Test Deck Visualizer';
      listEl.innerHTML = cues.map((item, i) => `
        <button type="button" class="mus-track${i === cur ? ' on' : ''}" data-mtrack="${i}">
          <span style="color:#e11d48;font-weight:700">${i === cur && spinning ? '♫' : `0${i + 1}`}</span>
          <span><b style="display:block">${esc(item.title)}</b><small style="color:#9ca3af">${esc(item.tag)}</small></span>
          <span style="color:#9ca3af;font-family:monospace">${esc(item.dur)}</span>
        </button>`).join('');
      listEl.querySelectorAll('[data-mtrack]').forEach(b => b.onclick = () => { cur = +b.dataset.mtrack; spinning = true; draw(); });
    };
    btnEl.onclick = () => { spinning = !spinning; draw(); };
    draw();
  }

  /* ---- 9. OTT Streaming Catalogue (Short Films: Samsara & Moksh) ---- */
  function initShortFilmsOtt(data) {
    const sf = (data.video?.folders || []).find(f => /^short films$/i.test(f.title));
    const films = (sf?.items || []).slice();
    const scripts = data.writing?.items || [];
    const qsPlay = new URLSearchParams(location.search).get('play') || '';
    const ordered = qsPlay ? films : shuffleList(films);
    let activeIdx = qsPlay ? Math.max(0, ordered.findIndex(f => f.title.toLowerCase() === qsPlay.toLowerCase())) : 0;
    let isPlaying = false;

    const ottTags = {
      Samsara: { tag: 'THRILLER · MARATHI · ST. XAVIER’S MUMBAI', meta: '2023 · Short Film · Vanava Production' },
      Moksh: { tag: 'DRAMA · PSYCHOLOGICAL · NARRATIVE SHORT', meta: 'Narrative Short Film' }
    };

    const root = document.getElementById('ottRoot');
    const draw = () => {
      const cur = ordered[activeIdx] || ordered[0];
      if (!cur) return;
      const thumb = ytThumb(cur);
      const script = scripts.find(s => s.title.toLowerCase() === cur.title.toLowerCase());
      const info = ottTags[cur.title] || { tag: 'SHORT FILM', meta: cur.date || 'Narrative Short' };

      root.innerHTML = `
        ${isPlaying ? `
          <section class="ott-stage-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem;flex-wrap:wrap;gap:.5rem">
              <div><strong style="font:400 1.5rem/1 'Anton',sans-serif;letter-spacing:.03em;text-transform:uppercase">${esc(cur.title)}</strong> <span style="color:#a1a1aa;font-size:.86rem">· ${esc(info.meta)}</span></div>
              <div style="display:flex;gap:.5rem">
                ${script ? `<a href="writing.html?script=${encodeURIComponent(script.title)}" class="world-pill">Read Screenplay ↗</a>` : ''}
                <button type="button" id="ottExitPlay" class="world-pill" style="background:#e50914;border-color:#e50914;color:#fff">× Exit Player</button>
              </div>
            </div>
            <div class="ott-stage"><iframe src="${esc(ytEmbed(cur.embed).replace('autoplay=0', 'autoplay=1'))}" title="${esc(cur.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
          </section>
        ` : `
          <section class="ott-hero">
            ${thumb ? `<img class="ott-bg" src="${esc(thumb)}" alt="${esc(cur.title)}">` : ''}
            <div class="ott-scrim"></div>
            <div class="ott-hero-body">
              <p class="ott-kicker"><span>●</span> ${esc(info.tag)}</p>
              <h1 class="ott-title">${esc(cur.title)}</h1>
              <p style="margin:0 0 .45rem;font-size:.88rem;color:#d4d4d8;font-weight:600">${esc(info.meta)}</p>
              <p style="margin:0;color:#e4e4e7;max-width:56ch">${esc(cur.desc || '')}</p>
              <div class="ott-actions">
                <button type="button" id="ottPlayBtn" class="ott-play-btn">▶ Play Film</button>
                ${script ? `<a href="writing.html?script=${encodeURIComponent(script.title)}" class="ott-sec-btn">+ Read Screenplay ↗</a>` : ''}
              </div>
            </div>
          </section>
        `}
        <section class="ott-shelf">
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:.5rem">
            <h2 style="margin:0;font-size:1.2rem;font-weight:700">Selected Short Films (${ordered.length})</h2>
            <span style="font-size:.82rem;color:#a1a1aa">Select a film to stream or inspect screenplay notes</span>
          </div>
          <div class="ott-cards">
            ${ordered.map((film, i) => {
              const fThumb = ytThumb(film);
              const fInfo = ottTags[film.title] || { meta: 'Short Film' };
              return `<button type="button" class="ott-card${i === activeIdx ? ' on' : ''}" data-ott-idx="${i}">
                ${fThumb ? `<img src="${esc(fThumb)}" alt="${esc(film.title)}">` : ''}
                <span class="ott-tag">${i === activeIdx ? (isPlaying ? 'Now Streaming' : 'Featured') : 'Watch'}</span>
                <div class="ott-card-cap">
                  <strong style="font:400 1.45rem/1.05 'Anton',sans-serif;letter-spacing:.03em;text-transform:uppercase">${esc(film.title)}</strong>
                  <span style="font-size:.8rem;color:#d4d4d8;margin-top:.2rem">${esc(fInfo.meta)}</span>
                </div>
              </button>`;
            }).join('')}
          </div>
        </section>`;

      const playBtn = document.getElementById('ottPlayBtn');
      if (playBtn) playBtn.onclick = () => { isPlaying = true; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      const exitBtn = document.getElementById('ottExitPlay');
      if (exitBtn) exitBtn.onclick = () => { isPlaying = false; draw(); };
      root.querySelectorAll('[data-ott-idx]').forEach(btn => {
        btn.onclick = () => {
          activeIdx = +btn.dataset.ottIdx;
          isPlaying = false;
          draw();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      });
    };
    draw();
  }

  fetch('content.json')
    .then(r => r.json())
    .then(data => {
      if (WORLD === 'yt') initYouTube(data);
      else if (WORLD === 'ott') initShortFilmsOtt(data);
      else if (WORLD === 'csm') initCsm(data);
      else if (WORLD === 'spot') initAlbumPlayer(data);
      else if (WORLD === 'reader') initWebreader(data);
      else if (WORLD === 'ed') initEditorialAbout(data);
      else if (WORLD === 'ded') initDedicationThanks(data);
      else if (WORLD === 'asgn') initAssignments(data);
      else if (WORLD === 'mus') initMusic();
    })
    .catch(() => {
      if (WORLD === 'mus') initMusic();
    });
})();
