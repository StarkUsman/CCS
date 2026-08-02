import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/lib/api';
import { useSettings } from '@/settings';
import { PageHeader, Button } from '@/components/Layout';
import { Field, Input, Select } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/auth';
import type { Settings } from '@/types';

export function SettingsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const settings = useSettings();
  const { isAdmin } = useAuth();

  const [form, setForm] = useState({
    maundKg: '40',
    kaatKgPerBag: '1',
    vibrationKgPer100Monds: '10',
    currency: 'PKR',
    shopName: '',
    shopAddress: '',
    shopPhone: '',
    defaultLanguage: 'en' as 'en' | 'ur',
  });

  useEffect(() => {
    setForm({
      maundKg: String(settings.maundKg),
      kaatKgPerBag: String(settings.kaatKgPerBag),
      vibrationKgPer100Monds: String(settings.vibrationKgPer100Monds),
      currency: settings.currency,
      shopName: settings.shopName,
      shopAddress: settings.shopAddress ?? '',
      shopPhone: settings.shopPhone ?? '',
      defaultLanguage: settings.defaultLanguage,
    });
  }, [settings]);

  const [pin, setPin] = useState({ currentPin: '', newPin: '' });

  const saveSettings = useMutation({
    mutationFn: async () =>
      api.put<Settings>('/settings', {
        ...form,
        maundKg: Number(form.maundKg),
        kaatKgPerBag: Number(form.kaatKgPerBag),
        vibrationKgPer100Monds: Number(form.vibrationKgPer100Monds),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      toast.success(t('settings.saved'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const changePin = useMutation({
    mutationFn: async () => api.post('/auth/change-pin', pin),
    onSuccess: () => {
      toast.success(t('settings.pinChanged'));
      setPin({ currentPin: '', newPin: '' });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader title={t('settings.title')} />

      <div className="grid gap-6 lg:grid-cols-2">
        {isAdmin && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">{t('settings.shop')}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveSettings.mutate();
            }}
            className="space-y-4"
          >
            <Field label={t('settings.shopName')}>
              <Input
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                required
              />
            </Field>
            <Field label={t('settings.shopAddress')}>
              <Input
                value={form.shopAddress}
                onChange={(e) => setForm({ ...form, shopAddress: e.target.value })}
              />
            </Field>
            <Field label={t('settings.shopPhone')}>
              <Input
                value={form.shopPhone}
                onChange={(e) => setForm({ ...form, shopPhone: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label={t('settings.maundKg')}>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={form.maundKg}
                  onChange={(e) => setForm({ ...form, maundKg: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('settings.kaatKgPerBag')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.kaatKgPerBag}
                  onChange={(e) => setForm({ ...form, kaatKgPerBag: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('settings.vibrationKgPer100Monds')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.vibrationKgPer100Monds}
                  onChange={(e) => setForm({ ...form, vibrationKgPer100Monds: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('settings.currency')}>
                <Input
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  required
                />
              </Field>
            </div>
            <Field label={t('settings.language')}>
              <Select
                value={form.defaultLanguage}
                onChange={(e) =>
                  setForm({ ...form, defaultLanguage: e.target.value as 'en' | 'ur' })
                }
              >
                <option value="en">{t('settings.english')}</option>
                <option value="ur">{t('settings.urdu')}</option>
              </Select>
            </Field>
            <div className="flex justify-end">
              <Button type="submit" disabled={saveSettings.isPending}>
                {saveSettings.isPending ? <Spinner /> : t('common.save')}
              </Button>
            </div>
          </form>
        </div>
        )}

        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">{t('settings.security')}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              changePin.mutate();
            }}
            className="space-y-4"
          >
            <Field label={t('settings.currentPin')}>
              <Input
                type="password"
                value={pin.currentPin}
                onChange={(e) => setPin({ ...pin, currentPin: e.target.value })}
                required
              />
            </Field>
            <Field label={t('settings.newPin')}>
              <Input
                type="password"
                value={pin.newPin}
                onChange={(e) => setPin({ ...pin, newPin: e.target.value })}
                required
              />
            </Field>
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={changePin.isPending || !pin.currentPin || !pin.newPin}
              >
                {changePin.isPending ? <Spinner /> : t('settings.changePin')}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
