// 片屿 /api/email/verify —— 转发小蓝页校验，成功后创建 pianyu_uid 会话
import { json } from '../../_lib/auth.js';
import { createSession, sessionCookie, upsertUser, publicProfile } from '../../_lib/pyauth.js';

export async function onRequestPost(context) {
  let body;
  try { body = await context.request.json(); }
  catch (e) { return json({ error: '请求格式错误' }, 400); }
  const email = String(body.email || '').trim();
  const code = String(body.code || '').trim();
  if (!email || !/^\d{6}$/.test(code)) return json({ error: 'invalid_code' }, 400);

  let d;
  try {
    const r = await fetch('https://mc-creator-jerry-webpage.pages.dev/api/email/verify', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email, code: code })
    });
    d = await r.json();
    if (!r.ok || !d || !d.login) return json(d && d.error ? d : { error: 'invalid_code' }, r.status);
  } catch (e) { return json({ error: '网络错误' }, 502); }

  const kv = context.env.PIANYU_KV;
  const who = d.login;
  const profile = {
    sub: who, login: who, name: d.display_name || who,
    avatar_url: '', isAdmin: false, provider: 'xiaolan-email'
  };
  const sid = await createSession(kv, profile);
  await upsertUser(kv, { login: who, name: profile.name, avatar: '' });
  const user = publicProfile(profile, {});
  const out = json({ ok: true, user: user }, 200);
  out.headers.append('set-cookie', sessionCookie(sid, 60 * 60 * 24 * 30));
  return out;
}
