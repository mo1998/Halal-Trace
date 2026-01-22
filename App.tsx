
import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import DocumentIntelligence from './components/DocumentIntelligence';
import RiskGraph from './components/RiskGraph';
import MLOpsMonitor from './components/MLOpsMonitor';
import AuditTrail from './components/AuditTrail';
import LogsPanel from './components/LogsPanel';
import { Search, Bell, User } from 'lucide-react';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'intelligence':
        return <DocumentIntelligence />;
      case 'graph':
        return <RiskGraph />;
      case 'mlops':
        return <MLOpsMonitor />;
      case 'compliance':
        return <AuditTrail />;
      case 'logs':
        return <LogsPanel />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500/30">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 ml-64 p-8 overflow-y-auto">
        {/* Top Header Bar */}
        <div className="flex justify-between items-center mb-10 pb-6 border-b border-slate-800">
          <div className="relative w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="Search supply chain entities..."
              className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-2 pl-10 pr-4 focus:ring-2 focus:ring-emerald-500/50 outline-none transition-all text-sm"
            />
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2 text-slate-400 hover:text-white transition-colors relative">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-slate-950"></span>
            </button>
            <div className="h-8 w-px bg-slate-800 mx-2"></div>
            <div className="flex items-center gap-3 pl-2">
              <div className="text-right">
                <p className="text-sm font-bold">Admin User</p>
                <p className="text-xs text-slate-500">Senior AI Auditor</p>
              </div>
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-700 rounded-full flex items-center justify-center font-bold text-white shadow-lg">
                AU
              </div>
            </div>
          </div>
        </div>

        {/* View Content */}
        <div className="animate-in fade-in duration-700">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;
