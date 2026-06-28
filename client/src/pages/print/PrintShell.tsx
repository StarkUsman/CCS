import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import { useSettings } from '@/settings';
import { Button } from '@/components/ui/Button';

// Shared wrapper for printable documents: shop header + auto-print + a
// screen-only toolbar.
export function PrintShell({
  ready,
  children,
}: {
  ready: boolean;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const settings = useSettings();

  useEffect(() => {
    if (ready) {
      const timer = setTimeout(() => window.print(), 400);
      return () => clearTimeout(timer);
    }
  }, [ready]);

  return (
    <div className="mx-auto max-w-2xl bg-white p-8">
      <div className="no-print mb-4 flex justify-end">
        <Button onClick={() => window.print()}>
          <Printer size={16} /> {t('common.print')}
        </Button>
      </div>

      <div className="border-b-2 border-gray-800 pb-3 text-center">
        <h1 className="text-2xl font-bold">{settings.shopName}</h1>
        {settings.shopAddress && <p className="text-sm text-gray-600">{settings.shopAddress}</p>}
        {settings.shopPhone && <p className="text-sm text-gray-600">{settings.shopPhone}</p>}
      </div>

      {children}
    </div>
  );
}
