import { useCallback, useEffect, useState } from 'react';
import DispatchView from './components/DispatchView.jsx';
import SetupView from './components/SetupView.jsx';
import Sidebar from './components/Sidebar.jsx';
import SimulatorView from './components/SimulatorView.jsx';
import SupabaseLogsView from './components/SupabaseLogsView.jsx';
import {
  dispatchAgentAction,
  fetchHealth,
  fetchLogs,
  simulateSignedWebhook,
} from './lib/api.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('logs');
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);

  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadLogs = useCallback(async () => {
    try {
      const data = await fetchLogs();
      setLogs(data.logs || []);
      setLogsError(null);
    } catch (err) {
      setLogsError(err.message);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setHealthError(false);
      })
      .catch(() => {
        if (!active) return;
        setHealth(null);
        setHealthError(true);
      });

    fetchLogs()
      .then((data) => {
        if (!active) return;
        setLogs(data.logs || []);
        setLogsError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLogsError(err.message);
      })
      .finally(() => {
        if (active) setLogsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(loadLogs, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, loadLogs]);

  async function handleSimulate(payload) {
    const res = await simulateSignedWebhook(payload);
    await loadLogs();
    return res;
  }

  async function handleDispatch(payload) {
    const res = await dispatchAgentAction(payload);
    await loadLogs();
    return res;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#111111] text-[#e5e5e5] lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        health={health}
        healthError={healthError}
      />

      <div className="flex-1 p-2 sm:p-3 lg:pl-0">
        <main className="min-h-[calc(100vh-1.5rem)] rounded-2xl border border-white/[0.06] bg-[#161616] p-5 sm:p-7">
          {activeTab === 'logs' && (
            <SupabaseLogsView
              logs={logs}
              loading={logsLoading}
              error={logsError}
              autoRefresh={autoRefresh}
              onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
              onRefresh={loadLogs}
              onGoToSimulator={() => setActiveTab('simulator')}
            />
          )}

          {activeTab === 'simulator' && (
            <SimulatorView
              onSimulate={handleSimulate}
              onViewLogs={() => setActiveTab('logs')}
            />
          )}

          {activeTab === 'dispatch' && (
            <DispatchView
              onDispatch={handleDispatch}
              onViewLogs={() => setActiveTab('logs')}
            />
          )}

          {activeTab === 'setup' && <SetupView health={health} />}
        </main>
      </div>
    </div>
  );
}
