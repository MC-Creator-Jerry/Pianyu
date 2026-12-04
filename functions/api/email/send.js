// 片屿 /api/email/send —— 转发小蓝页发信
import { json } from '../../_lib/auth.js';

export async function onRequestPost(context) {
  let body;
  try { body = await context.request.json(); }
  catch (e) { return json({ error: '请求格式错误' }, 400); }
  const email = String(body.email || '').trim();
  if (!email) return json({ error: 'bad_email' }, 400);
  try {
    const r = await fetch('https://mc-creator-jerry-webpage.pages.dev/api/email/send', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email, intent: body.intent || 'login' })
    });
    return json(await r.json(), r.status);
  } catch (e) { return json({ error: 'send_failed' }, 502); }
}
