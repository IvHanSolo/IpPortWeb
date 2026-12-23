/**
 * Cloudflare Worker API for Ivan Philips Portfolio V2
 * Handles:
 *  - Public Sticky Notes (GET /api/notes, POST /api/notes, DELETE /api/notes/:id)
 *  - Server-side hidden admin trigger (checked against Worker Secrets)
 *  - Visitor-owned note deletion via HMAC-signed visitor tokens
 *  - Owner login (Password + PIN) and Gmail OTP password/PIN reset via Resend
 */

const enc = new TextEncoder();
const dec = new TextDecoder();
const MAX_BODY_BYTES = 131072;
const PBKDF2_ITERS = 100000;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowOrigin = allowed.includes(origin) || isLocal ? origin : allowed[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Visitor-Token',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders }
  });
}

async function readJsonLimited(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY_BYTES) throw new Error('PAYLOAD_TOO_LARGE');
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new Error('PAYLOAD_TOO_LARGE');
  return raw ? JSON.parse(raw) : {};
}

function toB64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(str) {
  const pad = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function sha256B64(input) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(String(input)));
  return toB64Url(new Uint8Array(buf));
}

async function timingSafeTextEqual(a, b) {
  const ha = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(a || ''))));
  const hb = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(b || ''))));
  return timingSafeEqualBytes(ha, hb);
}

async function hashSecret(value) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERS },
    key,
    256
  );
  return `${PBKDF2_ITERS}:${toB64Url(salt)}:${toB64Url(new Uint8Array(bits))}`;
}

async function verifySecret(value, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 3) return false;
  const iters = Number(parts[0]);
  const salt = fromB64Url(parts[1]);
  const expected = fromB64Url(parts[2]);
  const key = await crypto.subtle.importKey('raw', enc.encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iters },
    key,
    expected.length * 8
  );
  return timingSafeEqualBytes(new Uint8Array(bits), expected);
}

async function signToken(payload, secret) {
  const body = toB64Url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${toB64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token, secret) {
  if (!token || !secret) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [body, sigStr] = parts;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  let provided;
  try {
    provided = fromB64Url(sigStr);
  } catch {
    return null;
  }
  if (!timingSafeEqualBytes(expected, provided)) return null;
  try {
    const data = JSON.parse(dec.decode(fromB64Url(body)));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

async function getAdminRow(env) {
  let row = await env.DB.prepare('SELECT email, password_hash, pin_hash FROM admin_auth WHERE id = 1').first();
  if (!row && env.ADMIN_BOOTSTRAP_PASSWORD && env.ADMIN_BOOTSTRAP_PIN) {
    const pHash = await hashSecret(env.ADMIN_BOOTSTRAP_PASSWORD);
    const pinHash = await hashSecret(env.ADMIN_BOOTSTRAP_PIN);
    const email = env.OWNER_EMAIL || 'ivan913.ip@gmail.com';
    await env.DB.prepare(
      'INSERT OR IGNORE INTO admin_auth (id, email, password_hash, pin_hash) VALUES (1, ?, ?, ?)'
    ).bind(email, pHash, pinHash).run();
    row = { email, password_hash: pHash, pin_hash: pinHash };
  }
  return row;
}

function noteLayout(index) {
  const spots = [
    [26, 62], [66, 22], [35, 68], [70, 48], [24, 34], [58, 28], [44, 22], [54, 68]
  ];
  const [bx, by] = spots[index % spots.length];
  const rnd = crypto.getRandomValues(new Uint8Array(3));
  return {
    x: bx + (rnd[0] % 7) - 3,
    y: by + (rnd[1] % 7) - 3,
    r0: (rnd[2] % 11) - 5,
    r1: ((rnd[0] + rnd[2]) % 9) - 4,
    dur: 10 + (index % 5)
  };
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const secret = env.SESSION_SECRET;
    if (!secret) {
      return json({ error: 'Server missing SESSION_SECRET.' }, 500, cors);
    }

    const bearer = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    const adminPayload = await verifyToken(bearer, secret);
    const isAdmin = Boolean(adminPayload && adminPayload.role === 'owner');

    const rawVisitorTok = request.headers.get('X-Visitor-Token') || '';
    const visitorPayload = await verifyToken(rawVisitorTok, secret);
    const visitorHash = visitorPayload?.vid ? await sha256B64(visitorPayload.vid) : '';

    try {
      // GET /api/notes
      if (path === '/api/notes' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, author, body, drawing, note_color, visitor_hash, pos_x, pos_y, rot0, rot1, dur, created_at FROM notes ORDER BY id DESC LIMIT 40'
        ).all();

        const notes = (results || []).map(r => ({
          id: r.id,
          author: r.author,
          text: r.body,
          drawing: r.drawing || '',
          color: r.note_color || '',
          x: r.pos_x,
          y: r.pos_y,
          r0: r.rot0,
          r1: r.rot1,
          dur: r.dur,
          mine: Boolean(visitorHash && r.visitor_hash === visitorHash),
          createdAt: r.created_at
        }));
        return json({ notes, isAdmin }, 200, cors);
      }

      // POST /api/notes
      if (path === '/api/notes' && request.method === 'POST') {
        const body = await readJsonLimited(request);
        const author = String(body.author || '').trim().slice(0, 24);
        const text = String(body.text || '').trim().slice(0, 140);
        const rawDraw = String(body.drawing || '');
        const drawing = /^data:image\/png;base64,[A-Za-z0-9+/=]{20,90000}$/.test(rawDraw) ? rawDraw : '';
        const rawColor = String(body.color || '').trim();
        const noteColor = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : '';
        if (!author || (!text && !drawing)) {
          return json({ error: 'Name and note or drawing are required.' }, 400, cors);
        }

        // Hidden server-side trigger check (never stored in public notes)
        if (env.ADMIN_TRIGGER_NAME && env.ADMIN_TRIGGER_NOTE) {
          const nameMatch = await timingSafeTextEqual(author, env.ADMIN_TRIGGER_NAME);
          const noteMatch = await timingSafeTextEqual(text, env.ADMIN_TRIGGER_NOTE);
          if (nameMatch && noteMatch) {
            return json({ adminPrompt: true }, 200, cors);
          }
        }

        let vid = visitorPayload?.vid;
        let nextVisitorToken = null;
        if (!vid) {
          vid = crypto.randomUUID();
          nextVisitorToken = await signToken({ vid, role: 'visitor' }, secret);
        }
        const vHash = await sha256B64(vid);

        const countRes = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM notes').first();
        const layout = noteLayout(Number(countRes?.cnt || 0));

        const ins = await env.DB.prepare(
          'INSERT INTO notes (author, body, drawing, note_color, visitor_hash, pos_x, pos_y, rot0, rot1, dur) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, created_at'
        ).bind(author, text, drawing, noteColor, vHash, layout.x, layout.y, layout.r0, layout.r1, layout.dur).first();

        console.log(JSON.stringify({ event: 'note_created', id: ins?.id }));
        return json({
          note: {
            id: ins.id,
            author,
            text,
            drawing,
            color: noteColor,
            x: layout.x,
            y: layout.y,
            r0: layout.r0,
            r1: layout.r1,
            dur: layout.dur,
            mine: true,
            createdAt: ins.created_at
          },
          visitorToken: nextVisitorToken
        }, 201, cors);
      }

      // DELETE /api/notes/:id
      const delMatch = path.match(/^\/api\/notes\/(\d+)$/);
      if (delMatch && request.method === 'DELETE') {
        const noteId = Number(delMatch[1]);
        const row = await env.DB.prepare('SELECT id, visitor_hash FROM notes WHERE id = ?').bind(noteId).first();
        if (!row) return json({ error: 'Note not found.' }, 404, cors);

        const ownsNote = Boolean(visitorHash && row.visitor_hash === visitorHash);
        if (!isAdmin && !ownsNote) {
          return json({ error: 'Not authorized to delete this note.' }, 403, cors);
        }

        await env.DB.prepare('DELETE FROM notes WHERE id = ?').bind(noteId).run();
        console.log(JSON.stringify({ event: 'note_deleted', id: noteId, byAdmin: isAdmin }));
        return json({ ok: true, id: noteId }, 200, cors);
      }

      // POST /api/admin/login
      if (path === '/api/admin/login' && request.method === 'POST') {
        const body = await readJsonLimited(request);
        const password = String(body.password || '');
        const pin = String(body.pin || '');
        const row = await getAdminRow(env);
        if (!row) {
          return json({ error: 'Owner credentials not initialized. Request a Gmail OTP reset first.' }, 400, cors);
        }
        const okPass = await verifySecret(password, row.password_hash);
        const okPin = await verifySecret(pin, row.pin_hash);
        if (!okPass || !okPin) {
          console.log(JSON.stringify({ event: 'admin_login_failed' }));
          return json({ error: 'Invalid password or PIN.' }, 401, cors);
        }
        const adminToken = await signToken({ role: 'owner', exp: Date.now() + 12 * 3600 * 1000 }, secret);
        console.log(JSON.stringify({ event: 'admin_login_success' }));
        return json({ adminToken }, 200, cors);
      }

      // POST /api/admin/otp (sends 6-digit code strictly to OWNER_EMAIL via Resend)
      if (path === '/api/admin/otp' && request.method === 'POST') {
        if (!env.RESEND_API_KEY) {
          return json({ error: 'Email service (RESEND_API_KEY) is not configured yet.' }, 500, cors);
        }
        const ownerEmail = env.OWNER_EMAIL || 'ivan913.ip@gmail.com';
        const num = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
        const otp = String(num).padStart(6, '0');
        const codeHash = await sha256B64(otp);
        const expiresAt = Date.now() + 10 * 60 * 1000;

        await env.DB.prepare('UPDATE otp_codes SET used = 1 WHERE used = 0').run();
        await env.DB.prepare('INSERT INTO otp_codes (code_hash, expires_at) VALUES (?, ?)').bind(codeHash, expiresAt).run();

        const mailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: env.EMAIL_FROM || 'Ivan Portfolio <onboarding@resend.dev>',
            to: [ownerEmail],
            subject: 'IvanPhilips.com — Owner Verification Code',
            text: `Your one-time verification code is: ${otp}\n\nIt expires in 10 minutes.`
          })
        });

        if (!mailRes.ok) {
          const errText = await mailRes.text();
          console.log(JSON.stringify({ event: 'otp_email_error', status: mailRes.status, detail: errText }));
          return json({ error: 'Could not send Gmail verification email.' }, 502, cors);
        }
        console.log(JSON.stringify({ event: 'otp_sent', to: ownerEmail }));
        return json({ ok: true, sentTo: ownerEmail }, 200, cors);
      }

      // POST /api/admin/reset
      if (path === '/api/admin/reset' && request.method === 'POST') {
        const body = await readJsonLimited(request);
        const otp = String(body.otp || '').trim();
        const newPassword = String(body.password || '').trim();
        const newPin = String(body.pin || '').trim();
        if (!otp || newPassword.length < 6 || newPin.length < 4) {
          return json({ error: 'Provide the 6-digit OTP, a password (6+ chars), and a PIN (4+ chars).' }, 400, cors);
        }

        const latest = await env.DB.prepare(
          'SELECT id, code_hash, expires_at, attempts FROM otp_codes WHERE used = 0 ORDER BY id DESC LIMIT 1'
        ).first();
        if (!latest || Date.now() > latest.expires_at || latest.attempts >= 5) {
          return json({ error: 'Verification code expired or locked. Request a new code.' }, 400, cors);
        }

        const providedHash = await sha256B64(otp);
        const match = await timingSafeTextEqual(providedHash, latest.code_hash);
        if (!match) {
          await env.DB.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').bind(latest.id).run();
          return json({ error: 'Incorrect verification code.' }, 401, cors);
        }

        await env.DB.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').bind(latest.id).run();

        const pHash = await hashSecret(newPassword);
        const pinHash = await hashSecret(newPin);
        const ownerEmail = env.OWNER_EMAIL || 'ivan913.ip@gmail.com';
        await env.DB.prepare(
          `INSERT INTO admin_auth (id, email, password_hash, pin_hash)
           VALUES (1, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, pin_hash = excluded.pin_hash, updated_at = datetime('now')`
        ).bind(ownerEmail, pHash, pinHash).run();

        const adminToken = await signToken({ role: 'owner', exp: Date.now() + 12 * 3600 * 1000 }, secret);
        console.log(JSON.stringify({ event: 'admin_credentials_reset' }));
        return json({ adminToken }, 200, cors);
      }

      return json({ error: 'Not found' }, 404, cors);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        return json({ error: 'Payload too large.' }, 413, cors);
      }
      console.log(JSON.stringify({ event: 'worker_error', message: String(err) }));
      return json({ error: 'Internal server error' }, 500, cors);
    }
  }
};
