#!/usr/bin/env python3
"""
Startup script for the unified HalalTrace AI backend
"""
import subprocess
import sys
import os

def main():
    print("Starting HalalTrace AI Unified Backend...")
    print("Listening on port 8000")

    try:
        # Run the unified backend
        subprocess.run([sys.executable, "-m", "uvicorn", "backend.unified_backend:app", "--host", "0.0.0.0", "--port", "8000"])
    except KeyboardInterrupt:
        print("\nShutting down server...")
        sys.exit(0)
    except FileNotFoundError:
        print("Error: uvicorn not found. Please install it with 'pip install uvicorn'")
        sys.exit(1)

if __name__ == "__main__":
    main()