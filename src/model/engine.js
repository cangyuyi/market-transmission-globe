// 透明、可解释的预设传导模型
// ─────────────────────────────────────────────────────────────
// 1) 渠道强度  I_c = 方向 × 幅度 / 基准幅度 × 冲击强度系数
// 2) 个股敏感度 sens_k[c] = (市场基础敞口 + 板块原型倾斜 + 区域加成) × 个股弹性 + 个股特异倾斜
// 3) 个股变化  Δk = Σ_c I_c × sens_k[c]
// 4) 板块变化  Δs = Σ_k 板块内权重 × Δk
// 5) 指数变化  Δm = Σ_s 板块权重 × Δs
// 6) 传播时延  到达时间 = 起点延迟 + 渠道次序 + 距离 / 传播速度
// 模型不含二轮反馈与市场微观结构，结果为模拟值，非实时行情。
import { MARKETS, SOURCES, RATE_LINK } from '../data/markets.js';
import { ARCHETYPES, CHANNELS, CHANNEL_ORDER } from '../data/channels.js';

export const EVENT_TYPES = {
  rate: {
    id: 'rate', name: '政策利率变化', varName: '政策利率', unit: '个百分点',
    primary: 'rates', ref: 0.25, def: 0.25, min: 0.05, max: 2,
    chain: '政策利率 → 折现率与资金成本 → 估值与信贷需求'
  },
  oil: {
    id: 'oil', name: '油价变化', varName: '原油价格', unit: '%',
    primary: 'commodity', ref: 10, def: 10, min: 1, max: 60,
    chain: '能源价格 → 成本与通胀 → 企业盈利与实际收入'
  },
  ai: {
    id: 'ai', name: 'AI 投资扩张', varName: 'AI 资本开支', unit: '%',
    primary: 'tech', ref: 20, def: 20, min: 5, max: 200,
    chain: '资本开支 → 订单与产能 → 盈利预期'
  },
  trade: {
    id: 'trade', name: '贸易成本变化', varName: '贸易成本', unit: '个百分点',
    primary: 'trade', ref: 10, def: 10, min: 1, max: 50,
    chain: '关税与运费 → 到岸成本与订单 → 出口与利润率'
  }
};

// 次生渠道：同一事件通过第二条链条传导（系数相对主渠道强度）
export const SECONDARY = {
  rate: [],
  oil: [{ channel: 'rates', k: 0.35, why: '能源价格 → 通胀预期 → 利率路径' }],
  ai: [{ channel: 'rates', k: 0.15, why: '资本开支扩张 → 中性利率小幅抬升' }],
  trade: [{ channel: 'rates', k: 0.25, why: '贸易成本 → 通胀 → 利率路径' }]
};

export const REGIONS = [
  { key: '中国', words: ['中国', '内地', 'A股', '人民银行', '国内'], test: m => m.country === '中国' },
  { key: '美国', words: ['美国', '美联储', '美方', '华盛顿', 'Fed'], test: m => m.country === '美国' },
  { key: '欧洲', words: ['欧洲', '欧盟', '欧元区', '欧央行', '德国', '法国'], test: m => m.region === '欧洲' },
  { key: '英国', words: ['英国', '英格兰银行', '伦敦'], test: m => m.country === '英国' },
  { key: '日本', words: ['日本', '日央行', '日本银行', '东京'], test: m => m.country === '日本' },
  { key: '韩国', words: ['韩国', '首尔'], test: m => m.country === '韩国' },
  { key: '印度', words: ['印度', '孟买', '新德里'], test: m => m.country === '印度' },
  { key: '中东', words: ['中东', '海湾', '沙特', '阿联酋', 'OPEC', '欧佩克'], test: m => m.region === '中东' },
  { key: '东南亚', words: ['东南亚', '新加坡', '东盟'], test: m => m.region === '东南亚' },
  { key: '澳大利亚', words: ['澳大利亚', '澳洲', '悉尼'], test: m => m.country === '澳大利亚' },
  { key: '加拿大', words: ['加拿大', '多伦多'], test: m => m.country === '加拿大' },
  { key: '巴西', words: ['巴西', '圣保罗'], test: m => m.country === '巴西' },
  { key: '非洲', words: ['非洲', '南非'], test: m => m.region === '非洲' }
];

export const REGION_BOOST = 0.25; // 涉及地区在主渠道上的额外敏感度
const EARTH_KM = 6371;

export function greatCircleKm(a, b) {
  const toRad = Math.PI / 180;
  const la1 = a.lat * toRad, la2 = b.lat * toRad;
  const dla = la2 - la1, dlo = (b.lon - a.lon) * toRad;
  const h = Math.sin(dla / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dlo / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function impulses(ev, strength = 1) {
  const t = EVENT_TYPES[ev.type];
  const unit = (ev.dir * ev.magnitude) / t.ref;
  const I = { rates: 0, trade: 0, tech: 0, commodity: 0 };
  I[t.primary] += unit * strength;
  for (const s of SECONDARY[ev.type] || []) I[s.channel] += unit * s.k * strength;
  return I;
}

// 渠道次序与起点延迟（秒）
const CHANNEL_DELAY = { rates: 0, commodity: 0.3, trade: 0.6, tech: 0.9 };
const ARC_MIN = 0.03; // 次生渠道弧线的最小贡献（百分点）
const START_DELAY = 0.7;
const HOME_KM = 260; // 事件源所在地的本地市场：即时反应，不画弧线

export function computeResult(ev, strength = 1) {
  const type = EVENT_TYPES[ev.type];
  const I = impulses(ev, strength);
  const src = SOURCES[ev.source] || SOURCES.fed;
  const boosted = new Set(REGIONS.filter(r => (ev.regions || []).includes(r.key)));

  const markets = [];
  const arcs = [];

  for (const m of MARKETS) {
    const dist = greatCircleKm(src, m);
    const home = dist < HOME_KM;
    const regionBoost = boosted.size && [...boosted].some(r => r.test(m)) ? REGION_BOOST : 0;

    // 利率传导系数：政策利率事件的归属与传导强弱
    let ratePass = 1;
    if (ev.type === 'rate') {
      if (src.id === 'fed') ratePass = RATE_LINK[m.id] ?? 0.7;
      else if (src.home && src.home.includes(m.country)) ratePass = 1.0;
      else if (src.region && src.region === m.region) ratePass = 0.85;
      else ratePass = 0.65;
    }
    const Im = { ...I, rates: I.rates * ratePass };

    const sectors = [];
    for (const s of m.sectors) {
      const arch = ARCHETYPES[s.arch];
      const baseSens = {};
      for (const c of CHANNEL_ORDER) {
        baseSens[c] = m.base[c] + arch.tilt[c] + (c === type.primary ? regionBoost : 0);
      }
      const stocks = [];
      let sDelta = 0;
      const sContrib = { rates: 0, trade: 0, tech: 0, commodity: 0 };
      for (const k of s.stocks) {
        const contrib = {};
        let delta = 0;
        for (const c of CHANNEL_ORDER) {
          const sens = baseSens[c] * k.beta + ((k.tilt && k.tilt[c]) || 0);
          const v = Im[c] * sens;
          contrib[c] = v;
          delta += v;
        }
        for (const c of CHANNEL_ORDER) sContrib[c] += k.w * contrib[c];
        sDelta += k.w * delta;
        stocks.push({
          ref: k, sectorName: s.name, delta, contrib,
          sens: Object.fromEntries(CHANNEL_ORDER.map(c => [c, baseSens[c] * k.beta + ((k.tilt && k.tilt[c]) || 0)])),
          toIndex: s.weight * k.w * delta,
          toIndexByChannel: Object.fromEntries(CHANNEL_ORDER.map(c => [c, s.weight * k.w * contrib[c]]))
        });
      }
      sectors.push({
        ref: s, delta: sDelta, contrib: sContrib,
        baseSens, toIndex: s.weight * sDelta,
        toIndexByChannel: Object.fromEntries(CHANNEL_ORDER.map(c => [c, s.weight * sContrib[c]])),
        stocks
      });
    }

    const contrib = { rates: 0, trade: 0, tech: 0, commodity: 0 };
    let delta = 0;
    for (const s of sectors) {
      delta += s.ref.weight * s.delta;
      for (const c of CHANNEL_ORDER) contrib[c] += s.ref.weight * s.contrib[c];
    }

    // 传播时序
    const mArcs = [];
    for (const c of CHANNEL_ORDER) {
      // 主渠道弧线无条件保留（保证任何幅度下每个市场都有结果），次生渠道按绝对阈值过滤
      if (c !== type.primary && Math.abs(contrib[c]) < ARC_MIN) continue;
      const delay = START_DELAY + CHANNEL_DELAY[c];
      const dur = home ? 0 : 1.3 + 4.3 * Math.min(1, dist / 15500);
      const arc = {
        marketId: m.id, channel: c, contribution: contrib[c],
        dist, home, start: delay, dur, arrival: delay + dur
      };
      mArcs.push(arc);
      arcs.push(arc);
    }
    const firstArrival = mArcs.length ? Math.min(...mArcs.map(a => a.arrival)) : START_DELAY + 0.6;

    markets.push({
      id: m.id, ref: m, dist, home, ratePass, regionBoost, delta, contrib, sectors,
      arcs: mArcs, arrival: firstArrival,
      sectorArrival: firstArrival + 0.55,
      stockArrival: firstArrival + 1.1
    });
  }

  const duration = Math.max(...arcs.map(a => a.arrival)) + 2.6;
  return {
    ev, strength, type, source: src, impulses: I, markets, arcs, duration,
    maxAbs: Math.max(0.2, ...markets.map(m => Math.abs(m.delta)))
  };
}

// 某一时刻各层级已揭示的比例（0..1）
export function revealAt(result, t) {
  const out = new Map();
  for (const m of result.markets) {
    let wsum = 0, acc = 0;
    for (const a of m.arcs) {
      const w = Math.abs(a.contribution);
      wsum += w;
      acc += w * smooth((t - a.arrival) / 1.1);
    }
    const rMarket = wsum > 0 ? acc / wsum : 0;
    out.set(m.id, {
      market: rMarket,
      sector: smooth((t - m.sectorArrival) / 1.2),
      stock: smooth((t - m.stockArrival) / 1.2),
      first: t >= m.arrival
    });
  }
  return out;
}

// 地表冲击波的波前角距离（弧度）：与弧线到达时间保持一致
export function waveAngleAt(t, ev) {
  const delay = START_DELAY + CHANNEL_DELAY[EVENT_TYPES[ev.type].primary];
  return Math.max(0, (t - delay - 1.3) / 1.7676);
}

export function smooth(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

export { CHANNELS, CHANNEL_ORDER, MARKETS, SOURCES };
