import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num, formatDateTime } from '@/lib/utils';
import { useSettings } from '@/settings';
import { PageLoader } from '@/components/ui/Spinner';
import { PrintShell } from './PrintShell';
import type { Sale } from '@/types';

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between py-1.5 ${bold ? 'text-lg font-bold' : ''}`}>
      <span className="text-gray-600">{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function SaleReceiptPrint() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { maundKg } = useSettings();

  const { data: s, isLoading } = useQuery({
    queryKey: ['sale', id],
    queryFn: async () => (await api.get<Sale>(`/sales/${id}`)).data,
  });

  if (isLoading || !s) return <PageLoader />;

  return (
    <PrintShell ready={!!s}>
      <h2 className="my-4 text-center text-lg font-semibold">{t('receipt.saleTitle')}</h2>

      <div className="mb-4 flex justify-between text-sm">
        <span>
          {t('receipt.orderNo')}: <strong>#{s.id}</strong>
        </span>
        <span>
          {t('receipt.date')}: <strong>{formatDateTime(s.date)}</strong>
        </span>
      </div>

      <div className="divide-y border-y">
        <Row label={t('sales.buyer')} value={s.buyer.name} />
        {s.buyer.phone && <Row label={t('customers.phone')} value={s.buyer.phone} />}
        <Row label={t('sales.crop')} value={s.cropType.name} />
        {s.vehicleNumber && <Row label={t('sales.vehicleNumber')} value={s.vehicleNumber} />}
        {s.driverName && <Row label={t('sales.driverName')} value={s.driverName} />}
        <Row label={t('sales.weightKg')} value={`${num(s.weightKg)} kg`} />
        <Row label={t('sales.kaat')} value={`${num(s.kaatKg)} kg`} />
        <Row label={t('sales.moistureLoss')} value={`${num(s.moistureLossKg)} kg`} />
        <Row label={t('sales.netWeight')} value={`${num(s.netWeightKg)} kg`} />
        <Row label={`${t('sales.netWeightMonds')} (÷ ${maundKg})`} value={num(s.netWeightMonds, 4)} />
        <Row label={t('sales.pricePerMond')} value={money(s.pricePerMond)} />
      </div>

      <div className="mt-3 border-t-2 border-gray-800 pt-2">
        <Row label={t('sales.netAmount')} value={money(s.netAmount)} bold />
      </div>

      <p className="mt-8 text-center text-xs text-gray-400">{t('app.title')}</p>
    </PrintShell>
  );
}
