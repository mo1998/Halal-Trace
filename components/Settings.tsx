import React from 'react';

const Settings: React.FC = () => {
  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h2 className="text-2xl font-bold">Application Settings</h2>
        <p className="text-slate-400">Configure your HalalTrace AI preferences and system parameters</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass p-6 rounded-2xl border border-slate-700/50">
          <h3 className="text-lg font-bold mb-4">General Preferences</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Dark Mode</p>
                <p className="text-sm text-slate-400">Enable dark theme across the application</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" defaultChecked />
                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Auto-refresh</p>
                <p className="text-sm text-slate-400">Automatically refresh data every 30 seconds</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" defaultChecked />
                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Email Notifications</p>
                <p className="text-sm text-slate-400">Receive email alerts for compliance issues</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" />
                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>
          </div>
        </div>

        <div className="glass p-6 rounded-2xl border border-slate-700/50">
          <h3 className="text-lg font-bold mb-4">AI Configuration</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Model Selection</label>
              <select className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                <option>BERT Large (Recommended)</option>
                <option>BERT Base</option>
                <option>RoBERTa</option>
                <option>Custom Model</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Confidence Threshold</label>
              <input 
                type="range" 
                min="0" 
                max="100" 
                defaultValue="85" 
                className="w-full accent-emerald-500"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>0%</span>
                <span>85%</span>
                <span>100%</span>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Processing Speed</label>
              <select className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                <option>Standard (Balanced)</option>
                <option>Fast (Less Accurate)</option>
                <option>Precise (Slower)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="glass p-6 rounded-2xl border border-slate-700/50">
        <h3 className="text-lg font-bold mb-4">API Keys & Integrations</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Groq API Key</label>
            <div className="flex gap-2">
              <input 
                type="password" 
                placeholder="sk-...xxxx" 
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
              />
              <button className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm">
                Save
              </button>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Gemini API Key</label>
            <div className="flex gap-2">
              <input 
                type="password" 
                placeholder="AI...xxxx" 
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
              />
              <button className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm">
                Save
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button className="border border-slate-700 text-slate-300 px-6 py-2 rounded-lg hover:bg-slate-800/50 transition-colors">
          Cancel
        </button>
        <button className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2 rounded-lg transition-colors">
          Save Changes
        </button>
      </div>
    </div>
  );
};

export default Settings;