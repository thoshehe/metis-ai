import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma } from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import { config } from '../../config/env.js';

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

const client =
  globalThis.prisma ||
  new PrismaClient({
    log: config.isDevelopment ? ['query', 'error', 'warn'] : ['error'],
  });

if (config.isDevelopment) {
  globalThis.prisma = client;
}

// Existing domain services share the caller's transaction during proposal execution.
const transactionScope = new AsyncLocalStorage<Prisma.TransactionClient>();
export function withProposalTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return client.$transaction(tx => transactionScope.run(tx, () => work(tx)), { timeout: 60000 });
}

export const prisma = new Proxy(client, {
  get(target, key, receiver) {
    const tx = transactionScope.getStore();
    if (!tx) return Reflect.get(target, key, receiver);
    // Domain methods which already group their writes join the outer transaction.
    if (key === '$transaction') {
      return (work: ((db: Prisma.TransactionClient) => Promise<unknown>) | Promise<unknown>[]) =>
        typeof work === 'function' ? work(tx) : Promise.all(work);
    }
    return Reflect.get(tx, key);
  },
});
