// 预设情景（可直接运行），每条都给出可读的说明与传导链条
export const PRESET_GROUPS = [
  {
    id: 'rate', name: '利率', desc: '政策利率变化通过折现率、融资成本与汇率影响全球估值'
  },
  {
    id: 'oil', name: '油价', desc: '能源价格通过成本、通胀与实际收入分化各市场'
  },
  {
    id: 'ai', name: 'AI 投资', desc: '资本开支沿产业链拉动芯片、设备、电力与软件'
  },
  {
    id: 'trade', name: '贸易成本', desc: '关税与运费改变到岸成本、订单流向与出口利润'
  }
];

export const PRESETS = [
  {
    id: 'fed-cut-25', group: 'rate',
    title: '美联储降息 25 个基点',
    text: '美联储降息 25 个基点',
    desc: '美元无风险利率下行，成长板块与新兴市场受益，银行业净息差承压。',
    ev: { type: 'rate', dir: -1, magnitude: 0.25, source: 'fed', regions: ['美国'] }
  },
  {
    id: 'fed-hike-50', group: 'rate',
    title: '美联储加息 50 个基点',
    text: '美联储加息 50 个基点',
    desc: '折现率快速抬升，高估值成长股与美元负债市场承压。',
    ev: { type: 'rate', dir: 1, magnitude: 0.5, source: 'fed', regions: ['美国'] }
  },
  {
    id: 'ecb-cut-25', group: 'rate',
    title: '欧洲央行降息 25 个基点',
    text: '欧洲央行降息 25 个基点',
    desc: '欧元区融资成本下降，工业与地产链受益最直接。',
    ev: { type: 'rate', dir: -1, magnitude: 0.25, source: 'ecb', regions: ['欧洲'] }
  },
  {
    id: 'oil-up-15', group: 'oil',
    title: '布伦特油价上涨 15%',
    text: '布伦特油价上涨 15%',
    desc: '上游资源国受益，能源进口国与运输板块成本上升，并推升通胀预期。',
    ev: { type: 'oil', dir: 1, magnitude: 15, source: 'brent', regions: [] }
  },
  {
    id: 'oil-down-20', group: 'oil',
    title: '国际油价下跌 20%',
    text: '国际油价下跌 20%',
    desc: '能源与资源板块盈利下修，进口国成本缓解，运输与消费受益。',
    ev: { type: 'oil', dir: -1, magnitude: 20, source: 'brent', regions: [] }
  },
  {
    id: 'ai-capex-30', group: 'ai',
    title: 'AI 资本开支扩张 30%',
    text: 'AI 资本开支扩张 30%',
    desc: '算力投资沿芯片、设备、存储、电力与云软件链条扩散。',
    ev: { type: 'ai', dir: 1, magnitude: 30, source: 'valley', regions: [] }
  },
  {
    id: 'ai-capex-cut', group: 'ai',
    title: 'AI 资本开支放缓 20%',
    text: 'AI 资本开支收缩 20%',
    desc: '算力订单预期下修，半导体与设备板块首当其冲。',
    ev: { type: 'ai', dir: -1, magnitude: 20, source: 'valley', regions: [] }
  },
  {
    id: 'tariff-up-10', group: 'trade',
    title: '全球关税上调 10 个百分点',
    text: '全球关税上调 10 个百分点',
    desc: '到岸成本抬升，出口导向市场与制造业供应链承压。',
    ev: { type: 'trade', dir: 1, magnitude: 10, source: 'wto', regions: [] }
  },
  {
    id: 'tariff-down-5', group: 'trade',
    title: '关税与运费回落 5 个百分点',
    text: '关税与运费回落 5 个百分点',
    desc: '贸易摩擦缓解，跨境订单与制造业利润率修复。',
    ev: { type: 'trade', dir: -1, magnitude: 5, source: 'wto', regions: [] }
  }
];
