/* Ivan Philips Portfolio V2 — Interactive Desk Landing */
(() => {
  // Set this to your deployed Cloudflare Worker URL once deployed, e.g. 'https://ipportweb-api.<subdomain>.workers.dev'
  const API_BASE = window.NOTES_API || '';

  const ITEMS = {
    reel:      { label: 'Videos',        hint: 'click to open',      href: 'video.html' },
    clapboard: { label: 'Films',         hint: 'coming soon',        status: 'soon', desc: 'A dedicated showcase for upcoming film projects is on the way.' },
    notes:     { label: 'Notes',         hint: 'read & leave notes', status: 'notes' },
    photo:     { label: 'Album',         hint: 'open album preview', status: 'album', href: 'photography.html' },
    idcard:    { label: 'About Me',      hint: 'click to open',      href: 'about.html' },
    diary:     { label: 'Substack',      hint: 'click to open',      href: 'https://substack.com/@ivanphilips', external: true },
    folder:    { label: 'Assignments',   hint: 'click to open',      href: 'other-works.html?folder=Assignments' },
    safe:      { label: 'Archive',       hint: 'website v1',         href: 'v1/index.html' },
    pencil:    { label: 'WIP',           hint: 'click to open',      href: 'other-works.html?folder=WIP' },
    paint:     { label: 'Artbook',       hint: 'coming soon',        status: 'soon', desc: 'Interactive Artbook sketches and paintings are coming soon.' },
    pen:       { label: 'Written Works', hint: 'click to open',      href: 'writing.html' }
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

  let albumPhotos = [];
  let notesList = DEFAULT_NOTES.slice();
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

  /* ---- Load real photos from content.json for Album preview ---- */
  fetch('content.json')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data?.photography?.leisure) return;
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

  /* ---- Floating Background Notes ---- */
  function renderBgNotes() {
    if (!bgNotesEl) return;
    bgNotesEl.innerHTML = notesList.slice(0, 10).map((n, i) => {
      const dx = ((i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 3)) + 'px';
      const dy = ((i % 3 === 0 ? -1 : 1) * (10 + (i % 3) * 3)) + 'px';
      return `<div class="bg-note" style="left:${n.x}%;top:${n.y}%;--r0:${n.r0}deg;--r1:${n.r1}deg;--dx:${dx};--dy:${dy};--dur:${n.dur}s">` +
        `<b>${esc(n.author)}</b><span>${esc(n.text)}</span></div>`;
    }).join('');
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
  function openModal(kicker, title, html, compact = true) {
    modalBox.classList.toggle('compact', compact);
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

  /* ---- Sticky Notes Modal ---- */
  function openNotesModal() {
    const rows = notesList.length
      ? notesList.map(n => {
          const canDel = Boolean(adminToken || n.mine);
          return `<div class="note-row">
            <div><b>${esc(n.author)}:</b> <span>${esc(n.text)}</span></div>
            ${canDel ? `<button type="button" class="v2-btn" style="padding:.2rem .55rem;font-size:.76rem" data-del="${n.id}">${adminToken && !n.mine ? 'Remove' : 'Delete'}</button>` : ''}
          </div>`;
        }).join('')
      : '<p style="font-size:.88rem;color:var(--mut)">No notes yet.</p>';

    openModal(
      'Desk Guestbook',
      'Sticky Notes',
      `<p style="margin:0 0 .5rem;font-size:.86rem;color:var(--mut)">Posted notes float softly in the background. You can delete notes you leave.</p>
      <div class="notes-list">${rows}</div>
      <form id="noteForm" style="display:flex;gap:.45rem;margin-top:.65rem">
        <input id="noteAuthor" class="v2-input" style="max-width:110px" type="text" placeholder="Name" maxlength="24" required>
        <input id="noteText" class="v2-input" type="text" placeholder="Leave a note..." maxlength="140" required>
        <button type="submit" class="v2-btn primary">Post</button>
      </form>
      <p id="noteErr" style="margin:.4rem 0 0;font-size:.8rem;color:var(--mut)" hidden></p>
      ${adminToken ? '<div style="display:flex;justify-content:flex-end;margin-top:.7rem"><button type="button" id="lockOwnerBtn" class="v2-btn" style="font-size:.78rem">Lock Owner</button></div>' : ''}`,
      true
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

    document.getElementById('noteForm').onsubmit = async e => {
      e.preventDefault();
      const author = document.getElementById('noteAuthor').value.trim();
      const text = document.getElementById('noteText').value.trim();
      const errEl = document.getElementById('noteErr');
      if (!author || !text) return;

      if (API_BASE) {
        try {
          const res = await apiFetch('/api/notes', {
            method: 'POST',
            body: JSON.stringify({ author, text })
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
      if (window.crypto && crypto.subtle) {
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

  /* ---- Album 3-Photo Preview Modal ---- */
  function openAlbumModal() {
    const trioHtml = albumPhotos.length
      ? `<div class="album-trio">${albumPhotos.map(p =>
          `<div class="album-shot"><img src="${esc(p.src)}" alt="${esc(p.title)}"><b>${esc(p.title)}</b><small>${esc(p.album)}</small></div>`
        ).join('')}</div>`
      : '<p style="font-size:.88rem;color:var(--mut)">Loading album preview...</p>';

    openModal(
      'Photobook',
      'Album Preview',
      `${trioHtml}
      <p style="margin:.4rem 0 .9rem;font-size:.88rem;color:var(--mut)">A quick glance from the photobook. Open the full two-page book to browse every album.</p>
      <div style="display:flex;justify-content:flex-end;gap:.5rem">
        <button type="button" id="alClose" class="v2-btn">Close</button>
        <a href="photography.html" class="v2-btn primary">Open Photobook →</a>
      </div>`,
      true
    );
    document.getElementById('alClose').onclick = closeModal;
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
      if (item.status === 'soon') {
        openModal(
          'Under Construction',
          `${item.label} — Coming Soon!`,
          `<p style="margin:.4rem 0 1rem;font-size:.92rem;color:var(--mut)">${esc(item.desc)}</p>
          <div style="display:flex;justify-content:flex-end"><button type="button" id="soonOk" class="v2-btn primary">Got it</button></div>`,
          true
        );
        document.getElementById('soonOk').onclick = closeModal;
      } else if (item.status === 'notes') {
        openNotesModal();
      } else if (item.status === 'album') {
        openAlbumModal();
      } else if (item.external) {
        window.open(item.href, '_blank', 'noopener');
      } else if (item.href) {
        location.href = item.href;
      }
    });
  });

  if (subEl) {
    subEl.addEventListener('click', () => {
      location.href = 'about.html';
    });
  }
})();
