import { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './lib/api';
import type { LicenseStatus } from './types';

// Assume licensed until the server says otherwise, so a slow or failed status
// call never blocks the UI. The server is the real gate — this only drives what
// the user is shown.
const DEFAULTS: LicenseStatus = {
  status: 'ACTIVE',
  readOnly: false,
  reason: null,
  customer: null,
  licenseId: null,
  expiresAt: null,
  graceEndsAt: null,
  daysRemaining: null,
  installId: null,
  checkedAt: null,
};

const Ctx = createContext<LicenseStatus>(DEFAULTS);

export function LicenseProvider({ children }: { children: React.ReactNode }) {
  const { data } = useQuery({
    queryKey: ['license'],
    queryFn: async () => (await api.get<LicenseStatus>('/license/status')).data,
    // Expiry can happen while the app sits open, so keep the banner honest.
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });

  return <Ctx.Provider value={data ?? DEFAULTS}>{children}</Ctx.Provider>;
}

export function useLicense() {
  return useContext(Ctx);
}

/** Re-read the license after an activation or a rejected write. */
export function useRefreshLicense() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['license'] });
}
