# HalalTrace AI – Enterprise AI Platform (Python Backend)

HalalTrace AI is an AI-powered compliance platform utilizing a unified architecture: a React-based high-fidelity dashboard connected to a high-performance **Python FastAPI** backend.

## 🐍 AI Backend Architecture (Unified FastAPI)
By leveraging a unified Python backend, the platform accesses more sophisticated models and specialized AI libraries:
1.  **High-Fidelity OCR**: Powered by `pytesseract` and `Pillow`, providing industrial-grade text extraction from complex certificate layouts.
2.  **Server-Side NLP**: Uses the Hugging Face `transformers` library with the `BART-large-mnli` model for Zero-Shot Classification. This provides significantly higher accuracy than browser-based mobile models.
3.  **LLM Integration**: Leverages Groq API with Llama 3 70B model for advanced document analysis and field extraction.
4.  **Risk Modeling**: Implements a modular classification pipeline to detect suspect ingredients and compliance anomalies in real-time.
5.  **ML Operations**: Includes ML health monitoring, performance tracking, and model retraining capabilities.

## 🚀 Key Features

### 📡 FastAPI Integration
*   **Unified RESTful Endpoints**: Consolidated routes for `/analyze` (Document Processing), `/analyze-document` (LLM Analysis), `/api/ml-health` (ML Monitoring), and `/health` (System Status).
*   **Performance Monitoring**: Measures server-side inference latency (ms) for every request, visible in the UI.

### 📑 Document Intelligence
*   **Hybrid Flow**: React handles file ingestion; Python handles the heavy intelligence lifting.
*   **Entity Extraction**: Python-based heuristics and NER (Named Entity Recognition) to isolate suppliers, ingredients, and dates.
*   **Dual Processing**: Supports both local AI processing (OCR, transformers) and cloud LLM processing (Groq API).

### 📊 Professional Observability
*   The **Document Intelligence** view provides a "Server Model Inspector" showing raw JSON metadata from the Python engine.
*   Real-time backend status indicators (Online/Offline) with auto-polling.
*   ML health monitoring with pipeline status and performance metrics.

## 🛠️ Tech Stack
*   **Backend**: Python 3.10, FastAPI, Uvicorn, Pytesseract, Hugging Face Transformers, Groq API.
*   **Frontend**: React 19, TypeScript, Lucide Icons, Recharts, D3.js.

## 🚦 Getting Started (Local Development)

### 1. Environment Setup
Create a `.env` file in the root directory with your Groq API key:
```
GROQ_API_KEY=your_groq_api_key_here
```

### 2. Start the Unified Python Backend
Ensure you have the `tesseract` binary installed on your system.
```bash
pip install -r requirements.txt
python -m uvicorn backend.unified_backend:app --host 0.0.0.0 --port 8000
```

### 3. Run the Web App
Start the development server:
```bash
npm run dev
```

The frontend will run on port 3000 and automatically connect to the unified backend via proxy configuration:
- All API calls are forwarded to `http://localhost:8000`

---

*Engineered for AI Portfolios – Demonstrating professional Full-Stack AI development with Python and React.*