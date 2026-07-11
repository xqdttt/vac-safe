import { ChatInputCommandInteraction, TextChannel } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";
import { buildTicketPanel } from "../../lib/panel";

export async function handlePanelSet(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const title = interaction.options.getString("title");
  const description = interaction.options.getString("description");
  const imageUrl = interaction.options.getString("image_url");
  const color = interaction.options.getString("color");

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: {
      ...(title !== null && { ticketPanelTitle: title }),
      ...(description !== null && { ticketPanelDescription: description }),
      ...(imageUrl !== null && { ticketPanelImageUrl: imageUrl }),
      ...(color !== null && { ticketPanelColor: color }),
    },
  });

  await refreshPostedPanel(interaction, ctx);

  await interaction.reply({
    embeds: [vacEmbed().setDescription("✅ Panel updated. Run `/ticket setup` if it hasn't been posted yet.")],
    ephemeral: true,
  });
}

export async function handlePanelRefresh(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  const updated = await refreshPostedPanel(interaction, ctx);
  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(
        updated
          ? "✅ Panel dropdown refreshed with current categories."
          : "⚠️ No panel has been posted yet. Run `/ticket setup` first."
      ),
    ],
    ephemeral: true,
  });
}

export async function refreshPostedPanel(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return false;

  const guildRow = await ctx.prisma.guild.findUniqueOrThrow({ where: { id: interaction.guild.id } });
  if (!guildRow.ticketPanelChannelId || !guildRow.ticketPanelMessageId) return false;

  const channel = await interaction.guild.channels
    .fetch(guildRow.ticketPanelChannelId)
    .catch(() => null);
  if (!channel || !(channel instanceof TextChannel)) return false;

  const message = await channel.messages.fetch(guildRow.ticketPanelMessageId).catch(() => null);
  if (!message) return false;

  const categories = await ctx.prisma.ticketCategory.findMany({
    where: { guildId: interaction.guild.id },
    orderBy: { position: "asc" },
  });

  const panel = buildTicketPanel(guildRow, categories, {
    title: guildRow.ticketPanelTitle,
    description: guildRow.ticketPanelDescription,
    imageUrl: guildRow.ticketPanelImageUrl,
    color: guildRow.ticketPanelColor,
  });

  await message.edit(panel);
  return true;
}
