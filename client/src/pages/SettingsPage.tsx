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
import { useLicense, useRefreshLicense } from '@/license';
import type { LicenseStatusCode, Settings } from '@/types';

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
  const [licenseKey, setLicenseKey] = useState('');

  const license = useLicense();
  const refreshLicense = useRefreshLicense();

  const activateLicense = useMutation({
    mutationFn: async () => api.post('/license/activate', { key: licenseKey }),
    onSuccess: () => {
      refreshLicense();
      // Writes may have just been unblocked — drop cached reads so the whole
      // app reflects the new state without a reload.
      qc.invalidateQueries();
      setLicenseKey('');
      toast.success(t('license.activated'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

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

        {isAdmin && (
          <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm lg:col-span-2">
            <h2 className="mb-4 text-lg font-semibold">{t('license.title')}</h2>

            <dl className="mb-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-gray-500">{t('license.status')}</dt>
                <dd className="font-medium">
                  <LicenseStatusPill status={license.status} label={t(`license.code.${license.status}`)} />
                </dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-gray-500">{t('license.licensedTo')}</dt>
                <dd className="font-medium">{license.customer ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-gray-500">{t('license.expiresOn')}</dt>
                <dd className="font-medium">
                  {license.expiresAt ? new Date(license.expiresAt).toLocaleDateString() : '—'}
                  {license.daysRemaining !== null && license.daysRemaining >= 0 && (
                    <span className="ms-2 text-gray-500">
                      ({t('license.daysLeft', { days: license.daysRemaining })})
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-gray-500">{t('license.licenseId')}</dt>
                <dd className="font-mono text-xs">{license.licenseId ?? '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-gray-500">{t('license.installId')}</dt>
                <dd className="break-all font-mono text-xs">{license.installId ?? '—'}</dd>
              </div>
            </dl>

            {license.reason && (
              <p className="mb-4 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
                {license.reason}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                activateLicense.mutate();
              }}
              className="space-y-3"
            >
              <Field label={t('license.enterKey')}>
                <textarea
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  rows={3}
                  dir="ltr"
                  spellCheck={false}
                  placeholder="CCS1.…"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </Field>
              <p className="text-xs text-gray-500">{t('license.help')}</p>
              <div className="flex justify-end">
                <Button type="submit" disabled={activateLicense.isPending || !licenseKey.trim()}>
                  {activateLicense.isPending ? <Spinner /> : t('license.activate')}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

function LicenseStatusPill({ status, label }: { status: LicenseStatusCode; label: string }) {
  const tone =
    status === 'ACTIVE'
      ? 'bg-green-100 text-green-800'
      : status === 'EXPIRING_SOON' || status === 'GRACE'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-red-100 text-red-800';
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}
