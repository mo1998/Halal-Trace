
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import DocumentIntelligence from './components/DocumentIntelligence';
import RiskGraph from './components/RiskGraph';
import MLOpsMonitor from './components/MLOpsMonitor';
import AuditTrail from './components/AuditTrail';
import LogsPanel from './components/LogsPanel';
import Settings from './components/Settings';
import AuthForm from './components/AuthForm';
import { Search, Bell, User, Check, X, LogOut } from 'lucide-react';
import { isAuthenticated, getCurrentUser, logoutUser } from './services/authService';

// Protected Route Component
const ProtectedRoute: React.FC<{ children: JSX.Element }> = ({ children }) => {
  const location = useLocation();

  if (!isAuthenticated()) {
    // Redirect to login page with return url
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

// Main App Layout Component
const AppLayout: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ username: string } | null>(null);

  // Sample notifications data
  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: "High-Risk Certificate Detected",
      description: "Certificate #HC-2024-7892 flagged for suspicious ingredient patterns",
      time: "2 min ago",
      type: "warning",
      read: false
    },
    {
      id: 2,
      title: "Model Retraining Complete",
      description: "BERT-NER model retrained with 94.2% accuracy improvement",
      time: "15 min ago",
      type: "info",
      read: false
    },
    {
      id: 3,
      title: "Compliance Alert",
      description: "Supplier ABC Food Corp requires recertification by Jan 31",
      time: "1 hour ago",
      type: "critical",
      read: true
    },
    {
      id: 4,
      title: "OCR Processing Complete",
      description: "Document analysis for Premium Spices Inc. finished",
      time: "3 hours ago",
      type: "success",
      read: true
    }
  ]);

  useEffect(() => {
    // Load current user if authenticated
    if (isAuthenticated()) {
      getCurrentUser()
        .then(user => {
          setCurrentUser({ username: user.username });
        })
        .catch(error => {
          console.error('Failed to get current user:', error);
          // If getting user fails, logout the user
          logoutUser();
          window.location.href = '/login';
        });
    }
  }, []);

  const handleLogout = () => {
    logoutUser();
    window.location.href = '/login';
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const toggleNotificationRead = (id: number) => {
    setNotifications(notifications.map(notification =>
      notification.id === id ? {...notification, read: !notification.read} : notification
    ));
  };

  const markAllAsRead = () => {
    setNotifications(notifications.map(notification => ({...notification, read: true})));
  };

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
      case 'settings':
        return <Settings />;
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
            {/* Notification Dropdown */}
            <div className="relative">
              <button
                className="p-2 text-slate-400 hover:text-white transition-colors relative"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 rounded-full border-2 border-slate-950 flex items-center justify-center text-[8px] font-bold">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-700 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="p-4 border-b border-slate-700 flex justify-between items-center">
                    <h3 className="font-bold">Notifications</h3>
                    <button
                      onClick={markAllAsRead}
                      className="text-xs text-emerald-500 hover:text-emerald-400"
                    >
                      Mark all as read
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-slate-500">
                        No notifications
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`p-4 border-b border-slate-700/50 hover:bg-slate-700/50 transition-colors ${
                            !notification.read ? 'bg-slate-700/30' : ''
                          }`}
                        >
                          <div className="flex justify-between">
                            <div className="flex items-start gap-3">
                              <div className={`mt-1 w-2 h-2 rounded-full ${
                                notification.type === 'critical' ? 'bg-red-500' :
                                notification.type === 'warning' ? 'bg-amber-500' :
                                notification.type === 'info' ? 'bg-blue-500' : 'bg-emerald-500'
                              }`}></div>
                              <div>
                                <h4 className="font-medium">{notification.title}</h4>
                                <p className="text-sm text-slate-400 mt-1">{notification.description}</p>
                                <p className="text-xs text-slate-500 mt-2">{notification.time}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => toggleNotificationRead(notification.id)}
                              className="text-slate-500 hover:text-slate-300"
                            >
                              {notification.read ? <Check size={16} /> : <X size={16} />}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-3 text-center text-xs text-slate-500 border-t border-slate-700">
                    <button
                      onClick={() => setNotificationsOpen(false)}
                      className="hover:text-slate-300"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="h-8 w-px bg-slate-800 mx-2"></div>
            <div className="flex items-center gap-3 pl-2 relative">
              <div className="text-right">
                <p className="text-sm font-bold">{currentUser?.username || 'Guest User'}</p>
                <p className="text-xs text-slate-500">Senior AI Auditor</p>
              </div>
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-700 rounded-full flex items-center justify-center font-bold text-white shadow-lg">
                {currentUser?.username?.charAt(0) || 'G'}
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="ml-2 p-2 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-800"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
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

const App: React.FC = () => {
  const handleLoginSuccess = () => {
    // Update user state after login
    // In a real app, you would fetch user details here
  };

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<AuthForm onLoginSuccess={handleLoginSuccess} isRegisterMode={false} />} />
        <Route path="/register" element={<AuthForm onLoginSuccess={handleLoginSuccess} isRegisterMode={true} />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
};

export default App;
