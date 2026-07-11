import { ChatInputCommandInteraction, Role } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";

export async function handleStaffRoleSet(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const role = interaction.options.getRole("role", true) as Role;

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketDefaultStaffRoleId: role.id },
  });

  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(
        `✅ Default staff role set to ${role}. New categories will suggest this role.`
      ),
    ],
    ephemeral: true,
  });
}
