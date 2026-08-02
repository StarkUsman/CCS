import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/lib/api';
import { computePurchase, type ScaleType } from '@/lib/calc';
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
  vehicleNumber: '',
  scaleType: 'PLATFORM' as ScaleType,
  weightPerBag: '',
  numberOfBags: '',
  extraBagWeight: '',
  rawWeightKg: '',
  vibrationCutKg: '',
  vibrationOverride: false,
  pricePerMond: '',
  transportCost: '',
};

export function PurchaseForm({ open, onClose, editing, customers, crops }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const { maundKg, kaatKgPerBag, vibrationKgPer100Monds } = useSettings();
  const [form, setForm] = useState(empty);
  const set = (patch: Partial<typeof empty>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        customerId: editing.customerId,
        cropTypeId: editing.cropTypeId,
        date: toLocalInput(editing.date),
        vehicleNumber: editing.vehicleNumber ?? '',
        scaleType: editing.scaleType,
        weightPerBag: editing.weightPerBag != null ? String(editing.weightPerBag) : '',
        numberOfBags: editing.numberOfBags != null ? String(editing.numberOfBags) : '',
        extraBagWeight: editing.extraBagWeight != null ? String(editing.extraBagWeight) : '',
        rawWeightKg: String(editing.rawWeightKg),
        vibrationCutKg: String(editing.vibrationCutKg),
        vibrationOverride: editing.vibrationOverride,
        pricePerMond: String(editing.pricePerMond),
        transportCost: String(editing.transportCost),
      });
    } else {
      setForm({ ...empty, date: toLocalInput(new Date()) });
    }
  }, [open, editing]);

  const onCropChange = (id: number) => {
    const crop = crops.find((c) => c.id === id);
    set({ cropTypeId: id, pricePerMond: crop ? String(crop.price) : form.pricePerMond });
  };

  const isFloor = form.scaleType === 'FLOOR';
  // null lets the calc derive the cut from the settings rate; a number overrides it.
  const vibrationInput = form.vibrationOverride ? Number(form.vibrationCutKg) || 0 : null;

  const preview = computePurchase(
    {
      scaleType: form.scaleType,
      weightPerBag: Number(form.weightPerBag) || 0,
      numberOfBags: Number(form.numberOfBags) || 0,
      extraBagWeight: Number(form.extraBagWeight) || 0,
      rawWeightKg: Number(form.rawWeightKg) || 0,
      vibrationCutKg: vibrationInput,
      pricePerMond: Number(form.pricePerMond) || 0,
      transportCost: Number(form.transportCost) || 0,
    },
    { maundKg, kaatKgPerBag, vibrationKgPer100Monds },
  );

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        customerId: form.customerId,
        cropTypeId: form.cropTypeId,
        date: new Date(form.date).toISOString(),
        vehicleNumber: form.vehicleNumber,
        scaleType: form.scaleType,
        weightPerBag: Number(form.weightPerBag) || 0,
        vibrationCutKg: vibrationInput,
        pricePerMond: Number(form.pricePerMond) || 0,
        transportCost: Number(form.transportCost) || 0,
        ...(isFloor
          ? { rawWeightKg: Number(form.rawWeightKg) || 0 }
          : {
              numberOfBags: Number(form.numberOfBags) || 0,
              extraBagWeight: Number(form.extraBagWeight) || 0,
            }),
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

  const hasWeightInput = Number(form.weightPerBag) > 0 && (isFloor ? Number(form.rawWeightKg) > 0 : form.numberOfBags !== '');
  const canSave = form.customerId && form.cropTypeId && hasWeightInput;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? t('purchases.edit') : t('purchases.add')}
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
          <Field label={t('purchases.customer')}>
            <Combobox
              items={customers}
              value={form.customerId}
              onChange={(id) => set({ customerId: id })}
              getId={(c) => c.id}
              getLabel={(c) => c.name}
              getSublabel={(c) => c.phone}
              placeholder={t('purchases.selectCustomer')}
              searchPlaceholder={t('customers.searchPlaceholder')}
            />
          </Field>
          <Field label={t('purchases.crop')}>
            <Select value={form.cropTypeId ?? ''} onChange={(e) => onCropChange(Number(e.target.value))}>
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

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('purchases.date')}>
            <Input type="datetime-local" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label={t('purchases.vehicleNumber')}>
            <Input value={form.vehicleNumber} onChange={(e) => set({ vehicleNumber: e.target.value })} />
          </Field>
          <Field label={t('purchases.scaleType')}>
            <Select
              value={form.scaleType}
              onChange={(e) => set({ scaleType: e.target.value as ScaleType })}
            >
              <option value="PLATFORM">{t('purchases.platformScale')}</option>
              <option value="FLOOR">{t('purchases.floorScale')}</option>
            </Select>
          </Field>
        </div>

        {/* Weighing inputs depend on the scale type */}
        <div className="rounded-md border border-gray-200 bg-gray-50 p-4">
          {isFloor ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('purchases.rawWeight')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.rawWeightKg}
                  onChange={(e) => set({ rawWeightKg: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('purchases.weightPerBag')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.weightPerBag}
                  onChange={(e) => set({ weightPerBag: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('purchases.numberOfBags')}>
                <Input value={num(preview.numberOfBags, 0)} disabled />
              </Field>
              <Field label={t('purchases.extraBagWeight')}>
                <Input value={num(preview.extraBagWeight)} disabled />
              </Field>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t('purchases.weightPerBag')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.weightPerBag}
                  onChange={(e) => set({ weightPerBag: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('purchases.numberOfBags')}>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  value={form.numberOfBags}
                  onChange={(e) => set({ numberOfBags: e.target.value })}
                  required
                />
              </Field>
              <Field label={t('purchases.extraBagWeight')}>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.extraBagWeight}
                  onChange={(e) => set({ extraBagWeight: e.target.value })}
                />
              </Field>
            </div>
          )}

          {/* Vibration cut — same for both scale types. Auto-filled from the
              settings rate until the user types their own value. */}
          <div className="mt-4 sm:w-1/2 sm:pr-2">
            <Field
              label={`${t('purchases.vibrationCut')} — ${vibrationKgPer100Monds} kg / 100 ${t('purchases.monds')}`}
            >
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.vibrationOverride ? form.vibrationCutKg : String(preview.vibrationAutoKg)}
                  onChange={(e) => set({ vibrationCutKg: e.target.value, vibrationOverride: true })}
                />
                {form.vibrationOverride && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => set({ vibrationCutKg: '', vibrationOverride: false })}
                  >
                    {t('purchases.vibrationAuto')}
                  </Button>
                )}
              </div>
            </Field>
          </div>

          {/* Derived, read-only */}
          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            <Derived label={t('purchases.kaat')} value={`${num(preview.kaatKg)} kg`} />
            <Derived label={t('purchases.vibrationCut')} value={`${num(preview.vibrationCutKg)} kg`} />
            <Derived label={t('purchases.netWeight')} value={`${num(preview.saafiKg)} kg`} highlight />
            <Derived label={t('purchases.rawWeight')} value={`${num(preview.rawWeightKg)} kg`} />
            <Derived label={`${t('purchases.monds')} (÷ ${maundKg})`} value={num(preview.weightMonds, 4)} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('purchases.pricePerMond')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.pricePerMond}
              onChange={(e) => set({ pricePerMond: e.target.value })}
            />
          </Field>
          <Field label={t('purchases.transport')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.transportCost}
              onChange={(e) => set({ transportCost: e.target.value })}
            />
          </Field>
        </div>

        <div className="space-y-1 rounded-md bg-brand-50 px-4 py-3">
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>{t('purchases.amount')}</span>
            <span>{money(preview.amount)}</span>
          </div>
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>− {t('purchases.transport')}</span>
            <span>{money(Number(form.transportCost) || 0)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-brand-200 pt-1">
            <span className="font-medium text-gray-700">{t('purchases.finalAmount')}</span>
            <span className="text-xl font-bold text-brand-700">{money(preview.netBill)}</span>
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
