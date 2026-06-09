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
  const [, forceRender] = useState(0);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMetricId, forceRender]);

  const handleDelete = useCallback((id: string) => {
    deleteLanding(id);
    message.success('落地目标已删除');
    forceRender((n) => n + 1);
  }, []);

  const landCols: ColumnsType<LandingTarget> = [
    { title: '数仓层', dataIndex: 'layer', key: 'layer', width: 130,
      render: (l: string) => <Tag color={layerColors[l]}>{getLayerLabel(l)}</Tag> },
    { title: '主题域', dataIndex: 'domain', key: 'domain', width: 100 },
    { title: '目标表', dataIndex: 'targetTable', key: 'targetTable', width: 190, render: (t: string) => <Text code>{t}</Text> },
    { title: '目标字段', dataIndex: 'targetColumn', key: 'targetColumn', width: 130, render: (t: string) => <Text code>{t}</Text> },
    { title: '调度', dataIndex: 'scheduleDesc', key: 'scheduleDesc', width: 160, ellipsis: true },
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
    { title: '指标名', dataIndex: 'displayName', key: 'name', width: 140,
      render: (_: string, r: Metric) => <a className="fw-500" onClick={() => setSelectedMetricId(r.id)}>{r.displayName}</a> },
    { title: '类型', dataIndex: 'category', key: 'category', width: 70,
      render: (c: string) => <Tag color={catColors[c]}>{getCategoryLabel(c)}</Tag> },
    { title: '落地数', key: 'count', width: 50,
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
        <Col span={8}>
          <Card title="已注册指标" size="small" style={{ height: 'calc(100vh - 180px)', overflow: 'auto' }}>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
              <Input size="small" placeholder="搜索指标..." value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
              <Select size="small" value={typeFilter} onChange={setTypeFilter} style={{ width: 80 }}
                options={[{ value: 'all', label: '全部' }, { value: 'atomic', label: '原子' }, { value: 'derived', label: '派生' }, { value: 'derivative', label: '衍生' }]} />
            </div>
            <Table columns={metricCols} dataSource={filtered} rowKey="id" size="small" pagination={false}
              onRow={(r) => ({
                onClick: () => setSelectedMetricId(r.id),
                style: { cursor: 'pointer', background: r.id === selectedMetricId ? '#e6f4ff' : undefined },
              })} />
          </Card>
        </Col>

        <Col span={16}>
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
