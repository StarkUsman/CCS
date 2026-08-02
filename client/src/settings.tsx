import { createContext, useContext, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from './lib/api';
import { setCurrency } from './lib/utils';
import type { Settings } from './types';

const DEFAULTS: Settings = {
  id: 1,
  maundKg: 40,
  kaatKgPerBag: 1,
  vibrationKgPer100Monds: 10,
  currency: 'PKR',
  shopName: 'Commission Shop',
  shopAddress: null,
  shopPhone: null,
  defaultLanguage: 'en',
};

const Ctx = createContext<Settings>(DEFAULTS);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<Settings>('/settings')).data,
  });

  const settings = data ?? DEFAULTS;

  useEffect(() => {
    setCurrency(settings.currency);
  }, [settings.currency]);

  return <Ctx.Provider value={settings}>{children}</Ctx.Provider>;
}

export function useSettings() {
  return useContext(Ctx);
}
