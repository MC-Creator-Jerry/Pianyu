// 扫码登录：创建二维码（转发小蓝页）
const XL = 'https://mc-creator-jerry-webpage.pages.dev';
const ALLOW = ['https://jerrypianyu.pages.dev','https://jerrycontact.pages.dev','https://jerrybookstation.pages.dev','https://jerrymusic.pages.dev','https://jerryteahouse.pages.dev'];
function cors(origin){ const h={'content-type':'application/json; charset=utf-8','cache-control':'no-store'}; if(origin&&ALLOW.indexOf(origin)!==-1){h['access-control-allow-origin']=origin;h['access-control-allow-credentials']='true';} return h; }
export async function onRequestPost(context){
  const origin = context.request.headers.get('Origin') || '';
  try {
    const r = await fetch(XL + '/api/qr/create', { method:'POST' });
    const d = await r.json();
    return new Response(JSON.stringify(d), { status:r.status, headers:cors(origin) });
  } catch(e){ return new Response(JSON.stringify({error:'create_failed'}), { status:502, headers:cors(origin) }); }
}
export async function onRequestOptions(context){
  const origin=context.request.headers.get('Origin')||'';
  return new Response(null,{status:204,headers:cors(origin)});
}
