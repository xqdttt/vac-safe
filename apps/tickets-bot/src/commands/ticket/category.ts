import { ChatInputCommandInteraction, Role, CategoryChannel } from "discord.js";
import { vacEmbed } from "@vac-safe/core";
import { BotContext } from "../../types";
import { refreshPostedPanel } from "./panel";

export async function handleCategoryAdd(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const name = interaction.options.getString("name", true);
  const staffRole = interaction.options.getRole("staff_role", true) as Role;
  const discordCategory = interaction.options.getChannel("discord_category", true) as CategoryChannel;
  const emoji = interaction.options.getString("emoji");
  const description = interaction.options.getString("description");
  const imageUrl = interaction.options.getString("image_url");

  const existing = await ctx.prisma.ticketCategory.findUnique({
    where: { guildId_name: { guildId: interaction.guild.id, name } },
  });

  if (existing) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription(`⚠️ A category named **${name}** already exists.`)],
      ephemeral: true,
    });
    return;
  }

  await ctx.prisma.ticketCategory.create({
    data: {
      guildId: interaction.guild.id,
      name,
      staffRoleId: staffRole.id,
      discordCategoryId: discordCategory.id,
      emoji: emoji ?? undefined,
      description: description ?? undefined,
      imageUrl: imageUrl ?? undefined,
    },
  });

  await refreshPostedPanel(interaction, ctx);

  await interaction.reply({
    embeds: [
      vacEmbed().setDescription(
        `✅ Category **${name}** added. It now appears in the dropdown — no restart needed.`
      ),
    ],
    ephemeral: true,
  });
}

export async function handleCategoryEdit(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const name = interaction.options.getString("name", true);
  const newName = interaction.options.getString("new_name");
  const staffRole = interaction.options.getRole("staff_role") as Role | null;
  const discordCategory = interaction.options.getChannel("discord_category") as CategoryChannel | null;
  const emoji = interaction.options.getString("emoji");
  const description = interaction.options.getString("description");
  const imageUrl = interaction.options.getString("image_url");

  const existing = await ctx.prisma.ticketCategory.findUnique({
    where: { guildId_name: { guildId: interaction.guild.id, name } },
  });

  if (!existing) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription(`⚠️ No category named **${name}** found.`)],
      ephemeral: true,
    });
    return;
  }

  await ctx.prisma.ticketCategory.update({
    where: { id: existing.id },
    data: {
      ...(newName && { name: newName }),
      ...(staffRole && { staffRoleId: staffRole.id }),
      ...(discordCategory && { discordCategoryId: discordCategory.id }),
      ...(emoji !== null && { emoji: emoji ?? undefined }),
      ...(description !== null && { description: description ?? undefined }),
      ...(imageUrl !== null && { imageUrl: imageUrl ?? undefined }),
    },
  });

  await refreshPostedPanel(interaction, ctx);

  await interaction.reply({
    embeds: [vacEmbed().setDescription(`✅ Category **${name}** updated.`)],
    ephemeral: true,
  });
}

export async function handleCategoryRemove(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const name = interaction.options.getString("name", true);

  const existing = await ctx.prisma.ticketCategory.findUnique({
    where: { guildId_name: { guildId: interaction.guild.id, name } },
  });

  if (!existing) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription(`⚠️ No category named **${name}** found.`)],
      ephemeral: true,
    });
    return;
  }

  await ctx.prisma.ticketCategory.delete({ where: { id: existing.id } });
  await refreshPostedPanel(interaction, ctx);

  await interaction.reply({
    embeds: [vacEmbed().setDescription(`✅ Category **${name}** removed from the dropdown.`)],
    ephemeral: true,
  });
}

export async function handleCategoryList(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const categories = await ctx.prisma.ticketCategory.findMany({
    where: { guildId: interaction.guild.id },
    orderBy: { position: "asc" },
  });

  if (categories.length === 0) {
    await interaction.reply({
      embeds: [vacEmbed().setDescription("No ticket categories configured yet. Use `/ticket category add`.")],
      ephemeral: true,
    });
    return;
  }

  const embed = vacEmbed()
    .setTitle("Ticket Categories")
    .setDescription(
      categories
        .map(
          (c) =>
            `${c.emoji ?? "•"} **${c.name}** — staff: <@&${c.staffRoleId}> — category: <#${c.discordCategoryId}>`
        )
        .join("\n")
    );

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
