import { createContext, useContext, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, clearToken, getToken, setToken } from './lib/api';
import type { CurrentUser, PermissionAction, PermissionModule, Role } from './types';

interface AuthCtx {
  isAuthed: boolean;
  user: CurrentUser | null;
  role: Role | null;
  isAdmin: boolean;
  loadingUser: boolean;
  can: (module: PermissionModule, action: PermissionAction) => boolean;
  login: (token: string) => void;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

const ACTION_FLAG: Record<PermissionAction, keyof CurrentUser['permissions'][string]> = {
  view: 'canView',
  create: 'canCreate',
  update: 'canUpdate',
  delete: 'canDelete',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthed, setIsAuthed] = useState(!!getToken());
  const qc = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get<CurrentUser>('/auth/me')).data,
    enabled: isAuthed,
    staleTime: 60_000,
  });

  const login = (token: string) => {
    setToken(token);
    setIsAuthed(true);
    qc.invalidateQueries({ queryKey: ['me'] });
  };
  const logout = () => {
    clearToken();
    setIsAuthed(false);
    qc.removeQueries({ queryKey: ['me'] });
  };

  const role = user?.role ?? null;
  const isAdmin = role === 'ADMIN';

  const can = (module: PermissionModule, action: PermissionAction) => {
    if (isAdmin) return true;
    return !!user?.permissions?.[module]?.[ACTION_FLAG[action]];
  };

  return (
    <Ctx.Provider
      value={{
        isAuthed,
        user: user ?? null,
        role,
        isAdmin,
        loadingUser: isAuthed && isLoading,
        can,
        login,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
