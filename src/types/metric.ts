export const MetricGranularity = {
  Second: 'SECOND', Minute: 'MINUTE', Hour: 'HOUR', Day: 'DAY',
  Week: 'WEEK', Month: 'MONTH', Quarter: 'QUARTER', Year: 'YEAR',
} as const;
export type MetricGranularity = (typeof MetricGranularity)[keyof typeof MetricGranularity];

export const AggregationType = {
  Count: 'COUNT', Sum: 'SUM', Avg: 'AVG',
  Max: 'MAX', Min: 'MIN', DistinctCount: 'DISTINCT_COUNT',
} as const;
export type AggregationType = (typeof AggregationType)[keyof typeof AggregationType];

export const FormulaOperator = {
  Add: 'ADD', Subtract: 'SUBTRACT', Multiply: 'MULTIPLY', Divide: 'DIVIDE',
} as const;
export type FormulaOperator = (typeof FormulaOperator)[keyof typeof FormulaOperator];

export const MetricCategory = {
  Atomic: 'atomic', Derived: 'derived', Derivative: 'derivative',
} as const;
export type MetricCategory = (typeof MetricCategory)[keyof typeof MetricCategory];

export interface FormulaStep {
  id: string;
  leftRef: string;
  leftLabel: string;
  operator: FormulaOperator;
  rightType: 'metric' | 'step' | 'literal';
  rightRef?: string;
  rightLabel?: string;
  rightValue?: string;
}

export interface Metric {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category: MetricCategory;

  dataSource?: string;
  tableName?: string;
  tableDisplayName?: string;
  columnName?: string;
  aggregation?: AggregationType;

  sourceMetricId?: string;
  sourceMetricName?: string;
  modifiers?: string[];
  timePeriod?: string;

  formulaSteps?: FormulaStep[];
  formulaDisplay?: string;
  generatedSql?: string;

  granularity?: string;
  unitOfMeasurement?: string;
  owners: string[];
  tags: string[];
  glossaryTerms: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TableColumn {
  name: string;
  displayName: string;
}

export interface CatalogTable {
  name: string;
  displayName: string;
  columns: TableColumn[];
}

export interface CatalogSource {
  source: string;
  tables: CatalogTable[];
}

export const WarehouseLayer = {
  DWS: 'DWS', ADS: 'ADS',
} as const;
export type WarehouseLayer = (typeof WarehouseLayer)[keyof typeof WarehouseLayer];

export interface WarehouseColumn {
  name: string;
  displayName: string;
  type?: string;
}

export interface WarehouseTable {
  name: string;
  layer: WarehouseLayer;
  domain: string;
  freq: 'daily' | 'monthly';
  columns: WarehouseColumn[];
}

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
  freq?: 'daily' | 'monthly';
  status: LandingStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}
