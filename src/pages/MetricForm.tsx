import { useEffect, useState, useMemo, useCallback } from 'react';
import { Modal, Form, Input, Select, Button, Space, message, Divider, Radio, Cascader, Typography, Card, Segmented } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Metric, MetricCategory, FormulaStep, FormulaOperator } from '../types/metric';
import { MetricCategory as MC, AggregationType, FormulaOperator as FO } from '../types/metric';
import { getMetricById, getMetrics, addMetric, updateMetric, getAggregationLabel, getOperatorSymbol, getOperatorLabel, getCategoryLabel } from '../mock/data';
import { dataCatalog } from '../mock/data';
import { generateFormulaDisplay, generateMetricSql } from '../utils/sqlGenerator';

const { TextArea } = Input;
const { Text } = Typography;

interface MetricFormProps { open: boolean; metricId?: string; onClose: () => void; onSaved: () => void; }

const granularityOptions = [
  { value: 'SECOND', label: '秒' }, { value: 'MINUTE', label: '分钟' }, { value: 'HOUR', label: '小时' },
  { value: 'DAY', label: '天' }, { value: 'WEEK', label: '周' }, { value: 'MONTH', label: '月' },
  { value: 'QUARTER', label: '季度' }, { value: 'YEAR', label: '年' },
];

const aggregationOptions = Object.values(AggregationType).map((v) => ({ value: v, label: getAggregationLabel(v) }));

const operatorOptions = Object.values(FO).map((v) => ({
  value: v, label: `${getOperatorSymbol(v)} ${getOperatorLabel(v)}`,
}));

const timePeriodOptions = [
  { value: '当日', label: '当日' }, { value: '本周', label: '本周' }, { value: '上周', label: '上周' },
  { value: '当月', label: '当月' }, { value: '上月', label: '上月' },
  { value: 'Q1', label: 'Q1' }, { value: 'Q2', label: 'Q2' }, { value: 'Q3', label: 'Q3' }, { value: 'Q4', label: 'Q4' },
];

const cascaderOptions = dataCatalog.map((src) => ({
  value: src.source, label: src.source,
  children: src.tables.map((tbl) => ({
    value: tbl.name, label: `${tbl.displayName} (${tbl.name})`,
    children: tbl.columns.map((col) => ({ value: col.name, label: `${col.displayName} (${col.name})` })),
  })),
}));

const categoryDescs: Record<MetricCategory, string> = {
  atomic: '最基础的统计单元，直接绑定到数据表的字段并选择一个聚合方式',
  derived: '在原子指标的基础上圈定业务范围：时间周期、区域、用户群等修饰条件',
  derivative: '对已有指标做加减乘除等逻辑运算，复合而成的指标。支持多步链式计算',
};

const emptyStep = (idx: number): FormulaStep => ({
  id: `s${idx}`,
  leftRef: '', leftLabel: '',
  operator: FO.Divide,
  rightType: 'metric', rightRef: '', rightLabel: '',
});

export default function MetricForm({ open, metricId, onClose, onSaved }: MetricFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!metricId;
  const [category, setCategory] = useState<MetricCategory>(MC.Atomic);
  const [steps, setSteps] = useState<FormulaStep[]>([]);
  const [previewSql, setPreviewSql] = useState('');

  const allMetrics = useMemo(() => getMetrics(), [open]);

  const metricOptions = useMemo(() =>
    allMetrics.map((m) => ({
      value: m.id,
      label: `${m.displayName} (${m.name})`,
      cat: m.category,
    })), [allMetrics],
  );

  const stepLabelOptions = useMemo(() =>
    steps.map((s, i) => ({
      value: s.id,
      label: `步骤${i + 1}: ${s.leftLabel || '?'} ${getOperatorSymbol(s.operator)} ${s.rightType === 'literal' ? s.rightValue : s.rightLabel || '?'}`,
    })), [steps],
  );

  const allLeftOptions = useMemo(() => [
    { label: '── 已有指标 ──', options: metricOptions.map((m) => ({ ...m, label: `${m.label} [${getCategoryLabel(m.cat)}]` })) },
    ...(stepLabelOptions.length > 0 ? [{ label: '── 前置步骤 ──', options: stepLabelOptions }] : []),
  ], [metricOptions, stepLabelOptions]);

  const rightMetricOptions = useMemo(() => [
    { label: '── 已有指标 ──', options: metricOptions.map((m) => ({ ...m, label: `${m.label} [${getCategoryLabel(m.cat)}]` })) },
    ...(stepLabelOptions.length > 0 ? [{ label: '── 前置步骤 ──', options: stepLabelOptions }] : []),
  ], [metricOptions, stepLabelOptions]);

  const refreshSqlPreview = useCallback(() => {
    if (category !== MC.Derivative || steps.length === 0 || !steps[steps.length - 1].leftRef) {
      setPreviewSql('');
      return;
    }
    try {
      const temp: Metric = {
        id: '_preview', name: '_p', displayName: '_p', description: '',
        category: MC.Derivative,
        formulaSteps: steps.filter((s) => s.leftRef),
        owners: [], tags: [], glossaryTerms: [],
        version: 0, createdAt: '', updatedAt: '',
      };
      const sql = generateMetricSql(temp, allMetrics);
      setPreviewSql(sql);
    } catch {
      setPreviewSql('-- SQL 生成失败，请检查步骤配置');
    }
  }, [category, steps, allMetrics]);

  useEffect(() => { refreshSqlPreview(); }, [steps, refreshSqlPreview]);

  useEffect(() => {
    if (!open) return;
    if (metricId) {
      const metric = getMetricById(metricId);
      if (metric) {
        setCategory(metric.category);
        setSteps(metric.formulaSteps || []);
        form.setFieldsValue({
          name: metric.name, displayName: metric.displayName,
          description: metric.description, category: metric.category,
          cascader: metric.dataSource ? [metric.dataSource, metric.tableName, metric.columnName] : undefined,
          aggregation: metric.aggregation,
          sourceMetricId: metric.sourceMetricId, modifiers: metric.modifiers,
          timePeriod: metric.timePeriod,
          granularity: metric.granularity, unitOfMeasurement: metric.unitOfMeasurement,
        });
      }
    } else {
      setCategory(MC.Atomic);
      setSteps([]);
      setPreviewSql('');
      form.resetFields();
    }
  }, [open, metricId, form]);

  const updateStep = (idx: number, patch: Partial<FormulaStep>) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addStep = () => {
    setSteps((prev) => [...prev, emptyStep(prev.length + 1)]);
  };

  const removeStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, id: `s${i + 1}` })));
  };

  const handleLeftChange = (idx: number, val: string) => {
    const foundMetric = allMetrics.find((m) => m.id === val);
    const foundStep = steps.find((s) => s.id === val);
    const label = foundMetric ? foundMetric.displayName : foundStep ? foundStep.leftLabel || '?' : val;
    updateStep(idx, { leftRef: val, leftLabel: label });
  };

  const handleRightMetricChange = (idx: number, val: string) => {
    const foundMetric = allMetrics.find((m) => m.id === val);
    const foundStep = steps.find((s) => s.id === val);
    const label = foundMetric ? foundMetric.displayName : foundStep ? foundStep.leftLabel || '?' : val;
    updateStep(idx, { rightRef: val, rightLabel: label });
  };

  const handleFinish = (values: Record<string, unknown>) => {
    const cascader = values.cascader as string[] | undefined;
    const now = new Date().toISOString();

    const base: Partial<Metric> = {
      name: values.name as string,
      displayName: values.displayName as string,
      description: (values.description as string) || '',
      category: values.category as MetricCategory,
      granularity: values.granularity as string,
      unitOfMeasurement: values.unitOfMeasurement as string,
    };

    let extra: Partial<Metric> = {};

    if (base.category === MC.Atomic) {
      extra = {
        dataSource: cascader?.[0], tableName: cascader?.[1],
        tableDisplayName: cascader?.[1], columnName: cascader?.[2],
        aggregation: values.aggregation as Metric['aggregation'],
      };
    } else if (base.category === MC.Derived) {
      const src = getMetricById(values.sourceMetricId as string);
      extra = {
        sourceMetricId: values.sourceMetricId as string,
        sourceMetricName: src?.displayName || src?.name || '',
        modifiers: values.modifiers as string[], timePeriod: values.timePeriod as string,
        dataSource: cascader?.[0] || src?.dataSource,
        tableName: cascader?.[1] || src?.tableName,
        tableDisplayName: cascader?.[1] || src?.tableDisplayName,
        columnName: cascader?.[2] || src?.columnName,
      };
    } else {
      const validSteps = steps.filter((s) => s.leftRef && (s.rightRef || s.rightValue));
      extra = {
        formulaSteps: validSteps,
        formulaDisplay: generateFormulaDisplay(validSteps, undefined),
      };
    }

    const merged = { ...base, ...extra };

    if (isEdit && metricId) {
      updateMetric(metricId, merged);
      message.success('指标更新成功');
    } else {
      addMetric({
        id: crypto.randomUUID(), ...merged,
        owners: [], tags: [], glossaryTerms: [],
        version: 0.1, createdAt: now, updatedAt: now,
      } as Metric);
      message.success('指标创建成功');
    }

    form.resetFields();
    setSteps([]);
    onSaved();
  };

  return (
    <Modal
      title={isEdit ? '编辑指标' : '添加指标'}
      open={open}
      onCancel={() => { form.resetFields(); setSteps([]); onClose(); }}
      footer={null}
      width={800}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ category: MC.Atomic }} style={{ marginTop: 16 }}>
        {/* Step 1: Type */}
        <Divider plain>指标类型</Divider>
        <Form.Item name="category" rules={[{ required: true }]}>
          <Radio.Group optionType="button" buttonStyle="solid"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              form.setFieldValue('category', e.target.value);
              if (e.target.value !== MC.Derivative) setSteps([]);
            }}
            style={{ width: '100%' }}
          >
            <Radio.Button value={MC.Atomic} style={{ width: '33.3%', textAlign: 'center' }}>原子指标</Radio.Button>
            <Radio.Button value={MC.Derived} style={{ width: '33.3%', textAlign: 'center' }}>派生指标</Radio.Button>
            <Radio.Button value={MC.Derivative} style={{ width: '33.3%', textAlign: 'center' }}>衍生指标</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Text type="secondary" style={{ display: 'block', marginTop: -8, marginBottom: 16 }}>{categoryDescs[category]}</Text>

        {/* Common */}
        <Divider plain>基础信息</Divider>
        <Form.Item name="name" label="名称"
          rules={[{ required: true, message: '名称为必填项' }, { pattern: /^[a-z][a-zA-Z0-9]*$/, message: '必须使用 camelCase 格式，以小写字母开头' }]}>
          <Input placeholder="例如：totalOrderAmount" />
        </Form.Item>
        <Form.Item name="displayName" label="显示名称" rules={[{ required: true, message: '不能为空' }]}>
          <Input placeholder="例如：订单总额" />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <TextArea rows={2} placeholder="描述此指标的含义..." />
        </Form.Item>

        {/* Step 2: Type-specific */}
        <Divider plain>
          {category === MC.Atomic ? '元数据绑定与聚合' : category === MC.Derived ? '来源与修饰' : '公式构建'}
        </Divider>

        {/* Atomic */}
        {(category === MC.Atomic || category === MC.Derived) && (
          <Form.Item name="cascader" label="数据源 > 表 > 字段"
            rules={category === MC.Atomic ? [{ required: true, message: '请选择绑定的数据字段' }] : []}>
            <Cascader options={cascaderOptions} placeholder="选择数据源 → 表 → 字段" changeOnSelect style={{ width: '100%' }} />
          </Form.Item>
        )}

        {category === MC.Atomic && (
          <Form.Item name="aggregation" label="聚合方式" rules={[{ required: true, message: '请选择聚合方式' }]}>
            <Select options={aggregationOptions} placeholder="请选择" />
          </Form.Item>
        )}

        {/* Derived */}
        {category === MC.Derived && (
          <>
            <Form.Item name="sourceMetricId" label="来源原子指标" rules={[{ required: true, message: '请选择来源原子指标' }]}>
              <Select
                options={metricOptions.filter((m) => allMetrics.find((x) => x.id === m.value)?.category === MC.Atomic)}
                placeholder="选择一个原子指标作为基础" showSearch
                filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
              />
            </Form.Item>
            <Space style={{ width: '100%' }} size={16}>
              <Form.Item name="timePeriod" label="统计周期" style={{ width: 160 }}>
                <Select options={timePeriodOptions} placeholder="选择周期" allowClear />
              </Form.Item>
              <Form.Item name="modifiers" label="业务修饰词" style={{ flex: 1 }}>
                <Select mode="tags" placeholder="输入后回车添加，如：华南区、新用户" tokenSeparators={[',', '，']} />
              </Form.Item>
            </Space>
          </>
        )}

        {/* Derivative — Formula Step Builder */}
        {category === MC.Derivative && (
          <>
            {steps.map((step, idx) => (
              <Card
                key={step.id}
                size="small"
                title={`步骤 ${idx + 1}`}
                style={{ marginBottom: 8 }}
                extra={
                  steps.length > 1 && (
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => removeStep(idx)} />
                  )
                }
              >
                <Space style={{ width: '100%' }} size={8} wrap>
                  <Select
                    value={step.leftRef || undefined}
                    placeholder="左操作数"
                    style={{ minWidth: 200, maxWidth: 280 }}
                    options={allLeftOptions}
                    showSearch
                    filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                    onChange={(val) => handleLeftChange(idx, val)}
                  />
                  <Select
                    value={step.operator}
                    style={{ width: 100 }}
                    options={operatorOptions}
                    onChange={(val) => updateStep(idx, { operator: val as FormulaOperator })}
                  />
                  {step.rightType === 'literal' ? (
                    <Input
                      value={step.rightValue || ''}
                      placeholder="输入数值"
                      style={{ width: 120 }}
                      onChange={(e) => updateStep(idx, { rightValue: e.target.value, rightLabel: e.target.value })}
                    />
                  ) : (
                    <Select
                      value={step.rightRef || undefined}
                      placeholder="右操作数"
                      style={{ minWidth: 200, maxWidth: 280 }}
                      options={rightMetricOptions}
                      showSearch
                      filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                      onChange={(val) => handleRightMetricChange(idx, val)}
                    />
                  )}
                  <Segmented
                    size="small"
                    value={step.rightType}
                    options={[
                      { label: '指标', value: 'metric' },
                      { label: '数值', value: 'literal' },
                    ]}
                    onChange={(val) => {
                      updateStep(idx, {
                        rightType: val as 'metric' | 'literal',
                        rightRef: val === 'literal' ? undefined : step.rightRef,
                        rightValue: val === 'literal' ? '' : undefined,
                        rightLabel: val === 'literal' ? '' : step.rightLabel,
                      });
                    }}
                  />
                </Space>
                {step.leftRef && (
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      → {step.leftLabel || '?'} {getOperatorSymbol(step.operator)}{' '}
                      {step.rightType === 'literal' ? (step.rightValue || '?') : (step.rightLabel || '?')}
                    </Text>
                  </div>
                )}
              </Card>
            ))}
            <Button type="dashed" icon={<PlusOutlined />} block onClick={addStep} style={{ marginBottom: 16 }}>
              添加步骤
            </Button>

            {/* Formula preview */}
            {steps.length > 0 && steps[0].leftRef && (
              <div style={{ background: '#f0f5ff', padding: '8px 16px', borderRadius: 6, marginBottom: 12 }}>
                <Text type="secondary">公式：</Text>
                <Text strong>{generateFormulaDisplay(steps, undefined)}</Text>
              </div>
            )}

            {/* SQL preview */}
            {previewSql && (
              <div style={{ marginBottom: 16 }}>
                <Text type="secondary" style={{ marginBottom: 4, display: 'block' }}>SQL 预览：</Text>
                <pre style={{ background: '#1e1e1e', color: '#d4d4d4', padding: 12, borderRadius: 8, overflow: 'auto', maxHeight: 200, fontSize: 12, lineHeight: 1.5 }}>
                  {previewSql}
                </pre>
              </div>
            )}
          </>
        )}

        {/* Step 3: Classification */}
        <Divider plain>分类属性</Divider>
        <Space style={{ width: '100%' }} size={16}>
          <Form.Item name="granularity" label="粒度" style={{ width: 160 }}>
            <Select options={granularityOptions} placeholder="请选择" allowClear />
          </Form.Item>
          <Form.Item name="unitOfMeasurement" label="计量单位" style={{ flex: 1 }}>
            <Select mode="tags" maxCount={1} placeholder="选择或输入自定义单位"
              options={[{ value: '元', label: '元' }, { value: '%', label: '%' }, { value: '人', label: '人' }, { value: '笔', label: '笔' }, { value: '次', label: '次' }]} />
          </Form.Item>
        </Space>

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Space>
            <Button onClick={() => { form.resetFields(); setSteps([]); onClose(); }}>取消</Button>
            <Button type="primary" htmlType="submit">{isEdit ? '更新' : '创建'}</Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
