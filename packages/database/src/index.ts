/**
 * Database client factory
 * This will be expanded to include Prisma/pg client
 */

interface DatabaseClient {
  connect?: () => Promise<void>;
  disconnect?: () => Promise<void>;
}

export const createDbClient = (): DatabaseClient => {
  // Placeholder implementation
  // Will be replaced with actual Prisma client in Week 2
  return {
    connect: async () => {
      // eslint-disable-next-line no-console
      console.log('Database connecting...');
    },
    disconnect: async () => {
      // eslint-disable-next-line no-console
      console.log('Database disconnecting...');
    },
  };
};

export type { DatabaseClient };
