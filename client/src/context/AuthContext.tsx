import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import {
  apiRequest,
  clearAuthStorage,
  getStoredTokens,
  getStoredUser,
  saveAuthStorage,
} from '../api/client';
import { AuthResponse, AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  registerClient: (params: {
    fullName: string;
    phone: string;
    email?: string;
    password: string;
    pdConsent: boolean;
  }) => Promise<AuthUser>;
  loginClient: (loginOrPhone: string, password: string) => Promise<AuthUser>;
  loginWithStaff: (login: string, password: string) => Promise<AuthUser>;
  requestOtp: (phone: string) => Promise<{ message: string; demoCode: string }>;
  verifyOtp: (params: {
    phone: string;
    code: string;
    fullName?: string;
    pdConsent?: boolean;
  }) => Promise<AuthUser>;
  loginWithVk: (code: string) => Promise<AuthUser>;
  logout: () => void;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const { accessToken } = getStoredTokens();
    return accessToken ? getStoredUser<AuthUser>() : null;
  });

  const handleAuthSuccess = useCallback((res: AuthResponse): AuthUser => {
    saveAuthStorage(res.accessToken, res.refreshToken, res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const registerClient = useCallback(
    async (params: {
      fullName: string;
      phone: string;
      email?: string;
      password: string;
      pdConsent: boolean;
    }) => {
      const res = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(params),
      });
      return handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const loginClient = useCallback(
    async (loginOrPhone: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ loginOrPhone, password }),
      });
      return handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const loginWithStaff = useCallback(
    async (login: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/auth/staff/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ login, password }),
      });
      return handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const requestOtp = useCallback(async (phone: string) => {
    return apiRequest<{ message: string; demoCode: string }>('/auth/otp/request', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ phone }),
    });
  }, []);

  const verifyOtp = useCallback(
    async (params: {
      phone: string;
      code: string;
      fullName?: string;
      pdConsent?: boolean;
    }) => {
      const res = await apiRequest<AuthResponse>('/auth/otp/verify', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(params),
      });
      return handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const loginWithVk = useCallback(
    async (code: string) => {
      const res = await apiRequest<AuthResponse>('/auth/vk', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ code }),
      });
      return handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const logout = useCallback(() => {
    clearAuthStorage();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await apiRequest('/auth/me', { method: 'DELETE' });
    clearAuthStorage();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        registerClient,
        loginClient,
        loginWithStaff,
        requestOtp,
        verifyOtp,
        loginWithVk,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
