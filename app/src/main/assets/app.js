'use strict';
{
/* ================= utilidades ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FMT = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const money = c => FMT.format((c || 0) / 100);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const ym = d => d.slice(0, 7);
const addM = (m, k) => { let y = +m.slice(0, 4), mo = +m.slice(5, 7) + k; y += Math.floor((mo - 1) / 12); mo = ((mo - 1) % 12 + 12) % 12 + 1; return y + '-' + pad(mo); };
const dim = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const parseD = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const mLong = m => MES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const mShort = m => MES[+m.slice(5, 7) - 1].slice(0, 3) + '/' + m.slice(0, 4);
const fDate = d => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const toCents = v => { v = String(v).trim(); const neg = /^[-−]/.test(v); v = v.replace(/[^\d,.]/g, ''); if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, ''); const n = parseFloat(v); return isFinite(n) ? Math.round(n * 100) * (neg ? -1 : 1) : NaN; };
const centsIn = c => c ? (c / 100).toFixed(2).replace('.', ',') : '';
const pctNum = v => (+v).toLocaleString('pt-BR', {maximumFractionDigits: 2});
const compact = c => { const v = c / 100; if (Math.abs(v) >= 1e6) { const x = +(v / 1e6).toFixed(1); return 'R$ ' + x.toLocaleString('pt-BR') + (x === 1 ? ' milhão' : ' milhões'); } if (Math.abs(v) >= 1e3) return 'R$ ' + Math.round(v / 1e3).toLocaleString('pt-BR') + ' mil'; return money(c); };
const pctTxt = (v, g) => { if (!(g > 0)) return '0%'; const p = v / g * 100; if (p <= 0) return '0%'; if (p < 0.01) return 'menos de 0,01%'; return Math.min(p, 999).toLocaleString('pt-BR', {maximumFractionDigits: p < 1 ? 2 : 1}) + '%'; };
const dur = n => { const y = Math.floor(n / 12), m = n % 12; const a = y ? y + (y === 1 ? ' ano' : ' anos') : '', b = m ? m + (m === 1 ? ' mês' : ' meses') : ''; return a && b ? a + ' e ' + b : a || b || 'menos de 1 mês'; };
const clone = o => JSON.parse(JSON.stringify(o));
const DAY = 864e5;

/* ================= categorias ================= */
const DEFCATS = {
  out: [['contas','Contas','#ef6a62'],['delivery','Delivery','#f07d3a'],['uber','Uber/Transporte','#e8c547'],['mercado','Mercado','#3fb6a8'],['lazer','Lazer','#8b5cf6'],['saude','Saúde','#ec6fa9'],['educacao','Educação','#4aa3f0'],['assinaturas','Assinaturas','#22c3c3'],['compras','Compras','#c58af9'],['outros','Outros','#8e8f8a']],
  in: [['salario','Salário','#7ad88a'],['bolsa','Bolsa/Auxílio','#5cc9a7'],['extra','Freela/Extra','#b5e36d'],['outrosin','Outros','#8e8f8a']]
};
const PALETTE = ['#ef6a62','#f07d3a','#e8c547','#3fb6a8','#8b5cf6','#ec6fa9','#4aa3f0','#22c3c3','#c58af9','#7ad88a','#b5e36d','#8e8f8a'];
const cats = t => (S.cfg.cats && S.cfg.cats[t]) || DEFCATS[t];
const catOf = (type, k) => { const a = type === 'in' ? 'in' : 'out', b = a === 'in' ? 'out' : 'in'; return cats(a).find(c => c[0] === k) || cats(b).find(c => c[0] === k) || DEFCATS[a].find(c => c[0] === k) || ['outros', 'Outros', '#8e8f8a']; };
const QUICK = [['delivery','+ Delivery','out'],['uber','+ Uber','out'],['mercado','+ Mercado','out'],['contas','+ Conta','out'],['salario','+ Receita','in']];

/* ================= dados ================= */
const DEF = {limits:{}, plan:50000, rate:10, goal:100000000, infl:4, real:false, grow:0, startBal:0, resMonths:6, cats:null, lastBackup:0};
const S = {tx:{}, fixed:{}, box:{}, cfg:clone(DEF)};
const COLS = ['tx', 'fixed', 'box'];
const LKEY = 'meumilhao.v1';
const NAT = window.AndroidStore || null;
let broken = false;
let tab = 'inicio', month = ym(today()), year = +today().slice(0, 4), filter = 'todos', q = '', CUR = {}, LAST = null;

const DRE = /^\d{4}-\d{2}-\d{2}$/, MRE = /^\d{4}-\d{2}$/;
const fin = v => Number.isFinite(+v) && v !== null && v !== '';
const day31 = v => Math.min(31, Math.max(1, (+v | 0) || 1));
function normTx(o) {
  if (!o || typeof o.id !== 'string' || !DRE.test(o.date)) return null;
  if (o.skip) return typeof o.fixedId === 'string' ? {id:o.id, skip:true, fixedId:o.fixedId, date:o.date, amount:0, created:+o.created || 0} : null;
  if (!(fin(o.amount) && +o.amount > 0)) return null;
  return {...o, type:o.type === 'in' ? 'in' : 'out', amount:Math.round(+o.amount), paid:!!o.paid, desc:String(o.desc || '').slice(0, 80), cat:String(o.cat || 'outros')};
}
function normFx(o) {
  if (!o || typeof o.id !== 'string' || !(fin(o.amount) && +o.amount > 0)) return null;
  const f = {...o, type:o.type === 'in' ? 'in' : 'out', amount:Math.round(+o.amount), day:day31(o.day), start:MRE.test(o.start) ? o.start : ym(today()), desc:String(o.desc || '').slice(0, 80), cat:String(o.cat || 'contas')};
  if (f.active === false && !f.end) f.end = addM(f.start, -1);
  delete f.active;
  if (f.end && !MRE.test(f.end)) delete f.end;
  if (Array.isArray(f.hist)) f.hist = f.hist.filter(h => h && MRE.test(h.from) && fin(h.amount) && +h.amount > 0).map(h => ({from:h.from, type:h.type === 'in' ? 'in' : 'out', amount:Math.round(+h.amount), desc:String(h.desc || '').slice(0, 80), cat:String(h.cat || f.cat), day:day31(h.day)}));
  else delete f.hist;
  return f;
}
function normBox(o) {
  if (!o || typeof o.id !== 'string' || !DRE.test(o.date) || !fin(o.amount) || +o.amount === 0) return null;
  return {...o, amount:Math.round(+o.amount), kind:o.kind === 'adj' ? 'adj' : +o.amount >= 0 ? 'dep' : 'wd', note:String(o.note || '').slice(0, 60)};
}
function normCfg(c) {
  c = c && typeof c === 'object' ? c : {};
  const r = clone(DEF);
  if (fin(c.goal) && +c.goal >= 100000) r.goal = Math.round(+c.goal);
  if (fin(c.rate) && +c.rate > 0 && +c.rate <= 50) r.rate = +c.rate;
  if (fin(c.plan) && +c.plan >= 0) r.plan = Math.round(+c.plan);
  if (fin(c.infl) && +c.infl >= 0 && +c.infl <= 30) r.infl = +c.infl;
  if (fin(c.grow) && +c.grow >= 0 && +c.grow <= 30) r.grow = +c.grow;
  if (fin(c.startBal)) r.startBal = Math.round(+c.startBal);
  if ([3, 6, 12].includes(+c.resMonths)) r.resMonths = +c.resMonths;
  if (fin(c.lastBackup)) r.lastBackup = +c.lastBackup;
  r.real = c.real === true;
  if (c.limits && typeof c.limits === 'object') for (const [k, v] of Object.entries(c.limits)) if (fin(v) && +v > 0) r.limits[k] = Math.round(+v);
  if (c.cats && typeof c.cats === 'object') {
    const ok = a => Array.isArray(a) && a.length && a.every(x => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && /^#[0-9a-f]{6}$/i.test(x[2]));
    if (ok(c.cats.out) && ok(c.cats.in)) r.cats = {out:c.cats.out.map(x => [x[0], x[1].slice(0, 30), x[2], !!x[3]]), in:c.cats.in.map(x => [x[0], x[1].slice(0, 30), x[2], !!x[3]])};
  }
  return r;
}
const normCol = (o, f) => { const r = {}; if (o && typeof o === 'object') for (const v of Object.values(o)) { const x = f(v); if (x) r[x.id] = x; } return r; };
function applyData(d) { S.tx = normCol(d.tx, normTx); S.fixed = normCol(d.fixed, normFx); S.box = normCol(d.box, normBox); S.cfg = normCfg(d.cfg); }

function load() {
  let raw = null;
  try { raw = NAT ? NAT.load() : localStorage.getItem(LKEY); } catch (e) {}
  if (!raw) return;
  try { applyData(JSON.parse(raw)); return; } catch (e) {}
  try {
    const b = NAT && NAT.loadBackup();
    if (b) { applyData(JSON.parse(b)); setTimeout(() => toast('Recuperei seus dados da cópia de segurança.'), 600); return; }
  } catch (e) {}
  broken = true;
}
function persist() {
  if (broken) { setTimeout(() => toast('Nada está sendo salvo: restaure um backup pelo menu.'), 1900); return; }
  const s = JSON.stringify({v:2, tx:S.tx, fixed:S.fixed, box:S.box, cfg:S.cfg});
  let ok = true;
  try { if (NAT) ok = NAT.save(s); else localStorage.setItem(LKEY, s); } catch (e) { ok = false; }
  if (!ok) toast('Não consegui salvar!');
}
const commit = () => { persist(); render(); };
const put = (col, o) => { S[col][o.id] = o; commit(); };
const putMany = (col, arr) => { for (const o of arr) S[col][o.id] = o; commit(); };
const delMany = (col, ids) => { for (const id of ids) delete S[col][id]; commit(); };

/* ================= cálculos ================= */
function fixedAt(f, m) {
  if (m < f.start || (f.end && m > f.end)) return null;
  if (!f.hist || !f.hist.length) return f;
  let cur = null;
  for (const h of f.hist) if (h.from <= m && (!cur || h.from > cur.from)) cur = h;
  return cur ? {...f, ...cur} : f;
}
function monthItems(m) {
  const all = Object.values(S.tx).filter(t => t.date.startsWith(m));
  const done = new Set(all.filter(t => t.fixedId).map(t => t.fixedId));
  const list = all.filter(t => !t.skip);
  for (const f0 of Object.values(S.fixed)) {
    if (done.has(f0.id)) continue;
    const f = fixedAt(f0, m);
    if (!f) continue;
    list.push({id:'v-' + f0.id + '-' + m, virtual:true, fixedId:f0.id, type:f.type, amount:f.amount, desc:f.desc, cat:f.cat, date:m + '-' + pad(Math.min(f.day, dim(m))), paid:false});
  }
  return list.sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
}
function totals(m) {
  const it = monthItems(m);
  let out = 0, paid = 0, inn = 0, saved = 0;
  const byCat = {};
  for (const t of it) {
    if (t.type === 'in') inn += t.amount;
    else { out += t.amount; if (t.paid) paid += t.amount; byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; }
  }
  for (const b of Object.values(S.box)) if (b.kind !== 'adj' && b.date.startsWith(m)) saved += b.amount;
  return {it, out, paid, topay:out - paid, inn, byCat, saved, res:inn - out - saved};
}
function acctAt(d) {
  let b = S.cfg.startBal;
  for (const t of Object.values(S.tx)) if (t.paid && !t.skip && t.date <= d) b += t.type === 'in' ? t.amount : -t.amount;
  for (const m of Object.values(S.box)) if (m.kind !== 'adj' && m.date <= d) b -= m.amount;
  return b;
}
/** Saldo previsto no fim do mês m (m ≥ mês atual): saldo de hoje + o que ainda falta entrar e sair. */
function forecastEnd(m) {
  const td = today();
  let b = acctAt(td);
  for (let x = ym(td); x <= m; x = addM(x, 1))
    for (const t of monthItems(x)) if (!t.paid || t.date > td) b += t.type === 'in' ? t.amount : -t.amount;
  return b;
}
function boxAt(t) {
  const r = 1 + S.cfg.rate / 100;
  let bal = 0, contrib = 0;
  for (const b of Object.values(S.box)) {
    const d = parseD(b.date).getTime();
    if (d > t) continue;
    bal += b.amount * Math.pow(r, Math.floor((t - d) / DAY) / 365);
    if (b.kind !== 'adj') contrib += b.amount;
  }
  bal = Math.max(0, bal);
  return {bal, contrib, earn:bal - contrib};
}
function avgSpend() {
  const cm = ym(today());
  let s = 0, n = 0;
  for (let i = 1; i <= 3; i++) { const o = totals(addM(cm, -i)).out; if (o > 0) { s += o; n++; } }
  if (n) return {v:s / n, n};
  return {v:totals(cm).out, n:0};
}
const simOpts = () => ({goal:S.cfg.goal, rate:S.cfg.rate, grow:S.cfg.grow, infl:S.cfg.infl, real:S.cfg.real});
/** Projeção mês a mês. Em "valor de hoje", os valores são descontados pela inflação. */
function project(B0, P, o, keep = true) {
  const rm = Math.pow(1 + o.rate / 100, 1 / 12) - 1, dm = Math.pow(1 + o.infl / 100, 1 / 12);
  let b = B0, c = B0, p = P, def = 1, n = 0;
  const pts = keep ? [[0, b, c]] : null;
  if (b >= o.goal) return {n:0, pts, rm, dm};
  while (n < 1200) {
    n++;
    if (n > 1 && (n - 1) % 12 === 0) p *= 1 + o.grow / 100;
    b = b * (1 + rm) + p; c += p; def *= dm;
    const v = o.real ? b / def : b;
    if (keep) pts.push([n, v, o.real ? c / def : c]);
    if (v >= o.goal) return {n, pts, rm, dm};
  }
  return {n:null, pts, rm, dm};
}
function needFor(B0, months, o) {
  const reach = P => { const r = project(B0, P, {...o}, false); return r.n !== null && r.n <= months; };
  if (reach(0)) return 0;
  let lo = 0, hi = o.goal;
  for (let i = 0; i < 45; i++) { const mid = (lo + hi) / 2; if (reach(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

/* ================= desenho ================= */
const emptyLi = t => `<li class="empty">${t}</li>`;
function row(t) {
  const c = catOf(t.type, t.cat), inn = t.type === 'in';
  const st = inn ? (t.paid ? 'recebido' : 'a receber') : (t.paid ? 'pago' : 'a pagar');
  return `<li class="row" data-id="${esc(t.id)}"><span class="dot" style="background:${c[2]}"></span><div class="rt"><b>${esc(t.desc || c[1])}</b><small>${esc(c[1])} · ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}${t.virtual ? ' · fixa' : ''}${t.parc ? ' · ' + esc(t.parc) : ''}</small></div><div class="rv"><span class="num${inn ? ' pos' : ''}">${inn ? '+ ' : ''}${money(t.amount)}</span><button type="button" class="st ${t.paid ? 'ok' : 'no'}" data-pay="${esc(t.id)}">${st}</button></div></li>`;
}
function catBars(byCat, lim) {
  lim = lim || {};
  const keys = new Set([...Object.keys(byCat), ...Object.keys(lim).filter(k => lim[k] > 0)]);
  const arr = [...keys].map(k => ({k, v:byCat[k] || 0, l:lim[k] || 0})).sort((a, b) => b.v - a.v || b.l - a.l);
  const max = Math.max(1, ...arr.map(a => a.v)), tot = arr.reduce((s, a) => s + a.v, 0);
  return arr.map(a => {
    const c = catOf('out', a.k), over = a.l && a.v > a.l;
    const pct = a.l ? Math.min(100, a.v / a.l * 100) : a.v / max * 100;
    const col = a.l ? (over ? 'var(--red)' : a.v >= a.l * .8 ? 'var(--warn)' : c[2]) : c[2];
    const right = a.l ? ` <small>de ${money(a.l)}</small>` : (lim === S.cfg.limits ? '' : ` <small>${pctTxt(a.v, tot)}</small>`);
    return `<div class="cat"><div class="h"><span>${esc(c[1])}</span><span class="num">${money(a.v)}${right}</span></div><div class="bar"><i style="width:${pct.toFixed(1)}%;background:${col}"></i></div>${over ? `<div class="over">Passou ${money(a.v - a.l)} do limite</div>` : ''}</div>`;
  }).join('');
}

function render() {
  $('#broken').hidden = !broken;
  $('#mLabel').textContent = cap(mLong(month));
  $('#mSub').textContent = month === ym(today()) ? 'mês atual' : '';
  if (tab === 'inicio' || tab === 'extrato') { const T = totals(month); CUR = {}; for (const t of T.it) CUR[t.id] = t; tab === 'inicio' ? rInicio(T) : rExtrato(T); }
  else if (tab === 'fixas') rFixas();
  else if (tab === 'resumo') rResumo();
  else rBox();
}

function rInicio(T) {
  const td = today(), cm = ym(td);
  $('#hTotal').textContent = money(T.out); $('#hPaid').textContent = money(T.paid); $('#hTopay').textContent = money(T.topay);
  $('#hCount').textContent = T.it.filter(t => t.type !== 'in').length;
  $('#sIn').textContent = money(T.inn); $('#sSaved').textContent = money(T.saved);
  const r = $('#sRes'); r.textContent = money(T.res); r.className = 'num' + (T.res < 0 ? ' neg' : '');
  let lbl, val, sub = '';
  if (month < cm) { lbl = 'Saldo no fim do mês'; val = acctAt(month + '-' + pad(dim(month))); }
  else if (month === cm) { lbl = 'Saldo em conta hoje'; val = acctAt(td); sub = 'Previsão para o fim do mês: ' + money(forecastEnd(month)); }
  else { lbl = 'Saldo previsto no fim do mês'; val = forecastEnd(month); sub = 'Conta o que ainda falta pagar e receber'; }
  if (!S.cfg.startBal && !Object.values(S.tx).some(t => t.paid)) sub = 'Toque para informar quanto você tem hoje';
  $('#accLbl').textContent = lbl; const ab = $('#accBal'); ab.textContent = money(val); ab.className = 'num' + (val < 0 ? ' neg' : ''); $('#accSub').textContent = sub;
  $('#cats').innerHTML = catBars(T.byCat, S.cfg.limits) || '<div class="empty" style="padding:10px">Nenhum gasto neste mês ainda. Em “Limites” você define quanto quer gastar por categoria.</div>';
  const up = T.it.filter(t => t.type !== 'in' && !t.paid).sort((a, b) => a.date.localeCompare(b.date));
  $('#upWrap').hidden = !up.length; $('#up').innerHTML = up.map(row).join('');
  const rec = T.it.slice(0, 5);
  $('#recent').innerHTML = rec.length ? rec.map(row).join('') : emptyLi('Toque em “+ Novo gasto” ou nos atalhos acima para registrar o primeiro.');
  const b = boxAt(Date.now()), av = avgSpend(), res = av.v * S.cfg.resMonths;
  if (res > 0 && b.bal < res) { $('#miniLbl').textContent = 'Primeiro passo: reserva de emergência'; $('#miniBal').textContent = money(b.bal); $('#miniPct').textContent = pctTxt(b.bal, res) + ' de ' + money(res); }
  else { $('#miniLbl').textContent = 'Caixinha do milhão'; $('#miniBal').textContent = money(b.bal); $('#miniPct').textContent = pctTxt(b.bal, S.cfg.goal) + ' do caminho até ' + compact(S.cfg.goal); }
  $('#bkBanner').hidden = !(Object.keys(S.tx).length >= 10 && Date.now() - S.cfg.lastBackup > 30 * DAY);
}

function rExtrato(T) {
  for (const c of $$('#flt .chip')) c.setAttribute('aria-pressed', c.dataset.f === filter);
  let it = T.it;
  if (filter === 'apagar') it = it.filter(t => t.type !== 'in' && !t.paid);
  else if (filter === 'pagos') it = it.filter(t => t.type !== 'in' && t.paid);
  else if (filter === 'receitas') it = it.filter(t => t.type === 'in');
  if (q) { const s = norm(q); it = it.filter(t => norm((t.desc || '') + ' ' + catOf(t.type, t.cat)[1]).includes(s)); }
  const out = it.filter(t => t.type !== 'in').reduce((s, t) => s + t.amount, 0), inn = it.filter(t => t.type === 'in').reduce((s, t) => s + t.amount, 0);
  $('#lSum').textContent = it.length ? `${it.length} ${it.length === 1 ? 'lançamento' : 'lançamentos'} · ${money(out)} em despesas${inn ? ' · ' + money(inn) + ' em receitas' : ''}` : '';
  let h = '', last = '';
  for (const t of it) {
    if (t.date !== last) { if (last) h += '</ul>'; last = t.date; h += `<div class="dayh">${esc(cap(parseD(t.date).toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'})))}</div><ul class="list">`; }
    h += row(t);
  }
  if (last) h += '</ul>';
  $('#lList').innerHTML = h || `<ul class="list" style="margin-top:12px">${emptyLi('Nada por aqui neste mês.')}</ul>`;
}

function rFixas() {
  const cm = ym(today());
  const fx = Object.values(S.fixed).map(f => ({f, v:fixedAt(f, cm)})).sort((a, b) => (!!b.v - !!a.v) || ((a.v || a.f).day - (b.v || b.f).day));
  const act = fx.filter(x => x.v);
  $('#fOut').textContent = money(act.filter(x => x.v.type !== 'in').reduce((s, x) => s + x.v.amount, 0));
  $('#fIn').textContent = money(act.filter(x => x.v.type === 'in').reduce((s, x) => s + x.v.amount, 0));
  $('#fList').innerHTML = fx.length ? fx.map(({f, v}) => {
    const d = v || f, c = catOf(d.type, d.cat);
    const st = v ? `todo dia ${d.day}${f.end ? ' · até ' + mShort(f.end) : ''}` : f.start > cm ? 'começa em ' + mShort(f.start) : 'encerrada em ' + mShort(f.end || cm);
    return `<li class="row${v ? '' : ' off'}" data-fx="${esc(f.id)}"><span class="dot" style="background:${c[2]}"></span><div class="rt"><b>${esc(d.desc || c[1])}</b><small>${esc(c[1])} · ${st}</small></div><div class="rv"><span class="num${d.type === 'in' ? ' pos' : ''}">${money(d.amount)}</span></div></li>`;
  }).join('') : emptyLi('Cadastre aluguel, internet, assinaturas, bolsa, salário… Elas entram sozinhas em todo mês.');
  const groups = {};
  for (const t of Object.values(S.tx)) if (t.group) (groups[t.group] = groups[t.group] || []).push(t);
  const gs = Object.values(groups).map(g => { g.sort((a, b) => a.date.localeCompare(b.date)); return {g, left:g.filter(t => !t.paid)}; }).filter(x => x.left.length);
  $('#pWrap').hidden = !gs.length;
  $('#pList').innerHTML = gs.map(x => {
    const f = x.g[0], tot = +String(f.parc || '').split('/')[1] || x.g.length;
    return `<li class="row" data-grp="${esc(f.group)}"><span class="dot" style="background:${catOf('out', f.cat)[2]}"></span><div class="rt"><b>${esc(f.desc)}</b><small>${tot - x.left.length} de ${tot} pagas · até ${mShort(ym(x.g[x.g.length - 1].date))}</small></div><div class="rv"><span class="num">${money(x.left.reduce((s, t) => s + t.amount, 0))}</span><small class="hint" style="margin:0">faltam</small></div></li>`;
  }).join('');
}

function rResumo() {
  $('#yLabel').textContent = year;
  const cm = ym(today()), rows = [];
  for (let i = 1; i <= 12; i++) { const m = year + '-' + pad(i); rows.push({m, T:totals(m), fut:m > cm}); }
  const max = Math.max(1, ...rows.map(r => Math.max(r.T.out, r.T.inn)));
  const h = v => (v / max * 100).toFixed(1);
  $('#yBars').innerHTML = rows.map(r => `<button type="button" class="yb${r.fut ? ' fut' : ''}${r.m === cm ? ' cur' : ''}" data-month="${r.m}" aria-label="${cap(mLong(r.m))}: receitas ${money(r.T.inn)}, despesas ${money(r.T.out)}"><span class="bars"><i class="bi" style="height:${h(r.T.inn)}%"></i><i class="bo" style="height:${h(r.T.out)}%"></i></span><small>${MES[+r.m.slice(5) - 1].slice(0, 3)}</small></button>`).join('');
  const done = rows.filter(r => !r.fut);
  const sum = k => done.reduce((s, r) => s + r.T[k], 0);
  const inn = sum('inn'), out = sum('out'), saved = sum('saved'), res = inn - out - saved;
  $('#yTot').innerHTML = [['Receitas', inn, 'pos'], ['Despesas', out, ''], ['Guardado', saved, ''], ['Resultado', res, res < 0 ? 'neg' : '']].map(([l, v, c]) => `<div><small>${l}</small><b class="num ${c}">${money(v)}</b></div>`).join('');
  const used = done.filter(r => r.T.out > 0);
  $('#yAvg').textContent = used.length ? `Média de gasto: ${money(out / used.length)} por mês (${used.length} ${used.length === 1 ? 'mês' : 'meses'} com gastos). Toque num mês para abrir.` : (year > +cm.slice(0, 4) ? 'Ano que ainda não começou: as barras mostram só as contas fixas previstas.' : 'Nenhum gasto registrado neste ano.');
  const byCat = {};
  for (const r of done) for (const [k, v] of Object.entries(r.T.byCat)) byCat[k] = (byCat[k] || 0) + v;
  $('#yCats').innerHTML = catBars(byCat, {}) || '<div class="empty" style="padding:10px">Sem gastos para mostrar.</div>';
}

function rBox() {
  const now = Date.now(), b = boxAt(now), o = simOpts(), goal = o.goal, rm = Math.pow(1 + o.rate / 100, 1 / 12) - 1;
  $('#bBal').textContent = money(b.bal);
  $('#bEarn').textContent = b.contrib > 0 || b.bal > 0 ? `Você guardou ${money(b.contrib)} · ${b.earn >= 0 ? '+' : ''}${money(b.earn)} de rendimento` : 'Comece guardando qualquer valor.';
  $('#bMonth').textContent = b.bal > 0 ? `Rendendo cerca de ${money(b.bal * rm)} por mês` : `Simulação a ${pctNum(o.rate)}% ao ano`;
  $('#bBar').style.width = Math.min(100, b.bal / goal * 100) + '%';
  $('#bPct').textContent = pctTxt(b.bal, goal) + ' da meta'; $('#bLeft').textContent = 'faltam ' + money(Math.max(0, goal - b.bal));
  $('#goalLbl').textContent = compact(goal);
  // reserva de emergência
  const av = avgSpend(), res = av.v * S.cfg.resMonths;
  $('#resv').innerHTML = res > 0
    ? `<div class="cat"><div class="h"><span>${S.cfg.resMonths} meses de gastos</span><span class="num">${money(Math.min(b.bal, res))} <small>de ${money(res)}</small></span></div><div class="bar"><i style="width:${Math.min(100, b.bal / res * 100).toFixed(1)}%;background:${b.bal >= res ? 'var(--g)' : 'var(--warn)'}"></i></div></div><p class="hint" style="margin:10px 0 0">${b.bal >= res ? 'Reserva completa. Agora o que você guardar vai direto para a meta.' : `Faltam ${money(res - b.bal)}. Média de gasto: ${money(av.v)} por mês${av.n ? ` (últimos ${av.n} ${av.n === 1 ? 'mês' : 'meses'})` : ' (mês atual)'}. Junte isso antes de pensar no longo prazo: é o que te protege de imprevisto sem precisar de empréstimo.`}</p>`
    : '<p class="hint" style="margin:0">Registre seus gastos por um mês que eu calculo a reserva: o ideal é ter de 3 a 12 meses de gastos guardados antes de investir no longo prazo.</p>';
  for (const x of $$('#realSeg button')) x.setAttribute('aria-pressed', (x.dataset.real === '1') === o.real);
  const opts = [0, o.infl, 5, 10].filter((v, i, a) => a.indexOf(v) === i);
  $('#growChips').innerHTML = opts.map(v => `<button type="button" class="chip" data-grow="${v}" aria-pressed="${v === o.grow}">${v === 0 ? 'Não' : v === o.infl ? `Inflação (${pctNum(v)}%)` : pctNum(v) + '% ao ano'}</button>`).join('');
  const pr = $('#plan'), pi = $('#planIn');
  if (document.activeElement !== pr && document.activeElement !== pi) { pr.value = Math.min(10000, Math.round(S.cfg.plan / 100)); pi.value = String(Math.round(S.cfg.plan / 100)); }
  sim();
  $('#bNote').textContent = `Juros compostos de ${pctNum(o.rate)}% ao ano, contados dia a dia. Use o rendimento líquido, já sem imposto de renda (em “Ajustar meta”). Inflação considerada: ${pctNum(o.infl)}% ao ano. A caixinha é um registro: o dinheiro de verdade fica onde você investir, e “Ajustar ao saldo real” corrige a diferença.`;
  const mv = Object.values(S.box).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
  $('#hist').innerHTML = mv.length ? mv.map(m => {
    const p = m.amount >= 0, nm = m.note || (m.kind === 'adj' ? 'Ajuste ao saldo real' : p ? 'Guardado' : 'Resgate');
    return `<li class="row" data-box="${esc(m.id)}"><span class="dot" style="background:${m.kind === 'adj' ? '#8e8f8a' : p ? '#7ad88a' : '#ef6a62'}"></span><div class="rt"><b>${esc(nm)}</b><small>${fDate(m.date)}${m.kind === 'adj' ? ' · ajuste' : ''}</small></div><div class="rv"><span class="num ${p ? 'pos' : 'neg'}">${p ? '+ ' : '− '}${money(Math.abs(m.amount))}</span></div></li>`;
  }).join('') : emptyLi('Quando guardar dinheiro, toque em “Guardar”. A caixinha calcula o rendimento dia a dia.');
}

function sim() {
  const b = boxAt(Date.now()).bal, P = S.cfg.plan, o = simOpts(), goal = o.goal, now = ym(today());
  const pr = project(b, P, o); LAST = pr;
  const gl = esc(compact(goal)) + (o.real ? ' de hoje' : '');
  if (pr.n === 0) { $('#simRes').innerHTML = 'Você já chegou à meta. <em>Parabéns!</em>'; $('#simSub').textContent = ''; }
  else if (pr.n === null) { $('#simRes').innerHTML = `Com ${esc(money(P))} por mês, a meta passa de <em>100 anos</em>.`; $('#simSub').textContent = 'Aumente o valor mensal ou o aumento anual abaixo.'; }
  else {
    const e = pr.pts[pr.n];
    $('#simRes').innerHTML = `Guardando <em>${esc(money(P))}</em> por mês${o.grow ? ` (+${pctNum(o.grow)}% ao ano)` : ''}, você chega a ${gl} em <em>${esc(mLong(addM(now, pr.n)))}</em>.`;
    let s = `Daqui a ${dur(pr.n)}. Do total, ${money(e[2])} saem do seu bolso e ${money(e[1] - e[2])} vêm do rendimento${o.real ? ', em valores de hoje' : ''}.`;
    if (!o.real) s += ` Atenção: com inflação de ${pctNum(o.infl)}% ao ano, ${compact(goal)} em ${addM(now, pr.n).slice(0, 4)} vai comprar o que uns ${compact(goal / Math.pow(pr.dm, pr.n))} compram hoje.`;
    else if (o.grow < o.infl) s += ' Com o aporte fixo, ele perde valor com a inflação: escolha “Inflação” abaixo para manter o poder de compra.';
    $('#simSub').textContent = s;
  }
  const av = avgSpend(), resv = av.v * S.cfg.resMonths;
  const marks = (resv > 0 ? [['Reserva de emergência', resv]] : [['1% da meta', goal * .01]]).concat([[compact(goal * .1), goal * .1], [compact(goal * .5), goal * .5], [compact(goal), goal]]);
  $('#ms').innerHTML = marks.map(([lab, x]) => {
    let t; if (b >= x) t = 'alcançado'; else { const p = pr.pts.find(p => p[1] >= x); t = p ? mShort(addM(now, p[0])) : 'mais de 100 anos'; }
    return `<div class="${b >= x ? 'done' : ''}"><small>${esc(lab)}</small><b>${t}</b></div>`;
  }).join('');
  const Y0 = +now.slice(0, 4);
  $('#need').innerHTML = [5, 10, 15, 20, 30].map(Y => { const p = needFor(b, Y * 12, o); return `<tr><td>${Y} anos <span class="hint">(${Y0 + Y})</span></td><td>${p <= 0 ? 'só o rendimento' : money(p) + ' por mês'}</td></tr>`; }).join('') + (o.grow ? `<tr><td colspan="2" class="hint" style="text-align:left;font-weight:500">Valor do primeiro ano; depois sobe ${pctNum(o.grow)}% ao ano.</td></tr>` : '');
  draw();
}
function draw() {
  const s = $('#chart'), W = s.clientWidth, H = s.clientHeight;
  if (!W || !H || !LAST) return;
  const pts = LAST.n !== null ? LAST.pts.slice(0, Math.max(LAST.n, 1) + 1) : LAST.pts.slice(0, 481);
  const N = Math.max(12, pts[pts.length - 1][0]), goal = S.cfg.goal;
  const ymax = Math.max(goal, ...pts.map(p => p[1])) * 1.1;
  const L = 6, R = 6, T = 10, B = 24, x = i => L + (W - L - R) * i / N, y = v => T + (H - T - B) * (1 - v / ymax);
  const path = k => pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ',' + y(p[k]).toFixed(1)).join('');
  const lx = x(pts[pts.length - 1][0]).toFixed(1), y0 = y(0).toFixed(1);
  const pxYear = (W - L - R) / (N / 12), step = [1, 2, 5, 10, 20, 25, 50].find(s => s * pxYear >= 52) || 50, Y0 = new Date().getFullYear();
  let ticks = '';
  for (let k = step; k * 12 <= N; k += step) { const xi = x(k * 12); if (xi > W - 22) break; ticks += `<line x1="${xi.toFixed(1)}" x2="${xi.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="#252624"/><text x="${xi.toFixed(1)}" y="${H - 5}" text-anchor="middle">${Y0 + k}</text>`; }
  const gy = y(goal).toFixed(1);
  s.innerHTML = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ad88a" stop-opacity=".35"/><stop offset="1" stop-color="#7ad88a" stop-opacity="0"/></linearGradient></defs>${ticks}<line x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}" stroke="#333431"/><line x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}" stroke="#7ad88a" stroke-dasharray="4 5" opacity=".55"/><text x="${L + 2}" y="${(+gy - 7).toFixed(1)}" style="fill:#a9e8b3">${esc(compact(goal))}${S.cfg.real ? ' de hoje' : ''}</text><path d="${path(1)}L${lx},${y0}L${x(0).toFixed(1)},${y0}Z" fill="url(#ga)"/><path d="${path(2)}" fill="none" stroke="#8e8f8a" stroke-width="2" stroke-dasharray="5 5"/><path d="${path(1)}" fill="none" stroke="#7ad88a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
}
new ResizeObserver(() => draw()).observe($('#chart'));

/* ================= folhas ================= */
function openSheet(h, focus = true) {
  const b = $('#sheetBody'); b.onclick = null; b.innerHTML = h; $('#sheet').hidden = false;
  if (focus) setTimeout(() => { const f = $('#sheetBody .money'); if (f) f.focus(); }, 80);
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; $('#sheetBody').onclick = null; }
const err = (id, m) => { const e = $(id); if (e) e.textContent = m; else toast(m); };
const TYPEBOX = '<div class="seg" id="sType"><button type="button" data-v="out">Despesa</button><button type="button" data-v="in">Receita</button></div>';
const CATBOX = '<div class="fld"><span>Categoria</span><div class="cats" id="sCats"></div></div>';
function wireTC(st, after) {
  const sync = () => {
    for (const b of $('#sType').children) b.setAttribute('aria-pressed', b.dataset.v === st.type);
    const list = cats(st.type).filter(c => !c[3] || c[0] === st.cat);
    if (!list.some(c => c[0] === st.cat)) st.cat = (list[0] || cats(st.type)[0])[0];
    $('#sCats').innerHTML = list.map(c => `<button type="button" data-c="${esc(c[0])}" aria-pressed="${c[0] === st.cat}"><i style="background:${c[2]}"></i>${esc(c[1])}</button>`).join('');
    if (after) after();
  };
  $('#sType').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { st.type = b.dataset.v; sync(); } };
  $('#sCats').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { st.cat = b.dataset.c; sync(); } };
  sync();
}
function choose(title, opts, note = '') {
  openSheet(`<h3>${esc(title)}</h3>${note ? `<p class="hint" style="margin:-6px 2px 14px">${esc(note)}</p>` : ''}${opts.map((o, i) => `<button class="btn ${o[2] || 'ghost'} wide" type="button" data-o="${i}">${esc(o[0])}</button>`).join('')}<button class="btn ghost wide" style="border:0;background:none" type="button" data-o="x">Cancelar</button>`, false);
  $('#sheetBody').onclick = e => { const b = e.target.closest('[data-o]'); if (!b) return; $('#sheetBody').onclick = null; if (b.dataset.o === 'x') closeSheet(); else opts[+b.dataset.o][1](); };
}

/* ---- lançamento ---- */
function openTx(id, preset = {}) {
  const t = id ? (CUR[id] || S.tx[id]) : null, edit = t && !t.virtual;
  const st = {type:t ? t.type : (preset.type || 'out'), cat:t ? t.cat : (preset.cat || '')};
  openSheet(`<h3>${!t ? 'Novo lançamento' : t.virtual ? 'Conta fixa deste mês' : 'Editar lançamento'}</h3>${TYPEBOX}
  <label class="fld"><span>Valor (R$)</span><input class="inp money" id="tAmt" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
  <label class="fld"><span>Descrição</span><input class="inp" id="tDesc" placeholder="Ex.: iFood, parcela da TV" maxlength="60" autocomplete="off"></label>
  ${CATBOX}
  <div class="two2"><label class="fld"><span>Data</span><input class="inp" type="date" id="tDate"></label><label class="fld" id="nWrap"><span>Parcelas</span><input class="inp" id="tN" type="number" min="1" max="72" inputmode="numeric" value="1"></label></div>
  <p class="hint" id="nHint" hidden>O valor acima é o de cada parcela. As próximas entram como “a pagar” nos meses seguintes.</p>
  <label class="sw"><span id="paidLbl">Já pago</span><input type="checkbox" id="tPaid"></label>
  <label class="sw" id="repWrap"><span>Repetir todo mês (conta fixa)</span><input type="checkbox" id="tRep"></label>
  <p class="err" id="tErr"></p>
  <div class="acts">${edit ? '<button class="btn danger" id="tDel" type="button">Excluir</button>' : ''}${t && t.virtual ? '<button class="btn ghost" id="tSkip" type="button">Não teve este mês</button>' : ''}<button class="btn" id="tSave" type="button">Salvar</button></div>
  ${t && t.virtual ? '<button class="lnk" id="tFx" type="button" style="margin-top:6px">Editar a conta fixa</button>' : ''}`);
  $('#tAmt').value = t ? centsIn(t.amount) : ''; $('#tDesc').value = t ? (t.desc || '') : '';
  $('#tDate').value = t ? t.date : (month === ym(today()) ? today() : month + '-01');
  $('#tPaid').checked = t ? (t.virtual ? true : !!t.paid) : true;
  const sync = () => {
    $('#paidLbl').textContent = st.type === 'in' ? 'Já recebido' : 'Já pago';
    const showN = !t && st.type === 'out' && !$('#tRep').checked;
    $('#nWrap').hidden = !showN; $('#nHint').hidden = !(showN && +$('#tN').value > 1); $('#repWrap').hidden = !!t;
  };
  wireTC(st, sync); $('#tN').oninput = sync; $('#tRep').onchange = sync;
  $('#tSave').onclick = () => {
    const amt = toCents($('#tAmt').value);
    if (!(amt > 0)) return err('#tErr', 'Informe um valor maior que zero.');
    const date = DRE.test($('#tDate').value) ? $('#tDate').value : today(), desc = $('#tDesc').value.trim(), paid = $('#tPaid').checked, now = Date.now();
    const n = Math.max(1, Math.min(72, parseInt($('#tN').value, 10) || 1));
    const base = {type:st.type, amount:amt, desc, cat:st.cat, date, paid};
    if (edit && t.group && (amt !== t.amount || desc !== t.desc || st.cat !== t.cat)) {
      const later = Object.values(S.tx).filter(x => x.group === t.group && x.date > t.date);
      if (later.length) return choose('Mudar as próximas parcelas também?', [
        ['Só esta parcela', () => { put('tx', {...t, ...base}); closeSheet(); toast('Salvo'); }, ''],
        [`Esta e as próximas (${later.length + 1})`, () => { putMany('tx', [{...t, ...base}, ...later.map(x => ({...x, amount:amt, desc, cat:st.cat}))]); closeSheet(); toast('Parcelas atualizadas'); }]
      ]);
    }
    if (edit) put('tx', {...t, ...base});
    else if (t) put('tx', {id:uid(), ...base, fixedId:t.fixedId, created:now});
    else if ($('#tRep').checked) {
      const f = {id:uid(), type:st.type, amount:amt, desc, cat:st.cat, day:+date.slice(8, 10), start:ym(date), created:now};
      S.fixed[f.id] = f;
      if (paid) S.tx[f.id + 'p'] = {id:f.id + 'p', ...base, fixedId:f.id, created:now};
      commit();
    } else if (n > 1 && st.type === 'out') {
      const g = uid(), d0 = +date.slice(8, 10), arr = [];
      for (let i = 0; i < n; i++) { const m = addM(ym(date), i); arr.push({id:uid() + i, ...base, desc:desc || catOf('out', st.cat)[1], date:m + '-' + pad(Math.min(d0, dim(m))), paid:i === 0 ? paid : false, group:g, parc:(i + 1) + '/' + n, created:now + i}); }
      putMany('tx', arr);
    } else put('tx', {id:uid(), ...base, created:now});
    closeSheet();
    if (!t && ym(date) !== month) { month = ym(date); render(); }
    toast('Salvo');
  };
  if (edit) $('#tDel').onclick = () => {
    if (t.group) {
      const later = Object.values(S.tx).filter(x => x.group === t.group && x.date >= t.date);
      choose('Excluir parcela', [['Só esta parcela', () => delTx([t])], [`Esta e as próximas (${later.length})`, () => delTx(later), 'danger']]);
    } else delTx([t]);
  };
  if (t && t.virtual) {
    $('#tFx').onclick = () => openFixed(t.fixedId);
    $('#tSkip').onclick = () => { const s = {id:uid(), skip:true, fixedId:t.fixedId, date:t.date, amount:0, created:Date.now()}; put('tx', s); closeSheet(); toast('Pulada neste mês', () => delMany('tx', [s.id])); };
  }
}
function delTx(list) { delMany('tx', list.map(x => x.id)); closeSheet(); toast(list.length > 1 ? list.length + ' lançamentos excluídos' : 'Excluído', () => putMany('tx', list)); }
function togglePaid(id) {
  const t = CUR[id]; if (!t) return;
  if (t.virtual) put('tx', {id:uid(), type:t.type, amount:t.amount, desc:t.desc, cat:t.cat, date:t.date, paid:true, fixedId:t.fixedId, created:Date.now()});
  else put('tx', {...t, paid:!t.paid});
}

/* ---- conta fixa ---- */
function openFixed(id) {
  const f = id ? S.fixed[id] : null, cm = ym(today());
  const cur = f ? (fixedAt(f, cm) || fixedAt(f, f.start) || f) : null;
  const from = f ? (f.start > cm ? f.start : cm) : cm;
  const st = {type:cur ? cur.type : 'out', cat:cur ? cur.cat : 'contas'};
  const active = f && !(f.end && f.end < cm);
  openSheet(`<h3>${f ? 'Editar conta fixa' : 'Nova conta fixa'}</h3>${TYPEBOX}
  <label class="fld"><span>Valor por mês (R$)</span><input class="inp money" id="fAmt" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
  <label class="fld"><span>Nome</span><input class="inp" id="fDesc" placeholder="Ex.: Internet, Aluguel, Bolsa" maxlength="60" autocomplete="off"></label>
  ${CATBOX}
  <label class="fld"><span>Dia do vencimento</span><input class="inp" id="fDay" type="number" min="1" max="31" inputmode="numeric"></label>
  ${f ? `<p class="hint">As mudanças valem a partir de ${mLong(from)}. Os meses anteriores ficam como estavam.</p>` : ''}
  <p class="err" id="fErr"></p>
  <div class="acts">${f ? '<button class="btn danger" id="fDel" type="button">Excluir</button>' : ''}<button class="btn" id="fSave" type="button">Salvar</button></div>
  ${f ? `<button class="lnk" id="fEnd" type="button" style="margin-top:6px">${active ? (f.end ? `Encerra em ${mShort(f.end)} · mudar` : 'Encerrar esta conta') : 'Reativar a partir deste mês'}</button>` : ''}`);
  $('#fAmt').value = cur ? centsIn(cur.amount) : ''; $('#fDesc').value = cur ? (cur.desc || '') : ''; $('#fDay').value = cur ? cur.day : new Date().getDate();
  wireTC(st);
  $('#fSave').onclick = () => {
    const amt = toCents($('#fAmt').value);
    if (!(amt > 0)) return err('#fErr', 'Informe um valor maior que zero.');
    const v = {type:st.type, amount:amt, desc:$('#fDesc').value.trim(), cat:st.cat, day:day31($('#fDay').value)};
    if (!f) put('fixed', {id:uid(), ...v, start:cm, created:Date.now()});
    else {
      let hist = f.hist && f.hist.length ? f.hist.slice() : [{from:f.start, type:f.type, amount:f.amount, desc:f.desc, cat:f.cat, day:f.day}];
      hist = hist.filter(h => h.from < from); hist.push({from, ...v});
      put('fixed', {...f, ...v, hist});
    }
    closeSheet(); toast('Conta fixa salva');
  };
  if (!f) return;
  $('#fDel').onclick = () => choose('Excluir esta conta fixa?', [['Excluir de vez', () => { delMany('fixed', [f.id]); closeSheet(); toast('Conta fixa excluída', () => put('fixed', f)); }, 'danger']], 'Ela some de todos os meses. O que você já marcou como pago continua no histórico. Para parar de cobrar só daqui pra frente, use “Encerrar”.');
  $('#fEnd').onclick = () => {
    if (!active) {
      // os meses em que ficou encerrada continuam vazios: marca cada um como "não teve"
      const nf = {...f}, now = Date.now();
      for (let x = addM(f.end, 1); x < cm; x = addM(x, 1)) { const fx = fixedAt({...f, end:undefined}, x); if (fx) S.tx['sk' + f.id + x] = {id:'sk' + f.id + x, skip:true, fixedId:f.id, date:x + '-' + pad(Math.min(fx.day, dim(x))), amount:0, created:now}; }
      delete nf.end; put('fixed', nf); closeSheet(); toast('Conta reativada'); return;
    }
    choose('Encerrar conta fixa', [
      [`Depois de ${mLong(cm)}`, () => { put('fixed', {...f, end:cm}); closeSheet(); toast('Encerra depois deste mês'); }],
      ['Já neste mês', () => { put('fixed', {...f, end:addM(cm, -1)}); closeSheet(); toast('Conta encerrada'); }]
    ], 'Os meses anteriores continuam no histórico.');
  };
}

/* ---- caixinha ---- */
function openBox(sign) {
  const bal = boxAt(Date.now()).bal;
  openSheet(`<h3>${sign > 0 ? 'Guardar na caixinha' : 'Resgatar da caixinha'}</h3>
  <label class="fld"><span>Valor (R$)</span><input class="inp money" id="xAmt" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
  <div class="two2"><label class="fld"><span>Data</span><input class="inp" type="date" id="xDate"></label><label class="fld"><span>Nota (opcional)</span><input class="inp" id="xNote" maxlength="40" autocomplete="off"></label></div>
  <p class="hint">${sign < 0 ? `Disponível agora: ${money(bal)}. O valor volta para o saldo em conta.` : 'Sai do saldo em conta, conta como “Guardado” no mês e começa a render no dia seguinte.'}</p>
  <p class="err" id="xErr"></p><div class="acts"><button class="btn" id="xSave" type="button">${sign > 0 ? 'Guardar' : 'Resgatar'}</button></div>`);
  $('#xDate').value = today(); $('#xDate').max = today();
  $('#xSave').onclick = () => {
    const amt = toCents($('#xAmt').value);
    if (!(amt > 0)) return err('#xErr', 'Informe um valor maior que zero.');
    const dv = $('#xDate').value, date = DRE.test(dv) && dv <= today() ? dv : today();
    if (sign < 0 && amt > Math.round(bal)) return err('#xErr', 'Valor maior que o saldo da caixinha.');
    put('box', {id:uid(), amount:sign * amt, kind:sign > 0 ? 'dep' : 'wd', date, note:$('#xNote').value.trim(), created:Date.now()});
    closeSheet(); toast(sign > 0 ? 'Guardado na caixinha' : 'Resgate registrado');
  };
}
function openBoxAdj() {
  const bal = boxAt(Date.now()).bal;
  openSheet(`<h3>Ajustar ao saldo real</h3><p class="hint" style="margin-bottom:14px">Olhe no app do banco ou da corretora quanto tem hoje no investimento. A diferença entra como ajuste de rendimento, sem mexer no que você guardou.</p>
  <label class="fld"><span>Saldo real hoje (R$)</span><input class="inp money" id="aAmt" inputmode="decimal" autocomplete="off"></label>
  <p class="hint">Na caixinha agora: ${money(bal)}</p><p class="err" id="aErr"></p>
  <div class="acts"><button class="btn" id="aSave" type="button">Ajustar</button></div>`);
  $('#aAmt').value = centsIn(Math.round(bal));
  $('#aSave').onclick = () => {
    const v = toCents($('#aAmt').value);
    if (!(v >= 0)) return err('#aErr', 'Informe o saldo real (pode ser zero).');
    const diff = Math.round(v - bal);
    if (Math.abs(diff) < 1) { closeSheet(); return toast('Já está certinho'); }
    put('box', {id:uid(), amount:diff, kind:'adj', date:today(), note:'Ajuste ao saldo real', created:Date.now()});
    closeSheet(); toast('Caixinha ajustada');
  };
}
function openBoxMove(id) {
  const m = S.box[id]; if (!m) return;
  openSheet(`<h3>${m.kind === 'adj' ? 'Ajuste' : m.amount >= 0 ? 'Guardado' : 'Resgate'}</h3><p class="res num">${m.amount < 0 ? '− ' : ''}${money(Math.abs(m.amount))}</p><p class="hint">${fDate(m.date)}${m.note ? ' · ' + esc(m.note) : ''}</p><div class="acts"><button class="btn danger" id="mDel" type="button">Excluir</button><button class="btn ghost" id="mOk" type="button">Fechar</button></div>`, false);
  $('#mOk').onclick = closeSheet;
  $('#mDel').onclick = () => { delMany('box', [m.id]); closeSheet(); toast('Movimentação excluída', () => put('box', m)); };
}

/* ---- saldo, limites, metas, categorias ---- */
function openSaldo() {
  const now = acctAt(today());
  openSheet(`<h3>Saldo em conta</h3><p class="hint" style="margin-bottom:14px">Quanto você tem hoje, somando conta corrente, carteira e dinheiro (sem a caixinha). Daqui pra frente o app atualiza sozinho com o que você marca como pago e recebido.</p>
  <label class="fld"><span>Saldo hoje (R$)</span><input class="inp money" id="sAmt" inputmode="decimal" autocomplete="off"></label>
  <p class="hint">Use “-” na frente se estiver negativo.</p><p class="err" id="sErr"></p>
  <div class="acts"><button class="btn" id="sSave" type="button">Salvar</button></div>`);
  $('#sAmt').value = now < 0 ? '-' + centsIn(-now) : centsIn(now);
  $('#sSave').onclick = () => {
    const v = toCents($('#sAmt').value);
    if (!Number.isFinite(v)) return err('#sErr', 'Informe um valor.');
    S.cfg.startBal += v - acctAt(today()); commit(); closeSheet(); toast('Saldo atualizado');
  };
}
function openLimits() {
  const L = S.cfg.limits;
  openSheet(`<h3>Limites por categoria</h3><p class="hint" style="margin-bottom:14px">Quanto você quer gastar no máximo por mês. Deixe vazio para não ter limite.</p>
  ${cats('out').filter(c => !c[3]).map(c => `<label class="lim"><i style="background:${c[2]}"></i><span>${esc(c[1])}</span><input class="inp" inputmode="decimal" data-k="${esc(c[0])}" placeholder="sem limite" autocomplete="off"></label>`).join('')}
  <div class="acts"><button class="btn" id="limSave" type="button">Salvar limites</button></div>`, false);
  for (const i of $$('#sheetBody [data-k]')) i.value = centsIn(L[i.dataset.k]);
  $('#limSave').onclick = () => {
    const n = {};
    for (const [k, v] of Object.entries(L)) if (cats('out').some(c => c[0] === k && c[3])) n[k] = v;
    for (const i of $$('#sheetBody [data-k]')) { const c = toCents(i.value); if (c > 0) n[i.dataset.k] = c; }
    S.cfg.limits = n; commit(); closeSheet(); toast('Limites salvos');
  };
}
function openCfg() {
  const c = S.cfg; let rm = c.resMonths;
  openSheet(`<h3>Meta e rendimento</h3>
  <label class="fld"><span>Meta (R$)</span><input class="inp money" id="gAmt" inputmode="decimal" autocomplete="off"></label>
  <label class="fld"><span>Rendimento líquido (% ao ano, já sem imposto de renda)</span><input class="inp" id="gRate" inputmode="decimal" autocomplete="off"></label>
  <label class="fld"><span>Inflação esperada (% ao ano)</span><input class="inp" id="gInfl" inputmode="decimal" autocomplete="off"></label>
  <div class="fld"><span>Reserva de emergência</span><div class="chips" id="gRes">${[3, 6, 12].map(m => `<button type="button" class="chip" data-m="${m}">${m} meses</button>`).join('')}</div></div>
  <p class="err" id="gErr"></p><div class="acts"><button class="btn ghost" id="gReset" type="button">Padrão</button><button class="btn" id="gSave" type="button">Salvar</button></div>`, false);
  $('#gAmt').value = centsIn(c.goal); $('#gRate').value = pctNum(c.rate); $('#gInfl').value = pctNum(c.infl);
  const paint = () => { for (const b of $$('#gRes .chip')) b.setAttribute('aria-pressed', +b.dataset.m === rm); };
  paint();
  $('#gRes').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { rm = +b.dataset.m; paint(); } };
  $('#gReset').onclick = () => { $('#gAmt').value = '1000000,00'; $('#gRate').value = '10'; $('#gInfl').value = '4'; rm = 6; paint(); };
  $('#gSave').onclick = () => {
    const g = toCents($('#gAmt').value), r = toCents($('#gRate').value) / 100, i = toCents($('#gInfl').value) / 100;
    if (!(g >= 100000)) return err('#gErr', 'A meta precisa ser de pelo menos R$ 1.000.');
    if (!(r > 0 && r <= 50)) return err('#gErr', 'Use um rendimento entre 0,1% e 50% ao ano.');
    if (!(i >= 0 && i <= 30)) return err('#gErr', 'Use uma inflação entre 0% e 30% ao ano.');
    Object.assign(S.cfg, {goal:g, rate:r, infl:i, resMonths:rm});
    if (S.cfg.grow && ![0, 5, 10].includes(S.cfg.grow)) S.cfg.grow = i;
    commit(); closeSheet(); toast('Configuração salva');
  };
}
function openCats() {
  const draft = {out:cats('out').map(c => [...c]), in:cats('in').map(c => [...c])};
  let type = 'out', color = PALETTE[0];
  openSheet(`<h3>Categorias</h3><div class="seg" id="cType"><button type="button" data-v="out">Despesas</button><button type="button" data-v="in">Receitas</button></div>
  <div id="cList"></div>
  <div class="fld" style="margin-top:16px"><span>Nova categoria</span><input class="inp" id="cNew" maxlength="30" placeholder="Ex.: Academia, Pet, Faculdade" autocomplete="off"><div class="pal" id="cPal"></div><button class="btn ghost wide" id="cAdd" type="button">Adicionar</button></div>
  <p class="err" id="cErr"></p><div class="acts"><button class="btn" id="cSave" type="button">Salvar categorias</button></div>`, false);
  const paint = () => {
    for (const b of $('#cType').children) b.setAttribute('aria-pressed', b.dataset.v === type);
    $('#cList').innerHTML = draft[type].map((c, i) => `<div class="crow${c[3] ? ' hid' : ''}"><i style="background:${c[2]}"></i><input class="inp" data-i="${i}" value="${esc(c[1])}" maxlength="30" aria-label="Nome da categoria"><button type="button" data-h="${i}">${c[3] ? 'Mostrar' : 'Ocultar'}</button></div>`).join('');
    $('#cPal').innerHTML = PALETTE.map(p => `<button type="button" data-p="${p}" style="background:${p}" aria-label="Cor" aria-pressed="${p === color}"></button>`).join('');
  };
  paint();
  $('#cType').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { type = b.dataset.v; paint(); } };
  $('#cList').oninput = e => { const i = e.target.dataset.i; if (i !== undefined) draft[type][+i][1] = e.target.value; };
  $('#cList').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; const c = draft[type][+b.dataset.h]; if (!c[3] && draft[type].filter(x => !x[3]).length <= 1) return err('#cErr', 'Deixe pelo menos uma categoria visível.'); c[3] = !c[3]; paint(); };
  $('#cPal').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { color = b.dataset.p; paint(); } };
  $('#cAdd').onclick = () => { const n = $('#cNew').value.trim(); if (!n) return err('#cErr', 'Escreva o nome da categoria.'); draft[type].push(['c_' + uid(), n.slice(0, 30), color, false]); $('#cNew').value = ''; err('#cErr', ''); paint(); };
  $('#cSave').onclick = () => {
    for (const t of ['out', 'in']) for (const c of draft[t]) { c[1] = c[1].trim().slice(0, 30); if (!c[1]) return err('#cErr', 'Toda categoria precisa de um nome.'); }
    S.cfg.cats = draft; commit(); closeSheet(); toast('Categorias salvas');
  };
}

/* ---- backup ---- */
const backupJson = () => JSON.stringify({app:'meumilhao', v:2, exported:new Date().toISOString(), tx:S.tx, fixed:S.fixed, box:S.box, cfg:S.cfg});
function markBackup() { S.cfg.lastBackup = Date.now(); commit(); }
function openBackup() {
  const file = NAT && typeof NAT.exportFile === 'function';
  const last = S.cfg.lastBackup ? fDate(new Date(S.cfg.lastBackup).toISOString().slice(0, 10)) : 'nunca';
  openSheet(`<h3>Backup</h3><p class="hint" style="margin-bottom:14px">Último backup: ${last}. Desinstalar o app apaga os dados, então guarde uma cópia no Drive, no e-mail ou no WhatsApp.</p>
  ${file ? '<button class="btn wide" id="bkFile" type="button">Salvar arquivo de backup</button><button class="btn ghost wide" id="bkShare" type="button">Enviar por WhatsApp, e-mail…</button><button class="btn ghost wide" id="bkOpen" type="button">Restaurar de um arquivo</button>' : '<button class="btn wide" id="bkCopy" type="button">Copiar backup</button>'}
  <details class="paste"><summary>Colar um backup em texto</summary><textarea class="bk" id="bkIn" placeholder="Cole aqui o texto do backup" spellcheck="false"></textarea><button class="btn ghost wide" id="bkImp" type="button">Restaurar deste texto</button></details>
  <p class="err" id="bkErr"></p>`, false);
  if (file) {
    $('#bkFile').onclick = () => { try { NAT.exportFile(backupJson(), 'meu-milhao-backup-' + today() + '.json'); } catch (e) { err('#bkErr', 'Não consegui abrir o seletor de arquivos.'); } };
    $('#bkShare').onclick = () => { try { NAT.share(backupJson()); markBackup(); } catch (e) {} };
    $('#bkOpen').onclick = () => { try { NAT.importFile(); } catch (e) { err('#bkErr', 'Não consegui abrir o seletor de arquivos.'); } };
  } else $('#bkCopy').onclick = async () => {
    const j = backupJson();
    try { await navigator.clipboard.writeText(j); markBackup(); toast('Backup copiado'); }
    catch (e) { $('#bkIn').value = j; $('#bkIn').closest('details').open = true; err('#bkErr', 'Copie o texto do campo acima manualmente.'); }
  };
  $('#bkImp').onclick = () => restoreFrom($('#bkIn').value);
}
window.onBackupSaved = ok => { if (ok) { markBackup(); closeSheet(); toast('Backup salvo'); } else toast('O backup não foi salvo'); };
window.onBackupFile = txt => { if (txt == null) return toast('Não consegui ler o arquivo'); restoreFrom(txt); };
function restoreFrom(txt) {
  let d; try { d = JSON.parse(String(txt).trim()); } catch (e) { return err('#bkErr', 'Isso não é um backup válido.'); }
  if (!d || d.app !== 'meumilhao') return err('#bkErr', 'Isso não é um backup do Meu Milhão.');
  const n = Object.keys(d.tx || {}).length, when = typeof d.exported === 'string' && DRE.test(d.exported.slice(0, 10)) ? fDate(d.exported.slice(0, 10)) : 'data desconhecida';
  choose('Restaurar este backup?', [[`Substituir tudo (${n} lançamentos)`, () => { applyData(d); broken = false; commit(); closeSheet(); toast('Backup restaurado'); }, 'danger']], `Backup de ${when}. Os dados atuais deste aparelho serão trocados pelos do backup.`);
}

/* ---- menu ---- */
const MENU = [['saldo', 'Saldo em conta', 'Informe quanto você tem hoje', openSaldo], ['cats', 'Categorias', 'Criar, renomear e ocultar', openCats], ['limits', 'Limites por categoria', 'Quanto gastar no máximo por mês', openLimits], ['cfg', 'Meta e rendimento', 'Meta, rendimento, inflação e reserva', openCfg], ['backup', 'Backup', 'Salvar ou restaurar seus dados', openBackup]];
function openMenu() {
  openSheet(`<h3>Menu</h3><div class="menu">${MENU.map(m => `<button type="button" data-m="${m[0]}"><b>${m[1]}</b><small>${m[2]}</small></button>`).join('')}</div>`, false);
  $('#sheetBody').onclick = e => { const b = e.target.closest('[data-m]'); if (b) MENU.find(m => m[0] === b.dataset.m)[3](); };
}
const ACT = {saldo:openSaldo, backup:openBackup, limits:openLimits, cfg:openCfg, boxadj:openBoxAdj};

/* ---- toast ---- */
let tT;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Desfazer</button>' : ''}`;
  el.hidden = false;
  if (undo) el.querySelector('button').onclick = () => { undo(); el.hidden = true; };
  clearTimeout(tT); tT = setTimeout(() => { el.hidden = true; }, undo ? 5000 : 1800);
}

/* ================= navegação ================= */
const TABS = ['inicio', 'extrato', 'fixas', 'resumo', 'caixinha'];
const CTA = {inicio:'+ Novo gasto', extrato:'+ Novo lançamento', fixas:'+ Nova conta fixa', caixinha:'+ Guardar dinheiro'};
function go() {
  const h = location.hash.slice(1), prev = tab;
  tab = TABS.includes(h) ? h : 'inicio';
  for (const v of $$('.view')) v.hidden = v.id !== 'v-' + tab;
  for (const a of $$('.tabs a')) a.dataset.t === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  $('#monthbar').hidden = !(tab === 'inicio' || tab === 'extrato');
  $('#cta').hidden = !CTA[tab]; $('#ctaBtn').textContent = CTA[tab] || '';
  render();
  if (tab === 'caixinha') requestAnimationFrame(draw);
  if (prev !== tab) window.scrollTo(0, 0);
}
window.appBack = () => {
  if (!$('#sheet').hidden) { closeSheet(); return true; }
  if (tab !== 'inicio') { location.hash = 'inicio'; return true; }
  return false;
};
window.addEventListener('hashchange', go);
$('#quick').innerHTML = QUICK.map(([c, l, t]) => `<button type="button" data-quick="${c}" data-qt="${t}">${l}</button>`).join('');
$('#prevM').onclick = () => { month = addM(month, -1); render(); };
$('#nextM').onclick = () => { month = addM(month, 1); render(); };
$('#prevY').onclick = () => { year--; render(); };
$('#nextY').onclick = () => { year++; render(); };
$('#ctaBtn').onclick = () => tab === 'fixas' ? openFixed() : tab === 'caixinha' ? openBox(1) : openTx();
$('#menuBtn').onclick = openMenu;
$('#bIn').onclick = () => openBox(1); $('#bOut').onclick = () => openBox(-1);
$('#q').addEventListener('input', e => { q = e.target.value.trim(); render(); });
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
$('#realSeg').onclick = e => { const b = e.target.closest('[data-real]'); if (b) { S.cfg.real = b.dataset.real === '1'; commit(); } };
$('#growChips').onclick = e => { const b = e.target.closest('[data-grow]'); if (b) { S.cfg.grow = +b.dataset.grow; commit(); } };
$('main').addEventListener('click', e => {
  const g = s => e.target.closest(s); let el;
  if ((el = g('[data-pay]'))) return togglePaid(el.dataset.pay);
  if ((el = g('[data-quick]'))) return openTx(null, {type:el.dataset.qt, cat:el.dataset.quick});
  if ((el = g('[data-act]'))) return ACT[el.dataset.act] && ACT[el.dataset.act]();
  if ((el = g('[data-go]'))) { location.hash = el.dataset.go; return; }
  if ((el = g('[data-f]'))) { filter = el.dataset.f; return render(); }
  if ((el = g('[data-month]'))) { month = el.dataset.month; location.hash = 'inicio'; return; }
  if ((el = g('[data-id]'))) return openTx(el.dataset.id);
  if ((el = g('[data-fx]'))) return openFixed(el.dataset.fx);
  if ((el = g('[data-box]'))) return openBoxMove(el.dataset.box);
  if ((el = g('[data-grp]'))) {
    const nx = Object.values(S.tx).filter(t => t.group === el.dataset.grp && !t.paid).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (nx) { month = ym(nx.date); filter = 'todos'; location.hash = 'extrato'; }
  }
});
const pr = $('#plan'), pi = $('#planIn');
pr.addEventListener('input', () => { S.cfg.plan = +pr.value * 100; pi.value = pr.value; sim(); });
pr.addEventListener('change', () => commit());
pi.addEventListener('change', () => { const c = toCents(pi.value); if (c >= 0) { S.cfg.plan = c; pr.value = Math.min(10000, Math.round(c / 100)); commit(); } });

// o dia vira com o app aberto: atualiza "hoje", rendimento e saldo
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { if (month === ym(lastDay)) month = ym(today()); lastDay = today(); render(); } });

load();
go();
}
