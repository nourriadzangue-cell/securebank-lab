export function parseWholeAmount(value: number): bigint {
  if (!Number.isSafeInteger(value) || value < 1 || value > 1_000_000_000) {
    throw new RangeError('Amount must be a positive whole XAF value within the transfer limit.');
  }
  return BigInt(value);
}

export function formatMoney(amount: number, currency = 'XAF'): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}
