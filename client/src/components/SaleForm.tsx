import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/lib/api';
import { computeSale } from '@/lib/calc';
import { money, num, toLocalInput } from '@/lib/utils';
import { useSettings } from '@/settings';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select } from './ui/Input';
import { Combobox } from './ui/Combobox';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { CropType, Buyer, InventoryItem, Sale } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  editing: Sale | null;
  buyers: Buyer[];
  crops: CropType[];
}

const empty = {
  buyerId: null as number | null,
  cropTypeId: null as number | null,
  date: toLocalInput(new Date()),
  vehicleNumber: '',
  driverName: '',
  weightKg: '',
  kaatKg: '',
  moistureLossKg: '',
  pricePerMond: '',
};

export function SaleForm({ open, onClose, editing, buyers, crops }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const { maundKg } = useSettings();
  const [form, setForm] = useState(empty);
  const set = (patch: Partial<typeof empty>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        buyerId: editing.buyerId,
        cropTypeId: editing.cropTypeId,
        date: toLocalInput(editing.date),
        vehicleNumber: editing.vehicleNumber ?? '',
        driverName: editing.driverName ?? '',
        weightKg: String(editing.weightKg),
        kaatKg: editing.kaatKg ? String(editing.kaatKg) : '',
        moistureLossKg: editing.moistureLossKg ? String(editing.moistureLossKg) : '',
        pricePerMond: String(editing.pricePerMond),
      });
    } else {
      setForm({ ...empty, date: toLocalInput(new Date()) });
    }
  }, [open, editing]);

  // Current stock for the selected crop, for the live "remaining" hint.
  const { data: inventory } = useQuery({
    queryKey: ['inventory'],
    queryFn: async () => (await api.get<InventoryItem[]>('/inventory')).data,
    enabled: open,
  });

  const onCropChange = (id: number) => {
    const crop = crops.find((c) => c.id === id);
    set({ cropTypeId: id, pricePerMond: crop ? String(crop.price) : form.pricePerMond });
  };

  const preview = computeSale(
    {
      weightKg: Number(form.weightKg) || 0,
      kaatKg: Number(form.kaatKg) || 0,
      moistureLossKg: Number(form.moistureLossKg) || 0,
      pricePerMond: Number(form.pricePerMond) || 0,
    },
    { maundKg },
  );

  // Stock hint: available = current net stock, adding back this sale's own net
  // weight when editing (so we don't count it against itself).
  const stockItem = inventory?.find((it) => it.crop.id === form.cropTypeId);
  const availableNetKg =
    stockItem != null
      ? stockItem.netKg + (editing && editing.cropTypeId === form.cropTypeId ? editing.netWeightKg : 0)
      : null;
  const hasWeight = Number(form.weightKg) > 0;
  const remaining = availableNetKg != null ? round2(availableNetKg - preview.netWeightKg) : null;

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        buyerId: form.buyerId,
        cropTypeId: form.cropTypeId,
        date: new Date(form.date).toISOString(),
        vehicleNumber: form.vehicleNumber,
        driverName: form.driverName,
        weightKg: Number(form.weightKg) || 0,
        kaatKg: Number(form.kaatKg) || 0,
        moistureLossKg: Number(form.moistureLossKg) || 0,
        pricePerMond: Number(form.pricePerMond) || 0,
      };
      if (editing) return api.put(`/sales/${editing.id}`, payload);
      return api.post('/sales', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['buyers'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const canSave = form.buyerId && form.cropTypeId && hasWeight;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `${t('sales.edit')} (#${editing.id})` : t('sales.add')}
      className="max-w-3xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('sales.buyer')}>
            <Combobox
              items={buyers}
              value={form.buyerId}
              onChange={(id) => set({ buyerId: id })}
              getId={(b) => b.id}
              getLabel={(b) => b.name}
              getSublabel={(b) => b.phone}
              placeholder={t('sales.selectBuyer')}
              searchPlaceholder={t('buyers.searchPlaceholder')}
            />
          </Field>
          <Field label={t('sales.crop')}>
            <Select value={form.cropTypeId ?? ''} onChange={(e) => onCropChange(Number(e.target.value))}>
              <option value="" disabled>
                {t('sales.selectCrop')}
              </option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('sales.date')}>
            <Input type="datetime-local" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label={t('sales.vehicleNumber')}>
            <Input value={form.vehicleNumber} onChange={(e) => set({ vehicleNumber: e.target.value })} />
          </Field>
          <Field label={t('sales.driverName')}>
            <Input value={form.driverName} onChange={(e) => set({ driverName: e.target.value })} />
          </Field>
        </div>

        <div className="rounded-md border border-gray-200 bg-gray-50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('sales.weightKg')}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.weightKg}
                onChange={(e) => set({ weightKg: e.target.value })}
                required
              />
              {form.cropTypeId != null && availableNetKg != null && (
                <p className={`mt-1 text-xs ${remaining != null && remaining < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                  {hasWeight
                    ? `${t('sales.remainingStock')}: ${num(remaining ?? 0)} kg`
                    : `${t('sales.inStock')}: ${num(availableNetKg)} kg`}
                </p>
              )}
            </Field>
            <Field label={`${t('sales.weightMonds')} (÷ ${maundKg})`}>
              <Input value={num(preview.weightMonds, 4)} disabled />
            </Field>
            <Field label={t('sales.kaat')}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.kaatKg}
                onChange={(e) => set({ kaatKg: e.target.value })}
              />
            </Field>
            <Field label={t('sales.moistureLoss')}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.moistureLossKg}
                onChange={(e) => set({ moistureLossKg: e.target.value })}
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Derived label={t('sales.netWeight')} value={`${num(preview.netWeightKg)} kg`} highlight />
            <Derived label={`${t('sales.netWeightMonds')} (÷ ${maundKg})`} value={num(preview.netWeightMonds, 4)} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('sales.pricePerMond')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.pricePerMond}
              onChange={(e) => set({ pricePerMond: e.target.value })}
            />
          </Field>
          <div className="flex items-end">
            <div className="w-full rounded-md bg-brand-50 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-700">{t('sales.netAmount')}</span>
                <span className="text-xl font-bold text-brand-700">{money(preview.netAmount)}</span>
              </div>
            </div>
          </div>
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

function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function Derived({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-md border border-gray-200 bg-white px-3 py-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-sm font-semibold ${highlight ? 'text-brand-700' : 'text-gray-800'}`}>
        {value}
      </div>
    </div>
  );
}
