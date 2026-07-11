import {
  ChatInputCommandInteraction,
  TextChannel,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Guild,
} from "discord.js";
import { vacEmbed, resolveMemberLevel, meetsLevel } from "@vac-safe/core";
import { BotContext } from "../../types";
import { sendTicketLog } from "../../lib/ticketLog";
import { generateTranscript } from "../../lib/transcript";

export const DELETE_ALL_CONFIRM_ID = "vac_ticket_deleteall_confirm";
export const DELETE_ALL_CANCEL_ID = "vac_ticket_deleteall_cancel";

/**
 * Best-effort DM of the transcript to the ticket creator. Users who have
 * DMs closed or have left the server just won't get one — this never
 * blocks or fails the deletion itself.
 */
export async function dmTranscriptToCreator(guild: Guild, creatorId: string, channel: TextChannel) {
  try {
    const transcript = await generateTranscript(channel);
    const user = await guild.client.users.fetch(creatorId).catch(() => null);
    if (!user) return;
    await user.send({
      embeds: [
        vacEmbed().setDescription(
          `Your ticket **#${channel.name}** in **${guild.name}** was closed and deleted. Here's your transcript:`
        ),
      ],
      files: [transcript],
    });
  } catch {
    // DMs closed, user left, etc. — silently skip.
  }
}

// /ticket delete — deletes the current ticket's channel + DB record
export async function handleDelete(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  if (!ticket) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription("⚠️ This channel isn't a tracked ticket.")],
      ephemeral: true,
    });
    return;
  }

  await interaction.reply({
    embeds: [vacEmbed().setDescription("🗑️ Deleting this ticket in 3 seconds... (transcript will be DM'd to the opener)")],
  });

  const channel = interaction.channel as TextChannel;
  await dmTranscriptToCreator(interaction.guild, ticket.creatorId, channel);

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_DELETE", {
    channelId: interaction.channelId,
    actorId: interaction.user.id,
    targetId: ticket.creatorId,
  });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_DELETE",
      actorId: interaction.user.id,
      channelId: interaction.channelId,
      metadata: { ticketId: ticket.id },
    },
  });

  await ctx.prisma.ticket.delete({ where: { id: ticket.id } });

  setTimeout(() => {
    channel?.delete().catch(() => {});
  }, 3000);
}

// /ticket delete-all — destructive, requires confirmation button
export async function handleDeleteAllPrompt(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const openCount = await ctx.prisma.ticket.count({ where: { guildId: interaction.guild.id } });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(DELETE_ALL_CONFIRM_ID)
      .setLabel(`Delete all ${openCount} ticket(s)`)
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(DELETE_ALL_CANCEL_ID).setLabel("Cancel").setStyle(ButtonStyle.Secondary)
  );

  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(
        `⚠️ This will permanently delete **all ${openCount} ticket channel(s)** in this server, DMing each opener their transcript first. This cannot be undone.`
      ),
    ],
    components: [row],
    ephemeral: true,
  });
}

export async function handleDeleteAllConfirm(interaction: any, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  if (!meetsLevel(level, "ADMIN")) {
    await interaction.update({ content: "Only admins can confirm this.", embeds: [], components: [] });
    return;
  }

  await interaction.update({
    embeds: [vacEmbed().setDescription("🗑️ Deleting all tickets and DMing transcripts...")],
    components: [],
  });

  const tickets = await ctx.prisma.ticket.findMany({ where: { guildId: interaction.guild.id } });

  for (const ticket of tickets) {
    const channel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
    if (channel) {
      await dmTranscriptToCreator(interaction.guild, ticket.creatorId, channel as TextChannel);
      await channel.delete().catch(() => {});
    }
  }

  await ctx.prisma.ticket.deleteMany({ where: { guildId: interaction.guild.id } });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_DELETE_ALL",
      actorId: interaction.user.id,
      metadata: { count: tickets.length },
    },
  });

  await interaction.followUp({
    embeds: [vacEmbed().setDescription(`✅ Deleted ${tickets.length} ticket(s).`)],
    ephemeral: true,
  });
}

export async function handleDeleteAllCancel(interaction: any) {
  await interaction.update({
    embeds: [vacEmbed().setDescription("Cancelled — no tickets were deleted.")],
    components: [],
  });
}
