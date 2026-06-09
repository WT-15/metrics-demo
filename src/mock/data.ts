import type { Metric, CatalogSource, LandingTarget, WarehouseTable } from '../types/metric';
import { MetricCategory, AggregationType, FormulaOperator, MetricGranularity, LandingStatus, WarehouseLayer } from '../types/metric';
import { generateMetricSql, generateMaterializedSql } from '../utils/sqlGenerator';

const STORAGE_KEY = 'metrics-demo-data';

export const dataCatalog: CatalogSource[] = [
  {
    source: 'MySQL - ecommerce_db',
    tables: [
      {
        name: 'orders', displayName: '订单表',
        columns: [
          { name: 'id', displayName: '订单ID' }, { name: 'amount', displayName: '订单金额' },
          { name: 'user_id', displayName: '用户ID' }, { name: 'status', displayName: '订单状态' },
          { name: 'region', displayName: '所属区域' }, { name: 'created_at', displayName: '创建时间' },
        ],
      },
      {
        name: 'users', displayName: '用户表',
        columns: [
          { name: 'id', displayName: '用户ID' }, { name: 'email', displayName: '邮箱' },
          { name: 'region', displayName: '所属区域' }, { name: 'registered_at', displayName: '注册时间' },
        ],
      },
      {
        name: 'order_items', displayName: '订单明细表',
        columns: [
          { name: 'id', displayName: '明细ID' }, { name: 'order_id', displayName: '订单ID' },
          { name: 'product_id', displayName: '商品ID' }, { name: 'quantity', displayName: '数量' },
          { name: 'price', displayName: '单价' }, { name: 'cost', displayName: '成本' },
        ],
      },
      {
        name: 'refunds', displayName: '退款表',
        columns: [
          { name: 'id', displayName: '退款ID' }, { name: 'order_id', displayName: '订单ID' },
          { name: 'amount', displayName: '退款金额' }, { name: 'created_at', displayName: '退款时间' },
        ],
      },
    ],
  },
  {
    source: 'MySQL - analytics_db',
    tables: [
      {
        name: 'daily_active_users', displayName: '日活用户表',
        columns: [
          { name: 'date', displayName: '日期' }, { name: 'user_count', displayName: '活跃用户数' },
          { name: 'platform', displayName: '平台' },
        ],
      },
      {
        name: 'page_events', displayName: '页面事件表',
        columns: [
          { name: 'event_id', displayName: '事件ID' }, { name: 'user_id', displayName: '用户ID' },
          { name: 'event_type', displayName: '事件类型' }, { name: 'page_url', displayName: '页面URL' },
          { name: 'created_at', displayName: '事件时间' },
        ],
      },
    ],
  },
];

function genSql(m: Metric, all: Metric[]): string {
  try { return generateMetricSql(m, all); } catch { return '-- 生成失败'; }
}

function baseMetrics(): Metric[] {
  const list: Metric[] = [
    // ═══ 原子指标 ═══
    {
      id: 'a1', name: 'totalOrderAmount', displayName: '订单总额',
      description: '所有已完成订单的金额总和。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - ecommerce_db', tableName: 'orders', tableDisplayName: '订单表',
      columnName: 'amount', aggregation: AggregationType.Sum,
      granularity: MetricGranularity.Day, unitOfMeasurement: '元',
      owners: ['数据分析团队'], tags: ['交易', '原子指标'], glossaryTerms: ['订单金额'],
      version: 1.0, createdAt: '2025-06-01T08:00:00Z', updatedAt: '2026-01-15T10:00:00Z',
    },
    {
      id: 'a2', name: 'totalOrderCount', displayName: '订单数',
      description: '已完成订单的总笔数。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - ecommerce_db', tableName: 'orders', tableDisplayName: '订单表',
      columnName: 'id', aggregation: AggregationType.Count,
      granularity: MetricGranularity.Day, unitOfMeasurement: '笔',
      owners: ['数据分析团队'], tags: ['交易', '原子指标'], glossaryTerms: ['订单数'],
      version: 1.0, createdAt: '2025-06-01T08:00:00Z', updatedAt: '2026-01-15T10:00:00Z',
    },
    {
      id: 'a3', name: 'totalVisitors', displayName: '访问用户数',
      description: '访问网站的独立用户数。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - analytics_db', tableName: 'page_events', tableDisplayName: '页面事件表',
      columnName: 'user_id', aggregation: AggregationType.DistinctCount,
      granularity: MetricGranularity.Day, unitOfMeasurement: '人',
      owners: ['增长团队'], tags: ['流量', '原子指标'], glossaryTerms: ['UV'],
      version: 1.0, createdAt: '2025-07-10T09:00:00Z', updatedAt: '2026-02-20T11:00:00Z',
    },
    {
      id: 'a4', name: 'orderingUsers', displayName: '下单用户数',
      description: '有过下单行为的独立用户数。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - ecommerce_db', tableName: 'orders', tableDisplayName: '订单表',
      columnName: 'user_id', aggregation: AggregationType.DistinctCount,
      granularity: MetricGranularity.Day, unitOfMeasurement: '人',
      owners: ['增长团队'], tags: ['交易', '原子指标'], glossaryTerms: ['下单用户'],
      version: 1.0, createdAt: '2025-07-10T09:00:00Z', updatedAt: '2026-02-20T11:00:00Z',
    },
    {
      id: 'a5', name: 'totalRefundAmount', displayName: '退款总额',
      description: '所有退款订单的金额总和。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - ecommerce_db', tableName: 'refunds', tableDisplayName: '退款表',
      columnName: 'amount', aggregation: AggregationType.Sum,
      granularity: MetricGranularity.Day, unitOfMeasurement: '元',
      owners: ['客服团队'], tags: ['交易', '原子指标'], glossaryTerms: ['退款'],
      version: 1.0, createdAt: '2025-08-01T08:00:00Z', updatedAt: '2026-03-10T09:00:00Z',
    },
    {
      id: 'a6', name: 'totalCost', displayName: '成本总额',
      description: '所有已售商品的成本总和，取自订单明细表的 cost 字段。',
      category: MetricCategory.Atomic,
      dataSource: 'MySQL - ecommerce_db', tableName: 'order_items', tableDisplayName: '订单明细表',
      columnName: 'cost', aggregation: AggregationType.Sum,
      granularity: MetricGranularity.Day, unitOfMeasurement: '元',
      owners: ['财务团队'], tags: ['财务', '原子指标'], glossaryTerms: ['成本'],
      version: 1.0, createdAt: '2025-09-01T08:00:00Z', updatedAt: '2026-03-01T10:00:00Z',
    },

    // ═══ 派生指标 ═══
    {
      id: 'd1', name: 'q4SouthChinaOrderAmount', displayName: 'Q4华南区订单总额',
      description: '基于订单总额原子指标，圈定Q4 + 华南区域。',
      category: MetricCategory.Derived,
      sourceMetricId: 'a1', sourceMetricName: '订单总额',
      modifiers: ['华南区'], timePeriod: 'Q4',
      dataSource: 'MySQL - ecommerce_db', tableName: 'orders', tableDisplayName: '订单表', columnName: 'amount',
      granularity: MetricGranularity.Quarter, unitOfMeasurement: '元',
      owners: ['华南区运营团队'], tags: ['区域', '派生指标'], glossaryTerms: ['区域营收'],
      version: 1.0, createdAt: '2025-09-01T08:00:00Z', updatedAt: '2026-04-10T14:00:00Z',
    },
    {
      id: 'd2', name: 'thisMonthNewUserOrders', displayName: '本月新用户订单数',
      description: '基于订单数原子指标，圈定当月 + 新用户。',
      category: MetricCategory.Derived,
      sourceMetricId: 'a2', sourceMetricName: '订单数',
      modifiers: ['新用户'], timePeriod: '当月',
      dataSource: 'MySQL - ecommerce_db', tableName: 'orders', tableDisplayName: '订单表', columnName: 'id',
      granularity: MetricGranularity.Month, unitOfMeasurement: '笔',
      owners: ['用户运营团队'], tags: ['用户', '派生指标'], glossaryTerms: ['新用户转化'],
      version: 1.0, createdAt: '2025-10-15T10:00:00Z', updatedAt: '2026-05-01T09:00:00Z',
    },

    // ═══ 衍生指标（含多步公式） ═══
    {
      id: 'v1', name: 'averageOrderValue', displayName: '客单价',
      description: '每笔订单的平均金额。公式：订单总额 ÷ 订单数。',
      category: MetricCategory.Derivative,
      formulaSteps: [
        {
          id: 's1', leftRef: 'a1', leftLabel: '订单总额',
          operator: FormulaOperator.Divide,
          rightType: 'metric', rightRef: 'a2', rightLabel: '订单数',
        },
      ],
      formulaDisplay: '(订单总额 ÷ 订单数)',
      granularity: MetricGranularity.Day, unitOfMeasurement: '元',
      owners: ['电商团队'], tags: ['电商', '衍生指标', 'KPI'], glossaryTerms: ['AOV', '客单价'],
      version: 1.2, createdAt: '2025-08-15T10:00:00Z', updatedAt: '2026-03-20T14:30:00Z',
    },
    {
      id: 'v2', name: 'conversionRate', displayName: '下单转化率',
      description: '访问用户中实际下单的比例。公式：下单用户数 ÷ 访问用户数 × 100%。',
      category: MetricCategory.Derivative,
      formulaSteps: [
        {
          id: 's1', leftRef: 'a4', leftLabel: '下单用户数',
          operator: FormulaOperator.Divide,
          rightType: 'metric', rightRef: 'a3', rightLabel: '访问用户数',
        },
        {
          id: 's2', leftRef: 's1', leftLabel: '下单率',
          operator: FormulaOperator.Multiply,
          rightType: 'literal', rightValue: '100',
        },
      ],
      formulaDisplay: '(下单用户数 ÷ 访问用户数) × 100',
      granularity: MetricGranularity.Day, unitOfMeasurement: '%',
      owners: ['增长团队'], tags: ['增长', '衍生指标', 'KPI'], glossaryTerms: ['转化率', '漏斗'],
      version: 2.0, createdAt: '2024-11-01T10:00:00Z', updatedAt: '2026-05-15T13:00:00Z',
    },
    {
      id: 'v3', name: 'grossProfitRate', displayName: '毛利率',
      description: '毛利占订单总额的比例。公式：(订单总额 - 成本总额) ÷ 订单总额 × 100%。',
      category: MetricCategory.Derivative,
      formulaSteps: [
        {
          id: 's1', leftRef: 'a1', leftLabel: '订单总额',
          operator: FormulaOperator.Subtract,
          rightType: 'metric', rightRef: 'a6', rightLabel: '成本总额',
        },
        {
          id: 's2', leftRef: 's1', leftLabel: '毛利额',
          operator: FormulaOperator.Divide,
          rightType: 'metric', rightRef: 'a1', rightLabel: '订单总额',
        },
        {
          id: 's3', leftRef: 's2', leftLabel: '毛利率(小数)',
          operator: FormulaOperator.Multiply,
          rightType: 'literal', rightValue: '100',
        },
      ],
      formulaDisplay: '((订单总额 - 成本总额) ÷ 订单总额) × 100',
      granularity: MetricGranularity.Day, unitOfMeasurement: '%',
      owners: ['财务团队'], tags: ['财务', '衍生指标', 'KPI'], glossaryTerms: ['毛利率'],
      version: 1.0, createdAt: '2026-01-01T08:00:00Z', updatedAt: '2026-05-01T09:00:00Z',
    },
  ];

  // Generate SQL for all metrics
  return list.map((m) => ({ ...m, generatedSql: genSql(m, list) }));
}

const defaultMetrics = baseMetrics();

function loadMetrics(): Metric[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : defaultMetrics;
  } catch { return defaultMetrics; }
}

function saveMetrics(metrics: Metric[]): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(metrics)); } catch { /* ignore */ }
}

let metrics: Metric[] = loadMetrics();

// Re-generate SQL for all loaded metrics (handles old localStorage data)
metrics = metrics.map((m) => ({ ...m, generatedSql: generateMetricSql(m, metrics) }));
saveMetrics(metrics);

export function getMetrics(): Metric[] { return metrics; }
export function getMetricById(id: string): Metric | undefined { return metrics.find((m) => m.id === id); }

export function getCategoryLabel(cat: string): string {
  const m: Record<string, string> = { atomic: '原子指标', derived: '派生指标', derivative: '衍生指标' };
  return m[cat] || cat;
}

export function getAggregationLabel(agg: string): string {
  const m: Record<string, string> = {
    COUNT: '计数', SUM: '求和', AVG: '平均值', MAX: '最大值', MIN: '最小值', DISTINCT_COUNT: '去重计数',
  };
  return m[agg] || agg;
}

export function getOperatorSymbol(op: string): string {
  const m: Record<string, string> = { ADD: '+', SUBTRACT: '−', MULTIPLY: '×', DIVIDE: '÷' };
  return m[op] || op;
}

export function getOperatorLabel(op: string): string {
  const m: Record<string, string> = { ADD: '加', SUBTRACT: '减', MULTIPLY: '乘', DIVIDE: '除' };
  return m[op] || op;
}

export function addMetric(metric: Metric): void {
  metric.generatedSql = generateMetricSql(metric, metrics);
  metrics.unshift(metric);
  saveMetrics(metrics);
}

export function updateMetric(id: string, data: Partial<Metric>): Metric | undefined {
  const i = metrics.findIndex((m) => m.id === id);
  if (i === -1) return undefined;
  metrics[i] = { ...metrics[i], ...data, version: Math.round((metrics[i].version + 0.1) * 10) / 10, updatedAt: new Date().toISOString() };
  metrics[i].generatedSql = generateMetricSql(metrics[i], metrics);
  saveMetrics(metrics);
  return metrics[i];
}

export function deleteMetric(id: string): boolean {
  const i = metrics.findIndex((m) => m.id === id);
  if (i === -1) return false;
  metrics.splice(i, 1);
  saveMetrics(metrics);
  return true;
}

export function resetToDefaults(): void {
  metrics = [...defaultMetrics];
  saveMetrics(metrics);
}

// ═════════════════════════════════════════════════
// Landing Target Store
// ═════════════════════════════════════════════════

const LANDING_KEY = 'metrics-demo-landing-data';

const defaultLandings: LandingTarget[] = [
  {
    id: 'l1', metricId: 'a1', metricName: 'totalOrderAmount', metricDisplayName: '订单总额',
    layer: WarehouseLayer.DWS, domain: '交易域',
    targetTable: 'dws_trade_daily_metrics', targetColumn: 'order_amount',
    scheduleCron: '0 2 * * *', scheduleDesc: '每天凌晨2点，T+1',
    materializedSql: '', status: LandingStatus.Active,
    version: 1.0, createdAt: '2025-06-01T08:00:00Z', updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: 'l2', metricId: 'a2', metricName: 'totalOrderCount', metricDisplayName: '订单数',
    layer: WarehouseLayer.DWS, domain: '交易域',
    targetTable: 'dws_trade_daily_metrics', targetColumn: 'order_cnt',
    scheduleCron: '0 2 * * *', scheduleDesc: '每天凌晨2点，T+1',
    materializedSql: '', status: LandingStatus.Active,
    version: 1.0, createdAt: '2025-06-01T08:00:00Z', updatedAt: '2026-01-15T10:00:00Z',
  },
  {
    id: 'l3', metricId: 'a1', metricName: 'totalOrderAmount', metricDisplayName: '订单总额',
    layer: WarehouseLayer.ADS, domain: '管理驾驶舱',
    targetTable: 'ads_mgmt_monthly', targetColumn: 'monthly_revenue',
    scheduleCron: '0 3 1 * *', scheduleDesc: '每月1号凌晨3点，T+1',
    materializedSql: '', status: LandingStatus.Active,
    version: 1.0, createdAt: '2025-07-01T08:00:00Z', updatedAt: '2026-02-01T10:00:00Z',
  },
  {
    id: 'l4', metricId: 'v1', metricName: 'averageOrderValue', metricDisplayName: '客单价',
    layer: WarehouseLayer.ADS, domain: '管理驾驶舱',
    targetTable: 'ads_mgmt_monthly', targetColumn: 'avg_order_value',
    scheduleCron: '0 3 1 * *', scheduleDesc: '每月1号凌晨3点，T+1',
    materializedSql: '', status: LandingStatus.Active,
    version: 1.0, createdAt: '2025-08-15T10:00:00Z', updatedAt: '2026-03-20T14:30:00Z',
  },
  {
    id: 'l5', metricId: 'v3', metricName: 'grossProfitRate', metricDisplayName: '毛利率',
    layer: WarehouseLayer.DWS, domain: '财务域',
    targetTable: 'dws_finance_daily_metrics', targetColumn: 'gross_margin',
    scheduleCron: '0 2 * * *', scheduleDesc: '每天凌晨2点，T+1',
    materializedSql: '', status: LandingStatus.Pending,
    version: 0.5, createdAt: '2026-01-01T08:00:00Z', updatedAt: '2026-05-01T09:00:00Z',
  },
  {
    id: 'l6', metricId: 'v2', metricName: 'conversionRate', metricDisplayName: '下单转化率',
    layer: WarehouseLayer.ADS, domain: '管理驾驶舱',
    targetTable: 'ads_mgmt_monthly', targetColumn: 'conversion_rate',
    scheduleCron: '0 3 1 * *', scheduleDesc: '每月1号凌晨3点，T+1',
    materializedSql: '', status: LandingStatus.Pending,
    version: 0.3, createdAt: '2026-02-01T08:00:00Z', updatedAt: '2026-05-01T09:00:00Z',
  },
];

function loadLandings(): LandingTarget[] {
  try {
    const stored = localStorage.getItem(LANDING_KEY);
    return stored ? JSON.parse(stored) : defaultLandings;
  } catch { return defaultLandings; }
}

function saveLandings(landings: LandingTarget[]): void {
  try { localStorage.setItem(LANDING_KEY, JSON.stringify(landings)); } catch { /* ignore */ }
}

let landings: LandingTarget[] = loadLandings();
landings = landings.map((l) => ({
  ...l,
  materializedSql: l.materializedSql || generateMaterializedSql(l, getMetricById(l.metricId)),
}));
saveLandings(landings);

export function getLandings(): LandingTarget[] { return landings; }

export function getLandingsByMetricId(metricId: string): LandingTarget[] {
  return landings.filter((l) => l.metricId === metricId);
}

export function getLandingById(id: string): LandingTarget | undefined {
  return landings.find((l) => l.id === id);
}

export function addLanding(landing: LandingTarget): void {
  landing.materializedSql = landing.materializedSql || generateMaterializedSql(landing, getMetricById(landing.metricId));
  landings.unshift(landing);
  saveLandings(landings);
}

export function updateLanding(id: string, data: Partial<LandingTarget>): LandingTarget | undefined {
  const i = landings.findIndex((l) => l.id === id);
  if (i === -1) return undefined;
  landings[i] = { ...landings[i], ...data, version: Math.round((landings[i].version + 0.1) * 10) / 10, updatedAt: new Date().toISOString() };
  landings[i].materializedSql = generateMaterializedSql(landings[i], getMetricById(landings[i].metricId));
  saveLandings(landings);
  return landings[i];
}

export function deleteLanding(id: string): boolean {
  const i = landings.findIndex((l) => l.id === id);
  if (i === -1) return false;
  landings.splice(i, 1);
  saveLandings(landings);
  return true;
}

export function getLayerLabel(layer: string): string {
  const m: Record<string, string> = { DWS: 'DWS 汇总层', ADS: 'ADS 应用层' };
  return m[layer] || layer;
}

export function getStatusLabel(status: string): string {
  const m: Record<string, string> = { active: '已生效', pending: '待部署', deprecated: '已废弃' };
  return m[status] || status;
}

export const DEFAULT_DOMAINS = ['交易域', '用户域', '财务域', '流量域'];

export const DOMAIN_EN_MAP: Record<string, string> = {
  '交易域': 'trade', '用户域': 'user', '财务域': 'finance',
  '流量域': 'traffic', '管理驾驶舱': 'mgmt',
};

export const warehouseTables: WarehouseTable[] = [
  {
    name: 'dws_trade_daily_metrics', layer: WarehouseLayer.DWS, domain: '交易域', freq: 'daily',
    columns: [
      { name: 'order_amount', displayName: '订单金额', type: 'DECIMAL(18,2)' },
      { name: 'order_cnt', displayName: '订单数', type: 'BIGINT' },
      { name: 'refund_amount', displayName: '退款金额', type: 'DECIMAL(18,2)' },
      { name: 'dt', displayName: '数据日期', type: 'DATE' },
    ],
  },
  {
    name: 'dws_trade_monthly_metrics', layer: WarehouseLayer.DWS, domain: '交易域', freq: 'monthly',
    columns: [
      { name: 'monthly_revenue', displayName: '月营收', type: 'DECIMAL(18,2)' },
      { name: 'monthly_orders', displayName: '月订单数', type: 'BIGINT' },
      { name: 'dt', displayName: '数据月份', type: 'VARCHAR(7)' },
    ],
  },
  {
    name: 'dws_user_daily_metrics', layer: WarehouseLayer.DWS, domain: '用户域', freq: 'daily',
    columns: [
      { name: 'new_users', displayName: '新增用户', type: 'BIGINT' },
      { name: 'active_users', displayName: '活跃用户', type: 'BIGINT' },
      { name: 'churn_users', displayName: '流失用户', type: 'BIGINT' },
      { name: 'dt', displayName: '数据日期', type: 'DATE' },
    ],
  },
  {
    name: 'dws_finance_daily_metrics', layer: WarehouseLayer.DWS, domain: '财务域', freq: 'daily',
    columns: [
      { name: 'gross_margin', displayName: '毛利率', type: 'DECIMAL(5,2)' },
      { name: 'net_profit', displayName: '净利润', type: 'DECIMAL(18,2)' },
      { name: 'total_cost', displayName: '总成本', type: 'DECIMAL(18,2)' },
      { name: 'dt', displayName: '数据日期', type: 'DATE' },
    ],
  },
  {
    name: 'ads_mgmt_daily', layer: WarehouseLayer.ADS, domain: '管理驾驶舱', freq: 'daily',
    columns: [
      { name: 'revenue', displayName: '当日营收', type: 'DECIMAL(18,2)' },
      { name: 'orders', displayName: '当日订单数', type: 'BIGINT' },
      { name: 'aov', displayName: '客单价', type: 'DECIMAL(10,2)' },
      { name: 'conversion', displayName: '转化率', type: 'DECIMAL(5,2)' },
      { name: 'dt', displayName: '数据日期', type: 'DATE' },
    ],
  },
  {
    name: 'ads_mgmt_monthly', layer: WarehouseLayer.ADS, domain: '管理驾驶舱', freq: 'monthly',
    columns: [
      { name: 'monthly_revenue', displayName: '月营收', type: 'DECIMAL(18,2)' },
      { name: 'monthly_orders', displayName: '月订单数', type: 'BIGINT' },
      { name: 'avg_order_value', displayName: '月均客单价', type: 'DECIMAL(10,2)' },
      { name: 'conversion_rate', displayName: '月转化率', type: 'DECIMAL(5,2)' },
      { name: 'dt', displayName: '数据月份', type: 'VARCHAR(7)' },
    ],
  },
];

export function getWarehouseTables(): WarehouseTable[] { return warehouseTables; }

export function searchWarehouseTables(keyword?: string, layer?: string): WarehouseTable[] {
  let result = warehouseTables;
  if (layer) result = result.filter((t) => t.layer === layer);
  if (keyword && keyword.trim()) {
    const q = keyword.trim().toLowerCase();
    result = result.filter((t) =>
      t.name.toLowerCase().includes(q) ||
      t.domain.includes(q) ||
      t.columns.some((c) => c.name.toLowerCase().includes(q) || c.displayName.includes(q))
    );
  }
  return result;
}

export function generateTableName(layer: string, domain: string, freq: string): string {
  const domainEn = DOMAIN_EN_MAP[domain] || domain.toLowerCase().replace(/\s/g, '_');
  return `${layer.toLowerCase()}_${domainEn}_${freq}`;
}
