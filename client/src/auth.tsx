import { createContext, useContext, useState } from 'react';
import { clearToken, getToken, setToken } from './lib/api';

interface AuthCtx {
  isAuthed: boolean;
  login: (token: string) => void;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthed, setIsAuthed] = useState(!!getToken());

  const login = (token: string) => {
    setToken(token);
    setIsAuthed(true);
  };
  const logout = () => {
    clearToken();
    setIsAuthed(false);
  };

  return <Ctx.Provider value={{ isAuthed, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
