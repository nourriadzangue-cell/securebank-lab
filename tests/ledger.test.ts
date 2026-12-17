import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

const migrations = [
  '20261215000000_init', '20261215010000_shared_rate_limit',
  '20261216000000_financial_invariants','20261216010000_reconciliation_and_auth',
];
let db: PGlite;
beforeEach(async()=>{
  db=new PGlite();
  for(const dir of migrations){
    await db.exec(readFileSync(`prisma/migrations/${dir}/migration.sql`,'utf8'));
  }
  await db.exec(`
    INSERT INTO "User" ("id","firstName","lastName","email","passwordHash")
      VALUES ('one','A','Demo','one@example.invalid','not-used'),('two','B','Demo','two@example.invalid','not-used');
    INSERT INTO "Account" ("id","accountNumber","ownerId","balance")
      VALUES ('src','SRC','one',100),('dst','DST','two',0);
  `);
}, 30000);
afterEach(async()=>{if(db)await db.close()});

const transfer=`
  INSERT INTO "Transaction" ("id","reference","sourceAccountId","destinationAccountId","initiatedById","amount","currency","status","idempotencyKey","requestHash","completedAt")
  VALUES ('t','REF','src','dst','one',10,'XAF','COMPLETED','intent','test',CURRENT_TIMESTAMP)
`;
const balances = `UPDATE "Account" SET balance=CASE WHEN id='src' THEN 90 ELSE 10 END WHERE id IN ('src','dst')`;
const debit=`INSERT INTO "LedgerEntry" ("id","transactionId","accountId","entryType","amount","currency") VALUES ('d','t','src','DEBIT',10,'XAF')`;
const credit=`INSERT INTO "LedgerEntry" ("id","transactionId","accountId","entryType","amount","currency") VALUES ('c','t','dst','CREDIT',10,'XAF')`;
describe('financial database invariants',()=>{
  it('accepts a matching debit and credit committed with a transfer',async()=>{
    await db.transaction(async(tx)=>{
      await tx.exec(transfer+';'+debit+';'+credit+';'+balances);
    });
    const result=await db.query('SELECT "id" FROM "LedgerEntry" ORDER BY "id"');
    expect(result.rows).toEqual([{id:'c'},{id:'d'}]);
  });
  it('rejects missing or mismatched entries at commit',async()=>{
    await expect(db.transaction(async(tx)=>{await tx.exec(transfer+';'+debit)})).rejects.toThrow(/journal/i);
    await expect(db.transaction(async(tx)=>{
      await tx.exec(transfer+';'+debit+';'+credit.replace(",10,'XAF'",",9,'XAF'"));
    })).rejects.toThrow(/journal/i);
    expect((await db.query('SELECT "id" FROM "Transaction"')).rows).toEqual([]);
  });
  it('rejects balance changes without a matching journal entry',async()=>{
    await expect(db.exec(`UPDATE "Account" SET balance=90 WHERE id='src'`)).rejects.toThrow(/journal/i);
  });
  it('preserves the immutable ledger and completed transfer',async()=>{
    await db.transaction(async(tx)=>{await tx.exec(transfer+';'+debit+';'+credit+';'+balances)});
    await expect(db.exec('UPDATE "LedgerEntry" SET "amount" = 8')).rejects.toThrow(/immutable/i);
    await expect(db.exec('DELETE FROM "LedgerEntry"')).rejects.toThrow(/immutable/i);
    await expect(db.exec('DELETE FROM "Transaction"')).rejects.toThrow(/immutable/i);
    await expect(db.exec('TRUNCATE TABLE "LedgerEntry"')).rejects.toThrow(/immutable/i);
  });
});
