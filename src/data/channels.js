// 传导渠道与板块原型（预设、公开、可解释的敏感度表）
// 数值的含义：渠道强度每 1 个单位，该板块指数的模拟变化（百分点）
// 板块敏感度 = 市场基础敞口(base) + 板块原型倾斜(tilt) + 区域加成(regionBoost)

export const CHANNELS = {
  rates: {
    id: 'rates', name: '利率与流动性', short: '利率',
    color: '#8AB4F0', // 雾蓝
    desc: '无风险利率、折现率、融资成本与跨境资金价格'
  },
  trade: {
    id: 'trade', name: '贸易与供应链', short: '贸易',
    color: '#B79CE8', // 灰紫
    desc: '关税、运费、出口管制与订单转移'
  },
  tech: {
    id: 'tech', name: '产业与盈利', short: '产业',
    color: '#5AD8C8', // 青绿
    desc: 'AI 资本开支、需求周期与行业盈利预期'
  },
  commodity: {
    id: 'commodity', name: '商品与通胀', short: '商品',
    color: '#EBCB8E', // 香槟金（少量使用）
    desc: '能源与原材料价格、通胀与实际收入'
  }
};
export const CHANNEL_ORDER = ['rates', 'commodity', 'trade', 'tech'];

// 板块原型：tilt 为相对市场基础敞口的偏离
// mech[channel] = { pos: 该渠道让个股受益时的机制, neg: 该渠道让个股受损时的机制 }
const DEFAULT_MECH = {
  rates: { pos: '折现率与融资成本下降，估值与需求同步改善', neg: '折现率与融资成本上升，估值与需求同步承压' },
  commodity: { pos: '成本端压力减轻或产品售价上行，毛利率改善', neg: '成本端压力加大或终端需求被挤压，毛利率受损' },
  tech: { pos: '相关订单与盈利预期上修', neg: '相关订单与盈利预期下修' },
  trade: { pos: '关税与供应链摩擦缓解，交付与出口恢复', neg: '关税与供应链摩擦加剧，交付与出口受抑' }
};

function mech(overrides = {}) {
  const out = {};
  for (const c of Object.keys(DEFAULT_MECH)) {
    out[c] = { pos: (overrides[c] && overrides[c].pos) || DEFAULT_MECH[c].pos, neg: (overrides[c] && overrides[c].neg) || DEFAULT_MECH[c].neg };
  }
  return out;
}

export const ARCHETYPES = {
  tech: {
    label: '科技', tilt: { rates: -0.45, trade: -0.15, tech: 0.75, commodity: -0.10 },
    mech: mech({ tech: { pos: '算力与软件需求扩张，订单与盈利预期上修', neg: '算力与软件需求放缓，盈利预期下修' } })
  },
  semis: {
    label: '半导体', tilt: { rates: -0.45, trade: -0.30, tech: 1.05, commodity: -0.10 },
    mech: mech({
      tech: { pos: 'AI 算力资本开支直接拉动芯片与设备订单', neg: 'AI 算力资本开支放缓，芯片与设备订单下修' },
      trade: { pos: '出口管制与关税压力缓解，产能利用率回升', neg: '出口管制与关税压力加剧，出货与产能利用率受抑' }
    })
  },
  internet: {
    label: '互联网', tilt: { rates: -0.45, trade: -0.15, tech: 0.65, commodity: -0.05 },
    mech: mech({ tech: { pos: 'AI 投入推升云业务与广告效率预期', neg: 'AI 投入回报延后，盈利预期下修' } })
  },
  telecom: {
    label: '通信', tilt: { rates: -0.35, trade: -0.05, tech: 0.15, commodity: -0.05 },
    mech: mech()
  },
  energy: {
    label: '能源', tilt: { rates: -0.15, trade: -0.05, tech: 0.0, commodity: 1.10 },
    mech: mech({
      commodity: { pos: '油气售价上行直接增厚上游盈利与现金流', neg: '油气售价回落压缩上游盈利与现金流' }
    })
  },
  mining: {
    label: '原材料', tilt: { rates: -0.20, trade: -0.20, tech: 0.10, commodity: 0.85 },
    mech: mech({
      commodity: { pos: '矿产品售价上行增厚资源端盈利', neg: '矿产品售价回落压缩资源端盈利' }
    })
  },
  chemical: {
    label: '化工', tilt: { rates: -0.20, trade: -0.30, tech: 0.05, commodity: -0.45 },
    mech: mech({
      commodity: { pos: '原料与能源成本回落，产品价差改善', neg: '原料与能源成本上升，产品价差被压缩' }
    })
  },
  financial: {
    label: '金融', tilt: { rates: 0.85, trade: -0.20, tech: -0.05, commodity: -0.05 },
    mech: mech({
      rates: { pos: '净息差走阔、信贷需求与投资收益率改善', neg: '净息差收窄、信贷需求与资产质量承压' }
    })
  },
  staples: {
    label: '必需消费', tilt: { rates: -0.15, trade: -0.10, tech: -0.05, commodity: -0.25 },
    mech: mech()
  },
  discretionary: {
    label: '可选消费', tilt: { rates: -0.35, trade: -0.25, tech: 0.15, commodity: -0.35 },
    mech: mech()
  },
  healthcare: {
    label: '医疗保健', tilt: { rates: -0.15, trade: -0.10, tech: 0.05, commodity: -0.05 },
    mech: mech()
  },
  industrial: {
    label: '工业', tilt: { rates: -0.25, trade: -0.35, tech: 0.20, commodity: -0.30 },
    mech: mech({
      trade: { pos: '出口订单与零部件成本压力缓解', neg: '出口订单受关税压制、零部件成本上升' }
    })
  },
  utility: {
    label: '公用事业', tilt: { rates: -0.45, trade: -0.05, tech: 0.35, commodity: -0.20 },
    mech: mech({
      tech: { pos: '数据中心用电需求拉动长期供电订单', neg: '数据中心用电需求放缓，长期订单预期回落' },
      commodity: { pos: '燃料成本下降缓解成本压力', neg: '燃料成本上升挤压电价与利润率' }
    })
  },
  transport: {
    label: '运输', tilt: { rates: -0.20, trade: -0.30, tech: 0.0, commodity: -0.65 },
    mech: mech({
      commodity: { pos: '燃油成本下降改善利润率', neg: '燃油成本上升侵蚀利润率' }
    })
  },
  shipping: {
    label: '贸易与航运', tilt: { rates: -0.15, trade: -0.35, tech: 0.05, commodity: 0.35 },
    mech: mech({
      trade: { pos: '货量与运价恢复，周转效率改善', neg: '货量下滑与航线摩擦抑制周转' },
      commodity: { pos: '资源品贸易量与价格同步改善', neg: '资源品贸易量与价格同步走弱' }
    })
  },
  realestate: {
    label: '房地产', tilt: { rates: -0.60, trade: -0.05, tech: 0.05, commodity: -0.05 },
    mech: mech({
      rates: { pos: '融资成本与按揭利率下行，估值与销售改善', neg: '融资成本与按揭利率上行，估值与销售承压' }
    })
  }
};

// 渠道驱动描述（按事件方向取用）
export const DRIVERS = {
  rates: { pos: '政策利率上行', neg: '政策利率下行' },
  commodity: { pos: '能源与原材料价格上行', neg: '能源与原材料价格回落' },
  tech: { pos: 'AI 资本开支扩张', neg: 'AI 资本开支收缩' },
  trade: { pos: '贸易成本抬升', neg: '贸易成本回落' }
};
