import {
  ActionRowBuilder,
  PermissionFlagsBits,
  TextChannel,
  UserSelectMenuBuilder,
} from "discord.js";
import { resolveMemberLevel, meetsLevel, vacEmbed } from "@vac-safe/core";
import { ButtonHandler } from "../types";
import { generateTranscript } from "../lib/transcript";
import { buildTicketControlRows } from "../lib/panel";
import { sendTicketLog } from "../lib/ticketLog";
import { dmTranscriptToCreator } from "../commands/ticket/delete";

async function getTicketForChannel(ctx: any, guildId: string, channelId: string) {
  return ctx.prisma.ticket.findUnique({ where: { channelId } });
}

async function isStaffOrOwner(interaction: any, ctx: any, ticket: any): Promise<boolean> {
  if (interaction.user.id === ticket.creatorId) return true;
  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  return meetsLevel(level, "STAFF");
}

export const handleClose: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const ticket = await getTicketForChannel(ctx, interaction.guild.id, interaction.channelId);
  if (!ticket || ticket.status === "CLOSED") {
    await interaction.reply({ content: "This ticket is already closed.", ephemeral: true });
    return;
  }

  if (!(await isStaffOrOwner(interaction, ctx, ticket))) {
    await interaction.reply({ content: "You don't have permission to close this ticket.", ephemeral: true });
    return;
  }

  await interaction.deferUpdate();

  const channel = interaction.channel as TextChannel;
  const transcript = await generateTranscript(channel);

  await channel.permissionOverwrites.edit(ticket.creatorId, { SendMessages: false }).catch(() => {});

  await ctx.prisma.ticket.update({
    where: { id: ticket.id },
    data: { status: "CLOSED", closedAt: new Date() },
  });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_CLOSE",
      actorId: interaction.user.id,
      channelId: interaction.channelId,
      metadata: { ticketId: ticket.id },
    },
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_CLOSE", {
    channelId: interaction.channelId,
    actorId: interaction.user.id,
    targetId: ticket.creatorId,
  });

  await channel.send({
    embeds: [
      vacEmbed().setDescription(`🔒 Ticket closed by <@${interaction.user.id}>.`),
    ],
    files: [transcript],
    components: buildTicketControlRows("CLOSED"),
  });
};

export const handleReopen: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const ticket = await getTicketForChannel(ctx, interaction.guild.id, interaction.channelId);
  if (!ticket || ticket.status !== "CLOSED") {
    await interaction.reply({ content: "This ticket isn't closed.", ephemeral: true });
    return;
  }

  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  if (!meetsLevel(level, "STAFF")) {
    await interaction.reply({ content: "Only staff can reopen tickets.", ephemeral: true });
    return;
  }

  const channel = interaction.channel as TextChannel;
  await channel.permissionOverwrites.edit(ticket.creatorId, { SendMessages: true }).catch(() => {});

  await ctx.prisma.ticket.update({
    where: { id: ticket.id },
    data: { status: "OPEN", closedAt: null },
  });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_REOPEN",
      actorId: interaction.user.id,
      channelId: interaction.channelId,
      metadata: { ticketId: ticket.id },
    },
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_REOPEN", {
    channelId: interaction.channelId,
    actorId: interaction.user.id,
    targetId: ticket.creatorId,
  });

  await interaction.update({
    embeds: [vacEmbed().setDescription(`🔓 Ticket reopened by <@${interaction.user.id}>.`)],
    components: buildTicketControlRows("OPEN"),
  });
};

export const handleTranscript: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const ticket = await getTicketForChannel(ctx, interaction.guild.id, interaction.channelId);
  if (!ticket) {
    await interaction.reply({ content: "No ticket found for this channel.", ephemeral: true });
    return;
  }
  if (!(await isStaffOrOwner(interaction, ctx, ticket))) {
    await interaction.reply({ content: "You don't have permission to view this transcript.", ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  const transcript = await generateTranscript(interaction.channel as TextChannel);
  await interaction.editReply({ files: [transcript] });
};

export const handleAddUserPrompt: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  if (!meetsLevel(level, "STAFF")) {
    await interaction.reply({ content: "Only staff can add users to a ticket.", ephemeral: true });
    return;
  }

  const select = new UserSelectMenuBuilder()
    .setCustomId("vac_ticket_add_user_select")
    .setPlaceholder("Select a user to add")
    .setMinValues(1)
    .setMaxValues(1);

  await interaction.reply({
    content: "Select a user to add to this ticket:",
    components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(select)],
    ephemeral: true,
  });
};

export const handleRemoveUserPrompt: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  if (!meetsLevel(level, "STAFF")) {
    await interaction.reply({ content: "Only staff can remove users from a ticket.", ephemeral: true });
    return;
  }

  const select = new UserSelectMenuBuilder()
    .setCustomId("vac_ticket_remove_user_select")
    .setPlaceholder("Select a user to remove")
    .setMinValues(1)
    .setMaxValues(1);

  await interaction.reply({
    content: "Select a user to remove from this ticket:",
    components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(select)],
    ephemeral: true,
  });
};

export const handleDeleteButton: ButtonHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const ticket = await getTicketForChannel(ctx, interaction.guild.id, interaction.channelId);
  if (!ticket) {
    await interaction.reply({ content: "No ticket found for this channel.", ephemeral: true });
    return;
  }

  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });
  if (!meetsLevel(level, "STAFF")) {
    await interaction.reply({ content: "Only staff can delete tickets.", ephemeral: true });
    return;
  }

  await interaction.update({
    embeds: [vacEmbed().setDescription("🗑️ Deleting this ticket in 3 seconds... (transcript will be DM'd to the opener)")],
    components: [],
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
};
