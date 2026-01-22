
import { LogEntry } from '../types';

const AUDIT_LOG_KEY = 'halal_trace_audit_logs';

export const getAuditLogs = (): LogEntry[] => {
  const logs = localStorage.getItem(AUDIT_LOG_KEY);
  if (!logs) return [];
  try {
    return JSON.parse(logs);
  } catch {
    return [];
  }
};

export const addAuditLog = (entry: Omit<LogEntry, 'id' | 'timestamp'>) => {
  const logs = getAuditLogs();
  const newEntry: LogEntry = {
    ...entry,
    id: Math.random().toString(36).substr(2, 9),
    timestamp: Date.now(),
  };
  const updatedLogs = [newEntry, ...logs];
  localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(updatedLogs));
  
  // Dispatch custom event to notify listeners (like the AuditTrail component)
  window.dispatchEvent(new Event('audit_log_updated'));
};
