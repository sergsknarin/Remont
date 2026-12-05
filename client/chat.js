/* Страница клиента: чат с мастерской (1.0). Работает по ключу личной ссылки (K из index.html), функция 1.9.0.
   Текст, фото, видео, файлы, голосовые; ответы мастерской, правки и удаления видны; push. */
(function () {
  'use strict';
  if (typeof K === 'undefined' || !K) return;
  const X = { tid: null, msgs: [], last: 0, rev: 0, reads: {}, me: null, vapid: '', pend: [], t: 0, bg: 0, unread: 0, open: false };
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const call = b => fnCall({ ...b, k: K });
  const sz = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
  const tm = ts => { const d = new Date(ts), n = new Date(), p = x => String(x).padStart(2, '0'); return d.toDateString() === n.toDateString() ? p(d.getHours()) + ':' + p(d.getMinutes()) : p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { } } };
  const toast2 = t => { let e = document.getElementById('mcToast'); if (!e) { e = document.createElement('div'); e.id = 'mcToast'; document.body.appendChild(e); } e.textContent = t; e.style.opacity = 1; clearTimeout(e._t); e._t = setTimeout(() => e.style.opacity = 0, 3500); };

  const css = document.createElement('style'); css.textContent = `
  .mcfab{position:fixed;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 76px);z-index:40;border:0;border-radius:28px;background:var(--tint);color:#fff;font:600 15px inherit;font-family:inherit;padding:13px 18px;box-shadow:0 4px 14px #0004;cursor:pointer}
  .mcfab i{font-style:normal;background:#ef4444;border-radius:10px;padding:1px 7px;margin-left:6px;font-size:12px}
  #mcv{position:fixed;inset:0;z-index:60;background:var(--ph);display:flex;flex-direction:column}
  #mcv .h{display:flex;align-items:center;gap:6px;padding:10px 8px;padding-top:calc(env(safe-area-inset-top,0px) + 10px);background:var(--card);border-bottom:1px solid var(--sep)}
  #mcv .h b{flex:1;font-size:17px}#mcv .h button{border:0;background:none;font-size:22px;padding:6px 10px;color:var(--fg);cursor:pointer}
  #mcm{flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:6px}
  .mb{max-width:82%;padding:8px 10px;border-radius:16px;background:var(--card);overflow-wrap:anywhere}.mb.me{align-self:flex-end;background:var(--tint);color:#fff;border-bottom-right-radius:4px}.mb.o{align-self:flex-start;border-bottom-left-radius:4px}
  .mb small{display:block;text-align:right;opacity:.65;font-size:11px;margin-top:2px}.mb .q{border-left:3px solid currentColor;opacity:.8;font-size:13px;padding:2px 8px;margin-bottom:4px}
  .mb img,.mb video{max-width:100%;max-height:300px;border-radius:12px;display:block;margin-bottom:4px}.mb audio{max-width:100%}
  .mb .fl{border:0;border-radius:10px;padding:9px 12px;background:#0001;color:inherit;font:inherit;text-align:left;margin-bottom:4px;cursor:pointer;max-width:100%}
  .mb.pnd{opacity:.7}.mb .rc{display:flex;gap:4px;margin-top:3px}.mb .rc span{background:#0001;border-radius:10px;padding:0 7px}
  #mcatt{padding:0 10px;font-size:13px}#mcatt span{display:inline-block;margin:4px 6px 0 0;padding:4px 8px;background:var(--card);border-radius:10px}#mcatt button{border:0;background:none;cursor:pointer;color:var(--fg)}
  #mcf{display:flex;align-items:flex-end;gap:6px;padding:8px;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 8px);background:var(--card)}
  #mcf label,#mcf>button{border:0;background:none;font-size:22px;padding:8px;cursor:pointer;color:var(--fg)}
  #mcf textarea{flex:1;border:1px solid var(--sep);border-radius:18px;padding:10px 14px;font:16px inherit;font-family:inherit;resize:none;max-height:140px;background:var(--ph);color:var(--fg)}
  #mcf .go{width:44px;height:44px;border-radius:50%;background:var(--tint);color:#fff;font-size:18px;padding:0;flex:none}
  .chrec .dot{width:12px;height:12px;border-radius:50%;background:#ef4444;flex:none}
  .recing{position:relative}.recing>*:not(.chrec):not(#chS):not(#mcS){visibility:hidden}
  .recing #chS,.recing #mcS{position:relative;z-index:3;background:#ef4444!important;color:#fff;transform:scale(1.35);touch-action:none}
  #chS,#mcS{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  .recing .chrec{position:absolute;left:0;top:0;bottom:0;right:64px;z-index:2;padding:0 12px;border-radius:12px;background:var(--card,#fff)}
  .recing .chrec .rh{flex:1;font-style:normal;font-size:12px;opacity:.7;white-space:nowrap;overflow:hidden;transform:translateX(var(--dx,0px));text-align:right}
  .recing .chrec b{flex:0}.recing .chrec .rc,.recing .chrec .rs{display:none}
  .recing .chrec.lk{right:0}.recing .chrec.lk .rh{display:none}.recing .chrec.lk b{flex:1}.recing .chrec.lk .rc,.recing .chrec.lk .rs{display:inline-block}
  .recing:has(.chrec.lk) #chS,.recing:has(.chrec.lk) #mcS{visibility:hidden}
  .chrec .dot{animation:recb 1s infinite}@keyframes recb{50%{opacity:.25}}
  
  #mcrec{display:flex;align-items:center;gap:12px;padding:10px 12px;background:var(--card)}#mcrec b{flex:1}#mcrec button{border:0;border-radius:12px;padding:10px 14px;font:600 15px inherit;font-family:inherit;background:var(--sep);color:var(--fg)}#mcrec .ok{background:var(--tint);color:#fff}
  #mcToast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#000c;color:#fff;padding:10px 16px;border-radius:10px;z-index:90;opacity:0;transition:opacity .2s;max-width:86%;text-align:center}
  .mfull{position:fixed;inset:0;z-index:95;background:#000d;display:flex;align-items:center;justify-content:center}.mfull img{max-width:100%;max-height:100%}`;
  document.head.appendChild(css);
  const fab = document.createElement('button'); fab.className = 'mcfab'; fab.innerHTML = '💬 Написать в сервис<i hidden></i>'; fab.onclick = () => openChat();
  document.body.appendChild(fab);
  const badge = () => { const i = fab.querySelector('i'); i.hidden = !X.unread; i.textContent = X.unread; };
  async function refresh() { const j = await call({ a: 'chat_list' }); const t = j.threads[0]; if (!t) return; X.tid = t.id; X.me = j.me; X.vapid = j.vapid || ''; X.unread = t.unread || 0; X.title = t.title; badge(); return t; }
  const bgPoll = () => { clearInterval(X.bg); const go = () => { if (!document.hidden && !X.open && navigator.onLine) refresh().catch(() => { }); }; go(); X.bg = setInterval(go, 45000); };

  function bubble(m) {
    const me = m.from === X.me, d = document.createElement('div'); d.className = 'mb ' + (me ? 'me' : 'o'); d.dataset.id = m.id; d.dataset.seq = m.seq || 0;
    if (m.deleted) { d.innerHTML = '<i style="opacity:.7">🚫 сообщение удалено</i><small>' + tm(m.ts) + '</small>'; return d; }
    const re = Object.entries(m.reactions || {}).map(([e, u]) => '<span>' + esc2(e) + (u.length > 1 ? ' ' + u.length : '') + '</span>').join('');
    d.innerHTML = (m.reply ? '<div class="q"><b>' + esc2(m.reply.n) + '</b> ' + esc2(m.reply.text || '📎') + '</div>' : '') + (m.att || []).map(a => '<div class="f" data-f="' + esc2(a.id) + '" data-n="' + esc2(a.name) + '" data-m="' + esc2(a.mime) + '" data-s="' + a.size + '" data-d="' + (a.dur || 0) + '"></div>').join('') +
      (m.card && m.card.t === 'ord' ? '<button type="button" class="ordcard" data-a="' + esc2(m.card.appt) + '" style="display:block;width:100%;margin:4px 0;padding:10px;border:0;border-radius:12px;background:var(--tint);color:#fff;font:600 15px inherit;font-family:inherit;text-align:left">📋 ' + esc2(m.card.name) + (m.card.n ? ' · ' + m.card.n + ' поз.' : '') + (m.card.total != null ? ' · ' + Number(m.card.total).toLocaleString('ru') + ' ₽' : '') + '<small style="display:block;font-weight:400;opacity:.9">Открыть и ответить</small></button>' : '') + (m.text ? '<div>' + esc2(m.text).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:inherit">$1</a>') + '</div>' : '') + (re ? '<div class="rc">' + re + '</div>' : '') + '<small>' + (m.edited ? 'изм. ' : '') + tm(m.ts) + (me ? ' <span class="tk">✓</span>' : '') + '</small>';
    d.querySelectorAll('.f').forEach(fileEl);
    const oc = d.querySelector('.ordcard'); if (oc) oc.onclick = () => { const b = document.getElementById('mcb'); if (b) b.click(); setTimeout(() => { const e = document.getElementById('ord_' + oc.dataset.a) || document.querySelector('.ord'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150); };   // карточка «заказ на согласование»
    return d;
  }
  function ticks() { document.querySelectorAll('#mcm .mb.me[data-seq]').forEach(b => { const rd = (X.reads.owner || 0) >= +b.dataset.seq, t = b.querySelector('.tk'); if (t) t.textContent = rd ? '✓✓' : '✓'; }); }
  function add(ms, first) {
    const box = document.getElementById('mcm'); if (!box) return; const near = first || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    for (const m of ms) { if (X.msgs.some(x => x.id === m.id)) continue; X.msgs.push(m); X.last = Math.max(X.last, m.ts); box.insertBefore(bubble(m), box.querySelector('.pnd')); }
    ticks(); if (near) box.scrollTop = box.scrollHeight;
  }
  async function load(first) {
    const j = await call({ a: 'chat_open', tid: X.tid, after: first ? 0 : X.last }); X.reads = j.reads || {};
    if (!first && j.rev !== X.rev) { X.rev = j.rev; const f = await call({ a: 'chat_open', tid: X.tid, after: 0 }); X.msgs = []; document.querySelectorAll('#mcm .mb:not(.pnd)').forEach(e => e.remove()); add(f.msgs, true); return; }
    X.rev = j.rev; const fresh = j.msgs.filter(m => !X.msgs.some(x => x.id === m.id)); if (fresh.length || first) add(fresh, first); else ticks();
  }
  function fileEl(el) {
    const id = el.dataset.f, name = el.dataset.n, mime = el.dataset.m || '', size = +el.dataset.s, dur = +el.dataset.d;
    const get = async () => (await call({ a: 'chat_file', tid: X.tid, id })).href, blobOf = async w => URL.createObjectURL(await (await ydFileGet(await get(), w)).blob());
    if (/^image\//.test(mime)) { el.textContent = 'фото…'; blobOf('фото').then(u => { el.innerHTML = '<img src="' + u + '">'; el.firstChild.onclick = () => { const o = document.createElement('div'); o.className = 'mfull'; o.innerHTML = '<img src="' + u + '">'; o.onclick = () => o.remove(); document.body.appendChild(o); }; }).catch(() => { el.textContent = 'фото не загрузилось'; }); return; }
    const kind = /^audio\//.test(mime) ? 'a' : /^video\//.test(mime) ? 'v' : 'f';
    el.innerHTML = '<button class="fl" type="button">' + (kind === 'a' ? '▶ 🎤 ' + (dur ? Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0') : 'голосовое') : kind === 'v' ? '▶ ' + esc2(name) + ' · ' + sz(size) : '📄 ' + esc2(name) + ' · ' + sz(size)) + '</button>';
    el.firstChild.onclick = async () => { try { el.textContent = 'загрузка…'; const u = await blobOf('файл'); if (kind === 'a') el.innerHTML = '<audio src="' + u + '" controls autoplay></audio>'; else if (kind === 'v') el.innerHTML = '<video src="' + u + '" controls playsinline></video>'; else { const a = document.createElement('a'); a.href = u; a.download = name; a.click(); fileEl(el); } } catch (e) { toast2(e.message); fileEl(el); } };
  }
  async function shrink(f) { const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('сжатие')), 'image/jpeg', 0.82)); }
  async function upload(f) {
    const id = rnd(12).replace(/[-_]/g, 'x').toLowerCase().slice(0, 16); let blob = f, mime = f.type || 'application/octet-stream', name = f.name;
    if (/^image\/(jpeg|png|webp)$/.test(mime) && f.size > 500 * 1024) try { blob = await shrink(f); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg'; } catch (e) { }
    if (blob.size > 25 * 1048576) throw new Error(name + ': больше 25 МБ');
    const j = await call({ a: 'chat_file', tid: X.tid, id, up: true, size: blob.size });
    if (!j.exists) { const u = await ydFilePut(j.href, blob, 'отправка файла'); if (!u.ok && u.status !== 201 && u.status !== 202) throw new Error('Не удалось отправить файл (код ' + u.status + ')'); }
    return { id, name, size: blob.size, mime, ...(f._dur ? { dur: f._dur } : {}) };
  }
  async function send(extra) {
    const T = document.getElementById('mcT'), text = (extra ? '' : T.value).trim(), files = extra ? extra.files : X.pend.slice(); if (!text && !files.length) return;
    const box = document.getElementById('mcm'), pb = document.createElement('div'); pb.className = 'mb me pnd';
    pb.innerHTML = files.map(f => '<div>' + esc2(f.name) + ' · ' + sz(f.size) + '</div>').join('') + (text ? '<div>' + esc2(text) + '</div>' : '') + '<small>Отправляется…</small>'; box.appendChild(pb); box.scrollTop = box.scrollHeight;
    document.getElementById('mcS').disabled = true;
    try {
      const att = []; for (const f of files) att.push(await upload(f));
      const r = await call({ a: 'chat_send', tid: X.tid, text, att }); pb.remove(); if (!extra) { T.value = ''; T.style.height = ''; ls.set('rr_mcd', ''); X.pend = []; draw(); } add([r.msg]);
    } catch (e) { pb.remove(); toast2('Не отправлено: ' + e.message + '. Текст и файлы остались, нажмите ➤ ещё раз.'); } finally { document.getElementById('mcS').disabled = false; }
  }
  function draw() { const a = document.getElementById('mcatt'); if (!a) return; a.innerHTML = X.pend.map((f, i) => '<span>' + esc2(f.name) + ' · ' + sz(f.size) + ' <button type="button" data-x="' + i + '">✕</button></span>').join(''); a.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { X.pend.splice(+b.dataset.x, 1); draw(); }); mic(); }
  const canRec = !!(navigator.mediaDevices && window.MediaRecorder);
  function mic() { const T = document.getElementById('mcT'), S = document.getElementById('mcS'); if (!T) return; const empty = !T.value.trim() && !X.pend.length && canRec; S.textContent = empty ? '🎤' : '➤'; S.dataset.mic = empty ? '1' : ''; }
  async function record(e) {
    const F = document.getElementById('mcf'), S = document.getElementById('mcS'); if (F.classList.contains('recing')) return;
    const x0 = e.clientX, y0 = e.clientY, tp = Date.now(); let up = false, locked = false, done = false, bar, st, rec;
    const finish = () => { };
    const rel = () => { up = true; if (rec) release(); };
    const mv = ev => { if (!bar || locked || done) return; const dx = ev.clientX - x0, dy = y0 - ev.clientY; bar.style.setProperty('--dx', Math.min(0, dx) + 'px'); if (dx < -90) end(false); else if (dy > 70) lock(); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', rel); document.addEventListener('pointercancel', rel);
    const off = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', rel); document.removeEventListener('pointercancel', rel); };
    try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (er) { off(); return toast2('Нет доступа к микрофону. Разрешите его в настройках браузера.'); }
    const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '', chunks = [], t0 = Date.now();
    rec = new MediaRecorder(st, mt ? { mimeType: mt } : {}); rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data); rec.start();
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { }
    bar = document.createElement('div'); bar.className = 'chrec'; bar.id = 'mcrec';
    bar.innerHTML = '<span class="dot"></span><b>0:00</b><i class="rh">‹ отмена · ↑ закрепить</i><button type="button" class="rc">Отмена</button><button type="button" class="pri rs">Отправить</button>';
    F.classList.add('recing'); F.appendChild(bar);
    const tm = setInterval(() => { const s = (Date.now() - t0) / 1000; bar.querySelector('b').textContent = Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); if (s > 600) end(true); }, 300);
    function lock() { if (locked) return; locked = true; bar.classList.add('lk'); }
    function release() { if (done || locked) return; if (Date.now() - tp < 450) lock(); else end(true); }
    function end(go) { if (done) return; done = true; clearInterval(tm); off(); const dur = (Date.now() - t0) / 1000; rec.onstop = () => { st.getTracks().forEach(t => t.stop()); bar.remove(); F.classList.remove('recing'); if (go && dur > 0.7) { const b = new Blob(chunks, { type: rec.mimeType || mt || 'audio/webm' }), f = new File([b], 'голосовое.' + (/mp4/.test(b.type) ? 'm4a' : 'webm'), { type: b.type.split(';')[0] }); f._dur = Math.round(dur); send({ files: [f] }); } }; rec.stop(); }
    bar.querySelector('.rc').onclick = () => end(false); bar.querySelector('.rs').onclick = () => end(true);
    if (up) release();
  }
  async function pushToggle() {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return toast2('В этом браузере уведомления недоступны. Откройте ссылку в Chrome или Яндекс.Браузере.');
    if (!X.vapid) return toast2('Уведомления в мастерской ещё не включены');
    try {
      const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
      if (s) { await call({ a: 'chat_sub', sub: s.toJSON(), off: true }); await s.unsubscribe(); return toast2('Уведомления выключены'); }
      if (await Notification.requestPermission() !== 'granted') return toast2('Разрешите уведомления в настройках браузера');
      s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(X.vapid.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) });
      await call({ a: 'chat_sub', sub: s.toJSON(), ua: navigator.userAgent }); toast2('Уведомления включены: сообщения мастерской будут приходить сюда');
    } catch (e) { toast2('Не получилось: ' + e.message); }
  }
  async function openChat() {
    if (X.open) return; X.open = true; X.msgs = []; X.last = 0; X.rev = 0; X.pend = [];
    const v = document.createElement('div'); v.id = 'mcv';
    v.innerHTML = '<div class="h"><button id="mcb">‹</button><b>Чат с мастерской</b><button id="mcbell" title="Уведомления">🔔</button></div><div id="mcm"><p style="text-align:center;color:var(--mut)">Загрузка…</p></div><div id="mcatt"></div><form id="mcf"><label>📎<input type="file" id="mcfile" multiple hidden></label><label>📷<input type="file" id="mccam" accept="image/*,video/*" capture hidden></label><textarea id="mcT" rows="1" placeholder="Сообщение"></textarea><button class="go" id="mcS" type="submit">➤</button></form>';
    document.body.appendChild(v); const T = v.querySelector('#mcT'); T.value = ls.get('rr_mcd', '');
    const close = () => { ls.set('rr_mcd', T.value); clearInterval(X.t); v.remove(); X.open = false; refresh().catch(() => { }); };
    v.querySelector('#mcb').onclick = close; v.querySelector('#mcbell').onclick = pushToggle;
    T.oninput = () => { ls.set('rr_mcd', T.value); T.style.height = 'auto'; T.style.height = Math.min(T.scrollHeight, 140) + 'px'; mic(); };
    const addF = fs => { for (const f of fs) { if (f.size > 25 * 1048576) toast2(f.name + ': больше 25 МБ'); else X.pend.push(f); } draw(); };
    v.querySelector('#mcfile').onchange = e => { addF(e.target.files); e.target.value = ''; }; v.querySelector('#mccam').onchange = e => { addF(e.target.files); e.target.value = ''; };
    v.querySelector('#mcf').onsubmit = e => { e.preventDefault(); if (v.querySelector('#mcS').dataset.mic) return; send(); };
    { const S = v.querySelector('#mcS'); S.onpointerdown = e => { if (S.dataset.mic) { e.preventDefault(); record(e); } }; S.oncontextmenu = e => e.preventDefault(); }
    mic();
    try { if (!X.tid) await refresh(); await load(true); X.t = setInterval(() => { if (!document.hidden) load().catch(() => { }); }, 4000); }
    catch (e) { v.querySelector('#mcm').innerHTML = '<p style="text-align:center;color:var(--bad)">' + esc2(e.message) + '</p>'; }
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.chat) openChat(); });
  bgPoll(); if (/[?&]chat=1/.test(location.search)) setTimeout(openChat, 800);
})();
