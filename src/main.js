// 全球市场传导地球 —— 主程序
import { Globe } from './globe/globe.js';
import { NodeLayer } from './globe/nodes.js';
import { ArcLayer } from './globe/arcs.js';
import { MARKETS, SOURCES, RATE_LINK } from './data/markets.js';
import { CHANNELS, CHANNEL_ORDER, ARCHETYPES, DRIVERS } from './data/channels.js';
import { computeResult, revealAt, impulses, waveAngleAt, EVENT_TYPES, SECONDARY } from './model/engine.js';
import { parseInput, SUGGESTIONS, fmtMag } from './model/parser.js';
import { PRESETS, PRESET_GROUPS } from './model/presets.js';

const $ = s => document.querySelector(s);
function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

const fmtPct = (v, d = 2) => (v > 0.0005 ? '+' : v < -0.0005 ? '-' : '') + Math.abs(v).toFixed(d) + '%';
const fmtPP = (v, d = 2) => (v > 0.0005 ? '+' : v < -0.0005 ? '-' : '') + Math.abs(v).toFixed(d) + ' pp';
const fmtNum = (v, d = 2) => (v > 0.0005 ? '+' : v < -0.0005 ? '-' : '') + Math.abs(v).toFixed(d);
const dirCls = v => (v > 0.005 ? 'up' : v < -0.005 ? 'down' : 'flat');
const FONT = '"PingFang SC","Hiragino Sans GB","Noto Sans SC","Microsoft YaHei",sans-serif';

const state = {
  pending: null,      // { ev, meta }
  result: null,
  prev: null,         // { result, label }
  t: 0,
  playing: false,
  strength: 1,
  speed: 1,
  sel: { marketId: null, sectorIdx: null, stockIdx: null },
  hoverId: null,
  hoverFromList: false,
  activePresetId: null,
  sortBy: 'arr',
  compare: false,
  isolate: null
};

let globe, nodeLayer, arcLayer;
let reveal = null;
let dyn = [];
let currentGroup = 'detail';
let listRows = new Map();
let labelEls = new Map();
let srcLabel = null;
let lastUiFlush = 0;
let lastFrame = performance.now();

// ───────────────────────── 动态绑定（按帧刷新，值不变则不写 DOM） ─────────────────────────
function bindText(el, baseCls, getText, getCls) {
  dyn.push({ grp: currentGroup, el, baseCls, getText, getCls, lastT: null, lastC: null });
}
function bindBar(el, getFrac, getSign) {
  dyn.push({ grp: currentGroup, bar: true, el, getFrac, getSign, last: null });
}
function bindStyle(el, prop, getValue) {
  dyn.push({ grp: currentGroup, style: true, el, prop, getValue, last: null });
}
function dropGroup(g) {
  dyn = dyn.filter(d => d.grp !== g);
}
function flushDyn() {
  for (const d of dyn) {
    if (d.bar) {
      const f = Math.min(1, Math.abs(d.getFrac()));
      const s = d.getSign();
      const w = (f * 50).toFixed(1) + '%';
      const key = w + s;
      if (key !== d.last) { d.el.style.width = w; d.el.className = s; d.last = key; }
    } else if (d.style) {
      const v = d.getValue();
      if (v !== d.last) { d.el.style[d.prop] = v; d.last = v; }
    } else {
      const t = d.getText();
      if (t !== d.lastT) { d.el.textContent = t; d.lastT = t; }
      if (d.getCls) {
        const c = d.getCls();
        if (c !== d.lastC) { d.el.className = (d.baseCls ? d.baseCls + ' ' : '') + c; d.lastC = c; }
      }
    }
  }
}

// ───────────────────────── 初始化 ─────────────────────────
function init() {
  globe = new Globe($('#globe'));
  nodeLayer = new NodeLayer(globe, MARKETS);
  arcLayer = new ArcLayer(globe);

  buildPresets();
  buildLegend();
  buildSuggestions();
  buildMarketList();
  buildLabels();
  renderDetail();
  bindEvents();
  buildModal();

  globe.onResize = (w, hh) => arcLayer.resize(w, hh);
  window.addEventListener('resize', () => globe.resize());
  requestAnimationFrame(frame);
  // 调试与自检用
  window.__app = { globe, nodeLayer, arcLayer, state };

  // URL hash 复现情景
  const fromHash = readHash();
  if (fromHash) {
    state.strength = fromHash.strength;
    $('#strength').value = state.strength;
    $('#strength-val').textContent = '×' + state.strength.toFixed(2);
    prepareEvent(fromHash.ev, { kind: 'preset', title: '来自链接的情景' });
    runScenario();
  }
}

function buildPresets() {
  const box = $('#presets');
  box.innerHTML = '';
  for (const g of PRESET_GROUPS) {
    const grp = h('div', 'preset-group');
    grp.appendChild(h('div', 'pg-name', g.name));
    grp.appendChild(h('div', 'pg-desc', g.desc));
    for (const p of PRESETS.filter(x => x.group === g.id)) {
      const el = h('div', 'preset');
      el.dataset.id = p.id;
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.innerHTML = `<div class="preset-title">${p.title}</div><div class="preset-desc">${p.desc}</div>`;
      const act = () => {
        state.activePresetId = p.id;
        $('#nl-input').value = p.text;
        prepareEvent(p.ev, { kind: 'preset', text: p.text, title: p.title });
        runScenario();
      };
      el.addEventListener('click', act);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      grp.appendChild(el);
    }
    box.appendChild(grp);
  }
}

function buildLegend() {
  const box = $('#legend');
  box.innerHTML = '';
  for (const c of CHANNEL_ORDER) {
    const row = h('div', 'lg-row');
    row.dataset.ch = c;
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.innerHTML = `<span class="lg-line" style="background:${CHANNELS[c].color}"></span><span>${CHANNELS[c].name}</span>`;
    const act = () => toggleIsolate(c);
    row.addEventListener('click', act);
    row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    box.appendChild(row);
  }
  const statics = [
    `<span class="lg-dot" style="background:#E86A5C"></span>上涨（模拟）`,
    `<span class="lg-dot" style="background:#5CBF6B"></span>下跌（模拟）`,
    `<span class="lg-dot" style="background:#F0E2BE"></span>事件源`,
    `<span class="lg-line" style="background:linear-gradient(90deg,rgba(127,168,220,.2),rgba(127,168,220,.9))"></span>线越粗越亮 = 贡献越大`,
    `<span class="lg-line" style="background:rgba(127,168,220,.35);height:1px"></span>贴地轨迹 = 大圆路径`
  ];
  for (const s of statics) box.appendChild(h('div', 'lg-row static', s));
}

function toggleIsolate(ch) {
  state.isolate = state.isolate === ch ? null : ch;
  document.querySelectorAll('#legend .lg-row[data-ch]').forEach(r => {
    r.classList.toggle('on', r.dataset.ch === state.isolate);
    r.classList.toggle('dim', !!state.isolate && r.dataset.ch !== state.isolate);
  });
  updateHighlight();
}

function buildSuggestions() {
  const box = $('#suggestions');
  box.innerHTML = '';
  for (const s of SUGGESTIONS) {
    const c = h('span', 'chip', s);
    c.addEventListener('click', () => {
      $('#nl-input').value = s;
      doParse();
    });
    box.appendChild(c);
  }
}

// ───────────────────────── 事件识别 → 展示 → 运行 ─────────────────────────
function doParse() {
  const text = $('#nl-input').value;
  const p = parseInput(text);
  if (!p.ok) {
    state.pending = null;
    $('#btn-run').disabled = true;
    const card = $('#parse-card');
    card.classList.remove('hidden');
    card.innerHTML = `<div class="pc-err">${p.error}<div class="pc-sug">可尝试：${p.suggestions.map(s => `<span class="chip" data-s="${s}">${s}</span>`).join(' ')}</div></div>`;
    card.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => {
      $('#nl-input').value = c.dataset.s; doParse();
    }));
    return;
  }
  state.activePresetId = null;
  const ev = { type: p.type, dir: p.dir, magnitude: p.magnitude, source: p.source, regions: p.regions };
  prepareEvent(ev, { kind: 'nl', parsed: p, text });
}

function prepareEvent(ev, meta) {
  state.pending = { ev, meta };
  $('#btn-run').disabled = false;
  renderParseCard();
  document.querySelectorAll('.preset').forEach(el => el.classList.toggle('active', el.dataset.id === state.activePresetId));
}

function eventLabel(ev) {
  const t = EVENT_TYPES[ev.type];
  const dirText = ev.type === 'rate' ? (ev.dir < 0 ? '下行' : '上行') : (ev.dir < 0 ? '下降' : '上升');
  const magText = ev.type === 'rate' ? fmtMag('rate', ev.magnitude) : `${ev.magnitude}${t.unit}`;
  return `${t.varName}${dirText} ${magText}`;
}

function renderParseCard() {
  const card = $('#parse-card');
  if (!state.pending) { card.classList.add('hidden'); return; }
  const { ev, meta } = state.pending;
  const t = EVENT_TYPES[ev.type];
  const src = SOURCES[ev.source];
  const I = impulses(ev, state.strength);
  const p = meta.parsed;
  const dirText = ev.type === 'rate' ? (ev.dir < 0 ? '下行' : '上行') : (ev.dir < 0 ? '下降' : '上升');
  const magText = ev.type === 'rate' ? fmtMag('rate', ev.magnitude) : `${ev.magnitude}${t.unit}`;
  const defTag = on => (on ? '<span class="tag-def">默认</span>' : '');

  const chans = CHANNEL_ORDER.filter(c => Math.abs(I[c]) > 0.001);
  const sec = (SECONDARY[ev.type] || []).map(s => s.why).join('、');
  const regions = ev.regions && ev.regions.length ? ev.regions.join('、') : '全球';
  const ruleText = p ? `命中规则：${p.matched.join('、')}` : `预设情景：${meta.title || meta.text}`;
  const confText = p ? `识别置信度 ${p.confidenceLabel}` : '预设参数';
  const convNote = p && !p.magnitudeAssumed && p.magnitudeText.includes('折算') ? p.magnitudeText : '';

  const chain = `<div class="chain">
      <span class="cn">${t.varName}${dirText} ${magText}</span>
      ${chans.map(c => `<span class="arrow">→</span><span class="cc" style="--c:${CHANNELS[c].color}"><i></i>${CHANNELS[c].name} <b>${fmtNum(I[c])}</b></span>`).join('')}
    </div>
    <div class="chain-line">传导链条：${t.chain}${sec ? '；次生：' + sec : ''}</div>`;

  card.classList.remove('hidden');
  card.innerHTML = `
    <div class="pc-top">
      <span class="pc-tag">${meta.kind === 'nl' ? '识别结果 · 确认后运行' : '预设情景 · 已运行'}</span>
      <span class="pc-conf">${confText}</span>
    </div>
    <div class="pc-grid">
      <div class="pc-item"><div class="pc-k">事件</div><div class="pc-v">${t.name}</div></div>
      <div class="pc-item"><div class="pc-k">方向</div><div class="pc-v ${ev.dir > 0 ? 'up' : 'down'}">${t.varName}${dirText}${defTag(p && p.dirAssumed)}</div></div>
      <div class="pc-item"><div class="pc-k">幅度</div><div class="pc-v">${magText}${defTag(p && p.magnitudeAssumed)}</div>${convNote ? `<div class="pc-note">${convNote}</div>` : ''}</div>
      <div class="pc-item"><div class="pc-k">事件源</div><div class="pc-v">${src.name} · ${src.place}${defTag(p && !p.sourceWords.length)}</div></div>
    </div>
    ${chain}
    <div class="pc-sub">
      <span>${ruleText}</span>
      <span>涉及地区：<b>${regions}</b></span>
      <span>冲击强度：<b>×${state.strength.toFixed(2)}</b></span>
    </div>`;
}

function runScenario() {
  if (!state.pending) return;
  const ev = state.pending.ev;
  if (state.result) {
    state.prev = { result: state.result, label: state.lastLabel || '' };
  }
  state.lastLabel = eventLabel(ev);
  state.result = computeResult(ev, state.strength);
  state.t = 0;
  state.playing = true;
  state.sel = { marketId: null, sectorIdx: null, stockIdx: null };
  arcLayer.build(state.result);
  nodeLayer.setResult(state.result);
  globe.setAmbient(CHANNELS[state.result.type.primary].color, 0.11);
  updateHighlight();
  buildMarketList();
  buildTicks();
  renderDetail();
  $('#hint').classList.add('gone');
  const s = state.result.source;
  globe.focusOn(s.lat, s.lon);
  if (srcLabel) srcLabel.textContent = `事件源 · ${s.name}（${s.place}）`;
  writeHash();
}

// ───────────────────────── 市场列表 ─────────────────────────
function buildMarketList(animate = true) {
  const box = $('#market-list');
  box.innerHTML = '';
  listRows = new Map();
  dropGroup('list');
  currentGroup = 'list';
  const res = state.result;
  const list = res ? [...res.markets] : MARKETS.map(m => ({ id: m.id, ref: m }));
  if (res) {
    list.sort(state.sortBy === 'abs'
      ? (a, b) => Math.abs(b.delta) - Math.abs(a.delta)
      : (a, b) => a.arrival - b.arrival);
  }
  $('#list-meta').textContent = res
    ? (state.sortBy === 'abs' ? '按变化幅度' : '按到达顺序') + ` · ${list.length} 个市场`
    : `${list.length} 个金融中心`;
  const showPrev = state.compare && state.prev;

  let rowIdx = 0;
  for (const m of list) {
    const row = h('div', animate ? 'mrow' : 'mrow no-anim');
    row.dataset.id = m.id;
    row.style.setProperty('--i', Math.min(rowIdx++, 14));
    row.tabIndex = 0;
    row.setAttribute('role', 'listitem');
    row.innerHTML = `<span class="dot"></span>
      <div class="m-main">
        <div class="m-city">${m.ref.city}<span>${m.ref.index.name}</span><i class="far-tag">背面</i></div>
        <div class="mbar"><i></i></div>
      </div>
      <div class="m-val-wrap"><div class="m-val">—</div>${showPrev ? '<div class="m-val2"></div>' : ''}</div>`;
    const act = () => selectMarket(m.id, true);
    row.addEventListener('click', act);
    row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    row.addEventListener('mouseenter', () => { state.hoverId = m.id; state.hoverFromList = true; });
    row.addEventListener('mouseleave', () => { if (state.hoverId === m.id) state.hoverId = null; });
    box.appendChild(row);

    const valEl = row.querySelector('.m-val');
    const val2El = row.querySelector('.m-val2');
    const barEl = row.querySelector('.mbar i');
    const dotEl = row.querySelector('.dot');
    const getM = () => state.result && state.result.markets.find(x => x.id === m.id);
    const getRv = () => (reveal && reveal.get(m.id) ? reveal.get(m.id).market : 0);
    bindText(valEl, 'm-val', () => {
      const mm = getM();
      if (!mm || getRv() < 0.01) return '—';
      return fmtPct(mm.delta * getRv());
    }, () => { const mm = getM(); return mm && getRv() >= 0.01 ? dirCls(mm.delta * getRv()) : 'flat'; });
    if (val2El) {
      bindText(val2El, 'm-val2', () => {
        const pm = state.prev && state.prev.result.markets.find(x => x.id === m.id);
        return pm ? '上次 ' + fmtPct(pm.delta) : '';
      }, () => {
        const pm = state.prev && state.prev.result.markets.find(x => x.id === m.id);
        return pm ? dirCls(pm.delta) : 'flat';
      });
    }
    bindBar(barEl, () => { const mm = getM(); return mm ? (mm.delta / state.result.maxAbs) * getRv() : 0; },
      () => { const mm = getM(); return mm && mm.delta < 0 ? 'down' : 'up'; });
    bindStyle(dotEl, 'background', () => {
      const n = nodeLayer.nodes.get(m.id);
      return '#' + n.color.getHexString();
    });
    listRows.set(m.id, row);
  }
}

function buildTicks() {
  const box = $('#ticks');
  box.innerHTML = '';
  const res = state.result;
  if (!res) return;
  for (const m of res.markets) {
    const tick = h('span', 'tick');
    tick.style.left = (m.arrival / res.duration * 100).toFixed(2) + '%';
    const top = [...m.arcs].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0];
    tick.style.background = top ? CHANNELS[top.channel].color : '#8FA6C6';
    tick.title = `${m.ref.city} · ${m.arrival.toFixed(1)}s 到达 · 点击跳到该时刻`;
    tick.addEventListener('click', () => {
      state.playing = false;
      state.t = Math.min(res.duration, m.arrival + 0.05);
    });
    box.appendChild(tick);
  }
}

// ───────────────────────── 下钻详情 ─────────────────────────
function selectMarket(id, focus) {
  state.sel = { marketId: id, sectorIdx: null, stockIdx: null };
  detailScrollTop();
  if (focus) {
    const m = MARKETS.find(x => x.id === id);
    globe.focusOn(m.lat, m.lon);
  }
  renderDetail();
  updateHighlight();
}

function selectSector(i) {
  state.sel.sectorIdx = i;
  state.sel.stockIdx = null;
  detailScrollTop();
  renderDetail();
  updateHighlight();
}

function selectStock(i) {
  state.sel.stockIdx = i;
  detailScrollTop();
  renderDetail();
  updateHighlight();
}

function clearSelection() {
  state.sel = { marketId: null, sectorIdx: null, stockIdx: null };
  renderDetail();
  updateHighlight();
}

function detailScrollTop() {
  const el = $('#detail');
  if (el) el.scrollTop = 0;
}

function updateHighlight() {
  const res = state.result;
  if (!res) { arcLayer.setHighlight(null); return; }
  if (state.isolate) {
    const keys = new Set(res.arcs.filter(a => a.channel === state.isolate).map(a => `${a.marketId}|${a.channel}`));
    arcLayer.setHighlight(keys.size ? keys : null);
    return;
  }
  if (!state.sel.marketId) { arcLayer.setHighlight(null); return; }
  const m = res.markets.find(x => x.id === state.sel.marketId);
  const keys = new Set();
  if (state.sel.stockIdx != null) {
    const st = m.sectors[state.sel.sectorIdx].stocks[state.sel.stockIdx];
    topChannels(st.toIndexByChannel, 2).forEach(c => keys.add(`${m.id}|${c}`));
  } else if (state.sel.sectorIdx != null) {
    const s = m.sectors[state.sel.sectorIdx];
    topChannels(s.toIndexByChannel, 2).forEach(c => keys.add(`${m.id}|${c}`));
  } else {
    m.arcs.forEach(a => keys.add(`${m.id}|${a.channel}`));
  }
  arcLayer.setHighlight(keys.size ? keys : null);
}

function topChannels(obj, n) {
  return CHANNEL_ORDER
    .filter(c => Math.abs(obj[c]) > 0.005)
    .sort((a, b) => Math.abs(obj[b]) - Math.abs(obj[a]))
    .slice(0, n);
}

function splitRows(container, obj, getScale, getReveal) {
  for (const c of CHANNEL_ORDER) {
    const row = h('div', 'split-row');
    row.innerHTML = `<div class="split-name"><i style="background:${CHANNELS[c].color}"></i>${CHANNELS[c].short}</div>
      <div class="split-bar"><i></i></div><div class="split-val"></div>`;
    container.appendChild(row);
    const val = row.querySelector('.split-val');
    const bar = row.querySelector('.split-bar i');
    bindText(val, 'split-val', () => fmtPP(obj[c] * getReveal()), () => dirCls(obj[c] * getReveal()));
    bindBar(bar, () => (obj[c] / getScale()) * getReveal(), () => (obj[c] < 0 ? 'down' : 'up'));
  }
}

function renderDetail() {
  const box = $('#detail');
  const crumb = $('#crumb');
  dropGroup('detail');
  currentGroup = 'detail';
  box.innerHTML = '';
  crumb.innerHTML = '';

  const res = state.result;
  const sel = state.sel;
  for (const [id, row] of listRows) row.classList.toggle('active', id === sel.marketId);
  if (!sel.marketId) {
    box.innerHTML = `<div class="d-empty">点击地球节点或市场列表，进入「市场 → 板块 → 个股」下钻，查看影响机制与贡献拆分。</div>`;
    return;
  }
  const m = res ? res.markets.find(x => x.id === sel.marketId) : null;
  const ref = MARKETS.find(x => x.id === sel.marketId);
  if (!m) {
    box.innerHTML = `<div class="d-empty">${ref.city} · ${ref.index.name}<br>运行情景后显示模拟变化与贡献拆分。</div>`;
    crumb.innerHTML = `<a data-act="market">市场列表</a> › ${ref.city}`;
    bindCrumb(crumb);
    return;
  }

  const rv = id => (reveal && reveal.get(id) ? reveal.get(id) : { market: 0, sector: 0, stock: 0 });
  const scale = res.maxAbs;

  let crumbHtml = `<a data-act="market">市场列表</a> › <a data-act="m">${ref.city}</a>`;
  if (sel.sectorIdx != null) crumbHtml += ` › <a data-act="s">${m.sectors[sel.sectorIdx].ref.name}</a>`;
  if (sel.stockIdx != null) crumbHtml += ` › <span>${m.sectors[sel.sectorIdx].stocks[sel.stockIdx].ref.name}</span>`;
  crumb.innerHTML = crumbHtml;
  bindCrumb(crumb);

  if (sel.stockIdx == null && sel.sectorIdx == null) renderMarketDetail(box, m, ref, rv, scale);
  else if (sel.stockIdx == null) renderSectorDetail(box, m, ref, rv, scale);
  else renderStockDetail(box, m, ref, rv, scale);
}

function bindCrumb(crumb) {
  crumb.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      const act = a.dataset.act;
      if (act === 'market') clearSelection();
      if (act === 'm') { state.sel.sectorIdx = null; state.sel.stockIdx = null; renderDetail(); updateHighlight(); }
      if (act === 's') { state.sel.stockIdx = null; renderDetail(); updateHighlight(); }
    });
  });
}

function rowKeyActivate(el, act) {
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.addEventListener('click', act);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
}

function renderMarketDetail(box, m, ref, rv, scale) {
  const head = h('div', 'd-head');
  head.innerHTML = `<div class="d-title">${ref.index.name}<span class="en">${ref.index.en}</span></div>
    <div class="d-val"></div>
    <div class="d-meta">${ref.index.venue} · 距事件源 ${Math.round(m.dist).toLocaleString()} km · ${m.home ? '本地市场即时反应' : '到达 ' + m.arrival.toFixed(1) + 's'}${m.ratePass !== 1 ? ' · 利率传导系数 ' + m.ratePass.toFixed(2) : ''} · 模拟结果</div>
    ${state.compare && state.prev ? '<div class="d-meta cmp-line"></div>' : ''}`;
  box.appendChild(head);
  const valEl = head.querySelector('.d-val');
  bindText(valEl, 'd-val', () => fmtPct(m.delta * rv(m.id).market), () => dirCls(m.delta * rv(m.id).market));
  const cmpEl = head.querySelector('.cmp-line');
  if (cmpEl) {
    const pm = state.prev.result.markets.find(x => x.id === m.id);
    cmpEl.innerHTML = `上次（${state.prev.label}）：<b class="${dirCls(pm.delta)}">${fmtPct(pm.delta)}</b> → 本次差值 <b class="${dirCls(m.delta - pm.delta)}">${fmtPP(m.delta - pm.delta)}</b>`;
  }

  const sec1 = h('div', 'd-sec');
  sec1.appendChild(h('div', 'd-sec-title', '<span>渠道贡献拆分</span><span>单位：百分点</span>'));
  splitRows(sec1, m.contrib, () => scale, () => rv(m.id).market);
  box.appendChild(sec1);

  const sec2 = h('div', 'd-sec');
  sec2.appendChild(h('div', 'd-sec-title', '<span>板块 · 点击下钻</span><span>权重 / 板块变化 / 对指数贡献</span>'));
  m.sectors.forEach((s, i) => {
    const row = h('div', 'd-row');
    row.innerHTML = `<div><div class="r-name">${s.ref.name}</div><div class="r-sub">指数权重 ${(s.ref.weight * 100).toFixed(0)}% · ${s.stocks.length} 只代表股</div></div>
      <div><div class="r-val"></div><div class="r-contrib"></div></div>`;
    rowKeyActivate(row, () => selectSector(i));
    sec2.appendChild(row);
    const v = row.querySelector('.r-val');
    const c = row.querySelector('.r-contrib');
    bindText(v, 'r-val', () => fmtPct(s.delta * rv(m.id).sector), () => dirCls(s.delta * rv(m.id).sector));
    bindText(c, 'r-contrib', () => '贡献 ' + fmtPP(s.toIndex * rv(m.id).sector));
  });
  box.appendChild(sec2);
}

function renderSectorDetail(box, m, ref, rv, scale) {
  const s = m.sectors[state.sel.sectorIdx];
  const arch = ARCHETYPES[s.ref.arch];
  const head = h('div', 'd-head');
  head.innerHTML = `<div class="d-title">${s.ref.name}<span class="en">${ref.city} · ${arch.label}板块</span></div>
    <div class="d-val"></div>
    <div class="d-meta">指数权重 ${(s.ref.weight * 100).toFixed(0)}% · 对指数贡献 ${fmtPP(s.toIndex)} · 模拟结果</div>`;
  box.appendChild(head);
  const valEl = head.querySelector('.d-val');
  bindText(valEl, 'd-val', () => fmtPct(s.delta * rv(m.id).sector), () => dirCls(s.delta * rv(m.id).sector));

  const sec1 = h('div', 'd-sec');
  sec1.appendChild(h('div', 'd-sec-title', '<span>渠道贡献拆分</span><span>单位：百分点</span>'));
  splitRows(sec1, s.contrib, () => scale, () => rv(m.id).sector);
  box.appendChild(sec1);

  const tops = topChannels(s.contrib, 2);
  const mech = h('div', 'd-sec mech');
  mech.innerHTML = '<div class="d-sec-title"><span>影响机制</span></div>' + tops.map(c => {
    const v = s.contrib[c];
    return `<p><b>${CHANNELS[c].name}</b>：${DRIVERS[c][res_driverSign(c)]}，${arch.mech[c][v >= 0 ? 'pos' : 'neg']}（${fmtPP(v)}）。</p>`;
  }).join('');
  box.appendChild(mech);

  const sec2 = h('div', 'd-sec');
  sec2.appendChild(h('div', 'd-sec-title', '<span>代表性个股 · 点击下钻</span><span>板块内权重 / 变化</span>'));
  s.stocks.forEach((k, i) => {
    const row = h('div', 'd-row');
    row.innerHTML = `<div><div class="r-name">${k.ref.name}</div><div class="r-sub">${k.ref.en} · ${k.ref.ticker} · 权重 ${(k.ref.w * 100).toFixed(0)}%</div></div>
      <div><div class="r-val"></div><div class="r-contrib"></div></div>`;
    rowKeyActivate(row, () => selectStock(i));
    sec2.appendChild(row);
    const v = row.querySelector('.r-val');
    const c = row.querySelector('.r-contrib');
    bindText(v, 'r-val', () => fmtPct(k.delta * rv(m.id).stock), () => dirCls(k.delta * rv(m.id).stock));
    bindText(c, 'r-contrib', () => '对指数 ' + fmtPP(k.toIndex * rv(m.id).stock));
  });
  box.appendChild(sec2);
}

function res_driverSign(c) {
  return state.result && state.result.impulses[c] >= 0 ? 'pos' : 'neg';
}

function renderStockDetail(box, m, ref, rv, scale) {
  const s = m.sectors[state.sel.sectorIdx];
  const k = s.stocks[state.sel.stockIdx];
  const arch = ARCHETYPES[s.ref.arch];
  const head = h('div', 'd-head');
  head.innerHTML = `<div class="d-title">${k.ref.name}<span class="en">${k.ref.en} · ${k.ref.ticker}</span></div>
    <div class="d-val"></div>
    <div class="d-meta">${ref.city} · ${s.ref.name} · 板块内权重 ${(k.ref.w * 100).toFixed(0)}% · 对指数贡献 ${fmtPP(k.toIndex)} · 模拟结果</div>`;
  box.appendChild(head);
  const valEl = head.querySelector('.d-val');
  bindText(valEl, 'd-val', () => fmtPct(k.delta * rv(m.id).stock), () => dirCls(k.delta * rv(m.id).stock));

  const tops = topChannels(k.contrib, 2);
  const mech = h('div', 'd-sec mech');
  let mh = '<div class="d-sec-title"><span>影响机制</span></div>';
  for (const c of tops) {
    const v = k.contrib[c];
    mh += `<p><b>${CHANNELS[c].name}</b>：${DRIVERS[c][res_driverSign(c)]}，${arch.mech[c][v >= 0 ? 'pos' : 'neg']}（${fmtPP(v)}）。</p>`;
  }
  if (k.ref.note) mh += `<p class="note">${k.ref.note}。</p>`;
  mech.innerHTML = mh;
  box.appendChild(mech);

  // 贡献拆分：渠道强度 × 敏感度（两列真实数字）
  const sec1 = h('div', 'd-sec');
  sec1.appendChild(h('div', 'd-sec-title', '<span>贡献拆分 = 渠道强度 × 敏感度</span><span>单位：百分点</span>'));
  const tbl = h('div');
  tbl.innerHTML = `<div class="ct-row head"><div>渠道</div><div>强度</div><div>敏感度</div><div>贡献</div><div></div></div>`;
  sec1.appendChild(tbl);
  for (const c of CHANNEL_ORDER) {
    const I = state.result.impulses[c] * (c === 'rates' ? m.ratePass : 1);
    const row = h('div', 'ct-row');
    row.innerHTML = `<div class="ct-name"><i style="background:${CHANNELS[c].color}"></i>${CHANNELS[c].short}</div>
      <div>${fmtNum(I)}</div><div>${k.sens[c].toFixed(2)}</div><div class="ct-val"></div>
      <div class="ct-bar"><i></i></div>`;
    tbl.appendChild(row);
    const val = row.querySelector('.ct-val');
    const bar = row.querySelector('.ct-bar i');
    bindText(val, 'ct-val', () => fmtPP(k.contrib[c] * rv(m.id).stock), () => dirCls(k.contrib[c] * rv(m.id).stock));
    bindBar(bar, () => (k.contrib[c] / scale) * rv(m.id).stock, () => (k.contrib[c] < 0 ? 'down' : 'up'));
  }
  box.appendChild(sec1);

  const calc = h('div', 'd-sec');
  calc.appendChild(h('div', 'd-sec-title', '<span>敏感度计算明细</span><span>(市场基础 + 板块倾斜 + 区域加成) × 弹性 + 个股倾斜</span>'));
  const cd = h('div', 'calc');
  let ch = '';
  for (const c of CHANNEL_ORDER) {
    const base = ref.base[c];
    const tilt = arch.tilt[c];
    const rb = c === state.result.type.primary ? m.regionBoost : 0;
    const kt = (k.ref.tilt && k.ref.tilt[c]) || 0;
    ch += `<div>${CHANNELS[c].short}：(${base.toFixed(2)} ${tilt >= 0 ? '+' : '−'} ${Math.abs(tilt).toFixed(2)}${rb ? ' + ' + rb.toFixed(2) : ''}) × ${k.ref.beta.toFixed(2)} ${kt ? (kt > 0 ? '+ ' : '− ') + Math.abs(kt).toFixed(2) : ''} = ${k.sens[c].toFixed(2)}</div>`;
  }
  cd.innerHTML = ch;
  calc.appendChild(cd);
  box.appendChild(calc);

  const sec3 = h('div', 'd-sec');
  sec3.appendChild(h('div', 'd-sec-title', '<span>相关传导路径</span><span>已在地球上高亮</span>'));
  const chips = h('div', 'path-chips');
  for (const c of topChannels(k.toIndexByChannel, 3)) {
    chips.appendChild(h('span', 'path-chip', `<i style="background:${CHANNELS[c].color}"></i>${state.result.source.name} → ${ref.city} · ${CHANNELS[c].short} ${fmtPP(k.toIndexByChannel[c])}`));
  }
  sec3.appendChild(chips);
  box.appendChild(sec3);
}

// ───────────────────────── 地球标签 ─────────────────────────
function buildLabels() {
  const box = $('#labels');
  box.innerHTML = '';
  labelEls = new Map();
  for (const m of MARKETS) {
    const el = h('div', 'lbl');
    el.innerHTML = `<span class="c">${m.city}</span><span class="v"></span>`;
    box.appendChild(el);
    labelEls.set(m.id, { el, v: el.querySelector('.v'), w: 0, text: '', x: 0, y: 0, shown: false });
  }
  srcLabel = h('div', 'lbl src');
  srcLabel.style.display = 'none';
  box.appendChild(srcLabel);
  srcLabel._pos = { x: 0, y: 0, shown: false };
}

function updateLabels() {
  const res = state.result;
  const items = [];
  for (const m of MARKETS) {
    const L = labelEls.get(m.id);
    const n = nodeLayer.nodes.get(m.id);
    const p = globe.project(n.vec);
    L.shown = false;
    if (!p.visible) { L.el.style.display = 'none'; continue; }
    if (res) {
      const mm = res.markets.find(x => x.id === m.id);
      const r = reveal && reveal.get(m.id) ? reveal.get(m.id).market : 0;
      const txt = r < 0.01 ? '' : fmtPct(mm.delta * r);
      const cls = r < 0.01 ? 'flat' : dirCls(mm.delta * r);
      if (L.text !== txt + cls) {
        L.v.textContent = txt;
        L.v.className = 'v ' + cls;
        L.w = 0;
        L.text = txt + cls;
      }
    } else if (L.text !== '') {
      L.v.textContent = ''; L.text = ''; L.w = 0;
    }
    const isSel = state.sel.marketId === m.id;
    const isHover = state.hoverId === m.id;
    const prio = (isSel ? 1000 : 0) + (isHover ? 500 : 0) + (res ? Math.abs(res.markets.find(x => x.id === m.id).delta) * 10 : 0);
    items.push({ L, x: p.x, y: p.y, prio, isSel, isHover });
  }
  items.sort((a, b) => b.prio - a.prio);
  const placed = [];
  const W = globe.width, H = globe.height;
  for (const it of items) {
    const L = it.L;
    if (!L.w) { L.el.style.display = 'block'; L.w = L.el.offsetWidth || 60; }
    const cands = [[12, 0], [-12 - L.w, 0], [-L.w / 2, -22], [-L.w / 2, 12]];
    let chosen = null;
    for (const [dx, dy] of cands) {
      const x = it.x + dx, y = it.y + dy - 9;
      const r = { x, y, w: L.w, h: 18 };
      if (x < 4 || y < 4 || x + r.w > W - 4 || y + r.h > H - 4) continue;
      let free = true;
      for (const q of placed) {
        if (r.x < q.x + q.w + 3 && r.x + r.w + 3 > q.x && r.y < q.y + q.h + 2 && r.y + r.h + 2 > q.y) { free = false; break; }
      }
      if (free) { chosen = r; break; }
    }
    if (!chosen) { L.el.style.display = 'none'; continue; }
    placed.push(chosen);
    L.el.style.display = 'block';
    L.x = chosen.x; L.y = chosen.y; L.shown = true;
    L.el.style.transform = `translate(${chosen.x.toFixed(1)}px, ${chosen.y.toFixed(1)}px)`;
    L.el.classList.toggle('sel', it.isSel);
    L.el.style.opacity = it.isSel || it.isHover ? '1' : (res ? '0.92' : '0.72');
  }
  if (res && arcLayer.source) {
    const p = globe.project(arcLayer.source.vec);
    if (p.visible) {
      srcLabel.style.display = 'block';
      srcLabel._pos = { x: p.x + 12, y: p.y - 24, shown: true };
      srcLabel.style.transform = `translate(${(p.x + 12).toFixed(1)}px, ${(p.y - 24).toFixed(1)}px)`;
    } else { srcLabel.style.display = 'none'; srcLabel._pos.shown = false; }
  } else { srcLabel.style.display = 'none'; srcLabel._pos.shown = false; }
}

// ───────────────────────── 悬停信息框 ─────────────────────────
function updateTooltip() {
  const tip = $('#tooltip');
  const id = state.hoverId;
  if (!id || state.hoverFromList) { tip.classList.add('hidden'); return; }
  const ref = MARKETS.find(m => m.id === id);
  const p = globe.project(nodeLayer.nodes.get(id).vec);
  const res = state.result;
  const mm = res && res.markets.find(x => x.id === id);
  const r = reveal && reveal.get(id) ? reveal.get(id) : { market: 0 };
  let valHtml = '<div class="tt-val flat">未运行情景</div>';
  let meta = '点击查看板块与个股';
  if (mm) {
    const v = mm.delta * r.market;
    valHtml = `<div class="tt-val ${dirCls(v)}">${fmtPct(v)}<span style="font-size:11px;font-weight:400;color:var(--text-dim)"> 模拟变化</span></div>`;
    meta = r.market > 0.98 ? `已到达 · 距事件源 ${Math.round(mm.dist).toLocaleString()} km` : (r.market > 0 ? '传导中…' : `预计 ${mm.arrival.toFixed(1)}s 到达`);
  }
  tip.innerHTML = `<div class="tt-name">${ref.index.name}</div><div class="tt-en">${ref.city} · ${ref.index.en}</div>${valHtml}<div class="tt-meta">${meta}</div>`;
  tip.classList.remove('hidden');
  const w = tip.offsetWidth, hh = tip.offsetHeight;
  let x = p.x + 16, y = p.y - hh - 10;
  if (x + w > globe.width - 10) x = p.x - w - 16;
  if (y < 10) y = p.y + 18;
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
}

// ───────────────────────── 底部控制 ─────────────────────────
function updateBottomUI() {
  const res = state.result;
  $('#btn-play').textContent = state.playing ? '❚❚' : '▶';
  if (!res) {
    $('#phase').textContent = state.pending ? '已识别事件 · 点击「运行情景」' : '选择情景后运行';
    $('#time').textContent = '0.0s / 0.0s';
    $('#scrub').value = 0;
    if (window.__applyScrubFill) window.__applyScrubFill();
    return;
  }
  const arrived = res.markets.filter(m => reveal && reveal.get(m.id) && reveal.get(m.id).first).length;
  const allArrived = res.arcs.every(a => state.t >= a.arrival);
  let phase;
  if (state.t < 0.75) phase = `事件源脉冲 · ${res.source.name}`;
  else if (!allArrived) phase = `跨市场传导中 · 已到达 ${arrived}/${res.markets.length} 个市场`;
  else if (state.t < res.duration - 0.2) phase = `板块与个股定价 · ${arrived}/${res.markets.length} 个市场`;
  else phase = '传导完成 · 可回放或拖动进度条探索';
  $('#phase').textContent = phase;
  $('#time').textContent = `${state.t.toFixed(1)}s / ${res.duration.toFixed(1)}s`;
  if (document.activeElement !== $('#scrub')) $('#scrub').value = Math.round(state.t / res.duration * 1000);
  if (window.__applyScrubFill) window.__applyScrubFill();
}

function updateFar() {
  let n = 0;
  for (const [id, row] of listRows) {
    const p = globe.project(nodeLayer.nodes.get(id).vec);
    row.classList.toggle('back', !p.visible);
    if (!p.visible) n++;
  }
  const el = $('#far');
  el.textContent = n ? `地球背面还有 ${n} 个市场 · 拖动旋转查看` : '';
  el.classList.toggle('on', n > 0);
}

function togglePlay() {
  if (!state.result) { if (state.pending) runScenario(); return; }
  if (state.t >= state.result.duration - 0.01) { state.t = 0; state.playing = true; return; }
  state.playing = !state.playing;
}

function replay() {
  if (!state.result) { if (state.pending) runScenario(); return; }
  state.t = 0; state.playing = true;
}

function step(dt) {
  if (!state.result) return;
  state.playing = false;
  state.t = Math.max(0, Math.min(state.result.duration, state.t + dt));
}

function setStrength(v) {
  state.strength = v;
  $('#strength-val').textContent = '×' + v.toFixed(2);
  if (state.result) {
    const next = computeResult(state.result.ev, v);
    const keysNow = state.result.arcs.map(a => `${a.marketId}|${a.channel}`).sort().join(',');
    const keysNext = next.arcs.map(a => `${a.marketId}|${a.channel}`).sort().join(',');
    state.result = next;
    // 弧线集合不变时只刷新材质参数，不重建几何
    if (keysNow === keysNext) arcLayer.refresh(next);
    else arcLayer.build(next);
    nodeLayer.setResult(next);
    updateHighlight();
    buildTicks();
    buildMarketList(false);
    renderDetail();
    renderParseCard();
  } else if (state.pending) renderParseCard();
}

function clearScenario() {
  state.result = null; state.prev = null; state.pending = null;
  state.t = 0; state.playing = false;
  state.sel = { marketId: null, sectorIdx: null, stockIdx: null };
  state.activePresetId = null;
  if (state.isolate) toggleIsolate(state.isolate);
  arcLayer.clear();
  nodeLayer.setResult(null);
  globe.setShockwave(null, null, 0, 0);
  globe.setAmbient('#3E7BD8', 0.1);
  buildMarketList();
  buildTicks();
  renderDetail();
  renderParseCard();
  $('#btn-run').disabled = true;
  $('#nl-input').value = '';
  document.querySelectorAll('.preset').forEach(el => el.classList.remove('active'));
  $('#hint').classList.remove('gone');
  writeHash();
}

// ───────────────────────── 导出截图 ─────────────────────────
function exportPNG() {
  globe.render(0);
  const src = $('#globe');
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(cv.width / 2, cv.height * 0.45, 0, cv.width / 2, cv.height * 0.45, cv.width * 0.75);
  g.addColorStop(0, '#0A1C38'); g.addColorStop(0.55, '#06101F'); g.addColorStop(1, '#030812');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(src, 0, 0);
  const dpr = src.width / globe.width;
  ctx.textBaseline = 'middle';
  for (const [id, L] of labelEls) {
    if (!L.shown) continue;
    const city = MARKETS.find(m => m.id === id).city;
    const val = L.v.textContent;
    ctx.font = `${11 * dpr}px ${FONT}`;
    const w1 = ctx.measureText(city).width;
    const w2 = val ? ctx.measureText(' ' + val).width : 0;
    ctx.fillStyle = 'rgba(6,16,34,0.6)';
    ctx.fillRect(L.x * dpr - 4 * dpr, L.y * dpr, (w1 + w2) + 8 * dpr, 18 * dpr);
    ctx.fillStyle = '#DCE8F8';
    ctx.fillText(city, L.x * dpr, (L.y + 9) * dpr);
    if (val) {
      ctx.fillStyle = L.v.classList.contains('up') ? '#E86A5C' : L.v.classList.contains('down') ? '#5CBF6B' : '#8FA6C6';
      ctx.fillText(' ' + val, (L.x * dpr) + w1, (L.y + 9) * dpr);
    }
  }
  if (srcLabel._pos.shown) {
    ctx.font = `${11 * dpr}px ${FONT}`;
    ctx.fillStyle = '#F0E2BE';
    ctx.fillText(srcLabel.textContent, srcLabel._pos.x * dpr, (srcLabel._pos.y + 9) * dpr);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#DCE8F8';
  ctx.font = `600 ${15 * dpr}px ${FONT}`;
  ctx.fillText('全球市场传导地球' + (state.pending ? ' · ' + eventLabel(state.pending.ev) : ''), 22 * dpr, 34 * dpr);
  ctx.fillStyle = '#E8D9B0';
  ctx.font = `${11 * dpr}px ${FONT}`;
  ctx.fillText(`模拟结果 · 非实时行情 · 不构成投资建议 · 冲击强度 ×${state.strength.toFixed(2)}`, 22 * dpr, 54 * dpr);
  cv.toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `market-globe-${Date.now()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}

// ───────────────────────── URL hash ─────────────────────────
function writeHash() {
  if (!state.pending) {
    history.replaceState(null, '', location.pathname + location.search);
    return;
  }
  const ev = state.pending.ev;
  const q = new URLSearchParams({
    type: ev.type, dir: String(ev.dir), mag: String(ev.magnitude),
    src: ev.source, reg: (ev.regions || []).join(','), str: state.strength.toFixed(2)
  });
  history.replaceState(null, '', '#' + q.toString());
}

function readHash() {
  if (!location.hash || location.hash.length < 3) return null;
  const q = new URLSearchParams(location.hash.slice(1));
  const type = q.get('type');
  if (!type || !EVENT_TYPES[type]) return null;
  const ev = {
    type,
    dir: parseFloat(q.get('dir') || '1') >= 0 ? 1 : -1,
    magnitude: parseFloat(q.get('mag')) || EVENT_TYPES[type].def,
    source: SOURCES[q.get('src')] ? q.get('src') : 'fed',
    regions: (q.get('reg') || '').split(',').filter(Boolean)
  };
  const strength = Math.max(0.5, Math.min(2, parseFloat(q.get('str') || '1') || 1));
  return { ev, strength };
}

// ───────────────────────── 参数表弹窗 ─────────────────────────
function buildModal() {
  const cell = v => `<td class="${v < 0 ? 'neg' : v > 0 ? 'pos' : ''}">${v.toFixed(2)}</td>`;
  let html = '<p>下列参数全部为<strong>预设示意值</strong>，用于生成页面上的模拟结果；不代表任何真实市场数据。</p>';

  html += '<h4>一、市场基础敞口（指数变化百分点 / 单位渠道强度）</h4><table class="ptable"><thead><tr><th>市场 · 指数</th>'
    + CHANNEL_ORDER.map(c => `<th>${CHANNELS[c].name}</th>`).join('') + '</tr></thead><tbody>';
  for (const m of MARKETS) {
    html += `<tr><td>${m.city} · ${m.index.name}</td>` + CHANNEL_ORDER.map(c => cell(m.base[c])).join('') + '</tr>';
  }
  html += '</tbody></table>';

  html += '<h4>二、板块原型倾斜（叠加在市场基础敞口之上）</h4><table class="ptable"><thead><tr><th>板块原型</th>'
    + CHANNEL_ORDER.map(c => `<th>${CHANNELS[c].name}</th>`).join('') + '</tr></thead><tbody>';
  for (const [id, a] of Object.entries(ARCHETYPES)) {
    html += `<tr><td>${a.label}</td>` + CHANNEL_ORDER.map(c => cell(a.tilt[c])).join('') + '</tr>';
  }
  html += '</tbody></table>';

  html += '<h4>三、利率传导系数（仅政策利率事件生效）</h4><table class="ptable"><thead><tr><th>市场</th><th>对美元政策利率</th></tr></thead><tbody>';
  for (const m of MARKETS) html += `<tr><td>${m.city}</td><td>${(RATE_LINK[m.id] ?? 0.7).toFixed(2)}</td></tr>`;
  html += '</tbody></table><p>非美联储事件：政策归属国市场 1.00，同区域 0.85，其余 0.65。</p>';

  html += '<h4>四、事件基准幅度与次生链条</h4><table class="ptable"><thead><tr><th>事件类型</th><th>主渠道</th><th>基准幅度</th><th>次生渠道</th></tr></thead><tbody>';
  for (const t of Object.values(EVENT_TYPES)) {
    const sec = (SECONDARY[t.id] || []).map(s => `${CHANNELS[s.channel].short} ×${s.k}`).join('、') || '无';
    html += `<tr><td>${t.name}</td><td>${CHANNELS[t.primary].name}</td><td>${t.ref}${t.unit}</td><td>${sec}</td></tr>`;
  }
  html += '</tbody></table><p>渠道强度 = 方向 × 幅度 ÷ 基准幅度 × 冲击强度；区域加成：涉及地区在主渠道上 +0.25。</p>';

  $('#modal-body').innerHTML = html;
}

function openModal() { $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }

// ───────────────────────── 事件绑定 ─────────────────────────
function bindEvents() {
  $('#btn-parse').addEventListener('click', doParse);
  $('#nl-input').addEventListener('keydown', e => { if (e.key === 'Enter') doParse(); });
  $('#btn-run').addEventListener('click', runScenario);

  $('#btn-play').addEventListener('click', togglePlay);
  $('#btn-replay').addEventListener('click', replay);
  $('#scrub').addEventListener('input', e => {
    if (!state.result) return;
    state.playing = false;
    state.t = (e.target.value / 1000) * state.result.duration;
  });
  $('#strength').addEventListener('input', e => {
    setStrength(parseFloat(e.target.value));
    const el = $('#strength');
    el.style.setProperty('--fill', ((state.strength - 0.5) / 1.5) * 100 + '%');
  });
  $('#btn-view').addEventListener('click', () => globe.resetView());
  $('#btn-shot').addEventListener('click', exportPNG);
  $('#btn-clear').addEventListener('click', clearScenario);
  $('#btn-params').addEventListener('click', openModal);
  $('#btn-modal-close').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', e => { if (e.target === $('#modal')) closeModal(); });

  const bindSeg = (sel, onPick) => {
    const seg = $(sel);
    const btns = [...seg.querySelectorAll('button')];
    seg.style.setProperty('--n', btns.length);
    seg.style.setProperty('--i', Math.max(0, btns.findIndex(b => b.classList.contains('on'))));
    btns.forEach((b, i) => b.addEventListener('click', () => {
      btns.forEach(x => x.classList.toggle('on', x === b));
      seg.style.setProperty('--i', i);
      onPick(b.dataset.v);
    }));
  };
  bindSeg('#speed', v => { state.speed = parseFloat(v); });
  bindSeg('#sort', v => { state.sortBy = v; buildMarketList(false); });

  // 滑块填充进度
  const bindFill = (el, getPct) => {
    const apply = () => el.style.setProperty('--fill', getPct() + '%');
    el.addEventListener('input', apply);
    return apply;
  };
  const applyStrengthFill = bindFill($('#strength'), () => ((state.strength - 0.5) / 1.5) * 100);
  applyStrengthFill();
  window.__applyScrubFill = () => {
    const el = $('#scrub');
    el.style.setProperty('--fill', (el.value / 1000) * 100 + '%');
  };
  $('#cmp').addEventListener('change', e => {
    state.compare = e.target.checked;
    buildMarketList(false);
    renderDetail();
  });

  // 地球：悬停与点击（屏幕空间拾取）
  const cv = $('#globe');
  let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => {
    const hit = pickNode(e.clientX, e.clientY);
    state.hoverId = hit;
    state.hoverFromList = false;
    cv.style.cursor = hit ? 'pointer' : 'grab';
    if (!hit) $('#tooltip').classList.add('hidden');
  });
  cv.addEventListener('pointerleave', () => { state.hoverId = null; $('#tooltip').classList.add('hidden'); });
  cv.addEventListener('pointerup', e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 5) return;
    const hit = pickNode(e.clientX, e.clientY);
    if (hit) selectMarket(hit, false);
  });

  $('#btn-left-toggle').addEventListener('click', () => $('#left').classList.toggle('open'));

  // 键盘快捷键
  document.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    const isInput = tag === 'input' && e.target.type !== 'range';
    if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { closeModal(); clearSelection(); return; }
    if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'r' || e.key === 'R') replay();
    else if (e.key === 'ArrowLeft' && tag !== 'input') { e.preventDefault(); step(-0.2); }
    else if (e.key === 'ArrowRight' && tag !== 'input') { e.preventDefault(); step(0.2); }
  });
}

function pickNode(cx, cy) {
  const rect = $('#globe').getBoundingClientRect();
  const x = cx - rect.left, y = cy - rect.top;
  let best = null, bd = 18;
  for (const [id, n] of nodeLayer.nodes) {
    const p = globe.project(n.vec);
    if (!p.visible) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

// ───────────────────────── 主循环 ─────────────────────────
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const clock = now / 1000;
  if (state.playing && state.result) {
    state.t += dt * state.speed;
    if (state.t >= state.result.duration) {
      state.t = state.result.duration;
      state.playing = false;
      if (!globe.userInteracted) globe.autoRotate = true;
    }
  }
  reveal = state.result ? revealAt(state.result, state.t) : null;
  arcLayer.update(state.t, clock);
  nodeLayer.update(state.t, reveal, state.sel, state.hoverId);

  // 地表冲击波
  if (state.result && arcLayer.source) {
    const ev = state.result.ev;
    const angle = waveAngleAt(state.t, ev);
    const intensity = angle > 0 && angle < 3.05 ? (1 - angle / 3.05) * 0.9 : 0;
    const waveColor = CHANNELS[state.result.type.primary].color;
    globe.setShockwave(arcLayer.source.unit, waveColor, angle, intensity * 0.55);
  }

  globe.render(dt);
  updateLabels();
  if (state.hoverId) updateTooltip();
  if (now - lastUiFlush > 60) {
    lastUiFlush = now;
    flushDyn();
    updateBottomUI();
    updateFar();
  }
  requestAnimationFrame(frame);
}

init();
