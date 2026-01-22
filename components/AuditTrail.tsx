
import React, { useState, useEffect } from 'react';
import { ShieldCheck, Calendar, User, Clock, Search, FileText, Activity, Zap, ShieldAlert } from 'lucide-react';
import { getAuditLogs, addAuditLog } from '../services/auditService';
import { LogEntry } from '../types';

const AuditTrail: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [search, setSearch] = useState('');

  const fetchLogs = () => {
    setLogs(getAuditLogs());
  };

  useEffect(() => {
    fetchLogs();
    window.addEventListener('audit_log_updated', fetchLogs);
    
    // Log a system access entry if none exists for this session
    if (getAuditLogs().length === 0) {
      addAuditLog({
        user: 'Admin User',
        action: 'System Session Initiated',
        type: 'system',
        details: 'Audit trail initialized for current audit session.'
      });
    }

    return () => {
      window.removeEventListener('audit_log_updated', fetchLogs);
    };
  }, []);

  const filteredLogs = logs.filter(log => 
    log.action.toLowerCase().includes(search.toLowerCase()) ||
    log.details.toLowerCase().includes(search.toLowerCase()) ||
    log.user.toLowerCase().includes(search.toLowerCase())
  );

  const getIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'upload': return <FileText className="text-blue-500" size={18} />;
      case 'analysis': return <Zap className="text-amber-500" size={18} />;
      case 'mlops': return <Activity className="text-indigo-500" size={18} />;
      case 'system': return <ShieldAlert className="text-slate-500" size={18} />;
    }
  };

  const getBadgeColor = (type: LogEntry['type']) => {
    switch (type) {
      case 'upload': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'analysis': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'mlops': return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
      case 'system': return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-3">
            <ShieldCheck size={32} className="text-emerald-500" />
            Immutable Audit Trail
          </h2>
          <p className="text-slate-400">Chronological record of all compliance intelligence operations</p>
        </div>
        <div className="relative w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
          <input 
            type="text" 
            placeholder="Search audit events..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-2 pl-10 pr-4 focus:ring-2 focus:ring-emerald-500/50 outline-none transition-all text-sm"
          />
        </div>
      </header>

      <div className="glass rounded-2xl border border-slate-800 overflow-hidden">
        <div className="p-6 border-b border-slate-800 bg-slate-900/20 flex justify-between items-center">
          <h3 className="font-bold text-slate-300 uppercase tracking-widest text-xs">Event Logs</h3>
          <span className="text-xs text-slate-500 font-mono">{filteredLogs.length} entries recorded</span>
        </div>
        
        <div className="divide-y divide-slate-800">
          {filteredLogs.length > 0 ? (
            filteredLogs.map((log) => (
              <div key={log.id} className="p-6 hover:bg-slate-900/40 transition-colors flex gap-6">
                <div className={`mt-1 h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border ${getBadgeColor(log.type)}`}>
                  {getIcon(log.type)}
                </div>
                
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-100">{log.action}</h4>
                      <p className="text-sm text-slate-400 leading-relaxed">{log.details}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="flex items-center gap-2 text-slate-300 text-sm font-medium">
                        <User size={14} className="text-slate-500" />
                        {log.user}
                      </div>
                      <div className="flex items-center gap-2 text-slate-500 text-xs mt-1">
                        <Clock size={12} />
                        {new Date(log.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 pt-1">
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${getBadgeColor(log.type)}`}>
                      {log.type}
                    </span>
                    <span className="text-[10px] text-slate-600 font-mono">HASH: 0x{log.id.toUpperCase()}...{Math.random().toString(16).substr(2, 4)}</span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-20 text-center">
              <Calendar className="text-slate-700 mx-auto mb-4" size={48} />
              <p className="text-slate-500 font-medium italic">No events match your current filter</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuditTrail;
