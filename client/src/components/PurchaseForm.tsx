import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/lib/api';
import { computeNetBill } from '@/lib/calc';
import { money, num, toLocalInput } from '@/lib/utils';
import { useSettings } from '@/settings';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select } from './ui/Input';
import { Combobox } from './ui/Combobox';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { CropType, Customer, Purchase } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  editing: Purchase | null;
  customers: Customer[];
  crops: CropType[];
}

const empty = {
  customerId: null as number | null,
  cropTypeId: null as number | null,
  date: toLocalInput(new Date()),
  weightKg: '',
  pricePerMond: '',
  miscChargesPerMond: '',
  transportCost: '',
};

export function PurchaseForm({ open, onClose, editing, customers, crops }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const { maundKg } = useSettings();
  const [form, setForm] = useState(empty);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        customerId: editing.customerId,
        cropTypeId: editing.cropTypeId,
        date: toLocalInput(editing.date),
        weightKg: String(editing.weightKg),
        pricePerMond: String(editing.pricePerMond),
        miscChargesPerMond: String(editing.miscChargesPerMond),
        transportCost: String(editing.transportCost),
      });
    } else {
      setForm({ ...empty, date: toLocalInput(new Date()) });
    }
  }, [open, editing]);

  const onCropChange = (id: number) => {
    const crop = crops.find((c) => c.id === id);
    setForm((f) => ({
      ...f,
      cropTypeId: id,
      // Pre-fill the per-mond price from the crop default (still editable).
      pricePerMond: crop ? String(crop.price) : f.pricePerMond,
    }));
  };

  const preview = computeNetBill(
    {
      weightKg: Number(form.weightKg) || 0,
      pricePerMond: Number(form.pricePerMond) || 0,
      miscChargesPerMond: Number(form.miscChargesPerMond) || 0,
      transportCost: Number(form.transportCost) || 0,
    },
    maundKg,
  );

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        customerId: form.customerId,
        cropTypeId: form.cropTypeId,
        date: new Date(form.date).toISOString(),
        weightKg: Number(form.weightKg) || 0,
        pricePerMond: Number(form.pricePerMond) || 0,
        miscChargesPerMond: Number(form.miscChargesPerMond) || 0,
        transportCost: Number(form.transportCost) || 0,
      };
      if (editing) return api.put(`/purchases/${editing.id}`, payload);
      return api.post('/purchases', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const canSave = form.customerId && form.cropTypeId && form.weightKg;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? t('purchases.edit') : t('purchases.add')}
      className="max-w-2xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('purchases.customer')}>
            <Combobox
              items={customers}
              value={form.customerId}
              onChange={(id) => setForm({ ...form, customerId: id })}
              getId={(c) => c.id}
              getLabel={(c) => c.name}
              getSublabel={(c) => c.phone}
              placeholder={t('purchases.selectCustomer')}
              searchPlaceholder={t('customers.searchPlaceholder')}
            />
          </Field>
          <Field label={t('purchases.crop')}>
            <Select
              value={form.cropTypeId ?? ''}
              onChange={(e) => onCropChange(Number(e.target.value))}
            >
              <option value="" disabled>
                {t('purchases.selectCrop')}
              </option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('purchases.date')}>
            <Input
              type="datetime-local"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </Field>
          <Field label={t('purchases.weightKg')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t('purchases.monds')} (÷ ${maundKg})`}>
            <Input value={num(preview.weightMonds, 4)} disabled />
          </Field>
          <Field label={t('purchases.pricePerMond')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.pricePerMond}
              onChange={(e) => setForm({ ...form, pricePerMond: e.target.value })}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('purchases.miscCharges')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.miscChargesPerMond}
              onChange={(e) => setForm({ ...form, miscChargesPerMond: e.target.value })}
            />
          </Field>
          <Field label={t('purchases.transport')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.transportCost}
              onChange={(e) => setForm({ ...form, transportCost: e.target.value })}
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-md bg-brand-50 px-4 py-3">
          <span className="font-medium text-gray-700">{t('purchases.netBill')}</span>
          <span className="text-xl font-bold text-brand-700">{money(preview.netBill)}</span>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending || !canSave}>
            {save.isPending ? <Spinner /> : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
