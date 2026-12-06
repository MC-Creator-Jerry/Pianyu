// ============================================================
//  片屿 pianyu-site  /  assets/pianyu.js
//  Shared helpers (no framework).
// ============================================================

// 管理员身份判定统一放在服务端 /api/admin/me（站长 SSO isAdmin 或 管理员账户 pianyu_sid），
// 前端只读 data.isAdmin，不在本地硬编码站主用户名。

window.PY = {
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  },

  async api(path, opts = {}) {
    const res = await fetch(path, {
      headers: { 'content-type': 'application/json' },
      ...opts,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { res, data };
  },

  qs(name) {
    return new URLSearchParams(location.search).get(name) || '';
  },

  fmtDate(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  fmtViews(n) {
    n = Number(n) || 0;
    if (n >= 10000) return (n / 10000).toFixed(1) + ' 万';
    return String(n);
  },

  fmtTime(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  },

  // 作品类型：原创 / 二创 / 三创及以上 / 搬运
  WORK_TYPES: { original: '原创', derivative: '二创', remix: '三创及以上', repost: '搬运' },

  // 直链媒体（可由本地 <video> 静音预览）
  isDirectMedia(url) {
    return /\.(mp4|webm|ogg|ogv|mov|m4v|m3u8)([#?]|$)/i.test(url || '');
  },
  // 把外链解析成可预览的嵌入地址（B站/YouTube 等）
  embedUrl(url) {
    const u = url || '';
    let m;
    if ((m = u.match(/bilibili\.com\/video\/(BV[\w]+)/i))) {
      return 'https://player.bilibili.com/player.html?bvid=' + m[1] + '&high_quality=1&autoplay=0&danmaku=0';
    }
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/i))) {
      return 'https://www.youtube.com/embed/' + m[1] + '?autoplay=1&mute=1';
    }
    return null;
  },
  // 悬停卡片时启用视频预览（直链静音自动播放；嵌入加载播放器）
  attachPreview(card, v) {
    const thumb = card.querySelector('.thumb');
    if (!thumb) return;
    const img = thumb.querySelector('img');
    const ph = thumb.querySelector('.ph');
    const restore = () => {
      if (img) img.style.display = '';
      if (ph) ph.style.display = v.cover ? 'none' : 'flex';
    };
    let node = null, busy = false;
    card.addEventListener('mouseenter', () => {
      if (busy || node) return;
      busy = true;
      const url = v.url || '';
      if (PY.isDirectMedia(url)) {
        const vd = document.createElement('video');
        vd.src = url; vd.muted = true; vd.loop = true; vd.playsInline = true;
        vd.setAttribute('playsinline', '');
        vd.className = 'pv';
        vd.preload = 'auto';
        thumb.appendChild(vd);
        node = vd;
        if (img) img.style.display = 'none';
        if (ph) ph.style.display = 'none';
        const p = vd.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        const eu = PY.embedUrl(url);
        if (!eu) { busy = false; return; }
        const fr = document.createElement('iframe');
        fr.src = eu; fr.className = 'pv';
        fr.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture');
        fr.setAttribute('allowfullscreen', '');
        fr.setAttribute('referrerpolicy', 'no-referrer');
        thumb.appendChild(fr);
        node = fr;
        if (img) img.style.display = 'none';
        if (ph) ph.style.display = 'none';
      }
    });
    card.addEventListener('mouseleave', () => {
      if (node && node.tagName === 'VIDEO') { try { node.pause(); } catch (e) {} }
      if (node) { node.remove(); node = null; }
      restore();
      busy = false;
    });
  },

  // Build a card element for a video
  card(v) {
    const a = document.createElement('a');
    a.className = 'card';
    a.href = 'watch.html?id=' + encodeURIComponent(v.id);
    const wt = v.workType;
    const wtTxt = wt ? ((window.PY.WORK_TYPES && window.PY.WORK_TYPES[wt]) || wt) : '';
    const tags = (v.tags || [])
      .map((t) => `<span class="tag">${window.PY.esc(t)}</span>`)
      .join('');
    const thumbInner = v.cover
      ? `<img src="${window.PY.esc(v.cover)}" alt="" loading="lazy" onerror="this.style.display='none';this.parentNode.querySelector('.ph').style.display='flex'">`
      : '';
    a.innerHTML = `
      <div class="thumb">
        ${thumbInner}
        <div class="ph" style="${v.cover ? 'display:none' : ''}">▶</div>
        ${v.duration ? `<span class="dur">${window.PY.esc(v.duration)}</span>` : ''}
      </div>
      <div class="body">
        <div class="title">${window.PY.esc(v.title)}${wt ? ` <span class="wt-badge wt-${wt}">${wtTxt}</span>` : ''}</div>
        <div class="meta"><span>${window.PY.fmtViews(v.views)} 位岛民看过</span><span>${window.PY.fmtDate(v.createdAt)}</span>${v.author?`<span>· ${window.PY.esc(v.author.owner?'站长':(v.author.name||'岛民'))} 发布</span>`:''}</div>
        ${tags ? `<div class="tags">${tags}</div>` : ''}
      </div>`;
    PY.attachPreview(a, v);
    return a;
  },

  // 是否具备管理能力（站长 SSO 或 管理员账户）。服务端已合并两种身份，
  // 前端一律用这个判断，不再区分 isAdmin/isOwner。
  async isAdmin() {
    const { data } = await this.api('/api/admin/me');
    return !!(data && data.isAdmin);
  },

  // 举报处理面板渲染（站长「上新」页 + 管理员控制台共用）
  // box: 列表容器元素；cnt: 计数元素（可选）
  async renderReports(box, cnt) {
    if (!box) return;
    const { res, data } = await PY.api('/api/admin/reports');
    if (!res.ok || !data || !data.ok) {
      box.innerHTML = '<p class="hint">读取失败（仅管理员可见）。</p>';
      if (cnt) cnt.textContent = '0';
      return;
    }
    const rs = data.reports || [];
    if (cnt) cnt.textContent = rs.length;
    if (!rs.length) { box.innerHTML = '<p class="hint">暂无待处理的举报。</p>'; return; }
    const REASON_TXT = { spam: '垃圾广告/刷屏', abuse: '不当或有害内容', copyright: '侵权/未授权', other: '其他' };
    const KIND_TXT = { video: '视频', comment: '屿论', danmaku: '定点屿论' };
    box.innerHTML = rs.map((r) => {
      const kind = KIND_TXT[r.kind] || r.kind;
      const reason = REASON_TXT[r.reason] || '其他';
      const target = r.kind === 'video' ? '' : ('<span class="rt">目标 ID：' + PY.esc(r.targetId) + '</span>');
      return '<div class="report-item" data-id="' + PY.esc(r.id) + '">' +
        '<div class="r-top"><span class="r-kind">' + PY.esc(kind) + '</span>' +
          '<a class="r-video" href="watch.html?id=' + encodeURIComponent(r.videoId) + '" target="_blank">' + PY.esc(r.videoTitle || r.videoId) + '</a>' +
          '<span class="r-when">' + PY.fmtDate(r.createdAt) + '</span></div>' +
        '<div class="r-meta"><span class="r-reason">理由：' + PY.esc(reason) + '</span>' +
          '<span class="r-by">举报人：' + PY.esc(r.name) + (r.login ? ' @' + PY.esc(r.login) : '') + '</span>' + target + '</div>' +
        (r.text ? '<div class="r-text">' + PY.esc(r.text) + '</div>' : '') +
        '<div class="r-actions">' +
          '<button class="btn sm" data-act="jump">跳转查看</button>' +
          '<button class="btn sm" data-act="resolve">已处理</button>' +
          '<button class="btn sm danger" data-act="delete">删除内容</button>' +
        '</div></div>';
    }).join('');
    box.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = async () => {
        const id = b.closest('.report-item').dataset.id;
        const act = b.dataset.act;
        if (act === 'jump') {
          const r = rs.find((x) => x.id === id);
          if (r) PY.gotoReportContent(r);
          return;
        }
        if (act === 'delete' && !confirm('确定删除被举报的内容？视频将整体删除，屿论/定点屿论仅删该条。')) return;
        const { res: r2, data: d2 } = await PY.api('/api/admin/reports', { method: 'POST', body: JSON.stringify({ id, action: act }) });
        if (r2.ok) PY.renderReports(box, cnt);
        else alert('操作失败：' + ((d2 && d2.error) || r2.status));
      };
    });
    // 从被举报内容页处理完回到面板时，还原到跳转前的滚动位置
    PY.restoreReportScroll();
  },

  // 从面板跳到被举报的内容页：记下返回页 + 当前滚动位置，带上 report / tid 参数
  gotoReportContent(r) {
    try {
      sessionStorage.setItem('pianyu_report_scroll', String(window.scrollY));
      sessionStorage.setItem('pianyu_report_return', location.pathname);
      sessionStorage.setItem('pianyu_report_id', r.id);
    } catch (e) {}
    let url = 'watch.html?id=' + encodeURIComponent(r.videoId) + '&report=' + encodeURIComponent(r.id);
    if (r.kind !== 'video' && r.targetId) url += '&tid=' + encodeURIComponent(r.targetId);
    location.href = url;
  },

  // 返回面板后，把滚动位置还原到跳转前的位置（只生效一次）
  restoreReportScroll() {
    try {
      const y = sessionStorage.getItem('pianyu_report_scroll');
      if (y != null) {
        window.scrollTo(0, Number(y) || 0);
        sessionStorage.removeItem('pianyu_report_scroll');
      }
    } catch (e) {}
  },
};

/* 爱发电「发布功能升级」计划下单地址（全站统一入口） */
PY.AFDIAN_URL =
  'https://ifdian.net/order/create?plan_id=8ffb1aa0b87711f1b03952540025c377&product_type=0';
PY.AFDIAN_PRICE = '¥13.25';

// 带片屿用户标识的下单链接：把 sub 写进 custom_order_id（爱发电回传 webhook，
// 用于自动发放升级权益）。未登录时回落到不带 sub 的基础链接。
PY.afdianUrl = function (sub) {
  if (!sub) return PY.AFDIAN_URL;
  return PY.AFDIAN_URL + '&custom_order_id=' + encodeURIComponent('pianyu:' + sub);
};

// 全站统一的「发布功能升级」卡片（上新页 + 设置页共用同一套结构 / 同一份文案）。
// sub 带上当前用户标识，便于爱发电 webhook 自动归因发放权益。
PY.upgradeCard = function (sub) {
  return (
    '<div class="plan-card">' +
      '<div class="plan-main">' +
        '<div class="plan-name">片屿 · 发布功能升级</div>' +
        '<div class="plan-price">' + PY.AFDIAN_PRICE + '<span>/月</span></div>' +
        '<ul class="plan-benefits">' +
          '<li>开通后片屿每日发布帖子上限 +10</li>' +
          '<li>解锁高级版功能</li>' +
        '</ul>' +
      '</div>' +
      '<div class="plan-cta">' +
        '<a class="btn primary" href="' + PY.afdianUrl(sub) + '" target="_blank" rel="noopener">发电 ' + PY.AFDIAN_PRICE + ' /月</a>' +
      '</div>' +
    '</div>'
  );
};

/* ============================================================
   深浅模式
   localStorage: pianyu-theme = 'dark' | 'light' | 'auto'
   未设置时跟随系统；系统也读不到则回到 dark（片屿本色）。
   ============================================================ */
PY.theme = {
  KEY: 'pianyu-theme',

  pref() {
    try {
      return localStorage.getItem(this.KEY) || 'auto';
    } catch (e) {
      return 'auto';
    }
  },

  resolve() {
    const p = this.pref();
    if (p === 'dark' || p === 'light') return p;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (e) {
      /* ignore */
    }
    return 'dark';
  },

  apply(t) {
    document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.textContent = t === 'light' ? '🌙' : '☀️';
      btn.title = t === 'light' ? '切换到深色模式' : '切换到浅色模式';
      btn.setAttribute('aria-label', btn.title);
    }
  },

  // 只做「深/浅」二态切换；点过之后就固定，不再跟随系统
  toggle() {
    const next = this.resolve() === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem(this.KEY, next);
    } catch (e) {
      /* ignore */
    }
    this.apply(next);
  },

  init() {
    this.apply(this.resolve());
    const btn = document.getElementById('themeToggle');
    if (btn) btn.addEventListener('click', () => this.toggle());
    // 跟随系统时，系统切换则实时跟随
    try {
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: light)');
        const on = () => {
          if (this.pref() === 'auto') this.apply(this.resolve());
        };
        if (mq.addEventListener) mq.addEventListener('change', on);
        else if (mq.addListener) mq.addListener(on);
      }
    } catch (e) {
      /* ignore */
    }
  },
};

/* ============================================================
   岛民身份（小蓝页 SSO）
   ============================================================ */
PY.user = {
  _cached: undefined,

  async load(force) {
    if (!force && this._cached !== undefined) return this._cached;
    const { data } = await PY.api('/api/me');
    this._cached = (data && data.ok && data.user) || null;
    return this._cached;
  },

  initial(u) {
    const s = String((u && (u.name || u.login)) || '岛').trim();
    return s ? s.slice(0, 1).toUpperCase() : '岛';
  },

  // 登录 / 登出后回到当前页
  loginUrl() {
    const next = location.pathname + location.search;
    return '/api/sso/start?next=' + encodeURIComponent(next);
  },

  async logout() {
    await PY.api('/api/logout', { method: 'POST' });
    this._cached = null;
    location.reload();
  },

  // 把头像 / 登录按钮渲染进容器
  async mount(slotId) {
    const slot = document.getElementById(slotId || 'hdrRight');
    if (!slot) return;

    const u = await this.load(true);

    const wrap = document.createElement('div');
    wrap.className = 'user-wrap';

    if (!u) {
      wrap.innerHTML =
        '<a class="login-btn" href="' + PY.esc(this.loginUrl()) + '">登录/注册</a>';
      slot.appendChild(wrap);
      return;
    }

    const av = u.avatar_url
      ? '<img src="' + PY.esc(u.avatar_url) + '" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'fb\',textContent:\'' + PY.esc(this.initial(u)) + '\'}))">'
      : '<span class="fb">' + PY.esc(this.initial(u)) + '</span>';

    wrap.innerHTML =
      '<button class="avatar-btn" id="avatarBtn" aria-haspopup="true" aria-expanded="false">' +
      av +
      '<span class="nm">' + PY.esc(u.name || u.login || '岛民') + '</span>' +
      '</button>' +
      '<div class="menu hide" id="userMenu" role="menu">' +
      '<div class="hd"><div class="n">' + PY.esc(u.name || u.login || '岛民') +
      (u.isAdmin ? '<span class="badge">站长</span>' : '') +
      (u.promember && u.promember.active ? '<span class="badge">⚡升级-付费成员</span>' : '') +
      '</div><div class="l">' + PY.esc(u.login ? '@' + u.login : '小蓝页账户') + '</div></div>' +
      '<div class="sep"></div>' +
      '<a role="menuitem" href="creator.html">创作岛</a>' +
      '<a role="menuitem" href="profile.html">我的主页</a>' +
      '<a role="menuitem" href="settings.html">设置</a>' +
      '<a role="menuitem" id="afdianItem" href="' + PY.AFDIAN_URL + '" target="_blank" rel="noopener">⚡ 发电支持 · 升级</a>' +
      '<div class="sep"></div>' +
      '<button role="menuitem" id="logoutBtn">退出登录</button>' +
      '</div>';

    slot.appendChild(wrap);

    // 发电入口带上当前用户标识，便于 webhook 自动归因
    const afd = wrap.querySelector('#afdianItem');
    if (afd) afd.href = PY.afdianUrl(u && u.sub);

    // 管理员：在「设置」下方额外显示「管理员」入口（仅管理员可见，异步确认不阻塞菜单）
    PY.isAdmin().then((ok) => {
      if (!ok) return;
      const setItem = menu.querySelector('a[href="settings.html"]');
      if (!setItem) return;
      const a = document.createElement('a');
      a.setAttribute('role', 'menuitem');
      a.href = 'settings.html#adminPanel';
      a.textContent = '管理员面板';
      a.style.color = 'var(--accent)';
      a.style.fontWeight = '600';
      setItem.insertAdjacentElement('afterend', a);
    }).catch(() => {});

    const btn = wrap.querySelector('#avatarBtn');
    const menu = wrap.querySelector('#userMenu');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const hidden = menu.classList.toggle('hide');
      btn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    });
    document.addEventListener('click', () => {
      menu.classList.add('hide');
      btn.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        menu.classList.add('hide');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
    wrap.querySelector('#logoutBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.logout();
    });
  },
};

/* ============================================================
   统一挂载：主题按钮 + 岛民头像
   页面里放 <div class="hdr-right" id="hdrRight"></div> 即可。
   ============================================================ */
PY.mountHeader = async function () {
  const slot = document.getElementById('hdrRight');
  if (!slot) return;

  const tb = document.createElement('button');
  tb.id = 'themeToggle';
  tb.className = 'theme-btn';
  tb.type = 'button';
  slot.appendChild(tb);

  PY.theme.init();
  await PY.user.mount('hdrRight');
};

// SSO 回调带回的错误码 → 顶部提示条
PY.showSsoNotice = function () {
  const code = new URLSearchParams(location.search).get('sso');
  if (!code) return;
  const map = {
    bad_params: '登录参数不完整，请重试。',
    bad_state: '登录校验失败（可能是链接过期），请重试。',
    not_ready: '站点尚未就绪，请稍后重试。',
    not_configured: '站点未配置登录密钥，请联系站长。',
    token_failed: '身份校验未通过，请重新登录。',
    ok: '',
  };
  const msg = map[code] !== undefined ? map[code] : '登录未完成。';
  if (!msg) return;

  const bar = document.createElement('div');
  bar.className = 'notice err';
  bar.style.maxWidth = '1180px';
  bar.style.margin = '14px auto -6px';
  bar.style.width = 'calc(100% - 40px)';
  bar.textContent = msg;
  const main = document.querySelector('main');
  if (main && main.parentNode) main.parentNode.insertBefore(bar, main);
  else document.body.appendChild(bar);

  setTimeout(() => bar.remove(), 6000);
};

// 立刻应用主题（避免首屏闪白/闪黑），随后再挂载交互
PY.theme.apply(PY.theme.resolve());

/* ---------------- 管理员「更改页面布局」按钮（仿小蓝页，仅站主可见） ---------------- */
// 编辑器 editbar.js 站点无关：用 /api/page-edit 相对路径 + curPath()，一套代码覆盖四站。
PY.EDITBAR_VER = '20260928-02';
PY.loadEditbar = function () {
  if (window.XLEdit) return;
  var s = document.createElement('script');
  s.src = '/assets/editbar.js?v=' + PY.EDITBAR_VER;
  s.async = true;
  document.head.appendChild(s);
};
PY.maybeInjectLayoutBtn = function () {
  if (document.getElementById('editLayoutBtn')) return;
  var fa = document.querySelector('.float-actions');
  if (!fa) {
    fa = document.createElement('div');
    fa.className = 'float-actions';
    document.body.appendChild(fa);
  }
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'fab xl-edit-fab';
  b.id = 'editLayoutBtn';
  b.title = '更改当前页面布局';
  b.setAttribute('aria-label', '更改当前页面布局');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
  b.addEventListener('click', function () { if (window.XLEdit) window.XLEdit.open(); });
  fa.appendChild(b);
};

// 进入页面后：加载编辑器；仅站主插入布局按钮
document.addEventListener('DOMContentLoaded', function () {
  PY.loadEditbar();
  PY.isAdmin().then(function (ok) {
    if (ok) PY.maybeInjectLayoutBtn();
  }).catch(function () {});
});

// 页脚年份统一填充（footer 里的 #yr；部分页面没有内联脚本，这里兜底）
(function () {
  function fillYear() {
    var y = document.getElementById('yr');
    if (y && !y.textContent) y.textContent = new Date().getFullYear();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillYear);
  else fillYear();
})();

/* 统一登录入口：GitHub / 邮箱验证码 / 邮箱+密码（沿用小蓝页账号体系） */
(function () {
  var maskId = 'xlAllLoginMask';
  function ssoUrl() {
    return '/api/sso/start?next=' + encodeURIComponent(location.pathname + location.search);
  }
  function openMask() {
    if (document.getElementById(maskId)) return;
    var mask = document.createElement('div');
    mask.id = maskId;
    mask.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center';
    mask.innerHTML =
      '<div style="background:var(--card,#fff);color:var(--text,#222);padding:24px;border-radius:14px;width:min(380px,92vw);max-height:92vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.25)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">' +
      '<h3 style="margin:0;font-size:1.1rem">登录 / 注册</h3>' +
      '<button type="button" data-x-close style="border:0;background:transparent;font-size:1.3rem;cursor:pointer;color:inherit">×</button></div>' +
      '<div style="display:flex;gap:6px;margin-bottom:14px">' +
      '<button type="button" data-x-tab="code" style="flex:1;padding:8px;border:0;border-radius:8px;cursor:pointer;background:var(--accent,#4f6ef7);color:#fff">邮箱验证码</button>' +
      '<button type="button" data-x-tab="pwd" style="flex:1;padding:8px;border:0;border-radius:8px;cursor:pointer;background:var(--panel,#eef2f7);color:inherit">密码登录</button>' +
      '<button type="button" data-x-tab="gh" style="flex:1;padding:8px;border:0;border-radius:8px;cursor:pointer;background:var(--panel,#eef2f7);color:inherit">GitHub</button></div>' +
      '<div style="display:flex;gap:6px;margin:0 0 14px">' +
      '<button type="button" id="xlQrEntry" style="flex:1;padding:9px;border:1px solid var(--card-border,#ddd);border-radius:8px;cursor:pointer;background:var(--panel,#eef2f7);color:inherit;font-weight:700">扫码登录</button>' +
      '<button type="button" id="xlXlEntry" style="flex:1;padding:9px;border:1px solid var(--card-border,#ddd);border-radius:8px;cursor:pointer;background:var(--panel,#eef2f7);color:inherit;font-weight:700">通过小蓝页登录</button>' +
      '</div>' +

      '<div data-x-pane="code">' +
      '<label style="display:block;margin:8px 0 4px">邮箱</label>' +
      '<input id="xlEmail" type="email" placeholder="you@example.com" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #bbb;border-radius:8px" autocomplete="email">' +
      '<button type="button" id="xlSend" style="margin-top:8px;width:100%;padding:9px;border:0;border-radius:8px;background:var(--panel,#eef2f7);color:inherit;cursor:pointer">发送验证码</button>' +
      '<label style="display:block;margin:12px 0 4px">验证码</label>' +
      '<input id="xlCode" placeholder="6 位验证码" maxlength="6" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #bbb;border-radius:8px" autocomplete="one-time-code">' +
      '<button type="button" id="xlCodeGo" style="margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:var(--accent,#4f6ef7);color:#fff;cursor:pointer">登录 / 注册</button></div>' +
      '<div data-x-pane="pwd" hidden>' +
      '<label style="display:block;margin:8px 0 4px">账号 / 邮箱</label>' +
      '<input id="xlAccount" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #bbb;border-radius:8px" autocomplete="username">' +
      '<label style="display:block;margin:12px 0 4px">密码</label>' +
      '<input id="xlPass" type="password" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #bbb;border-radius:8px" autocomplete="current-password">' +
      '<button type="button" id="xlPwdGo" style="margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:var(--accent,#4f6ef7);color:#fff;cursor:pointer">登录</button></div>' +
      '<div data-x-pane="gh" hidden>' +
      '<p style="font-size:.9rem;line-height:1.6;color:var(--muted,#666)">使用 GitHub 账号授权登录，与小蓝页共用账号体系。</p>' +
      '<button type="button" id="xlGhGo" style="width:100%;padding:10px;border:0;border-radius:8px;background:#24292f;color:#fff;cursor:pointer">使用 GitHub 登录</button></div>' +
      '<div data-x-pane="qr" hidden style="text-align:center;padding:6px 0">' +
      '<img id="xlQrImg" alt="登录二维码" style="width:196px;height:196px;background:#fff;padding:8px;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.12)" />' +
      '<div id="xlQrTip" style="font-size:.82rem;color:var(--muted,#666);margin-top:10px;line-height:1.6">请用手机小蓝页扫码并在手机上确认登录</div>' +
      '</div>' +
      '<div id="xlMsg" style="min-height:20px;margin-top:10px;font-size:.85rem;color:#c33"></div></div>';
    document.body.appendChild(mask);
    // 锁定弹窗高度并垂直居中内容：以邮箱验证码页签为准，留白均匀
    try {
      var st = document.createElement('style');
      st.textContent = '[data-x-pane]:not([hidden]){display:flex!important;flex-direction:column;justify-content:center;}';
      document.head.appendChild(st);
      var codePane = mask.querySelector('[data-x-pane="code"]');
      var lockH = codePane.offsetHeight;
      Array.prototype.forEach.call(mask.querySelectorAll('[data-x-pane]'), function (p) { p.style.minHeight = lockH + 'px'; });
    } catch (e) {}
    function msg(t, ok) { var m = mask.querySelector('#xlMsg'); m.style.color = ok ? '#1d9e75' : '#c33'; m.textContent = t; }
    mask.querySelector('[data-x-close]').onclick = function () { mask.remove(); };
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
    var tabs = mask.querySelectorAll('[data-x-tab]');
    Array.prototype.forEach.call(tabs, function (b) {
      b.onclick = function () {
        Array.prototype.forEach.call(tabs, function (x) {
          x.style.background = x === b ? 'var(--accent,#4f6ef7)' : 'var(--panel,#eef2f7)';
          x.style.color = x === b ? '#fff' : 'inherit';
        });
        Array.prototype.forEach.call(mask.querySelectorAll('[data-x-pane]'), function (p) {
          p.hidden = p.getAttribute('data-x-pane') !== b.getAttribute('data-x-tab');
        });
        msg('', false);
      };
    });
    mask.querySelector('#xlGhGo').onclick = function () { location.href = ssoUrl(); };
    // 扫码登录 / 通过小蓝页登录
    var qrTimer = 0, qrBox = mask.querySelector('[data-x-pane="qr"]');
    function qrStop() { if (qrTimer) { clearInterval(qrTimer); qrTimer = 0; } }
    mask.querySelector('#xlXlEntry').onclick = function () {
      location.href = 'https://mc-creator-jerry-webpage.pages.dev/sso.html?next=' + encodeURIComponent(location.pathname + location.search);
    };
    mask.querySelector('#xlQrEntry').onclick = function () {
      qrStop();
      Array.prototype.forEach.call(mask.querySelectorAll('[data-x-tab]'), function (b) {
        b.style.background = 'var(--panel,#eef2f7)'; b.style.color = 'inherit';
      });
      Array.prototype.forEach.call(mask.querySelectorAll('[data-x-pane]'), function (p) { p.hidden = true; });
      qrBox.hidden = false;
      msg('正在生成二维码…', true);
      fetch('/api/qr/create', { method: 'POST', credentials: 'include' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok || !d.url) { msg('二维码生成失败，请重试'); return; }
          try {
            var qr = qrcode(0, 'M'); qr.addData(d.url); qr.make();
            mask.querySelector('#xlQrImg').src = qr.createDataURL(6, 4);
          } catch (e) { msg('二维码渲染失败，请刷新重试'); return; }
          mask.querySelector('#xlQrTip').innerHTML = '请用手机扫描二维码，在手机上确认登录<br/>（5 分钟内有效）';
          msg('', true);
          var tries = 0;
          qrTimer = setInterval(function () {
            if (qrBox.hidden) { qrStop(); return; }
            if (++tries > 100) { qrStop(); mask.querySelector('#xlQrTip').textContent = '二维码已过期，请重新打开'; return; }
            fetch('/api/qr/status?sid=' + encodeURIComponent(d.sid) + '&poll=' + encodeURIComponent(d.poll), { credentials: 'include' })
              .then(function (r) { return r.json(); })
              .then(function (s) {
                if (s.status === 'ok') { qrStop(); msg('登录成功', true); setTimeout(function () { location.reload(); }, 600); }
                else if (s.status === 'expired' || s.status === 'invalid') { qrStop(); mask.querySelector('#xlQrTip').textContent = '二维码已失效，请重新打开'; }
              }).catch(function () {});
          }, 1800);
        })
        .catch(function () { msg('网络错误，请重试'); });
    };
    var oldClose = mask.querySelector('[data-x-close]').onclick;
    mask.querySelector('[data-x-close]').onclick = function () { qrStop(); if (oldClose) oldClose(); };
    mask.querySelector('#xlSend').onclick = function () {
      var email = mask.querySelector('#xlEmail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg('请输入有效的邮箱地址'); return; }
      var btn = this; btn.disabled = true; msg('发送中…', true);
      fetch('/api/email/send', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email, intent: 'login' }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          btn.disabled = false;
          if (res.ok && res.d && res.d.ok) msg('验证码已发送到 ' + email + '（10 分钟内有效）', true);
          else if (res.d && res.d.error === 'too_frequent') msg('发送过于频繁，请稍后再试');
          else msg((res.d && res.d.error) || '发送失败，请重试');
        }).catch(function () { btn.disabled = false; msg('网络错误，请重试'); });
    };
    mask.querySelector('#xlCodeGo').onclick = function () {
      var email = mask.querySelector('#xlEmail').value.trim();
      var code = mask.querySelector('#xlCode').value.trim();
      if (!email || !/^\d{6}$/.test(code)) { msg('请填邮箱和 6 位验证码'); return; }
      var btn = this; btn.disabled = true; msg('验证中…', true);
      fetch('/api/email/verify', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email, code: code }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          btn.disabled = false;
          if (res.ok && res.d && res.d.ok) location.reload();
          else msg((res.d && res.d.error) || '验证失败，请检查验证码');
        }).catch(function () { btn.disabled = false; msg('网络错误，请重试'); });
    };
    mask.querySelector('#xlPwdGo').onclick = function () {
      var login = mask.querySelector('#xlAccount').value.trim();
      var pass = mask.querySelector('#xlPass').value;
      if (!login || !pass) { msg('请输入账号和密码'); return; }
      var btn = this; btn.disabled = true; msg('登录中…', true);
      fetch('/api/login/password', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: login, password: pass }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          btn.disabled = false;
          if (res.ok && res.d && res.d.ok) location.reload();
          else msg((res.d && res.d.error) || '登录失败，请重试');
        }).catch(function () { btn.disabled = false; msg('网络错误，请重试'); });
    };
    try { mask.querySelector('#xlEmail').focus(); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.classList && (t.classList.contains('pwd-login-btn') || t.classList.contains('bs-link') && /sso\/start/.test(t.getAttribute('href') || '') || t.classList.contains('login-btn') || t.hasAttribute && t.hasAttribute('data-tea-login'))) {
      e.preventDefault(); e.stopPropagation(); openMask();
    }
  }, true);
})();
