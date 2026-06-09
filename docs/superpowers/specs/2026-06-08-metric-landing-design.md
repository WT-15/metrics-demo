# 指标落地 — 前端 Demo 设计规格

## 背景

已完成指标注册 Demo（`metrics-demo`），支持原子/派生/衍生三层指标定义 + SQL 生成。
现在需要新增第二个环节：**指标落地**——将已注册的指标映射到数仓目标表，确定数据落地层级，
配置调度，生成物化 SQL。

两个 Demo 在同一 React 项目中联动运行。

## 设计决策汇总

| 决策 | 结论 |
|------|------|
| 联动方式 | 顶部 Tab 导航（指标注册 / 指标落地），URL 参数跨 Tab 跳转 |
| 指标与落地目标关系 | **1:N** — 一个指标可落在多层、同层不同主题域 |
| 数仓分层 | ODS / DWD / DWS / ADS |
| 主题域管理 | 预定义 4 个（交易域、用户域、财务域、流量域）+ 可自由新增 |
| 存储 | LandingTarget 独立 localStorage key，通过 metricId 关联指标 |
| 物化 SQL | 基于业务 SQL 自动生成，附加目标表、分区、调度变量 |

## 数据模型

### 新增类型：LandingTarget

```typescript
type WarehouseLayer = 'ODS' | 'DWD' | 'DWS' | 'ADS';

type LandingStatus = 'active' | 'pending' | 'deprecated';

interface LandingTarget {
  id: string;
  metricId: string;           // 关联已注册指标
  metricName: string;
  metricDisplayName: string;

  layer: WarehouseLayer;      // 数仓分层
  domain: string;             // 主题域（预定义 + 可自定义）
  targetTable: string;        // 目标表名
  targetColumn: string;       // 目标字段名

  scheduleCron: string;       // cron 表达式
  scheduleDesc: string;       // 人类可读的调度描述

  materializedSql: string;    // 物化 INSERT/SELECT

  status: LandingStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}
```

### 存储

- `metrics-demo-data`（已有）：已注册指标
- `metrics-demo-landing-data`（新增）：落地目标列表

## 页面结构

### 导航改动

App.tsx 顶部增加 Ant Design `Tabs`：

- 标签 1：「指标注册」— 现有全部页面
- 标签 2：「指标落地」— 新增页面

URL 参数：`?tab=landing&metricId=<id>` 实现跨 Tab 跳转并自动选中指标。

### 页面 1：落地总览（LandingList — 新文件）

左右分栏布局：

- **左侧**：已注册指标列表（搜索 + 类型筛选），每行显示指标名、类型、已配置落地目标数
- **右侧**：选中指标后展示其所有落地目标列表，每行显示层、主题域、目标表、状态、操作（编辑/删除）
- 顶部有按层筛选的统计标签（ODS n 个 / DWS n 个 / ...）
- 「新增落地目标」按钮

### 页面 2：落地配置表单（LandingForm — 新文件）

Modal 表单，字段：

1. 选择指标（Select search，数据源来自 getMetrics()）— 如果从指标详情跳转则自动填入
2. 数仓分层（Radio.Button：ODS / DWD / DWS / ADS）
3. 主题域（Select + 可输入新模式）
4. 目标表名（Input）
5. 目标字段名（Input）
6. 调度配置：cron 表达式（Input）+ 人类可读描述（Input）
7. 物化 SQL（TextArea，自动生成，可手动编辑，暗色代码背景）
8. SQL 预览区显示生成的完整物化语句

### 关联改动：MetricDetail.tsx

指标详情页顶部按钮区增加「落地配置」按钮：

- 如果该指标已有落地目标 → 按钮显示 "落地配置 (n)"，点击跳转到落地 Tab 并选中该指标
- 如果该指标尚无落地目标 → 按钮显示 "创建落地"，点击打开 LandingForm Modal

## 物化 SQL 生成规则

```sql
-- 原子/派生指标 DWS 层每日汇总
INSERT INTO {targetTable} (dt, {targetColumn})
SELECT '${yesterday}' AS dt, {业务SQL}
FROM {源表}
WHERE dt = '${yesterday}';

-- 衍生指标 ADS 层
INSERT INTO {targetTable} (dt, {targetColumn})
SELECT '${yesterday}' AS dt, {衍生SQL}
WHERE 1=1;
```

## Mock 数据

预设 6 条落地目标：

| 指标 | 层 | 主题域 | 目标表 | 状态 |
|------|------|------|------|------|
| 订单总额 | DWS | 交易域 | dws_trade_daily_metrics | active |
| 订单数 | DWS | 交易域 | dws_trade_daily_metrics | active |
| 订单总额 | ADS | 管理驾驶舱 | ads_mgmt_monthly | active |
| 客单价 | ADS | 管理驾驶舱 | ads_mgmt_monthly | active |
| 毛利率 | DWS | 财务域 | dws_finance_daily_metrics | pending |
| 下单转化率 | ADS | 管理驾驶舱 | ads_mgmt_monthly | pending |

## 改动文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `src/types/metric.ts` | 修改 | 新增 `LandingTarget`、`WarehouseLayer`、`LandingStatus` 类型 |
| `src/mock/data.ts` | 修改 | 新增 `landingStore` CRUD、预设 6 条落地数据 |
| `src/utils/sqlGenerator.ts` | 修改 | 新增 `generateMaterializedSql()` |
| `src/App.tsx` | 修改 | 顶部 Tabs 导航 + URL 参数解析 |
| `src/pages/MetricDetail.tsx` | 修改 | 加"落地配置"按钮 |
| `src/pages/LandingList.tsx` | **新建** | 落地总览页（左右分栏） |
| `src/pages/LandingForm.tsx` | **新建** | 落地配置 Modal 表单 |

## 验证

1. `npm run build` 零错误
2. 启动后可切换"指标注册"和"指标落地"两个 Tab
3. 落地总览：左侧指标列表、右侧落地目标列表正常展示
4. 从指标详情页点击"落地配置" → 跳转到落地 Tab 并自动选中指标
5. 新增落地目标：选指标 → 选层 → 选主题域 → 填表 → 自动生成物化 SQL → 保存成功
6. 物化 SQL 预览与实际保存一致
7. localStorage 数据刷新后不丢失
