import { PrismaClient } from "@prisma/client";

// A single PrismaClient instance shared across a bot process.
// Prisma's connection pool already handles reconnect/backoff, so we just
// make sure we never accidentally spin up more than one client per process
// (important on Railway where processes get recycled/restarted often).

declare global {
  // eslint-disable-next-line no-var
  var __vacSafePrisma: PrismaClient | undefined;
}

export function createDatabase(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Add it to your environment variables (Railway → Variables)."
    );
  }

  if (global.__vacSafePrisma) {
    return global.__vacSafePrisma;
  }

  const prisma = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  global.__vacSafePrisma = prisma;
  return prisma;
}

/**
 * Ensures a Guild row exists before any bot writes guild-scoped data.
 * Safe to call on every interaction; it's a cheap upsert.
 */
export async function ensureGuild(
  prisma: PrismaClient,
  guildId: string,
  name?: string,
  ownerId?: string
) {
  return prisma.guild.upsert({
    where: { id: guildId },
    update: name || ownerId ? { name, ownerId } : {},
    create: { id: guildId, name, ownerId },
  });
}

export type Database = PrismaClient;
