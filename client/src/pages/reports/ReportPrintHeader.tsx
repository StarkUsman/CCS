import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/lib/utils';
import { useSettings } from '@/settings';

// Print-only header for reports: shop identity + report title + active filters.
// Hidden on screen; shown when the browser prints the page.
export function ReportPrintHeader({
  title,
  range,
  filters,
}: {
  title: string;
  range?: string;
  filters?: string;
}) {
  const { t } = useTranslation();
  const settings = useSettings();

  return (
    <div className="hidden print:mb-4 print:block">
      <div className="border-b-2 border-gray-800 pb-3 text-center">
        <h1 className="text-2xl font-bold">{settings.shopName}</h1>
        {settings.shopAddress && <p className="text-sm text-gray-600">{settings.shopAddress}</p>}
        {settings.shopPhone && <p className="text-sm text-gray-600">{settings.shopPhone}</p>}
      </div>
      <div className="mt-3 flex items-end justify-between text-sm">
        <div>
          <div className="text-lg font-semibold">{title}</div>
          {range && (
            <div className="text-gray-600">
              {t('reports.range')}: {range}
            </div>
          )}
          {filters && <div className="text-gray-600">{filters}</div>}
        </div>
        <div className="text-end text-xs text-gray-500">
          {t('reports.generatedAt')}: {formatDateTime(new Date())}
        </div>
      </div>
    </div>
  );
}
