import {
  ChannelType,
  OverwriteResolvable,
  PermissionFlagsBits,
  TextChannel,
} from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { StringSelectHandler } from "../types";
import { getDefaultTicketCreatedMessage, renderTemplate, slugifyUsername } from "../lib/templates";
import { buildTicketControlRows } from "../lib/panel";
import { sendTicketLog } from "../lib/ticketLog";

export const handleCategorySelect: StringSelectHandler = async (interaction, ctx) => {
  if (!interaction.inCachedGuild()) return;
  const categoryId = interaction.values[0];
  if (categoryId === "none") {
    await interaction.reply({ content: "No categories are configured yet.", ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const category = await ctx.prisma.ticketCategory.findUnique({ where: { id: categoryId } });
  if (!category) {
    await interaction.editReply({ content: "That category no longer exists." });
    return;
  }

  // Prevent duplicate open tickets in the same category for this user
  const openExisting = await ctx.prisma.ticket.findFirst({
    where: {
      guildId: interaction.guild.id,
      creatorId: interaction.user.id,
      categoryId: category.id,
      status: { in: ["OPEN", "CLAIMED"] },
    },
  });
  if (openExisting) {
    await interaction.editReply({
      content: `You already have an open ticket: <#${openExisting.channelId}>`,
    });
    return;
  }

  const guildRow = await ctx.prisma.guild.findUniqueOrThrow({ where: { id: interaction.guild.id } });

  const channelName = `ticket-${slugifyUsername(interaction.user.username)}`;

  const overwrites: OverwriteResolvable[] = [
    { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    {
      id: category.staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
      ],
    },
  ];

  const channel = (await interaction.guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: category.discordCategoryId,
    permissionOverwrites: overwrites,
    topic: `Ticket owner: ${interaction.user.id} | Category: ${category.name}`,
  })) as TextChannel;

  const ticket = await ctx.prisma.ticket.create({
    data: {
      guildId: interaction.guild.id,
      categoryId: category.id,
      channelId: channel.id,
      creatorId: interaction.user.id,
      status: "OPEN",
    },
  });

  const template = guildRow.ticketCreatedMessage ?? getDefaultTicketCreatedMessage();
  const content = renderTemplate(template, {
    user: `<@${interaction.user.id}>`,
    staff_role: `<@&${category.staffRoleId}>`,
    category: category.name,
    ticket_name: channelName,
  });

  const embed = vacEmbed({ colorPrimary: guildRow.colorPrimary, footerText: guildRow.footerText })
    .setTitle(category.name)
    .setDescription(content);
  if (category.imageUrl) embed.setImage(category.imageUrl);

  await channel.send({
    content: `<@${interaction.user.id}> <@&${category.staffRoleId}>`,
    embeds: [embed],
    components: buildTicketControlRows("OPEN"),
  });

  await ctx.prisma.log.create({
    data: {
      guildId: interaction.guild.id,
      type: "TICKET_CREATE",
      actorId: interaction.user.id,
      channelId: channel.id,
      metadata: { ticketId: ticket.id, category: category.name },
    },
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_CREATE", {
    channelId: channel.id,
    actorId: interaction.user.id,
    extra: [{ name: "Category", value: category.name, inline: true }],
  });

  await interaction.editReply({ content: `✅ Ticket created: ${channel}` });
};
