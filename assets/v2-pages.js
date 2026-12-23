/* Ivan Philips Portfolio V2 — Minimalist Pages & Two-Page Photobook */
(() => {
  const PAGE = document.body.dataset.v2Page || '';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- Monochrome Theme Sync ---- */
  function getTheme() {
    try {
      const s = localStorage.getItem('ipmode');
      if (s === 'light' || s === 'dark') return s;
    } catch (_) {}
    return 'light';
  }
  function applyTheme(mode, save = false) {
    const m = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.themeMode = m;
    const mc = document.querySelector('meta[name="theme-color"]');
    if (mc) mc.setAttribute('content', m === 'dark' ? '#070707' : '#f2f2ef');
    const btn = document.getElementById('bwToggle');
    if (btn) btn.textContent = m === 'dark' ? 'Paper: Black' : 'Paper: White';
    if (save) {
      try { localStorage.setItem('ipmode', m); } catch (_) {}
    }
  }
  applyTheme(getTheme(), false);

  /* ---- Shared Minimalist Top Header ---- */
  const NAV_LINKS = [
    ['desk', 'index.html', 'Desk'],
    ['writing', 'writing.html', 'Written Works'],
    ['photography', 'photography.html', 'Photobook'],
    ['video', 'video.html', 'Videos'],
    ['other', 'other-works.html', 'Work & Assignments'],
    ['about', 'about.html', 'About'],
    ['thanks', 'special-thanks.html', 'Thanks'],
    ['archive', 'archive.html', 'Archive']
  ];
  const hdr = document.getElementById('v2Hdr');
  if (hdr) {
    hdr.innerHTML = `
      <a class="v2-brand" href="index.html">IvanPhilips.com</a>
      <nav class="v2-nav" aria-label="Primary">
        ${NAV_LINKS.map(([k, h, lbl]) => `<a href="${h}"${PAGE === k ? ' aria-current="page"' : ''}>${lbl}</a>`).join('')}
      </nav>
      <button type="button" id="bwToggle" class="bw-pill"></button>`;
    applyTheme(getTheme(), false);
    document.getElementById('bwToggle').onclick = () => {
      const cur = document.documentElement.dataset.themeMode === 'dark' ? 'dark' : 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    };
  }

  /* ---- Shared Modal / Lightbox ---- */
  const backdrop = document.createElement('div');
  backdrop.className = 'v2-modal-backdrop';
  backdrop.innerHTML = `<div class="v2-modal" role="dialog" aria-modal="true">
    <div class="v2-modal-hdr">
      <div><p class="v2-kicker" id="mKicker"></p><h2 id="mTitle"></h2></div>
      <button type="button" class="v2-x" id="mClose" aria-label="Close">×</button>
    </div>
    <div id="mBody"></div>
  </div>`;
  document.body.appendChild(backdrop);

  const mKicker = document.getElementById('mKicker');
  const mTitle = document.getElementById('mTitle');
  const mBody = document.getElementById('mBody');
  const openModal = (kicker, title, html) => {
    mKicker.textContent = kicker;
    mTitle.textContent = title;
    mBody.innerHTML = html;
    backdrop.classList.add('open');
  };
  const closeModal = () => {
    backdrop.classList.remove('open');
    mBody.innerHTML = '';
  };
  document.getElementById('mClose').onclick = closeModal;
  backdrop.onclick = e => { if (e.target === backdrop) closeModal(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  /* ---- PDF.js Loader ---- */
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  let pdfPromise = null;
  const loadPdfJs = () => pdfPromise || (pdfPromise = new Promise((ok, no) => {
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    const s = document.createElement('script');
    s.src = PDFJS + 'pdf.min.js';
    s.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
      ok(window.pdfjsLib);
    };
    s.onerror = no;
    document.head.appendChild(s);
  }));

  function renderPdfThumbs() {
    document.querySelectorAll('[data-pdf-thumb]').forEach(box => {
      const url = box.dataset.pdfThumb;
      if (!url || box.dataset.done) return;
      box.dataset.done = '1';
      loadPdfJs()
        .then(lib => lib.getDocument({ url, disableRange: true, disableStream: true }).promise)
        .then(doc => doc.getPage(1))
        .then(pg => {
          const v0 = pg.getViewport({ scale: 1 });
          const vp = pg.getViewport({ scale: Math.min(2, 460 / v0.width) });
          const c = document.createElement('canvas');
          c.width = vp.width;
          c.height = vp.height;
          return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(() => {
            if (!box.isConnected) return;
            box.innerHTML = '';
            box.appendChild(c);
          });
        })
        .catch(() => {});
    });
  }

  function openPdfModal(kicker, title, url, desc, watchUrl) {
    openModal(
      kicker,
      title,
      `${desc ? `<p style="margin:.2rem 0 .7rem;color:var(--mut);font-size:.94rem">${esc(desc)}</p>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:.75rem">
        ${url ? `<a class="v2-btn primary" href="${esc(url)}" download>Download PDF</a>` : ''}
        ${watchUrl ? `<button type="button" class="v2-btn" id="watchLinked">Watch Film</button>` : ''}
      </div>
      <div class="v2-pdf-stage" id="pdfStage"><p style="color:var(--mut)">Loading PDF pages...</p></div>`
    );
    if (watchUrl) {
      document.getElementById('watchLinked').onclick = () => openVideoModal('Film', title, watchUrl, desc);
    }
    if (!url) return;
    const stage = document.getElementById('pdfStage');
    loadPdfJs()
      .then(lib => lib.getDocument({ url, disableRange: true, disableStream: true }).promise)
      .then(async doc => {
        if (!stage.isConnected) return;
        stage.innerHTML = '';
        const targetW = Math.min(stage.clientWidth || 620, 760);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        for (let i = 1; i <= doc.numPages; i++) {
          if (!stage.isConnected) return;
          const pg = await doc.getPage(i);
          const v0 = pg.getViewport({ scale: 1 });
          const vp = pg.getViewport({ scale: (targetW / v0.width) * dpr });
          const c = document.createElement('canvas');
          c.width = vp.width;
          c.height = vp.height;
          stage.appendChild(c);
          await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        }
      })
      .catch(() => {
        if (stage.isConnected) stage.innerHTML = `<iframe src="${esc(url)}" style="width:100%;height:70vh;border:0"></iframe>`;
      });
  }

  /* ---- Video Helpers ---- */
  const ytId = u => (String(u || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/) || [])[1] || '';
  const embedUrl = u => {
    const y = ytId(u);
    if (y) return `https://www.youtube.com/embed/${y}?autoplay=1&rel=0`;
    const v = (String(u || '').match(/vimeo\.com\/(?:video\/)?(\d+)/) || [])[1];
    return v ? `https://player.vimeo.com/video/${v}?autoplay=1` : u;
  };
  const thumbUrl = o => o.thumb || (o.embed && ytId(o.embed) ? `https://i.ytimg.com/vi/${ytId(o.embed)}/hqdefault.jpg` : '');

  function openVideoModal(kicker, title, url, desc, scriptItem) {
    openModal(
      kicker,
      title,
      `<div class="v2-video-wrap" style="margin:.6rem 0 .8rem"><iframe src="${esc(embedUrl(url))}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
      ${desc ? `<p style="margin:0 0 .7rem;color:var(--mut);font-size:.94rem">${esc(desc)}</p>` : ''}
      ${scriptItem?.pdf ? `<div style="display:flex;gap:.5rem"><button type="button" class="v2-btn" id="readLinkedScript">Read Script (PDF)</button></div>` : ''}`
    );
    if (scriptItem?.pdf) {
      document.getElementById('readLinkedScript').onclick = () => openPdfModal('Script', scriptItem.title, scriptItem.pdf, scriptItem.desc, scriptItem.watch);
    }
  }

  /* ---- Google Font & Album Art Poster ---- */
  const loadedFonts = new Set();
  const loadGFont = f => {
    if (!f || loadedFonts.has(f)) return;
    loadedFonts.add(f);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + '&display=swap';
    document.head.appendChild(l);
  };
  function posterMarkup(o) {
    loadGFont(o.font);
    const tr = Array.isArray(o.tracks) ? o.tracks : [];
    const half = tr.length > 12 ? 12 : Math.ceil(tr.length / 2);
    const ol = (arr, start) => arr.length ? `<ol style="counter-reset:t ${start - 1}">${arr.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '';
    const pal = (o.palette || ['#111111', '#444444', '#888888', '#bbbbbb', '#e3e3de']).map(c => `<i style="background:${esc(c)}"></i>`).join('');
    return `<article class="poster"><div class="pin">
      <div class="pcv"><img src="${esc(o.src)}" alt="${esc(o.title)}"></div>
      <div class="pbd"><div class="ptk">${ol(tr.slice(0, half), 1)}${ol(tr.slice(half), half + 1)}</div>
        <div><div class="psw">${pal}</div>${o.date ? `<p class="prd"><b>Released:</b> ${esc(o.date)}</p>` : ''}</div>
      </div>
      <div class="pft">${o.artist ? `<p class="pa">${esc(o.artist)}</p>` : ''}<p class="pt"${o.font ? ` style="font-family:'${esc(o.font)}',Georgia,serif"` : ''}>${esc(o.title)}</p></div>
      <span class="pwm">© Ivan Philips</span>
    </div></article>`;
  }

  /* ---- Page Renderers ---- */
  function renderWriting(data) {
    const items = data.writing?.items || [];
    const tags = [...new Set(items.flatMap(x => x.tags || []))];
    const root = document.getElementById('v2Main');
    root.innerHTML = `
      <div class="v2-hero">
        <h1>Written Works</h1>
        <p>${esc(data.pages?.writing?.lede || 'Scripts, screenplays, and pieces powered by your existing archive.')}</p>
        <div style="margin-top:1rem"><a class="v2-btn" href="https://substack.com/@ivanphilips" target="_blank" rel="noopener">Read on Substack ↗</a></div>
      </div>
      ${tags.length ? `<div class="v2-chips"><button type="button" class="v2-chip on" data-wf="">All</button>${tags.map(t => `<button type="button" class="v2-chip" data-wf="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      <div class="v2-grid" id="wGrid">
        ${items.map((it, idx) => `
          <article class="v2-card" data-tags="${esc((it.tags || []).join('|'))}">
            <div class="v2-thumb tall" ${it.pdf && !it.cover ? `data-pdf-thumb="${esc(it.pdf)}"` : ''}>
              ${it.cover ? `<img src="${esc(it.cover)}" alt="${esc(it.title)}">` : '<span style="color:var(--mut);font-size:.85rem">PDF</span>'}
            </div>
            ${(it.tags || []).length ? `<div class="v2-tags">${it.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
            <h3>${esc(it.title)}</h3>
            <p>${esc(it.desc || '')}</p>
            <div class="v2-card-actions">
              <button type="button" class="v2-btn primary" data-wread="${idx}">Read</button>
              ${it.pdf ? `<a class="v2-btn" href="${esc(it.pdf)}" download>PDF</a>` : ''}
            </div>
          </article>`).join('')}
      </div>`;

    renderPdfThumbs();
    root.querySelectorAll('[data-wf]').forEach(btn => {
      btn.onclick = () => {
        const f = btn.dataset.wf;
        root.querySelectorAll('[data-wf]').forEach(b => b.classList.toggle('on', b === btn));
        root.querySelectorAll('#wGrid .v2-card').forEach(c => {
          c.hidden = Boolean(f && !c.dataset.tags.split('|').includes(f));
        });
      };
    });
    root.querySelectorAll('[data-wread]').forEach(btn => {
      btn.onclick = () => {
        const it = items[+btn.dataset.wread];
        openPdfModal('Script', it.title, it.pdf, it.desc, it.watch);
      };
    });
  }

  function renderVideo(data) {
    const folders = data.video?.folders || [];
    const scripts = data.writing?.items || [];
    const findScript = title => scripts.find(s => s.title && s.title.toLowerCase() === String(title || '').toLowerCase());
    const sr = data.video?.showreel;
    const all = folders.flatMap(f => (f.items || []).map(x => ({ ...x, folder: f.title })));
    const qs = new URLSearchParams(location.search);
    const playParam = qs.get('play') || '';
    const match = playParam ? all.find(v => v.title.toLowerCase() === playParam.toLowerCase()) : null;
    const initialFolder = qs.get('folder') || (match ? match.folder : '');
    const root = document.getElementById('v2Main');

    const srHtml = sr && typeof sr === 'object' && sr.embed
      ? `<section class="v2-showreel"><p class="v2-kicker" style="margin-bottom:.4rem">${esc(sr.title || 'Showreel')}</p><div class="v2-video-wrap"><iframe src="${esc(embedUrl(sr.embed).replace('autoplay=1', 'autoplay=0'))}" title="Showreel" allowfullscreen></iframe></div></section>`
      : '';

    root.innerHTML = `
      <div class="v2-hero">
        <h1>Videos</h1>
        <p>${esc(data.pages?.video?.lede || 'Classwork ads, short films, and visual experiments.')}</p>
      </div>
      ${srHtml}
      <div class="v2-chips"><button type="button" class="v2-chip${!initialFolder ? ' on' : ''}" data-vf="">All</button>${folders.map(f => `<button type="button" class="v2-chip${f.title === initialFolder ? ' on' : ''}" data-vf="${esc(f.title)}">${esc(f.title)}</button>`).join('')}</div>
      <div class="v2-grid" id="vGrid">
        ${all.map((v, idx) => {
          const th = thumbUrl(v);
          return `<article class="v2-card" data-folder="${esc(v.folder)}">
            <button type="button" class="v2-thumb" data-vplay="${idx}" style="width:100%;padding:0" aria-label="Play ${esc(v.title)}">
              ${th ? `<img src="${esc(th)}" alt="${esc(v.title)}" loading="lazy">` : ''}
              <span class="v2-play" aria-hidden="true"></span>
            </button>
            <div class="v2-tags"><span>${esc(v.folder)}</span>${v.date ? `<span>${esc(String(v.date).slice(0, 4))}</span>` : ''}</div>
            <h3>${esc(v.title)}</h3>
            <p>${esc(v.desc || '')}</p>
          </article>`;
        }).join('')}
      </div>`;

    const applyFilter = f => {
      root.querySelectorAll('#vGrid .v2-card').forEach(c => {
        c.hidden = Boolean(f && c.dataset.folder !== f);
      });
    };
    applyFilter(initialFolder);

    root.querySelectorAll('[data-vf]').forEach(btn => {
      btn.onclick = () => {
        const f = btn.dataset.vf;
        root.querySelectorAll('[data-vf]').forEach(b => b.classList.toggle('on', b === btn));
        applyFilter(f);
      };
    });
    root.querySelectorAll('[data-vplay]').forEach(btn => {
      btn.onclick = () => {
        const v = all[+btn.dataset.vplay];
        openVideoModal(v.folder, v.title, v.embed, v.desc, findScript(v.title));
      };
    });
    if (match) {
      openVideoModal(match.folder, match.title, match.embed, match.desc, findScript(match.title));
    }
  }

  function renderOther(data) {
    const groups = data.other || [];
    const qsFolder = new URLSearchParams(location.search).get('folder') || '';
    const filters = ['All', 'WIP', 'Assignments', 'CSM', 'Album Art'];
    const initial = filters.includes(qsFolder) ? qsFolder : 'All';

    const flat = groups.flatMap(g => (g.items || []).map(it => ({ ...it, folder: g.title, status: g.status })));
    const root = document.getElementById('v2Main');
    root.innerHTML = `
      <div class="v2-hero">
        <h1>Work &amp; Assignments</h1>
        <p>Academic assignments, CSM graphic novel studies, and album art posters.</p>
      </div>
      <div class="v2-chips">${filters.map(f => `<button type="button" class="v2-chip${f === initial ? ' on' : ''}" data-of="${esc(f)}">${esc(f)}</button>`).join('')}</div>
      <div class="v2-grid" id="oGrid">
        ${flat.map((it, idx) => {
          const isPdf = /\.pdf$/i.test(it.src || '');
          const isPoster = it.kind === 'album';
          return `<article class="v2-card" data-folder="${esc(it.folder)}" data-status="${esc(it.status)}">
            ${isPoster
              ? `<button type="button" data-oopen="${idx}" style="width:100%;padding:0;margin-bottom:.75rem;cursor:zoom-in">${posterMarkup(it)}</button>`
              : `<button type="button" class="v2-thumb${isPdf ? ' tall' : ''}" data-oopen="${idx}" style="width:100%;padding:0;cursor:zoom-in" ${isPdf && !it.cover ? `data-pdf-thumb="${esc(it.src)}"` : ''}>
                  ${it.cover ? `<img src="${esc(it.cover)}" alt="${esc(it.title)}" loading="lazy">` : it.src && !isPdf ? `<img src="${esc(it.src)}" alt="${esc(it.title)}" loading="lazy">` : '<span style="color:var(--mut)">PDF</span>'}
                </button>`}
            <div class="v2-tags"><span>${esc(it.folder)}</span><span>${esc(it.status)}</span></div>
            <h3>${esc(it.title)}</h3>
            <p>${esc(it.desc || '')}</p>
          </article>`;
        }).join('')}
      </div>`;

    const applyFilter = f => {
      root.querySelectorAll('#oGrid .v2-card').forEach(c => {
        if (f === 'All') c.hidden = false;
        else if (f === 'WIP') c.hidden = c.dataset.status !== 'WIP';
        else c.hidden = c.dataset.folder !== f;
      });
    };
    applyFilter(initial);
    renderPdfThumbs();

    root.querySelectorAll('[data-of]').forEach(btn => {
      btn.onclick = () => {
        root.querySelectorAll('[data-of]').forEach(b => b.classList.toggle('on', b === btn));
        applyFilter(btn.dataset.of);
      };
    });
    root.querySelectorAll('[data-oopen]').forEach(btn => {
      btn.onclick = () => {
        const it = flat[+btn.dataset.oopen];
        if (/\.pdf$/i.test(it.src || '')) {
          openPdfModal(it.folder, it.title, it.src, it.desc);
        } else if (it.kind === 'album') {
          openModal(it.folder, it.title, `<div style="max-width:440px;margin:.6rem auto 0">${posterMarkup(it)}</div><p style="margin:.7rem 0 0;color:var(--mut);font-size:.9rem">${esc(it.desc || '')}</p>`);
        } else {
          openModal(it.folder, it.title, `<img src="${esc(it.src)}" alt="${esc(it.title)}" style="width:100%;max-height:70dvh;object-fit:contain;border-radius:6px;margin:.5rem 0"><p style="margin:0;color:var(--mut);font-size:.92rem">${esc(it.desc || '')}</p>`);
        }
      };
    });
  }

  function renderAbout(data) {
    const a = data.about || {};
    const body = data.pages?.about?.body || 'Communications Management & creative production.';
    const root = document.getElementById('v2Main');

    const renderEntry = e => `<div class="v2-cv-entry">
      <b>${esc(e.role)}</b>
      <span>${[e.org, e.when].filter(Boolean).map(esc).join(' · ')}</span>
      ${e.note ? `<p style="margin:.3rem 0 0;font-size:.92rem;color:var(--mut)">${esc(e.note)}</p>` : ''}
      ${(e.points || []).length ? `<ul>${e.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    </div>`;

    const renderGroup = grp => `<div class="v2-cv-section">
      <h2>${esc(grp.title)}</h2>
      ${(grp.items || []).map(renderEntry).join('')}
      ${(grp.points || []).length ? `<ul style="margin:0;padding-left:1.15rem;color:var(--mut)">${grp.points.map(p => `<li style="margin-bottom:.35rem">${esc(p)}</li>`).join('')}</ul>` : ''}
      ${(grp.tags || []).length ? `<div class="v2-skill-tags">${grp.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
    </div>`;

    root.innerHTML = `
      <div class="v2-hero">
        <h1>Ivan Philips</h1>
        <p>${esc(a.headline || 'Creative Storyteller and Professional Bullshitter')}${a.location ? ` · ${esc(a.location)}` : ''}</p>
      </div>
      <div class="v2-about-grid">
        <div>
          <img class="v2-portrait" src="${esc(a.photo || 'images/profile.webp')}" alt="Ivan Philips">
          <div class="v2-kv">
            ${a.location ? `<a href="about.html"><b>Location</b><span>${esc(a.location)}</span></a>` : ''}
            <a href="mailto:${esc(a.email || 'ivan913.ip@gmail.com')}"><b>Email</b><span>${esc(a.email || 'ivan913.ip@gmail.com')}</span></a>
            <a href="tel:${esc(String(a.phone || '+91 93172 91752').replace(/[^+\d]/g, ''))}"><b>Phone</b><span>${esc(a.phone || '+91 93172 91752')}</span></a>
            <a href="https://instagram.com/${esc(String(a.instagram || 'pp_fr_2').replace('@', ''))}" target="_blank" rel="noopener"><b>Instagram</b><span>@${esc(String(a.instagram || 'pp_fr_2').replace('@', ''))}</span></a>
            <a href="https://substack.com/@ivanphilips" target="_blank" rel="noopener"><b>Substack</b><span>@ivanphilips ↗</span></a>
            <a href="special-thanks.html"><b>Special Thanks</b><span>Credits ↗</span></a>
          </div>
        </div>
        <div>
          ${a.brief ? `<p style="margin:0 0 1.4rem;font-size:1.08rem;line-height:1.65">${esc(a.brief)}</p>` : ''}
          <h2 style="margin:0 0 .6rem;font:400 1.65rem/1.15 var(--f-display);letter-spacing:-.025em">Professional Summary</h2>
          <p style="margin:0 0 1rem;font-size:1.02rem;line-height:1.65;color:var(--mut)">${esc(body)}</p>
          <div class="v2-cv-section">
            <h2>Education</h2>
            ${(a.education || []).map(renderEntry).join('')}
          </div>
          ${(a.work || []).map(renderGroup).join('')}
        </div>
      </div>`;
  }

  /* ---- Minimalist Glass UI Image Portfolio ---- */
  function renderPhotobook(data) {
    const albums = (data.photography?.leisure || [])
      .map(al => {
        const folder = al.folder || '';
        const photos = (al.items || [])
          .map(it => (typeof it === 'string' ? { src: it } : { ...it }))
          .filter(it => it.src)
          .map(it => ({
            ...it,
            album: al.title,
            src: /^(https?:|\/)/.test(it.src) ? it.src : folder + it.src,
            title: it.title || it.src.split('/').pop().replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')
          }));
        return { ...al, photos };
      })
      .filter(al => al.photos.length > 0);

    const allPhotos = albums.flatMap(a => a.photos);
    let activeAlbum = 'All';
    const root = document.getElementById('v2Main');

    const openLightbox = (list, startIdx) => {
      let idx = startIdx;
      const show = () => {
        const p = list[idx];
        if (!p) return;
        const ex = Object.assign({ location: p.location }, p.exif || {});
        const exifStr = ['camera', 'lens', 'aperture', 'shutter', 'iso', 'focal', 'date', 'location']
          .filter(k => ex[k])
          .map(k => `<span>${esc(ex[k])}</span>`)
          .join('');
        openModal(
          `${p.album} · ${idx + 1} / ${list.length}`,
          p.title,
          `<img src="${esc(p.src)}" alt="${esc(p.title)}" style="width:100%;max-height:70dvh;object-fit:contain;border-radius:10px;margin:.5rem 0">
          ${p.desc ? `<p style="margin:0 0 .4rem;color:var(--mut);font:400 .95rem/1.4 var(--f-sub)">${esc(p.desc)}</p>` : ''}
          ${exifStr ? `<div class="pb-exif">${exifStr}</div>` : ''}
          <div class="glass-lb-nav">
            <button type="button" class="v2-btn" id="lbPrev">← Previous</button>
            <button type="button" class="v2-btn" id="lbNext">Next →</button>
          </div>`
        );
        document.getElementById('lbPrev').onclick = () => { idx = (idx - 1 + list.length) % list.length; show(); };
        document.getElementById('lbNext').onclick = () => { idx = (idx + 1) % list.length; show(); };
      };
      const onKey = e => {
        if (!backdrop.classList.contains('open')) {
          document.removeEventListener('keydown', onKey);
          return;
        }
        if (e.key === 'ArrowLeft') { idx = (idx - 1 + list.length) % list.length; show(); }
        else if (e.key === 'ArrowRight') { idx = (idx + 1) % list.length; show(); }
      };
      document.addEventListener('keydown', onKey);
      show();
    };

    const draw = () => {
      const current = activeAlbum === 'All'
        ? { title: 'Image Portfolio', desc: `${allPhotos.length} curated monochrome & colour frames across ${albums.length} collections.`, photos: allPhotos }
        : albums.find(a => a.title === activeAlbum) || albums[0];
      if (!current) {
        root.innerHTML = '<p style="color:var(--mut)">No photography collections found.</p>';
        return;
      }

      const colCount = window.innerWidth <= 680 ? 2 : window.innerWidth <= 980 ? 3 : 4;
      const cols = Array.from({ length: colCount }, () => []);
      current.photos.forEach((p, idx) => cols[idx % colCount].push({ p, idx }));

      root.innerHTML = `
        <div class="glass-bar">
          <div>
            <h1>${esc(current.title === 'Image Portfolio' ? 'Image Portfolio' : current.title)}</h1>
            <p>${esc(current.desc || '')}</p>
          </div>
          <div class="glass-pills" role="tablist" aria-label="Collections">
            <button type="button" class="glass-chip${activeAlbum === 'All' ? ' on' : ''}" data-gal="All">All (${allPhotos.length})</button>
            ${albums.map(a => `<button type="button" class="glass-chip${activeAlbum === a.title ? ' on' : ''}" data-gal="${esc(a.title)}">${esc(a.title)} (${a.photos.length})</button>`).join('')}
          </div>
        </div>
        <div class="glass-masonry">
          ${cols.map(col => `<div class="glass-col">${col.map(({ p, idx }) => `<button type="button" class="glass-card" data-gidx="${idx}" aria-label="${esc(p.title)}">
            <img src="${esc(p.src)}" alt="${esc(p.title)}"${idx < 16 ? '' : ' loading="lazy"'}>
            <div class="glass-cap"><b>${esc(p.title)}</b><span>${esc(p.album)}${p.desc ? ` · ${esc(p.desc)}` : ''}</span></div>
          </button>`).join('')}</div>`).join('')}
        </div>`;

      root.querySelectorAll('[data-gal]').forEach(btn => {
        btn.onclick = () => {
          activeAlbum = btn.dataset.gal;
          draw();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      });
      root.querySelectorAll('[data-gidx]').forEach(card => {
        card.onclick = () => openLightbox(current.photos, +card.dataset.gidx);
      });
    };
    draw();
  }

  const TYPEFACE_ARCHIVE = [
    {
      name: 'Kenjiro (CF Kenjiro Demo)',
      creator: 'Indotype (Creatifont Studios)',
      style: 'Decorative Japanese sans (Display Headlines)',
      src: 'assets/archive/typefaces/kenjiro-indotype.jpg'
    },
    {
      name: 'Logreto (Logreto Demo)',
      creator: 'Ghina Luthfiarieska — Font Liner (Fontliner)',
      style: 'Subtext & Kickers Typeface',
      src: ''
    },
    {
      name: 'Korosu',
      creator: 'Febrie Setiawan — Marvadesign (Marvatype)',
      style: 'Japanese-style display sans (Archived Specimen)',
      src: 'assets/archive/typefaces/korosu-marvadesign.jpg',
      archiveOnly: true
    }
  ];

  const typefaceCardsMarkup = (tagLabel, includeArchiveOnly = false) => TYPEFACE_ARCHIVE
    .map((t, idx) => ({ t, idx }))
    .filter(({ t }) => includeArchiveOnly || !t.archiveOnly)
    .map(({ t, idx }) => `<article class="v2-card">
      ${t.src
        ? `<button type="button" class="v2-thumb" data-tpref="${idx}" style="width:100%;padding:0;cursor:zoom-in"><img src="${esc(t.src)}" alt="${esc(t.name)} typeface specimen" loading="lazy" style="object-position:center top"></button>`
        : `<div class="v2-thumb" style="padding:1rem;text-align:center"><span style="font:400 1.35rem/1.3 var(--f-sub)">Aa Bb Cc<br>Subtexts &amp; Notes</span></div>`}
      <div class="v2-tags"><span>${esc(tagLabel)}</span><span>${esc(t.style)}</span></div>
      <h3>${esc(t.name)}</h3>
      <p>${esc(t.creator)}</p>
    </article>`).join('');

  function renderThanks(data) {
    const items = data.thanks || [];
    const groups = [];
    let cur = null;
    let curSub = null;

    items.forEach(it => {
      if (it.h) {
        cur = { title: it.h, rows: [], subs: [] };
        curSub = null;
        groups.push(cur);
      } else if (it.n && it.g && !it.r) {
        if (!cur) {
          cur = { title: 'Special Thanks', rows: [], subs: [] };
          groups.push(cur);
        }
        curSub = { title: it.n, rows: [] };
        cur.subs.push(curSub);
      } else if (it.n) {
        if (!cur) {
          cur = { title: 'Special Thanks', rows: [], subs: [] };
          groups.push(cur);
        }
        if (curSub) curSub.rows.push(it);
        else cur.rows.push(it);
      }
    });

    // Index cousin photography from content.json
    const photoPool = [];
    (data.photography?.leisure || []).forEach(al => {
      const folder = al.folder || '';
      (al.items || []).forEach(it => {
        const obj = typeof it === 'string' ? { src: it } : it;
        if (!obj || !obj.src) return;
        const src = /^(https?:|\/)/.test(obj.src) ? obj.src : folder + obj.src;
        photoPool.push({
          src,
          title: obj.title || src.split('/').pop().replace(/\.\w+$/, '').replace(/[-_]+/g, ' '),
          album: al.title || 'Portfolio',
          desc: obj.desc || obj.caption || ''
        });
      });
    });

    const photosForPerson = name => {
      const key = name.trim().toLowerCase();
      if (key.length < 3) return [];
      const rx = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      return photoPool.filter(p => rx.test(p.src) || rx.test(p.title));
    };

    const linkedPhotos = [];
    const renderCousinHeading = rawName => {
      const parts = String(rawName).split(/(,\s*)/);
      let hasAnyPhoto = false;
      const html = parts.map(part => {
        if (/^,\s*$/.test(part)) return part;
        const matches = photosForPerson(part);
        if (!matches.length) return esc(part);
        hasAnyPhoto = true;
        const lead = matches[0];
        const linkIdx = linkedPhotos.length;
        linkedPhotos.push({ name: part.trim(), photos: matches });
        return `<span class="thanks-name-wrap">
          <button type="button" class="thanks-photo-link" data-cphoto="${linkIdx}" aria-label="View photo of ${esc(part.trim())}">${esc(part)} <span aria-hidden="true" style="font-size:.8em">↗</span></button>
          <span class="thanks-hover-pop" role="tooltip">
            <img src="${esc(lead.src)}" alt="${esc(lead.title)}">
            <small>${esc(lead.title)}${matches.length > 1 ? ` (+${matches.length - 1})` : ''}</small>
          </span>
        </span>`;
      }).join('');
      return { html, hasAnyPhoto };
    };

    const renderCards = (rows, allowPhotoLinks) => `<div class="v2-grid" style="align-items:start">
      ${rows.map(r => {
        const linked = allowPhotoLinks ? renderCousinHeading(r.n) : { html: esc(r.n), hasAnyPhoto: false };
        return `<article class="v2-card${linked.hasAnyPhoto ? ' has-photo' : ''}">
          <h3>${linked.html}</h3>
          ${r.r ? `<p>${esc(r.r)}</p>` : ''}
        </article>`;
      }).join('')}
    </div>`;

    const root = document.getElementById('v2Main');
    root.innerHTML = `
      <div class="v2-hero">
        <h1>Special Thanks</h1>
        <p>Family, friends, teachers, collaborators, and creators credited along the way.</p>
      </div>
      ${groups.map(grp => `
        <section class="v2-cv-section">
          <h2>${esc(grp.title)}</h2>
          ${grp.rows.length ? renderCards(grp.rows, false) : ''}
          ${grp.subs.map(sub => `
            <h3 class="thanks-subhead">${esc(sub.title)}</h3>
            ${renderCards(sub.rows, true)}
          `).join('')}
        </section>`).join('')}
      <section class="v2-cv-section">
        <h2>Typeface &amp; Visual Credits</h2>
        <div class="v2-grid" style="align-items:start">
          ${typefaceCardsMarkup('Typeface', false)}
        </div>
      </section>`;

    root.querySelectorAll('[data-tpref]').forEach(btn => {
      btn.onclick = () => {
        const t = TYPEFACE_ARCHIVE[+btn.dataset.tpref];
        if (!t || !t.src) return;
        openModal('Typeface Specimen', `${t.name} — ${t.creator}`, `<img src="${esc(t.src)}" alt="${esc(t.name)}" style="width:100%;max-height:74dvh;object-fit:contain;border-radius:6px;margin:.5rem 0"><p style="margin:0;color:var(--mut);font-size:.9rem">${esc(t.style)}</p>`);
      };
    });

    root.querySelectorAll('[data-cphoto]').forEach(btn => {
      btn.onclick = () => {
        const entry = linkedPhotos[+btn.dataset.cphoto];
        if (!entry || !entry.photos.length) return;
        const picsHtml = entry.photos.map(p => `
          <div style="margin:.6rem 0">
            <img src="${esc(p.src)}" alt="${esc(p.title)}" style="width:100%;max-height:60dvh;object-fit:contain;border-radius:6px">
            <p style="margin:.3rem 0 0;font-size:.88rem;color:var(--mut)"><b>${esc(p.title)}</b> (${esc(p.album)})${p.desc ? ` — ${esc(p.desc)}` : ''}</p>
          </div>`).join('');
        openModal('Cousins Gallery', entry.name, `${picsHtml}<div style="display:flex;justify-content:flex-end;margin-top:.75rem"><a href="photography.html" class="v2-btn primary">Open Image Portfolio →</a></div>`);
      };
    });
  }

  function renderArchive() {
    const versions = [
      {
        id: 'v1',
        label: 'Website V1 (v1.0)',
        year: 'Archive Edition',
        href: 'v1/index.html',
        desc: 'The original spiral-bound interactive portfolio book with dark & warm paper themes, drag-and-drop wall curation, and audio-visual players.'
      },
      {
        id: 'v2',
        label: 'Website V2 (Current)',
        year: 'Latest Edition',
        href: 'index.html',
        desc: 'Monochrome desk landing page with corner-clustered objects, smoky reactive canvas, sticky notes guestbook, and two-page photobook.'
      }
    ];
    let selected = versions[0];
    const root = document.getElementById('v2Main');

    const draw = () => {
      root.innerHTML = `
        <div class="v2-hero">
          <h1>Archive Vault</h1>
          <p>Choose which version of the portfolio to open, or inspect archived typeface specimens below.</p>
        </div>
        <div class="v2-chips" role="radiogroup" aria-label="Portfolio version">
          ${versions.map(v => `<button type="button" class="v2-chip${v.id === selected.id ? ' on' : ''}" data-ver="${v.id}" aria-pressed="${v.id === selected.id}">${esc(v.label)}</button>`).join('')}
        </div>
        <article class="v2-card" style="max-width:560px">
          <div class="v2-tags"><span>${esc(selected.year)}</span><span>${esc(selected.href)}</span></div>
          <h3>${esc(selected.label)}</h3>
          <p>${esc(selected.desc)}</p>
          <div class="v2-card-actions" style="justify-content:space-between;flex-wrap:wrap;margin-top:.5rem">
            <button type="button" id="archBack" class="v2-btn">← Back</button>
            <button type="button" id="archGo" class="v2-btn primary">Go to ${esc(selected.label)} →</button>
          </div>
        </article>
        <section class="v2-cv-section">
          <h2>Archived Typeface Specimens</h2>
          <div class="v2-grid" style="align-items:start">
            ${typefaceCardsMarkup('Typeface Reference', true)}
          </div>
        </section>`;

      document.getElementById('archBack').onclick = () => {
        try {
          if (document.referrer) {
            const ref = new URL(document.referrer);
            if (ref.origin === location.origin && !/\/v1\/|\/archive\.html$/.test(ref.pathname) && history.length > 1) {
              history.back();
              return;
            }
          }
        } catch (_) {}
        location.href = 'index.html';
      };
      document.getElementById('archGo').onclick = () => {
        location.href = selected.href;
      };
      root.querySelectorAll('[data-ver]').forEach(btn => {
        btn.onclick = () => {
          selected = versions.find(v => v.id === btn.dataset.ver) || versions[0];
          draw();
        };
      });
      root.querySelectorAll('[data-tpref]').forEach(btn => {
        btn.onclick = () => {
          const t = TYPEFACE_ARCHIVE[+btn.dataset.tpref];
          if (!t) return;
          openModal('Typeface Reference', `${t.name} — ${t.creator}`, `<img src="${esc(t.src)}" alt="${esc(t.name)}" style="width:100%;max-height:74dvh;object-fit:contain;border-radius:6px;margin:.5rem 0"><p style="margin:0;color:var(--mut);font-size:.9rem">${esc(t.style)}</p>`);
        };
      });
    };
    draw();
  }

  /* ---- Boot ---- */
  if (!PAGE || PAGE === 'desk') return;
  if (PAGE === 'archive') {
    renderArchive();
    return;
  }
  fetch('content.json')
    .then(r => r.json())
    .then(data => {
      if (PAGE === 'writing') renderWriting(data);
      else if (PAGE === 'video') renderVideo(data);
      else if (PAGE === 'other') renderOther(data);
      else if (PAGE === 'about') renderAbout(data);
      else if (PAGE === 'photography') renderPhotobook(data);
      else if (PAGE === 'thanks') renderThanks(data);
    })
    .catch(() => {
      const root = document.getElementById('v2Main');
      if (root) root.innerHTML = '<p style="color:var(--mut)">Could not load content.json. Open via an HTTP server or GitHub Pages.</p>';
    });
})();
