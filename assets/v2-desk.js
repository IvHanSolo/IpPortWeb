/* Ivan Philips Portfolio V2 — Interactive Desk Landing */
(() => {
  // Set this to your deployed Cloudflare Worker URL once deployed, e.g. 'https://ipportweb-api.<subdomain>.workers.dev'
  const API_BASE = window.NOTES_API || '';

  const ITEMS = {
    reel:       { label: 'Videos',        hint: 'click to open',      href: 'video.html' },
    clapboard:  { label: 'Short Films',   hint: 'Films and Shortfilms', href: 'video.html?folder=Short%20Films&play=Samsara' },
    notes:      { label: 'Notes',         hint: 'read & leave notes', status: 'notes' },
    photo:      { label: 'Images',        hint: 'open album preview', status: 'album', href: 'photography.html' },
    idcard:     { label: 'About Me',      hint: 'click to open',      href: 'about.html' },
    diary:      { label: 'Substack',      hint: 'click to open',      href: 'https://substack.com/@ivanphilips', external: true },
    folder:     { label: 'Assignments',   hint: 'click to open',      href: 'assignments.html' },
    safe:       { label: 'Archive',       hint: 'choose version',     href: 'archive.html' },
    pencil:     { label: 'Sketches',      hint: 'drawings & studies', href: 'artwork.html#sketches' },
    paint:      { label: 'Artwork',       hint: 'paintings & artbook', href: 'artwork.html' },
    pen:        { label: 'Written Works', hint: 'click to open',      href: 'writing.html' },
    headphones: { label: 'Music',         hint: 'listening room',     href: 'music.html' },
    apps:       { label: 'Apps',          hint: 'tools & web toys',   href: 'apps.html' },
    comic:      { label: 'CSM',           hint: 'graphic novel',      href: 'csm.html' },
    vinyl:      { label: 'Album Art',     hint: 'sleeves & posters',  href: 'album-art.html' },
    thanks:     { label: 'Thank You',     hint: 'credits & notes',    href: 'special-thanks.html', direct: true }
  };

  const DEFAULT_NOTES = [
    { id: 1, author: 'Ivan', text: 'Leave a note — it floats in the background.', mine: false, x: 26, y: 20, r0: -4, r1: 2, dur: 11 }
  ];

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const stage = document.getElementById('stage');
  const bgNotesEl = document.getElementById('bgNotes');
  const titleEl = document.getElementById('welcomeTitle');
  const subEl = document.getElementById('welcomeSub');
  const bwToggle = document.getElementById('bwToggle');
  const ownerBadge = document.getElementById('ownerBadge');
  const paintBtn = document.getElementById('paintBtn');

  const modalBackdrop = document.getElementById('v2ModalBackdrop');
  const modalBox = document.getElementById('v2Modal');
  const modalKicker = document.getElementById('v2ModalKicker');
  const modalTitle = document.getElementById('v2ModalTitle');
  const modalBody = document.getElementById('v2ModalBody');
  const modalClose = document.getElementById('v2ModalClose');

  let siteData = null;
  let albumPhotos = [];
  let notesList = DEFAULT_NOTES.slice();
  let bgNoteRefs = [];
  let visitorToken = '';
  let adminToken = '';

  try {
    visitorToken = localStorage.getItem('ipnotes_vt') || '';
    adminToken = sessionStorage.getItem('ipnotes_at') || '';
  } catch (_) {}

  /* ---- Theme Polarity (Black & White) ---- */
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
    if (bwToggle) bwToggle.textContent = m === 'dark' ? 'Paper: Black' : 'Paper: White';
    if (save) {
      try { localStorage.setItem('ipmode', m); } catch (_) {}
    }
  }
  applyTheme(getTheme(), false);
  if (bwToggle) {
    bwToggle.addEventListener('click', () => {
      const cur = document.documentElement.dataset.themeMode === 'dark' ? 'dark' : 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    });
  }

  function syncOwnerBadge() {
    if (ownerBadge) ownerBadge.hidden = !adminToken;
  }
  syncOwnerBadge();

  /* ---- Load real content from content.json for all Desk previews ---- */
  fetch('content.json')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data) return;
      siteData = data;
      if (!data.photography?.leisure) return;
      const pool = [];
      data.photography.leisure.forEach(al => {
        const folder = al.folder || '';
        (al.items || []).forEach(it => {
          const obj = typeof it === 'string' ? { src: it } : it;
          if (!obj || !obj.src) return;
          const src = /^(https?:|\/)/.test(obj.src) ? obj.src : folder + obj.src;
          pool.push({ title: obj.title || al.title, album: al.title, src });
        });
      });
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      albumPhotos = pool.slice(0, 3);
    })
    .catch(() => {});

  const noteInkColor = hex => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return '';
    const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 145 ? '#111111' : '#f4f4f0';
  };

  /* ---- Floating Background Notes ---- */
  function renderBgNotes() {
    if (!bgNotesEl) return;
    bgNotesEl.innerHTML = notesList.slice(0, 10).map((n, i) => {
      const dx = ((i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 3)) + 'px';
      const dy = ((i % 3 === 0 ? -1 : 1) * (10 + (i % 3) * 3)) + 'px';
      const validCol = /^#[0-9a-f]{6}$/i.test(n.color || '') ? n.color : '';
      const inkCol = validCol ? noteInkColor(validCol) : '';
      const colCss = validCol ? `;background:color-mix(in srgb,${validCol} 84%,transparent);color:${inkCol};border-color:color-mix(in srgb,${inkCol} 28%,transparent)` : '';
      return `<div class="bg-note" data-nx="${n.x}" data-ny="${n.y}" style="left:${n.x}%;top:${n.y}%;--r0:${n.r0}deg;--r1:${n.r1}deg;--dx:${dx};--dy:${dy};--dur:${n.dur}s${colCss}">` +
        `${n.text ? `<span>${esc(n.text)}</span>` : ''}` +
        `${n.drawing ? `<img class="note-sketch" src="${esc(n.drawing)}" alt="Sketch by ${esc(n.author)}">` : ''}` +
        `<small class="bg-note-sign">- ${esc(n.author)}</small></div>`;
    }).join('');
    bgNoteRefs = Array.from(bgNotesEl.querySelectorAll('.bg-note')).map(el => ({
      el,
      nx: (parseFloat(el.dataset.nx) || 50) / 100,
      ny: (parseFloat(el.dataset.ny) || 50) / 100,
      rx: 0,
      ry: 0
    }));
  }

  async function apiFetch(path, opts = {}) {
    if (!API_BASE) return null;
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (visitorToken) headers['X-Visitor-Token'] = visitorToken;
    if (adminToken) headers['Authorization'] = 'Bearer ' + adminToken;
    const res = await fetch(API_BASE.replace(/\/+$/, '') + path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function loadNotes() {
    if (!API_BASE) {
      try {
        const saved = JSON.parse(localStorage.getItem('ipnotes_local') || 'null');
        if (Array.isArray(saved) && saved.length) notesList = saved;
      } catch (_) {}
      renderBgNotes();
      return;
    }
    try {
      const res = await apiFetch('/api/notes', { method: 'GET' });
      if (res && Array.isArray(res.notes)) {
        notesList = res.notes.length ? res.notes : DEFAULT_NOTES.slice();
        if (!res.isAdmin && adminToken) {
          adminToken = '';
          try { sessionStorage.removeItem('ipnotes_at'); } catch (_) {}
          syncOwnerBadge();
        }
      }
    } catch (_) {}
    renderBgNotes();
  }
  loadNotes();

  /* ---- Bottom-Weighted Darker Smokey Non-Swirling Liquid Flow ---- */
  const canvas = document.getElementById('flowCanvas');
  if (canvas && stage) {
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas');
    const W = 160;
    const H = 100;
    off.width = W;
    off.height = H;
    const octx = off.getContext('2d');
    const imgData = octx.createImageData(W, H);

    let mx = 0.5, my = 0.65, tx = 0.5, ty = 0.65;
    let vx = 0, vy = 0, t = 0;

    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    });
    stage.addEventListener('pointerleave', () => {
      tx = 0.5;
      ty = 0.68;
    });

    const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drawFrame = () => {
      t += 0.012;
      const dx = tx - mx;
      const dy = ty - my;
      vx = vx * 0.9 + dx * 0.1;
      vy = vy * 0.9 + dy * 0.1;
      mx += dx * 0.07;
      my += dy * 0.07;

      const isDark = document.documentElement.dataset.themeMode === 'dark';
      const data = imgData.data;
      const speed = Math.min(1.5, Math.hypot(vx, vy) * 26);

      let p = 0;
      for (let y = 0; y < H; y++) {
        const ny = y / H;
        const dyM = ny - my;
        const bottomSmoke = Math.pow(ny, 1.45);
        for (let x = 0; x < W; x++) {
          const nx = x / W;
          const dxM = nx - mx;
          const dist = Math.hypot(dxM * 1.45, dyM) + 0.001;

          const wake = Math.exp(-dist * 3.4);
          const wx = nx * 4.5 - vx * wake * (4.8 + speed * 2.2) + Math.sin(ny * 5.6 + t * 0.5) * 0.25;
          const wy = ny * 3.4 - vy * wake * (4.8 + speed * 2.2) + Math.cos(nx * 4.0 - t * 0.45) * 0.24;

          const n1 = Math.sin(wx * 2.3 + wy * 1.7 + t * 0.45);
          const n2 = Math.sin(wx * 4.9 - wy * 3.2 - t * 0.65);
          const n3 = Math.cos(wx * 8.1 + wy * 5.6 + t * 0.35);
          const veil = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;

          const wisp = Math.pow(1 - Math.min(1, Math.abs(veil)), 2.3);
          const smokeLayer = bottomSmoke * (0.48 + wisp * 0.55);
          const shade = Math.min(1, wisp * 0.45 + smokeLayer * 0.72 + wake * (0.28 + speed * 0.18));

          const lum = isDark ? Math.round(3 + shade * 68) : Math.round(246 - shade * 126);
          data[p++] = lum;
          data[p++] = lum;
          data[p++] = lum;
          data[p++] = 255;
        }
      }
      octx.putImageData(imgData, 0, 0);

      if (canvas.width !== stage.clientWidth || canvas.height !== stage.clientHeight) {
        canvas.width = stage.clientWidth || window.innerWidth;
        canvas.height = stage.clientHeight || window.innerHeight;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);

      if (!reduceMotion && bgNoteRefs.length) {
        for (let i = 0; i < bgNoteRefs.length; i++) {
          const item = bgNoteRefs[i];
          const ndx = item.nx - mx;
          const ndy = item.ny - my;
          const ndist = Math.hypot(ndx * 1.45, ndy) + 0.001;
          const nwake = Math.exp(-ndist * 3.8);
          const waveDrift = Math.sin(item.ny * 5.2 + t * 0.85) * 4;
          const targetRx = nwake * ((ndx / ndist) * (18 + speed * 28) + vx * (420 + speed * 140)) + waveDrift;
          const targetRy = nwake * ((ndy / ndist) * (16 + speed * 24) + vy * (380 + speed * 120)) + Math.cos(item.nx * 4.5 + t * 0.7) * 3;
          item.rx += (targetRx - item.rx) * 0.1;
          item.ry += (targetRy - item.ry) * 0.1;
          item.el.style.translate = `${item.rx.toFixed(1)}px ${item.ry.toFixed(1)}px`;
        }
      }
      if (!reduceMotion) requestAnimationFrame(drawFrame);
    };
    requestAnimationFrame(drawFrame);
  }

  /* ---- Hover Welcome Morphing & Animations ---- */
  let swapTimer = null;
  function setWelcome(nextTitle, nextSub) {
    clearTimeout(swapTimer);
    titleEl.classList.add('swap');
    swapTimer = setTimeout(() => {
      titleEl.textContent = nextTitle;
      subEl.textContent = nextSub;
      titleEl.classList.remove('swap');
    }, 85);
  }

  let paintTimer = null;
  function triggerPaintFlow() {
    if (!paintBtn) return;
    paintBtn.classList.remove('is-flowing');
    void paintBtn.offsetWidth;
    paintBtn.classList.add('is-flowing');
    clearTimeout(paintTimer);
    paintTimer = setTimeout(() => paintBtn.classList.remove('is-flowing'), 1100);
  }

  /* ---- Modal Helpers ---- */
  function openModal(kicker, title, html, compact = true, extraClass = '') {
    modalBox.classList.toggle('compact', compact);
    modalBox.classList.toggle('notes-modal', extraClass === 'notes-modal');
    modalKicker.textContent = kicker;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.classList.add('open');
  }
  function closeModal() {
    modalBackdrop.classList.remove('open');
  }
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', e => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });

  /* ---- Owner Auth Modal (triggered server-side via Worker when posted note matches secret) ---- */
  function openOwnerAuth(mode = 'login') {
    if (mode === 'reset') {
      openModal(
        'Owner Verification',
        'Gmail Verification & Reset',
        `<p style="margin:.4rem 0 .8rem;font-size:.88rem;color:var(--mut)">Send a 6-digit verification code to <b>ivan913.ip@gmail.com</b> to reset your password and PIN.</p>
        <div style="margin-bottom:.7rem">
          <button type="button" id="sendOtpBtn" class="v2-btn" style="width:100%">Send Gmail Code</button>
        </div>
        <form id="resetForm" style="display:grid;gap:.55rem">
          <input id="otpIn" class="v2-input" type="text" placeholder="6-digit Gmail OTP" required>
          <div style="display:flex;gap:.5rem">
            <input id="newPass" class="v2-input" type="password" placeholder="New password (6+ chars)" required>
            <input id="newPin" class="v2-input" type="password" placeholder="PIN (4+)" maxlength="8" style="max-width:110px" required>
          </div>
          <p id="authMsg" style="margin:0;font-size:.82rem;color:var(--mut)" hidden></p>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.3rem">
            <button type="button" id="backLogin" style="font-size:.82rem;color:var(--mut)">← Back</button>
            <button type="submit" class="v2-btn primary">Reset &amp; Sign In</button>
          </div>
        </form>`,
        true
      );
      const msg = document.getElementById('authMsg');
      document.getElementById('backLogin').onclick = () => openOwnerAuth('login');
      document.getElementById('sendOtpBtn').onclick = async () => {
        msg.hidden = false;
        if (!API_BASE) {
          msg.textContent = 'Connect your Cloudflare Worker URL in assets/v2-desk.js to send Gmail OTPs.';
          return;
        }
        msg.textContent = 'Sending code to ivan913.ip@gmail.com...';
        try {
          await apiFetch('/api/admin/otp', { method: 'POST', body: '{}' });
          msg.textContent = 'Code sent to ivan913.ip@gmail.com (expires in 10 minutes).';
        } catch (err) {
          msg.textContent = err.message;
        }
      };
      document.getElementById('resetForm').onsubmit = async e => {
        e.preventDefault();
        if (!API_BASE) {
          msg.hidden = false;
          msg.textContent = 'Deploy the Cloudflare Worker first to enable credential resets.';
          return;
        }
        try {
          const res = await apiFetch('/api/admin/reset', {
            method: 'POST',
            body: JSON.stringify({
              otp: document.getElementById('otpIn').value.trim(),
              password: document.getElementById('newPass').value,
              pin: document.getElementById('newPin').value
            })
          });
          adminToken = res.adminToken;
          try { sessionStorage.setItem('ipnotes_at', adminToken); } catch (_) {}
          syncOwnerBadge();
          await loadNotes();
          openNotesModal();
        } catch (err) {
          msg.hidden = false;
          msg.textContent = err.message;
        }
      };
      return;
    }

    openModal(
      'Owner Verification',
      'Owner Sign-In',
      `<p style="margin:.3rem 0 .7rem;font-size:.86rem;color:var(--mut)">Account: <b>ivan913.ip@gmail.com</b></p>
      <form id="loginForm" style="display:grid;gap:.55rem">
        <div style="display:flex;gap:.5rem">
          <input id="passIn" class="v2-input" type="password" placeholder="Password" required>
          <input id="pinIn" class="v2-input" type="password" placeholder="PIN" maxlength="8" style="max-width:110px" required>
        </div>
        <p id="authMsg" style="margin:0;font-size:.82rem;color:var(--mut)" hidden></p>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.3rem">
          <button type="button" id="forgotBtn" style="font-size:.82rem;color:var(--mut)">Forgot / Gmail OTP</button>
          <button type="submit" class="v2-btn primary">Sign In</button>
        </div>
      </form>`,
      true
    );
    const msg = document.getElementById('authMsg');
    document.getElementById('forgotBtn').onclick = () => openOwnerAuth('reset');
    document.getElementById('loginForm').onsubmit = async e => {
      e.preventDefault();
      if (!API_BASE) {
        msg.hidden = false;
        msg.textContent = 'Deploy the Cloudflare Worker first to verify owner login.';
        return;
      }
      try {
        const res = await apiFetch('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            password: document.getElementById('passIn').value,
            pin: document.getElementById('pinIn').value
          })
        });
        adminToken = res.adminToken;
        try { sessionStorage.setItem('ipnotes_at', adminToken); } catch (_) {}
        syncOwnerBadge();
        await loadNotes();
        openNotesModal();
      } catch (err) {
        msg.hidden = false;
        msg.textContent = err.message;
      }
    };
  }

  /* ---- Sticky Notes Modal (Write + Draw + 24 Note Colours) ---- */
  const NOTE_COLORS = [
    '#fff9b1', '#ffe082', '#ffd1a3', '#ffb5a7', '#ffc6d9', '#f3c6f1',
    '#dcd0ff', '#c7dbff', '#bceeff', '#bcece0', '#c8f2c2', '#e2f0b6',
    '#ffffff', '#e6e2d8', '#d4d0c8', '#b8b8b2', '#8c8c85', '#4b4b47',
    '#1c1c1a', '#243447', '#2f483b', '#5a2a33', '#6b4226', '#4a3563'
  ];
  let noteMode = 'write';
  let noteColor = '';
  let drawTool = 'pen';
  let drawBrush = 'round';
  let drawSize = 4;
  let drawOpacity = 1;
  let drawColor = '#111111';
  let drawHue = 0;
  let drawSat = 0;
  let drawLight = 7;
  let userPickedColor = false;

  const rgbToHsl = hex => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return { h: 0, s: 0, l: 50 };
    const r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  };

  const hslToHex = (h, s, l) => {
    const s1 = s / 100, l1 = l / 100;
    const k = n => (n + h / 30) % 12;
    const a = s1 * Math.min(l1, 1 - l1);
    const f = n => Math.round(255 * (l1 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
    return `#${f(0)}${f(8)}${f(4)}`;
  };

  const setDrawColor = (hex, syncFromHex = true) => {
    drawColor = hex;
    if (syncFromHex) {
      const hsl = rgbToHsl(hex);
      if (hsl.s > 0) drawHue = hsl.h;
      drawSat = hsl.s;
      drawLight = hsl.l;
    }
  };

  function openNotesModal() {
    if (!userPickedColor) {
      setDrawColor(document.documentElement.dataset.themeMode === 'dark' ? '#f4f4f0' : '#111111', true);
    }
    const rows = notesList.length
      ? notesList.map(n => {
          const canDel = Boolean(adminToken || n.mine);
          const validCol = /^#[0-9a-f]{6}$/i.test(n.color || '') ? n.color : '';
          const inkCol = validCol ? noteInkColor(validCol) : '';
          const rowStyle = validCol ? ` style="background:${validCol};color:${inkCol};border-color:color-mix(in srgb,${inkCol} 28%,transparent)"` : '';
          return `<div class="note-row"${rowStyle}>
            <div style="min-width:0;flex:1">
              ${n.text ? `<span>${esc(n.text)}</span>` : ''}
              ${n.drawing ? `<img class="note-sketch" src="${esc(n.drawing)}" alt="Sketch by ${esc(n.author)}">` : ''}
              <small class="note-row-sign">- ${esc(n.author)}</small>
            </div>
            ${canDel ? `<button type="button" class="v2-btn" style="padding:.2rem .55rem;font-size:.76rem${validCol ? `;border-color:${inkCol};color:${inkCol}` : ''}" data-del="${n.id}">${adminToken && !n.mine ? 'Remove' : 'Delete'}</button>` : ''}
          </div>`;
        }).join('')
      : '<p style="font-size:.88rem;color:var(--mut)">No notes yet.</p>';

    const palette = ['#111111', '#f4f4f0', '#e53935', '#ff5a1f', '#f4b400', '#1e8e3e', '#1a73e8', '#8e24aa'];
    const brushes = [
      ['round', 'Round'],
      ['marker', 'Marker'],
      ['spray', 'Spray'],
      ['calligraphy', 'Calligraphy'],
      ['chalk', 'Chalk']
    ];

    openModal(
      'Desk Guestbook',
      'Sticky Notes',
      `<p style="margin:0 0 .45rem;font-size:.84rem;color:var(--mut)">Write or draw a note — it floats softly in the background.</p>
      <div class="notes-list">${rows}</div>
      <div class="draw-tabs" role="tablist">
        <button type="button" class="v2-chip${noteMode === 'write' ? ' on' : ''}" data-nmode="write">Write Note</button>
        <button type="button" class="v2-chip${noteMode === 'draw' ? ' on' : ''}" data-nmode="draw">Draw Note</button>
      </div>
      <form id="noteForm" style="display:grid;gap:.45rem">
        <div style="display:flex;gap:.45rem">
          <input id="noteAuthor" class="v2-input" style="max-width:115px" type="text" placeholder="Name" maxlength="24" required>
          <input id="noteText" class="v2-input" type="text" placeholder="${noteMode === 'draw' ? 'Optional caption...' : 'Leave a note...'}" maxlength="140" ${noteMode === 'write' ? 'required' : ''}>
          <button type="submit" class="v2-btn primary">Post</button>
        </div>
        <div class="note-color-bar">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span>Note colour: <b id="noteColLabel">${noteColor ? esc(noteColor) : 'Default Paper'}</b></span>
            <button type="button" id="noteColReset" style="font-size:.72rem;color:var(--mut)"${noteColor ? '' : ' hidden'}>Reset</button>
          </div>
          <div class="note-palette" id="notePalette">
            ${NOTE_COLORS.map(c => `<button type="button" class="note-swatch${noteColor === c ? ' on' : ''}" data-npcol="${c}" style="background:${c}" aria-label="Note colour ${c}"></button>`).join('')}
          </div>
        </div>
        <div id="drawStudio" class="draw-studio"${noteMode === 'draw' ? '' : ' hidden'}>
          <div class="draw-bar">
            <button type="button" id="toolPen" class="draw-mini${drawTool === 'pen' ? ' on' : ''}">Pen</button>
            <button type="button" id="toolEraser" class="draw-mini${drawTool === 'eraser' ? ' on' : ''}">Eraser</button>
            <span style="flex:1"></span>
            <button type="button" id="drawUndo" class="draw-mini">Undo</button>
            <button type="button" id="drawClear" class="draw-mini">Clear</button>
          </div>
          <div class="draw-bar" id="brushBar">
            ${brushes.map(([k, lbl]) => `<button type="button" class="draw-mini${drawBrush === k ? ' on' : ''}" data-brush="${k}">${lbl}</button>`).join('')}
          </div>
          <div class="draw-sliders">
            <label><span>Thickness: <b id="sizeVal">${drawSize}px</b></span><input id="drawSize" type="range" min="1" max="28" value="${drawSize}"></label>
            <label><span>Opacity: <b id="opVal">${Math.round(drawOpacity * 100)}%</b></span><input id="drawOpacity" type="range" min="10" max="100" value="${Math.round(drawOpacity * 100)}"></label>
          </div>
          <div class="draw-hsl">
            <label><span>Hue: <b id="hueVal">${drawHue}°</b></span><input id="drawHue" class="draw-hue" type="range" min="0" max="360" value="${drawHue}"></label>
            <label><span>Saturation: <b id="satVal">${drawSat}%</b></span><input id="drawSat" type="range" min="0" max="100" value="${drawSat}" style="background:linear-gradient(90deg,hsl(${drawHue},0%,50%),hsl(${drawHue},100%,50%))"></label>
          </div>
          <div class="draw-colors">
            ${palette.map(c => `<button type="button" class="draw-swatch${drawColor.toLowerCase() === c ? ' on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}
            <input type="color" id="drawColorPicker" class="draw-picker" value="${esc(drawColor)}" aria-label="Custom color">
          </div>
          <div class="draw-stage" id="drawStage">
            <canvas id="drawBase" width="480" height="300"></canvas>
            <canvas id="drawLive" width="480" height="300" style="opacity:${drawOpacity}"></canvas>
          </div>
        </div>
      </form>
      <p id="noteErr" style="margin:.4rem 0 0;font-size:.8rem;color:var(--mut)" hidden></p>
      ${adminToken ? '<div style="display:flex;justify-content:flex-end;margin-top:.65rem"><button type="button" id="lockOwnerBtn" class="v2-btn" style="font-size:.78rem">Lock Owner</button></div>' : ''}`,
      true,
      'notes-modal'
    );

    const lockBtn = document.getElementById('lockOwnerBtn');
    if (lockBtn) {
      lockBtn.onclick = () => {
        adminToken = '';
        try { sessionStorage.removeItem('ipnotes_at'); } catch (_) {}
        syncOwnerBadge();
        openNotesModal();
      };
    }

    modalBody.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = async () => {
        const id = Number(btn.dataset.del);
        if (API_BASE) {
          try {
            await apiFetch('/api/notes/' + id, { method: 'DELETE' });
          } catch (_) { return; }
        }
        notesList = notesList.filter(n => n.id !== id);
        if (!API_BASE) {
          try { localStorage.setItem('ipnotes_local', JSON.stringify(notesList)); } catch (_) {}
        }
        renderBgNotes();
        openNotesModal();
      };
    });

    const authorIn = document.getElementById('noteAuthor');
    const textIn = document.getElementById('noteText');
    const studio = document.getElementById('drawStudio');
    const errEl = document.getElementById('noteErr');
    const colLbl = document.getElementById('noteColLabel');
    const colReset = document.getElementById('noteColReset');

    const syncNoteColorUI = () => {
      modalBody.querySelectorAll('[data-npcol]').forEach(b => b.classList.toggle('on', b.dataset.npcol === noteColor));
      if (colLbl) colLbl.textContent = noteColor || 'Default Paper';
      if (colReset) colReset.hidden = !noteColor;
    };
    modalBody.querySelectorAll('[data-npcol]').forEach(btn => {
      btn.onclick = () => {
        noteColor = noteColor === btn.dataset.npcol ? '' : btn.dataset.npcol;
        syncNoteColorUI();
      };
    });
    if (colReset) {
      colReset.onclick = () => {
        noteColor = '';
        syncNoteColorUI();
      };
    }

    modalBody.querySelectorAll('[data-nmode]').forEach(btn => {
      btn.onclick = () => {
        noteMode = btn.dataset.nmode;
        modalBody.querySelectorAll('[data-nmode]').forEach(b => b.classList.toggle('on', b === btn));
        studio.hidden = noteMode !== 'draw';
        textIn.required = noteMode === 'write';
        textIn.placeholder = noteMode === 'draw' ? 'Optional caption...' : 'Leave a note...';
        errEl.hidden = true;
      };
    });

    /* ---- Dual-Canvas Sketch Engine ---- */
    const baseC = document.getElementById('drawBase');
    const liveC = document.getElementById('drawLive');
    const bctx = baseC.getContext('2d');
    const lctx = liveC.getContext('2d');
    const undoStack = [];
    let drawing = false;
    let hasStroke = false;
    let lastPt = null;
    let midPt = null;

    const snapshot = () => {
      if (undoStack.length >= 16) undoStack.shift();
      undoStack.push(bctx.getImageData(0, 0, baseC.width, baseC.height));
    };
    const isCanvasBlank = () => {
      const d = bctx.getImageData(0, 0, baseC.width, baseC.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return false;
      return true;
    };

    const syncToolsUI = () => {
      document.getElementById('toolPen').classList.toggle('on', drawTool === 'pen');
      document.getElementById('toolEraser').classList.toggle('on', drawTool === 'eraser');
      modalBody.querySelectorAll('[data-brush]').forEach(b => b.classList.toggle('on', b.dataset.brush === drawBrush));
      modalBody.querySelectorAll('[data-col]').forEach(b => b.classList.toggle('on', b.dataset.col.toLowerCase() === drawColor.toLowerCase()));
      document.getElementById('drawColorPicker').value = drawColor;
      const hueIn = document.getElementById('drawHue');
      const satIn = document.getElementById('drawSat');
      if (hueIn) hueIn.value = drawHue;
      if (satIn) {
        satIn.value = drawSat;
        satIn.style.background = `linear-gradient(90deg,hsl(${drawHue},0%,50%),hsl(${drawHue},100%,50%))`;
      }
      const hv = document.getElementById('hueVal');
      const sv = document.getElementById('satVal');
      if (hv) hv.textContent = drawHue + '°';
      if (sv) sv.textContent = drawSat + '%';
      liveC.style.opacity = String(drawOpacity);
    };

    document.getElementById('toolPen').onclick = () => { drawTool = 'pen'; syncToolsUI(); };
    document.getElementById('toolEraser').onclick = () => { drawTool = 'eraser'; syncToolsUI(); };
    modalBody.querySelectorAll('[data-brush]').forEach(b => {
      b.onclick = () => { drawBrush = b.dataset.brush; drawTool = 'pen'; syncToolsUI(); };
    });
    document.getElementById('drawSize').oninput = e => {
      drawSize = Number(e.target.value);
      document.getElementById('sizeVal').textContent = drawSize + 'px';
    };
    document.getElementById('drawOpacity').oninput = e => {
      drawOpacity = Number(e.target.value) / 100;
      document.getElementById('opVal').textContent = Math.round(drawOpacity * 100) + '%';
      liveC.style.opacity = String(drawOpacity);
    };
    document.getElementById('drawHue').oninput = e => {
      drawHue = Number(e.target.value);
      if (drawSat === 0) drawSat = 85;
      if (drawLight < 15 || drawLight > 85) drawLight = 50;
      setDrawColor(hslToHex(drawHue, drawSat, drawLight), false);
      userPickedColor = true;
      drawTool = 'pen';
      syncToolsUI();
    };
    document.getElementById('drawSat').oninput = e => {
      drawSat = Number(e.target.value);
      if (drawLight < 12 || drawLight > 88) drawLight = 50;
      setDrawColor(hslToHex(drawHue, drawSat, drawLight), false);
      userPickedColor = true;
      drawTool = 'pen';
      syncToolsUI();
    };
    modalBody.querySelectorAll('[data-col]').forEach(s => {
      s.onclick = () => { setDrawColor(s.dataset.col, true); userPickedColor = true; drawTool = 'pen'; syncToolsUI(); };
    });
    document.getElementById('drawColorPicker').oninput = e => {
      setDrawColor(e.target.value, true);
      userPickedColor = true;
      drawTool = 'pen';
      syncToolsUI();
    };
    document.getElementById('drawUndo').onclick = () => {
      if (!undoStack.length) return;
      bctx.putImageData(undoStack.pop(), 0, 0);
      hasStroke = !isCanvasBlank();
    };
    document.getElementById('drawClear').onclick = () => {
      if (!isCanvasBlank()) snapshot();
      bctx.clearRect(0, 0, baseC.width, baseC.height);
      lctx.clearRect(0, 0, liveC.width, liveC.height);
      hasStroke = false;
    };

    const getPt = e => {
      const r = liveC.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * liveC.width,
        y: ((e.clientY - r.top) / r.height) * liveC.height
      };
    };

    const stampBrush = (ctx, from, to, ctrl) => {
      const sz = drawSize * 1.35;
      if (drawTool === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = drawOpacity;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = sz * 1.4;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        if (ctrl) ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
        else ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.strokeStyle = drawColor;
      ctx.fillStyle = drawColor;
      if (drawBrush === 'round') {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = sz;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        if (ctrl) ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
        else ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (drawBrush === 'marker') {
        ctx.lineCap = 'square';
        ctx.lineJoin = 'bevel';
        ctx.lineWidth = sz * 1.45;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (drawBrush === 'calligraphy') {
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const steps = Math.max(1, Math.ceil(dist / 1.5));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = from.x + (to.x - from.x) * t;
          const py = from.y + (to.y - from.y) * t;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(-0.6);
          ctx.fillRect(-sz * 0.7, -Math.max(1, sz * 0.16), sz * 1.4, Math.max(2, sz * 0.32));
          ctx.restore();
        }
      } else if (drawBrush === 'spray') {
        const r = sz * 1.8;
        const count = Math.max(10, Math.round(sz * 2.5));
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * r;
          ctx.fillRect(to.x + Math.cos(ang) * rad, to.y + Math.sin(ang) * rad, 1.8, 1.8);
        }
      } else if (drawBrush === 'chalk') {
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const steps = Math.max(1, Math.ceil(dist / 2.2));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = from.x + (to.x - from.x) * t;
          const py = from.y + (to.y - from.y) * t;
          for (let g = 0; g < 6; g++) {
            const ox = (Math.random() - 0.5) * sz;
            const oy = (Math.random() - 0.5) * sz;
            ctx.fillRect(px + ox, py + oy, Math.max(1.2, sz * 0.22), Math.max(1.2, sz * 0.22));
          }
        }
      }
      ctx.restore();
    };

    liveC.addEventListener('pointerdown', e => {
      e.preventDefault();
      liveC.setPointerCapture(e.pointerId);
      snapshot();
      drawing = true;
      const pt = getPt(e);
      lastPt = pt;
      midPt = pt;
      stampBrush(drawTool === 'eraser' ? bctx : lctx, pt, { x: pt.x + 0.01, y: pt.y + 0.01 });
    });

    liveC.addEventListener('pointermove', e => {
      if (!drawing) return;
      const pt = getPt(e);
      const nextMid = { x: (lastPt.x + pt.x) / 2, y: (lastPt.y + pt.y) / 2 };
      stampBrush(drawTool === 'eraser' ? bctx : lctx, midPt, nextMid, lastPt);
      lastPt = pt;
      midPt = nextMid;
    });

    const finishStroke = () => {
      if (!drawing) return;
      drawing = false;
      if (drawTool === 'pen') {
        bctx.save();
        bctx.globalAlpha = drawOpacity;
        bctx.drawImage(liveC, 0, 0);
        bctx.restore();
        lctx.clearRect(0, 0, liveC.width, liveC.height);
      }
      hasStroke = !isCanvasBlank();
    };
    liveC.addEventListener('pointerup', finishStroke);
    liveC.addEventListener('pointercancel', finishStroke);

    document.getElementById('noteForm').onsubmit = async e => {
      e.preventDefault();
      errEl.hidden = true;
      const author = authorIn.value.trim();
      const text = textIn.value.trim();
      const drawingData = noteMode === 'draw' ? (!isCanvasBlank() ? baseC.toDataURL('image/png') : '') : '';
      if (!author) return;
      if (noteMode === 'write' && !text) return;
      if (noteMode === 'draw' && !drawingData) {
        errEl.hidden = false;
        errEl.textContent = 'Draw something on the pad first.';
        return;
      }

      if (API_BASE) {
        try {
          const res = await apiFetch('/api/notes', {
            method: 'POST',
            body: JSON.stringify({ author, text, drawing: drawingData, color: noteColor })
          });
          if (res.adminPrompt) {
            openOwnerAuth('login');
            return;
          }
          if (res.visitorToken) {
            visitorToken = res.visitorToken;
            try { localStorage.setItem('ipnotes_vt', visitorToken); } catch (_) {}
          }
          if (res.note) notesList.unshift(res.note);
          renderBgNotes();
          openNotesModal();
        } catch (err) {
          errEl.hidden = false;
          errEl.textContent = err.message;
        }
        return;
      }

      // Offline / pre-Worker local fallback
      if (noteMode === 'write' && window.crypto && crypto.subtle) {
        try {
          const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(author + '\n' + text));
          const hex = Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
          if (hex === 'da73dc5c5d79e6c34d2c4917756ffcec552a65bd2ad0f34e847a41d9c59b09dd') {
            adminToken = 'local-owner';
            try { sessionStorage.setItem('ipnotes_at', adminToken); } catch (_) {}
            syncOwnerBadge();
            openNotesModal();
            return;
          }
        } catch (_) {}
      }
      const spots = [[26, 62], [66, 22], [35, 68], [70, 48], [24, 34], [58, 28]];
      const [sx, sy] = spots[notesList.length % spots.length];
      notesList.unshift({
        id: Date.now(),
        author,
        text,
        drawing: drawingData,
        color: noteColor,
        mine: true,
        x: sx + Math.round(Math.random() * 6 - 3),
        y: sy + Math.round(Math.random() * 6 - 3),
        r0: Math.round(Math.random() * 10 - 5),
        r1: Math.round(Math.random() * 8 - 4),
        dur: 10 + (notesList.length % 5)
      });
      try { localStorage.setItem('ipnotes_local', JSON.stringify(notesList)); } catch (_) {}
      renderBgNotes();
      openNotesModal();
    };
  }

  /* ---- Universal Album-Style Desk Preview Modal ---- */
  const ytThumb = u => {
    const id = (String(u || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/) || [])[1] || '';
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
  };

  function trioHtml(cards) {
    return `<div class="album-trio">${cards.map(c => `<div class="album-shot">
      ${c.img ? `<img src="${esc(c.img)}" alt="${esc(c.title)}">` : `<div class="preview-thumb"><span>${esc(c.badge || c.title)}</span>${c.tag ? `<small>${esc(c.tag)}</small>` : ''}</div>`}
      <b>${esc(c.title)}</b>
      <small>${esc(c.sub || '')}</small>
    </div>`).join('')}</div>`;
  }

  function openDeskPreview(key, item) {
    if (key === 'photo') {
      const html = albumPhotos.length
        ? trioHtml(albumPhotos.map(p => ({ img: p.src, title: p.title, sub: p.album })))
        : '<p style="font-size:.88rem;color:var(--mut)">Loading album preview...</p>';
      openModal(
        'Photobook',
        'Album Preview',
        `${html}
        <p style="margin:.4rem 0 .9rem;font-size:.88rem;color:var(--mut)">A quick glance from the photobook. Open the full two-page book to browse every album.</p>
        <div style="display:flex;justify-content:flex-end;gap:.5rem">
          <button type="button" id="pvClose" class="v2-btn">Close</button>
          <a href="${esc(item.href)}" class="v2-btn primary">Open Photobook →</a>
        </div>`,
        true
      );
      document.getElementById('pvClose').onclick = closeModal;
      return;
    }

    let kicker = item.label;
    let bodyHtml = '';
    let desc = '';
    let ctaLabel = `Open ${item.label} →`;

    if (key === 'reel') {
      kicker = 'Motion & Ads';
      const vids = (siteData?.video?.folders || []).flatMap(f => (f.items || []).map(x => ({ ...x, folder: f.title })));
      const picks = vids.slice(0, 3);
      bodyHtml = picks.length
        ? trioHtml(picks.map(v => ({ img: v.thumb || ytThumb(v.embed), title: v.title, sub: v.folder })))
        : '';
      desc = siteData?.pages?.video?.lede || 'Classwork ads, short films, and visual experiments.';
    } else if (key === 'clapboard') {
      kicker = 'Featured Film';
      const sf = (siteData?.video?.folders || []).find(f => /short films/i.test(f.title));
      const films = sf?.items || [];
      const sam = films.find(x => /samsara/i.test(x.title)) || films[0];
      const others = films.filter(x => x !== sam).slice(0, 1);
      const script = (siteData?.writing?.items || []).find(x => /samsara/i.test(x.title));
      const cards = [];
      if (sam) cards.push({ img: sam.thumb || ytThumb(sam.embed), title: sam.title, sub: sam.date || 'Short Film' });
      if (script) cards.push({ badge: 'Samsara Script', tag: 'PDF · 2023', title: 'Screenplay', sub: 'Marathi / Hindi' });
      others.forEach(o => cards.push({ img: o.thumb || ytThumb(o.embed), title: o.title, sub: 'Short Film' }));
      bodyHtml = cards.length ? trioHtml(cards) : '';
      desc = sam?.desc || 'Samsara (2023) — Marathi thriller short film, St. Xavier’s College, Mumbai.';
      ctaLabel = 'Watch Samsara →';
    } else if (key === 'pen') {
      kicker = 'Scripts & Stories';
      const scripts = (siteData?.writing?.items || []).slice(0, 3);
      bodyHtml = scripts.length
        ? trioHtml(scripts.map(s => ({ img: s.cover || '', badge: s.title, tag: (s.tags || []).slice(0, 2).join(' · ') || 'Script', title: s.title, sub: s.tags?.[0] || 'Written' })))
        : '';
      desc = siteData?.pages?.writing?.lede || 'Scripts, screenplays, and written stories.';
    } else if (key === 'pencil') {
      kicker = 'Drawings & Notebook';
      bodyHtml = trioHtml([
        { badge: 'Graphite', tag: 'Sketches', title: 'Observational', sub: 'Pencil studies' },
        { badge: 'Fineliner', tag: 'Ink', title: 'Line Work', sub: 'Character notes' },
        { badge: 'CSM', tag: 'Boards', title: 'Storyboards', sub: 'Sequential art' }
      ]);
      desc = 'Pencil drawings, notebook studies, and visual exploration plates.';
      ctaLabel = 'Open Sketches →';
    } else if (key === 'folder') {
      kicker = 'Coursework';
      const asn = (siteData?.other || []).find(g => g.title === 'Assignments');
      const items = (asn?.items || []).slice(0, 3);
      bodyHtml = items.length
        ? trioHtml(items.map(it => ({ img: it.cover || '', badge: it.title, tag: 'PDF', title: it.title, sub: 'Assignments' })))
        : '';
      desc = asn?.desc || 'Academic assignments, research decks, and presentations.';
      ctaLabel = 'Open Assignments →';
    } else if (key === 'apps') {
      kicker = 'Personal Tools';
      bodyHtml = trioHtml([
        { badge: 'Draw Studio', tag: 'Live', title: 'Sticky Notes', sub: 'Canvas + HSL' },
        { badge: 'PDF Reader', tag: 'Live', title: 'Webreader', sub: 'Warm / Night' },
        { badge: 'Next Up', tag: 'Slot', title: 'Web Toys', sub: 'Apps Launchpad' }
      ]);
      desc = 'Standalone web apps, interactive desk utilities, and creative software tools.';
      ctaLabel = 'Open Apps →';
    } else if (key === 'idcard') {
      kicker = 'About Me';
      const a = siteData?.about || {};
      const titleLine = a.headline || 'Creative Storyteller and Professional Bullshitter';
      const brief = a.brief || 'Hi, I am Ivan and I just want to create. I care less about fitting into one neat job title and more about taking a half-baked idea and turning it into something people actually want to watch, read, or experience.';
      bodyHtml = `<div class="preview-about">
        <img src="${esc(a.photo || 'images/profile.webp')}" alt="Ivan Philips">
        <div style="min-width:0">
          <b style="display:block;font:400 1.05rem/1.15 var(--f-display)">Ivan Philips</b>
          <small style="display:block;color:var(--mut);font:400 .78rem/1.25 var(--f-sub);margin:.18rem 0 .42rem">${esc(titleLine)}</small>
          <p style="margin:0;font-size:.82rem;line-height:1.45;color:var(--ink)">${esc(brief)}</p>
        </div>
      </div>`;
      desc = 'Full resume, experience, live events, leadership, and contact details.';
    } else if (key === 'diary') {
      kicker = 'Journal';
      bodyHtml = trioHtml([
        { badge: '@ivanphilips', tag: 'Substack', title: 'Publication', sub: 'substack.com' },
        { badge: 'Essays', tag: 'Notes', title: 'Film & Media', sub: 'Reflections' },
        { badge: 'Stories', tag: 'Writing', title: 'Ongoing', sub: 'Opens new tab' }
      ]);
      desc = 'Personal writing, essays, and production notes published on Substack.';
      ctaLabel = 'Open Substack ↗';
    } else if (key === 'safe') {
      kicker = 'Editions';
      bodyHtml = trioHtml([
        { badge: 'Website V1', tag: 'v1.0', title: 'Spiral Book', sub: 'v1/index.html' },
        { badge: 'Website V2', tag: 'Current', title: 'Desk Edition', sub: 'index.html' },
        { badge: 'Vault', tag: 'Switch', title: 'Choose Version', sub: 'Redirect or Back' }
      ]);
      desc = 'Choose between the archived Website V1 spiral book and Website V2.';
      ctaLabel = 'Open Archive Vault →';
    } else if (key === 'paint') {
      kicker = 'Paintings & Studies';
      bodyHtml = trioHtml([
        { badge: 'Paintings', tag: 'Canvas', title: 'Color Studies', sub: 'Artwork Wall' },
        { badge: 'Illustrations', tag: 'Plates', title: 'Mood Frames', sub: 'Visual Studio' },
        { badge: 'Artbook', tag: 'Series', title: 'Ongoing', sub: 'Exhibitions' }
      ]);
      desc = 'Personal artwork, brushwork studies, and artbook plates.';
      ctaLabel = 'Open Artwork →';
    } else if (key === 'headphones') {
      kicker = 'Sound & Score';
      bodyHtml = trioHtml([
        { badge: 'Playlists', tag: 'Audio', title: 'Curated', sub: 'Listening Room' },
        { badge: 'Sound Design', tag: 'Scores', title: 'Audio Studies', sub: 'Cues & Demos' },
        { badge: 'Music', tag: 'Personal', title: 'Tracks', sub: 'Tape Deck' }
      ]);
      desc = 'Playlists, sound experiments, and musical sketches.';
      ctaLabel = 'Open Music →';
    } else if (key === 'comic') {
      kicker = 'Graphic Novel';
      const csmGrp = (siteData?.other || []).find(g => g.title === 'CSM');
      const items = (csmGrp?.items || []).slice(0, 3);
      bodyHtml = items.length
        ? trioHtml(items.map(it => ({ img: it.src || '', badge: it.title, tag: 'CSM', title: it.title, sub: 'Graphic Novel' })))
        : '';
      desc = csmGrp?.desc || 'A detective noire graphic novel written by Ivan Philips and illustrated by Soumitra Lovalekar.';
      ctaLabel = 'Open CSM →';
    } else if (key === 'vinyl') {
      kicker = 'Album Sleeves';
      const albGrp = (siteData?.other || []).find(g => g.title === 'Album Art');
      const items = (albGrp?.items || []).slice(0, 3);
      bodyHtml = items.length
        ? trioHtml(items.map(it => ({ img: it.thumb || it.src || '', badge: it.title, tag: it.date || 'Album Art', title: it.title, sub: it.artist || 'Cover Art' })))
        : '';
      desc = albGrp?.desc || 'Concept album sleeves, typography pairings, and 2:3 music posters.';
      ctaLabel = 'Open Album Art →';
    } else if (key === 'thanks') {
      kicker = 'Gratitude & Credits';
      bodyHtml = trioHtml([
        { badge: 'Family & Cousins', tag: 'Credits', title: 'People', sub: 'Personal Notes' },
        { badge: 'Kenjiro', tag: 'Typeface', title: 'Indotype', sub: 'Creatifont Studios' },
        { badge: 'Logreto', tag: 'Typeface', title: 'Font Liner', sub: 'Ghina Luthfiarieska' }
      ]);
      desc = 'Family, cousins, friends, teachers, and typeface creators credited across this portfolio.';
      ctaLabel = 'Open Thank You →';
    }

    openModal(
      kicker,
      `${item.label} Preview`,
      `${bodyHtml}
      <p style="margin:.4rem 0 .9rem;font-size:.88rem;color:var(--mut)">${esc(desc)}</p>
      <div style="display:flex;justify-content:flex-end;gap:.5rem">
        ${item.status === 'soon'
          ? '<button type="button" id="pvClose" class="v2-btn primary">Got it</button>'
          : `<button type="button" id="pvClose" class="v2-btn">Close</button>
             <a href="${esc(item.href)}" class="v2-btn primary"${item.external ? ' target="_blank" rel="noopener"' : ''}>${esc(ctaLabel)}</a>`}
      </div>`,
      true
    );
    document.getElementById('pvClose').onclick = closeModal;
  }

  /* ---- Bind All Desk Objects ---- */
  document.querySelectorAll('.desk-item').forEach(btn => {
    const key = btn.dataset.key;
    const item = ITEMS[key];
    if (!item) return;

    const enter = () => {
      setWelcome(item.label, item.hint);
      if (key === 'paint') triggerPaintFlow();
    };
    const leave = () => setWelcome('Welcome!', 'IvanPhilips.com');

    btn.addEventListener('mouseenter', enter);
    btn.addEventListener('focus', enter);
    btn.addEventListener('mouseleave', leave);
    btn.addEventListener('blur', leave);
    btn.addEventListener('click', () => {
      if (item.status === 'notes') {
        openNotesModal();
      } else if (item.direct && item.href) {
        location.href = item.href;
      } else {
        openDeskPreview(key, item);
      }
    });
  });

  if (subEl) {
    subEl.addEventListener('click', () => {
      location.href = 'about.html';
    });
  }
})();
