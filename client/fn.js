/* Страница клиента автосервиса - свой набор: ничего общего со «Справочником ремонта» и входом через ВК.
   Только обращение к облачной функции и запоминание ссылки/данных клиента в телефоне. */
'use strict';
const FN_URL = 'https://functions.yandexcloud.net/d4e873cpnkojebsnnmti';   // та же функция, что и у остальных страниц; при смене адреса поправьте и здесь
const vkLS = { get(k, d) { try { const v = localStorage.getItem('cl_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cl_' + k, JSON.stringify(v)); } catch (e) { } } };
async function fnCall(body) {
  let r;
  try { r = await fetch(FN_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error('Нет связи с мастерской. Проверьте интернет.'); }
  let j; try { j = await r.json(); } catch (e) { throw new Error('Сервер ответил не так, как ожидалось (код ' + r.status + ')'); }
  if (!j.ok && !j.denied) throw new Error(j.error || ('Ошибка сервера, код ' + r.status));
  return j;
}
