import type { Metric, FormulaStep } from '../types/metric';
import { MetricCategory, AggregationType as Agg } from '../types/metric';

const modifierToCondition: Record<string, string> = {
  '华南区': "region = '华南'",
  '华东区': "region = '华东'",
  '华北区': "region = '华北'",
  '新用户': "user_type = 'new'",
  '老用户': "user_type = 'returning'",
  '全平台': '1=1',
};

const periodToCondition: Record<string, string> = {
  '当日': "created_at >= CURRENT_DATE",
  '本周': "created_at >= date_trunc('week', CURRENT_DATE)",
  '上周': "created_at >= date_trunc('week', CURRENT_DATE) - interval '7 days' AND created_at < date_trunc('week', CURRENT_DATE)",
  '当月': "created_at >= date_trunc('month', CURRENT_DATE)",
  '上月': "created_at >= date_trunc('month', CURRENT_DATE) - interval '1 month' AND created_at < date_trunc('month', CURRENT_DATE)",
  'Q1': "created_at >= date_trunc('year', CURRENT_DATE) AND created_at < date_trunc('year', CURRENT_DATE) + interval '3 months'",
  'Q2': "created_at >= date_trunc('year', CURRENT_DATE) + interval '3 months' AND created_at < date_trunc('year', CURRENT_DATE) + interval '6 months'",
  'Q3': "created_at >= date_trunc('year', CURRENT_DATE) + interval '6 months' AND created_at < date_trunc('year', CURRENT_DATE) + interval '9 months'",
  'Q4': "created_at >= date_trunc('year', CURRENT_DATE) + interval '9 months' AND created_at < date_trunc('year', CURRENT_DATE) + interval '12 months'",
};

function aggToSql(agg: string | undefined, col: string | undefined): string {
  if (!col) return '*';
  switch (agg) {
    case Agg.Count: return `COUNT(${col})`;
    case Agg.Sum: return `SUM(${col})`;
    case Agg.Avg: return `AVG(${col})`;
    case Agg.Max: return `MAX(${col})`;
    case Agg.Min: return `MIN(${col})`;
    case Agg.DistinctCount: return `COUNT(DISTINCT ${col})`;
    default: return col;
  }
}

function operatorToSql(op: string): string {
  const map: Record<string, string> = {
    ADD: '+', SUBTRACT: '-', MULTIPLY: '*', DIVIDE: '/',
  };
  return map[op] || op;
}

function generateAtomicSql(m: Metric): string {
  const agg = aggToSql(m.aggregation, m.columnName);
  const table = m.tableName || 'unknown_table';
  return `SELECT ${agg}\nFROM ${table}`;
}

function generateDerivedSql(m: Metric): string {
  const agg = aggToSql(m.aggregation, m.columnName);
  const table = m.tableName || 'unknown_table';
  const conditions: string[] = [];

  if (m.timePeriod && periodToCondition[m.timePeriod]) {
    conditions.push(`  AND ${periodToCondition[m.timePeriod]}  -- ${m.timePeriod}`);
  }
  if (m.modifiers) {
    for (const mod of m.modifiers) {
      if (modifierToCondition[mod]) {
        conditions.push(`  AND ${modifierToCondition[mod]}  -- ${mod}`);
      } else {
        conditions.push(`  AND /* TODO: 修饰词 "${mod}" 需人工映射到具体条件 */ 1=1`);
      }
    }
  }

  let sql = `SELECT ${agg}\nFROM ${table}\nWHERE 1=1`;
  if (conditions.length > 0) {
    sql += '\n' + conditions.join('\n');
  }
  return sql;
}

function generateDerivativeSql(m: Metric, allMetrics: Metric[]): string {
  if (!m.formulaSteps || m.formulaSteps.length === 0) return '-- 无公式定义';

  const resolved = new Map<string, string>();

  for (const step of m.formulaSteps) {
    const leftSql = resolveRef(step.leftRef, allMetrics, resolved);
    let rightSql: string;
    if (step.rightType === 'literal') {
      rightSql = step.rightValue || '0';
    } else {
      rightSql = resolveRef(step.rightRef || '', allMetrics, resolved);
    }
    const op = operatorToSql(step.operator);
    resolved.set(step.id, `(${leftSql} ${op} ${rightSql})`);
  }

  const lastStep = m.formulaSteps[m.formulaSteps.length - 1];
  const inner = resolved.get(lastStep.id) || '1';
  return `SELECT ${inner} AS result`;
}

function resolveRef(
  ref: string,
  allMetrics: Metric[],
  resolved: Map<string, string>,
): string {
  if (resolved.has(ref)) return resolved.get(ref)!;

  const metric = allMetrics.find((x) => x.id === ref);
  if (metric) {
    const subSql = generateMetricSqlInternal(metric, allMetrics);
    const lines = subSql.trim().split('\n');
    if (lines.length === 1) return `(${lines[0]})`;
    return '(\n' + lines.map((l) => '  ' + l).join('\n') + '\n)';
  }

  return ref;
}

function generateMetricSqlInternal(m: Metric, allMetrics: Metric[]): string {
  switch (m.category) {
    case MetricCategory.Atomic: return generateAtomicSql(m);
    case MetricCategory.Derived: return generateDerivedSql(m);
    case MetricCategory.Derivative: return generateDerivativeSql(m, allMetrics);
    default: return '-- 未知类型';
  }
}

export function generateMetricSql(m: Metric, allMetrics: Metric[]): string {
  return generateMetricSqlInternal(m, allMetrics);
}

import type { LandingTarget } from '../types/metric';

export function generateMaterializedSql(landing: LandingTarget, metric: Metric | undefined): string {
  if (!metric || !metric.generatedSql) return '-- 无业务SQL，请先生成';

  const businessSql = metric.generatedSql
    .split('\n')
    .map((l) => '  ' + l)
    .join('\n');

  const table = landing.targetTable || 'target_table';
  const col = landing.targetColumn || 'metric_value';

  if (metric.category !== 'derivative' || (metric.formulaSteps && metric.formulaSteps.length <= 1)) {
    return [
      `INSERT INTO ${table} (dt, ${col})`,
      `SELECT`,
      `  '\${yesterday}' AS dt,`,
      `  result_value AS ${col}`,
      `FROM (`,
      businessSql,
      `) t`,
      `WHERE dt = '\${yesterday}';`,
    ].join('\n');
  }

  return [
    `INSERT INTO ${table} (dt, ${col})`,
    `WITH metric_result AS (`,
    businessSql,
    `)`,
    `SELECT`,
    `  '\${yesterday}' AS dt,`,
    `  result AS ${col}`,
    `FROM metric_result;`,
  ].join('\n');
}

export function generateFormulaDisplay(steps: FormulaStep[] | undefined, fallback: string | undefined): string {
  if (!steps || steps.length === 0) return fallback || '-';
  let expr = steps[0].leftLabel;
  for (const s of steps) {
    const op = operatorToSql(s.operator);
    const right = s.rightType === 'literal' ? s.rightValue : s.rightLabel;
    expr = `(${expr} ${op} ${right})`;
  }
  return expr;
}
