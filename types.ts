
export enum RiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface ComplianceCertificate {
  id: string;
  supplier: string;
  issueDate: string;
  expiryDate: string;
  certificateBody: string;
  status: 'valid' | 'expired' | 'pending_renewal';
  ingredients: string[];
}

export interface RiskAnalysis {
  score: number;
  level: RiskLevel;
  factors: string[];
  explanation: string;
  confidence: number;
}

export interface MLOpsStats {
  accuracy: number;
  drift: number;
  latency: number;
  throughput: number;
  lastTraining: string;
}

export interface Node {
  id: string;
  type: 'supplier' | 'product' | 'ingredient';
  label: string;
  risk: number;
}

export interface Link {
  source: string;
  target: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  user: string;
  action: string;
  type: 'upload' | 'analysis' | 'mlops' | 'system';
  details: string;
}
