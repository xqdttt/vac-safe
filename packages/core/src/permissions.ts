import { GuildMember } from "discord.js";
import { PrismaClient, PermissionLevel } from "@prisma/client";

// Priority order, highest first. Index = rank (lower is more powerful).
const LEVEL_ORDER: PermissionLevel[] = [
  "BOT_OWNER",
  "SERVER_OWNER",
  "SUPER_ADMIN",
  "ADMIN",
  "CONFIG_CREATOR",
  "STAFF",
  "NONE",
];

function rank(level: PermissionLevel): number {
  return LEVEL_ORDER.indexOf(level);
}

export interface ResolvePermissionOptions {
  prisma: PrismaClient;
  member: GuildMember;
  /** Comma-separated bot owner IDs, e.g. from process.env.BOT_OWNER_IDS */
  botOwnerIds: string[];
  /** Optional: restrict lookup to a specific module (e.g. "tickets"). */
  module?: string;
}

/**
 * Resolves a member's highest applicable permission level for this guild,
 * checking bot owner env var, server ownership, then DB-stored user/role
 * permission rows (module-specific first, then global).
 */
export async function resolveMemberLevel(
  opts: ResolvePermissionOptions
): Promise<PermissionLevel> {
  const { prisma, member, botOwnerIds, module } = opts;

  if (botOwnerIds.includes(member.id)) return "BOT_OWNER";
  if (member.guild.ownerId === member.id) return "SERVER_OWNER";

  const roleIds = member.roles.cache.map((r) => r.id);
  const targetIds = [member.id, ...roleIds];

  const rows = await prisma.permission.findMany({
    where: {
      guildId: member.guild.id,
      targetId: { in: targetIds },
      OR: [{ module: module ?? undefined }, { module: null }],
    },
  });

  if (rows.length === 0) return "NONE";

  // Prefer module-specific rows over global (module: null) rows, then
  // pick the highest-ranked level among what's left.
  const moduleSpecific = rows.filter((r) => r.module === module && module !== undefined);
  const candidates = moduleSpecific.length > 0 ? moduleSpecific : rows;

  return candidates.reduce<PermissionLevel>(
    (best, row) => (rank(row.level) < rank(best) ? row.level : best),
    "NONE"
  );
}

/** Returns true if `level` meets or exceeds `required` in the hierarchy. */
export function meetsLevel(level: PermissionLevel, required: PermissionLevel): boolean {
  return rank(level) <= rank(required);
}

/**
 * Convenience guard for slash command handlers. Throws a PermissionError
 * if the member doesn't meet the required level.
 */
export class PermissionError extends Error {}

export async function requireLevel(
  opts: ResolvePermissionOptions & { required: PermissionLevel }
): Promise<void> {
  const level = await resolveMemberLevel(opts);
  if (!meetsLevel(level, opts.required)) {
    throw new PermissionError(
      `Missing permission: requires ${opts.required}, has ${level}.`
    );
  }
}
