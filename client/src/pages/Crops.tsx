import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Modal } from '@/components/ui/Modal';
import { Field, Input } from '@/components/ui/Input';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useAuth } from '@/auth';
import type { CropType } from '@/types';

export function Crops() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();

  const [editing, setEditing] = useState<CropType | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  const { data: crops, isLoading } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => (await api.get<CropType[]>('/crops')).data,
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, price: Number(price) || 0 };
      if (editing) return api.put(`/crops/${editing.id}`, payload);
      return api.post('/crops', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crops'] });
      toast.success(t('common.save'));
      setOpen(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/crops/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crops'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setName('');
    setPrice('');
    setOpen(true);
  };
  const openEdit = (c: CropType) => {
    setEditing(c);
    setName(c.name);
    setPrice(String(c.price));
    setOpen(true);
  };
  const onDelete = async (c: CropType) => {
    if (await confirm(t('crops.deleteConfirm'))) del.mutate(c.id);
  };

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <PageHeader title={t('crops.title')}>
        {can('crops', 'create') && (
          <Button onClick={openNew}>
            <Plus size={16} /> {t('crops.add')}
          </Button>
        )}
      </PageHeader>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('crops.name')}</th>
              <th className="px-4 py-2 text-end">{t('crops.price')}</th>
              <th className="px-4 py-2 text-end">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {crops?.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-gray-400">
                  {t('common.noData')}
                </td>
              </tr>
            )}
            {crops?.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 font-medium">{c.name}</td>
                <td className="px-4 py-2 text-end">{money(c.price)}</td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    {can('crops', 'update') && (
                      <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                        <Pencil size={15} />
                      </Button>
                    )}
                    {can('crops', 'delete') && (
                      <Button variant="ghost" size="sm" onClick={() => onDelete(c)}>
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('crops.edit') : t('crops.add')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t('crops.name')}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          </Field>
          <Field label={t('crops.price')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending || !name}>
              {save.isPending ? <Spinner /> : t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
