import { ChatInputCommandInteraction } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";
import { TICKET_VARS } from "../../types";

export async function handleMessageSetCreated(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const content = interaction.options.getString("content", true);

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketCreatedMessage: content },
  });

  await interaction.reply({
    embeds: [
      vacEmbed()
        .setDescription(`✅ Ticket creation message updated.`)
        .addFields({ name: "Preview", value: content.slice(0, 1000) })
        .setFooter({ text: `Available variables: ${TICKET_VARS.join(" ")}` }),
    ],
    ephemeral: true,
  });
}

export async function handleMessageSetTy(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const content = interaction.options.getString("content", true);

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketThankYouMessage: content },
  });

  await interaction.reply({
    embeds: [
      vacEmbed()
        .setDescription(`✅ Thank-you (/ticket ty) message updated.`)
        .addFields({ name: "Preview", value: content.slice(0, 1000) })
        .setFooter({ text: `Available variable: {user}` }),
    ],
    ephemeral: true,
  });
}
