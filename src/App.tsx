import { useState, useCallback } from 'react';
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
  const [landingPreselectMetricId, setLandingPreselectMetricId] = useState<string | undefined>();
  const [landingEditId, setLandingEditId] = useState<string | undefined>();

  const openAdd = useCallback(() => { setFormMetricId(undefined); setFormOpen(true); }, []);
  const openEdit = useCallback((id: string) => { setFormMetricId(id); setFormOpen(true); }, []);
  const closeForm = useCallback(() => { setFormOpen(false); setFormMetricId(undefined); }, []);
  const navigateToList = useCallback(() => { setView({ page: 'list' }); }, []);
  const navigateToDetail = useCallback((metricId: string) => { setView({ page: 'detail', metricId }); }, []);
  const handleEditFromDetail = useCallback((id: string) => { setFormMetricId(id); setFormOpen(true); }, []);

  const jumpToLanding = useCallback((metricId: string) => {
    setActiveTab('landing');
    setPreselectedMetricId(metricId);
  }, []);

  const openLandingAdd = useCallback((metricId?: string) => {
    setLandingPreselectMetricId(metricId);
    setLandingEditId(undefined);
    setLandingFormOpen(true);
  }, []);

  const openLandingEdit = useCallback((landingId: string) => {
    setLandingEditId(landingId);
    setLandingPreselectMetricId(undefined);
    setLandingFormOpen(true);
  }, []);

  const closeLandingForm = useCallback(() => {
    setLandingFormOpen(false);
    setLandingPreselectMetricId(undefined);
    setLandingEditId(undefined);
  }, []);

  const tabItems = [
    {
      key: 'register',
      label: '指标注册',
      children: view.page === 'detail' ? (
        <>
          <MetricDetail metricId={view.metricId} onBack={navigateToList} onEdit={handleEditFromDetail} onJumpToLanding={jumpToLanding} />
          <MetricForm open={formOpen} metricId={formMetricId} onClose={closeForm} onSaved={() => { closeForm(); navigateToList(); }} />
        </>
      ) : (
        <>
          <MetricList onAdd={openAdd} onEdit={openEdit} onView={navigateToDetail} />
          <MetricForm open={formOpen} metricId={formMetricId} onClose={closeForm} onSaved={() => { closeForm(); navigateToList(); }} />
        </>
      ),
    },
    {
      key: 'landing',
      label: '指标落地',
      children: (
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
            preselectedMetricId={landingPreselectMetricId}
            onClose={closeLandingForm}
            onSaved={closeLandingForm}
          />
        </>
      ),
    },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      <Tabs
        activeKey={activeTab}
        onChange={(key) => { setActiveTab(key as 'register' | 'landing'); setPreselectedMetricId(undefined); }}
        centered
        size="large"
        style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0' }}
        items={tabItems}
      />
    </div>
  );
}
