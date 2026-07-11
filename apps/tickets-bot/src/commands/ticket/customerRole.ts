import { ChatInputCommandInteraction, Role } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";

export async function handleCustomerRoleSet(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const role = interaction.options.getRole("role", true) as Role;

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketCustomerRoleId: role.id },
  });

  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(`✅ Customer role set to ${role}. \`/ticket ty\` will grant this role.`),
    ],
    ephemeral: true,
  });
}
