import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [collapsed, setCollapsed] = useState(false);
  const [health, setHealth] = useState(null);
  const [healthChecking, setHealthChecking] = useState(true);

  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const simTimersRef = useRef([]);

  useEffect(() => {
    const timers = simTimersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  const loadHealth = useCallback(async ({ showChecking = false } = {}) => {
    if (showChecking) setHealthChecking(true);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      if (showChecking) setHealthChecking(false);
    }
  }, []);

  const loadLogs = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setLogsLoading(true);
    try {
      const data = await fetchLogs();
      setLogs(data.logs || []);
      setLogsError(null);
      setLastSyncedAt(new Date());
    } catch (err) {
      setLogsError(err.message);
    } finally {
      if (showSpinner) setLogsLoading(false);
    }
  }, []);

  const handleManualRefresh = useCallback(async () => {
    await Promise.all([
      loadHealth({ showChecking: true }),
      loadLogs({ showSpinner: true }),
    ]);
  }, [loadHealth, loadLogs]);

  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
      })
      .catch(() => {
        if (!active) return;
        setHealth(null);
      })
      .finally(() => {
        if (active) setHealthChecking(false);
      });

    fetchLogs()
      .then((data) => {
        if (!active) return;
        setLogs(data.logs || []);
        setLogsError(null);
        setLastSyncedAt(new Date());
      })
      .catch((err) => {
        if (!active) return;
        setLogsError(err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      loadHealth();
      loadLogs();
    }, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, loadHealth, loadLogs]);

  async function handleSimulate(payload) {
    const res = await simulateSignedWebhook(payload);
    await loadLogs();
    if (Array.isArray(res.timeline)) {
      res.timeline
        .filter((step) => step.delayMs > 0)
        .forEach((step) => {
          const timerId = setTimeout(() => {
            loadLogs();
          }, step.delayMs + 450);
          simTimersRef.current.push(timerId);
        });
    }
    return res;
  }

  async function handleDispatch(payload) {
    const res = await dispatchAgentAction(payload);
    await loadLogs();
    return res;
  }

  return (
    <div className="app-dashboard flex min-h-screen flex-col bg-[#151515] text-white md:h-screen md:flex-row md:overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        health={health}
        healthChecking={healthChecking}
      />

      <main className="flex min-h-0 flex-1 flex-col p-2.5 md:p-3 md:pl-0">
        <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-x-hidden overflow-y-auto rounded-[24px] border border-[rgba(255,255,255,0.04)] bg-[#1a1a1a] p-5 md:p-7">
          <div key={activeTab} className="panel-enter flex min-h-0 w-full flex-1 flex-col">
            {activeTab === 'logs' && (
              <SupabaseLogsView
                logs={logs}
                loading={logsLoading}
                error={logsError}
                lastSyncedAt={lastSyncedAt}
                autoRefresh={autoRefresh}
                onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
                onRefresh={handleManualRefresh}
                onGoToSimulator={() => setActiveTab('simulator')}
                onGoToDispatch={() => setActiveTab('dispatch')}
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
          </div>
        </div>
      </main>
    </div>
  );
}
