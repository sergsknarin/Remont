/* Подсказки в полях ввода (0.34.3). Стандартный <datalist> не работает во встроенном окне Android-приложения и не показывает
   остальные варианты, если поле уже заполнено. Здесь любое поле с list="..." получает свой выпадающий список:
   он читает варианты из того же <datalist> в момент ввода, поэтому ничего в формах менять не нужно. */
(function () {
  const nz = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[\s\-_]/g, '');
  let box = null, cur = null, items = [], sel = -1, justPicked = false;

  const options = inp => {
    const dl = document.getElementById(inp.dataset.sg);
    return dl ? [...dl.querySelectorAll('option')].map(o => o.value).filter(Boolean) : [];
  };
  const hide = () => { if (box) box.hidden = true; cur = null; items = []; sel = -1; };
  const place = () => {
    if (!cur || !box || box.hidden) return;
    const r = cur.getBoundingClientRect(), vh = window.innerHeight;
    const below = vh - r.bottom, above = r.top, up = below < 170 && above > below;
    box.style.left = r.left + 'px'; box.style.width = r.width + 'px';
    box.style.maxHeight = Math.max(110, Math.min(240, (up ? above : below) - 8)) + 'px';
    if (up) { box.style.top = 'auto'; box.style.bottom = (vh - r.top + 2) + 'px'; }
    else { box.style.bottom = 'auto'; box.style.top = (r.bottom + 2) + 'px'; }
  };
  const mark = () => [...box.children].forEach((b, i) => b.classList.toggle('on', i === sel));
  const show = (inp, all) => {
    const q = nz(inp.value);
    const list = options(inp);
    // при фокусе (all) и когда значение уже выбрано целиком - показываем все варианты; при вводе - только подходящие
    items = (all || !q ? list : list.filter(o => nz(o).includes(q))).slice(0, 80);
    if (!items.length) return hide();
    if (!box) {
      box = document.createElement('div'); box.className = 'sgbox';
      box.addEventListener('mousedown', e => e.preventDefault());   // фокус остаётся в поле
      box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && cur) pick(+b.dataset.i); });
      window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
      document.body.appendChild(box);
    }
    cur = inp; sel = -1;
    box.innerHTML = items.map((o, i) => `<button type="button" data-i="${i}">${o.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</button>`).join('');
    box.hidden = false; place();
  };
  const pick = i => {
    const inp = cur, v = items[i]; if (!inp || v == null) return;
    inp.value = v; justPicked = true; hide();
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    justPicked = false;
    // после выбора марки сразу открыть список моделей (следующее поле с подсказками в той же форме)
    const f = inp.form || inp.closest('.frm,.box,.modal'), all = f ? [...f.querySelectorAll('input[data-sg],input[list]')] : [], n = all[all.indexOf(inp) + 1];
    if (n && !n.value.trim()) setTimeout(() => n.focus(), 30);
  };
  const upgrade = inp => { if (inp.hasAttribute('list')) { inp.dataset.sg = inp.getAttribute('list'); inp.removeAttribute('list'); } };

  document.addEventListener('focusin', e => {
    const t = e.target; if (!(t instanceof HTMLInputElement)) return;
    upgrade(t); if (t.dataset.sg) show(t, true); else hide();
  });
  document.addEventListener('input', e => { const t = e.target; if (justPicked || !(t instanceof HTMLInputElement) || !t.dataset.sg) return; show(t, false); });
  document.addEventListener('focusout', e => { if (e.target === cur) setTimeout(() => { if (document.activeElement !== cur) hide(); }, 120); });
  document.addEventListener('keydown', e => {
    if (!box || box.hidden || !cur || e.target !== cur) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(); box.children[sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); pick(sel); }
    else if (e.key === 'Escape') { e.stopPropagation(); hide(); }
  }, true);
})();
