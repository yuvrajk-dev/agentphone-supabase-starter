import { useCallback, useEffect, useState } from 'react';
import DispatchPanel from './components/DispatchPanel.jsx';
import LogsFeed from './components/LogsFeed.jsx';
import TopBar from './components/TopBar.jsx';
import {
  dispatchAgentAction,
  fetchHealth,
  fetchLogs,
  simulateSignedWebhook,
} from './lib/api.js';

export default function App() {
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
    <div className="min-h-screen bg-[#050505] text-[#e8e8e8]">
      <TopBar health={health} healthError={healthError} />

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-5 py-7 sm:px-8 lg:grid-cols-[380px_1fr] lg:items-start">
        <DispatchPanel onSimulate={handleSimulate} onDispatch={handleDispatch} />

        <LogsFeed
          logs={logs}
          loading={logsLoading}
          error={logsError}
          autoRefresh={autoRefresh}
          onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
          onRefresh={loadLogs}
        />
      </main>
    </div>
  );
}
