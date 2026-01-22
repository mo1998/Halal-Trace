import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Info, X, Clock, Search, Filter } from 'lucide-react';
import { getLogs, getRecentErrors, LogEntry } from '../services/loggingService';

const LogsPanel: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<LogEntry[]>([]);
  const [selectedService, setSelectedService] = useState<'all' | 'ocr' | 'analysis' | 'ml-health'>('all');
  const [selectedLevel, setSelectedLevel] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  // Load logs initially and set up refresh
  useEffect(() => {
    const loadLogs = () => {
      const allLogs = getLogs();
      setLogs(allLogs);
      applyFilters(allLogs);
    };

    loadLogs();

    // Refresh logs every 5 seconds
    const interval = setInterval(loadLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const applyFilters = (logsToFilter: LogEntry[]) => {
    let filtered = [...logsToFilter];

    if (selectedService !== 'all') {
      filtered = filtered.filter(log => log.service === selectedService);
    }

    if (selectedLevel !== 'all') {
      filtered = filtered.filter(log => log.level === selectedLevel);
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(log => 
        log.message.toLowerCase().includes(term) ||
        (log.details && JSON.stringify(log.details).toLowerCase().includes(term))
      );
    }

    setFilteredLogs(filtered);
  };

  useEffect(() => {
    applyFilters(logs);
  }, [selectedService, selectedLevel, searchTerm, logs]);

  const getLevelIcon = (level: string) => {
    switch (level) {
      case 'error': return <AlertTriangle className="text-red-500" size={16} />;
      case 'warn': return <AlertTriangle className="text-yellow-500" size={16} />;
      case 'info': return <Info className="text-blue-500" size={16} />;
      default: return <Info className="text-gray-500" size={16} />;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error': return 'bg-red-500/10 border-red-500/20';
      case 'warn': return 'bg-yellow-500/10 border-yellow-500/20';
      case 'info': return 'bg-blue-500/10 border-blue-500/20';
      default: return 'bg-gray-500/10 border-gray-500/20';
    }
  };

  const getServiceColor = (service: string) => {
    switch (service) {
      case 'ocr': return 'text-purple-400';
      case 'analysis': return 'text-emerald-400';
      case 'ml-health': return 'text-indigo-400';
      default: return 'text-gray-400';
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const recentErrors = getRecentErrors(undefined, 24);

  return (
    <div className="glass p-6 rounded-2xl border border-slate-700/50">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Clock size={20} className="text-slate-400" />
            System Logs
          </h3>
          <p className="text-slate-500 text-sm">Monitoring OCR and analysis service operations</p>
        </div>
        {recentErrors.length > 0 && (
          <div className="flex items-center gap-2 bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20">
            <AlertTriangle size={16} className="text-red-500" />
            <span className="text-red-400 text-sm font-medium">{recentErrors.length} recent errors</span>
          </div>
        )}
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-500" />
          <select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value as any)}
            className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
          >
            <option value="all">All Services</option>
            <option value="ocr">OCR Service</option>
            <option value="analysis">Analysis Service</option>
            <option value="ml-health">ML Health Service</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value as any)}
            className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
          >
            <option value="all">All Levels</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="error">Error</option>
          </select>
        </div>

        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg pl-10 pr-4 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
        </div>
      </div>

      <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
        {filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <p>No logs found with current filters</p>
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div 
              key={log.id} 
              className={`p-4 rounded-xl border ${getLevelColor(log.level)} cursor-pointer transition-all`}
              onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
            >
              <div className="flex items-start gap-3">
                {getLevelIcon(log.level)}
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold uppercase tracking-widest ${getServiceColor(log.service)}`}>
                          {log.service}
                        </span>
                        <span className="text-xs text-slate-500">{formatTimestamp(log.timestamp)}</span>
                      </div>
                      <p className="font-medium mt-1">{log.message}</p>
                    </div>
                    <button 
                      className="text-slate-500 hover:text-slate-300"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedLog(expandedLog === log.id ? null : log.id);
                      }}
                    >
                      {expandedLog === log.id ? <X size={16} /> : <Info size={16} />}
                    </button>
                  </div>

                  {expandedLog === log.id && log.details && (
                    <div className="mt-3 pt-3 border-t border-slate-700/50 text-sm text-slate-300">
                      <pre className="whitespace-pre-wrap break-words bg-slate-900/50 p-3 rounded-lg overflow-x-auto">
                        {JSON.stringify(log.details, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default LogsPanel;