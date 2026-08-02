// Single source of truth for purchase math. Mirrored on the client for live
// preview, but the server always recomputes on save.
//
// Invariant for both scale types: Raw = Saafi + Kaat + Vibration, and payment
// is on Saafi.
//   Platform: measures Saafi from bags  -> Raw is derived (Saafi + Kaat)
//   Floor:    measures Raw (entered)     -> Saafi is derived (Raw - Kaat)
// The vibration cut (shrinkage allowance) then comes off Saafi in both modes.

export function round(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * f) / f;
}

export type ScaleType = 'PLATFORM' | 'FLOOR';

export interface PurchaseInput {
  scaleType: ScaleType;
  weightPerBag: number;
  // Platform inputs
  numberOfBags?: number;
  extraBagWeight?: number;
  // Floor input
  rawWeightKg?: number;
  // Vibration cut: null/undefined = use the auto rate, a number = user override
  vibrationCutKg?: number | null;
  // Money
  pricePerMond: number;
  transportCost: number;
}

export interface PurchaseSettings {
  maundKg: number;
  kaatKgPerBag: number;
  vibrationKgPer100Monds: number;
}

export interface PurchaseComputed {
  numberOfBags: number;
  extraBagWeight: number;
  kaatKg: number;
  saafiBeforeVibrationKg: number; // net after kaat, before the vibration cut
  vibrationAutoKg: number; // what the rate suggests (shown when not overridden)
  vibrationCutKg: number; // the cut actually applied
  saafiKg: number; // net payable weight (stored as weightKg)
  rawWeightKg: number;
  weightMonds: number; // saafi monds
  amount: number; // monds * pricePerMond
  netBill: number; // amount - transportCost (final)
}

// ---- Sale math ----------------------------------------------------------
// Selling stock to a buyer. Gross weight is entered; kaat + moisture loss are
// deducted to get the net weight the buyer actually pays for.

export interface SaleInput {
  weightKg: number;
  kaatKg: number;
  moistureLossKg: number;
  pricePerMond: number;
}

export interface SaleComputed {
  weightMonds: number; // gross monds (display)
  netWeightKg: number; // weightKg - kaatKg - moistureLossKg (floored at 0)
  netWeightMonds: number;
  netAmount: number; // netWeightMonds * pricePerMond (buyer owes this)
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

// Number of bags counted for kaat (the partial bag counts as a full bag when
// its fraction of a bag is >= 0.5).
function bagCount(fullBags: number, fraction: number): number {
  return fullBags + (fraction >= 0.5 ? 1 : 0);
}

export function computePurchase(
  input: PurchaseInput,
  settings: PurchaseSettings,
): PurchaseComputed {
  const wpb = input.weightPerBag || 0;
  const { maundKg, kaatKgPerBag, vibrationKgPer100Monds } = settings;

  let numberOfBags = 0;
  let extraBagWeight = 0;
  let saafiBeforeVibrationKg = 0;
  let rawWeightKg = 0;
  let kaatKg = 0;

  if (input.scaleType === 'FLOOR') {
    // Raw is measured; derive bags/kaat, then Saafi = Raw - Kaat.
    rawWeightKg = input.rawWeightKg || 0;
    const ratio = wpb > 0 ? rawWeightKg / wpb : 0;
    numberOfBags = Math.floor(ratio);
    const fraction = ratio - numberOfBags;
    extraBagWeight = round(fraction * wpb, 2);
    kaatKg = round(bagCount(numberOfBags, fraction) * kaatKgPerBag, 2);
    saafiBeforeVibrationKg = round(rawWeightKg - kaatKg, 2);
  } else {
    // PLATFORM: Saafi is measured from bags; Raw = Saafi + Kaat.
    numberOfBags = input.numberOfBags || 0;
    extraBagWeight = input.extraBagWeight || 0;
    const fraction = wpb > 0 ? extraBagWeight / wpb : 0;
    saafiBeforeVibrationKg = round(numberOfBags * wpb + extraBagWeight, 2);
    kaatKg = round(bagCount(numberOfBags, fraction) * kaatKgPerBag, 2);
    rawWeightKg = round(saafiBeforeVibrationKg + kaatKg, 2);
  }

  // Vibration cut: a shrinkage allowance charged per 100 monds of the weight
  // left after kaat (using the post-cut weight would be self-referential).
  // Auto-derived, but the user can override it with any value.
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

// ---- Direct sale math ---------------------------------------------------
// Buying a load from a customer and sending it straight to a buyer — the crop
// never enters inventory. It is literally a purchase composed with a sale, so
// this only chains the two functions above; there is no new arithmetic here.
//
//   Raw - Kaat - Vibration = purchase net (saafi)  -> pay the customer
//   purchase net           -> sale gross (overridable if the buyer re-weighs)
//   sale gross - Kaat - Moisture = sale net        -> bill the buyer

export interface DirectSaleInput {
  purchase: PurchaseInput;
  // null/undefined = chain from the purchase net; a number = the buyer's own weighing
  saleWeightKg?: number | null;
  saleKaatKg: number;
  moistureLossKg: number;
  salePricePerMond: number;
}

export interface DirectSaleComputed {
  purchase: PurchaseComputed;
  sale: SaleComputed;
  saleWeightKg: number; // the gross weight actually used for the sale
  margin: number; // sale.netAmount - purchase.netBill
}

export function computeDirectSale(
  input: DirectSaleInput,
  settings: PurchaseSettings,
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
