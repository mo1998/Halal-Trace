
import React, { useState, useEffect, useMemo } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, BarChart, Bar, Cell 
} from 'recharts';
import { AlertTriangle, CheckCircle, TrendingDown, ShieldCheck as LucideShieldCheck, Cpu } from 'lucide-react';

const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#6366f1'];

const Dashboard: React.FC = () => {
  const [history, setHistory] = useState<any[]>([]);

  const loadData = () => {
    const saved = localStorage.getItem('halal_trace_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('halal_data_updated', loadData);
    return () => window.removeEventListener('halal_data_updated', loadData);
  }, []);

  const stats = useMemo(() => {
    if (history.length === 0) {
      return {
        avgRisk: 0,
        activePipeline: 'Idle',
        avgConf: 0,
        anomalies: 0,
        chartData: [],
        riskDistribution: []
      };
    }

    const avgRisk = history.reduce((acc, curr) => {
      const isSuspect = curr.riskAssessment.toLowerCase().includes('warning') || 
                       curr.riskAssessment.toLowerCase().includes('risk');
      return acc + (isSuspect ? 75 : 10);
    }, 0) / history.length;

    const avgConf = history.reduce((acc, curr) => acc + (curr.ocrConfidence || 0), 0) / history.length;
    const anomalies = history.filter(h => h.riskAssessment.toLowerCase().includes('risk') || h.riskAssessment.toLowerCase().includes('warning')).length;

    // Build chart data from history
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayDocs = history.filter(h => new Date(h.timestamp).toDateString() === d.toDateString());
      
      return {
        name: dateStr,
        count: dayDocs.length,
        risk: dayDocs.length > 0 ? (dayDocs.filter(doc => doc.riskAssessment.toLowerCase().includes('warning')).length / dayDocs.length) * 100 : 0
      };
    });

    const riskDist = [
      { name: 'Compliant', val: history.filter(h => h.riskAssessment.toLowerCase().includes('automated verification')).length },
      { name: 'Warnings', val: history.filter(h => h.riskAssessment.toLowerCase().includes('warning')).length },
      { name: 'Uncertain', val: history.filter(h => !h.riskAssessment.toLowerCase().includes('automated') && !h.riskAssessment.toLowerCase().includes('warning')).length },
    ];

    return {
      avgRisk: avgRisk.toFixed(1),
      activePipeline: history.length > 0 ? 'Active Edge' : 'Idle',
      avgConf: avgConf.toFixed(1) + '%',
      anomalies,
      chartData: last7Days,
      riskDistribution: riskDist
    };
  }, [history]);

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-3xl font-bold">Local-First AI Dashboard</h2>
          <p className="text-slate-400">Live intelligence running on local Tesseract + BERT WASM</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 p-2 px-4 rounded-xl">
          <div className="p-2 bg-emerald-500/10 rounded-lg">
            <Cpu size={20} className="text-emerald-500" />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase">Inference Engine</p>
            <p className="text-xs font-mono text-emerald-400">Transformers.js (WASM)</p>
          </div>
        </div>
      </header>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Computed Risk Index', val: stats.avgRisk, sub: 'Local Heuristics', icon: TrendingDown, color: 'text-emerald-500' },
          { label: 'Pipeline State', val: stats.activePipeline, sub: 'In-Browser Inference', icon: CheckCircle, color: 'text-blue-500' },
          { label: 'BERT Extraction Conf.', val: stats.avgConf, sub: 'NER & Entity Matching', icon: LucideShieldCheck, color: 'text-indigo-500' },
          { label: 'Risk Flags', val: stats.anomalies, sub: 'Anomalies Detected', icon: AlertTriangle, color: 'text-amber-500' },
        ].map((m, i) => (
          <div key={i} className="glass p-6 rounded-2xl border border-slate-700/50">
            <div className="flex justify-between items-start mb-4">
              <div className={`p-3 rounded-xl bg-slate-800/50 ${m.color}`}>
                {React.createElement(m.icon as any, { size: 24 })}
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-100">{m.val}</div>
            <div className="text-slate-500 font-medium mb-1 uppercase text-[10px] tracking-widest">{m.label}</div>
            <div className="text-xs text-slate-400">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass p-6 rounded-2xl h-[400px]">
          <h3 className="text-lg font-bold mb-6">Historical Processing Volume</h3>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stats.chartData}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" axisLine={false} tickLine={false} />
              <YAxis stroke="#64748b" axisLine={false} tickLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                itemStyle={{ color: '#f8fafc' }}
              />
              <Area type="monotone" dataKey="count" stroke="#10b981" fillOpacity={1} fill="url(#colorCount)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass p-6 rounded-2xl flex flex-col h-[400px]">
          <h3 className="text-lg font-bold mb-6">Risk Profile Distribution</h3>
          {history.length > 0 ? (
            <>
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.riskDistribution} layout="vertical">
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={10} width={80} />
                    <Tooltip />
                    <Bar dataKey="val" radius={[0, 4, 4, 0]}>
                      {stats.riskDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                <div className="text-sm flex justify-between">
                  <span className="text-slate-400">Total Analyzed</span>
                  <span className="text-slate-100 font-mono">{history.length}</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1 text-[8px] overflow-hidden">
                  <div className="bg-emerald-500 h-full w-full"></div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-600 italic text-sm text-center">
              No analysis data found.<br/>Process documents to generate insights.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
