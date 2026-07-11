import { ChatInputCommandInteraction } from "discord.js";
import { resolveMemberLevel, meetsLevel, PermissionLevel, vacEmbed } from "@vac-safe/core";
import { BotContext } from "../types";

/**
 * Returns true if the member is allowed to proceed. Sends an ephemeral
 * denial embed and returns false otherwise. Admin-tier commands (setup,
 * category management, settings) require ADMIN or higher by default.
 */
export async function guardAdmin(
  interaction: ChatInputCommandInteraction,
  ctx: BotContext,
  required: PermissionLevel = "ADMIN"
): Promise<boolean> {
  if (!interaction.inCachedGuild()) {
    await interaction.reply({ content: "This command must be used in a server.", ephemeral: true });
    return false;
  }

  const level = await resolveMemberLevel({
    prisma: ctx.prisma,
    member: interaction.member,
    botOwnerIds: ctx.botOwnerIds,
    module: "tickets",
  });

  if (!meetsLevel(level, required)) {
    await interaction.reply({
      embeds: [
        vacEmbed()
          .setTitle("Missing Permissions")
          .setDescription(`You need **${required}** or higher to use this command.`),
      ],
      ephemeral: true,
    });
    return false;
  }

  return true;
}
