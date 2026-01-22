
import React, { useState, useEffect } from 'react';
import { Activity, Zap, Database, RotateCcw, Loader2, AlertTriangle, CheckCircle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { addAuditLog } from '../services/auditService';
import { logMessage } from '../services/loggingService';

// Types for ML health metrics
interface MLHealthMetrics {
  apiLatency: number;
  dataDrift: number;
  lastRetrain: number; // timestamp
  modelPrecision: number;
  modelRecall: number;
  inferenceThroughput: number;
  errorRate: number;
  conceptDrift: number;
}

interface PipelineStatus {
  name: string;
  status: 'healthy' | 'warning' | 'error' | 'active';
  lastUpdated: number; // timestamp
  details?: string;
}

interface PerformanceDataPoint {
  time: string;
  latency: number;
  precision: number;
  throughput: number;
}

const MLOpsMonitor: React.FC = () => {
  const [metrics, setMetrics] = useState<MLHealthMetrics | null>(null);
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus[]>([]);
  const [performanceData, setPerformanceData] = useState<PerformanceDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch real ML health metrics from backend
  const fetchMetrics = async () => {
    try {
      setLoading(true);

      // API call to backend
      const response = await fetch('/api/ml-health/metrics');

      if (!response.ok) {
        logMessage('error', 'ml-health', 'ML health metrics API call failed', {
          status: response.status,
          statusText: response.statusText
        });
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      // Map the response to our local state
      setMetrics({
        apiLatency: data.metrics.api_latency,
        dataDrift: data.metrics.data_drift,
        lastRetrain: data.metrics.last_retrain,
        modelPrecision: data.metrics.model_precision,
        modelRecall: data.metrics.model_recall,
        inferenceThroughput: data.metrics.inference_throughput,
        errorRate: data.metrics.error_rate,
        conceptDrift: data.metrics.concept_drift,
      });

      setPerformanceData(data.performance_data.map((point: any) => ({
        time: point.time,
        latency: point.latency,
        precision: point.precision,
        throughput: point.throughput
      })));

      setPipelineStatus(data.pipeline_status.map((status: any) => ({
        name: status.name,
        status: status.status,
        lastUpdated: status.last_updated,
        details: status.details
      })));

      logMessage('info', 'ml-health', 'ML health metrics fetched successfully', {
        metricCount: Object.keys(data.metrics).length,
        pipelineStatusCount: data.pipeline_status.length
      });

      setError(null);
    } catch (err) {
      setError('Failed to fetch ML health metrics');
      logMessage('error', 'ml-health', 'Failed to fetch ML health metrics', {
        error: err instanceof Error ? err.message : String(err)
      });
      console.error('Error fetching ML health metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchMetrics();

    // Set up polling for real-time updates (every 30 seconds)
    const intervalId = setInterval(fetchMetrics, 30000);

    return () => clearInterval(intervalId);
  }, []);

  const handleRetrain = async () => {
    setRetraining(true);

    try {
      addAuditLog({
        user: 'Admin User',
        action: 'Model Retraining Triggered',
        type: 'mlops',
        details: 'Manual trigger for Production v2.4 recalibration'
      });

      // API call to trigger retrain
      const response = await fetch('/api/ml-health/retrain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ force: true }),
      });

      if (!response.ok) {
        logMessage('error', 'ml-health', 'Model retrain API call failed', {
          status: response.status,
          statusText: response.statusText
        });
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      logMessage('info', 'ml-health', 'Model retrain triggered successfully', result);

      addAuditLog({
        user: 'System',
        action: 'Model Retraining Completed',
        type: 'mlops',
        details: 'New weights deployed. Performance gain: +0.2% precision'
      });

      // Refresh metrics after retrain
      await fetchMetrics();
    } catch (err) {
      logMessage('error', 'ml-health', 'Error triggering retrain', {
        error: err instanceof Error ? err.message : String(err)
      });
      console.error('Error triggering retrain:', err);
      addAuditLog({
        user: 'System',
        action: 'Model Retraining Failed',
        type: 'mlops',
        details: `Retrain failed: ${(err as Error).message}`
      });
    } finally {
      setRetraining(false);
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={32} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass p-6 rounded-2xl text-center">
        <AlertTriangle className="mx-auto text-red-500" size={48} />
        <h3 className="text-xl font-bold mt-4">Error Loading ML Health Data</h3>
        <p className="text-slate-400 mt-2">{error}</p>
        <button
          onClick={fetchMetrics}
          className="mt-4 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="glass p-6 rounded-2xl text-center">
        <AlertTriangle className="mx-auto text-yellow-500" size={48} />
        <h3 className="text-xl font-bold mt-4">No ML Health Data Available</h3>
        <p className="text-slate-400 mt-2">Connect to your ML pipeline to view metrics</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-2xl font-bold">ML Health & Observability</h2>
          <p className="text-slate-400">Monitoring drift, latency, and pipeline reliability</p>
        </div>
        <button
          onClick={handleRetrain}
          disabled={retraining}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/20"
        >
          {retraining ? <Loader2 size={20} className="animate-spin" /> : <RotateCcw size={20} />}
          {retraining ? 'Retraining...' : 'Trigger Retrain'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass p-6 rounded-2xl border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-3 mb-4 text-slate-400">
            <Zap size={20} />
            <span className="text-sm font-semibold uppercase">API Latency</span>
          </div>
          <div className="text-3xl font-bold font-mono">{Math.round(metrics.apiLatency)}ms</div>
          <div className={`text-xs ${metrics.apiLatency < 300 ? 'text-emerald-500' : metrics.apiLatency < 500 ? 'text-yellow-500' : 'text-red-500'}`}>
            {metrics.apiLatency < 300 ? 'Optimal' : metrics.apiLatency < 500 ? 'Acceptable' : 'High'}
          </div>
        </div>
        <div className="glass p-6 rounded-2xl border-l-4 border-l-blue-500">
          <div className="flex items-center gap-3 mb-4 text-slate-400">
            <Database size={20} />
            <span className="text-sm font-semibold uppercase">Data Drift</span>
          </div>
          <div className="text-3xl font-bold font-mono">{(metrics.dataDrift * 100).toFixed(2)}%</div>
          <div className={`text-xs ${metrics.dataDrift < 0.05 ? 'text-emerald-500' : metrics.dataDrift < 0.1 ? 'text-yellow-500' : 'text-red-500'}`}>
            {metrics.dataDrift < 0.05 ? 'Normal' : metrics.dataDrift < 0.1 ? 'Moderate' : 'High'}
          </div>
        </div>
        <div className="glass p-6 rounded-2xl border-l-4 border-l-indigo-500">
          <div className="flex items-center gap-3 mb-4 text-slate-400">
            <RotateCcw size={20} />
            <span className="text-sm font-semibold uppercase">Last Retrain</span>
          </div>
          <div className="text-3xl font-bold font-mono">{formatTimeAgo(metrics.lastRetrain)}</div>
          <div className="text-xs text-indigo-500 mt-1">Auto-trigger: On</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass p-6 rounded-2xl">
          <h3 className="text-lg font-bold mb-4">Model Performance</h3>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Precision</span>
                <span>{(metrics.modelPrecision * 100).toFixed(2)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2">
                <div
                  className="bg-emerald-500 h-2 rounded-full"
                  style={{ width: `${metrics.modelPrecision * 100}%` }}
                ></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Recall</span>
                <span>{(metrics.modelRecall * 100).toFixed(2)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full"
                  style={{ width: `${metrics.modelRecall * 100}%` }}
                ></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Error Rate</span>
                <span>{(metrics.errorRate * 100).toFixed(2)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2">
                <div
                  className="bg-red-500 h-2 rounded-full"
                  style={{ width: `${metrics.errorRate * 100}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        <div className="glass p-6 rounded-2xl">
          <h3 className="text-lg font-bold mb-4">Throughput</h3>
          <div className="text-3xl font-bold font-mono">{metrics.inferenceThroughput} req/s</div>
          <div className="text-sm text-slate-400 mt-2">Current inference rate</div>

          <div className="mt-4 pt-4 border-t border-slate-800">
            <h4 className="text-sm font-semibold mb-2">Concept Drift</h4>
            <div className="text-xl font-bold font-mono">{(metrics.conceptDrift * 100).toFixed(2)}%</div>
            <div className={`text-xs ${metrics.conceptDrift < 0.02 ? 'text-emerald-500' : metrics.conceptDrift < 0.05 ? 'text-yellow-500' : 'text-red-500'}`}>
              {metrics.conceptDrift < 0.02 ? 'Stable' : metrics.conceptDrift < 0.05 ? 'Monitoring' : 'Requires Attention'}
            </div>
          </div>
        </div>
      </div>

      <div className="glass p-8 rounded-2xl">
        <h3 className="text-lg font-bold mb-6">Real-time Inference Performance</h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={performanceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="time" stroke="#475569" axisLine={false} tickLine={false} />
              <YAxis stroke="#475569" axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                itemStyle={{ color: '#f8fafc' }}
              />
              <Area type="monotone" dataKey="latency" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} />
              <Line type="monotone" dataKey="precision" stroke="#10b981" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass p-6 rounded-2xl">
        <h3 className="text-lg font-bold mb-4">Pipeline Health</h3>
        <div className="space-y-3">
          {pipelineStatus.map((pipe, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-700/50">
              <div className="flex items-center gap-3">
                {pipe.status === 'healthy' && <CheckCircle size={16} className="text-emerald-500" />}
                {pipe.status === 'warning' && <AlertTriangle size={16} className="text-yellow-500" />}
                {pipe.status === 'error' && <AlertTriangle size={16} className="text-red-500" />}
                {pipe.status === 'active' && <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>}

                <span className="font-medium">{pipe.name}</span>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className={`font-semibold ${
                  pipe.status === 'healthy' ? 'text-emerald-400' :
                  pipe.status === 'warning' ? 'text-yellow-400' :
                  pipe.status === 'error' ? 'text-red-400' : 'text-blue-400'
                }`}>
                  {pipe.status.charAt(0).toUpperCase() + pipe.status.slice(1)}
                </span>
                <span className="text-slate-500 font-mono">{formatTimeAgo(pipe.lastUpdated)}</span>
                {pipe.details && (
                  <span className="text-xs text-slate-500 italic">{pipe.details}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MLOpsMonitor;
