import { ChannelType, ChatInputCommandInteraction, TextChannel } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";

export async function handleLogChannelSet(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const channel = interaction.options.getChannel("channel", true) as TextChannel;

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketLogChannelId: channel.id },
  });

  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(
        `✅ Ticket log channel set to ${channel}. Every create/claim/close/reopen/add/remove will be posted there.`
      ),
    ],
    ephemeral: true,
  });
}

export async function handleLogChannelClear(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketLogChannelId: null },
  });

  await interaction.reply({
    embeds: [vacEmbed().setDescription("✅ Ticket log channel cleared. Logging to a channel is now off.")],
    ephemeral: true,
  });
}
