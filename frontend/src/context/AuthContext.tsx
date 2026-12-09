import React, { createContext, useCallback, useContext, useState, useEffect, startTransition } from 'react';

export interface User {
  id: number;
  username: string;
  email: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
  banner_url?: string;
  avatar_original_url?: string;
  banner_original_url?: string;
  status_message?: string;
  status_emoji?: string;
  role: 'admin' | 'user';
  is_totp_enabled: boolean;
  is_email_verified?: boolean;
  onboarding_completed?: boolean;
  privacy_default?: string;
  reaction_picker_json?: string;
  default_reaction?: string;
  terms_accepted_version?: string;
  required_terms_version?: string;
  requires_terms_acceptance?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => Promise<void>;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  login: () => {},
  logout: async () => {},
  isLoading: true,
  refreshUser: async () => {}
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      // Network error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Purge legacy client-stored tokens after migrating to HttpOnly session cookies
    try {
      localStorage.removeItem('webnook_token');
    } catch {}
    refreshUser();
  }, [refreshUser]);

  const login = useCallback((newUser: User) => {
    setUser(newUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin'
      });
    } catch {}
    startTransition(() => {
      setUser(null);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout, isLoading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
