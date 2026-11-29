/* Справочник ремонта — профили доступа и метки (0.37.0). Только владелец.
   Метка (tag) у работы, пункта, фото: text (по умолчанию), scheme, photo, video, prog, secret.
   Профиль (в app:/access.json → profiles): {id, name, brands: null | [id марок], tags: [метки]}; у друга поле profile.
   Фильтрует облачная функция 1.6.0: скрытое не уходит на телефон друга. */
const TAG_NAMES = { text: 'Обычное (текст, пункты)', scheme: 'Схема', photo: 'Фото', video: 'Видео', prog: 'Программирование', secret: 'Секрет' };
const TAG_SHORT = { text: 'обычное', scheme: 'схема', photo: 'фото', video: 'видео', prog: 'программирование', secret: 'секрет' };
const tagOf = x => (x && x.tag) || '';
const tagMark = x => isOwner() && x && x.tag && x.tag !== 'text' ? ` <span class="tagm" title="Метка: ${esc(TAG_SHORT[x.tag] || x.tag)}">🏷 ${esc(TAG_SHORT[x.tag] || x.tag)}</span>` : '';
// выбор метки: возвращает 'scheme' …, '' (обычное) или null (отмена)
async function pickTag(title, cur, def) {
  const k = await ask(title + '\nТекущая: ' + (TAG_SHORT[cur || def] || cur || def),
    Object.keys(TAG_NAMES).map(t => ({ k: t, t: (t === (cur || def) ? '✓ ' : '') + TAG_NAMES[t] })).concat([{ k: null, t: 'Отмена' }]));
  return k === null ? null : (k === def ? '' : k);   // метка по умолчанию не хранится
}
// список с галочками → массив выбранных k или null
function checkBox(title, items, note) {
  return new Promise(res => {
    const m = modal(`<h3>${esc(title)}</h3>${note ? `<p class="muted">${esc(note)}</p>` : ''}<form><div class="chkl">` + items.map((it, i) =>
      `<label class="chk"><input type="checkbox" data-i="${i}" ${it.on ? 'checked' : ''}><span>${esc(it.t)}</span></label>`).join('') +
      '</div><div class="btns"><button type="submit" class="pri">Готово</button><button type="button" data-c="1">Отмена</button></div></form>');
    m.querySelector('[data-c]').onclick = () => { m.remove(); res(null); };
    m.querySelector('form').onsubmit = e => { e.preventDefault(); const out = [...m.querySelectorAll('input:checked')].map(c => items[+c.dataset.i].k); m.remove(); res(out); };
  });
}
async function accLoad() { return (await ydMeta('app:/access.json')) ? await (await ydGet('app:/access.json')).json() : { friends: [] }; }
async function accSave(change) {   // свежий файл → правка → запись (файл могли менять с другого устройства)
  const a = await accLoad(); a.friends = a.friends || []; a.profiles = a.profiles || []; const r = change(a);
  await ydPut('app:/access.json', JSON.stringify(a)); return r;
}
const profText = (p, brands) => {
  const bn = !p.brands ? 'все марки' : p.brands.map(id => (brands.find(b => b.id === id) || {}).name).filter(Boolean).join(', ') || 'ни одной марки';
  const tg = !p.tags ? 'все метки' : p.tags.map(t => TAG_SHORT[t] || t).join(', ') || 'ничего';
  return bn + ' · ' + tg;
};
async function profilesScreen(back) {
  let a; try { a = await accLoad(); } catch (e) { return toast('Не открылось: ' + e.message); }
  const ps = a.profiles || [], fr = a.friends || [];
  const k = await ask(ps.length ? 'Профили доступа. Профиль решает, какие марки и какие метки видит друг.' : 'Профилей пока нет. Профиль, например «Электрик»: все марки, но только схемы и фото. Друг без профиля видит всё, кроме скрытого замком.',
    ps.map((p, i) => ({ k: i, t: `${p.name} - ${profText(p, DB.brands)} (друзей: ${fr.filter(f => f.profile === p.id).length})` })).concat([{ k: 'add', t: '+ Новый профиль', cls: 'pri' }, { k: null, t: 'Назад' }]));
  if (k === null) return back && back();
  if (k === 'add') { const p = await profileEdit({ id: 'p' + Math.random().toString(36).slice(2, 7), name: '', brands: null, tags: ['text', 'scheme', 'photo', 'video'] }, true); if (p) await accSave(x => { x.profiles.push(p); }); return profilesScreen(back); }
  const p = ps[k];
  const a2 = await ask(p.name + '\n' + profText(p, DB.brands), [{ k: 'edit', t: 'Изменить', cls: 'pri' }, { k: 'del', t: 'Удалить профиль', cls: 'danger' }, { k: null, t: 'Назад' }]);
  if (a2 === 'edit') { const n = await profileEdit(p); if (n) await accSave(x => { const i = x.profiles.findIndex(y => y.id === p.id); if (i >= 0) x.profiles[i] = n; }); }
  if (a2 === 'del' && await confirmBox(`Удалить профиль «${p.name}»? Друзья с этим профилем будут видеть всё (кроме скрытого замком).`, 'Удалить', 'danger'))
    await accSave(x => { x.profiles = x.profiles.filter(y => y.id !== p.id); x.friends.forEach(f => { if (f.profile === p.id) delete f.profile; }); });
  return profilesScreen(back);
}
async function profileEdit(p, isNew) {
  const r = await formBox(isNew ? 'Новый профиль' : 'Профиль', [{ k: 'name', label: 'Название (например «Электрик»)' }], p); if (!r) return null;
  const all = await ask('Какие марки видит профиль?', [{ k: 'all', t: (!p.brands ? '✓ ' : '') + 'Все марки' }, { k: 'pick', t: 'Выбрать марки' }, { k: null, t: 'Отмена' }]);
  if (all === null) return null;
  let brands = null;
  if (all === 'pick') { brands = await checkBox('Марки профиля', DB.brands.map(b => ({ k: b.id, t: b.name, on: !!p.brands && p.brands.includes(b.id) })), 'Видны только отмеченные марки и их работы.'); if (brands === null) return null; }
  const tags = await checkBox('Что видит профиль', Object.keys(TAG_NAMES).map(t => ({ k: t, t: TAG_NAMES[t], on: (p.tags || Object.keys(TAG_NAMES)).includes(t) })),
    'Метки ставятся на работы, пункты и фото. Запись без метки = «Обычное». Например «Электрик»: только Схема и Фото.');
  if (tags === null) return null;
  return { id: p.id, name: r.name, brands, tags };
}
// у друга: выбрать профиль (вызывается из меню друга)
async function friendProfilePick(f) {
  const a = await accLoad(), ps = a.profiles || [];
  const k = await ask(`Профиль для ${f.name || 'друга'}. Сейчас: ${(ps.find(p => p.id === f.profile) || {}).name || 'нет (видит всё, кроме скрытого замком)'}`,
    [{ k: '', t: (!f.profile ? '✓ ' : '') + 'Без профиля (видит всё)' }].concat(ps.map(p => ({ k: p.id, t: (f.profile === p.id ? '✓ ' : '') + p.name + ' - ' + profText(p, DB.brands) })))
      .concat([{ k: 'new', t: '+ Создать профиль' }, { k: null, t: 'Назад' }]));
  if (k === null) return;
  if (k === 'new') return profilesScreen(() => friendProfilePick(f));
  await accSave(x => { const t = x.friends.find(y => frSame(y, f)); if (!t) throw new Error('друга уже нет в списке'); if (k) t.profile = k; else delete t.profile; f.profile = k || undefined; });
  toast(k ? 'Профиль назначен' : 'Профиль снят');
}
