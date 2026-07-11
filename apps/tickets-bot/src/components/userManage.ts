import { PermissionFlagsBits, TextChannel } from "discord.js";
import { UserSelectHandler } from "../types";
import { sendTicketLog } from "../lib/ticketLog";

export const handleAddUserSelect: UserSelectHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const targetUser = interaction.users.first();
  if (!targetUser) return;

  const channel = interaction.channel as TextChannel;
  await channel.permissionOverwrites.edit(targetUser.id, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
  });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_USER_ADD",
      actorId: interaction.user.id,
      targetId: targetUser.id,
      channelId: channel.id,
    },
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_USER_ADD", {
    channelId: channel.id,
    actorId: interaction.user.id,
    targetId: targetUser.id,
  });

  await interaction.update({ content: `✅ Added ${targetUser} to the ticket.`, components: [] });
};

export const handleRemoveUserSelect: UserSelectHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const targetUser = interaction.users.first();
  if (!targetUser) return;

  const channel = interaction.channel as TextChannel;
  await channel.permissionOverwrites.delete(targetUser.id).catch(() => {});

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_USER_REMOVE",
      actorId: interaction.user.id,
      targetId: targetUser.id,
      channelId: channel.id,
    },
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_USER_REMOVE", {
    channelId: channel.id,
    actorId: interaction.user.id,
    targetId: targetUser.id,
  });

  await interaction.update({ content: `✅ Removed ${targetUser} from the ticket.`, components: [] });
};
