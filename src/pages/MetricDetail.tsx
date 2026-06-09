import { useMemo } from 'react';
import { Button, Card, Descriptions, Space, Tag, Typography, Empty, Timeline, Row, Col } from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { MetricCategory as MC } from '../types/metric';
import { getMetricById, getCategoryLabel, getAggregationLabel, getOperatorSymbol, getLandingsByMetricId } from '../mock/data';

const { Title, Text, Paragraph } = Typography;

interface MetricDetailProps { metricId: string; onBack: () => void; onEdit: (id: string) => void; onJumpToLanding: (metricId: string) => void; }

const catColors: Record<string, string> = { atomic: 'blue', derived: 'orange', derivative: 'purple' };

export default function MetricDetail({ metricId, onBack, onEdit, onJumpToLanding }: MetricDetailProps) {
  const metric = useMemo(() => getMetricById(metricId), [metricId]);

  if (!metric) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Empty description="指标未找到" />
        <Button style={{ marginTop: 16 }} onClick={onBack}>返回列表</Button>
      </div>
    );
  }

  const landingCount = useMemo(() => getLandingsByMetricId(metric.id).length, [metric.id]);

  const renderLineage = () => {
    if (metric.category === MC.Atomic) {
      return (
        <Timeline items={[
          { color: 'blue', children: <><Text strong>数据源绑定</Text><br /><Text code>{metric.dataSource}</Text><Text> {'>'} </Text><Text code>{metric.tableDisplayName || metric.tableName}</Text><Text> {'>'} </Text><Text code>{metric.columnName}</Text></> },
          { color: 'green', children: <><Text strong>聚合</Text><br /><Tag color="blue">{getAggregationLabel(metric.aggregation || '')}</Tag><Text> → </Text><Text strong>{metric.displayName}</Text></> },
        ]} />
      );
    }
    if (metric.category === MC.Derived) {
      const src = metric.sourceMetricId ? getMetricById(metric.sourceMetricId) : undefined;
      return (
        <Timeline items={[
          { color: 'blue', children: <><Text strong>来源原子指标</Text><br />{src ? <Tag color="blue">{src.displayName}</Tag> : <Tag>{metric.sourceMetricName}</Tag>}</> },
          { color: 'orange', children: <><Text strong>业务圈定</Text><br />{metric.timePeriod && <Tag color="cyan">周期: {metric.timePeriod}</Tag>}{metric.modifiers?.map((m) => <Tag key={m} color="gold">{m}</Tag>)}</> },
          { color: 'green', children: <><Text strong>派生结果</Text><br /><Text>{metric.displayName}</Text></> },
        ]} />
      );
    }

    /* Derivative — chain flow */
    const steps = metric.formulaSteps || [];
    if (steps.length === 0) return <Text type="secondary">无公式定义</Text>;

    const seenIds = new Set<string>();
    const sourceTags: React.ReactNode[] = [];
    for (const s of steps) {
      for (const ref of [
        s.leftRef,
        ...(s.rightType === 'metric' ? [s.rightRef as string] : []),
      ]) {
        if (ref && !ref.startsWith('s') && !seenIds.has(ref)) {
          seenIds.add(ref);
          const m = getMetricById(ref);
          sourceTags.push(
            <Tag key={ref} color={catColors[m?.category || 'atomic']}>
              {s.leftRef === ref ? s.leftLabel : s.rightLabel}
            </Tag>,
          );
        }
      }
    }

    return (
      <div>
        {/* Source metrics row */}
        <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
          <Text strong style={{ marginRight: 12 }}>源指标</Text>
          <Space size={4} wrap>{sourceTags}</Space>
        </Card>

        {/* Chain flow: vertical steps with arrows */}
        {steps.map((s, i) => {
          const isLast = i === steps.length - 1;
          const op = getOperatorSymbol(s.operator);
          const rightLabel = s.rightType === 'literal' ? s.rightValue : s.rightLabel;
          const leftSrc = s.leftRef?.startsWith('s')
            ? `← 步骤${steps.findIndex((x) => x.id === s.leftRef) + 1} 输出`
            : null;
          const rightSrc =
            s.rightType === 'metric' && s.rightRef?.startsWith('s')
              ? `← 步骤${steps.findIndex((x) => x.id === s.rightRef) + 1} 输出`
              : null;
          const isSourceStep = i === 0 || steps[i - 1]?.id !== s.leftRef;

          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'stretch', marginBottom: isLast ? 0 : 0 }}>
              {/* Connector column */}
              <div style={{ width: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{
                  width: 3, background: isLast ? '#389e0d' : '#722ed1',
                  flex: 1, borderRadius: 2,
                }} />
                {!isLast && (
                  <div style={{
                    width: 0, height: 0,
                    borderLeft: '8px solid transparent',
                    borderRight: '8px solid transparent',
                    borderTop: '8px solid #722ed1',
                    marginTop: -1,
                  }} />
                )}
              </div>

              {/* Step card */}
              <Card
                size="small"
                style={{
                  flex: 1, marginBottom: 16,
                  borderColor: isLast ? '#b7eb8f' : '#d3adf7',
                  background: isLast ? '#f6ffed' : '#f9f0ff',
                }}
                title={
                  <Space>
                    <Tag color={isLast ? 'green' : 'purple'}>
                      {isLast ? '最终结果' : `步骤 ${i + 1}`}
                    </Tag>
                    {isSourceStep && i > 0 && (
                      <Text type="secondary" style={{ fontSize: 12 }}>输入来自前置步骤</Text>
                    )}
                  </Space>
                }
              >
                <div style={{ marginBottom: 8 }}>
                  <Text style={{ fontSize: 15 }}>
                    <Text code>{s.leftLabel || '?'}</Text>
                    {leftSrc && <Text type="secondary" style={{ fontSize: 11 }}> ({leftSrc})</Text>}
                    <Text strong style={{ margin: '0 8px', fontSize: 16 }}>{op}</Text>
                    <Text code>{rightLabel || '?'}</Text>
                    {rightSrc && <Text type="secondary" style={{ fontSize: 11 }}> ({rightSrc})</Text>}
                  </Text>
                </div>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    = {isLast ? (
                      <Text strong style={{ color: '#389e0d', fontSize: 13 }}>{metric.displayName}</Text>
                    ) : (
                      <Text style={{ fontSize: 12 }}>{s.leftLabel} {op} {rightLabel}</Text>
                    )}
                  </Text>
                </div>
              </Card>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <Space style={{ marginBottom: 24 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={onBack}>返回</Button>
        <Button type="primary" icon={<EditOutlined />} onClick={() => onEdit(metric.id)}>编辑</Button>
        <Button
          type={landingCount > 0 ? 'default' : 'primary'}
          ghost={landingCount > 0}
          onClick={() => onJumpToLanding(metric.id)}
        >
          {landingCount > 0 ? `落地配置 (${landingCount})` : '创建落地'}
        </Button>
      </Space>

      <Card style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
          <div>
            <Space>
              <Tag color={catColors[metric.category]}>{getCategoryLabel(metric.category)}</Tag>
              <Title level={3} style={{ marginBottom: 0, display: 'inline' }}>{metric.displayName}</Title>
            </Space>
            <div style={{ marginTop: 4 }}><Text type="secondary" code>{metric.name}</Text></div>
          </div>
          <Text type="secondary">v{metric.version.toFixed(1)}</Text>
        </div>
      </Card>

      {/* Lineage */}
      <Card title="指标血缘" style={{ marginBottom: 24 }}>
        {renderLineage()}
      </Card>

      {/* Generated SQL */}
      {metric.generatedSql && (
        <Card title="生成 SQL" style={{ marginBottom: 24 }}>
          <pre style={{ background: '#1e1e1e', color: '#d4d4d4', padding: 16, borderRadius: 8, overflow: 'auto', maxHeight: 400, fontSize: 13, lineHeight: 1.6, margin: 0 }}>
            {metric.generatedSql}
          </pre>
          {metric.formulaDisplay && (
            <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
              公式: {metric.formulaDisplay}
            </Paragraph>
          )}
        </Card>
      )}

      {/* Metadata */}
      <Card title="元数据" style={{ marginBottom: 24 }}>
        <Descriptions column={2} bordered size="small">
          <Descriptions.Item label="显示名称">{metric.displayName}</Descriptions.Item>
          <Descriptions.Item label="名称"><Text code>{metric.name}</Text></Descriptions.Item>
          <Descriptions.Item label="描述" span={2}>{metric.description || '-'}</Descriptions.Item>
          {metric.category === MC.Atomic && (
            <>
              <Descriptions.Item label="数据源">{metric.dataSource || '-'}</Descriptions.Item>
              <Descriptions.Item label="绑定表">{metric.tableDisplayName || metric.tableName || '-'}</Descriptions.Item>
              <Descriptions.Item label="绑定字段">{metric.columnName || '-'}</Descriptions.Item>
              <Descriptions.Item label="聚合方式"><Tag color="blue">{getAggregationLabel(metric.aggregation || '')}</Tag></Descriptions.Item>
            </>
          )}
          {metric.category === MC.Derived && (
            <>
              <Descriptions.Item label="来源指标"><Tag color="blue">{metric.sourceMetricName}</Tag></Descriptions.Item>
              <Descriptions.Item label="统计周期">{metric.timePeriod || '-'}</Descriptions.Item>
              <Descriptions.Item label="业务修饰词" span={2}>
                {metric.modifiers?.length ? metric.modifiers.map((m) => <Tag key={m}>{m}</Tag>) : '-'}
              </Descriptions.Item>
              {metric.dataSource && (
                <>
                  <Descriptions.Item label="绑定表">{metric.tableName || '-'}</Descriptions.Item>
                  <Descriptions.Item label="绑定字段">{metric.columnName || '-'}</Descriptions.Item>
                </>
              )}
            </>
          )}
          {metric.category === MC.Derivative && (
            <>
              <Descriptions.Item label="公式" span={2}>
                <Text code>{metric.formulaDisplay || '-'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="步骤数" span={2}>{metric.formulaSteps?.length || 0} 步</Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="粒度">{metric.granularity || '-'}</Descriptions.Item>
          <Descriptions.Item label="计量单位">{metric.unitOfMeasurement || '-'}</Descriptions.Item>
          <Descriptions.Item label="版本">v{metric.version.toFixed(1)}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{new Date(metric.createdAt).toLocaleString('zh-CN')}</Descriptions.Item>
          <Descriptions.Item label="最后更新">{new Date(metric.updatedAt).toLocaleString('zh-CN')}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={24}>
        <Col span={8}>
          <Card title="标签">
            {metric.tags.length > 0 ? <Space size={4} wrap>{metric.tags.map((t) => <Tag key={t}>{t}</Tag>)}</Space> : <Text type="secondary">暂无标签</Text>}
          </Card>
        </Col>
        <Col span={8}>
          <Card title="业务术语">
            {metric.glossaryTerms.length > 0 ? <Space size={4} wrap>{metric.glossaryTerms.map((t) => <Tag key={t} color="purple">{t}</Tag>)}</Space> : <Text type="secondary">暂无业务术语</Text>}
          </Card>
        </Col>
        <Col span={8}>
          <Card title="负责人">
            {metric.owners.length > 0 ? <Space size={4} wrap>{metric.owners.map((o) => <Tag key={o} color="blue">{o}</Tag>)}</Space> : <Text type="secondary">未分配负责人</Text>}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
