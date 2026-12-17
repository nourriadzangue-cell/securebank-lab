type Transfer = {
  sourceAccountId: string;
  destinationAccountNumber: string;
  amount: number;
  description?: string;
};
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

async function slot(userId: string, transfer: Transfer) {
  const payload = JSON.stringify([
    userId, transfer.sourceAccountId, transfer.destinationAccountNumber.trim().toUpperCase(),
    transfer.amount, transfer.description?.trim() || undefined,
  ]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return 'securebank:transfer:' + Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,'0')).join('');
}

export async function acquireTransferKey(storage: Storage, userId: string, transfer: Transfer) {
  const name = await slot(userId, transfer);
  const existing = storage.getItem(name);
  if (existing) return existing;
  const key = crypto.randomUUID();
  storage.setItem(name, key);
  return key;
}

export async function settleTransfer(storage: Storage, userId: string, transfer: Transfer, key: string) {
  const name = await slot(userId, transfer);
  if (storage.getItem(name) === key) storage.removeItem(name);
}
