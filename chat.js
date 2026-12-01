/* Справочник ремонта — чат (0.38.0): личные переписки с файлами, группы-обсуждения, push. Нужна функция 1.7.0 и вход (ВК или личная ссылка). */
'use strict';
const CH = { me: null, threads: [], unread: 0, vapid: '', pollT: 0, tid: null, lastTs: 0, msgs: [], push: false };
const chEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chSize = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
const chTime = ts => { const d = new Date(ts), n = new Date(), p = x => String(x).padStart(2, '0'); return d.toDateString() === n.toDateString() ? p(d.getHours()) + ':' + p(d.getMinutes()) : p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const chDraft = { get: t => { try { return localStorage.getItem('rr_chd_' + t) || ''; } catch (e) { return ''; } }, set: (t, v) => { try { v ? localStorage.setItem('rr_chd_' + t, v) : localStorage.removeItem('rr_chd_' + t); } catch (e) { } } };
const chHas = () => !!(typeof vkS === 'function' && vkS() && vkS().s);

async function chRefresh() {   // список тем и счётчик непрочитанных (и для значка на вкладке)
  const j = await fnS({ a: 'chat_list' });
  CH.me = j.me; CH.threads = j.threads; CH.vapid = j.vapid || ''; CH.push = !!j.push;
  CH.unread = j.threads.reduce((n, t) => n + (t.unread || 0), 0); chBadge(); return j;
}
function chBadge() { const b = document.querySelector('#tabs [data-tab="chat"]'); if (!b) return; let i = b.querySelector('.bdg'); if (CH.unread) { if (!i) { i = document.createElement('i'); i.className = 'bdg'; b.appendChild(i); } i.textContent = CH.unread > 99 ? '99+' : CH.unread; } else if (i) i.remove(); }
function chBg() { clearInterval(CH.bgT); if (!chHas()) return; const go = () => { if (!document.hidden && !document.getElementById('chv')) chRefresh().catch(() => { }); }; go(); CH.bgT = setInterval(go, 60000); document.addEventListener('visibilitychange', go); }

function chShell(html) {
  let v = document.getElementById('chv'); if (!v) { v = document.createElement('div'); v.id = 'chv'; v.className = 'chv'; document.body.appendChild(v); }
  v.innerHTML = html; return v;
}
function chClose() { clearInterval(CH.pollT); CH.tid = null; const v = document.getElementById('chv'); if (v) v.remove(); chRefresh().catch(() => { }); }

async function chatOpen() {
  if (!chHas()) {
    const v = chShell(`<div class="chh"><button class="chb" id="chX">‹</button><b>Чат</b></div><div class="chm"><p>Чтобы пользоваться чатом, войдите: через ВК (владелец) или по личной ссылке (друг).</p><button class="pri" id="chIn">Войти через ВК</button></div>`);
    v.querySelector('#chX').onclick = chClose; v.querySelector('#chIn').onclick = async () => { try { await vkLogin(); } catch (e) { toast(e.message); } }; return;
  }
  chList();
}
async function chList() {
  clearInterval(CH.pollT); CH.tid = null;
  const v = chShell(`<div class="chh"><button class="chb" id="chX">‹</button><b>Чат</b><span style="flex:1"></span><button class="chb" id="chBell" title="Уведомления">🔔</button>${isOwner() ? '<button class="chb" id="chNew" title="Новое обсуждение">＋</button>' : ''}</div><div class="chl" id="chL"><p class="chm">Загрузка…</p></div>`);
  v.querySelector('#chX').onclick = chClose; v.querySelector('#chBell').onclick = chPushToggle;
  const nb = v.querySelector('#chNew'); if (nb) nb.onclick = chGroupEdit;
  try { await chRefresh(); } catch (e) { v.querySelector('#chL').innerHTML = `<p class="chm">${chEsc(e.message)}</p>`; return; }
  const draw = () => {
    const L = document.getElementById('chL'); if (!L) return;
    L.innerHTML = CH.threads.length ? CH.threads.map(t => `<button class="cht" data-t="${chEsc(t.id)}"><span class="cha">${t.type === 'group' ? '👥' : chEsc((t.title || '?')[0].toUpperCase())}</span><span class="chx"><b>${chEsc(t.title)}</b><small>${t.last ? chEsc((t.last.from === CH.me ? 'Вы: ' : '') + (t.last.text || (t.last.att ? '📎 файл' : ''))) : 'Сообщений пока нет'}</small></span><span class="chr">${t.last ? chTime(t.last.ts) : ''}${t.unread ? `<i class="bdg">${t.unread}</i>` : ''}</span></button>`).join('') : '<p class="chm">Пока никого. Друзья появятся здесь, когда вы выдадите им ссылки.</p>';
    L.querySelectorAll('[data-t]').forEach(b => b.onclick = () => chThread(b.dataset.t));
  };
  draw(); CH.pollT = setInterval(async () => { if (document.hidden || CH.tid) return; try { await chRefresh(); draw(); } catch (e) { } }, 8000);
}

async function chThread(tid) {
  clearInterval(CH.pollT); CH.tid = tid; CH.msgs = []; CH.lastTs = 0;
  const th = CH.threads.find(t => t.id === tid) || { title: 'Беседа', members: [] };
  const v = chShell(`<div class="chh"><button class="chb" id="chBack">‹</button><span class="chx"><b>${chEsc(th.title)}</b><small>${th.type === 'group' ? chEsc((th.members || []).map(m => m.n).join(', ')) : ''}</small></span>${th.type === 'group' && isOwner() ? '<button class="chb" id="chEd">⋯</button>' : ''}</div>
    <div class="chmsgs" id="chMsgs"></div><div class="chatt" id="chAtt"></div>
    <form class="chc" id="chF"><label class="chb" title="Фото, видео, файл">📎<input type="file" id="chFile" multiple hidden></label><textarea id="chT" rows="1" placeholder="Сообщение"></textarea><button class="pri chs" id="chS" type="submit" aria-label="Отправить">➤</button></form>`);
  v.querySelector('#chBack').onclick = () => { chDraft.set(tid, v.querySelector('#chT').value); chList(); };
  const ed = v.querySelector('#chEd'); if (ed) ed.onclick = () => chGroupEdit(th);
  const T = v.querySelector('#chT'); T.value = chDraft.get(tid); T.addEventListener('input', () => { chDraft.set(tid, T.value); T.style.height = 'auto'; T.style.height = Math.min(T.scrollHeight, 140) + 'px'; });
  let pend = [];   // выбранные, ещё не отправленные файлы
  const A = v.querySelector('#chAtt'), drawAtt = () => { A.innerHTML = pend.map((f, i) => `<span class="chp">${chEsc(f.name)} · ${chSize(f.size)} <button type="button" data-x="${i}">✕</button></span>`).join(''); A.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { pend.splice(+b.dataset.x, 1); drawAtt(); }); };
  v.querySelector('#chFile').onchange = e => { for (const f of e.target.files) { if (f.size > 50 * 1048576) toast(f.name + ': больше 50 МБ'); else pend.push(f); } e.target.value = ''; drawAtt(); };
  v.querySelector('#chF').onsubmit = async e => {
    e.preventDefault(); const text = T.value.trim(); if (!text && !pend.length) return;
    const S = v.querySelector('#chS'); S.disabled = true; const files = pend.slice();
    // пузырь «отправляется»: по каждому файлу своя полоса и проценты
    const box = document.getElementById('chMsgs'), pb = document.createElement('div'); pb.className = 'chbub me pnd';
    pb.innerHTML = files.map((f, i) => `<div class="chup"><span>${chEsc(f.name)} · ${chSize(f.size)}</span><div class="chbar"><i data-b="${i}"></i></div><small data-p="${i}">ожидает…</small></div>`).join('') + (text ? `<div class="cht2">${chEsc(text).replace(/\n/g, '<br>')}</div>` : '') + '<small class="chtm" data-st>Отправляется…</small>';
    box.appendChild(pb); box.scrollTop = box.scrollHeight;
    const setP = (i, fr, label) => { const b = pb.querySelector(`[data-b="${i}"]`), l = pb.querySelector(`[data-p="${i}"]`); if (b) b.style.width = Math.round(fr * 100) + '%'; if (l) l.textContent = label || Math.round(fr * 100) + '%'; };
    try {
      const att = []; for (let i = 0; i < files.length; i++) { setP(i, 0, files[i].type.startsWith('image/') ? 'готовлю фото…' : 'отправляется…'); att.push(await chUpload(tid, files[i], fr => setP(i, fr))); setP(i, 1, 'загружено ✓'); }
      pb.querySelector('[data-st]').textContent = 'Отправляется…';
      const r = await fnS({ a: 'chat_send', tid, text, att }); pb.remove(); T.value = ''; T.style.height = ''; chDraft.set(tid, ''); pend = []; drawAtt(); chAdd([r.msg]);
    } catch (err) { pb.remove(); toast('Не отправлено: ' + err.message + '. Сообщение и файлы остались, нажмите ➤ ещё раз.'); } finally { S.disabled = false; }
  };
  await chLoad(tid, true); CH.pollT = setInterval(() => { if (!document.hidden) chLoad(tid).catch(() => { }); }, 4000);
}
async function chLoad(tid, first) {
  const j = await fnS({ a: 'chat_open', tid, after: first ? 0 : CH.lastTs }); if (CH.tid !== tid) return;
  const fresh = j.msgs.filter(m => !CH.msgs.some(x => x.id === m.id)); if (fresh.length || first) chAdd(fresh, first);
}
function chAdd(ms, first) {
  const box = document.getElementById('chMsgs'); if (!box) return;
  const near = first || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  for (const m of ms) { if (CH.msgs.some(x => x.id === m.id)) continue; CH.msgs.push(m); CH.lastTs = Math.max(CH.lastTs, m.ts); box.appendChild(chBubble(m)); }
  if (near) box.scrollTop = box.scrollHeight;
}
function chBubble(m) {
  const me = m.from === CH.me, d = document.createElement('div'); d.className = 'chbub ' + (me ? 'me' : 'o');
  const th = CH.threads.find(t => t.id === CH.tid);
  d.innerHTML = `${!me && th && th.type === 'group' ? `<small class="chn">${chEsc(m.n)}</small>` : ''}${(m.att || []).map(a => `<div class="chf" data-f="${chEsc(a.id)}" data-n="${chEsc(a.name)}" data-m="${chEsc(a.mime)}" data-s="${a.size}"></div>`).join('')}${m.text ? `<div class="cht2">${chEsc(m.text).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</div>` : ''}<small class="chtm">${chTime(m.ts)}</small>`;
  d.querySelectorAll('.chf').forEach(chFile); return d;
}
function chFile(el) {
  const id = el.dataset.f, name = el.dataset.n, mime = el.dataset.m || '', size = +el.dataset.s, tid = CH.tid;
  const get = async () => { const { href } = await fnS({ a: 'chat_file', tid, id }); return href; };
  if (/^image\//.test(mime)) {   // фото - сразу, с обходом для телефонов без доступа к серверам Яндекса
    el.innerHTML = '<span class="chph">фото…</span>';
    get().then(h => ydFileGet(h, 'фото')).then(r => r.blob()).then(b => { const u = URL.createObjectURL(b); el.innerHTML = `<img src="${u}" alt="${chEsc(name)}">`; el.firstChild.onclick = () => chView(u, 'img', name); }).catch(e => { el.innerHTML = `<span class="chph">фото не загрузилось</span>`; });
  } else if (/^video\//.test(mime)) {
    el.innerHTML = `<button class="chdl" type="button">▶ ${chEsc(name)} · ${chSize(size)}</button>`;
    el.firstChild.onclick = async () => { try { el.innerHTML = '<span class="chph">загрузка видео…</span>'; const r = await ydFileGet(await get(), 'видео'); const u = URL.createObjectURL(await r.blob()); el.innerHTML = `<video src="${u}" controls playsinline></video>`; } catch (e) { toast(e.message); } };
  } else {
    el.innerHTML = `<button class="chdl" type="button">📄 ${chEsc(name)} · ${chSize(size)}</button>`;
    el.firstChild.onclick = async () => { try { const r = await ydFileGet(await get(), 'файл'); const u = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); } catch (e) { toast(e.message); } };
  }
}
function chView(u, kind, name) { const o = document.createElement('div'); o.className = 'chfull'; o.innerHTML = `<img src="${u}" alt="${chEsc(name)}">`; o.onclick = () => o.remove(); document.body.appendChild(o); }
function chPut(href, blob, onp) {   // PUT с процентами; если телефон не достаёт до сервера Яндекса - через функцию
  return new Promise((ok, no) => {
    if (relayOn()) return ydFilePut(href, blob, 'отправка файла').then(ok, no);
    const x = new XMLHttpRequest(); x.open('PUT', href);
    x.upload.onprogress = e => { if (e.lengthComputable) onp(e.loaded / e.total); };
    x.onload = () => ok({ ok: x.status < 300, status: x.status });
    x.onerror = () => ydFilePut(href, blob, 'отправка файла').then(ok, no);
    x.send(blob);
  });
}
async function chUpload(tid, f, onp) {
  const id = frRnd('abcdefghijklmnopqrstuvwxyz0123456789', 16); let blob = f, mime = f.type || 'application/octet-stream', name = f.name;
  if (/^image\/(jpeg|png|webp)$/.test(mime) && f.size > 700 * 1024) try { blob = await chShrink(f); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg'; } catch (e) { }
  const j = await fnS({ a: 'chat_file', tid, id, up: true, size: blob.size });
  if (!j.exists) { const u = await chPut(j.href, blob, onp || (() => { })); if (!u.ok && u.status !== 201 && u.status !== 202) throw new Error('Диск не принял файл (код ' + u.status + ')'); }
  return { id, name, size: blob.size, mime };
}
async function chShrink(f) {
  const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
  c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('сжатие')), 'image/jpeg', 0.82));
}

// группа-обсуждение (только владелец)
async function chGroupEdit(th) {
  th = th && th.id ? th : null;
  const r = await formBox(th ? 'Обсуждение' : 'Новое обсуждение', [{ k: 'title', label: 'Тема (например «Мотор Renault Scénic IV»)' }], { title: th ? th.title : '' }); if (!r) return;
  const a = await accLoad(), fr = (a.friends || []).filter(f => !f.off);
  const ids = await checkBox('Кто участвует', fr.map(f => ({ k: frId(f), t: f.name || 'друг', on: !!th && th.members.some(m => m.id === frId(f)) })), 'Отметьте друзей, которые увидят это обсуждение.'); if (ids === null) return;
  try { const j = await fnS({ a: 'chat_group', title: r.title, members: ids, ...(th ? { id: th.id } : {}) }); await chRefresh(); toast('Сохранено'); chThread(j.id); } catch (e) { toast(e.message); }
}

// push
const chPushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function chPushToggle() {
  if (!chPushOk()) return toast('Здесь push недоступен: откройте Справочник в браузере (Chrome, Яндекс). В приложении для телефона уведомления появятся позже.');
  if (!CH.vapid) return toast('Уведомления на сервере ещё не включены (нет ключей в функции)');
  try {
    const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
    if (s) { await fnS({ a: 'chat_sub', sub: s.toJSON(), off: true }); await s.unsubscribe(); return toast('Уведомления выключены'); }
    if (await Notification.requestPermission() !== 'granted') return toast('Разрешите уведомления в настройках браузера');
    const key = Uint8Array.from(atob(CH.vapid.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await fnS({ a: 'chat_sub', sub: s.toJSON(), ua: navigator.userAgent }); toast('Уведомления включены');
  } catch (e) { toast('Не получилось: ' + e.message); }
}
document.addEventListener('DOMContentLoaded', () => setTimeout(chBg, 1500));
if (document.readyState !== 'loading') setTimeout(chBg, 1500);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.chat) chatOpen(); });
if (/[?&]chat=1/.test(location.search)) setTimeout(() => chatOpen(), 1200);
