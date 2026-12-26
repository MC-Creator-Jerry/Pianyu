// ============================================================
//  pianyu-site / functions/api/admin/login.js
//  POST /api/admin/login  { password }  -> sets pianyu_sid cookie
//  Password comes from the Pages secret PIANYU_ADMIN_PASSWORD.
//  If the secret is missing we FAIL CLOSED (never "empty = open").
// ============================================================

import { createSession } from '../../_lib/store.js';
import { timingSafeEqual, json, COOKIE } from '../../_lib/auth.js';

const FAIL_KEY = 'adminloginfail:';
const FAIL_MAX = 5;
const FAIL_TTL = 15 * 60;

export async function onRequestPost({ request, env }) {
  const expected = env.PIANYU_ADMIN_PASSWORD;
  if (!expected) {
    return json(
      {
        ok: false,
        error: 'not_configured',
        hint: 'Set the admin password: wrangler pages secret put PIANYU_ADMIN_PASSWORD --project-name=jerrypianyu',
      },
      500
    );
  }

  const ip = String(request.headers.get('CF-Connecting-IP') || (request.headers.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim();
  const key = FAIL_KEY + ip;
  let st = {};
  try { st = await env.PIANYU_KV.get(key, 'json') || {}; } catch (e) {}
  if ((Number(st.n) || 0) >= FAIL_MAX) {
    return json({ ok: false, error: 'too_many_attempts' }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const pw = String(body.password || '');
  if (!timingSafeEqual(pw, expected)) {
    try {
      const n = (Number(st.n) || 0) + 1;
      await env.PIANYU_KV.put(key, JSON.stringify({ n: n, until: Date.now() + FAIL_TTL * 1000 }), { expirationTtl: FAIL_TTL });
    } catch (e) {}
    return json({ ok: false, error: 'invalid_credentials' }, 401);
  }

  try { await env.PIANYU_KV.delete(key); } catch (e) {}
  const sid = await createSession(env);
  return json(
    { ok: true },
    200,
    { 'set-cookie': `${COOKIE}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800` }
  );
}
