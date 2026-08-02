import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num, formatDateTime } from '@/lib/utils';
import { useSettings } from '@/settings';
import { PageLoader } from '@/components/ui/Spinner';
import { PrintShell } from './PrintShell';
import type { Purchase } from '@/types';

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between py-1.5 ${bold ? 'text-lg font-bold' : ''}`}>
      <span className="text-gray-600">{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function ReceiptPrint() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { maundKg } = useSettings();

  const { data: p, isLoading } = useQuery({
    queryKey: ['purchase', id],
    queryFn: async () => (await api.get<Purchase>(`/purchases/${id}`)).data,
  });

  if (isLoading || !p) return <PageLoader />;

  return (
    <PrintShell ready={!!p}>
      <h2 className="my-4 text-center text-lg font-semibold">{t('receipt.title')}</h2>

      <div className="mb-4 flex justify-between text-sm">
        <span>
          {t('receipt.no')}: <strong>#{p.id}</strong>
        </span>
        <span>
          {t('receipt.date')}: <strong>{formatDateTime(p.date)}</strong>
        </span>
      </div>

      <div className="divide-y border-y">
        <Row label={t('purchases.customer')} value={p.customer.name} />
        {p.customer.phone && <Row label={t('customers.phone')} value={p.customer.phone} />}
        <Row label={t('purchases.crop')} value={p.cropType.name} />
        {p.vehicleNumber && <Row label={t('purchases.vehicleNumber')} value={p.vehicleNumber} />}
        <Row
          label={t('purchases.scaleType')}
          value={p.scaleType === 'FLOOR' ? t('purchases.floorScale') : t('purchases.platformScale')}
        />
        {p.weightPerBag != null && (
          <Row label={t('purchases.weightPerBag')} value={`${num(p.weightPerBag)} kg`} />
        )}
        {p.numberOfBags != null && (
          <Row label={t('purchases.numberOfBags')} value={num(p.numberOfBags, 0)} />
        )}
        {p.extraBagWeight != null && (
          <Row label={t('purchases.extraBagWeight')} value={`${num(p.extraBagWeight)} kg`} />
        )}
        <Row label={t('purchases.kaat')} value={`${num(p.kaatKg)} kg`} />
        <Row label={t('purchases.vibrationCut')} value={`${num(p.vibrationCutKg)} kg`} />
        <Row label={t('purchases.rawWeight')} value={`${num(p.rawWeightKg)} kg`} />
        <Row label={t('purchases.netWeight')} value={`${num(p.weightKg)} kg`} />
        <Row label={`${t('purchases.monds')} (÷ ${maundKg})`} value={num(p.weightMonds, 4)} />
        <Row label={t('purchases.pricePerMond')} value={money(p.pricePerMond)} />
        <Row label={t('purchases.amount')} value={money(p.netBill + p.transportCost)} />
        <Row label={t('purchases.transport')} value={money(p.transportCost)} />
      </div>

      <div className="mt-3 border-t-2 border-gray-800 pt-2">
        <Row label={t('purchases.finalAmount')} value={money(p.netBill)} bold />
      </div>

      <p className="mt-8 text-center text-xs text-gray-400">{t('app.title')}</p>
    </PrintShell>
  );
}
