import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from '../../api/authApi';
import {
  setTokenRefreshHandler,
  setUnauthorizedHandler,
} from '../../api/client';
import type {
  LoginRequest,
  LoginResponseData,
  RegisterRequest,
  User,
} from '../../types/api';
import {
  clearAuthSession,
  getRefreshToken,
  loadAuthSession,
  saveAuthSession,
  type AuthSession,
} from './authStorage';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  login: (credentials: LoginRequest) => Promise<User>;
  adminLogin: (credentials: LoginRequest) => Promise<User>;
  staffLogin: (credentials: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadAuthSession()
  );

  const applyLoginResult = useCallback((result: LoginResponseData): User => {
    const nextSession: AuthSession = {
      token: result.token,
      ...(result.refreshToken ? { refreshToken: result.refreshToken } : {}),
      user: result.user,
    };
    saveAuthSession(nextSession);
    setSession(nextSession);
    return result.user;
  }, []);

  const clearLocalSession = useCallback(() => {
    clearAuthSession();
    setSession(null);
  }, []);

  const logout = useCallback(() => {
    const refreshToken = session?.refreshToken ?? getRefreshToken();
    if (session?.token) {
      void authApi
        .logout(refreshToken ? { refreshToken } : {})
        .catch(() => undefined);
    }
    clearLocalSession();
  }, [session?.token, session?.refreshToken, clearLocalSession]);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    const currentRefreshToken = getRefreshToken();
    if (!currentRefreshToken) {
      return null;
    }

    try {
      const result = await authApi.refresh({
        refreshToken: currentRefreshToken,
      });
      applyLoginResult(result);
      return result.token;
    } catch {
      clearLocalSession();
      return null;
    }
  }, [applyLoginResult, clearLocalSession]);

  useEffect(() => {
    setUnauthorizedHandler(clearLocalSession);
    setTokenRefreshHandler(refreshAccessToken);
    return () => {
      setUnauthorizedHandler(null);
      setTokenRefreshHandler(null);
    };
  }, [clearLocalSession, refreshAccessToken]);

  useEffect(() => {
    if (session) {
      return;
    }

    const storedRefreshToken = getRefreshToken();
    if (!storedRefreshToken) {
      return;
    }

    void refreshAccessToken();
  }, [session, refreshAccessToken]);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const result = await authApi.login(credentials);
      return applyLoginResult(result);
    },
    [applyLoginResult]
  );

  const adminLogin = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const result = await authApi.adminLogin(credentials);
      return applyLoginResult(result);
    },
    [applyLoginResult]
  );

  const staffLogin = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const result = await authApi.staffLogin(credentials);
      return applyLoginResult(result);
    },
    [applyLoginResult]
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<User> => {
      await authApi.register(payload);
      const loginResult = await authApi.login({
        email: payload.email,
        password: payload.password,
      });
      return applyLoginResult(loginResult);
    },
    [applyLoginResult]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      isAdmin: session?.user?.role === 'admin',
      isStaff: session?.user?.role === 'event_staff',
      login,
      adminLogin,
      staffLogin,
      register,
      logout,
    }),
    [session, login, adminLogin, staffLogin, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
