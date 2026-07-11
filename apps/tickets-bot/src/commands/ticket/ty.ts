import { ChatInputCommandInteraction } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";
import { getDefaultThankYouMessage, renderTemplate } from "../../lib/templates";
import { sendTicketLog } from "../../lib/ticketLog";

export async function handleTy(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  if (!ticket) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription("⚠️ This command only works inside a ticket channel.")],
      ephemeral: true,
    });
    return;
  }

  const guildRow = await ctx.prisma.guild.findUniqueOrThrow({ where: { id: interaction.guild.id } });

  if (!guildRow.ticketCustomerRoleId) {
    await interaction.reply({
      embeds: [
        vacEmbed().setDescription(
          "⚠️ No customer role configured. Run `/ticket customer-role set` first."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const member = await interaction.guild.members.fetch(ticket.creatorId).catch(() => null);
  if (!member) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription("⚠️ Couldn't find the ticket creator in this server anymore.")],
      ephemeral: true,
    });
    return;
  }

  await member.roles.add(guildRow.ticketCustomerRoleId).catch(async () => {
    await interaction.reply({
      embeds: [vacEmbed().setDescription("❌ I couldn't assign that role — check my role is above it and I have Manage Roles.")],
      ephemeral: true,
    });
  });

  const template = guildRow.ticketThankYouMessage ?? getDefaultThankYouMessage();
  const content = renderTemplate(template, {
    user: `<@${ticket.creatorId}>`,
    staff_role: "",
    category: "",
    ticket_name: (interaction.channel as any)?.name ?? "",
  });

  await interaction.reply({
    embeds: [vacEmbed().setDescription(content)],
  });

  await sendTicketLog(ctx.prisma, interaction.guild, "TICKET_THANKYOU", {
    channelId: interaction.channelId,
    actorId: interaction.user.id,
    targetId: ticket.creatorId,
  });
}
