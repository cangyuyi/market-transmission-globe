// 14 个金融中心：真实指数名称 + 代表性板块与个股（预设权重，非完整指数成分）
// 权重为板块在指数中的示意权重（合计 1），个股在板块内权重合计 1
// beta：个股相对所属板块的弹性；tilt：个股在特定渠道上的额外敏感度

const S = (name, en, ticker, w, beta = 1.0, tilt = null, note = '') => ({ name, en, ticker, w, beta, tilt, note });

export const MARKETS = [
  {
    id: 'ny', city: '纽约', en: 'New York', country: '美国', region: '北美',
    lat: 40.71, lon: -74.01,
    index: { name: '标普 500 指数', en: 'S&P 500', venue: '纽约证券交易所 / 纳斯达克' },
    base: { rates: -0.45, trade: -0.15, tech: 0.30, commodity: -0.10 },
    sectors: [
      {
        name: '信息技术', arch: 'tech', weight: 0.30,
        stocks: [
          S('苹果', 'Apple', 'AAPL', 0.24, 0.95, null, '消费电子与软件服务，现金流稳定，利率敏感度中等'),
          S('微软', 'Microsoft', 'MSFT', 0.22, 1.0, { tech: 0.15 }, 'Azure 云与 Copilot 是 AI 资本开支的主要承接方'),
          S('英伟达', 'Nvidia', 'NVDA', 0.24, 1.35, { tech: 0.35 }, '数据中心 GPU 需求与 AI 资本开支高度绑定'),
          S('博通', 'Broadcom', 'AVGO', 0.14, 1.2, { tech: 0.25 }, '定制 AI 芯片与网络设备受益于算力扩张'),
          S('甲骨文', 'Oracle', 'ORCL', 0.16, 1.1, { tech: 0.15 }, '云基础设施与数据库，AI 训练需求带动订单')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.07,
        stocks: [
          S('埃克森美孚', 'Exxon Mobil', 'XOM', 0.45, 0.9, { commodity: 0.15 }, '上游油气产量与炼化价差随油价波动'),
          S('雪佛龙', 'Chevron', 'CVX', 0.35, 0.9, { commodity: 0.10 }, '上游与下游一体化，油价敏感度略低于纯上游'),
          S('康菲石油', 'ConocoPhillips', 'COP', 0.20, 1.05, { commodity: 0.20 }, '纯上游勘探开发，油价弹性更高')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.13,
        stocks: [
          S('摩根大通', 'JPMorgan Chase', 'JPM', 0.30, 1.0, null, '净息差与投行收入并重，利率与市场活跃度双敏感'),
          S('美国银行', 'Bank of America', 'BAC', 0.22, 1.15, null, '存款成本与信贷投放对利率更敏感'),
          S('高盛', 'Goldman Sachs', 'GS', 0.18, 1.2, null, '投行与交易业务，估值对折现率与风险偏好敏感'),
          S('摩根士丹利', 'Morgan Stanley', 'MS', 0.15, 1.15, null, '财富管理为主，利率影响相对温和'),
          S('富国银行', 'Wells Fargo', 'WFC', 0.15, 1.05, null, '零售银行占比高，净息差是核心变量')
        ]
      },
      {
        name: '可选消费', arch: 'discretionary', weight: 0.11,
        stocks: [
          S('亚马逊', 'Amazon', 'AMZN', 0.45, 1.15, { tech: 0.20 }, '零售与 AWS 云双轮，AI 投入同时影响成本与收入'),
          S('特斯拉', 'Tesla', 'TSLA', 0.20, 1.6, { commodity: -0.15 }, '高估值成长股，对折现率与能源成本双重敏感'),
          S('家得宝', 'Home Depot', 'HD', 0.18, 0.95, null, '地产后周期需求，按揭利率是关键变量'),
          S('耐克', 'Nike', 'NKE', 0.17, 1.0, { trade: -0.15 }, '全球供应链与海外销售，关税与运费直接影响成本')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.06,
        stocks: [
          S('沃尔玛', 'Walmart', 'WMT', 0.40, 0.65, null, '防御性最强，需求受宏观波动影响小'),
          S('宝洁', 'Procter & Gamble', 'PG', 0.35, 0.7, { commodity: -0.10 }, '原料成本与包装成本随大宗商品波动'),
          S('可口可乐', 'Coca-Cola', 'KO', 0.25, 0.7, null, '全球品牌定价权强，防御属性突出')
        ]
      },
      {
        name: '医疗保健', arch: 'healthcare', weight: 0.10,
        stocks: [
          S('联合健康', 'UnitedHealth', 'UNH', 0.28, 0.8, null, '保险赔付率与医疗服务成本为主要变量'),
          S('强生', 'Johnson & Johnson', 'JNJ', 0.26, 0.7, null, '业务分散，防御属性强'),
          S('礼来', 'Eli Lilly', 'LLY', 0.26, 1.15, null, '高估值创新药龙头，对折现率敏感'),
          S('辉瑞', 'Pfizer', 'PFE', 0.20, 0.85, null, '疫苗与专利药周期，需求相对刚性')
        ]
      },
      {
        name: '工业', arch: 'industrial', weight: 0.09,
        stocks: [
          S('卡特彼勒', 'Caterpillar', 'CAT', 0.30, 1.15, { commodity: 0.10 }, '工程机械与资源开采资本开支的先行指标'),
          S('波音', 'Boeing', 'BA', 0.25, 1.3, { trade: -0.15 }, '全球供应链与交付节奏受关税与零部件成本影响'),
          S('GE 航空航天', 'GE Aerospace', 'GE', 0.25, 1.05, null, '航空发动机售后收入为主，燃油成本影响客户需求'),
          S('联合太平洋', 'Union Pacific', 'UNP', 0.20, 0.9, null, '铁路货运量与大宗商品贸易量直接相关')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.05,
        stocks: [
          S('新纪元能源', 'NextEra Energy', 'NEE', 0.45, 0.9, { tech: 0.15 }, '可再生能源与电力需求增长，AI 用电是新增变量'),
          S('杜克能源', 'Duke Energy', 'DUK', 0.30, 0.8, null, '债券替代属性强，对利率最敏感'),
          S('星座能源', 'Constellation Energy', 'CEG', 0.25, 1.2, { tech: 0.30 }, '核电与数据中心供电协议，AI 用电需求的主要受益者')
        ]
      },
      {
        name: '通信服务', arch: 'internet', weight: 0.09,
        stocks: [
          S('谷歌', 'Alphabet', 'GOOGL', 0.45, 1.1, { tech: 0.15 }, '搜索广告与云业务，AI 既是成本也是收入来源'),
          S('Meta', 'Meta Platforms', 'META', 0.35, 1.25, { tech: 0.15 }, '广告效率与 AI 资本开支同步扩张'),
          S('奈飞', 'Netflix', 'NFLX', 0.20, 1.15, null, '流媒体订阅为主，利率影响估值')
        ]
      }
    ]
  },
  {
    id: 'tor', city: '多伦多', en: 'Toronto', country: '加拿大', region: '北美',
    lat: 43.65, lon: -79.38,
    index: { name: '标普/TSX 综合指数', en: 'S&P/TSX Composite', venue: '多伦多证券交易所' },
    base: { rates: -0.40, trade: -0.20, tech: 0.10, commodity: 0.25 },
    sectors: [
      {
        name: '金融', arch: 'financial', weight: 0.30,
        stocks: [
          S('加拿大皇家银行', 'Royal Bank of Canada', 'RY', 0.30, 1.0, null, '加拿大最大银行，房贷与零售信贷占比高'),
          S('多伦多道明银行', 'Toronto-Dominion Bank', 'TD', 0.28, 1.05, null, '北美零售银行，净息差对利率敏感'),
          S('蒙特利尔银行', 'Bank of Montreal', 'BMO', 0.22, 1.05, null, '美国业务占比提升，跨市场分散'),
          S('加拿大丰业银行', 'Bank of Nova Scotia', 'BNS', 0.20, 1.1, null, '拉美业务敞口，受贸易与汇率影响')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.20,
        stocks: [
          S('森科能源', 'Suncor Energy', 'SU', 0.40, 1.0, { commodity: 0.15 }, '油砂开采与炼化一体化，油价弹性高'),
          S('加拿大自然资源', 'Canadian Natural Resources', 'CNQ', 0.35, 1.05, { commodity: 0.20 }, '上游产量增长快，油价敏感度更高'),
          S('森科威能源', 'Cenovus Energy', 'CVE', 0.25, 1.05, { commodity: 0.15 }, '油砂与炼化并重')
        ]
      },
      {
        name: '原材料', arch: 'mining', weight: 0.16,
        stocks: [
          S('加拿大钾肥', 'Nutrien', 'NTR', 0.35, 0.95, null, '化肥需求与农产品价格相关，与油价关联较弱'),
          S('泰克资源', 'Teck Resources', 'TECK.B', 0.35, 1.1, { commodity: 0.25 }, '铜与炼焦煤，价格随全球工业需求波动'),
          S('巴里克黄金', 'Barrick Gold', 'B', 0.30, 0.9, { commodity: -0.25 }, '黄金与能源价格相关性弱，避险属性使其相对抗跌')
        ]
      },
      {
        name: '工业', arch: 'industrial', weight: 0.18,
        stocks: [
          S('加拿大太平洋 Kansas City', 'Canadian Pacific Kansas City', 'CP', 0.40, 1.0, { trade: -0.10 }, '美加墨铁路网，货运量与贸易量直接相关'),
          S('加拿大国家铁路', 'Canadian National Railway', 'CNR', 0.35, 0.95, { trade: -0.10 }, '大宗商品与集装箱运输占比高'),
          S('斯坦泰克', 'Stantec', 'STN', 0.25, 1.05, null, '工程咨询，订单与公共基建投资相关')
        ]
      },
      {
        name: '科技与通信', arch: 'tech', weight: 0.10,
        stocks: [
          S('Shopify', 'Shopify', 'SHOP', 0.45, 1.4, { tech: 0.20 }, '电商 SaaS，高估值成长，利率与 AI 双重敏感'),
          S('康斯特软件', 'Constellation Software', 'CSU', 0.35, 0.9, null, '并购型软件集团，现金流稳定'),
          S('罗杰斯通信', 'Rogers Communications', 'RCI.B', 0.20, 0.85, null, '电信业务，利率敏感型防御股')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.06,
        stocks: [
          S('布鲁克菲尔德可再生能源', 'Brookfield Renewable', 'BEP', 0.55, 1.0, { tech: 0.10 }, '水电与风电资产，长期合同为主'),
          S('北地电力', 'Northland Power', 'NPI', 0.45, 1.05, { tech: 0.10 }, '海上风电与燃气发电，利率敏感度高')
        ]
      }
    ]
  },
  {
    id: 'lon', city: '伦敦', en: 'London', country: '英国', region: '欧洲',
    lat: 51.51, lon: -0.13,
    index: { name: '富时 100 指数', en: 'FTSE 100', venue: '伦敦证券交易所' },
    base: { rates: -0.35, trade: -0.15, tech: 0.10, commodity: 0.05 },
    sectors: [
      {
        name: '金融', arch: 'financial', weight: 0.22,
        stocks: [
          S('汇丰控股', 'HSBC Holdings', 'HSBA', 0.30, 1.0, { trade: -0.15 }, '跨境贸易融资与亚洲业务占比高'),
          S('巴克莱', 'Barclays', 'BARC', 0.20, 1.15, null, '投行与英国零售银行并重'),
          S('劳埃德银行集团', 'Lloyds Banking Group', 'LLOY', 0.18, 1.1, null, '英国房贷龙头，按揭利率是核心变量'),
          S('渣打银行', 'Standard Chartered', 'STAN', 0.16, 1.05, { trade: -0.15 }, '新兴市场与贸易融资敞口大'),
          S('伦敦证券交易所集团', 'LSEG', 'LSEG', 0.16, 0.95, null, '数据与交易基础设施，收入相对稳定')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.14,
        stocks: [
          S('壳牌', 'Shell', 'SHEL', 0.50, 0.95, { commodity: 0.15 }, '上游与 LNG 业务，油价与气价双敏感'),
          S('英国石油', 'BP', 'BP', 0.50, 1.0, { commodity: 0.15 }, '上游产量与炼化价差并重')
        ]
      },
      {
        name: '原材料', arch: 'mining', weight: 0.16,
        stocks: [
          S('力拓', 'Rio Tinto', 'RIO', 0.30, 1.05, { commodity: 0.25 }, '铁矿石与铜，价格随全球工业需求波动'),
          S('嘉能可', 'Glencore', 'GLEN', 0.25, 1.1, { commodity: 0.25 }, '金属与能源贸易并重'),
          S('必和必拓', 'BHP Group', 'BHP', 0.25, 1.0, { commodity: 0.20 }, '铁矿石与铜产量领先'),
          S('英美资源', 'Anglo American', 'AAL', 0.20, 1.15, { commodity: 0.20 }, '铜铁与铂族金属，弹性更高')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.16,
        stocks: [
          S('联合利华', 'Unilever', 'ULVR', 0.40, 0.8, { commodity: -0.15 }, '全球日化与食品，原料成本敏感'),
          S('帝亚吉欧', 'Diageo', 'DGE', 0.35, 0.9, null, '高端酒类，需求与消费信心相关'),
          S('英美烟草', 'British American Tobacco', 'BATS', 0.25, 0.7, null, '需求刚性，防御属性强')
        ]
      },
      {
        name: '医疗保健', arch: 'healthcare', weight: 0.12,
        stocks: [
          S('阿斯利康', 'AstraZeneca', 'AZN', 0.55, 0.95, null, '肿瘤药为主，研发管线决定长期价值'),
          S('葛兰素史克', 'GSK', 'GSK', 0.45, 0.85, null, '疫苗与呼吸系统药物，需求相对刚性')
        ]
      },
      {
        name: '航空与工业', arch: 'transport', weight: 0.08,
        stocks: [
          S('国际航空集团', 'International Consolidated Airlines Group', 'IAG', 0.50, 1.25, { commodity: -0.25 }, '燃油成本占运营成本比重高'),
          S('罗尔斯-罗伊斯', 'Rolls-Royce', 'RR', 0.50, 1.15, null, '航空发动机与售后维护，交付节奏受供应链影响')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.06,
        stocks: [
          S('英国国家电网', 'National Grid', 'NG', 0.55, 0.85, null, '输配电资产，债券替代属性强'),
          S('森特理克', 'Centrica', 'CNA', 0.45, 1.1, { commodity: 0.15 }, '燃气与电力零售，能源价格直接影响价差')
        ]
      },
      {
        name: '通信与软件', arch: 'telecom', weight: 0.06,
        stocks: [
          S('沃达丰', 'Vodafone', 'VOD', 0.55, 0.95, null, '欧洲与非洲电信，利率敏感型防御股'),
          S('赛捷集团', 'Sage Group', 'SGE', 0.45, 1.05, { tech: 0.15 }, '企业财务软件，云转型带动订阅收入')
        ]
      }
    ]
  },
  {
    id: 'fra', city: '法兰克福', en: 'Frankfurt', country: '德国', region: '欧洲',
    lat: 50.11, lon: 8.68,
    index: { name: '德国 DAX 40 指数', en: 'DAX 40', venue: '法兰克福证券交易所' },
    base: { rates: -0.40, trade: -0.25, tech: 0.10, commodity: -0.20 },
    sectors: [
      {
        name: '工业与汽车', arch: 'industrial', weight: 0.24,
        stocks: [
          S('西门子', 'Siemens', 'SIE', 0.35, 1.0, { tech: 0.10 }, '工业自动化与数字化，订单与全球资本开支相关'),
          S('大众汽车', 'Volkswagen', 'VOW3', 0.25, 1.15, { trade: -0.15 }, '全球产销，关税与零部件成本直接影响利润率'),
          S('梅赛德斯-奔驰', 'Mercedes-Benz Group', 'MBG', 0.20, 1.1, { trade: -0.15 }, '高端车型出口占比高'),
          S('莱茵金属', 'Rheinmetall', 'RHM', 0.20, 1.25, null, '防务订单为主，与宏观周期相关性低')
        ]
      },
      {
        name: '化工与材料', arch: 'chemical', weight: 0.18,
        stocks: [
          S('巴斯夫', 'BASF', 'BAS', 0.50, 1.1, { commodity: -0.15 }, '一体化化工，能源与原料成本是核心变量'),
          S('拜耳', 'Bayer', 'BAYN', 0.28, 0.95, null, '农化与医药并重，需求相对稳定'),
          S('科思创', 'Covestro', '1COV', 0.22, 1.2, { commodity: -0.15 }, '高分子材料，价差随能源与原料波动')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.18,
        stocks: [
          S('安联集团', 'Allianz', 'ALV', 0.40, 0.9, null, '保险与资管，投资收益率对利率敏感'),
          S('德意志银行', 'Deutsche Bank', 'DBK', 0.30, 1.15, null, '投行与商业银行业务并重'),
          S('慕尼黑再保险', 'Munich Re', 'MUV2', 0.30, 0.95, null, '再保险定价与巨灾损失为主要变量')
        ]
      },
      {
        name: '科技', arch: 'tech', weight: 0.20,
        stocks: [
          S('思爱普', 'SAP', 'SAP', 0.60, 1.0, { tech: 0.15 }, '企业软件龙头，云与 AI 功能带动订阅收入'),
          S('英飞凌', 'Infineon', 'IFX', 0.40, 1.25, { tech: 0.20 }, '功率与车规半导体，需求与工业、汽车周期相关')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.14,
        stocks: [
          S('莱茵集团', 'RWE', 'RWE', 0.45, 1.05, { commodity: 0.10 }, '能源转型与电力交易，燃料成本影响价差'),
          S('意昂集团', 'E.ON', 'EOAN', 0.55, 0.9, null, '电网与零售业务，利率敏感型防御股')
        ]
      },
      {
        name: '医疗保健', arch: 'healthcare', weight: 0.06,
        stocks: [
          S('费森尤斯', 'Fresenius', 'FRE', 0.50, 0.95, null, '透析与医院业务，需求刚性'),
          S('默克集团', 'Merck KGaA', 'MRK', 0.50, 1.0, null, '生命科学与显示材料并重')
        ]
      }
    ]
  },
  {
    id: 'jnb', city: '约翰内斯堡', en: 'Johannesburg', country: '南非', region: '非洲',
    lat: -26.20, lon: 28.05,
    index: { name: '富时/JSE 非洲全股指数', en: 'JSE All Share', venue: '约翰内斯堡证券交易所' },
    base: { rates: -0.35, trade: -0.20, tech: 0.05, commodity: 0.35 },
    sectors: [
      {
        name: '原材料', arch: 'mining', weight: 0.42,
        stocks: [
          S('黄金田', 'Gold Fields', 'GFI', 0.30, 1.0, { commodity: -0.25 }, '黄金价格主导，与能源价格相关性弱'),
          S('斯班尼-斯蒂尔沃特', 'Sibanye-Stillwater', 'SSW', 0.25, 1.25, { commodity: 0.15 }, '铂族金属与黄金，弹性高'),
          S('库姆巴铁矿', 'Kumba Iron Ore', 'KIO', 0.25, 1.1, { commodity: 0.25 }, '铁矿石价格与出口海运成本直接相关'),
          S('因帕拉铂业', 'Impala Platinum', 'IMP', 0.20, 1.2, { commodity: 0.10 }, '铂族金属需求与汽车催化剂用量相关')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.30,
        stocks: [
          S('第一兰德', 'FirstRand', 'FSR', 0.30, 1.0, null, '零售与商业银行，净息差对利率敏感'),
          S('标准银行', 'Standard Bank', 'SBK', 0.30, 1.05, null, '非洲业务覆盖广，贸易融资敞口大'),
          S('联合银行集团', 'Absa Group', 'ABG', 0.20, 1.1, null, '零售银行与投行业务并重'),
          S('莱利银行', 'Nedbank', 'NED', 0.20, 1.05, null, '公司银行与零售业务')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.14,
        stocks: [
          S('Shoprite 控股', 'Shoprite Holdings', 'SHP', 0.45, 0.9, null, '食品零售龙头，需求刚性'),
          S('虎牌公司', 'Tiger Brands', 'TBS', 0.30, 0.95, { commodity: -0.15 }, '食品加工，原料成本敏感'),
          S('伍尔沃斯', 'Woolworths Holdings', 'WHL', 0.25, 1.05, null, '服饰与食品零售，消费信心相关')
        ]
      },
      {
        name: '电信与科技', arch: 'telecom', weight: 0.14,
        stocks: [
          S('沃达康', 'Vodacom', 'VOD', 0.45, 0.9, null, '非洲移动通信，现金流稳定'),
          S('MTN 集团', 'MTN Group', 'MTN', 0.40, 1.1, null, '多国电信运营，汇率与通胀敏感'),
          S('纳斯帕斯', 'Naspers', 'NPN', 0.15, 1.35, { tech: 0.35 }, '持有互联网资产，估值与全球科技周期相关')
        ]
      }
    ]
  },
  {
    id: 'dxb', city: '迪拜', en: 'Dubai', country: '阿联酋', region: '中东',
    lat: 25.20, lon: 55.27,
    index: { name: '迪拜金融市场综合指数', en: 'DFMGI', venue: '迪拜金融市场' },
    base: { rates: -0.20, trade: -0.10, tech: 0.05, commodity: 0.40 },
    sectors: [
      {
        name: '银行', arch: 'financial', weight: 0.45,
        stocks: [
          S('阿联酋迪拜国民银行', 'Emirates NBD', 'ENBD', 0.45, 1.0, null, '海湾最大银行之一，净息差随美元利率变动'),
          S('迪拜伊斯兰银行', 'Dubai Islamic Bank', 'DIB', 0.30, 1.05, null, '伊斯兰金融业务，地产相关信贷占比高'),
          S('迪拜商业银行', 'Commercial Bank of Dubai', 'CBD', 0.25, 1.0, null, '公司银行与贸易融资为主')
        ]
      },
      {
        name: '房地产与建设', arch: 'realestate', weight: 0.25,
        stocks: [
          S('伊玛尔地产', 'Emaar Properties', 'EMAAR', 0.50, 1.1, null, '地标开发与酒店资产，利率与旅游需求敏感'),
          S('伊玛尔发展', 'Emaar Development', 'EMAARDEV', 0.25, 1.15, null, '住宅开发，预售与按揭利率直接相关'),
          S('联合地产', 'Union Properties', 'UPP', 0.25, 1.25, null, '地产开发与投资，杠杆率高')
        ]
      },
      {
        name: '运输与物流', arch: 'transport', weight: 0.15,
        stocks: [
          S('迪拜环球港务', 'DP World', 'DPW', 0.45, 1.0, { trade: -0.15 }, '全球港口与物流网络，货量与贸易成本直接相关'),
          S('阿拉美克斯', 'Aramex', 'ARMX', 0.30, 1.05, { trade: -0.10 }, '跨境快递与物流，贸易量敏感'),
          S('萨利克', 'Salik', 'SALIK', 0.25, 0.9, null, '道路收费特许经营，现金流稳定')
        ]
      },
      {
        name: '公用事业与消费', arch: 'utility', weight: 0.15,
        stocks: [
          S('赋能公司', 'Empower', 'EMPOWER', 0.35, 0.95, null, '区域供冷服务，长期合同为主'),
          S('塔布里德', 'Tabreed', 'TABREED', 0.25, 0.95, null, '区域供冷与能源服务，防御属性强'),
          S('塔拉巴特', 'Talabat', 'TALABAT', 0.40, 1.25, { tech: 0.15 }, '外卖与即时配送平台，消费与科技双属性')
        ]
      }
    ]
  },
  {
    id: 'bom', city: '孟买', en: 'Mumbai', country: '印度', region: '南亚',
    lat: 19.08, lon: 72.88,
    index: { name: '印度 Nifty 50 指数', en: 'Nifty 50', venue: '孟买证券交易所 / 印度国家证券交易所' },
    base: { rates: -0.45, trade: -0.15, tech: 0.15, commodity: -0.35 },
    sectors: [
      {
        name: '信息技术服务', arch: 'tech', weight: 0.18,
        stocks: [
          S('塔塔咨询服务', 'Tata Consultancy Services', 'TCS', 0.40, 1.0, null, '欧美 IT 外包为主，需求与客户 IT 预算相关'),
          S('印孚瑟斯', 'Infosys', 'INFY', 0.35, 1.05, { tech: 0.10 }, 'IT 服务与 AI 转型咨询'),
          S('威普罗', 'Wipro', 'WIPRO', 0.15, 1.1, null, 'IT 服务与产品业务'),
          S('HCL 科技', 'HCLTech', 'HCLTECH', 0.10, 1.05, null, '基础设施与软件服务')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.32,
        stocks: [
          S('HDFC 银行', 'HDFC Bank', 'HDFCBANK', 0.30, 1.0, null, '零售信贷龙头，净息差与信贷成本是核心'),
          S('印度工业信贷投资银行', 'ICICI Bank', 'ICICIBANK', 0.25, 1.05, null, '零售与公司银行并重'),
          S('印度国家银行', 'State Bank of India', 'SBIN', 0.20, 1.1, null, '国有大行，政策传导最直接'),
          S('科塔克银行', 'Kotak Mahindra Bank', 'KOTAKBANK', 0.15, 1.05, null, '零售与财富管理'),
          S('巴贾吉金融', 'Bajaj Finance', 'BAJFINANCE', 0.10, 1.3, null, '消费金融，利率与消费信贷需求高度敏感')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.14,
        stocks: [
          S('信实工业', 'Reliance Industries', 'RELIANCE', 0.55, 1.0, { commodity: 0.15 }, '炼化与石化一体化，原料成本与售价双向传导'),
          S('印度石油天然气公司', 'ONGC', 'ONGC', 0.25, 1.1, { commodity: 0.25 }, '上游勘探开发，油价弹性高'),
          S('印度石油公司', 'Indian Oil', 'IOC', 0.20, 0.95, null, '炼化与成品油零售，价差受政策影响')
        ]
      },
      {
        name: '汽车', arch: 'discretionary', weight: 0.12,
        stocks: [
          S('玛鲁蒂铃木', 'Maruti Suzuki', 'MARUTI', 0.40, 1.0, null, '印度乘用车龙头，销量与消费信贷相关'),
          S('塔塔汽车', 'Tata Motors', 'TATAMOTORS', 0.30, 1.25, { trade: -0.10 }, '乘用车与商用车并重，海外业务敞口'),
          S('马恒达', 'Mahindra & Mahindra', 'M&M', 0.30, 1.1, null, 'SUV 与农机业务')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.10,
        stocks: [
          S('印度斯坦联合利华', 'Hindustan Unilever', 'HINDUNILVR', 0.35, 0.8, null, '日化龙头，需求刚性'),
          S('印度烟草公司', 'ITC', 'ITC', 0.35, 0.8, null, '烟草与食品业务，现金流稳定'),
          S('雀巢印度', 'Nestlé India', 'NESTLEIND', 0.30, 0.85, null, '食品与饮品，定价权较强')
        ]
      },
      {
        name: '医疗保健', arch: 'healthcare', weight: 0.06,
        stocks: [
          S('太阳制药', 'Sun Pharmaceutical', 'SUNPHARMA', 0.55, 0.9, null, '仿制药与专科药，出口占比高'),
          S('迪维实验室', "Divi's Laboratories", 'DIVISLAB', 0.45, 1.0, null, '原料药与定制合成')
        ]
      },
      {
        name: '工业与基建', arch: 'industrial', weight: 0.08,
        stocks: [
          S('拉森特博洛', 'Larsen & Toubro', 'LT', 0.55, 1.05, null, '基建与工程总包，订单与政府投资相关'),
          S('超泰水泥', 'UltraTech Cement', 'ULTRACEMCO', 0.45, 1.0, { commodity: -0.10 }, '水泥需求与能源成本双重敏感')
        ]
      }
    ]
  },
  {
    id: 'sin', city: '新加坡', en: 'Singapore', country: '新加坡', region: '东南亚',
    lat: 1.28, lon: 103.85,
    index: { name: '海峡时报指数', en: 'Straits Times Index', venue: '新加坡交易所' },
    base: { rates: -0.35, trade: -0.15, tech: 0.20, commodity: -0.10 },
    sectors: [
      {
        name: '银行', arch: 'financial', weight: 0.45,
        stocks: [
          S('星展集团', 'DBS Group', 'D05', 0.38, 1.0, null, '区域财富管理与贸易融资，净息差敏感'),
          S('大华银行', 'United Overseas Bank', 'U11', 0.32, 1.05, null, '东南亚零售与商业银行'),
          S('华侨银行', 'Oversea-Chinese Banking Corp', 'O39', 0.30, 1.0, null, '财富管理与保险业务并重')
        ]
      },
      {
        name: '房地产', arch: 'realestate', weight: 0.18,
        stocks: [
          S('凯德投资', 'CapitaLand Investment', '9CI', 0.40, 1.05, null, '资产管理与持有型物业，利率敏感'),
          S('城市发展', 'City Developments', 'C09', 0.25, 1.15, null, '住宅与酒店开发，杠杆率较高'),
          S('丰树泛亚商业信托', 'Mapletree Pan Asia Commercial Trust', 'N2IU', 0.20, 1.0, null, '商业地产信托，分派率与利率直接相关'),
          S('凯德综合商业信托', 'CapitaLand Integrated Commercial Trust', 'C38U', 0.15, 0.95, null, '零售与办公物业，防御性较强')
        ]
      },
      {
        name: '工业与航运', arch: 'industrial', weight: 0.15,
        stocks: [
          S('新加坡航空', 'Singapore Airlines', 'C6L', 0.35, 1.15, { commodity: -0.25 }, '燃油成本与客运需求双重敏感'),
          S('扬子江船业', 'Yangzijiang Shipbuilding', 'BS6', 0.35, 1.1, { trade: -0.15 }, '造船订单与全球贸易量相关'),
          S('胜科工业', 'Sembcorp Industries', 'U96', 0.30, 1.0, { tech: 0.15 }, '能源与水务，数据中心供电为新增需求')
        ]
      },
      {
        name: '科技与工业电子', arch: 'tech', weight: 0.14,
        stocks: [
          S('新科工程', 'ST Engineering', 'S63', 0.55, 0.95, null, '航空工程与防务电子，订单稳定'),
          S('创业控股', 'Venture Corporation', 'V03', 0.45, 1.1, { trade: -0.15 }, '电子制造服务，供应链与关税敏感')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.08,
        stocks: [
          S('丰益国际', 'Wilmar International', 'F34', 0.60, 1.0, { commodity: 0.10 }, '农产品加工与贸易，原料价格与价差相关'),
          S('星狮集团', 'Fraser and Neave', 'F99', 0.40, 0.9, null, '食品饮料与地产，防御属性')
        ]
      }
    ]
  },
  {
    id: 'hkg', city: '中国香港', en: 'Hong Kong, China', country: '中国', region: '东亚',
    lat: 22.32, lon: 114.17,
    index: { name: '恒生指数', en: 'Hang Seng Index', venue: '香港交易所' },
    base: { rates: -0.45, trade: -0.25, tech: 0.25, commodity: -0.15 },
    sectors: [
      {
        name: '互联网科技', arch: 'internet', weight: 0.30,
        stocks: [
          S('腾讯控股', 'Tencent Holdings', '0700.HK', 0.30, 1.1, { tech: 0.15 }, '游戏与广告，AI 投入带动内容与广告效率'),
          S('阿里巴巴-W', 'Alibaba Group', '9988.HK', 0.25, 1.25, null, '电商与云计算，估值对折现率敏感'),
          S('美团-W', 'Meituan', '3690.HK', 0.25, 1.4, null, '本地生活与即时零售，消费需求敏感'),
          S('京东集团-SW', 'JD.com', '9618.HK', 0.20, 1.3, null, '自营零售，物流与供应链成本敏感')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.32,
        stocks: [
          S('汇丰控股', 'HSBC Holdings', '0005.HK', 0.25, 1.0, null, '港元与美元利率联动，净息差直接受益于高利率'),
          S('中国平安', 'Ping An Insurance', '2318.HK', 0.25, 1.1, null, '寿险与财险，投资收益率对利率敏感'),
          S('中国建设银行', 'China Construction Bank', '0939.HK', 0.20, 0.95, null, '内银龙头，净息差与资产质量为核心'),
          S('友邦保险', 'AIA Group', '1299.HK', 0.15, 1.0, null, '亚洲寿险，新业务价值与利率相关'),
          S('中国工商银行', 'ICBC', '1398.HK', 0.15, 0.9, null, '国有大行，估值低、股息高')
        ]
      },
      {
        name: '消费', arch: 'discretionary', weight: 0.15,
        stocks: [
          S('比亚迪股份', 'BYD Company', '1211.HK', 0.30, 1.2, null, '新能源汽车出口，关税与海外产能布局敏感'),
          S('安踏体育', 'ANTA Sports', '2020.HK', 0.25, 1.15, null, '运动服饰，需求与消费信心相关'),
          S('泡泡玛特', 'Pop Mart', '9992.HK', 0.20, 1.4, null, '潮玩出海，海外需求与贸易成本敏感'),
          S('银河娱乐', 'Galaxy Entertainment', '0027.HK', 0.25, 1.2, null, '博彩与旅游，客流与消费周期相关')
        ]
      },
      {
        name: '半导体与硬件', arch: 'semis', weight: 0.13,
        stocks: [
          S('中芯国际', 'SMIC', '0981.HK', 0.45, 1.3, null, '晶圆代工，产能利用率与资本开支高度相关'),
          S('华虹半导体', 'Hua Hong Semiconductor', '1347.HK', 0.30, 1.3, null, '特色工艺代工，功率与嵌入式存储为主'),
          S('小米集团-W', 'Xiaomi', '1810.HK', 0.25, 1.25, { tech: 0.10 }, '手机与 IoT，AI 与汽车业务为新增变量')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.10,
        stocks: [
          S('中国海洋石油', 'CNOOC', '0883.HK', 0.55, 1.05, { commodity: 0.25 }, '海上油气上游，油价弹性高'),
          S('中国石油股份', 'PetroChina', '0857.HK', 0.45, 0.95, { commodity: 0.20 }, '上游与炼化一体化')
        ]
      }
    ]
  },
  {
    id: 'sha', city: '上海', en: 'Shanghai', country: '中国', region: '东亚',
    lat: 31.23, lon: 121.47,
    index: { name: '沪深 300 指数', en: 'CSI 300', venue: '上海证券交易所 / 深圳证券交易所' },
    base: { rates: -0.35, trade: -0.25, tech: 0.20, commodity: -0.15 },
    sectors: [
      {
        name: '银行与金融', arch: 'financial', weight: 0.22,
        stocks: [
          S('招商银行', 'China Merchants Bank', '600036.SH', 0.30, 1.05, null, '零售银行标杆，净息差与财富管理收入敏感'),
          S('工商银行', 'ICBC', '601398.SH', 0.25, 0.9, null, '国有大行，估值低、股息高'),
          S('中国平安', 'Ping An', '601318.SH', 0.25, 1.1, null, '综合金融，投资端对利率与权益市场敏感'),
          S('中信证券', 'CITIC Securities', '600030.SH', 0.20, 1.3, null, '券商龙头，成交额与风险偏好驱动')
        ]
      },
      {
        name: '消费', arch: 'staples', weight: 0.17,
        stocks: [
          S('贵州茅台', 'Kweichow Moutai', '600519.SH', 0.40, 0.9, null, '高端白酒，需求与商务消费相关'),
          S('五粮液', 'Wuliangye', '000858.SZ', 0.25, 0.95, null, '浓香型白酒龙头，渠道库存为核心变量'),
          S('泸州老窖', 'Luzhou Laojiao', '000568.SZ', 0.15, 1.05, null, '高端与次高端并重'),
          S('伊利股份', 'Yili Industrial', '600887.SH', 0.20, 0.85, { commodity: -0.10 }, '乳制品，原料奶价格影响毛利率')
        ]
      },
      {
        name: '新能源与制造', arch: 'discretionary', weight: 0.19,
        stocks: [
          S('宁德时代', 'Contemporary Amperex Technology', '300750.SZ', 0.35, 1.25, { tech: 0.15 }, '动力与储能电池，海外订单受关税与本地化要求影响'),
          S('比亚迪', 'BYD', '002594.SZ', 0.30, 1.2, null, '整车与电池垂直一体化，出口占比提升'),
          S('隆基绿能', 'LONGi Green Energy', '601012.SH', 0.15, 1.3, { trade: -0.15 }, '光伏组件，产能过剩与贸易壁垒双重压力'),
          S('阳光电源', 'Sungrow Power Supply', '300274.SZ', 0.20, 1.3, { tech: 0.10 }, '储能逆变器，海外需求与汇率敏感')
        ]
      },
      {
        name: '科技与半导体', arch: 'semis', weight: 0.15,
        stocks: [
          S('中芯国际', 'SMIC', '688981.SH', 0.35, 1.3, null, '晶圆代工，产能利用率与资本开支高度相关'),
          S('寒武纪', 'Cambricon', '688256.SH', 0.20, 1.6, { tech: 0.35 }, '国产 AI 芯片，算力资本开支直接受益'),
          S('海康威视', 'Hikvision', '002415.SZ', 0.25, 1.05, { trade: -0.20 }, '安防设备，海外销售受出口管制影响'),
          S('中兴通讯', 'ZTE', '000063.SZ', 0.20, 1.15, null, '通信设备与算力服务器')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.06,
        stocks: [
          S('中国石油', 'PetroChina', '601857.SH', 0.50, 0.95, { commodity: 0.20 }, '上游与炼化一体化'),
          S('中国石化', 'Sinopec', '600028.SH', 0.50, 0.95, { commodity: 0.15 }, '炼化与化工为主，价差随油价波动')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.07,
        stocks: [
          S('长江电力', 'China Yangtze Power', '600900.SH', 0.55, 0.8, null, '水电龙头，现金流稳定、利率敏感'),
          S('华能国际', 'Huaneng Power', '600011.SH', 0.45, 1.05, { commodity: -0.20 }, '火电为主，燃料成本决定盈利')
        ]
      },
      {
        name: '医药', arch: 'healthcare', weight: 0.07,
        stocks: [
          S('恒瑞医药', 'Jiangsu Hengrui Pharmaceuticals', '600276.SH', 0.50, 1.05, null, '创新药研发，研发投入与医保谈判是核心'),
          S('迈瑞医疗', 'Mindray Bio-Medical Electronics', '300760.SZ', 0.50, 1.0, null, '医疗设备，海外收入占比提升')
        ]
      },
      {
        name: '工业', arch: 'industrial', weight: 0.07,
        stocks: [
          S('三一重工', 'Sany Heavy Industry', '600031.SH', 0.50, 1.15, null, '工程机械，基建与地产投资驱动'),
          S('中国中车', 'CRRC', '601766.SH', 0.50, 0.95, null, '轨交装备，订单与海外项目相关')
        ]
      }
    ]
  },
  {
    id: 'sel', city: '首尔', en: 'Seoul', country: '韩国', region: '东亚',
    lat: 37.57, lon: 126.98,
    index: { name: '韩国综合指数', en: 'KOSPI', venue: '韩国交易所' },
    base: { rates: -0.30, trade: -0.25, tech: 0.35, commodity: -0.20 },
    sectors: [
      {
        name: '半导体', arch: 'semis', weight: 0.35,
        stocks: [
          S('三星电子', 'Samsung Electronics', '005930.KS', 0.50, 1.05, { tech: 0.20 }, '存储与晶圆代工，HBM 与 AI 服务器需求直接受益'),
          S('SK 海力士', 'SK Hynix', '000660.KS', 0.32, 1.4, { tech: 0.35 }, '高带宽存储龙头，AI 算力资本开支弹性最高'),
          S('东部高科', 'DB HiTek', '000990.KS', 0.18, 1.2, null, '特色工艺代工，电源与显示驱动芯片')
        ]
      },
      {
        name: '汽车', arch: 'discretionary', weight: 0.18,
        stocks: [
          S('现代汽车', 'Hyundai Motor', '005380.KS', 0.45, 1.05, { trade: -0.15 }, '北美与欧洲出口占比高，关税直接冲击'),
          S('起亚', 'Kia', '000270.KS', 0.30, 1.1, { trade: -0.15 }, '与现代汽车共享平台，出口结构类似'),
          S('现代摩比斯', 'Hyundai Mobis', '012330.KS', 0.25, 1.0, null, '汽车零部件，配套需求相对稳定')
        ]
      },
      {
        name: '互联网', arch: 'internet', weight: 0.12,
        stocks: [
          S('NAVER', 'NAVER', '035420.KS', 0.55, 1.2, { tech: 0.20 }, '搜索与云业务，AI 投入推升成本与效率'),
          S('Kakao', 'Kakao', '035720.KS', 0.45, 1.3, null, '社交与金融平台，监管与竞争是主要变量')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.14,
        stocks: [
          S('KB 金融集团', 'KB Financial Group', '105560.KS', 0.35, 1.05, null, '韩国最大银行集团，净息差对利率敏感'),
          S('新韩金融集团', 'Shinhan Financial Group', '055550.KS', 0.35, 1.05, null, '零售与公司银行并重'),
          S('友利金融', 'Woori Financial', '316140.KS', 0.30, 1.1, null, '政策性业务占比高')
        ]
      },
      {
        name: '工业与造船', arch: 'industrial', weight: 0.13,
        stocks: [
          S('HD 现代重工', 'HD Hyundai Heavy Industries', '329180.KS', 0.40, 1.15, { trade: -0.10 }, '造船与海洋工程，订单与全球贸易量相关'),
          S('斗山能源', 'Doosan Enerbility', '034020.KS', 0.30, 1.2, { tech: 0.10 }, '核电与风电设备，能源转型订单驱动'),
          S('三星重工', 'Samsung Heavy Industries', '010140.KS', 0.30, 1.15, { trade: -0.10 }, '大型船舶与海工装备')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.08,
        stocks: [
          S('韩国人参公社', 'Korea Tobacco & Ginseng', '033780.KS', 0.50, 0.8, null, '烟草与人参制品，需求刚性'),
          S('农心', 'Nongshim', '004370.KS', 0.25, 0.9, { commodity: -0.10 }, '方便食品，原料成本影响毛利率'),
          S('CJ 第一制糖', 'CJ CheilJedang', '097950.KS', 0.25, 0.95, { commodity: -0.10 }, '食品与生物制药')
        ]
      }
    ]
  },
  {
    id: 'tyo', city: '东京', en: 'Tokyo', country: '日本', region: '东亚',
    lat: 35.68, lon: 139.69,
    index: { name: '日经 225 指数', en: 'Nikkei 225', venue: '东京证券交易所' },
    base: { rates: -0.30, trade: -0.20, tech: 0.20, commodity: -0.25 },
    sectors: [
      {
        name: '电子与半导体', arch: 'semis', weight: 0.28,
        stocks: [
          S('索尼集团', 'Sony Group', '6758.T', 0.25, 1.0, null, '游戏、影像与金融服务，业务分散'),
          S('东京电子', 'Tokyo Electron', '8035.T', 0.28, 1.35, { tech: 0.30 }, '晶圆制造设备，AI 产能扩张直接受益'),
          S('爱德万测试', 'Advantest', '6857.T', 0.22, 1.4, { tech: 0.35 }, '半导体测试设备，AI 芯片测试需求主导'),
          S('瑞萨电子', 'Renesas Electronics', '6723.T', 0.25, 1.2, null, '车规与工业芯片，需求与汽车周期相关')
        ]
      },
      {
        name: '汽车', arch: 'discretionary', weight: 0.18,
        stocks: [
          S('丰田汽车', 'Toyota Motor', '7203.T', 0.45, 0.95, { trade: -0.15 }, '全球产销与北美敞口，关税与汇率双重敏感'),
          S('本田汽车', 'Honda Motor', '7267.T', 0.28, 1.05, { trade: -0.15 }, '北美与亚洲市场为主'),
          S('日产汽车', 'Nissan Motor', '7201.T', 0.27, 1.2, { trade: -0.15 }, '经营杠杆高，销量波动放大')
        ]
      },
      {
        name: '机械与工业', arch: 'industrial', weight: 0.16,
        stocks: [
          S('发那科', 'Fanuc', '6954.T', 0.35, 1.1, { tech: 0.15 }, '工业机器人，工厂自动化资本开支驱动'),
          S('三菱重工', 'Mitsubishi Heavy Industries', '7011.T', 0.30, 1.0, null, '防务与能源装备，订单周期长'),
          S('迪思科', 'Disco', '6146.T', 0.35, 1.3, { tech: 0.20 }, '晶圆切割与研磨设备，AI 芯片产能受益')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.14,
        stocks: [
          S('三菱日联金融集团', 'Mitsubishi UFJ Financial Group', '8306.T', 0.40, 1.0, null, '日本最大银行，净息差随政策利率回升改善'),
          S('三井住友金融集团', 'Sumitomo Mitsui Financial Group', '8316.T', 0.35, 1.05, null, '零售与公司银行并重'),
          S('瑞穗金融集团', 'Mizuho Financial Group', '8411.T', 0.25, 1.05, null, '投行与商业银行')
        ]
      },
      {
        name: '贸易与航运', arch: 'shipping', weight: 0.12,
        stocks: [
          S('三菱商事', 'Mitsubishi Corp', '8058.T', 0.35, 1.0, { commodity: 0.20 }, '资源与能源贸易，商品价格直接传导'),
          S('伊藤忠商事', 'Itochu', '8001.T', 0.35, 1.0, { commodity: 0.15 }, '纺织与资源贸易，非资源业务占比较高'),
          S('日本邮船', 'Nippon Yusen', '9101.T', 0.30, 1.15, { trade: -0.15 }, '海运与物流，运价与货量双重敏感')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.07,
        stocks: [
          S('迅销', 'Fast Retailing', '9983.T', 0.60, 1.0, { trade: -0.10 }, '优衣库全球门店，供应链与汇率敏感'),
          S('朝日集团', 'Asahi Group Holdings', '2502.T', 0.40, 0.85, null, '啤酒与饮料，需求相对刚性')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.05,
        stocks: [
          S('东京电力', 'Tokyo Electric Power', '9501.T', 0.50, 1.05, { commodity: -0.15 }, '核电重启与燃料成本共同影响'),
          S('关西电力', 'Kansai Electric Power', '9503.T', 0.50, 1.0, { commodity: -0.15 }, '核电占比高，燃料成本敏感')
        ]
      }
    ]
  },
  {
    id: 'syd', city: '悉尼', en: 'Sydney', country: '澳大利亚', region: '大洋洲',
    lat: -33.87, lon: 151.21,
    index: { name: '标普/澳证 200 指数', en: 'S&P/ASX 200', venue: '澳大利亚证券交易所' },
    base: { rates: -0.35, trade: -0.15, tech: 0.05, commodity: 0.35 },
    sectors: [
      {
        name: '原材料', arch: 'mining', weight: 0.28,
        stocks: [
          S('必和必拓', 'BHP Group', 'BHP', 0.38, 1.0, { commodity: 0.25 }, '铁矿石与铜，中国需求是核心变量'),
          S('力拓', 'Rio Tinto', 'RIO', 0.30, 1.05, { commodity: 0.25 }, '铁矿石与铝，产量与价格双驱动'),
          S('福特斯库', 'Fortescue', 'FMG', 0.32, 1.3, { commodity: 0.35 }, '纯铁矿石生产商，弹性最高')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.30,
        stocks: [
          S('澳大利亚联邦银行', 'Commonwealth Bank of Australia', 'CBA', 0.35, 1.0, null, '房贷龙头，按揭利率与信贷需求敏感'),
          S('麦格理集团', 'Macquarie Group', 'MQG', 0.25, 1.2, null, '资产管理与投行，市场活跃度驱动'),
          S('澳大利亚国民银行', 'National Australia Bank', 'NAB', 0.20, 1.05, null, '商业信贷占比高'),
          S('西太平洋银行', 'Westpac Banking Corp', 'WBC', 0.20, 1.05, null, '零售银行与房贷业务')
        ]
      },
      {
        name: '能源', arch: 'energy', weight: 0.12,
        stocks: [
          S('伍德赛德能源', 'Woodside Energy', 'WDS', 0.60, 1.05, { commodity: 0.20 }, 'LNG 与海上油气，气价与油价双敏感'),
          S('桑托斯', 'Santos', 'STO', 0.40, 1.15, { commodity: 0.25 }, '天然气与原油，弹性更高')
        ]
      },
      {
        name: '医疗保健', arch: 'healthcare', weight: 0.12,
        stocks: [
          S('CSL', 'CSL', 'CSL', 0.50, 0.9, null, '血浆制品与疫苗，需求刚性'),
          S('科利耳', 'Cochlear', 'COH', 0.25, 1.0, null, '人工耳蜗，渗透率提升驱动'),
          S('瑞思迈', 'ResMed', 'RMD', 0.25, 1.05, null, '呼吸机与睡眠设备')
        ]
      },
      {
        name: '消费与运输', arch: 'discretionary', weight: 0.10,
        stocks: [
          S('沃尔沃斯', 'Woolworths Group', 'WOW', 0.30, 0.8, null, '食品零售，防御属性强'),
          S('科尔斯', 'Coles', 'COL', 0.25, 0.8, null, '食品零售，需求刚性'),
          S('澳航', 'Qantas', 'QAN', 0.20, 1.3, { commodity: -0.30 }, '燃油成本与客运需求双重敏感'),
          S('哈维诺曼', 'Harvey Norman', 'HVN', 0.25, 1.1, null, '家居零售，地产周期相关')
        ]
      },
      {
        name: '科技', arch: 'tech', weight: 0.08,
        stocks: [
          S('Xero', 'Xero', 'XRO', 0.35, 1.3, { tech: 0.15 }, '中小企业财务 SaaS，高估值成长'),
          S('电脑共享', 'Computershare', 'CPU', 0.35, 1.0, null, '股权登记与过户服务，利率敏感'),
          S('怀斯泰克', 'WiseTech Global', 'WTC', 0.30, 1.25, { tech: 0.15 }, '物流软件，贸易量与数字化驱动')
        ]
      }
    ]
  },
  {
    id: 'sao', city: '圣保罗', en: 'São Paulo', country: '巴西', region: '拉美',
    lat: -23.55, lon: -46.63,
    index: { name: '圣保罗证交所指数', en: 'Ibovespa', venue: '巴西证券交易所' },
    base: { rates: -0.40, trade: -0.20, tech: 0.05, commodity: 0.30 },
    sectors: [
      {
        name: '能源', arch: 'energy', weight: 0.22,
        stocks: [
          S('巴西国家石油公司', 'Petrobras', 'PETR4', 0.65, 1.1, { commodity: 0.25 }, '深水油气产量领先，油价与燃料政策双敏感'),
          S('乌尔特拉帕尔', 'Ultrapar', 'UGPA3', 0.35, 0.95, null, '燃料分销与仓储，价差相对稳定')
        ]
      },
      {
        name: '原材料', arch: 'mining', weight: 0.18,
        stocks: [
          S('淡水河谷', 'Vale', 'VALE3', 0.65, 1.1, { commodity: 0.30 }, '铁矿石与镍，中国需求与海运成本直接相关'),
          S('盖尔道', 'Gerdau', 'GGBR4', 0.35, 1.1, { commodity: 0.15 }, '长材钢铁，基建与地产需求驱动')
        ]
      },
      {
        name: '金融', arch: 'financial', weight: 0.28,
        stocks: [
          S('伊塔乌联合银行', 'Itaú Unibanco', 'ITUB4', 0.35, 1.0, null, '巴西最大私人银行，净息差与信用成本核心'),
          S('布拉德斯科银行', 'Bradesco', 'BBDC4', 0.30, 1.05, null, '零售银行与保险业务'),
          S('巴西银行', 'Banco do Brasil', 'BBAS3', 0.20, 1.1, null, '国有银行，政策传导直接'),
          S('巴西证券交易所', 'B3', 'B3SA3', 0.15, 1.15, null, '交易与登记基础设施，成交量驱动')
        ]
      },
      {
        name: '公用事业', arch: 'utility', weight: 0.14,
        stocks: [
          S('巴西电力', 'Eletrobras', 'ELET3', 0.55, 1.05, null, '水电与输电资产，利率敏感'),
          S('CPFL 能源', 'CPFL Energia', 'CPL', 0.45, 1.0, null, '配电与新能源，监管回报率决定盈利')
        ]
      },
      {
        name: '必需消费', arch: 'staples', weight: 0.12,
        stocks: [
          S('安海斯-布希英博', 'Ambev', 'ABEV3', 0.45, 0.85, { commodity: -0.10 }, '饮料龙头，原料与包装成本敏感'),
          S('巴西食品', 'BRF', 'BRFS3', 0.25, 1.05, { commodity: -0.10 }, '肉制品与出口，饲料成本与汇率相关'),
          S('阿萨伊', 'Assaí', 'ASAI3', 0.30, 1.0, null, '批发零售，需求与通胀相关')
        ]
      },
      {
        name: '航空运输', arch: 'transport', weight: 0.06,
        stocks: [
          S('蓝色航空', 'Azul', 'AZUL4', 0.50, 1.4, { commodity: -0.30 }, '燃油成本占比高，经营杠杆大'),
          S('高尔航空', 'Gol', 'GOLL4', 0.50, 1.45, { commodity: -0.30 }, '国内航线为主，燃油与汇率双敏感')
        ]
      }
    ]
  }
];

// 事件源（预设机构/基准所在地）
export const SOURCES = {
  fed: { id: 'fed', name: '美联储', place: '华盛顿', lat: 38.90, lon: -77.04, note: '美国联邦储备委员会', home: ['美国'], region: '北美' },
  ecb: { id: 'ecb', name: '欧洲央行', place: '法兰克福', lat: 50.11, lon: 8.68, note: '欧洲中央银行', home: ['德国'], region: '欧洲' },
  boe: { id: 'boe', name: '英格兰银行', place: '伦敦', lat: 51.51, lon: -0.13, note: '英国中央银行', home: ['英国'], region: '欧洲' },
  boj: { id: 'boj', name: '日本银行', place: '东京', lat: 35.68, lon: 139.69, note: '日本中央银行', home: ['日本'], region: '东亚' },
  pboc: { id: 'pboc', name: '中国人民银行', place: '北京', lat: 39.90, lon: 116.41, note: '中国中央银行', home: ['中国'], region: '东亚' },
  brent: { id: 'brent', name: '布伦特原油基准', place: '北海', lat: 57.50, lon: 2.00, note: '北海布伦特基准油' },
  wti: { id: 'wti', name: 'WTI 原油基准', place: '库欣', lat: 35.95, lon: -96.77, note: '美国西得克萨斯中质原油' },
  gulf: { id: 'gulf', name: '海湾产油区', place: '波斯湾', lat: 25.50, lon: 49.50, note: '中东主要产油国' },
  valley: { id: 'valley', name: '硅谷', place: '旧金山湾区', lat: 37.39, lon: -122.08, note: 'AI 资本开支主要发起地' },
  wto: { id: 'wto', name: '世界贸易组织', place: '日内瓦', lat: 46.20, lon: 6.14, note: '多边贸易规则协调' },
  usgov: { id: 'usgov', name: '美国政府', place: '华盛顿', lat: 38.90, lon: -77.04, note: '美国贸易与产业政策' },
  cngov: { id: 'cngov', name: '中国政府', place: '北京', lat: 39.90, lon: 116.41, note: '中国贸易与产业政策' },
  brussels: { id: 'brussels', name: '欧盟委员会', place: '布鲁塞尔', lat: 50.85, lon: 4.35, note: '欧盟贸易政策' },
  delhi: { id: 'delhi', name: '印度政府', place: '新德里', lat: 28.61, lon: 77.21, note: '印度贸易与产业政策' },
  brasilia: { id: 'brasilia', name: '巴西政府', place: '巴西利亚', lat: -15.79, lon: -47.88, note: '巴西贸易与产业政策' }
};

// 利率传导系数：美元政策利率变动对各市场的传导强弱（1 = 完全传导）
// 依据：货币联盟、汇率盯住制度与美元融资敞口
export const RATE_LINK = {
  ny: 1.0, tor: 0.9, lon: 0.8, fra: 0.65, jnb: 0.75, dxb: 0.9, bom: 0.75,
  sin: 0.85, hkg: 1.0, sha: 0.7, sel: 0.7, tyo: 0.65, syd: 0.8, sao: 0.8
};
