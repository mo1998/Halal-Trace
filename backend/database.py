from sqlalchemy import create_engine, Column, Integer, String, DateTime, ForeignKey, Boolean, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
import os
from passlib.context import CryptContext

# Database setup
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./halal_trace.db")
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Password hashing - using argon2 which is more reliable than bcrypt
pwd_context = CryptContext(schemes=["argon2", "bcrypt"], deprecated="auto")

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationship to analysis results
    analyses = relationship("AnalysisResult", back_populates="owner")

class AnalysisResult(Base):
    __tablename__ = "analysis_results"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    supplier = Column(String)
    expiry_date = Column(String)
    ingredients = Column(String)  # Stored as JSON string
    risk_assessment = Column(String)
    ocr_confidence = Column(Float)
    timestamp = Column(DateTime, default=datetime.utcnow)
    latency = Column(Float)
    file_name = Column(String)
    file_type = Column(String)  # 'image' or 'pdf'

    # Additional fields from the updated backend
    accredited_body = Column(String)
    accreditation_number = Column(String)
    accreditor = Column(String)
    effective_date = Column(String)
    validity_info = Column(String)
    scope_or_standard = Column(String)
    address_of_accreditor = Column(String)
    website = Column(String)
    additional_notes = Column(String)
    risk_assessment_extended = Column(String)

    owner = relationship("User", back_populates="analyses")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def hash_password(password: str) -> str:
    # Truncate password if it's longer than 72 bytes to comply with bcrypt limits
    if len(password.encode('utf-8')) > 72:
        password = password[:72]
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

# Create tables
Base.metadata.create_all(bind=engine)