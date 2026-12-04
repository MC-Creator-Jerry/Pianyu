// ============================================================
//  pianyu-site / functions/api/login/password.js
//  POST /api/login/password —— 沿用小蓝页 KV 中已有账号密码登录
//  校验 USER_PREFS 的 pwd_hash，成功后在片屿域下种 pianyu_uid 会话。
// ============================================================

import { json } from '../../_lib/auth.js';
import { createSession, sessionCookie, upsertUser, publicProfile, getPrefs } from '../../_lib/pyauth.js';
import { getProMember } from '../../_lib/pycode.js';

const PWD_COOKIE = 'xl_pwd_session';

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function verifyPassword(stored, plain) {
  try {
    const parts = String(stored).split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(String(plain)), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: hexToBytes(parts[1]), iterations: Number(parts[2]), hash: 'SHA-256' },
      key, 256
    );
    return bytesToHex(bits) === parts[3].toLowerCase();
  } catch (e) { return false; }
}
async function findAccount(env, login) {
  const needle = String(login || '').trim().toLowerCase();
  if (!needle || !env.USER_PREFS) return null;
  let cursor;
  do {
    const list = await env.USER_PREFS.list({ prefix: 'acct:', cursor, limit: 1000 });
    for (const k of list.keys) {
      if (k.name.slice(5).indexOf(':') !== -1) continue;
      const raw = await env.USER_PREFS.get(k.name, 'text');
      if (!raw) continue;
      let a;
      try { a = JSON.parse(raw); } catch (e) { continue; }
      if (!a || !a.id) continue;
      if (String(a.login || '').toLowerCase() === needle || String(a.email || '').toLowerCase() === needle) return a;
    }
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
  return null;
}
function corsHeaders(request, origin) {
  const h = { 'vary': 'Origin' };
  if (origin) {
    h['access-control-allow-origin'] = origin;
    h['access-control-allow-credentials'] = 'true';
  }
  return h;
}
function allowedOrigin(request) {
  const o = request.headers.get('Origin') || '';
  const ok = [new URL(request.url).origin, 'https://mc-creator-jerry-webpage.pages.dev', 'https://jerrycontact.pages.dev'];
  return ok.indexOf(o) !== -1 ? o : '';
}
function res(data, status, headers) {
  return json(data, status, headers || {});
}

export async function onRequestOptions(context) {
  const origin = allowedOrigin(context.request);
  if (!origin) return new Response(null, { status: 204 });
  return new Response(null, {
    status: 204,
    headers: Object.assign(corsHeaders(context.request, origin), {
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type'
    })
  });
}

export async function onRequestPost(context) {
  const origin = allowedOrigin(context.request);
  const headers = corsHeaders(context.request, origin);
  let body;
  try { body = await context.request.json(); }
  catch (e) { return res({ error: '请求格式错误' }, 400, headers); }
  const login = String(body.login || body.email || '').trim();
  const password = String(body.password || '');
  if (!login || !password) return res({ error: '请输入账号和密码' }, 400, headers);

  const acct = await findAccount(context.env, login);
  if (!acct || !acct.pwd_hash || !(await verifyPassword(acct.pwd_hash, password))) {
    return res({ error: '账号或密码错误' }, 401, headers);
  }

  const who = acct.login || acct.email || login;
  const kv = context.env.PIANYU_KV;
  if (!kv) return res({ error: '登录服务暂不可用' }, 503, headers);

  const sub = String(acct.gh_id || acct.id || who);
  const isOwner = who.toLowerCase() === 'mc-creator-jerry' || who.toLowerCase() === 'jerryjwx@163.com';
  const profile = {
    sub: sub,
    login: who,
    name: acct.display_name || who,
    avatar_url: acct.avatar_url || '',
    isAdmin: isOwner,
    provider: 'xiaolan-password'
  };
  const sid = await createSession(kv, profile);
  await upsertUser(kv, { login: who, name: profile.name, avatar: profile.avatar_url });
  try { await kv.put('login2sub:' + who, sub); } catch (e) { /* 忽略 */ }

  const prefs = await getPrefs(kv, sub);
  const user = publicProfile(profile, prefs);
  try { user.promember = await getProMember(kv, sub); } catch (e) { user.promember = null; }
  let reviewer = isOwner;
  try {
    const raw = await kv.get('reviewer:list');
    const list = raw ? JSON.parse(raw) : [];
    reviewer = reviewer || (Array.isArray(list) && list.indexOf(who) !== -1);
  } catch (e) { /* 忽略 */ }
  user.isReviewer = reviewer;
  user.role = isOwner ? 'admin' : (reviewer ? 'reviewer' : (user.promember ? 'sponsor' : 'member'));

  const r = res({ ok: true, user: user }, 200, headers);
  r.headers.append('set-cookie', sessionCookie(sid, 60 * 60 * 24 * 30));
  return r;
}
