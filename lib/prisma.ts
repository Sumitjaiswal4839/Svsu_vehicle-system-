import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

function resolveDatabaseCaCertificate(): string | undefined {
  const caCertificateBase64 = process.env.DATABASE_CA_CERT_BASE64;
  if (caCertificateBase64) {
    return Buffer.from(caCertificateBase64, "base64").toString("utf8");
  }

  const localCertPath = path.join(process.cwd(), "prod-ca-2021.crt");
  if (fs.existsSync(localCertPath)) {
    return fs.readFileSync(localCertPath, "utf8");
  }

  return undefined;
}

const caCertificate = resolveDatabaseCaCertificate();

const pool = new pg.Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: true,
    ...(caCertificate ? { ca: caCertificate } : {}),
  },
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
