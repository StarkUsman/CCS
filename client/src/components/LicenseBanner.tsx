import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Lock } from 'lucide-react';
import { useLicense, useRefreshLicense } from '@/license';
import { LICENSE_BLOCKED_EVENT } from '@/lib/api';

/**
 * Shows license state above the page. Silent while the license is healthy.
 *
 * Amber = still working, act soon. Red = writes are being refused.
 */
export function LicenseBanner() {
  const { t } = useTranslation();
  const license = useLicense();
  const refresh = useRefreshLicense();

  // A refused write is the first thing an idle tab notices, so re-read the
  // status straight away rather than waiting for the next poll.
  useEffect(() => {
    const onBlocked = () => refresh();
    window.addEventListener(LICENSE_BLOCKED_EVENT, onBlocked);
    return () => window.removeEventListener(LICENSE_BLOCKED_EVENT, onBlocked);
  }, [refresh]);

  const { status, daysRemaining, expiresAt } = license;
  if (status === 'ACTIVE') return null;

  const expiry = expiresAt ? new Date(expiresAt).toLocaleDateString() : '';

  if (status === 'EXPIRING_SOON') {
    return (
      <div className="no-print mb-4 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
        <AlertTriangle size={18} className="shrink-0" />
        <span>{t('license.expiringSoon', { days: daysRemaining ?? 0, date: expiry })}</span>
      </div>
    );
  }

  const message =
    status === 'GRACE'
      ? t('license.grace', { date: expiry })
      : status === 'TAMPERED'
        ? t('license.tampered')
        : status === 'NOT_ACTIVATED'
          ? t('license.notActivated')
          : status === 'INVALID'
            ? t('license.invalid')
            : t('license.expired', { date: expiry });

  return (
    <div className="no-print mb-4 flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900">
      {status === 'GRACE' ? (
        <AlertTriangle size={18} className="shrink-0" />
      ) : (
        <Lock size={18} className="shrink-0" />
      )}
      <span>{message}</span>
    </div>
  );
}
