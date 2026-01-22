// Logging service for tracking OCR and analysis failures
export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error';
  service: 'ocr' | 'analysis' | 'ml-health';
  message: string;
  details?: any;
}

let logs: LogEntry[] = [];

export const logMessage = (level: 'info' | 'warn' | 'error', service: 'ocr' | 'analysis' | 'ml-health', message: string, details?: any) => {
  const logEntry: LogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    timestamp: Date.now(),
    level,
    service,
    message,
    details
  };
  
  logs.push(logEntry);
  
  // Also log to console for debugging
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  logFn(`[${level.toUpperCase()} - ${service.toUpperCase()}] ${message}`, details || '');
  
  // Keep only the last 1000 log entries to prevent memory issues
  if (logs.length > 1000) {
    logs = logs.slice(-1000);
  }
};

export const getLogs = (service?: 'ocr' | 'analysis' | 'ml-health', level?: 'info' | 'warn' | 'error', limit: number = 50): LogEntry[] => {
  let filteredLogs = logs;
  
  if (service) {
    filteredLogs = filteredLogs.filter(log => log.service === service);
  }
  
  if (level) {
    filteredLogs = filteredLogs.filter(log => log.level === level);
  }
  
  return filteredLogs.slice(-limit).reverse(); // Return most recent first
};

export const getRecentErrors = (service?: 'ocr' | 'analysis' | 'ml-health', hours: number = 24): LogEntry[] => {
  const timeThreshold = Date.now() - (hours * 60 * 60 * 1000);
  return logs
    .filter(log => log.level === 'error' && log.timestamp >= timeThreshold && (!service || log.service === service))
    .sort((a, b) => b.timestamp - a.timestamp);
};

export const clearLogs = () => {
  logs = [];
};