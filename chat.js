/* Справочник ремонта — чат (0.39.0): личные переписки и группы, фото/видео/файлы/голосовые, ответы, реакции, правка, закреп,
   ✓✓, поиск, камера, сжатие видео, отправка без интернета, карточки работ, push. Нужна функция 1.8.0 и вход (ВК или личная ссылка). */
'use strict';
const CH = { me: null, threads: [], unread: 0, vapid: '', pollT: 0, tid: null, lastTs: 0, msgs: [], rev: 0, reads: {}, pinned: null, reply: null, card: null, orig: false, push: false, earliest: '' };
const chEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chSize = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
const chTime = ts => { const d = new Date(ts), n = new Date(), p = x => String(x).padStart(2, '0'); return d.toDateString() === n.toDateString() ? p(d.getHours()) + ':' + p(d.getMinutes()) : p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const chDur = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
const chLS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { } } };
const chDraft = { get: t => chLS.get('rr_chd_' + t, ''), set: (t, v) => chLS.set('rr_chd_' + t, v) };
const chPrefs = { get: () => { try { return JSON.parse(chLS.get('rr_chp', '{}')); } catch (e) { return {}; } }, flip: (tid, k) => { const p = chPrefs.get(); p[k] = p[k] || []; p[k] = p[k].includes(tid) ? p[k].filter(x => x !== tid) : p[k].concat(tid); chLS.set('rr_chp', JSON.stringify(p)); return p[k].includes(tid); } };
const chHas = () => !!(typeof vkS === 'function' && vkS() && vkS().s);
const chNet = e => !navigator.onLine || /Failed to fetch|NetworkError|Load failed|Нет связи|network/i.test(String(e && e.message));

async function chRefresh() {   // список тем и счётчик непрочитанных (для значка на вкладке)
  const j = await fnS({ a: 'chat_list' });
  CH.me = j.me; CH.threads = j.threads; CH.vapid = j.vapid || ''; CH.push = !!j.push;
  const mute = chPrefs.get().mute || []; CH.unread = j.threads.reduce((n, t) => n + (mute.includes(t.id) ? 0 : (t.unread || 0)), 0); chBadge(); return j;
}
function chBadge() { const b = document.querySelector('#tabs [data-tab="chat"]'); if (!b) return; let i = b.querySelector('.bdg'); if (CH.unread) { if (!i) { i = document.createElement('i'); i.className = 'bdg'; b.appendChild(i); } i.textContent = CH.unread > 99 ? '99+' : CH.unread; } else if (i) i.remove(); }
function chBg() { clearInterval(CH.bgT); if (!chHas()) return; const go = () => { if (!document.hidden && !document.getElementById('chv')) { chRefresh().catch(() => { }); chFlush(); } }; go(); CH.bgT = setInterval(go, 60000); document.addEventListener('visibilitychange', go); window.addEventListener('online', () => chFlush()); }
function chShell(html) { let v = document.getElementById('chv'); if (!v) { v = document.createElement('div'); v.id = 'chv'; v.className = 'chv'; document.body.appendChild(v); } v.innerHTML = html; return v; }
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
  const nb = v.querySelector('#chNew'); if (nb) nb.onclick = () => chGroupEdit();
  try { await chRefresh(); } catch (e) { v.querySelector('#chL').innerHTML = `<p class="chm">${chEsc(e.message)}</p>`; return; }
  const draw = () => {
    const L = document.getElementById('chL'); if (!L) return; const pf = chPrefs.get(), pin = pf.pin || [], mute = pf.mute || [];
    const ts = CH.threads.slice().sort((a, b) => (pin.includes(b.id) - pin.includes(a.id)) || (((b.last || {}).ts || 0) - ((a.last || {}).ts || 0)));
    L.innerHTML = ts.length ? ts.map(t => `<button class="cht" data-t="${chEsc(t.id)}"><span class="cha">${t.type === 'group' ? '👥' : chEsc((t.title || '?')[0].toUpperCase())}</span><span class="chx"><b>${pin.includes(t.id) ? '📌 ' : ''}${chEsc(t.title)}${mute.includes(t.id) ? ' 🔕' : ''}</b><small>${t.last ? chEsc((t.last.from === CH.me ? 'Вы: ' : '') + (t.last.voice ? '🎤 голосовое' : t.last.text || (t.last.att ? '📎 файл' : ''))) : 'Сообщений пока нет'}</small></span><span class="chr">${t.last ? chTime(t.last.ts) : ''}${t.unread ? `<i class="bdg${mute.includes(t.id) ? ' mut' : ''}">${t.unread}</i>` : ''}</span></button>`).join('') : '<p class="chm">Пока никого. Друзья появятся здесь, когда вы выдадите им ссылки.</p>';
    L.querySelectorAll('[data-t]').forEach(b => { let lp; b.onclick = () => { if (!b.dataset.lp) chThread(b.dataset.t); }; const hold = () => { b.dataset.lp = '1'; setTimeout(() => delete b.dataset.lp, 500); chThreadMenu(b.dataset.t, draw); };
      b.addEventListener('touchstart', () => { lp = setTimeout(hold, 550); }, { passive: true }); ['touchend', 'touchmove', 'touchcancel'].forEach(e => b.addEventListener(e, () => clearTimeout(lp), { passive: true })); b.oncontextmenu = e => { e.preventDefault(); hold(); }; });
  };
  draw(); CH.pollT = setInterval(async () => { if (document.hidden || CH.tid) return; try { await chRefresh(); draw(); } catch (e) { } }, 8000);
}
async function chThreadMenu(tid, draw) {   // долгое нажатие по беседе: закрепить / без звука
  const pf = chPrefs.get(); const k = await ask('Беседа', [{ k: 'pin', t: (pf.pin || []).includes(tid) ? 'Открепить' : '📌 Закрепить вверху' }, { k: 'mute', t: (pf.mute || []).includes(tid) ? 'Включить звук' : '🔕 Без звука (без значка)' }, { k: null, t: 'Отмена' }].map((b, i) => ({ ...b, t: b.t })));
  if (k === 'pin' || k === 'mute') { chPrefs.flip(tid, k); await chRefresh().catch(() => { }); draw(); }
}

// ---------- беседа ----------
async function chThread(tid) {
  clearInterval(CH.pollT); Object.assign(CH, { tid, msgs: [], lastTs: 0, rev: 0, reads: {}, pinned: null, reply: null, card: null, earliest: '' });
  const th = CH.threads.find(t => t.id === tid) || { title: 'Беседа', members: [] };
  const v = chShell(`<div class="chh"><button class="chb" id="chBack">‹</button><span class="chx"><b>${chEsc(th.title)}</b><small>${th.type === 'group' ? chEsc((th.members || []).map(m => m.n).join(', ')) : ''}</small></span><button class="chb" id="chSr" title="Поиск">🔍</button>${th.type === 'group' && isOwner() ? '<button class="chb" id="chEd">⋯</button>' : ''}</div>
    <div class="chpin" id="chPin" hidden></div><div class="chsr" id="chSrB" hidden><input id="chSrI" placeholder="Поиск по сообщениям" autocomplete="off"></div>
    <div class="chmsgs" id="chMsgs"><button class="chold" id="chOld" type="button">Показать раньше</button></div><div class="chatt" id="chAtt"></div><div class="chrep" id="chRep" hidden></div>
    <form class="chc" id="chF"><label class="chb" title="Файл, фото, видео">📎<input type="file" id="chFile" multiple hidden></label><label class="chb" title="Снять фото или видео">📷<input type="file" id="chCam" accept="image/*,video/*" capture hidden></label><button type="button" class="chb" id="chWk" title="Работа из Справочника">🔧</button><textarea id="chT" rows="1" placeholder="Сообщение"></textarea><button class="pri chs" id="chS" type="submit" aria-label="Отправить">➤</button></form>`);
  v.querySelector('#chBack').onclick = () => { chDraft.set(tid, v.querySelector('#chT').value); chList(); };
  const ed = v.querySelector('#chEd'); if (ed) ed.onclick = () => chGroupEdit(th);
  const T = v.querySelector('#chT'); T.value = chDraft.get(tid); T.addEventListener('input', () => { chDraft.set(tid, T.value); T.style.height = 'auto'; T.style.height = Math.min(T.scrollHeight, 140) + 'px'; chMic(); });
  const S = v.querySelector('#chS');
  // кнопка справа: пока пусто - микрофон (голосовое), иначе «отправить»
  S.onpointerdown = e => { if (S.dataset.mic) { e.preventDefault(); chRecord(e); } }; S.oncontextmenu = e => e.preventDefault();
  window.chMic = () => { const empty = !T.value.trim() && !CH.pend.length && !CH.card && !!(navigator.mediaDevices && window.MediaRecorder); S.textContent = empty ? '🎤' : '➤'; S.dataset.mic = empty ? '1' : ''; };
  CH.pend = []; CH.orig = false;
  const A = v.querySelector('#chAtt'); window.chDrawAtt = () => {
    A.innerHTML = CH.pend.map((f, i) => `<span class="chp">${chEsc(f.name)} · ${chSize(f.size)} <button type="button" data-x="${i}">✕</button></span>`).join('') + (CH.pend.some(f => /^image\//.test(f.type)) ? `<label class="chp q"><input type="checkbox" id="chOrig" ${CH.orig ? 'checked' : ''}> оригинал (без сжатия)</label>` : '') + (CH.card ? `<span class="chp">🔧 ${chEsc(CH.card.name)} <button type="button" id="chCx">✕</button></span>` : '');
    A.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { CH.pend.splice(+b.dataset.x, 1); chDrawAtt(); }); const o = A.querySelector('#chOrig'); if (o) o.onchange = () => { CH.orig = o.checked; }; const cx = A.querySelector('#chCx'); if (cx) cx.onclick = () => { CH.card = null; chDrawAtt(); }; chMic();
  };
  const add = fs => { for (const f of fs) { if (f.size > 50 * 1048576 && !/^video\//.test(f.type)) toast(f.name + ': больше 50 МБ'); else CH.pend.push(f); } chDrawAtt(); };
  v.querySelector('#chFile').onchange = e => { add(e.target.files); e.target.value = ''; }; v.querySelector('#chCam').onchange = e => { add(e.target.files); e.target.value = ''; };
  v.querySelector('#chWk').onclick = async () => { const c = await chWorkPick(); if (c) { CH.card = c; chDrawAtt(); } };
  v.querySelector('#chSr').onclick = () => { const b = v.querySelector('#chSrB'); b.hidden = !b.hidden; if (!b.hidden) v.querySelector('#chSrI').focus(); else { v.querySelector('#chSrI').value = ''; chFilter(''); } };
  v.querySelector('#chSrI').oninput = e => chFilter(e.target.value);
  v.querySelector('#chOld').onclick = () => chOlder();
  v.querySelector('#chF').onsubmit = e => { e.preventDefault(); if (S.dataset.mic) return; chSend(); };
  chMic(); chRepDraw();
  await chLoad(tid, true); CH.pollT = setInterval(() => { if (!document.hidden) chLoad(tid).catch(() => { }); }, 4000); chFlush();
}
async function chLoad(tid, first) {
  const j = await fnS({ a: 'chat_open', tid, after: first ? 0 : CH.lastTs }); if (CH.tid !== tid) return;
  CH.reads = j.reads || {}; chPinDraw(j.pinned);
  if (j.rev !== CH.rev && !first) {   // что-то правили/удаляли/ставили реакции - перечитываем свежие дни целиком
    CH.rev = j.rev; const f = await fnS({ a: 'chat_open', tid, after: 0 }); if (CH.tid !== tid) return; const keep = CH.msgs.filter(m => m._p); CH.msgs = []; const box = document.getElementById('chMsgs'); [...box.querySelectorAll('.chbub:not(.pnd)')].forEach(x => x.remove()); chAdd(f.msgs, true); return;
  }
  CH.rev = j.rev; const fresh = j.msgs.filter(m => !CH.msgs.some(x => x.id === m.id)); if (fresh.length || first) chAdd(fresh, first); else chTicks();
  if (first && j.msgs.length) CH.earliest = new Date(j.msgs[0].ts + 3 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
}
async function chOlder() {   // подгрузить предыдущий день
  const base = CH.earliest ? new Date(CH.earliest.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') + 'T12:00:00Z').getTime() : Date.now();
  for (let i = 1; i <= 30; i++) {
    const d = new Date(base - i * 864e5 + 3 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ''), j = await fnS({ a: 'chat_open', tid: CH.tid, beforeDay: d });
    CH.earliest = d; if (j.msgs.length) { const box = document.getElementById('chMsgs'), h0 = box.scrollHeight; const old = document.getElementById('chOld'); let ref = old.nextSibling; for (const m of j.msgs) { if (CH.msgs.some(x => x.id === m.id)) continue; CH.msgs.unshift(m); box.insertBefore(chBubble(m), ref); } box.scrollTop += box.scrollHeight - h0; return; }
  }
  toast('Раньше сообщений нет');
}
function chAdd(ms, first) {
  const box = document.getElementById('chMsgs'); if (!box) return;
  const near = first || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  for (const m of ms) { if (CH.msgs.some(x => x.id === m.id)) continue; CH.msgs.push(m); CH.lastTs = Math.max(CH.lastTs, m.ts); const pn = box.querySelector('.pnd'); box.insertBefore(chBubble(m), pn); }
  chTicks(); if (near) box.scrollTop = box.scrollHeight;
}
function chTicks() {   // ✓ отправлено, ✓✓ прочитано всеми остальными
  const th = CH.threads.find(t => t.id === CH.tid), others = th ? th.members.map(m => m.id).filter(u => u !== CH.me) : [];
  document.querySelectorAll('#chMsgs .chbub.me[data-seq]').forEach(b => { const s = +b.dataset.seq, rd = others.length && others.every(u => (CH.reads[u] || 0) >= s); const t = b.querySelector('.tk'); if (t) { t.textContent = rd ? '✓✓' : '✓'; t.classList.toggle('rd', !!rd); } });
}
function chBubble(m) {
  const me = m.from === CH.me, d = document.createElement('div'); d.className = 'chbub ' + (me ? 'me' : 'o') + (m.deleted ? ' del' : ''); d.dataset.id = m.id; if (me) d.dataset.seq = m.seq || 0;
  const th = CH.threads.find(t => t.id === CH.tid);
  const re = Object.entries(m.reactions || {}).map(([e, u]) => `<span class="chre${u.includes(CH.me) ? ' mine' : ''}">${chEsc(e)}${u.length > 1 ? ' ' + u.length : ''}</span>`).join('');
  d.innerHTML = m.deleted ? `<i class="chdel">🚫 сообщение удалено</i><small class="chtm">${chTime(m.ts)}</small>` :
    `${!me && th && th.type === 'group' ? `<small class="chn">${chEsc(m.n)}</small>` : ''}${m.reply ? `<div class="chq" data-q="${chEsc(m.reply.id)}"><b>${chEsc(m.reply.n)}</b><span>${chEsc(m.reply.text || (m.reply.att ? '📎 файл' : ''))}</span></div>` : ''}${(m.att || []).map(a => `<div class="chf" data-f="${chEsc(a.id)}" data-n="${chEsc(a.name)}" data-m="${chEsc(a.mime)}" data-s="${a.size}" data-d="${a.dur || 0}"></div>`).join('')}${m.card ? `<button class="chcard" type="button" data-c='${chEsc(JSON.stringify(m.card))}'>🔧 <b>${chEsc(m.card.name)}</b><small>Открыть в Справочнике</small></button>` : ''}${m.text ? `<div class="cht2">${chEsc(m.text).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</div>` : ''}${re ? `<div class="chres">${re}</div>` : ''}<small class="chtm">${m.edited ? 'изм. ' : ''}${chTime(m.ts)}${me ? ' <span class="tk">✓</span>' : ''}</small>`;
  d.querySelectorAll('.chf').forEach(chFile);
  const card = d.querySelector('.chcard'); if (card) card.onclick = e => { e.stopPropagation(); chOpenCard(JSON.parse(card.dataset.c)); };
  const q = d.querySelector('.chq'); if (q) q.onclick = e => { e.stopPropagation(); const t = document.querySelector(`#chMsgs [data-id="${q.dataset.q}"]`); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('hl'); setTimeout(() => t.classList.remove('hl'), 1200); } };
  if (!m.deleted) { let lp; const menu = () => chMsgMenu(m); d.addEventListener('click', e => { if (e.target.closest('a,button,video,audio,img,.chq,input')) return; menu(); });
    d.addEventListener('touchstart', () => { lp = setTimeout(() => { d.dataset.lp = 1; menu(); setTimeout(() => delete d.dataset.lp, 400); }, 500); }, { passive: true }); ['touchend', 'touchmove'].forEach(e => d.addEventListener(e, () => clearTimeout(lp), { passive: true })); }
  return d;
}
function chFilter(q) { q = q.trim().toLowerCase(); document.querySelectorAll('#chMsgs .chbub').forEach(b => { const m = CH.msgs.find(x => x.id === b.dataset.id); b.hidden = !!q && !(m && ((m.text || '') + ' ' + ((m.att || []).map(a => a.name).join(' ')) + ' ' + (m.card ? m.card.name : '')).toLowerCase().includes(q)); }); }
function chPinDraw(p) { CH.pinned = p; const el = document.getElementById('chPin'); if (!el) return; if (!p) { el.hidden = true; return; } el.hidden = false; el.innerHTML = `<span>📌 <b>${chEsc(p.n)}</b>: ${chEsc(p.text || 'вложение')}</span>`; el.onclick = () => { const t = document.querySelector(`#chMsgs [data-id="${p.id}"]`); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('hl'); setTimeout(() => t.classList.remove('hl'), 1200); } }; }
function chRepDraw() { const el = document.getElementById('chRep'); if (!el) return; if (!CH.reply) { el.hidden = true; return; } el.hidden = false; el.innerHTML = `<span><b>${chEsc(CH.reply.n)}</b> ${chEsc(CH.reply.text || '📎 файл')}</span><button type="button" id="chRx">✕</button>`; el.querySelector('#chRx').onclick = () => { CH.reply = null; chRepDraw(); }; }

// меню сообщения: реакции и действия
async function chMsgMenu(m) {
  const mine = m.from === CH.me, canDel = mine || isOwner();
  const mo = modal(`<div class="chemo">${['👍', '❤️', '😂', '😮', '🙏', '👎'].map(e => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div><div class="btns">
    <button data-a="rep">↩ Ответить</button>${m.text ? '<button data-a="copy">Копировать текст</button>' : ''}${mine && m.text ? '<button data-a="edit">✎ Править</button>' : ''}<button data-a="pin">${CH.pinned && CH.pinned.id === m.id ? 'Открепить' : '📌 Закрепить'}</button>${canDel ? '<button data-a="del" class="danger">Удалить</button>' : ''}<button data-a="x">Отмена</button></div>`);
  const call = async (a, extra) => { try { await fnS({ a, tid: CH.tid, id: m.id, ts: m.ts, ...extra }); CH.rev = -1; await chLoad(CH.tid); } catch (e) { toast(e.message); } };
  mo.onclick = async e => {
    if (e.target === mo) return mo.remove(); const b = e.target.closest('button'); if (!b) return; mo.remove();
    if (b.dataset.e) return call('chat_react', { emoji: b.dataset.e });
    const a = b.dataset.a;
    if (a === 'rep') { CH.reply = { id: m.id, n: m.n, text: (m.text || '').slice(0, 100), att: (m.att || []).length ? 1 : 0 }; chRepDraw(); document.getElementById('chT').focus(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(m.text); toast('Скопировано'); } catch (er) { toast('Не удалось скопировать'); } }
    if (a === 'edit') { const r = await formBox('Правка сообщения', [{ k: 'text', label: 'Текст', type: 'area' }], { text: m.text }); if (r) call('chat_edit', { text: r.text }); }
    if (a === 'pin') { if (CH.pinned && CH.pinned.id === m.id) { const r = await fnS({ a: 'chat_pin', tid: CH.tid, id: null }); chPinDraw(null); CH.rev = r.rev; } else { const r = await fnS({ a: 'chat_pin', tid: CH.tid, id: m.id, ts: m.ts, n: m.n, text: m.text || '' }); chPinDraw(r.pinned); CH.rev = r.rev; } }
    if (a === 'del' && await confirmBox('Удалить сообщение у всех?', 'Удалить', 'danger')) call('chat_del', {});
  };
}

// ---------- отправка ----------
async function chSend(extra) {
  const T = document.getElementById('chT'), S = document.getElementById('chS'), tid = CH.tid;
  const text = (extra && extra.text != null ? extra.text : T.value).trim(), files = (extra && extra.files) || CH.pend.slice();
  if (!text && !files.length && !CH.card) return;
  const job = { tid, text, reply: CH.reply, card: CH.card, files, orig: CH.orig, id: 'q' + Date.now() };
  T.value = ''; T.style.height = ''; chDraft.set(tid, ''); CH.pend = []; CH.reply = null; CH.card = null; chDrawAtt(); chRepDraw();
  await chRun(job);
}
async function chRun(job) {   // пузырь «отправляется» с полосами; при обрыве сети кладём в очередь
  const box = document.getElementById('chMsgs'), live = box && CH.tid === job.tid; let pb = null;
  if (live) {
    pb = document.createElement('div'); pb.className = 'chbub me pnd'; pb.dataset.q = job.id;
    pb.innerHTML = job.files.map((f, i) => `<div class="chup"><span>${chEsc(f.name)} · ${chSize(f.size)}</span><div class="chbar"><i data-b="${i}"></i></div><small data-p="${i}">ожидает…</small></div>`).join('') + (job.card ? `<div class="chcard">🔧 ${chEsc(job.card.name)}</div>` : '') + (job.text ? `<div class="cht2">${chEsc(job.text).replace(/\n/g, '<br>')}</div>` : '') + '<small class="chtm" data-st>Отправляется…</small>';
    box.appendChild(pb); box.scrollTop = box.scrollHeight;
  }
  const setP = (i, fr, label) => { if (!pb) return; const b = pb.querySelector(`[data-b="${i}"]`), l = pb.querySelector(`[data-p="${i}"]`); if (b) b.style.width = Math.round(fr * 100) + '%'; if (l) l.textContent = label || Math.round(fr * 100) + '%'; };
  try {
    const att = job.done || []; job.done = att;
    for (let i = att.length; i < job.files.length; i++) { const f = job.files[i]; att.push(await chUpload(job.tid, f, { orig: job.orig, onp: fr => setP(i, fr), say: l => setP(i, 0, l) })); setP(i, 1, 'загружено ✓'); }
    const r = await fnS({ a: 'chat_send', tid: job.tid, text: job.text, att, ...(job.reply ? { reply: job.reply } : {}), ...(job.card ? { card: job.card } : {}) });
    if (pb) pb.remove(); if (CH.tid === job.tid) chAdd([r.msg]); await chQDel(job.id).catch(() => { }); return true;
  } catch (err) {
    if (chNet(err)) { await chQPut(job).catch(() => { }); if (pb) { pb.querySelector('[data-st]').textContent = '⏳ Ждёт сети, отправится само'; pb.classList.add('wait'); } return false; }
    if (pb) pb.remove(); toast('Не отправлено: ' + err.message); return false;
  }
}
// очередь без интернета (IndexedDB: файлы хранятся как есть)
function chDb() { return new Promise((ok, no) => { const r = indexedDB.open('rr_chat', 1); r.onupgradeneeded = () => r.result.createObjectStore('q', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function chQPut(j) { const db = await chDb(); await new Promise((ok, no) => { const t = db.transaction('q', 'readwrite'); t.objectStore('q').put({ ...j, ts: Date.now() }); t.oncomplete = ok; t.onerror = () => no(t.error); }); }
async function chQDel(id) { const db = await chDb(); await new Promise(ok => { const t = db.transaction('q', 'readwrite'); t.objectStore('q').delete(id); t.oncomplete = ok; t.onerror = ok; }); }
async function chQAll() { const db = await chDb(); return await new Promise(ok => { const r = db.transaction('q').objectStore('q').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); }); }
let chFlushing = false;
async function chFlush() {
  if (chFlushing || !navigator.onLine || !chHas()) return; chFlushing = true;
  try { for (const j of await chQAll()) { document.querySelectorAll(`#chMsgs [data-q="${j.id}"]`).forEach(x => x.remove()); if (!(await chRun(j))) break; } } catch (e) { } finally { chFlushing = false; }
}

// ---------- файлы ----------
function chFile(el) {
  const id = el.dataset.f, name = el.dataset.n, mime = el.dataset.m || '', size = +el.dataset.s, dur = +el.dataset.d, tid = CH.tid;
  const get = async () => { const { href } = await fnS({ a: 'chat_file', tid, id }); return href; };
  if (/^image\//.test(mime)) {
    el.innerHTML = '<span class="chph">фото…</span>';
    get().then(h => ydFileGet(h, 'фото')).then(r => r.blob()).then(b => { const u = URL.createObjectURL(b); el.innerHTML = `<img src="${u}" alt="${chEsc(name)}">`; el.firstChild.onclick = () => chView(u, name); }).catch(() => { el.innerHTML = '<span class="chph">фото не загрузилось</span>'; });
  } else if (/^audio\//.test(mime)) {
    el.innerHTML = `<button class="chdl chvoice" type="button">▶ 🎤 ${dur ? chDur(dur) : 'голосовое'}</button>`;
    el.firstChild.onclick = async () => { try { el.innerHTML = '<span class="chph">загрузка…</span>'; const r = await ydFileGet(await get(), 'голосовое'); const u = URL.createObjectURL(await r.blob()); el.innerHTML = `<audio src="${u}" controls autoplay></audio>`; } catch (e) { toast(e.message); } };
  } else if (/^video\//.test(mime)) {
    el.innerHTML = `<button class="chdl" type="button">▶ ${chEsc(name)} · ${chSize(size)}</button>`;
    el.firstChild.onclick = async () => { try { el.innerHTML = '<span class="chph">загрузка видео…</span>'; const r = await ydFileGet(await get(), 'видео'); const u = URL.createObjectURL(await r.blob()); el.innerHTML = `<video src="${u}" controls playsinline></video>`; } catch (e) { toast(e.message); } };
  } else {
    el.innerHTML = `<button class="chdl" type="button">📄 ${chEsc(name)} · ${chSize(size)}</button>`;
    el.firstChild.onclick = async () => { try { const r = await ydFileGet(await get(), 'файл'); const u = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); } catch (e) { toast(e.message); } };
  }
}
function chView(u, name) { const o = document.createElement('div'); o.className = 'chfull'; o.innerHTML = `<img src="${u}" alt="${chEsc(name)}">`; o.onclick = () => o.remove(); document.body.appendChild(o); }
function chPut(href, blob, onp) {   // PUT с процентами; если телефон не достаёт до сервера Яндекса - через функцию
  return new Promise((ok, no) => {
    if (relayOn()) return ydFilePut(href, blob, 'отправка файла').then(ok, no);
    const x = new XMLHttpRequest(); x.open('PUT', href); x.upload.onprogress = e => { if (e.lengthComputable) onp(e.loaded / e.total); };
    x.onload = () => ok({ ok: x.status < 300, status: x.status }); x.onerror = () => ydFilePut(href, blob, 'отправка файла').then(ok, no); x.send(blob);
  });
}
async function chUpload(tid, f, o) {
  o = o || {}; const id = frRnd('abcdefghijklmnopqrstuvwxyz0123456789', 16); let blob = f, mime = f.type || 'application/octet-stream', name = f.name, dur = f._dur || 0;
  if (/^image\/(jpeg|png|webp)$/.test(mime) && !o.orig && f.size > 500 * 1024) { o.say && o.say('сжимаю фото…'); try { blob = await chShrink(f); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg'; } catch (e) { } }
  if (/^video\//.test(mime) && !o.orig && f.size > 6 * 1048576) { try { const r = await chShrinkVideo(f, p => o.onp && o.onp(p * 0.5), l => o.say && o.say(l)); if (r && r.size < f.size * 0.9) { blob = r; mime = r.type.split(';')[0]; name = name.replace(/\.\w+$/, '') + (mime === 'video/mp4' ? '.mp4' : '.webm'); } } catch (e) { } }
  if (blob.size > 50 * 1048576) throw new Error(name + ': после сжатия всё равно больше 50 МБ');
  const j = await fnS({ a: 'chat_file', tid, id, up: true, size: blob.size });
  if (!j.exists) { const u = await chPut(j.href, blob, o.onp || (() => { })); if (!u.ok && u.status !== 201 && u.status !== 202) throw new Error('Диск не принял файл (код ' + u.status + ')'); }
  return { id, name, size: blob.size, mime, ...(dur ? { dur } : {}) };
}
async function chShrink(f) {
  const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
  c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('сжатие')), 'image/jpeg', 0.82));
}
// сжатие видео в браузере: проигрываем с уменьшением кадра и пишем заново (по времени равно длине ролика). Не получилось - уйдёт как есть.
async function chShrinkVideo(f, onp, say) {
  if (!window.MediaRecorder || !HTMLVideoElement.prototype.captureStream) return null;
  const mt = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!mt) return null;
  const v = document.createElement('video'); v.muted = false; v.playsInline = true; v.src = URL.createObjectURL(f); v.volume = 0.0001;
  await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('video')); });
  if (!(v.duration > 0) || v.duration > 300) { URL.revokeObjectURL(v.src); return null; }   // длиннее 5 минут - пережимать слишком долго
  const k = Math.min(1, 720 / Math.min(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  const out = cv.captureStream(24), tr = (v.captureStream().getAudioTracks() || [])[0]; if (tr) out.addTrack(tr);
  const rec = new MediaRecorder(out, { mimeType: mt, videoBitsPerSecond: 1400000, audioBitsPerSecond: 64000 }), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(ok => { rec.onstop = ok; }); let raf; const draw = () => { cx.drawImage(v, 0, 0, w, h); onp(Math.min(1, v.currentTime / v.duration)); say('сжимаю видео ' + Math.round(100 * v.currentTime / v.duration) + '%'); raf = requestAnimationFrame(draw); };
  rec.start(500); await v.play(); draw(); await new Promise(ok => { v.onended = ok; }); cancelAnimationFrame(raf); rec.stop(); await done; URL.revokeObjectURL(v.src);
  const b = new Blob(chunks, { type: mt }); b._dur = v.duration; return b;
}

// голосовые
async function chRecord(e) {
  const F = document.getElementById('chF'), S = document.getElementById('chS'); if (F.classList.contains('recing')) return;
  const x0 = e.clientX, y0 = e.clientY, tp = Date.now(); let up = false, locked = false, done = false, bar, st, rec;
  const finish = () => { };
  const rel = () => { up = true; if (rec) release(); };
  const mv = ev => { if (!bar || locked || done) return; const dx = ev.clientX - x0, dy = y0 - ev.clientY; bar.style.setProperty('--dx', Math.min(0, dx) + 'px'); if (dx < -90) end(false); else if (dy > 70) lock(); };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', rel); document.addEventListener('pointercancel', rel);
  const off = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', rel); document.removeEventListener('pointercancel', rel); };
  try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (er) { off(); return toast('Нет доступа к микрофону. Разрешите его в настройках браузера.'); }
  const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '', chunks = [], t0 = Date.now();
  rec = new MediaRecorder(st, mt ? { mimeType: mt } : {}); rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data); rec.start();
  if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { }
  bar = document.createElement('div'); bar.className = 'chrec'; bar.id = 'chRec';
  bar.innerHTML = '<span class="dot"></span><b>0:00</b><i class="rh">‹ отмена · ↑ закрепить</i><button type="button" class="rc">Отмена</button><button type="button" class="pri rs">Отправить</button>';
  F.classList.add('recing'); F.appendChild(bar);
  const tm = setInterval(() => { const s = (Date.now() - t0) / 1000; bar.querySelector('b').textContent = Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); if (s > 600) end(true); }, 300);
  function lock() { if (locked) return; locked = true; bar.classList.add('lk'); }
  function release() { if (done || locked) return; if (Date.now() - tp < 450) lock(); else end(true); }
  function end(go) { if (done) return; done = true; clearInterval(tm); off(); const dur = (Date.now() - t0) / 1000; rec.onstop = () => { st.getTracks().forEach(t => t.stop()); bar.remove(); F.classList.remove('recing'); if (go && dur > 0.7) { const b = new Blob(chunks, { type: rec.mimeType || mt || 'audio/webm' }), f = new File([b], 'голосовое.' + (/mp4/.test(b.type) ? 'm4a' : 'webm'), { type: b.type.split(';')[0] }); f._dur = dur; chSend({ text: '', files: [f] }); } }; rec.stop(); }
  bar.querySelector('.rc').onclick = () => end(false); bar.querySelector('.rs').onclick = () => end(true);
  if (up) release();
}

// карточка работы из Справочника
async function chWorkPick() {
  return new Promise(res => {
    const bs = DB.brands, m = modal(`<h3>Работа из Справочника</h3><label>Марка</label><select id="wpB">${bs.map(b => `<option value="${chEsc(b.id)}">${chEsc(b.name)}</option>`).join('')}</select><label>Модель (необязательно)</label><select id="wpM"></select><label>Поиск</label><input id="wpQ" placeholder="например, замена ГРМ" autocomplete="off"><div class="chwl" id="wpL"></div><div class="btns"><button type="button" id="wpX">Отмена</button></div>`);
    const $ = s => m.querySelector(s), draw = () => {
      const b = $('#wpB').value, md = $('#wpM').value || null, q = $('#wpQ').value.trim().toLowerCase(), ws = worksFor(b, md, null).filter(w => !q || w.name.toLowerCase().includes(q)).slice(0, 60);
      $('#wpL').innerHTML = ws.map(w => `<button type="button" data-w="${chEsc(w.id)}">${chEsc(w.name)}</button>`).join('') || '<p class="muted">Ничего не найдено</p>';
      $('#wpL').querySelectorAll('[data-w]').forEach(x => x.onclick = () => { const w = ws.find(y => y.id === x.dataset.w); m.remove(); res({ t: 'work', id: w.id, name: w.name, path: [{ type: 'brand', id: b }].concat(md ? [{ type: 'model', id: md }] : []) }); });
    }, models = () => { const br = findBrand($('#wpB').value); $('#wpM').innerHTML = '<option value="">- любая -</option>' + ((br && br.models) || []).map(x => `<option value="${chEsc(x.id)}">${chEsc(x.name)}</option>`).join(''); draw(); };
    $('#wpB').onchange = models; $('#wpM').onchange = draw; $('#wpQ').oninput = draw; $('#wpX').onclick = () => { m.remove(); res(null); }; models();
  });
}
function chOpenCard(c) {
  clearInterval(CH.pollT); const v = document.getElementById('chv'); if (v) v.remove(); CH.tid = null;
  state.path = c.path.concat([{ type: 'work', id: c.id }]); state.edit = false; render();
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
{ const m = location.search.match(/[?&]chat=([^&]+)/);   // ?chat=1 - список, ?chat=<id беседы> - сразу беседа (ссылка из карточки авто в Автосервисе)
  if (m) setTimeout(async () => { const id = decodeURIComponent(m[1]); if (id === '1' || !chHas()) return chatOpen(); try { await chRefresh(); } catch (e) { } chThread(id); }, 1200); }
