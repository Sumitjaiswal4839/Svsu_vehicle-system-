import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

const pool = new pg.Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 1, // Important for serverless
});

const adapter = new PrismaPg(pool);

export const globalForKeepAlive = globalThis as unknown as { lastDbActivity: number };
if (!globalForKeepAlive.lastDbActivity) {
  globalForKeepAlive.lastDbActivity = Date.now();
}

const basePrisma = new PrismaClient({ adapter });

export const prisma =
  globalForPrisma.prisma ||
  basePrisma.$extends({
    query: {
      async $allOperations({ query, args }) {
        globalForKeepAlive.lastDbActivity = Date.now();
        return query(args);
      },
    },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
