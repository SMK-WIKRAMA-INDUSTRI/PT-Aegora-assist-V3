'use client';

import { Suspense, createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export interface AuthUser {
  id: number;
  name: string;
  email?: string;
  role: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  setAuthUser: (nextUser: AuthUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshAuth: async () => {},
  setAuthUser: () => {},
  logout: async () => {},
});

function RouteAuthSync({ refreshAuth }: { refreshAuth: () => Promise<void> }) {
  const pathname = usePathname();
  useEffect(() => {
    void refreshAuth();
  }, [pathname, refreshAuth]);
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (data?.authenticated && data?.user) {
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const setAuthUser = useCallback((nextUser: AuthUser | null) => {
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshAuth, setAuthUser, logout }}>
      <Suspense fallback={null}>
        <RouteAuthSync refreshAuth={refreshAuth} />
      </Suspense>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

