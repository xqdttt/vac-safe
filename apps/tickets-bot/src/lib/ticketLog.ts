import { Guild, TextChannel } from "discord.js";
import { PrismaClient, vacEmbed } from "@vac-safe/core";

export type TicketLogEvent =
  | "TICKET_CREATE"
  | "TICKET_CLAIM"
  | "TICKET_CLOSE"
  | "TICKET_REOPEN"
  | "TICKET_USER_ADD"
  | "TICKET_USER_REMOVE"
  | "TICKET_DELETE"
  | "TICKET_THANKYOU";

const EVENT_META: Record<TicketLogEvent, { title: string; emoji: string }> = {
  TICKET_CREATE: { title: "Ticket Created", emoji: "🎫" },
  TICKET_CLAIM: { title: "Ticket Claimed", emoji: "🙋" },
  TICKET_CLOSE: { title: "Ticket Closed", emoji: "🔒" },
  TICKET_REOPEN: { title: "Ticket Reopened", emoji: "🔓" },
  TICKET_USER_ADD: { title: "User Added to Ticket", emoji: "➕" },
  TICKET_USER_REMOVE: { title: "User Removed from Ticket", emoji: "➖" },
  TICKET_DELETE: { title: "Ticket Deleted", emoji: "🗑️" },
  TICKET_THANKYOU: { title: "Thank You Sent", emoji: "💜" },
};

export interface TicketLogFields {
  channelId: string;
  actorId: string;
  targetId?: string;
  extra?: { name: string; value: string; inline?: boolean }[];
}

/**
 * Best-effort: if no log channel is configured, or the bot can't post to
 * it (deleted channel, missing perms), this silently no-ops rather than
 * breaking the ticket action itself. The DB `Log` row is the source of
 * truth regardless of whether this channel post succeeds.
 */
export async function sendTicketLog(
  prisma: PrismaClient,
  guild: Guild,
  event: TicketLogEvent,
  fields: TicketLogFields
) {
  const guildRow = await prisma.guild.findUnique({ where: { id: guild.id } });
  if (!guildRow?.ticketLogChannelId) return;

  const channel = await guild.channels.fetch(guildRow.ticketLogChannelId).catch(() => null);
  if (!channel || !(channel instanceof TextChannel)) return;

  const meta = EVENT_META[event];
  const embed = vacEmbed({ colorPrimary: guildRow.colorPrimary, footerText: guildRow.footerText })
    .setTitle(`${meta.emoji} ${meta.title}`)
    .addFields(
      { name: "Channel", value: `<#${fields.channelId}>`, inline: true },
      { name: "Actor", value: `<@${fields.actorId}>`, inline: true },
      ...(fields.targetId ? [{ name: "Target", value: `<@${fields.targetId}>`, inline: true }] : []),
      ...(fields.extra ?? [])
    )
    .setTimestamp(new Date());

  await channel.send({ embeds: [embed] }).catch(() => {});
}
