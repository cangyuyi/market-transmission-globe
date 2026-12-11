// 有限本地规则解析：把一句简短自然语言映射为「事件类型 + 方向 + 幅度 + 来源地 + 涉及地区」
// 只做关键词与数值匹配，不调用任何模型或网络服务；识别结果先展示给用户确认，再运行情景。
import { EVENT_TYPES, REGIONS } from './engine.js';

const TYPE_RULES = [
  {
    type: 'rate',
    words: ['降息', '加息', '利率', '基点', 'bp', '降准', '存款准备金', '货币政策', '央行', '美联储', '欧央行', '欧洲央行', '日本银行', '日央行', '英格兰银行', '人民银行', 'LPR', '宽松', '收紧', '贴现率']
  },
  {
    type: 'oil',
    words: ['油价', '原油', '布伦特', 'WTI', 'OPEC', '欧佩克', '减产', '增产', '能源价格', '汽油', '柴油', '天然气', '油品', '桶']
  },
  {
    type: 'ai',
    words: ['AI', '人工智能', '算力', '数据中心', '资本开支', '大模型', 'GPU', '芯片投资', '半导体投资', '智算', '智能计算', '训练集群']
  },
  {
    type: 'trade',
    words: ['关税', '贸易', '出口管制', '供应链', '运费', '集装箱', '进出口', '制裁', '贸易壁垒', '海运', '物流成本', '出口', '进口']
  }
];

const DIR_RULES = {
  rate: {
    neg: ['降息', '降准', '下调', '降低', '减息', '宽松', '放松', '降息周期'],
    pos: ['加息', '上调', '提高', '收紧', '紧缩', '升息']
  },
  oil: {
    pos: ['上涨', '走高', '飙升', '大涨', '上升', '减产', '提价', '冲高', '突破', '走强'],
    neg: ['下跌', '回落', '走低', '暴跌', '大跌', '下降', '增产', '走弱', '降温']
  },
  ai: {
    pos: ['扩张', '增加', '增长', '加码', '提速', '扩大', '上升', '翻倍', '加速', '上涨'],
    neg: ['收缩', '削减', '放缓', '减少', '下降', '降温', '撤回', '推迟', '缩减']
  },
  trade: {
    pos: ['上调', '提高', '加征', '上升', '恶化', '升级', '收紧', '增加', '上涨', '抬升', '加码'],
    neg: ['下调', '降低', '减免', '缓解', '下降', '回落', '放松', '取消', '削减', '下降']
  }
};

const SOURCE_RULES = {
  rate: [
    { id: 'fed', words: ['美联储', '美国', 'Fed', '华盛顿', '美元'] },
    { id: 'ecb', words: ['欧央行', '欧洲央行', '欧元区', '欧洲', '欧盟', '德国'] },
    { id: 'boj', words: ['日本银行', '日央行', '日本'] },
    { id: 'boe', words: ['英格兰银行', '英国'] },
    { id: 'pboc', words: ['人民银行', '中国', '国内', 'LPR', '降准'] }
  ],
  oil: [
    { id: 'brent', words: ['布伦特', '北海', '欧洲', '国际油价'] },
    { id: 'wti', words: ['WTI', '美国', '库欣'] },
    { id: 'gulf', words: ['中东', '海湾', '沙特', 'OPEC', '欧佩克'] }
  ],
  ai: [{ id: 'valley', words: ['硅谷', '美国', '科技巨头'] }],
  trade: [
    { id: 'usgov', words: ['美国', '美方', '华盛顿'] },
    { id: 'cngov', words: ['中国', '中方', '北京'] },
    { id: 'brussels', words: ['欧盟', '欧洲', '布鲁塞尔'] },
    { id: 'delhi', words: ['印度'] },
    { id: 'brasilia', words: ['巴西'] }
  ]
};

const DEFAULT_SOURCE = { rate: 'fed', oil: 'brent', ai: 'valley', trade: 'wto' };

const MAG_RE = /(\d+(?:\.\d+)?)\s*(?:个)?\s*(基点|bp|BP|bps|个百分点|百分点|pp|%|％|成|美元\/桶|美元|桶)/;

function findWords(text, words) {
  const hits = [];
  for (const w of words) {
    if (text.includes(w)) hits.push(w);
  }
  return hits;
}

function parseMagnitude(text, type) {
  const m = text.match(MAG_RE);
  const t = EVENT_TYPES[type];
  if (!m) return { value: t.def, assumed: true, text: `未给出数值，按默认 ${t.def}${t.unit}` };
  const raw = parseFloat(m[1]);
  const unit = m[2];
  let v = raw;
  let note = `${raw}${unit}`;
  if (type === 'rate') {
    if (/基点|bp|BP|bps/.test(unit)) v = raw / 100;
    else v = raw; // 百分点 / % 视为百分点
  } else if (type === 'oil') {
    if (/美元/.test(unit)) {
      v = (raw / 75) * 100; // 以 75 美元/桶为基准折算
      note = `${raw} 美元/桶（按 75 美元基准折算为 ${v.toFixed(1)}%）`;
    } else if (unit === '成') {
      v = raw * 10;
    } else v = raw;
  } else if (type === 'ai') {
    if (unit === '成') v = raw * 10;
    else v = raw;
  } else if (type === 'trade') {
    if (unit === '成') v = raw * 10;
    else v = raw;
  }
  v = Math.max(t.min, Math.min(t.max, v));
  return { value: Math.round(v * 100) / 100, assumed: false, text: note, clamped: v !== raw && (v === t.min || v === t.max) };
}

export function parseInput(input) {
  const text = (input || '').trim();
  if (!text) {
    return { ok: false, error: '请输入一句简短的事件描述，例如「美联储降息 25 个基点」。', suggestions: SUGGESTIONS };
  }

  // 1) 事件类型
  let best = null;
  const typeHits = [];
  for (const r of TYPE_RULES) {
    const hits = findWords(text, r.words);
    if (hits.length) typeHits.push({ type: r.type, hits });
  }
  if (!typeHits.length) {
    return {
      ok: false, error: '未识别出事件类型。可用规则仅覆盖：利率变化、油价变化、AI 投资扩张、贸易成本变化。',
      suggestions: SUGGESTIONS
    };
  }
  typeHits.sort((a, b) => b.hits.length - a.hits.length);
  best = typeHits[0];
  const type = best.type;
  const t = EVENT_TYPES[type];

  // 2) 方向
  const rules = DIR_RULES[type];
  const posHits = findWords(text, rules.pos);
  const negHits = findWords(text, rules.neg);
  let dir = 1, dirAssumed = true, dirWords = [];
  if (posHits.length || negHits.length) {
    dirAssumed = false;
    if (negHits.length > posHits.length) dir = -1;
    else if (posHits.length > negHits.length) dir = 1;
    else dir = type === 'rate' ? -1 : 1; // 同时命中时按类型默认
    dirWords = dir === 1 ? posHits : negHits;
  } else {
    dir = type === 'rate' ? -1 : 1; // 无方向词：利率默认下行，其余默认上行
  }

  // 3) 幅度
  const mag = parseMagnitude(text, type);

  // 4) 事件源
  let source = DEFAULT_SOURCE[type];
  let sourceWords = [];
  for (const r of SOURCE_RULES[type] || []) {
    const hits = findWords(text, r.words);
    if (hits.length) { source = r.id; sourceWords = hits; break; }
  }

  // 5) 涉及地区
  const regions = [];
  for (const r of REGIONS) {
    if (findWords(text, r.words).length) regions.push(r.key);
  }

  const confidence = Math.min(0.98,
    0.45 + Math.min(3, best.hits.length) * 0.12 + (mag.assumed ? 0 : 0.18) + (dirAssumed ? 0 : 0.12)
  );

  const dirText = type === 'rate'
    ? (dir < 0 ? '下行' : '上行')
    : (dir < 0 ? '下降' : '上升');

  return {
    ok: true,
    raw: text,
    type, typeName: t.name, varName: t.varName, unit: t.unit,
    dir, dirText, dirAssumed, dirWords,
    magnitude: mag.value, magnitudeText: mag.text, magnitudeAssumed: mag.assumed,
    source, sourceWords, regions,
    matched: best.hits,
    confidence,
    confidenceLabel: confidence >= 0.8 ? '高' : confidence >= 0.62 ? '中' : '低',
    headline: `${t.varName}${dirText} ${fmtMag(type, mag.value)}${t.unit}`,
    secondary: (type === 'oil' ? '次生链条：通胀 → 利率' : type === 'trade' ? '次生链条：通胀 → 利率' : type === 'ai' ? '次生链条：中性利率' : '无次生渠道')
  };
}

export function fmtMag(type, v) {
  if (type === 'rate') {
    const bp = Math.round(v * 100);
    return `${bp} 个基点`;
  }
  return `${v}`;
}

export const SUGGESTIONS = [
  '美联储降息 25 个基点',
  '布伦特油价上涨 15%',
  'AI 资本开支扩张 30%',
  '全球关税上调 10 个百分点',
  '欧洲央行降息 50 个基点',
  '油价下跌 20%'
];
