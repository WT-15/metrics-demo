import { useState, useMemo } from 'react';
import { Table, Button, Input, Select, Space, Tag, Popconfirm, Typography, message } from 'antd';
import { PlusOutlined, SearchOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Metric, FormulaStep } from '../types/metric';
import { MetricCategory as MC } from '../types/metric';
import { getMetrics, deleteMetric, getCategoryLabel, getAggregationLabel, getOperatorSymbol } from '../mock/data';

const { Title, Paragraph, Text } = Typography;

interface MetricListProps { onAdd: () => void; onEdit: (id: string) => void; onView: (id: string) => void; }

const catColors: Record<string, string> = { atomic: 'blue', derived: 'orange', derivative: 'purple' };

function stepsBrief(steps: FormulaStep[] | undefined): string {
  if (!steps || steps.length === 0) return '-';
  if (steps.length === 1) {
    const s = steps[0];
    const right = s.rightType === 'literal' ? s.rightValue : s.rightLabel;
    return `${s.leftLabel} ${getOperatorSymbol(s.operator)} ${right}`;
  }
  return steps.map((s) => {
    const right = s.rightType === 'literal' ? s.rightValue : s.rightLabel;
    return `${getOperatorSymbol(s.operator)} ${right}`;
  }).join(' ');
}

export default function MetricList({ onAdd, onEdit, onView }: MetricListProps) {
  const [data, setData] = useState<Metric[]>(getMetrics());
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    let result = data;
    if (typeFilter !== 'all') result = result.filter((m) => m.category === typeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((m) => m.name.toLowerCase().includes(q) || m.displayName.toLowerCase().includes(q) || m.description.toLowerCase().includes(q));
    }
    return result;
  }, [data, search, typeFilter]);

  const handleDelete = (id: string) => { deleteMetric(id); setData(getMetrics()); message.success('指标已删除'); };

  const renderLineage = (_: unknown, record: Metric) => {
    if (record.category === MC.Atomic) {
      return (
        <span>
          <span className="text-muted">{record.tableName}</span>
          <span className="text-muted">.</span>
          <span className="fw-500">{record.columnName}</span>
          {record.aggregation && <Tag style={{ marginLeft: 8 }}>{getAggregationLabel(record.aggregation)}</Tag>}
        </span>
      );
    }
    if (record.category === MC.Derived) {
      return (
        <span>
          <span className="text-muted">← {record.sourceMetricName}</span>
          {record.modifiers?.map((m) => <Tag key={m} style={{ marginLeft: 2 }}>{m}</Tag>)}
          {record.timePeriod && <Tag color="blue">{record.timePeriod}</Tag>}
        </span>
      );
    }
    return (
      <Text code style={{ fontSize: 12 }}>
        {stepsBrief(record.formulaSteps)}
      </Text>
    );
  };

  const columns: ColumnsType<Metric> = [
    {
      title: '名称', dataIndex: 'name', key: 'name', width: 170,
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_: string, record: Metric) => (
        <a className="fw-500" onClick={() => onView(record.id)}>{record.displayName}</a>
      ),
    },
    {
      title: '类型', dataIndex: 'category', key: 'category', width: 90,
      filters: [{ text: '原子指标', value: 'atomic' }, { text: '派生指标', value: 'derived' }, { text: '衍生指标', value: 'derivative' }],
      onFilter: (value, record) => record.category === value,
      render: (cat: string) => <Tag color={catColors[cat] || 'default'}>{getCategoryLabel(cat)}</Tag>,
    },
    {
      title: '描述', dataIndex: 'description', key: 'description', ellipsis: true,
      render: (text: string) => <span className="text-secondary">{text.slice(0, 60)}{text.length > 60 ? '...' : ''}</span>,
    },
    {
      title: '来源 / 血缘', key: 'lineage', width: 260,
      render: renderLineage,
    },
    {
      title: '版本', dataIndex: 'version', key: 'version', width: 65,
      sorter: (a, b) => a.version - b.version,
      render: (v: number) => <span className="text-muted">v{v.toFixed(1)}</span>,
    },
    {
      title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt', width: 105,
      sorter: (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
      render: (date: string) => new Date(date).toLocaleDateString('zh-CN'),
    },
    {
      title: '操作', key: 'actions', width: 85,
      render: (_: unknown, record: Metric) => (
        <Space>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); onEdit(record.id); }} />
          <Popconfirm title="确认删除此指标？" onConfirm={(e) => { e?.stopPropagation(); handleDelete(record.id); }} onCancel={(e) => e?.stopPropagation()}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={(e) => e.stopPropagation()} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 1500, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>指标管理</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>原子指标 → 派生指标 → 衍生指标，三层体系管理</Paragraph>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>添加指标</Button>
      </div>

      <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索指标名称或描述..." value={search} onChange={(e) => setSearch(e.target.value)} allowClear style={{ maxWidth: 400 }} />
        <Select value={typeFilter} onChange={setTypeFilter} style={{ width: 130 }}
          options={[{ value: 'all', label: '全部类型' }, { value: 'atomic', label: '原子指标' }, { value: 'derived', label: '派生指标' }, { value: 'derivative', label: '衍生指标' }]} />
      </div>

      <Table columns={columns} dataSource={filtered} rowKey="id"
        pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `共 ${total} 项` }}
        onRow={(record) => ({ onClick: () => onView(record.id), style: { cursor: 'pointer' } })}
        size="middle"
        locale={{ emptyText: '暂无指标，点击"添加指标"创建一个' }}
      />
    </div>
  );
}
