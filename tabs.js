/* Справочник ремонта — вкладки внизу, как у автосервиса (0.19.0):
   Марки · Работа · Ошибки · ТО · ＋ Добавить. Экраны прежние, вкладки только переключают их. */
'use strict';

const TABS = [['brands', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3zM7 13h.01M17 13h.01"/></svg>', 'Марки'], ['work', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3.5 17.2a1.8 1.8 0 0 0 2.6 2.6l5.8-5.8a4 4 0 0 0 5.1-5.4l-2.4 2.4-2.2-.5-.5-2.2z"/></svg>', 'Работа'], ['codes', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg>', 'Ошибки'], ['to', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3z"/></svg>', 'ТО'], ['chat', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/></svg>', 'Чат'], ['add', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>', 'Добавить']];   // 0.36.0: значки как в Автосервисе
const carPath = () => state.path.filter(p => p.type === 'brand' || p.type === 'model');

function tabNow() {
  const t = state.path[state.path.length - 1];
  if (!t) return 'brands';
  if (t.type === 'codes' || t.type === 'code') return 'codes';
  if (t.type === 'to') return 'to';
  if (t.type === 'work') return 'work';
  return 'brands';
}
function tabsDraw() {
  let nav = document.getElementById('tabs');
  if (!nav) { nav = document.createElement('nav'); nav.id = 'tabs'; nav.className = 'tabs'; document.body.appendChild(nav); }
  const cur = tabNow();
  nav.innerHTML = TABS.map(([k, i, t]) => `<button data-tab="${k}" class="${k === cur ? 'cur' : ''}"><b>${i}</b>${t}</button>`).join('');
  nav.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => tabGo(b.dataset.tab));
  if (typeof chBadge === 'function') chBadge();
}
function tabGo(k) {
  $('#q').value = '';
  const cp = carPath(), last = LS.get('last', null);
  if (k === 'brands') {   // из марки/модели - на главную; из работы, ошибок, ТО - к своей модели
    const t = state.path[state.path.length - 1];
    return goPath(!t || ['brand', 'model', 'group'].includes(t.type) ? [] : cp);
  }
  if (k === 'work') {
    const w = (LS.get('recent', [])[0]) || (last && last.some(p => p.type === 'work') ? last : null);
    if (w) return goPath(w);
    return toast('Откройте работу во вкладке «Марки» - здесь будет последняя');
  }
  if (k === 'codes') return goPath(cp.concat({ type: 'codes' }));
  if (k === 'to') {
    if (!cp.length) return toast('Сначала выберите марку и модель во вкладке «Марки»');
    return goPath(cp.concat({ type: 'to' }));
  }
  if (k === 'chat') return chatOpen();
  if (k === 'add') return addSheet();
}
// «＋»: что добавить - как на автосервисе
function addSheet() {
  const c = ctx(), onWork = tabNow() === 'work';
  const b = [['case', '⚡ Быстрый случай', 'симптом, причина, артикул, фото'], ['qwork', '🔧 Быстрая работа', 'название с подсказками, пункты, нормо-часы']];
  if (c.brand && !onWork) b.push(['here', '🔧 Новая работа здесь', c.brand.name + (c.model ? ' ' + c.model.name : '')]);
  b.push(['code', '⚠️ Ошибка сканера', 'код и как устранили']);
  if (onWork) b.push(['photo', '📷 Фото к этой работе', ''], ['video', '🎬 Видео к этой работе', 'уходит на Яндекс.Диск']);
  b.push(['pdf', '📄 Загрузить инструкцию', 'PDF, фото листов или файл работы']);
  const m = modal(`<h3>Добавить</h3><div class="addl">${b.map(([k, t, s]) => `<button data-a="${k}"><span>${t}</span>${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}</div>
    <div class="btns"><button data-a="x">Отмена</button></div>`);
  m.onclick = e => { if (e.target === m) m.remove(); };
  m.querySelectorAll('[data-a]').forEach(x => x.onclick = () => {
    const a = x.dataset.a; m.remove();
    if (a === 'case') quickCase();
    if (a === 'qwork') quickWork();
    if (a === 'here') addWork(c, c.groups.join(' / '));
    if (a === 'code') goPath(carPath().concat({ type: 'codes' }));
    if (a === 'photo') { const p = document.getElementById('aPhoto'); if (p) p.click(); }
    if (a === 'video') { const p = document.getElementById('aVideo'); if (p) p.click(); }
    if (a === 'pdf') importInstruction();
  });
}
// после каждой отрисовки - обновить вкладки
const _renderTabs = render;
render = function () { _renderTabs.apply(this, arguments); tabsDraw(); };

// Открыть машину по ссылке из Автосервиса: ?brand=Jetour&model=X70 Plus (0.21.0). Модель - по похожему названию.
function linkOpen() {
  const q = new URLSearchParams(location.search), bn = q.get('brand'), mn = q.get('model') || '';
  if (!bn) return;
  history.replaceState(null, '', location.pathname);
  const k = s => norm(s).replace(/[\s\-_]/g, '');
  const b = DB.brands.find(x => norm(x.name) === norm(bn));
  if (!b) { setTimeout(() => toast('В справочнике нет марки «' + bn + '»'), 300); return; }
  const m = mn && (b.models.find(x => k(x.name) === k(mn)) || b.models.find(x => { const a = k(x.name), c = k(mn); return a && c && (a.startsWith(c) || c.startsWith(a)); }));   // сначала точное
  state.path = [{ type: 'brand', id: b.id }].concat(m ? [{ type: 'model', id: m.id }] : []);
  history.replaceState(navState(), '');
  if (mn && !m) setTimeout(() => toast('Модели «' + mn + '» нет - открыта марка ' + b.name), 300);
}
