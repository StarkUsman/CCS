import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/lib/api';
import { computeDirectSale, type ScaleType } from '@/lib/calc';
import { money, num, toLocalInput } from '@/lib/utils';
import { useSettings } from '@/settings';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select } from './ui/Input';
import { Combobox } from './ui/Combobox';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { Buyer, CropType, Customer, DirectSale } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  editing: DirectSale | null;
  customers: Customer[];
  buyers: Buyer[];
  crops: CropType[];
}

const empty = {
  customerId: null as number | null,
  buyerId: null as number | null,
  cropTypeId: null as number | null,
  date: toLocalInput(new Date()),
  vehicleNumber: '',
  driverName: '',
  // Purchase side
  scaleType: 'PLATFORM' as ScaleType,
  weightPerBag: '',
  numberOfBags: '',
  extraBagWeight: '',
  rawWeightKg: '',
  vibrationCutKg: '',
  vibrationOverride: false,
  pricePerMond: '',
  transportCost: '',
  // Sale side
  saleWeightKg: '',
  saleWeightOverride: false,
  saleKaatKg: '',
  moistureLossKg: '',
  salePricePerMond: '',
};

export function DirectSaleForm({ open, onClose, editing, customers, buyers, crops }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const { maundKg, kaatKgPerBag, vibrationKgPer100Monds } = useSettings();
  const [form, setForm] = useState(empty);
  const set = (patch: Partial<typeof empty>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    if (editing) {
      const sale = editing.directSale;
      setForm({
        customerId: editing.customerId,
        buyerId: sale.buyerId,
        cropTypeId: editing.cropTypeId,
        date: toLocalInput(editing.date),
        vehicleNumber: editing.vehicleNumber ?? '',
        driverName: sale.driverName ?? '',
        scaleType: editing.scaleType,
        weightPerBag: editing.weightPerBag != null ? String(editing.weightPerBag) : '',
        numberOfBags: editing.numberOfBags != null ? String(editing.numberOfBags) : '',
        extraBagWeight: editing.extraBagWeight != null ? String(editing.extraBagWeight) : '',
        rawWeightKg: String(editing.rawWeightKg),
        vibrationCutKg: String(editing.vibrationCutKg),
        vibrationOverride: editing.vibrationOverride,
        pricePerMond: String(editing.pricePerMond),
        transportCost: String(editing.transportCost),
        saleWeightKg: String(sale.weightKg),
        // "Chained" means the sale gross is exactly the purchase net — anything
        // else was typed by the user, so no extra stored column is needed.
        saleWeightOverride: sale.weightKg !== editing.weightKg,
        saleKaatKg: sale.kaatKg ? String(sale.kaatKg) : '',
        moistureLossKg: sale.moistureLossKg ? String(sale.moistureLossKg) : '',
        salePricePerMond: String(sale.pricePerMond),
      });
    } else {
      setForm({ ...empty, date: toLocalInput(new Date()) });
    }
  }, [open, editing]);

  const onCropChange = (id: number) => {
    const crop = crops.find((c) => c.id === id);
    set({
      cropTypeId: id,
      pricePerMond: crop ? String(crop.price) : form.pricePerMond,
      salePricePerMond: crop ? String(crop.price) : form.salePricePerMond,
    });
  };

  const isFloor = form.scaleType === 'FLOOR';
  // null on either field lets the calc derive it; a number is a user override.
  const vibrationInput = form.vibrationOverride ? Number(form.vibrationCutKg) || 0 : null;
  const saleWeightInput = form.saleWeightOverride ? Number(form.saleWeightKg) || 0 : null;

  const preview = computeDirectSale(
    {
      purchase: {
        scaleType: form.scaleType,
        weightPerBag: Number(form.weightPerBag) || 0,
        numberOfBags: Number(form.numberOfBags) || 0,
        extraBagWeight: Number(form.extraBagWeight) || 0,
        rawWeightKg: Number(form.rawWeightKg) || 0,
        vibrationCutKg: vibrationInput,
        pricePerMond: Number(form.pricePerMond) || 0,
        transportCost: Number(form.transportCost) || 0,
      },
      saleWeightKg: saleWeightInput,
      saleKaatKg: Number(form.saleKaatKg) || 0,
      moistureLossKg: Number(form.moistureLossKg) || 0,
      salePricePerMond: Number(form.salePricePerMond) || 0,
    },
    { maundKg, kaatKgPerBag, vibrationKgPer100Monds },
  );

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        customerId: form.customerId,
        buyerId: form.buyerId,
        cropTypeId: form.cropTypeId,
        date: new Date(form.date).toISOString(),
        vehicleNumber: form.vehicleNumber,
        driverName: form.driverName,
        scaleType: form.scaleType,
        weightPerBag: Number(form.weightPerBag) || 0,
        vibrationCutKg: vibrationInput,
        pricePerMond: Number(form.pricePerMond) || 0,
        transportCost: Number(form.transportCost) || 0,
        saleWeightKg: saleWeightInput,
        saleKaatKg: Number(form.saleKaatKg) || 0,
        moistureLossKg: Number(form.moistureLossKg) || 0,
        salePricePerMond: Number(form.salePricePerMond) || 0,
        ...(isFloor
          ? { rawWeightKg: Number(form.rawWeightKg) || 0 }
          : {
              numberOfBags: Number(form.numberOfBags) || 0,
              extraBagWeight: Number(form.extraBagWeight) || 0,
            }),
      };
      if (editing) return api.put(`/direct-sales/${editing.id}`, payload);
      return api.post('/direct-sales', payload);
    },
    onSuccess: () => {
      // A direct sale writes a purchase, a sale and both ledgers at once.
      qc.invalidateQueries({ queryKey: ['direct-sales'] });
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['buyers'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const hasWeightInput =
    Number(form.weightPerBag) > 0 &&
    (isFloor ? Number(form.rawWeightKg) > 0 : form.numberOfBags !== '');
  const canSave = form.customerId && form.buyerId && form.cropTypeId && hasWeightInput;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `${t('directSales.edit')} (#${editing.id})` : t('directSales.add')}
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
          <Field label={t('directSales.customer')}>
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
          <Field label={t('directSales.buyer')}>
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
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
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
          <Field label={t('purchases.date')}>
            <Input type="datetime-local" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label={t('purchases.vehicleNumber')}>
            <Input value={form.vehicleNumber} onChange={(e) => set({ vehicleNumber: e.target.value })} />
          </Field>
          <Field label={t('sales.driverName')}>
            <Input value={form.driverName} onChange={(e) => set({ driverName: e.target.value })} />
          </Field>
        </div>

        {/* Purchase side — the load is weighed once, exactly as on a purchase. */}
        <div className="rounded-md border border-gray-200 bg-gray-50 p-4">
          <SectionTitle>{t('directSales.purchaseSide')}</SectionTitle>

          <Field label={t('purchases.scaleType')} className="mb-4 sm:w-1/2 sm:pr-2">
            <Select
              value={form.scaleType}
              onChange={(e) => set({ scaleType: e.target.value as ScaleType })}
            >
              <option value="PLATFORM">{t('purchases.platformScale')}</option>
              <option value="FLOOR">{t('purchases.floorScale')}</option>
            </Select>
          </Field>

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
                <Input value={num(preview.purchase.numberOfBags, 0)} disabled />
              </Field>
              <Field label={t('purchases.extraBagWeight')}>
                <Input value={num(preview.purchase.extraBagWeight)} disabled />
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

          <div className="mt-4 sm:w-1/2 sm:pr-2">
            <Field
              label={`${t('purchases.vibrationCut')} — ${vibrationKgPer100Monds} kg / 100 ${t('purchases.monds')}`}
            >
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={
                    form.vibrationOverride
                      ? form.vibrationCutKg
                      : String(preview.purchase.vibrationAutoKg)
                  }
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

          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            <Derived label={t('purchases.kaat')} value={`${num(preview.purchase.kaatKg)} kg`} />
            <Derived
              label={t('purchases.vibrationCut')}
              value={`${num(preview.purchase.vibrationCutKg)} kg`}
            />
            <Derived
              label={t('purchases.netWeight')}
              value={`${num(preview.purchase.saafiKg)} kg`}
              highlight
            />
            <Derived label={t('purchases.rawWeight')} value={`${num(preview.purchase.rawWeightKg)} kg`} />
            <Derived
              label={`${t('purchases.monds')} (÷ ${maundKg})`}
              value={num(preview.purchase.weightMonds, 4)}
            />
          </div>
        </div>

        {/* Sale side — the gross weight chains from the purchase net unless the
            buyer re-weighed and the user typed their own figure. */}
        <div className="rounded-md border border-gray-200 bg-gray-50 p-4">
          <SectionTitle>{t('directSales.saleSide')}</SectionTitle>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('directSales.saleGrossWeight')}>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.saleWeightOverride ? form.saleWeightKg : String(preview.saleWeightKg)}
                  onChange={(e) => set({ saleWeightKg: e.target.value, saleWeightOverride: true })}
                />
                {form.saleWeightOverride && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => set({ saleWeightKg: '', saleWeightOverride: false })}
                  >
                    {t('purchases.vibrationAuto')}
                  </Button>
                )}
              </div>
            </Field>
            <Field label={t('sales.kaat')}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.saleKaatKg}
                onChange={(e) => set({ saleKaatKg: e.target.value })}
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
            <Derived label={t('sales.netWeight')} value={`${num(preview.sale.netWeightKg)} kg`} highlight />
            <Derived
              label={`${t('sales.netWeightMonds')} (÷ ${maundKg})`}
              value={num(preview.sale.netWeightMonds, 4)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('directSales.purchasePrice')}>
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
          <Field label={t('directSales.salePrice')}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.salePricePerMond}
              onChange={(e) => set({ salePricePerMond: e.target.value })}
            />
          </Field>
        </div>

        <div className="space-y-1 rounded-md bg-brand-50 px-4 py-3">
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>{t('directSales.payCustomer')}</span>
            <span>{money(preview.purchase.netBill)}</span>
          </div>
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>{t('directSales.buyerOwes')}</span>
            <span>{money(preview.sale.netAmount)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-brand-200 pt-1">
            <span className="font-medium text-gray-700">{t('directSales.margin')}</span>
            <span
              className={`text-xl font-bold ${preview.margin < 0 ? 'text-red-600' : 'text-brand-700'}`}
            >
              {money(preview.margin)}
            </span>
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

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">{children}</div>;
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
