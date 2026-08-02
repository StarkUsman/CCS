// Mirror of server/src/lib/calc.ts — used for live preview only.
// The server always recomputes these values on save.
//
// Invariant for both scale types: Raw = Saafi + Kaat + Vibration, payment is on Saafi.

export function round(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * f) / f;
}

export type ScaleType = 'PLATFORM' | 'FLOOR';

export interface PurchaseInput {
  scaleType: ScaleType;
  weightPerBag: number;
  numberOfBags?: number;
  extraBagWeight?: number;
  rawWeightKg?: number;
  vibrationCutKg?: number | null; // null = use the auto rate, number = user override
  pricePerMond: number;
  transportCost: number;
}

export interface PurchaseComputed {
  numberOfBags: number;
  extraBagWeight: number;
  kaatKg: number;
  saafiBeforeVibrationKg: number;
  vibrationAutoKg: number;
  vibrationCutKg: number;
  saafiKg: number;
  rawWeightKg: number;
  weightMonds: number;
  amount: number;
  netBill: number;
}

function bagCount(fullBags: number, fraction: number): number {
  return fullBags + (fraction >= 0.5 ? 1 : 0);
}

// ---- Sale math (mirror of server) ---------------------------------------
export interface SaleInput {
  weightKg: number;
  kaatKg: number;
  moistureLossKg: number;
  pricePerMond: number;
}

export interface SaleComputed {
  weightMonds: number;
  netWeightKg: number;
  netWeightMonds: number;
  netAmount: number;
}

export function computeSale(input: SaleInput, settings: { maundKg: number }): SaleComputed {
  const { maundKg } = settings;
  const weightKg = input.weightKg || 0;
  const weightMonds = maundKg ? round(weightKg / maundKg, 4) : 0;
  const netWeightKg = round(Math.max(0, weightKg - (input.kaatKg || 0) - (input.moistureLossKg || 0)), 2);
  const netWeightMonds = maundKg ? round(netWeightKg / maundKg, 4) : 0;
  const netAmount = round(netWeightMonds * (input.pricePerMond || 0), 2);
  return { weightMonds, netWeightKg, netWeightMonds, netAmount };
}

export function computePurchase(
  input: PurchaseInput,
  settings: { maundKg: number; kaatKgPerBag: number; vibrationKgPer100Monds: number },
): PurchaseComputed {
  const wpb = input.weightPerBag || 0;
  const { maundKg, kaatKgPerBag, vibrationKgPer100Monds } = settings;

  let numberOfBags = 0;
  let extraBagWeight = 0;
  let saafiBeforeVibrationKg = 0;
  let rawWeightKg = 0;
  let kaatKg = 0;

  if (input.scaleType === 'FLOOR') {
    rawWeightKg = input.rawWeightKg || 0;
    const ratio = wpb > 0 ? rawWeightKg / wpb : 0;
    numberOfBags = Math.floor(ratio);
    const fraction = ratio - numberOfBags;
    extraBagWeight = round(fraction * wpb, 2);
    kaatKg = round(bagCount(numberOfBags, fraction) * kaatKgPerBag, 2);
    saafiBeforeVibrationKg = round(rawWeightKg - kaatKg, 2);
  } else {
    numberOfBags = input.numberOfBags || 0;
    extraBagWeight = input.extraBagWeight || 0;
    const fraction = wpb > 0 ? extraBagWeight / wpb : 0;
    saafiBeforeVibrationKg = round(numberOfBags * wpb + extraBagWeight, 2);
    kaatKg = round(bagCount(numberOfBags, fraction) * kaatKgPerBag, 2);
    rawWeightKg = round(saafiBeforeVibrationKg + kaatKg, 2);
  }

  const baseMonds = maundKg ? saafiBeforeVibrationKg / maundKg : 0;
  const vibrationAutoKg = round((baseMonds * vibrationKgPer100Monds) / 100, 2);
  const vibrationCutKg =
    input.vibrationCutKg != null ? round(Math.max(0, input.vibrationCutKg), 2) : vibrationAutoKg;
  const saafiKg = round(Math.max(0, saafiBeforeVibrationKg - vibrationCutKg), 2);

  const weightMonds = maundKg ? round(saafiKg / maundKg, 4) : 0;
  const amount = round(weightMonds * input.pricePerMond, 2);
  const netBill = round(amount - input.transportCost, 2);

  return {
    numberOfBags,
    extraBagWeight,
    kaatKg,
    saafiBeforeVibrationKg,
    vibrationAutoKg,
    vibrationCutKg,
    saafiKg,
    rawWeightKg,
    weightMonds,
    amount,
    netBill,
  };
}

// ---- Direct sale math (mirror of server) --------------------------------
// A purchase composed with a sale — the crop never enters inventory.
export interface DirectSaleInput {
  purchase: PurchaseInput;
  saleWeightKg?: number | null; // null = chain from the purchase net
  saleKaatKg: number;
  moistureLossKg: number;
  salePricePerMond: number;
}

export interface DirectSaleComputed {
  purchase: PurchaseComputed;
  sale: SaleComputed;
  saleWeightKg: number;
  margin: number;
}

export function computeDirectSale(
  input: DirectSaleInput,
  settings: { maundKg: number; kaatKgPerBag: number; vibrationKgPer100Monds: number },
): DirectSaleComputed {
  const purchase = computePurchase(input.purchase, settings);
  const saleWeightKg =
    input.saleWeightKg != null ? round(Math.max(0, input.saleWeightKg), 2) : purchase.saafiKg;
  const sale = computeSale(
    {
      weightKg: saleWeightKg,
      kaatKg: input.saleKaatKg,
      moistureLossKg: input.moistureLossKg,
      pricePerMond: input.salePricePerMond,
    },
    settings,
  );
  return { purchase, sale, saleWeightKg, margin: round(sale.netAmount - purchase.netBill, 2) };
}
