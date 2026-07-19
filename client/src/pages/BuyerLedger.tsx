import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Wallet, Trash2, ImageIcon, Printer } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money, formatDateTime } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { BuyerPaymentDialog } from '@/components/BuyerPaymentDialog';
import { useAuth } from '@/auth';
import type { BuyerLedgerResponse } from '@/types';

export function BuyerLedger() {
  const { t } = useTranslation();
  const { id } = useParams();
  const buyerId = Number(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const [payOpen, setPayOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['buyer-ledger', buyerId],
    queryFn: async () =>
      (await api.get<BuyerLedgerResponse>(`/buyers/${buyerId}/ledger`)).data,
  });

  const delPayment = useMutation({
    mutationFn: (paymentId: number) => api.delete(`/buyer-payments/${paymentId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buyer-ledger', buyerId] });
      qc.invalidateQueries({ queryKey: ['buyers'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading || !data) return <PageLoader />;

  const { buyer, entries } = data;
  const balance = buyer.balance;
  const owesUs = balance > 0;

  const onDeletePayment = async (paymentId: number) => {
    if (await confirm(t('buyerPayment.deleteConfirm'))) delPayment.mutate(paymentId);
  };

  const openPhoto = async (path: string) => {
    // Photos are behind auth; fetch as blob then open.
    try {
      const res = await api.get(path, { baseURL: '', responseType: 'blob' });
      const url = URL.createObjectURL(res.data as Blob);
      window.open(url, '_blank');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <PageHeader title={t('buyers.ledgerFor', { name: buyer.name })}>
        <Button variant="outline" onClick={() => navigate('/buyers')}>
          <ArrowLeft size={16} /> {t('common.back')}
        </Button>
        {can('buyers', 'create') && (
          <Button variant="outline" onClick={() => setPayOpen(true)}>
            <Wallet size={16} /> {t('buyers.addPayment')}
          </Button>
        )}
        <Button variant="outline" onClick={() => window.open(`/print/buyer-ledger/${buyerId}`, '_blank')}>
          <Printer size={16} /> {t('ledger.statement')}
        </Button>
      </PageHeader>

      <div className="mb-4 inline-flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-3 shadow-sm">
        <span className="text-sm text-gray-500">{t('ledger.currentBalance')}</span>
        <span className={`text-xl font-bold ${owesUs ? 'text-red-600' : balance < 0 ? 'text-brand-700' : 'text-gray-600'}`}>
          {money(Math.abs(balance))}
        </span>
        <span className="text-xs text-gray-500">
          {Math.abs(balance) < 0.005
            ? t('buyers.settled')
            : owesUs
            ? t('buyers.owes')
            : t('buyers.advance')}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('ledger.date')}</th>
              <th className="px-4 py-2 text-start">{t('ledger.description')}</th>
              <th className="px-4 py-2 text-end">{t('buyers.sale')}</th>
              <th className="px-4 py-2 text-end">{t('buyers.payment')}</th>
              <th className="px-4 py-2 text-end">{t('ledger.balance')}</th>
              <th className="px-4 py-2 text-end">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {entries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                  {t('buyers.empty')}
                </td>
              </tr>
            )}
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(e.date)}</td>
                <td className="px-4 py-2">{e.description || '—'}</td>
                <td className="px-4 py-2 text-end text-red-600">
                  {e.type === 'DEBIT' ? money(e.amount) : ''}
                </td>
                <td className="px-4 py-2 text-end text-brand-700">
                  {e.type === 'CREDIT' ? money(e.amount) : ''}
                </td>
                <td className="px-4 py-2 text-end font-medium">{money(e.balance)}</td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    {e.payment?.photoPath && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openPhoto(e.payment!.photoPath!)}
                        title={t('buyerPayment.photo')}
                      >
                        <ImageIcon size={15} />
                      </Button>
                    )}
                    {e.payment && can('buyers', 'delete') && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeletePayment(e.payment!.id)}
                      >
                        <Trash2 size={15} className="text-red-600" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BuyerPaymentDialog buyer={payOpen ? buyer : null} onClose={() => setPayOpen(false)} />
    </div>
  );
}
