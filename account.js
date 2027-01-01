/* 帳號與同步。部署時只要填下面兩行；沒填時網站照常使用（紀錄只存本機）。 */
const API_URL = 'https://script.google.com/macros/s/AKfycbxuBjZTid2QxQj4BTPwZWRz9irTOj8hbAmZzkeMT7JnedW4HpVnedHC0Z6DkW0riMQ/exec';
const SITE_KEY = '0x4AAAAAAHMJtM0KhwVOiZOX';

(function () {
  if (!API_URL || !SITE_KEY) return;
  const KEY = 'naq-account', $ = id => document.getElementById(id);
  let acc = JSON.parse(localStorage.getItem(KEY) || '{}'), timer, widget, mode = 'login';
  const keep = () => localStorage.setItem(KEY, JSON.stringify(acc));

  document.head.insertAdjacentHTML('beforeend', `<style>
  .acct{display:flex;gap:8px;align-items:center;justify-content:flex-end;font-size:13px;margin-bottom:8px}
  .acct button{border:1px solid currentColor;background:none;color:inherit;border-radius:999px;padding:6px 14px;min-height:36px;cursor:pointer}
  #authDlg{border:0;border-radius:16px;padding:20px;width:min(340px,calc(100vw - 48px));background:#fff;color:#1f1b2e}
  #authDlg::backdrop{background:rgba(20,10,40,.5)}
  #authDlg input{display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:10px 12px;font-size:16px;border:1px solid #cfc8de;border-radius:10px}
  #authDlg button{padding:10px 14px;min-height:44px;border-radius:10px;border:1px solid #cfc8de;background:#fff;color:inherit;cursor:pointer}
  #authDlg .tabs{display:flex;gap:8px;margin-bottom:14px}#authDlg .tabs button{flex:1}
  #authDlg [aria-pressed=true],#authDlg #authGo{background:#4b2a92;border-color:#4b2a92;color:#fff}
  #authDlg .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
  #authMsg{color:#b3261e;min-height:1.4em;margin:8px 0 0;font-size:13px}
  </style>`);
  const row = $('topRow');   // 與「更新日誌」同一行
  row.insertAdjacentHTML('afterbegin', '<span id="syncMsg" role="status"></span>');
  row.insertAdjacentHTML('beforeend', '<button id="acctBtn" type="button"></button>');
  document.body.insertAdjacentHTML('beforeend', `<dialog id="authDlg"><form id="authForm">
    <div class="tabs"><button type="button" data-m="login">登入</button><button type="button" data-m="register">註冊</button></div>
    <input id="aNick" placeholder="暱稱（不用真名）" autocomplete="username" maxlength="16" required>
    <input id="aPw" type="password" placeholder="密碼（至少 6 字）" minlength="6" maxlength="64" required>
    <input id="aInvite" placeholder="班級邀請碼（沒有可留白）">
    <div id="captcha"></div><p id="authMsg" role="alert"></p>
    <div class="row"><button type="button" id="authX">取消</button><button id="authGo">送出</button></div></form></dialog>`);
  const ts = document.createElement('script');
  ts.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  document.head.appendChild(ts);

  const api = (body, opt) => fetch(API_URL, Object.assign({ method: 'POST', body: JSON.stringify(body) }, opt)).then(r => r.json());
  const say = t => { $('syncMsg').textContent = t; };
  const paint = () => { $('acctBtn').textContent = acc.token ? `${acc.nick}｜登出` : '登入／註冊'; };
  const expired = () => { delete acc.token; keep(); paint(); say('登入已過期，請重新登入'); };

  async function push(opt) {
    clearTimeout(timer);
    if (!acc.token || !acc.dirty) return true;
    const sent = JSON.stringify(quiz.get());
    try {
      const r = await api({ a: 'save', token: acc.token, data: JSON.parse(sent) }, opt);
      if (!r.ok) { if (r.error === 'auth') expired(); else say('尚未同步'); return false; }
      if (sent === JSON.stringify(quiz.get())) { acc.dirty = false; keep(); say('已同步'); }
      return true;
    } catch (e) { say('離線中，紀錄先存在本機'); return false; }
  }
  async function pull() {
    if (!acc.token) return;
    if (acc.dirty) return push();
    try {
      const r = await api({ a: 'load', token: acc.token });
      if (!r.ok) { if (r.error === 'auth') expired(); return; }
      if (acc.dirty) return push();          // 讀取期間又作答了
      quiz.set(r.data); say('已同步');
    } catch (e) { say('離線中'); }
  }
  window.onQuizSave = () => {
    if (!acc.nick) return;
    acc.dirty = true; keep();
    clearTimeout(timer); timer = setTimeout(push, 3000);
  };
  document.addEventListener('visibilitychange', () => document.hidden ? push({ keepalive: true }) : pull());

  function setMode(m) {
    mode = m;
    document.querySelectorAll('#authDlg [data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
    $('aInvite').hidden = m !== 'register';
    $('authMsg').textContent = '';
  }
  $('acctBtn').onclick = async () => {
    if (acc.token) {
      if (!(await push()) && !confirm('還有紀錄沒同步，登出會遺失。確定登出？')) return;
      acc = {}; keep(); quiz.set({}); paint(); say('');
      return;
    }
    setMode('login'); $('authDlg').showModal();
    if (window.turnstile && widget === undefined) widget = turnstile.render('#captcha', { sitekey: SITE_KEY });
    if (!window.turnstile) $('authMsg').textContent = '真人驗證載入中，請關閉後再按一次';
  };
  document.querySelectorAll('#authDlg [data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
  $('authX').onclick = () => $('authDlg').close();
  $('authForm').onsubmit = async e => {
    e.preventDefault();
    const captcha = window.turnstile && turnstile.getResponse(widget);
    if (!captcha) { $('authMsg').textContent = '請先完成真人驗證'; return; }
    $('authGo').disabled = true; $('authMsg').textContent = '';
    try {
      const r = await api({ a: mode, nick: $('aNick').value, pw: $('aPw').value, invite: $('aInvite').value, captcha });
      if (!r.ok) { $('authMsg').textContent = r.error; return; }
      // 本機紀錄若屬於別人（共用電腦）就不併入
      const other = acc.nick && acc.nick !== r.nick, local = other ? {} : quiz.get(), merged = {};
      for (const k of new Set([...Object.keys(local), ...Object.keys(r.data)])) merged[k] = Object.assign({}, r.data[k], local[k]);
      acc = { nick: r.nick, token: r.token, dirty: true }; keep();
      quiz.set(merged); paint(); $('authDlg').close(); $('aPw').value = '';
      push();
    } catch (err) {
      $('authMsg').textContent = '連不到伺服器，請稍後再試';
    } finally {
      $('authGo').disabled = false;
      if (window.turnstile) turnstile.reset(widget);   // 驗證碼只能用一次
    }
  };
  paint(); pull();
})();
