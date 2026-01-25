import { logMessage } from "./loggingService";

const API_BASE = ""; // Use relative paths for Vite proxy

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface AnalysisHistoryItem {
  id: number;
  supplier: string;
  expiry_date: string;
  ingredients: string[];
  risk_assessment: string;
  ocr_confidence: number;
  timestamp: string;
  latency: number;
  file_name: string;
  file_type: string;
  accredited_body?: string;
  accreditation_number?: string;
  accreditor?: string;
  effective_date?: string;
  validity_info?: string;
  scope_or_standard?: string;
  address_of_accreditor?: string;
  website?: string;
  additional_notes?: string;
  risk_assessment_extended?: string;
}

// Authentication functions
export const registerUser = async (userData: RegisterData): Promise<User> => {
  try {
    const response = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(userData),
    });

    if (!response.ok) {
      let errorMessage = "Registration failed";
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorMessage;
      } catch (jsonError) {
        // If parsing JSON fails, try to get text response
        try {
          const errorText = await response.text();
          errorMessage = errorText || errorMessage;
        } catch (textError) {
          // If both JSON and text parsing fail, use generic message
          errorMessage = `HTTP Error: ${response.status}`;
        }
      }
      throw new Error(errorMessage);
    }

    const result = await response.json();
    logMessage('info', 'auth', 'User registered successfully', { userId: result.id, username: result.username });
    return result;
  } catch (error) {
    logMessage('error', 'auth', 'Registration failed', { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
};

export const loginUser = async (credentials: LoginCredentials): Promise<TokenResponse> => {
  try {
    // Create form data for the login request
    const formData = new FormData();
    formData.append('username', credentials.username);
    formData.append('password', credentials.password);

    const response = await fetch(`${API_BASE}/token`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      let errorMessage = "Login failed";
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorMessage;
      } catch (jsonError) {
        // If parsing JSON fails, try to get text response
        try {
          const errorText = await response.text();
          errorMessage = errorText || errorMessage;
        } catch (textError) {
          // If both JSON and text parsing fail, use generic message
          errorMessage = `HTTP Error: ${response.status}`;
        }
      }
      throw new Error(errorMessage);
    }

    const result = await response.json();
    logMessage('info', 'auth', 'User logged in successfully', { username: credentials.username });

    // Store the token in localStorage
    localStorage.setItem('access_token', result.access_token);
    return result;
  } catch (error) {
    logMessage('error', 'auth', 'Login failed', { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
};

export const logoutUser = (): void => {
  localStorage.removeItem('access_token');
  logMessage('info', 'auth', 'User logged out');
};

export const getCurrentUser = async (): Promise<User> => {
  const token = localStorage.getItem('access_token');

  if (!token) {
    throw new Error('No access token found');
  }

  try {
    const response = await fetch(`${API_BASE}/users/me`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid, remove it
        localStorage.removeItem('access_token');
      }
      throw new Error('Failed to get user data');
    }

    const result = await response.json();
    logMessage('info', 'auth', 'Fetched current user data', { userId: result.id, username: result.username });
    return result;
  } catch (error) {
    logMessage('error', 'auth', 'Failed to get current user', { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
};

export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem('access_token');
};

// Analysis history functions
export const getAnalysisHistory = async (): Promise<AnalysisHistoryItem[]> => {
  const token = localStorage.getItem('access_token');

  if (!token) {
    throw new Error('No access token found');
  }

  try {
    const response = await fetch(`${API_BASE}/analysis-history`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid, remove it
        localStorage.removeItem('access_token');
      }
      throw new Error('Failed to get analysis history');
    }

    const result = await response.json();
    logMessage('info', 'analysis', 'Fetched analysis history', { count: result.length });
    return result;
  } catch (error) {
    logMessage('error', 'analysis', 'Failed to get analysis history', { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
};