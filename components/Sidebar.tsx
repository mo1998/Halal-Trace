
import React from 'react';
import { LayoutDashboard, FileText, Activity, Share2, ShieldCheck, Settings, FileText as LogIcon, List } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'intelligence', label: 'Document Intel', icon: FileText },
    { id: 'graph', label: 'Network Graph', icon: Share2 },
    { id: 'mlops', label: 'ML Health', icon: Activity },
    { id: 'compliance', label: 'Audit Trail', icon: ShieldCheck },
    { id: 'logs', label: 'System Logs', icon: List },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="w-64 h-screen bg-slate-900 border-r border-slate-800 flex flex-col p-4 fixed left-0 top-0">
      <div className="flex items-center gap-2 px-4 mb-10">
        <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center font-bold text-white">H</div>
        <h1 className="text-xl font-bold tracking-tight text-white">HalalTrace <span className="text-emerald-500">AI</span></h1>
      </div>

      <nav className="flex-1 space-y-2">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
              activeTab === item.id
                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon size={20} />
            <span className="font-medium">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-auto p-4 glass rounded-2xl border border-slate-700/50">
        <div className="text-xs text-slate-500 mb-1 uppercase tracking-wider font-semibold">Model Status</div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
          <div className="text-sm font-medium text-slate-200">Production v2.4</div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
