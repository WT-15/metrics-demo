import { useEffect, useState, useMemo } from 'react';
import { Modal, Form, Input, Select, Button, Space, message, Divider, Radio, Typography } from 'antd';
import type { LandingTarget, WarehouseTable } from '../types/metric';
import { WarehouseLayer, LandingStatus } from '../types/metric';
import {
  getMetrics, getMetricById, DEFAULT_DOMAINS, getLayerLabel,
  getWarehouseTables, searchWarehouseTables, generateTableName,
} from '../mock/data';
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

const freqOptions = [
  { value: 'daily', label: '每日' },
  { value: 'monthly', label: '每月' },
];

export default function LandingForm({ open, landingId, preselectedMetricId, onClose, onSaved }: LandingFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!landingId;
  const [allDomains, setAllDomains] = useState<string[]>([...DEFAULT_DOMAINS]);
  const [isNewTable, setIsNewTable] = useState(false);

  const allMetrics = useMemo(() => getMetrics(), [open]);
  const metricOptions = useMemo(() => allMetrics.map((m) => ({ value: m.id, label: `${m.displayName} (${m.name})` })), [allMetrics]);

  const watchMetricId: string | undefined = Form.useWatch('metricId', form);
  const watchLayer: string | undefined = Form.useWatch('layer', form);
  const watchDomain: string | undefined = Form.useWatch('domain', form);
  const watchFreq: string | undefined = Form.useWatch('freq', form);
  const watchTargetTable: string | undefined = Form.useWatch('targetTable', form);
  const selectedMetric = watchMetricId ? getMetricById(watchMetricId) : undefined;

  // Build table options filtered by layer, with fuzzy search
  const [tableSearchText, setTableSearchText] = useState('');
  const tableOptions = useMemo(() => {
    const results = searchWarehouseTables(tableSearchText, watchLayer);
    return results.map((t) => ({
      value: t.name,
      label: `${t.name} (${t.domain} · ${t.freq === 'daily' ? '每日' : '每月'})`,
      table: t,
    }));
  }, [watchLayer, tableSearchText]);

  const selectedTableObj: WarehouseTable | undefined = useMemo(() => {
    if (isNewTable || !watchTargetTable) return undefined;
    return getWarehouseTables().find((t) => t.name === watchTargetTable);
  }, [watchTargetTable, isNewTable]);

  const columnOptions = useMemo(() => {
    if (!selectedTableObj) return [];
    return selectedTableObj.columns.map((c) => ({
      value: c.name,
      label: `${c.displayName} (${c.name}) — ${c.type || ''}`,
    }));
  }, [selectedTableObj]);

  // Auto-generate suggested table name for new tables
  const suggestedTableName = useMemo(() => {
    if (!watchLayer || !watchDomain || !watchFreq) return '';
    return generateTableName(watchLayer, watchDomain, watchFreq);
  }, [watchLayer, watchDomain, watchFreq]);

  useEffect(() => {
    if (!open) return;
    if (landingId) {
      const l = getLandingById(landingId);
      if (l) {
        form.setFieldsValue({
          metricId: l.metricId, layer: l.layer, domain: l.domain,
          targetTable: l.targetTable, targetColumn: l.targetColumn,
          freq: l.freq, scheduleCron: l.scheduleCron, scheduleDesc: l.scheduleDesc,
          materializedSql: l.materializedSql,
        });
        // Check if this table exists in catalog
        const exists = getWarehouseTables().some((t) => t.name === l.targetTable);
        setIsNewTable(!exists);
      }
    } else {
      form.resetFields();
      setIsNewTable(false);
      setTableSearchText('');
      if (preselectedMetricId) form.setFieldValue('metricId', preselectedMetricId);
    }
  }, [open, landingId, preselectedMetricId, form]);

  const handleTableSelect = (val: string) => {
    if (val === '__new__') {
      setIsNewTable(true);
      form.setFieldValue('targetTable', '');
      form.setFieldValue('targetColumn', undefined);
    } else {
      setIsNewTable(false);
      form.setFieldValue('targetTable', val);
      form.setFieldValue('targetColumn', undefined);
    }
  };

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
      freq: values.freq as 'daily' | 'monthly',
      scheduleCron: values.scheduleCron as string,
      scheduleDesc: values.scheduleDesc as string,
      status: LandingStatus.Active,
    };

    if (!allDomains.includes(base.domain)) {
      setAllDomains((prev) => [...prev, base.domain]);
    }

    if (isEdit && landingId) {
      updateLanding(landingId, base);
      message.success('落地配置已更新');
    } else {
      const temp: LandingTarget = {
        id: crypto.randomUUID(),
        ...base,
        materializedSql: (values.materializedSql as string) || '',
        version: 0.1,
        createdAt: now,
        updatedAt: now,
      };
      addLanding(temp);
      message.success('落地目标创建成功');
    }

    form.resetFields();
    setIsNewTable(false);
    onSaved();
  };

  // Auto-generate materialized SQL preview
  const selectedTargetTable = Form.useWatch('targetTable', form) || '';
  const selectedTargetCol = Form.useWatch('targetColumn', form) || '';
  const selectedDomain = Form.useWatch('domain', form) || '';
  const selectedCron = Form.useWatch('scheduleCron', form) || '';

  useEffect(() => {
    if (!selectedMetric || !selectedTargetTable || !selectedTargetCol) return;

    const tempLanding: LandingTarget = {
      id: '_preview',
      metricId: selectedMetric.id,
      metricName: selectedMetric.name,
      metricDisplayName: selectedMetric.displayName,
      layer: (watchLayer || 'DWS') as LandingTarget['layer'],
      domain: selectedDomain || '默认域',
      targetTable: selectedTargetTable,
      targetColumn: selectedTargetCol,
      freq: (watchFreq as 'daily' | 'monthly') || 'daily',
      scheduleCron: selectedCron || '0 2 * * *',
      scheduleDesc: '',
      materializedSql: '',
      status: LandingStatus.Active,
      version: 0,
      createdAt: '',
      updatedAt: '',
    };

    const sql = generateMaterializedSql(tempLanding, selectedMetric);
    const currentVal = form.getFieldValue('materializedSql');
    if (!currentVal) {
      form.setFieldValue('materializedSql', sql);
    }
  }, [selectedMetric, selectedTargetTable, selectedTargetCol, watchLayer, watchFreq, selectedDomain, selectedCron, form]);

  return (
    <Modal
      title={isEdit ? '编辑落地目标' : '新增落地目标'}
      open={open}
      onCancel={() => { form.resetFields(); setIsNewTable(false); onClose(); }}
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

        <Space style={{ width: '100%' }} size={16}>
          <Form.Item name="domain" label="主题域" rules={[{ required: true }]} style={{ flex: 1 }}>
            <Select mode="tags" maxCount={1} placeholder="选择或输入主题域"
              options={allDomains.map((d) => ({ value: d, label: d }))} />
          </Form.Item>
          <Form.Item name="freq" label="频率" rules={[{ required: true, message: '必选' }]} style={{ width: 120 }}>
            <Select options={freqOptions} placeholder="频率" />
          </Form.Item>
        </Space>

        <Divider plain>目标表与字段</Divider>

        {/* Target table: search with "add new" option */}
        <Form.Item name="targetTable" label="目标表" rules={[{ required: true, message: '请选择或输入表名' }]}>
          <Select
            showSearch
            placeholder="搜索已有表或新增..."
            filterOption={false}
            onSearch={setTableSearchText}
            onChange={handleTableSelect}
            options={[
              ...tableOptions,
              { value: '__new__', label: '＋ 新建表...' },
            ]}
            dropdownRender={(menu) => (
              <>
                {menu}
                {isNewTable && (
                  <div style={{ padding: '8px 12px', borderTop: '1px solid #f0f0f0' }}>
                    <Input
                      placeholder={suggestedTableName || '输入新表名'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          form.setFieldValue('targetTable', val);
                        }
                      }}
                      style={{ width: '100%' }}
                    />
                    {suggestedTableName && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        建议命名：{suggestedTableName}
                      </Text>
                    )}
                  </div>
                )}
              </>
            )}
          />
        </Form.Item>

        {/* Target column */}
        <Form.Item name="targetColumn" label="目标字段" rules={[{ required: true, message: '请选择或输入字段名' }]}>
          {selectedTableObj && !isNewTable ? (
            <Select
              showSearch
              placeholder="选择表中的字段"
              options={columnOptions}
              filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
            />
          ) : (
            <Input placeholder="输入字段名，如 order_amount" />
          )}
        </Form.Item>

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
            <Button onClick={() => { form.resetFields(); setIsNewTable(false); onClose(); }}>取消</Button>
            <Button type="primary" htmlType="submit">{isEdit ? '更新' : '创建'}</Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
