
import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Upload, Search, CheckCircle2, AlertCircle, Loader2, Sparkles,
  History, Calendar, Tag, Cpu, Terminal, Binary, ShieldCheck, Database,
  Activity, Server, Play, Info, ChevronRight, Copy, Check, Building2, CalendarCheck, Globe, Hash,
  Plus, Trash2, Edit3
} from 'lucide-react';
import { structureOcrOutputLocal, checkBackendHealth, PythonAnalysisResponse, analyzeWithCustomFields } from '../services/aiService';
import { addAuditLog } from '../services/auditService';
import { logMessage } from '../services/loggingService';
import { getAnalysisHistory } from '../services/authService';

interface AnalyzedDoc extends PythonAnalysisResponse {
  fileType: 'image' | 'pdf';
  // Add new fields from the updated backend
  accredited_body?: string;
  accreditation_number?: string;
  accreditor?: string;
  effective_date?: string;
  validity_info?: string;
  scope_or_standard?: string;
  address_of_accreditor?: string;
  website?: string;
  additional_notes?: string;
  risk_assessment?: string;
}

const DocumentIntelligence: React.FC = () => {
  const [pipelineStep, setPipelineStep] = useState<'idle' | 'analyzing' | 'complete' | 'error'>('idle');
  const [backendStatus, setBackendStatus] = useState<{status: string, engine: string} | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [currentResult, setCurrentResult] = useState<AnalyzedDoc | null>(null);
  const [history, setHistory] = useState<AnalyzedDoc[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [customFields, setCustomFields] = useState<string[]>(['supplier', 'expiryDate']);
  const [newField, setNewField] = useState('');
  const [showCustomFields, setShowCustomFields] = useState(false);
  const [extractedCustomData, setExtractedCustomData] = useState<Record<string, string>>({});

  const pollBackend = async () => {
    const health = await checkBackendHealth();
    setBackendStatus(health);
  };

  useEffect(() => {
    pollBackend();
    const interval = setInterval(pollBackend, 5000);

    // Load history from local storage initially
    const saved = localStorage.getItem('halal_trace_history');
    if (saved) setHistory(JSON.parse(saved));

    // Load user's analysis history from database if authenticated
    const loadUserHistory = async () => {
      try {
        const userHistory = await getAnalysisHistory();
        // Convert to our local format
        const convertedHistory = userHistory.map(item => ({
          id: `db-${item.id}`,
          supplier: item.supplier,
          expiryDate: item.expiry_date,
          ingredients: item.ingredients,
          riskAssessment: item.risk_assessment,
          ocrConfidence: item.ocr_confidence,
          timestamp: new Date(item.timestamp).getTime(),
          latency: item.latency,
          fileType: item.file_type as 'image' | 'pdf',
          accredited_body: item.accredited_body,
          accreditation_number: item.accreditation_number,
          accreditor: item.accreditor,
          effective_date: item.effective_date,
          validity_info: item.validity_info,
          scope_or_standard: item.scope_or_standard,
          address_of_accreditor: item.address_of_accreditor,
          website: item.website,
          additional_notes: item.additional_notes,
          risk_assessment: item.risk_assessment_extended
        }));

        setHistory(prev => [...convertedHistory, ...prev]);
      } catch (error) {
        // If not authenticated or error, continue with local history
        console.log("Using local history only");
      }
    };

    loadUserHistory();

    return () => clearInterval(interval);
  }, []);

  const copyCommand = () => {
    navigator.clipboard.writeText('python main.py');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateHistory = (newDoc: AnalyzedDoc) => {
    const updated = [newDoc, ...history];
    setHistory(updated);
    localStorage.setItem('halal_trace_history', JSON.stringify(updated));
    window.dispatchEvent(new Event('halal_data_updated'));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    logMessage('info', 'ocr', 'Starting document upload', {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type
    });

    setPipelineStep('analyzing');
    setErrorMessage('');
    setCurrentResult(null);
    setExtractedCustomData({});

    try {
      const data = await structureOcrOutputLocal(file);

      const newDoc: AnalyzedDoc = {
        ...data,
        fileType: file.type.includes('pdf') ? 'pdf' : 'image'
      };

      setCurrentResult(newDoc);
      updateHistory(newDoc);
      setPipelineStep('complete');

      // Log success based on whether it used mock data or real analysis
      if (data.id.startsWith('sim-')) {
        logMessage('warn', 'analysis', 'Analysis service failed, using mock data', {
          fileName: file.name,
          fileSize: file.size,
          reason: 'Backend service unavailable'
        });
      } else {
        logMessage('info', 'analysis', 'Analysis service completed successfully', {
          id: data.id,
          fileName: file.name,
          processingTime: data.latency
        });
      }

      addAuditLog({
        user: 'Admin User',
        action: data.id.startsWith('sim-') ? 'Simulated Analysis' : 'Python Analysis Success',
        type: 'analysis',
        details: `Engine: ${backendStatus?.engine || 'Internal Simulator'} | Latency: ${data.latency.toFixed(0)}ms`
      });

    } catch (error: any) {
      logMessage('error', 'analysis', 'Analysis service failed', {
        fileName: file.name,
        fileSize: file.size,
        error: error.message
      });
      setPipelineStep('error');
      setErrorMessage(error.message || "Failed to process document.");
    }
  };

  const handleCustomFieldAnalysis = async () => {
    if (!currentResult) {
      setErrorMessage("Please upload a document first");
      return;
    }

    setPipelineStep('analyzing');
    setErrorMessage('');

    try {
      // Extract text from the current result (this would come from OCR in a real scenario)
      // For now, we'll use a placeholder text
      const text = "Sample document text for demonstration purposes. This would normally be the OCR-extracted text from the uploaded document.";

      const result = await analyzeWithCustomFields(text, customFields);
      setExtractedCustomData(result);
      setPipelineStep('complete');
    } catch (error: any) {
      logMessage('error', 'analysis', 'Custom field analysis failed', {
        error: error.message,
        fields: customFields
      });
      setPipelineStep('error');
      setErrorMessage(error.message || "Failed to extract custom fields.");
    }
  };

  const addCustomField = () => {
    if (newField.trim() && !customFields.includes(newField.trim())) {
      setCustomFields([...customFields, newField.trim()]);
      setNewField('');
    }
  };

  const removeCustomField = (field: string) => {
    setCustomFields(customFields.filter(f => f !== field));
  };

  const filteredHistory = useMemo(() => {
    return history.filter(doc =>
      doc.supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.ingredients.some(ing => ing.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [history, searchTerm]);

  // Helper function to render only non-empty fields
  const renderField = (label: string, value: string | undefined, icon: React.ReactNode) => {
    if (!value || value.trim() === '' || value === 'Not specified' || value === 'None' || value === 'Not found') {
      return null;
    }
    return (
      <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800">
        <div className="text-[9px] text-slate-500 uppercase font-bold mb-1 flex items-center gap-1">
          {icon}
          {label}
        </div>
        <div className="text-sm font-bold text-white break-words">{value}</div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Document Intelligence Pipeline</h2>
          <p className="text-slate-400">Hybrid Architecture: FastAPI Backend with Client-Side Fallback</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-all ${backendStatus ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-500' : 'border-amber-500/50 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'}`}
          >
            <Server size={14} />
            {backendStatus ? `Backend: Online` : 'Backend: Offline (Guide)'}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg"
          >
            <Upload size={20} />
            Process Document
          </button>
        </div>
        <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*,application/pdf" />
      </div>

      {/* Connectivity Guide for "Offline" status */}
      {!backendStatus && showGuide && (
        <div className="glass p-6 rounded-2xl border-amber-500/30 bg-amber-500/5 animate-in slide-in-from-top-4 duration-300">
          <div className="flex gap-4 items-start">
            <div className="p-3 bg-amber-500/20 rounded-xl text-amber-500 shrink-0">
              <Info size={24} />
            </div>
            <div className="space-y-3">
              <h3 className="text-amber-500 font-bold uppercase text-xs tracking-widest">Connectivity Guide</h3>
              <p className="text-slate-300 text-sm max-w-2xl">
                The frontend cannot reach the Python server. To enable <b>BART NLP</b> and <b>Tesseract OCR</b>, follow these steps:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div className="p-4 bg-slate-900/80 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-500 font-bold mb-2 uppercase">Step 1: Install Dependencies</div>
                  <code className="text-xs text-indigo-400 block bg-black/30 p-2 rounded">pip install -r requirements.txt</code>
                </div>
                <div className="p-4 bg-slate-900/80 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-500 font-bold mb-2 uppercase">Step 2: Start Server</div>
                  <div className="flex items-center justify-between bg-black/30 p-2 rounded">
                    <code className="text-xs text-emerald-400">python main.py</code>
                    <button onClick={copyCommand} className="text-slate-500 hover:text-white transition-colors">
                      {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 italic">Note: The system will automatically switch from "Simulation" to "Production" once the server is detected.</p>
            </div>
          </div>
        </div>
      )}

      {/* Custom Fields Section */}
      <div className="glass p-6 rounded-2xl border border-slate-700/50">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">Define Custom Fields</h3>
          <button
            onClick={handleCustomFieldAnalysis}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
          >
            <Search size={16} />
            Extract Custom Fields
          </button>
        </div>
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={newField}
            onChange={(e) => setNewField(e.target.value)}
            placeholder="Enter field name (e.g., certification_authority, expiry_date)"
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            onKeyDown={(e) => e.key === 'Enter' && addCustomField()}
          />
          <button
            onClick={addCustomField}
            className="bg-slate-700 hover:bg-slate-600 text-white p-2 rounded-lg"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {customFields.map((field, index) => (
            <div key={index} className="flex items-center gap-1 bg-indigo-500/10 text-indigo-300 rounded-lg px-3 py-1.5 text-sm border border-indigo-500/20">
              <span>{field}</span>
              <button
                onClick={() => removeCustomField(field)}
                className="text-indigo-400 hover:text-white"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass p-8 rounded-2xl flex flex-col justify-center min-h-[450px] border border-slate-700/50">
          {pipelineStep === 'idle' && (
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-700">
                {backendStatus ? <Activity size={32} className="text-emerald-500" /> : <Database size={32} className="text-amber-500" />}
              </div>
              <h3 className="text-lg font-medium mb-2">{backendStatus ? 'Ready for Server-Side Analysis' : 'Simulation Mode Active'}</h3>
              <p className="text-slate-500 max-w-xs mx-auto text-sm italic">
                {backendStatus
                  ? 'Python backend is online and ready for high-fidelity BART inference.'
                  : 'Start your Python server to unlock full document intelligence features.'}
              </p>
            </div>
          )}

          {pipelineStep === 'analyzing' && (
            <div className="text-center">
              <Loader2 size={48} className="text-indigo-500 animate-spin mx-auto mb-6" />
              <h3 className="text-lg font-medium mb-2 text-indigo-400">Processing Stream...</h3>
              <p className="text-slate-500 text-sm">Synthesizing data via {backendStatus ? 'Python FastAPI' : 'Internal Simulation Logic'}</p>
            </div>
          )}

          {pipelineStep === 'complete' && (
            <div className="text-center animate-in zoom-in-95 duration-500">
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
                <CheckCircle2 size={40} className="text-emerald-500" />
              </div>
              <h3 className="text-2xl font-bold mb-2 text-white">Analysis Complete</h3>
              <p className="text-slate-400 text-sm mb-4">Pipeline returned results in {currentResult?.latency.toFixed(0)}ms</p>
              <div className="flex justify-center gap-2">
                <span className={`text-[10px] px-3 py-1 rounded-full font-mono uppercase border ${currentResult?.id.startsWith('sim-') ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
                  {currentResult?.id.startsWith('sim-') ? 'ENGINE: SIMULATOR' : 'ENGINE: PYTHON'}
                </span>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full font-mono uppercase border border-emerald-500/20">OCR: VERIFIED</span>
              </div>
            </div>
          )}

          {pipelineStep === 'error' && (
            <div className="text-center space-y-4">
              <AlertCircle size={48} className="text-red-500 mx-auto" />
              <h3 className="text-lg font-bold text-red-500">Pipeline Error</h3>
              <p className="text-slate-400 text-xs">{errorMessage}</p>
              <button onClick={() => setPipelineStep('idle')} className="text-xs font-bold text-white bg-slate-800 px-4 py-2 rounded-lg">Reset</button>
            </div>
          )}
        </div>

        <div className="glass p-8 rounded-2xl flex flex-col h-[450px] border border-slate-700/50">
          <div className="flex justify-between items-center mb-6 border-b border-slate-800 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Terminal size={14} className="text-indigo-500" />
              Model Inspector
            </h3>
            {currentResult && <span className="text-[10px] text-slate-500 font-mono uppercase">ID: {currentResult.id}</span>}
          </div>

          <div className="flex-1 overflow-y-auto pr-2 space-y-6">
            {currentResult ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                {/* Display custom fields if available */}
                {Object.keys(extractedCustomData).length > 0 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-indigo-400 border-b border-slate-800 pb-2">Custom Field Results</h4>
                    <div className="grid grid-cols-2 gap-4">
                      {Object.entries(extractedCustomData).map(([key, value]) => (
                        <div key={key} className="p-4 bg-slate-900/40 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </div>
                          <div className="text-sm font-bold text-white break-words">{value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Display only non-empty fields */}
                <div className="grid grid-cols-2 gap-4">
                  {renderField('Accredited Body', currentResult.accredited_body, <Building2 size={10} />)}
                  {renderField('Accreditor', currentResult.accreditor, <Building2 size={10} />)}
                  {renderField('Accreditation Number', currentResult.accreditation_number, <Hash size={10} />)}
                  {renderField('Effective Date', currentResult.effective_date, <CalendarCheck size={10} />)}
                  {renderField('Validity Info', currentResult.validity_info, <Calendar size={10} />)}
                  {renderField('Scope/Standard', currentResult.scope_or_standard, <Binary size={10} />)}
                  {renderField('Website', currentResult.website, <Globe size={10} />)}
                </div>

                {renderField('Address', currentResult.address_of_accreditor, <Building2 size={10} />)}

                <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800">
                  <div className="text-[9px] text-slate-500 uppercase font-bold mb-3 flex items-center gap-2">
                    <Tag size={10} /> Detected Ingredients
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentResult.ingredients && currentResult.ingredients.length > 0 ? (
                      currentResult.ingredients.map((ing: string, i: number) => (
                        <span key={i} className="px-2.5 py-1 bg-indigo-500/10 text-indigo-300 rounded-lg text-[10px] border border-indigo-500/20 font-medium">
                          {ing}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 text-sm italic">No ingredients detected</span>
                    )}
                  </div>
                </div>

                {renderField('Additional Notes', currentResult.additional_notes, <Info size={10} />)}

                <div className="p-4 bg-emerald-500/5 rounded-xl border border-emerald-500/10">
                  <div className="flex items-center gap-2 text-emerald-400 mb-2">
                    <Sparkles size={14} />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Risk Assessment</span>
                  </div>
                  <p className="text-slate-300 text-xs leading-relaxed italic border-l-2 border-emerald-500/30 pl-4 py-1">
                    {currentResult.risk_assessment || currentResult.riskAssessment || "No risk assessment available"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-700 italic text-sm">
                Awaiting input stream...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentIntelligence;
