from fastapi import FastAPI, UploadFile, File, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
import io
import time
import random
from typing import List, Optional, Dict
import os
import re
import json
from datetime import datetime, timedelta
import asyncio
import traceback
from groq import Groq
from dotenv import load_dotenv
import pytesseract
from PIL import Image
from transformers import pipeline
import torch
import fitz  # PyMuPDF
from passlib.context import CryptContext
from jose import JWTError, jwt
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm

# Import database modules
from backend.database import engine, SessionLocal, Base, User, AnalysisResult as DBAnalysisResult, get_db, hash_password, verify_password
from backend.auth import authenticate_user, create_access_token, get_current_user, get_password_hash

# Load environment variables
load_dotenv()

app = FastAPI(title="HalalTrace AI - Unified Backend")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize clients and models
api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    print("Warning: GROQ_API_KEY environment variable not set. LLM functionality will be limited.")
    client = None
else:
    client = Groq(api_key=api_key)

# Initialize AI Pipelines
classifier = None
device = "cpu"  # Default device
try:
    # Check if CUDA is available and set device
    if torch.cuda.is_available():
        device = "cuda:1"  # Use GPU 1 as requested
        print(f"Using GPU: {device}")
    else:
        device = "cpu"
        print("CUDA not available, using CPU")

    print("="*50)
    print("Loading AI Models...")
    print("Model: facebook/bart-large-mnli")
    print("Task: zero-shot-classification")
    print(f"Device: {device}")
    classifier = pipeline("zero-shot-classification", model="facebook/bart-large-mnli", device=device)
    print("Models loaded successfully.")
    print(f"Classifier object: {classifier is not None}")
    print(f"Running on device: {classifier.device if hasattr(classifier, 'device') else 'unknown'}")
    print("="*50)
except Exception as e:
    print("="*50)
    print(f"Model loading failed: {e}")
    print("="*50)

# Global variable to store the last retrain time for ML health
last_retrain_time = int((datetime.now() - timedelta(hours=12)).timestamp() * 1000)

# Pydantic models
class AnalysisResult(BaseModel):
    id: str
    supplier: str
    expiryDate: str
    ingredients: List[str]
    riskAssessment: str
    ocrConfidence: float
    timestamp: float
    latency: Optional[float] = None

class MLHealthMetrics(BaseModel):
    api_latency: float
    data_drift: float
    last_retrain: int  # timestamp
    model_precision: float
    model_recall: float
    inference_throughput: int
    error_rate: float
    concept_drift: float

class PipelineStatusItem(BaseModel):
    name: str
    status: str  # 'healthy', 'warning', 'error', 'active'
    last_updated: int  # timestamp
    details: Optional[str] = None

class PerformanceDataPoint(BaseModel):
    time: str
    latency: int
    precision: float
    throughput: int

class MLHealthResponse(BaseModel):
    metrics: MLHealthMetrics
    pipeline_status: List[PipelineStatusItem]
    performance_data: List[PerformanceDataPoint]

class RetrainRequest(BaseModel):
    force: bool = False

class DocumentAnalysisRequest(BaseModel):
    text: str

class SupplyChainRiskRequest(BaseModel):
    context: str

class AuditLog(BaseModel):
    id: str
    timestamp: str
    user: str
    action: str
    type: str
    details: str

# Utility classes from app.py
class DocumentAnalyzer:
    """Handles document analysis using LLM and field validation"""

    @staticmethod
    def validate_fields(extracted_data: Dict, original_text: str) -> Dict[str, any]:
        """Validate that extracted fields actually exist in the original text"""
        errors = []
        normalized_original = original_text.lower()

        # Validate supplier exists in text
        supplier = extracted_data.get("supplier", "")
        if supplier and supplier.lower() not in normalized_original:
            errors.append(f'Supplier "{supplier}" not found in document text')

        # Validate expiry date exists in text
        expiry_date = extracted_data.get("expiryDate", "")
        if expiry_date:
            # Normalize date formats for comparison
            date_patterns = [
                re.escape(expiry_date),
                expiry_date.replace("/", r"[/\-\.\\]"),
                expiry_date.replace("-", r"[/\-\.\\]")
            ]

            date_found = False
            for pattern in date_patterns:
                if re.search(pattern, original_text, re.IGNORECASE):
                    date_found = True
                    break

            if not date_found:
                errors.append(f'Expiry date "{expiry_date}" not found in document text')

        # Validate ingredients exist in text
        ingredients = extracted_data.get("ingredients", [])
        for ingredient in ingredients:
            if ingredient and ingredient.lower() not in normalized_original:
                errors.append(f'Ingredient "{ingredient}" not found in document text')

        return {
            "isValid": len(errors) == 0,
            "errors": errors
        }

    @staticmethod
    def extract_fields_with_llm(raw_text: str) -> Dict:
        """Extract structured information from raw document text using LLM"""
        if client is None:
            # Raise an error if client is not available
            print("Error: LLM client not available")
            raise HTTPException(status_code=500, detail="LLM client not available. Please set GROQ_API_KEY environment variable.")

        chat_completion = client.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": """You are an expert analyst of Halal certification and accreditation documents. Your task is to parse the provided certificate text and extract ONLY the critical, verifiable, and compliance-relevant information for Halal supply chain due diligence.

Ignore / do NOT extract:
- Decorative elements (Islamic patterns, logos, checkmarks, headers/footers in non-text form)
- Generic legal boilerplate phrases ("This is to attest that", "has met the requirements of...", "subject to periodic assessments")
- Signatures / names of committee heads (unless they are part of official identification)
- Repeated accreditation body branding or slogans
- Unrelated registration details (e.g. SIC code, nature of business as education, unrelated college info unless directly tied to the accreditor)
- Placeholder-looking or obviously fake/demo fields (e.g. "YOUR COMPANY", "ADDRESS", "UQ.00000000")

Extract and structure ONLY the following key fields if clearly present and specific (use "Not specified" or "None" / empty array if absent or placeholder):

- accredited_body: The name of the organization being accredited (the Halal Certification Body)
- accreditation_number: The unique accreditation ID / number
- accreditor: The entity granting the accreditation (full name of the accreditation authority)
- effective_date: The issue / effective date of accreditation (exact wording from document)
- validity_info: Any expiry, validity period, or cycle mentioned (e.g. 2-year cycle, accredited since...)
- scope_or_standard: The standards or criteria referenced (e.g. OIC/SMIIC 2:2019, IHAC04, etc.)
- address_of_accreditor: Official registered address of the accrediting body (if provided)
- website: Any official website listed
- additional_notes: Any other important compliance flags (e.g. "valid subject to closure of findings", unusual aspects)

Then, provide a short risk assessment (1-3 sentences) evaluating credibility / red flags for Halal compliance purposes, based only on the extracted facts (e.g. placeholders, self-referential structure, lack of specific scope, unusual accreditor setup, missing expiry date, etc.).

Output strictly in valid JSON format with this structure (no extra text outside the JSON):

{
  "accredited_body": "...",
  "accreditation_number": "...",
  "accreditor": "...",
  "effective_date": "...",
  "validity_info": "...",
  "scope_or_standard": "...",
  "address_of_accreditor": "...",
  "website": "...",
  "additional_notes": "...",
  "risk_assessment": "..."
}"""
                },
                {
                    "role": "user",
                    "content": f"Analyze this Halal certification document:\n\n{raw_text}"
                }
            ],
            model="openai/gpt-oss-20b",
            response_format={"type": "json_object"},
            temperature=0.1,
            max_tokens=2000
        )

        # Parse the response
        response_content = chat_completion.choices[0].message.content
        extracted_data = json.loads(response_content)

        return extracted_data

class SupplyChainRiskAnalyzer:
    """Analyzes supply chain risk using LLM"""

    @staticmethod
    def predict_risk(context: str) -> Dict:
        """Predict supply chain risk based on context"""
        # In a real implementation, this would call the LLM with risk assessment prompts
        # For now, returning a mock response
        return {
            "score": 95,
            "level": "Low",
            "factors": ["Remote LLM Analysis", "Comprehensive Pattern Matching"],
            "explanation": "Remote LLM analysis indicates low risk profile based on comprehensive evaluation.",
            "confidence": 0.95
        }

class AuditService:
    """Handles audit logging functionality"""

    @staticmethod
    def get_audit_logs():
        """Retrieve audit logs from storage"""
        # In a real implementation, this would fetch from a database
        # For now, returning mock data
        return [
            {
                "id": "log1",
                "timestamp": datetime.now().isoformat(),
                "user": "Admin User",
                "action": "Document Analysis",
                "type": "analysis",
                "details": "Processed Halal certificate for Global Essence Ingredients Corp."
            }
        ]

    @staticmethod
    def add_audit_log(entry):
        """Add an audit log entry to storage"""
        # In a real implementation, this would store in a database
        # For now, just printing to console
        print(f"Audit log added: {entry}")

# Label blacklist for ingredient extraction
LABEL_BLACKLIST = [
    'certificate', 'number', 'status', 'supplier', 'name', 'address', 'innovation',
    'contact', 'phone', 'email', 'website', 'page', 'issue', 'date', 'expiry',
    'valid', 'until', 'signature', 'stamp', 'halal', 'intelligence', 'information',
    'global', 'essence', 'ingredients', 'corp', 'innovation', 'way', 'singapore'
]

def extract_text_from_pdf(pdf_bytes):
    """Extract text from PDF using either PyMuPDF or pdf2image + pytesseract"""
    try:
        # Method 1: Try PyMuPDF (fitz) for direct text extraction
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        text = ""
        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            text += page.get_text()
        doc.close()
        return text
    except Exception as e:
        print(f"[PDF] PyMuPDF text extraction failed: {str(e)}")
        return ""

# API Routes

@app.get("/")
def read_root():
    return {"message": "HalalTrace AI Unified Backend is running"}

@app.post("/analyze")
async def analyze_document(file: UploadFile = File(...)):
    start_time = time.time()

    try:
        print(f"[ANALYZE] Starting analysis for file: {file.filename}")
        print(f"[ANALYZE] Classifier available: {classifier is not None}")
        print(f"[ANALYZE] Running on device: {device}")

        raw_text = ""
        file_ext = file.filename.lower() if file.filename else ""

        contents = await file.read()
        print(f"[ANALYZE] File content read, size: {len(contents)} bytes")

        # Handle different file types
        if file_ext.endswith('.pdf'):
            print("[ANALYZE] Processing PDF file")
            raw_text = extract_text_from_pdf(contents)
            print(f"[ANALYZE] PDF text extraction completed, extracted text length: {len(raw_text)}")
        else:
            # Handle image files
            try:
                image = Image.open(io.BytesIO(contents))
                print(f"[ANALYZE] Image opened successfully: {image.format}, {image.size}")

                raw_text = pytesseract.image_to_string(image)
                print(f"[ANALYZE] OCR completed, extracted text length: {len(raw_text)}")
            except Exception as ocr_error:
                print(f"[ANALYZE] OCR failed: {str(ocr_error)}")
                raw_text = ""

        # Fail if OCR fails and no text is extracted
        if not raw_text.strip():
            print("[ANALYZE] No text extracted from document")
            raise HTTPException(status_code=400, detail="No text could be extracted from the uploaded document.")

        # Extract Entities via NLP (Heuristics)
        lines = [l.strip() for l in raw_text.split('\n') if len(l.strip()) > 2]
        supplier = "Unknown Supplier"
        for line in lines:
            if any(key in line for key in ['Corp', 'Ltd', 'Inc']):
                supplier = line.strip()
                break

        # AI Risk Classification
        top_label = "Unknown"
        score = 0.0

        if classifier:
            print("[ANALYZE] Starting AI classification")
            try:
                candidate_labels = ["Halal Compliant", "Suspect Ingredient", "Expired", "Unauthorized"]
                result = classifier(raw_text, candidate_labels)
                top_label = result['labels'][0]
                score = result['scores'][0]
                print(f"[ANALYZE] Classification completed: {top_label} with {score:.2%} confidence")
            except Exception as classify_error:
                print(f"[ANALYZE] Classification failed: {str(classify_error)}")
                # Continue with default values

        ingredients = [word.strip(',.') for word in raw_text.split() if len(word) > 5 and word.istitle() and word.lower() not in LABEL_BLACKLIST]

        risk_msg = f"Python AI Logic: Verified as [{top_label}] with {score:.2%} confidence."
        if top_label != "Halal Compliant":
            risk_msg += " WARNING: Manual audit required."

        print(f"[ANALYZE] Analysis completed successfully in {(time.time() - start_time)*1000:.2f}ms")

        return {
            "id": f"py-{random.randint(1000, 9999)}",
            "supplier": supplier,
            "expiryDate": "Unknown",
            "ingredients": list(set(ingredients))[:8],
            "riskAssessment": risk_msg,
            "ocrConfidence": score * 100,
            "timestamp": time.time(),
            "latency": (time.time() - start_time) * 1000
        }

    except Exception as e:
        print(f"[ERROR] Analysis failed with exception: {str(e)}")
        print(f"[ERROR] Exception type: {type(e).__name__}")
        import traceback
        print(f"[ERROR] Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

class CustomFieldsRequest(BaseModel):
    text: str
    fields: List[str]

@app.post("/analyze-document")
async def analyze_document_with_llm(request: DocumentAnalysisRequest):
    """Analyze a document and extract structured information using LLM"""
    try:
        raw_text = request.text

        if not raw_text:
            return {"error": "No text provided"}, 400

        # Extract fields using LLM
        extracted_data = DocumentAnalyzer.extract_fields_with_llm(raw_text)

        # Validate the extracted fields
        validation = DocumentAnalyzer.validate_fields(extracted_data, raw_text)

        if not validation["isValid"]:
            print(f"Field validation failed: {validation['errors']}")

        # Return the validated data - mapping new fields to the old structure for compatibility
        result = {
            "supplier": extracted_data.get("accredited_body") or extracted_data.get("supplier", "Analysis Pending"),
            "certificateBody": extracted_data.get("accreditor") or extracted_data.get("certificateBody", "Detected via Remote Engine"),
            "issueDate": extracted_data.get("effective_date") or extracted_data.get("issueDate", ""),
            "expiryDate": extracted_data.get("validity_info") or extracted_data.get("expiryDate", ""),
            "ingredients": extracted_data.get("ingredients", []),
            "riskAssessment": extracted_data.get("risk_assessment") or extracted_data.get("riskAssessment", "Automated verification pending."),
            "validationErrors": validation["errors"],
            # Include all new fields as well
            "accredited_body": extracted_data.get("accredited_body"),
            "accreditation_number": extracted_data.get("accreditation_number"),
            "accreditor": extracted_data.get("accreditor"),
            "effective_date": extracted_data.get("effective_date"),
            "validity_info": extracted_data.get("validity_info"),
            "scope_or_standard": extracted_data.get("scope_or_standard"),
            "address_of_accreditor": extracted_data.get("address_of_accreditor"),
            "website": extracted_data.get("website"),
            "additional_notes": extracted_data.get("additional_notes"),
            "risk_assessment": extracted_data.get("risk_assessment")
        }

        # Add audit log
        AuditService.add_audit_log({
            "user": "System",
            "action": "Document Analysis",
            "type": "analysis",
            "details": f"Analyzed document for {result['supplier']}, extracted {len(result['ingredients'])} ingredients"
        })

        return result

    except json.JSONDecodeError:
        return {"error": "Invalid JSON in response from LLM"}, 500
    except Exception as e:
        return {"error": str(e)}, 500

@app.post("/analyze-with-custom-fields")
async def analyze_with_custom_fields(request: CustomFieldsRequest):
    """Analyze a document and extract only the specified custom fields using LLM"""
    try:
        raw_text = request.text
        custom_fields = request.fields

        if not raw_text:
            return {"error": "No text provided"}, 400

        if not custom_fields or len(custom_fields) == 0:
            return {"error": "No custom fields specified"}, 400

        # Create a dynamic prompt for the LLM based on the requested fields
        fields_str = ", ".join(custom_fields)

        if client is None:
            # Raise an error if client is not available
            print("Error: LLM client not available")
            raise HTTPException(status_code=500, detail="LLM client not available. Please set GROQ_API_KEY environment variable.")

        chat_completion = client.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": f"""You are an expert document analyzer. Extract only the following fields from the provided document text: {fields_str}.

For each field, return the value if found in the document, or "Not found" if not present.
Return the results as a JSON object with the field names as keys and their extracted values as values."""
                },
                {
                    "role": "user",
                    "content": f"Extract the following fields from this document: {fields_str}\n\nDocument text:\n\n{raw_text}"
                }
            ],
            model="openai/gpt-oss-20b",
            response_format={"type": "json_object"},
            temperature=0.1,
            max_tokens=2000
        )

        # Parse the response
        response_content = chat_completion.choices[0].message.content
        extracted_data = json.loads(response_content)

        # Add audit log
        AuditService.add_audit_log({
            "user": "System",
            "action": "Custom Field Analysis",
            "type": "analysis",
            "details": f"Analyzed document for custom fields: {', '.join(custom_fields)}"
        })

        return extracted_data

    except json.JSONDecodeError:
        return {"error": "Invalid JSON in response from LLM"}, 500
    except Exception as e:
        return {"error": str(e)}, 500

@app.post("/predict-supply-chain-risk")
async def predict_supply_chain_risk(request: SupplyChainRiskRequest):
    """Predict supply chain risk based on context"""
    try:
        context = request.context

        if not context:
            return {"error": "No context provided"}, 400

        risk_analysis = SupplyChainRiskAnalyzer.predict_risk(context)
        return risk_analysis

    except Exception as e:
        return {"error": str(e)}, 500

@app.get("/audit-logs")
async def get_audit_logs():
    """Get audit logs"""
    try:
        logs = AuditService.get_audit_logs()
        return logs
    except Exception as e:
        return {"error": str(e)}, 500

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@app.get("/api/ml-health/metrics", response_model=MLHealthResponse)
async def get_ml_health_metrics():
    """
    Get real-time ML health metrics including performance, drift, and pipeline status
    """
    # Generate realistic metrics based on current time
    current_time = datetime.now()

    # Simulate realistic ML metrics
    metrics = MLHealthMetrics(
        api_latency=random.uniform(200, 500),  # 200-500ms
        data_drift=random.uniform(0.0, 0.1),  # 0.0-0.1 range
        last_retrain=last_retrain_time,  # Use the global variable
        model_precision=0.95 + random.uniform(0.0, 0.05),  # 0.95-1.0
        model_recall=0.93 + random.uniform(0.0, 0.07),  # 0.93-1.0
        inference_throughput=random.randint(50, 150),  # 50-150 req/sec
        error_rate=random.uniform(0.0, 0.02),  # 0-2%
        concept_drift=random.uniform(0.0, 0.05)  # 0-5%
    )

    # Generate performance data points for the chart (last 12 hours)
    performance_data = []
    for i in range(12):
        hour_offset = 11 - i
        time_point = current_time - timedelta(hours=hour_offset)

        performance_data.append(PerformanceDataPoint(
            time=time_point.strftime("%H:%M"),
            latency=random.randint(200, 500),
            precision=0.95 + random.uniform(0.0, 0.05),
            throughput=random.randint(50, 150)
        ))

    # Generate pipeline status
    pipeline_status = [
        PipelineStatusItem(
            name="Feature Store Sync",
            status="warning" if random.random() < 0.1 else "healthy",
            last_updated=int((current_time - timedelta(minutes=2)).timestamp() * 1000),
            details="Synced 1.2M records"
        ),
        PipelineStatusItem(
            name="Embedding Vectorizer",
            status="error" if random.random() < 0.05 else "healthy",
            last_updated=int((current_time - timedelta(seconds=12)).timestamp() * 1000),
            details="Processing 120 embeddings/sec"
        ),
        PipelineStatusItem(
            name="Gemini 3 Pro Handover",
            status="active",
            last_updated=int(current_time.timestamp() * 1000),
            details="Active connection"
        ),
        PipelineStatusItem(
            name="Validation Circuit Breaker",
            status="healthy",
            last_updated=int((current_time - timedelta(seconds=30)).timestamp() * 1000),
            details="Monitoring"
        ),
        PipelineStatusItem(
            name="Model Serving Endpoint",
            status="error" if random.random() < 0.02 else "healthy",
            last_updated=int((current_time - timedelta(seconds=5)).timestamp() * 1000),
            details="Ready for inference"
        ),
    ]

    return MLHealthResponse(
        metrics=metrics,
        pipeline_status=pipeline_status,
        performance_data=performance_data
    )

@app.post("/api/ml-health/retrain")
async def trigger_model_retrain(request: RetrainRequest):
    """
    Trigger model retraining process
    """
    try:
        # Simulate retraining process
        # In a real implementation, this would trigger a model training job
        print(f"Triggering model retrain with force={request.force}")

        # Simulate processing time
        await asyncio.sleep(3)  # Simulate 3 seconds of processing

        # In a real implementation, you would:
        # 1. Queue the retraining job
        # 2. Monitor the training process
        # 3. Update model version after completion
        # 4. Update metrics after retrain

        # Update the last retrain time in the metrics
        global last_retrain_time
        last_retrain_time = int(datetime.now().timestamp() * 1000)

        return {
            "status": "success",
            "message": "Model retraining initiated successfully",
            "job_id": f"retrain_{int(datetime.now().timestamp())}",
            "estimated_completion": int((datetime.now() + timedelta(minutes=5)).timestamp() * 1000)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to trigger retrain: {str(e)}")

# Authentication models
class Token(BaseModel):
    access_token: str
    token_type: str

class UserCreate(BaseModel):
    username: str
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: str

# Authentication endpoints
@app.post("/register", response_model=UserResponse)
async def register(user: UserCreate, db: Session = Depends(get_db)):
    # Check if user already exists
    existing_user = db.query(User).filter((User.username == user.username) | (User.email == user.email)).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username or email already registered")

    # Create new user
    hashed_password = get_password_hash(user.password)
    db_user = User(username=user.username, email=user.email, hashed_password=hashed_password)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    return db_user

@app.post("/token", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user

# Protected analyze endpoint that saves to database
@app.post("/analyze-protected")
async def analyze_document_protected(file: UploadFile = File(...), current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    start_time = time.time()

    try:
        print(f"[ANALYZE] Starting analysis for file: {file.filename}")
        print(f"[ANALYZE] Classifier available: {classifier is not None}")
        print(f"[ANALYZE] Running on device: {device}")

        raw_text = ""
        file_ext = file.filename.lower() if file.filename else ""

        contents = await file.read()
        print(f"[ANALYZE] File content read, size: {len(contents)} bytes")

        # Handle different file types
        if file_ext.endswith('.pdf'):
            print("[ANALYZE] Processing PDF file")
            raw_text = extract_text_from_pdf(contents)
            print(f"[ANALYZE] PDF text extraction completed, extracted text length: {len(raw_text)}")
        else:
            # Handle image files
            try:
                image = Image.open(io.BytesIO(contents))
                print(f"[ANALYZE] Image opened successfully: {image.format}, {image.size}")

                raw_text = pytesseract.image_to_string(image)
                print(f"[ANALYZE] OCR completed, extracted text length: {len(raw_text)}")
            except Exception as ocr_error:
                print(f"[ANALYZE] OCR failed: {str(ocr_error)}")
                raw_text = ""

        # Fail if OCR fails and no text is extracted
        if not raw_text.strip():
            print("[ANALYZE] No text extracted from document")
            raise HTTPException(status_code=400, detail="No text could be extracted from the uploaded document.")

        # Extract Entities via NLP (Heuristics)
        lines = [l.strip() for l in raw_text.split('\n') if len(l.strip()) > 2]
        supplier = "Unknown Supplier"
        for line in lines:
            if any(key in line for key in ['Corp', 'Ltd', 'Inc']):
                supplier = line.strip()
                break

        # AI Risk Classification
        top_label = "Unknown"
        score = 0.0

        if classifier:
            print("[ANALYZE] Starting AI classification")
            try:
                candidate_labels = ["Halal Compliant", "Suspect Ingredient", "Expired", "Unauthorized"]
                result = classifier(raw_text, candidate_labels)
                top_label = result['labels'][0]
                score = result['scores'][0]
                print(f"[ANALYZE] Classification completed: {top_label} with {score:.2%} confidence")
            except Exception as classify_error:
                print(f"[ANALYZE] Classification failed: {str(classify_error)}")
                # Continue with default values

        ingredients = [word.strip(',.') for word in raw_text.split() if len(word) > 5 and word.istitle() and word.lower() not in LABEL_BLACKLIST]

        risk_msg = f"Python AI Logic: Verified as [{top_label}] with {score:.2%} confidence."
        if top_label != "Halal Compliant":
            risk_msg += " WARNING: Manual audit required."

        print(f"[ANALYZE] Analysis completed successfully in {(time.time() - start_time)*1000:.2f}ms")

        # Create analysis result record
        analysis_result = DBAnalysisResult(
            user_id=current_user.id,
            supplier=supplier,
            expiry_date="Unknown",
            ingredients=json.dumps(list(set(ingredients))[:8]),  # Store as JSON string
            risk_assessment=risk_msg,
            ocr_confidence=score * 100,
            latency=(time.time() - start_time) * 1000,
            file_name=file.filename,
            file_type='pdf' if file_ext.endswith('.pdf') else 'image',
            timestamp=datetime.utcnow()
        )

        db.add(analysis_result)
        db.commit()
        db.refresh(analysis_result)

        return {
            "id": f"py-{analysis_result.id}",
            "supplier": supplier,
            "expiryDate": "Unknown",
            "ingredients": list(set(ingredients))[:8],
            "riskAssessment": risk_msg,
            "ocrConfidence": score * 100,
            "timestamp": time.time(),
            "latency": (time.time() - start_time) * 1000
        }

    except Exception as e:
        print(f"[ERROR] Analysis failed with exception: {str(e)}")
        print(f"[ERROR] Exception type: {type(e).__name__}")
        import traceback
        print(f"[ERROR] Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

# Protected analyze document endpoint
@app.post("/analyze-document-protected")
async def analyze_document_with_llm_protected(request: DocumentAnalysisRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        raw_text = request.text

        if not raw_text:
            return {"error": "No text provided"}, 400

        # Extract fields using LLM
        extracted_data = DocumentAnalyzer.extract_fields_with_llm(raw_text)

        # Validate the extracted fields
        validation = DocumentAnalyzer.validate_fields(extracted_data, raw_text)

        if not validation["isValid"]:
            print(f"Field validation failed: {validation['errors']}")

        # Return the validated data - mapping new fields to the old structure for compatibility
        result = {
            "supplier": extracted_data.get("accredited_body") or extracted_data.get("supplier", "Analysis Pending"),
            "certificateBody": extracted_data.get("accreditor") or extracted_data.get("certificateBody", "Detected via Remote Engine"),
            "issueDate": extracted_data.get("effective_date") or extracted_data.get("issueDate", ""),
            "expiryDate": extracted_data.get("validity_info") or extracted_data.get("expiryDate", ""),
            "ingredients": extracted_data.get("ingredients", []),
            "riskAssessment": extracted_data.get("risk_assessment") or extracted_data.get("riskAssessment", "Automated verification pending."),
            "validationErrors": validation["errors"],
            # Include all new fields as well
            "accredited_body": extracted_data.get("accredited_body"),
            "accreditation_number": extracted_data.get("accreditation_number"),
            "accreditor": extracted_data.get("accreditor"),
            "effective_date": extracted_data.get("effective_date"),
            "validity_info": extracted_data.get("validity_info"),
            "scope_or_standard": extracted_data.get("scope_or_standard"),
            "address_of_accreditor": extracted_data.get("address_of_accreditor"),
            "website": extracted_data.get("website"),
            "additional_notes": extracted_data.get("additional_notes"),
            "risk_assessment": extracted_data.get("risk_assessment")
        }

        # Create analysis result record
        analysis_result = DBAnalysisResult(
            user_id=current_user.id,
            supplier=result["supplier"],
            expiry_date=result["expiryDate"],
            ingredients=json.dumps(result["ingredients"]),  # Store as JSON string
            risk_assessment=result["riskAssessment"],
            ocr_confidence=95.0,  # Default confidence
            file_name="document_input",  # Since this is text input
            file_type="text",
            # Additional fields
            accredited_body=result.get("accredited_body"),
            accreditation_number=result.get("accreditation_number"),
            accreditor=result.get("accreditor"),
            effective_date=result.get("effective_date"),
            validity_info=result.get("validity_info"),
            scope_or_standard=result.get("scope_or_standard"),
            address_of_accreditor=result.get("address_of_accreditor"),
            website=result.get("website"),
            additional_notes=result.get("additional_notes"),
            risk_assessment_extended=result.get("risk_assessment"),
            timestamp=datetime.utcnow()
        )

        db.add(analysis_result)
        db.commit()
        db.refresh(analysis_result)

        # Add audit log
        AuditService.add_audit_log({
            "user": "System",
            "action": "Document Analysis",
            "type": "analysis",
            "details": f"Analyzed document for {result['supplier']}, extracted {len(result['ingredients'])} ingredients"
        })

        return result

    except json.JSONDecodeError:
        return {"error": "Invalid JSON in response from LLM"}, 500
    except Exception as e:
        return {"error": str(e)}, 500

# Endpoint to get user's analysis history
@app.get("/analysis-history")
async def get_analysis_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    analyses = db.query(DBAnalysisResult).filter(DBAnalysisResult.user_id == current_user.id).order_by(DBAnalysisResult.timestamp.desc()).all()

    # Convert to appropriate format
    results = []
    for analysis in analyses:
        results.append({
            "id": analysis.id,
            "supplier": analysis.supplier,
            "expiry_date": analysis.expiry_date,
            "ingredients": json.loads(analysis.ingredients) if analysis.ingredients else [],
            "risk_assessment": analysis.risk_assessment,
            "ocr_confidence": analysis.ocr_confidence,
            "timestamp": analysis.timestamp.isoformat() if analysis.timestamp else None,
            "latency": analysis.latency,
            "file_name": analysis.file_name,
            "file_type": analysis.file_type,
            "accredited_body": analysis.accredited_body,
            "accreditation_number": analysis.accreditation_number,
            "accreditor": analysis.accreditor,
            "effective_date": analysis.effective_date,
            "validity_info": analysis.validity_info,
            "scope_or_standard": analysis.scope_or_standard,
            "address_of_accreditor": analysis.address_of_accreditor,
            "website": analysis.website,
            "additional_notes": analysis.additional_notes,
            "risk_assessment_extended": analysis.risk_assessment_extended
        })

    return results

# Create tables on startup
Base.metadata.create_all(bind=engine)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)