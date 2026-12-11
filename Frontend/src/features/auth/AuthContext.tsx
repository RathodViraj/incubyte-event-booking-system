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
import { setUnauthorizedHandler } from '../../api/client';
import type { LoginRequest, RegisterRequest, User } from '../../types/api';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
  type AuthSession,
} from './authStorage';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (credentials: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadAuthSession()
  );

  const logout = useCallback(() => {
    clearAuthSession();
    setSession(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const result = await authApi.login(credentials);
      const nextSession: AuthSession = {
        token: result.token,
        user: result.user,
      };
      saveAuthSession(nextSession);
      setSession(nextSession);
      return result.user;
    },
    []
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<User> => {
      await authApi.register(payload);
      const loginResult = await authApi.login({
        email: payload.email,
        password: payload.password,
      });
      const nextSession: AuthSession = {
        token: loginResult.token,
        user: loginResult.user,
      };
      saveAuthSession(nextSession);
      setSession(nextSession);
      return loginResult.user;
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      isAdmin: session?.user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [session, login, register, logout]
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
