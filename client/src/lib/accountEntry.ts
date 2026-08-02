import type { TFunction } from 'i18next';
import type { AccountEntryRow } from '@/types';

// One description for an account ledger row, shared by the on-screen ledger and
// the printed statement so the two never disagree. Linked rows describe
// themselves from their relation (translated); manual ones use the user's note.
export function accountEntryLabel(e: AccountEntryRow, t: TFunction): string {
  if (e.transfer) {
    const label =
      e.type === 'WITHDRAWAL'
        ? t('accounts.transferTo', { name: e.transfer.toAccount.name })
        : t('accounts.transferFrom', { name: e.transfer.fromAccount.name });
    return e.description ? `${label} — ${e.description}` : label;
  }
  if (e.payment) return t('accounts.paymentTo', { name: e.payment.customer.name });
  return e.description || '';
}
