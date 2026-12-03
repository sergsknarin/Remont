/* Заказы клиента на странице «Моя машина» (сайт 0.43.0): статус ремонта, согласование работ и запчастей по каждой строке,
   подпись акта пальцем. Данные - из ответа функции (C.orders[id записи]); действия: client_decide, client_sign (по ключу ссылки #k).
   Пока мастерская не включила «Клиент онлайн» в программе, C.orders пуст - страница выглядит как раньше. */
const ORD_STEPS = [["accepted", "Принят"], ["approval", "Согласование"], ["working", "В работе"], ["ready", "Готов"], ["issued", "Выдан"]];
const ORD_RANK = { plan: 0, accepted: 0, approval: 1, approved: 1, declined: 1, working: 2, ready: 3, issued: 4 };
const ORD_DRAFT = {};   // выбор клиента до нажатия «Подтвердить»: {id записи: {id позиции: {d, alt}}}
const ORD_BUSY = {};
const ordDev = () => (navigator.userAgent || "").slice(0, 100);
const ordMoney = n => n == null ? "" : money(n);

function ordItemHTML(v, o, it) {
  const dec = (o.decisions || {})[it.id], dr = (ORD_DRAFT[v.id] || {})[it.id], cur = dec || dr, fixed = !!dec;
  const price = it.price != null ? ordMoney(it.price * (it.qty || 1)) : "";
  const q = it.qty && it.qty !== 1 ? ` × ${it.qty}` : "";
  let h = `<div class="oi" data-i="${esc(it.id)}"><div class="oh"><div class="on">${it.kind === "p" ? "🔩" : "🛠"} ${esc(it.name)}${q}${it.optional ? ' <span class="pill g">по желанию</span>' : ""}</div><div class="op">${price}</div></div>`;
  if (it.kind === "p" && it.alts && it.alts.length) {
    h += `<div class="oa">` + it.alts.map(a => `<label><input type="radio" name="a_${esc(v.id)}_${esc(it.id)}" value="${esc(a.id)}" ${fixed ? "disabled" : ""} ${cur && cur.alt === a.id ? "checked" : ""} onchange="ordPick('${esc(v.id)}','${esc(it.id)}','yes','${esc(a.id)}')"> ${esc(a.name)} ${a.price != null ? "· " + ordMoney(a.price * (it.qty || 1)) : ""}</label>`).join("")
      + `<label><input type="radio" name="a_${esc(v.id)}_${esc(it.id)}" value="any" ${fixed ? "disabled" : ""} ${cur && cur.alt === "any" ? "checked" : ""} onchange="ordPick('${esc(v.id)}','${esc(it.id)}','yes','any')"> На усмотрение сервиса</label></div>`;
  }
  if (fixed) h += `<div class="od ${dec.d === "yes" ? "y" : "n"}">${dec.d === "yes" ? "✓ Вы согласились" : "✕ Вы отказались"}</div>`;
  else h += `<div class="ob"><button class="${cur && cur.d === "yes" ? "y" : ""}" onclick="ordPick('${esc(v.id)}','${esc(it.id)}','yes','${cur && cur.alt ? esc(cur.alt) : ""}')">Делаем</button><button class="${cur && cur.d === "no" ? "n" : ""}" onclick="ordPick('${esc(v.id)}','${esc(it.id)}','no','')">Не делаем</button></div>`;
  return h + `</div>`;
}
function ordTotal(v, o) {   // сумма того, с чем клиент согласен (выбранный вариант запчасти учитывается)
  let s = 0, any = false;
  for (const it of o.approval.items) {
    const c = (o.decisions || {})[it.id] || (ORD_DRAFT[v.id] || {})[it.id]; if (!c || c.d !== "yes" || it.price == null) continue;
    const a = c.alt && c.alt !== "any" ? (it.alts || []).find(x => x.id === c.alt) : null;
    s += ((a && a.price != null ? a.price : it.price) || 0) * (it.qty || 1); any = true;
  }
  return any ? s : null;
}
function ordSignHTML(v) {
  return `<div class="blk osg"><div class="bh" style="padding:12px 14px 0">Акт выполненных работ</div>
    ${v.works ? `<div class="l" style="padding:0 14px">Работы: ${esc(v.works)}</div>` : ""}${v.parts ? `<div class="l" style="padding:0 14px">Запчасти: ${esc(v.parts)}</div>` : ""}${C.sums && v.sum ? `<div class="l" style="padding:0 14px"><b>Итого: ${money(v.sum)}</b></div>` : ""}
    <div style="padding:10px 14px"><div class="l">Распишитесь пальцем. Подпись подтверждает, что работы приняты.</div><canvas id="sig_${esc(v.id)}" class="sigpad" width="600" height="220"></canvas>
    <div style="display:flex;gap:8px"><button class="btn sec" style="margin-top:8px" onclick="ordClear('${esc(v.id)}')">Очистить</button><button class="btn" id="sgb_${esc(v.id)}" style="margin-top:8px" onclick="ordSign('${esc(v.id)}')">Подписать и принять</button></div></div></div>`;
}
function ordHTML(v) {
  const o = (C.orders || {})[v.id]; if (!o || o.status === "plan") return "";
  const r = ORD_RANK[o.status] == null ? 0 : ORD_RANK[o.status];
  let h = `<div class="bh">Ваш заказ · ${dmy(v.date)}</div><div class="blk ord" id="ord_${esc(v.id)}"><div class="steps">` + ORD_STEPS.map((s, i) => `<span class="${i < r ? "dn" : i === r ? "cu" : ""}">${s[1]}</span>`).join("") + `</div><div class="ost">${esc(o.statusName)}</div>`;
  if (v.reason) h += `<div class="l" style="padding:0 14px 8px">Обращение: ${esc(v.reason)}</div>`;
  const waiting = o.status === "approval" && o.approval;
  if (o.approval && (waiting || o.status === "approved" || o.status === "declined" || Object.keys(o.decisions || {}).length)) {
    h += `<div class="bh" style="padding:6px 14px 0">${waiting ? "Нужно ваше решение" : "Ваши решения"}</div>`;
    if (o.approval.note) h += `<div class="l" style="padding:2px 14px 6px">${esc(o.approval.note)}</div>`;
    h += o.approval.items.map(it => ordItemHTML(v, o, it)).join("");
    const t = ordTotal(v, o); if (t != null) h += `<div class="otot">Выбрано на сумму: <b>${money(t)}</b></div>`;
    if (waiting) {
      const left = o.approval.items.filter(it => !(o.decisions || {})[it.id] && !((ORD_DRAFT[v.id] || {})[it.id] || {}).d).length;
      h += `<div style="padding:4px 14px 14px"><button class="btn" id="odb_${esc(v.id)}" ${left ? "disabled" : ""} onclick="ordSend('${esc(v.id)}')">${left ? "Осталось решить: " + left : "Подтвердить выбор"}</button></div>`;
    }
  }
  h += `</div>`;
  if (o.status === "ready" && !o.signed) h += ordSignHTML(v);
  if (o.signed) h += `<p class="note">Акт подписан ${new Date(o.signed).toLocaleString("ru").slice(0, 17)}. Спасибо!</p>`;
  return h;
}
function ordsHTML() {   // активные заказы - сверху, под карточкой машины
  if (!C || !C.orders) return "";
  return C.visits.filter(v => C.orders[v.id] && C.orders[v.id].status !== "issued" || (C.orders[v.id] && Date.now() - C.orders[v.id].signed < 3 * 864e5)).map(ordHTML).join("");
}
function ordPick(id, iid, d, alt) {
  const m = ORD_DRAFT[id] || (ORD_DRAFT[id] = {}); m[iid] = { d, alt: d === "yes" ? alt || "" : "" };
  const y = M.scrollTop; draw(); ordInitPads(); M.scrollTop = y;
}
async function ordSend(id) {
  if (ORD_BUSY[id]) return; ORD_BUSY[id] = 1;
  const o = C.orders[id], dr = ORD_DRAFT[id] || {};
  const decisions = o.approval.items.filter(it => !(o.decisions || {})[it.id] && dr[it.id] && dr[it.id].d).map(it => ({ id: it.id, d: dr[it.id].d, ...(dr[it.id].alt ? { alt: dr[it.id].alt } : {}) }));
  const b = document.getElementById("odb_" + id); if (b) { b.disabled = true; b.textContent = "Отправляем…"; }
  try { const j = await fnCall({ a: "client_decide", k: K, appt: id, round: o.round, decisions, dev: ordDev() }); C.orders[id] = j.order; delete ORD_DRAFT[id]; vkLS.set("myc", C); }
  catch (e) { alert(e.message); }
  ORD_BUSY[id] = 0; draw(); ordInitPads();
}
async function ordSign(id) {
  if (ORD_BUSY[id]) return; const cv = document.getElementById("sig_" + id); if (!cv || !cv._ink) { alert("Сначала распишитесь пальцем"); return; }
  ORD_BUSY[id] = 1; const b = document.getElementById("sgb_" + id); if (b) { b.disabled = true; b.textContent = "Отправляем…"; }
  try { const j = await fnCall({ a: "client_sign", k: K, appt: id, png: cv.toDataURL("image/png"), dev: ordDev() }); C.orders[id] = j.order; vkLS.set("myc", C); }
  catch (e) { alert(e.message); }
  ORD_BUSY[id] = 0; draw(); ordInitPads();
}
function ordClear(id) { const cv = document.getElementById("sig_" + id); if (cv) { cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); cv._ink = false; } }
function ordInitPads() {   // поле подписи: палец/мышь/стилус
  document.querySelectorAll("canvas.sigpad").forEach(cv => {
    const g = cv.getContext("2d"); g.lineWidth = 4; g.lineCap = "round"; g.strokeStyle = "#111"; let on = false;
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { on = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + .1, y + .1); g.stroke(); cv._ink = true; e.preventDefault(); };
    cv.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); e.preventDefault(); };
    cv.onpointerup = cv.onpointercancel = () => { on = false; };
  });
}
// пока ждём ответа клиента или решения мастерской - сами обновляем раз в минуту (если страница открыта)
setInterval(() => { if (!document.hidden && C && C.orders && Object.values(C.orders).some(o => ["approval", "working", "accepted", "approved", "declined"].includes(o.status)) && !Object.keys(ORD_BUSY).some(k => ORD_BUSY[k]) && !Object.keys(ORD_DRAFT).length) load(); }, 60000);
