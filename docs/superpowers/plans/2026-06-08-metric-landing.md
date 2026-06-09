# 指标落地模块 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 在 metrics-demo 中新增"指标落地"模块，支持将已注册指标映射到数仓目标表、配置调度、生成物化 SQL

**架构：** 顶部 Tabs 双模块导航；LandingTarget 独立 localStorage 存储，通过 metricId 与 Metric 关联；1 指标可配 N 个落地目标

**技术栈：** React 18 + TypeScript + Vite 8 + Ant Design 5

---

### 任务 1：新增 LandingTarget 类型定义

**文件：**
- 修改：`src/types/metric.ts`

- [ ] **步骤 1：在 metric.ts 末尾追加 LandingTarget 类型**

```typescript
export const WarehouseLayer = {
  ODS: 'ODS', DWD: 'DWD', DWS: 'DWS', ADS: 'ADS',
} as const;
export type WarehouseLayer = (typeof WarehouseLayer)[keyof typeof WarehouseLayer];

export const LandingStatus = {
  Active: 'active', Pending: 'pending', Deprecated: 'deprecated',
} as const;
export type LandingStatus = (typeof LandingStatus)[keyof typeof LandingStatus];

export interface LandingTarget {
  id: string;
  metricId: string;
  metricName: string;
  metricDisplayName: string;
  layer: WarehouseLayer;
  domain: string;
  targetTable: string;
  targetColumn: string;
  scheduleCron: string;
  scheduleDesc: string;
  materializedSql: string;
  status: LandingStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **步骤 2：TypeScript 检查**

运行：`cd d:\Projects\metrics-demo && npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/types/metric.ts
git commit -m "feat: add LandingTarget, WarehouseLayer, LandingStatus types"
```

---

### 任务 2：新增物化 SQL 生成函数

**文件：**
- 修改：`src/utils/sqlGenerator.ts`

- [ ] **步骤 1：在 sqlGenerator.ts 末尾追加 generateMaterializedSql 函数**

```typescript
import type { LandingTarget } from '../types/metric';

export function generateMaterializedSql(landing: LandingTarget, metric: Metric | undefined): string {
  if (!metric || !metric.generatedSql) return '-- 无业务SQL，请先生成';

  const businessSql = metric.generatedSql
    .split('\n')
    .map((l) => '  ' + l)
    .join('\n');

  const table = landing.targetTable || 'target_table';
  const col = landing.targetColumn || 'metric_value';

  // Atomic / Derived: wrap with INSERT INTO
  if (metric.category !== 'derivative' || (metric.formulaSteps && metric.formulaSteps.length <= 1)) {
    return [
      `INSERT INTO ${landing.layer.toLowerCase()}_${table} (dt, ${col})`,
      `SELECT`,
      `  '\${yesterday}' AS dt,`,
      `  result_value AS ${col}`,
      `FROM (`,
      businessSql,
      `) t`,
      `WHERE dt = '\${yesterday}';`,
    ].join('\n');
  }

  // Derivative multi-step: use subquery
  return [
    `INSERT INTO ${landing.layer.toLowerCase()}_${table} (dt, ${col})`,
    `WITH metric_result AS (`,
    businessSql,
    `)`,
    `SELECT`,
    `  '\${yesterday}' AS dt,`,
    `  result AS ${col}`,
    `FROM metric_result;`,
  ].join('\n');
}
```

- [ ] **步骤 2：TypeScript 检查**

运行：`cd d:\Projects\metrics-demo && npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/utils/sqlGenerator.ts
git commit -m "feat: add generateMaterializedSql() for INSERT generation"
```

---

### 任务 3：新增 LandingTarget 数据层

**文件：**
- 修改：`src/mock/data.ts`

- [ ] **步骤 1：在 data.ts 中新增 LandingTarget 存储（放在文件末尾，export function resetToDefaults 之前）**

```typescript
import type { LandingTarget } from '../types/metric';
import { LandingStatus, WarehouseLayer } from '../types/metric';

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
// Generate materialized SQL for all loaded landings
import { generateMaterializedSql } from '../utils/sqlGenerator';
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
  const m: Record<string, string> = { ODS: 'ODS 贴源层', DWD: 'DWD 明细层', DWS: 'DWS 汇总层', ADS: 'ADS 应用层' };
  return m[layer] || layer;
}

export function getStatusLabel(status: string): string {
  const m: Record<string, string> = { active: '已生效', pending: '待部署', deprecated: '已废弃' };
  return m[status] || status;
}

export const DEFAULT_DOMAINS = ['交易域', '用户域', '财务域', '流量域'];
```

- [ ] **步骤 2：TypeScript 检查**

运行：`cd d:\Projects\metrics-demo && npx tsc --noEmit`
预期：无错误（注意：import 语句在文件中间可能需要移到顶部）

- [ ] **步骤 3：将 import 移到文件顶部统一管理**

把步骤 1 中插入的 `import { generateMaterializedSql }` 和 `import type { LandingTarget }` 移到文件顶部，与已有 import 合并。

- [ ] **步骤 4：Commit**

```bash
git add src/mock/data.ts
git commit -m "feat: add LandingTarget CRUD store with 6 mock landings"
```

---

### 任务 4：改造 App.tsx 顶部 Tabs 导航

**文件：**
- 修改：`src/App.tsx`

- [ ] **步骤 1：重写 App.tsx**

```typescript
import { useState, useCallback, useMemo } from 'react';
import { Tabs } from 'antd';
import MetricList from './pages/MetricList';
import MetricDetail from './pages/MetricDetail';
import MetricForm from './pages/MetricForm';
import LandingList from './pages/LandingList';
import LandingForm from './pages/LandingForm';

type View = { page: 'list' } | { page: 'detail'; metricId: string };

export default function App() {
  const [activeTab, setActiveTab] = useState<'register' | 'landing'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') === 'landing' ? 'landing' : 'register';
  });
  const [preselectedMetricId, setPreselectedMetricId] = useState<string | undefined>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('metricId') || undefined;
  });

  const [view, setView] = useState<View>({ page: 'list' });
  const [formOpen, setFormOpen] = useState(false);
  const [formMetricId, setFormMetricId] = useState<string | undefined>();
  const [landingFormOpen, setLandingFormOpen] = useState(false);
  const [landingFormMetricId, setLandingFormMetricId] = useState<string | undefined>();
  const [landingEditId, setLandingEditId] = useState<string | undefined>();

  const openAdd = useCallback(() => { setFormMetricId(undefined); setFormOpen(true); }, []);
  const openEdit = useCallback((id: string) => { setFormMetricId(id); setFormOpen(true); }, []);
  const closeForm = useCallback(() => { setFormOpen(false); setFormMetricId(undefined); }, []);
  const navigateToList = useCallback(() => { setView({ page: 'list' }); }, []);
  const navigateToDetail = useCallback((metricId: string) => { setView({ page: 'detail', metricId }); }, []);
  const handleEditFromDetail = useCallback((id: string) => { setFormMetricId(id); setFormOpen(true); }, []);

  const jumpToLanding = useCallback((metricId?: string) => {
    setActiveTab('landing');
    setPreselectedMetricId(metricId);
  }, []);

  const openLandingAdd = useCallback((metricId?: string) => {
    setLandingFormMetricId(metricId);
    setLandingEditId(undefined);
    setLandingFormOpen(true);
  }, []);

  const openLandingEdit = useCallback((landingId: string) => {
    setLandingEditId(landingId);
    setLandingFormMetricId(undefined);
    setLandingFormOpen(true);
  }, []);

  const closeLandingForm = useCallback(() => {
    setLandingFormOpen(false);
    setLandingFormMetricId(undefined);
    setLandingEditId(undefined);
  }, []);

  const registerContent = useMemo(() => {
    if (view.page === 'detail') {
      return (
        <>
          <MetricDetail metricId={view.metricId} onBack={navigateToList} onEdit={handleEditFromDetail} onJumpToLanding={jumpToLanding} />
          <MetricForm open={formOpen} metricId={formMetricId} onClose={closeForm} onSaved={() => { closeForm(); navigateToList(); }} />
        </>
      );
    }
    return (
      <>
        <MetricList onAdd={openAdd} onEdit={openEdit} onView={navigateToDetail} />
        <MetricForm open={formOpen} metricId={formMetricId} onClose={closeForm} onSaved={() => { closeForm(); navigateToList(); }} />
      </>
    );
  }, [view, formOpen, formMetricId]);

  const landingContent = useMemo(() => (
    <>
      <LandingList
        preselectedMetricId={preselectedMetricId}
        onPreselectedConsumed={() => setPreselectedMetricId(undefined)}
        onAddLanding={openLandingAdd}
        onEditLanding={openLandingEdit}
      />
      <LandingForm
        open={landingFormOpen}
        landingId={landingEditId}
        preselectedMetricId={landingFormMetricId}
        onClose={closeLandingForm}
        onSaved={closeLandingForm}
      />
    </>
  ), [landingFormOpen, landingEditId, landingFormMetricId, preselectedMetricId]);

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      <Tabs
        activeKey={activeTab}
        onChange={(key) => { setActiveTab(key as 'register' | 'landing'); setPreselectedMetricId(undefined); }}
        centered
        size="large"
        style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0' }}
        items={[
          { key: 'register', label: '指标注册' },
          { key: 'landing', label: '指标落地' },
        ]}
      />
      {activeTab === 'register' ? registerContent : landingContent}
    </div>
  );
}
```

- [ ] **步骤 2：TypeScript 检查**

运行：`cd d:\Projects\metrics-demo && npx tsc --noEmit`
预期：先会报错因为 LandingList、LandingForm 还不存在，MetricDetail 缺少新 prop

- [ ] **步骤 3：Commit（在后续任务完成后一起提交）**

先不 commit——等 LandingList、LandingForm 和 MetricDetail 改动完成后一起验证。

---

### 任务 5：新增 LandingList 落地总览页

**文件：**
- 新建：`src/pages/LandingList.tsx`

- [ ] **步骤 1：创建 LandingList 组件**

```typescript
import { useState, useMemo, useCallback } from 'react';
import { Table, Button, Tag, Typography, Space, Input, Select, message, Row, Col, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Metric, LandingTarget } from '../types/metric';
import { getMetrics, getCategoryLabel } from '../mock/data';
import { getLandingsByMetricId, deleteLanding, getLayerLabel, getStatusLabel } from '../mock/data';

const { Title, Text } = Typography;

interface LandingListProps {
  preselectedMetricId?: string;
  onPreselectedConsumed: () => void;
  onAddLanding: (metricId?: string) => void;
  onEditLanding: (id: string) => void;
}

const layerColors: Record<string, string> = { ODS: 'default', DWD: 'blue', DWS: 'purple', ADS: 'red' };
const statusColors: Record<string, string> = { active: 'green', pending: 'orange', deprecated: 'default' };
const catColors: Record<string, string> = { atomic: 'blue', derived: 'orange', derivative: 'purple' };

export default function LandingList({ preselectedMetricId, onPreselectedConsumed, onAddLanding, onEditLanding }: LandingListProps) {
  const [metrics] = useState<Metric[]>(getMetrics());
  const [selectedMetricId, setSelectedMetricId] = useState<string | undefined>(preselectedMetricId);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [landingCounts] = useState(() => {
    const { getLandings } = require('../mock/data');
    const all = getLandings();
    return all.length;
  });

  if (preselectedMetricId && selectedMetricId !== preselectedMetricId) {
    setSelectedMetricId(preselectedMetricId);
    onPreselectedConsumed();
  }

  const filtered = useMemo(() => {
    let result = metrics;
    if (typeFilter !== 'all') result = result.filter((m) => m.category === typeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((m) => m.name.toLowerCase().includes(q) || m.displayName.toLowerCase().includes(q));
    }
    return result;
  }, [metrics, search, typeFilter]);

  const selectedMetric = useMemo(() => metrics.find((m) => m.id === selectedMetricId), [metrics, selectedMetricId]);
  const landings = useMemo(() => {
    if (!selectedMetricId) return [];
    return getLandingsByMetricId(selectedMetricId);
  }, [selectedMetricId]);

  const handleDelete = useCallback((id: string) => {
    deleteLanding(id);
    message.success('落地目标已删除');
    // Force re-render by cycling state
    setSelectedMetricId((prev) => prev);
  }, []);

  const landCols: ColumnsType<LandingTarget> = [
    { title: '数仓层', dataIndex: 'layer', key: 'layer', width: 120,
      render: (l: string) => <Tag color={layerColors[l]}>{getLayerLabel(l)}</Tag> },
    { title: '主题域', dataIndex: 'domain', key: 'domain', width: 100 },
    { title: '目标表', dataIndex: 'targetTable', key: 'targetTable', width: 180, render: (t: string) => <Text code>{t}</Text> },
    { title: '目标字段', dataIndex: 'targetColumn', key: 'targetColumn', width: 120, render: (t: string) => <Text code>{t}</Text> },
    { title: '调度', dataIndex: 'scheduleDesc', key: 'scheduleDesc', width: 150, ellipsis: true },
    { title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (s: string) => <Tag color={statusColors[s]}>{getStatusLabel(s)}</Tag> },
    {
      title: '操作', key: 'actions', width: 80,
      render: (_: unknown, record: LandingTarget) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => onEditLanding(record.id)} />
          <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  const metricCols: ColumnsType<Metric> = [
    { title: '指标名', dataIndex: 'displayName', key: 'name', width: 150,
      render: (_: string, r: Metric) => <a className="fw-500" onClick={() => setSelectedMetricId(r.id)}>{r.displayName}</a> },
    { title: '类型', dataIndex: 'category', key: 'category', width: 80,
      render: (c: string) => <Tag color={catColors[c]}>{getCategoryLabel(c)}</Tag> },
    { title: '落地数', key: 'count', width: 60,
      render: (_: unknown, r: Metric) => getLandingsByMetricId(r.id).length },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 1500, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>指标落地</Title>
          <Text type="secondary">将已注册的指标映射到数仓目标表，配置调度与物化</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => onAddLanding(selectedMetricId)}>
          新增落地目标
        </Button>
      </div>

      <Row gutter={24}>
        {/* Left panel: metrics list */}
        <Col span={10}>
          <Card title="已注册指标" size="small" style={{ height: 'calc(100vh - 180px)', overflow: 'auto' }}>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
              <Input size="small" placeholder="搜索指标..." value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
              <Select size="small" value={typeFilter} onChange={setTypeFilter} style={{ width: 100 }}
                options={[{ value: 'all', label: '全部' }, { value: 'atomic', label: '原子' }, { value: 'derived', label: '派生' }, { value: 'derivative', label: '衍生' }]} />
            </div>
            <Table columns={metricCols} dataSource={filtered} rowKey="id" size="small" pagination={false}
              onRow={(r) => ({
                onClick: () => setSelectedMetricId(r.id),
                style: { cursor: 'pointer', background: r.id === selectedMetricId ? '#e6f4ff' : undefined },
              })} />
          </Card>
        </Col>

        {/* Right panel: landing targets */}
        <Col span={14}>
          <Card
            title={selectedMetric ? `${selectedMetric.displayName} — 落地目标（${landings.length}）` : '选择左侧指标查看落地目标'}
            size="small"
            style={{ height: 'calc(100vh - 180px)', overflow: 'auto' }}
          >
            {selectedMetricId ? (
              landings.length > 0 ? (
                <Table columns={landCols} dataSource={landings} rowKey="id" size="small" pagination={false} />
              ) : (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Text type="secondary">该指标尚未配置落地目标</Text>
                  <br />
                  <Button type="dashed" style={{ marginTop: 12 }} onClick={() => onAddLanding(selectedMetricId)}>
                    创建落地目标
                  </Button>
                </div>
              )
            ) : (
              <div style={{ textAlign: 'center', padding: 48, color: '#999' }}>← 请从左侧选择一个指标</div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
```

- [ ] **步骤 2：Commit（等所有文件写完一起 build 验证）**

---

### 任务 6：新增 LandingForm 落地配置表单

**文件：**
- 新建：`src/pages/LandingForm.tsx`

- [ ] **步骤 1：创建 LandingForm 组件**

```typescript
import { useEffect, useState, useMemo } from 'react';
import { Modal, Form, Input, Select, Button, Space, message, Divider, Radio, Typography } from 'antd';
import type { LandingTarget, Metric } from '../types/metric';
import { WarehouseLayer, LandingStatus } from '../types/metric';
import { getMetrics, getMetricById, DEFAULT_DOMAINS, getLayerLabel } from '../mock/data';
import { addLanding, updateLanding, getLandingById } from '../mock/data';
import { generateMaterializedSql } from '../utils/sqlGenerator';

const { TextArea } = Input;
const { Text } = Typography;

interface LandingFormProps {
  open: boolean;
  landingId?: string;
  preselectedMetricId?: string;
  onClose: () => void;
  onSaved: () => void;
}

const layerOptions = Object.values(WarehouseLayer).map((v) => ({ value: v, label: getLayerLabel(v) }));

export default function LandingForm({ open, landingId, preselectedMetricId, onClose, onSaved }: LandingFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!landingId;
  const [allDomains, setAllDomains] = useState<string[]>([...DEFAULT_DOMAINS]);

  const allMetrics = useMemo(() => getMetrics(), [open]);
  const metricOptions = useMemo(() => allMetrics.map((m) => ({ value: m.id, label: `${m.displayName} (${m.name})` })), [allMetrics]);

  const watchMetricId: string | undefined = Form.useWatch('metricId', form);
  const watchLayer: string | undefined = Form.useWatch('layer', form);
  const selectedMetric = watchMetricId ? getMetricById(watchMetricId) : undefined;

  useEffect(() => {
    if (!open) return;
    if (landingId) {
      const l = getLandingById(landingId);
      if (l) {
        form.setFieldsValue({
          metricId: l.metricId, layer: l.layer, domain: l.domain,
          targetTable: l.targetTable, targetColumn: l.targetColumn,
          scheduleCron: l.scheduleCron, scheduleDesc: l.scheduleDesc,
          materializedSql: l.materializedSql,
        });
      }
    } else {
      form.resetFields();
      if (preselectedMetricId) form.setFieldValue('metricId', preselectedMetricId);
    }
  }, [open, landingId, preselectedMetricId, form]);

  const handleFinish = (values: Record<string, unknown>) => {
    const now = new Date().toISOString();

    const base: Omit<LandingTarget, 'id' | 'materializedSql' | 'version' | 'createdAt' | 'updatedAt'> = {
      metricId: values.metricId as string,
      metricName: getMetricById(values.metricId as string)?.name || '',
      metricDisplayName: getMetricById(values.metricId as string)?.displayName || '',
      layer: values.layer as LandingTarget['layer'],
      domain: values.domain as string,
      targetTable: values.targetTable as string,
      targetColumn: values.targetColumn as string,
      scheduleCron: values.scheduleCron as string,
      scheduleDesc: values.scheduleDesc as string,
      status: LandingStatus.Active,
    };

    // Handle new domain
    if (!allDomains.includes(base.domain)) {
      setAllDomains((prev) => [...prev, base.domain]);
    }

    const temp: LandingTarget = {
      id: landingId || crypto.randomUUID(),
      ...base,
      materializedSql: '',
      version: 0.1,
      createdAt: now,
      updatedAt: now,
    };

    if (isEdit && landingId) {
      updateLanding(landingId, { ...base, version: undefined });
      message.success('落地配置已更新');
    } else {
      addLanding(temp);
      message.success('落地目标创建成功');
    }

    form.resetFields();
    onSaved();
  };

  return (
    <Modal
      title={isEdit ? '编辑落地目标' : '新增落地目标'}
      open={open}
      onCancel={() => { form.resetFields(); onClose(); }}
      footer={null}
      width={720}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} style={{ marginTop: 16 }}>
        <Divider plain>选择指标</Divider>
        <Form.Item name="metricId" label="指标" rules={[{ required: true, message: '请选择指标' }]}>
          <Select options={metricOptions} placeholder="搜索并选择指标" showSearch
            filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
            disabled={!!preselectedMetricId && !isEdit} />
        </Form.Item>

        {selectedMetric && (
          <div style={{ background: '#f0f5ff', padding: '8px 12px', borderRadius: 6, marginBottom: 16 }}>
            <Text type="secondary">业务SQL：</Text>
            <pre style={{ margin: '4px 0 0', fontSize: 11, whiteSpace: 'pre-wrap' }}>
              {selectedMetric.generatedSql || '无'}
            </pre>
          </div>
        )}

        <Divider plain>数仓定位</Divider>
        <Form.Item name="layer" label="数仓分层" rules={[{ required: true, message: '请选择分层' }]}>
          <Radio.Group optionType="button" buttonStyle="solid">
            {layerOptions.map((o) => (
              <Radio.Button key={o.value} value={o.value}>{o.label}</Radio.Button>
            ))}
          </Radio.Group>
        </Form.Item>

        <Form.Item name="domain" label="主题域" rules={[{ required: true, message: '请输入主题域' }]}>
          <Select
            mode="tags"
            maxCount={1}
            placeholder="选择或输入主题域"
            options={allDomains.map((d) => ({ value: d, label: d }))}
          />
        </Form.Item>

        <Space style={{ width: '100%' }} size={16}>
          <Form.Item name="targetTable" label="目标表名" rules={[{ required: true }]} style={{ flex: 1 }}>
            <Input placeholder={`例如：${watchLayer?.toLowerCase() || 'dws'}_trade_daily`} />
          </Form.Item>
          <Form.Item name="targetColumn" label="目标字段" rules={[{ required: true }]} style={{ flex: 1 }}>
            <Input placeholder="例如：order_amount" />
          </Form.Item>
        </Space>

        <Divider plain>调度配置</Divider>
        <Space style={{ width: '100%' }} size={16}>
          <Form.Item name="scheduleCron" label="Cron 表达式" style={{ flex: 1 }}>
            <Input placeholder="0 2 * * *" />
          </Form.Item>
          <Form.Item name="scheduleDesc" label="调度说明" style={{ flex: 1 }}>
            <Input placeholder="每天凌晨2点，T+1" />
          </Form.Item>
        </Space>

        <Divider plain>物化SQL（可编辑）</Divider>
        <Form.Item name="materializedSql">
          <TextArea
            rows={8}
            placeholder="选择指标后将自动生成物化SQL..."
            style={{ fontFamily: 'monospace', background: '#1e1e1e', color: '#d4d4d4' }}
          />
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Space>
            <Button onClick={() => { form.resetFields(); onClose(); }}>取消</Button>
            <Button type="primary" htmlType="submit">{isEdit ? '更新' : '创建'}</Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
```

- [ ] **步骤 2：Commit（等构建验证后一起提交）**

---

### 任务 7：MetricDetail 增加"落地配置"按钮

**文件：**
- 修改：`src/pages/MetricDetail.tsx`

- [ ] **步骤 1：修改接口和按钮区域**

修改 `MetricDetailProps` 接口，新增 `onJumpToLanding` prop：

```typescript
interface MetricDetailProps {
  metricId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
  onJumpToLanding: (metricId: string) => void;
}
```

在按钮区（`<Space style={{ marginBottom: 24 }}>`）增加落地按钮：

```typescript
import { getLandingsByMetricId } from '../mock/data';

// Inside the component, after metric is loaded:
const landingCount = useMemo(() => {
  return getLandingsByMetricId(metric.id).length;
}, [metric.id]);

// In the button Space:
<Button
  type={landingCount > 0 ? 'default' : 'primary'}
  ghost={landingCount > 0}
  onClick={() => onJumpToLanding(metric.id)}
>
  {landingCount > 0 ? `落地配置 (${landingCount})` : '创建落地'}
</Button>
```

- [ ] **步骤 2：构建验证**

运行：`cd d:\Projects\metrics-demo && npm run build`
预期：零错误

- [ ] **步骤 3：Commit**

```bash
git add src/pages/MetricDetail.tsx src/pages/LandingList.tsx src/pages/LandingForm.tsx src/App.tsx
git commit -m "feat: add metric landing module with landing list/form and tab navigation"
```

---

### 任务 8：端到端验证

- [ ] **步骤 1：启动 dev server**

```bash
cd d:\Projects\metrics-demo && npm run dev
```

- [ ] **步骤 2：手动验证清单**
  1. 浏览器打开 `http://localhost:5173`，看到"指标注册"和"指标落地"两个 Tab
  2. 切换到"指标落地"，左侧看到指标列表，右侧提示选择指标
  3. 点击"订单总额"，右侧显示 2 个落地目标（DWS交易域 + ADS管理驾驶舱）
  4. 点击"新增落地目标"，弹出 Modal，选指标→选层→填表→自动生成物化 SQL
  5. 保存后在落地列表中看到新条目
  6. 切回"指标注册"Tab，打开订单总额详情页，看到"落地配置 (2)"按钮
  7. 点击该按钮，跳转到落地 Tab 并自动选中订单总额
  8. 编辑一个落地目标，修改后保存
  9. 删除测试创建的落地目标
  10. 刷新页面，数据不丢失

- [ ] **步骤 3：构建检查**

```bash
npm run build
```
预期：零错误

- [ ] **步骤 4：最终 Commit**

```bash
git add -A
git commit -m "chore: final verification and cleanup for landing module"
```
