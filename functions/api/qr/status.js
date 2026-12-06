// 扫码登录：轮询状态（转发小蓝页），确认后建立片屿会话
import { json } from '../../_lib/auth.js';
import { createSession, sessionCookie, upsertUser, publicProfile, getPrefs } from '../../_lib/pyauth.js';
const XL = 'https://mc-creator-jerry-webpage.pages.dev';
function allowedOrigin(request){
  const o=request.headers.get('Origin')||'';
  const ok=[new URL(request.url).origin, 'https://mc-creator-jerry-webpage.pages.dev', 'https://jerrycontact.pages.dev'];
  return ok.indexOf(o)!==-1?o:'';
}
function corsHeaders(origin){ const h={'vary':'Origin'}; if(origin){h['access-control-allow-origin']=origin;h['access-control-allow-credentials']='true';} return h; }
export async function onRequestOptions(context){
  const origin=allowedOrigin(context.request);
  if(!origin) return new Response(null,{status:204});
  return new Response(null,{status:204,headers:Object.assign(corsHeaders(origin),{'access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'content-type'})});
}
export async function onRequestGet(context){
  const origin=allowedOrigin(context.request);
  const headers=corsHeaders(origin);
  const url=new URL(context.request.url);
  const sid=url.searchParams.get('sid')||'';
  const poll=url.searchParams.get('poll')||'';
  if(!sid||!poll) return json({status:'invalid'},400,headers);
  let d;
  try{ const r=await fetch(XL+'/api/qr/status?sid='+encodeURIComponent(sid)+'&poll='+encodeURIComponent(poll)); d=await r.json(); }
  catch(e){ return json({status:'network_error'},502,headers); }
  if(!d||d.status!=='ok'||!d.user||!d.user.login) return json(d||{status:'invalid'},200,headers);
  const kv=context.env.PIANYU_KV;
  if(!kv) return json({status:'no_kv'},503,headers);
  const who=d.user.login;
  const sub=String(d.user.uid||d.user.sub||who);
  const isOwner=who.toLowerCase()==='mc-creator-jerry'||who.toLowerCase()==='jerryjwx@163.com';
  const profile={sub:sub,login:who,name:d.user.display_name||d.user.name||who,avatar_url:d.user.avatar||'',isAdmin:isOwner,provider:'xiaolan-qr'};
  const sid2=await createSession(kv,profile);
  await upsertUser(kv,{login:who,name:profile.name,avatar:profile.avatar_url});
  try{ await kv.put('login2sub:'+who,sub); }catch(e){}
  const prefs=await getPrefs(kv,sub);
  const user=publicProfile(profile,prefs);
  user.isReviewer=isOwner; user.role=isOwner?'admin':'member';
  const r=json({status:'ok',user:user},200,headers);
  r.headers.append('set-cookie',sessionCookie(sid2,60*60*24*30));
  return r;
}
