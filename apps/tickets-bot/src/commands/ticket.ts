import {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  TextChannel,
  ChatInputCommandInteraction,
} from "discord.js";
import { ensureGuild, vacEmbed } from "@vac-safe/core";
import { BotContext, SlashCommand } from "../types";
import { guardAdmin } from "../lib/guard";
import { buildTicketPanel } from "../lib/panel";

const data = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("Manage the VAC Safe ticket system")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sc) =>
    sc
      .setName("setup")
      .setDescription("Post the ticket panel in a channel")
      .addChannelOption((o) =>
        o
          .setName("channel")
          .setDescription("Channel to post the panel in")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true)
      )
  )
  .addSubcommand((sc) => sc.setName("settings").setDescription("View current ticket settings"))
  .addSubcommand((sc) => sc.setName("close").setDescription("Close the current ticket"))
  .addSubcommand((sc) =>
    sc.setName("transcript").setDescription("Generate a transcript of the current ticket")
  )
  .addSubcommand((sc) => sc.setName("delete").setDescription("Delete the current ticket channel"))
  .addSubcommand((sc) =>
    sc.setName("delete-all").setDescription("Delete ALL tickets in this server (asks for confirmation)")
  )
  .addSubcommand((sc) =>
    sc.setName("ty").setDescription("Give the ticket opener the customer role and thank them")
  )
  .addSubcommandGroup((g) =>
    g
      .setName("customer-role")
      .setDescription("Configure the customer role")
      .addSubcommand((sc) =>
        sc
          .setName("set")
          .setDescription("Set the role granted by /ticket ty")
          .addRoleOption((o) => o.setName("role").setDescription("Customer role").setRequired(true))
      )
  )
  .addSubcommandGroup((g) =>
    g
      .setName("panel")
      .setDescription("Configure the ticket panel")
      .addSubcommand((sc) =>
        sc
          .setName("set")
          .setDescription("Customize the ticket panel appearance")
          .addStringOption((o) => o.setName("title").setDescription("Panel title"))
          .addStringOption((o) => o.setName("description").setDescription("Panel description"))
          .addStringOption((o) => o.setName("image_url").setDescription("Panel image URL"))
          .addStringOption((o) =>
            o.setName("color").setDescription("Hex color, e.g. #7C3AED")
          )
      )
      .addSubcommand((sc) =>
        sc.setName("refresh").setDescription("Refresh the posted panel's dropdown options")
      )
  )
  .addSubcommandGroup((g) =>
    g
      .setName("category")
      .setDescription("Manage ticket categories")
      .addSubcommand((sc) =>
        sc
          .setName("add")
          .setDescription("Add a ticket category")
          .addStringOption((o) => o.setName("name").setDescription("Category name").setRequired(true))
          .addRoleOption((o) =>
            o.setName("staff_role").setDescription("Role that handles this category").setRequired(true)
          )
          .addChannelOption((o) =>
            o
              .setName("discord_category")
              .setDescription("Discord channel category tickets are created under")
              .addChannelTypes(ChannelType.GuildCategory)
              .setRequired(true)
          )
          .addStringOption((o) => o.setName("emoji").setDescription("Emoji shown in dropdown"))
          .addStringOption((o) => o.setName("description").setDescription("Shown in dropdown"))
          .addStringOption((o) => o.setName("image_url").setDescription("Image shown in ticket"))
      )
      .addSubcommand((sc) =>
        sc
          .setName("edit")
          .setDescription("Edit a ticket category")
          .addStringOption((o) =>
            o.setName("name").setDescription("Existing category name").setRequired(true)
          )
          .addStringOption((o) => o.setName("new_name").setDescription("New name"))
          .addRoleOption((o) => o.setName("staff_role").setDescription("New staff role"))
          .addChannelOption((o) =>
            o
              .setName("discord_category")
              .setDescription("New Discord category")
              .addChannelTypes(ChannelType.GuildCategory)
          )
          .addStringOption((o) => o.setName("emoji").setDescription("New emoji"))
          .addStringOption((o) => o.setName("description").setDescription("New description"))
          .addStringOption((o) => o.setName("image_url").setDescription("New image URL"))
      )
      .addSubcommand((sc) =>
        sc
          .setName("remove")
          .setDescription("Remove a ticket category")
          .addStringOption((o) => o.setName("name").setDescription("Category name").setRequired(true))
      )
      .addSubcommand((sc) => sc.setName("list").setDescription("List all ticket categories"))
  )
  .addSubcommandGroup((g) =>
    g
      .setName("staff")
      .setDescription("Manage staff roles")
      .addSubcommand((sc) =>
        sc
          .setName("role-set")
          .setDescription("Set the default staff role for new categories")
          .addRoleOption((o) => o.setName("role").setDescription("Default staff role").setRequired(true))
      )
  )
  .addSubcommandGroup((g) =>
    g
      .setName("log")
      .setDescription("Configure the ticket log channel")
      .addSubcommand((sc) =>
        sc
          .setName("set")
          .setDescription("Set the channel ticket actions are logged to")
          .addChannelOption((o) =>
            o
              .setName("channel")
              .setDescription("Channel to post ticket logs in")
              .addChannelTypes(ChannelType.GuildText)
              .setRequired(true)
          )
      )
      .addSubcommand((sc) => sc.setName("clear").setDescription("Stop logging tickets to a channel"))
  )
  .addSubcommandGroup((g) =>
    g
      .setName("message")
      .setDescription("Manage ticket messages")
      .addSubcommand((sc) =>
        sc
          .setName("set-created")
          .setDescription("Set the message sent when a ticket is created")
          .addStringOption((o) =>
            o
              .setName("content")
              .setDescription("Supports {user} {staff_role} {category} {ticket_name}")
              .setRequired(true)
          )
      )
      .addSubcommand((sc) =>
        sc
          .setName("set-ty")
          .setDescription("Set the thank-you message sent by /ticket ty")
          .addStringOption((o) =>
            o
              .setName("content")
              .setDescription("Supports {user} {ticket_name}")
              .setRequired(true)
          )
      )
  );

async function execute(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;

  const group = interaction.options.getSubcommandGroup(false);
  const sub = interaction.options.getSubcommand();

  await ensureGuild(ctx.prisma, interaction.guild.id, interaction.guild.name, interaction.guild.ownerId);

  // close/transcript/delete/ty are usable by staff inside a ticket channel;
  // everything else is admin-only.
  const staffLevelCommands = new Set(["close", "transcript", "delete", "ty"]);
  const requiredLevel = staffLevelCommands.has(sub) ? "STAFF" : "ADMIN";

  const allowed = await guardAdmin(interaction, ctx, requiredLevel as any);
  if (!allowed) return;

  if (!group) {
    switch (sub) {
      case "setup":
        await handleSetup(interaction, ctx);
        return;
      case "settings":
        await handleSettings(interaction, ctx);
        return;
      case "close":
        await interaction.reply({
          content: "Use the **Close Ticket** button inside the ticket channel.",
          ephemeral: true,
        });
        return;
      case "transcript":
        await interaction.reply({
          content: "Use the **Transcript** button inside the ticket channel.",
          ephemeral: true,
        });
        return;
      case "delete": {
        const { handleDelete } = await import("./ticket/delete");
        await handleDelete(interaction, ctx);
        return;
      }
      case "delete-all": {
        const { handleDeleteAllPrompt } = await import("./ticket/delete");
        await handleDeleteAllPrompt(interaction, ctx);
        return;
      }
      case "ty": {
        const { handleTy } = await import("./ticket/ty");
        await handleTy(interaction, ctx);
        return;
      }
    }
  }

  if (group === "customer-role" && sub === "set") {
    const { handleCustomerRoleSet } = await import("./ticket/customerRole");
    await handleCustomerRoleSet(interaction, ctx);
    return;
  }

  if (group === "panel") {
    const { handlePanelSet, handlePanelRefresh } = await import("./ticket/panel");
    if (sub === "set") {
      await handlePanelSet(interaction, ctx);
      return;
    }
    if (sub === "refresh") {
      await handlePanelRefresh(interaction, ctx);
      return;
    }
  }

  if (group === "category") {
    const { handleCategoryAdd, handleCategoryEdit, handleCategoryRemove, handleCategoryList } =
      await import("./ticket/category");
    if (sub === "add") {
      await handleCategoryAdd(interaction, ctx);
      return;
    }
    if (sub === "edit") {
      await handleCategoryEdit(interaction, ctx);
      return;
    }
    if (sub === "remove") {
      await handleCategoryRemove(interaction, ctx);
      return;
    }
    if (sub === "list") {
      await handleCategoryList(interaction, ctx);
      return;
    }
  }

  if (group === "log") {
    const { handleLogChannelSet, handleLogChannelClear } = await import("./ticket/log");
    if (sub === "set") {
      await handleLogChannelSet(interaction, ctx);
      return;
    }
    if (sub === "clear") {
      await handleLogChannelClear(interaction, ctx);
      return;
    }
  }

  if (group === "staff" && sub === "role-set") {
    const { handleStaffRoleSet } = await import("./ticket/staff");
    await handleStaffRoleSet(interaction, ctx);
    return;
  }

  if (group === "message" && sub === "set-created") {
    const { handleMessageSetCreated } = await import("./ticket/message");
    await handleMessageSetCreated(interaction, ctx);
    return;
  }

  if (group === "message" && sub === "set-ty") {
    const { handleMessageSetTy } = await import("./ticket/message");
    await handleMessageSetTy(interaction, ctx);
    return;
  }
}

async function handleSetup(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const channel = interaction.options.getChannel("channel", true) as TextChannel;

  const guildRow = await ctx.prisma.guild.findUniqueOrThrow({ where: { id: interaction.guild.id } });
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

  const message = await channel.send(panel);

  await ctx.prisma.guild.update({
    where: { id: interaction.guild.id },
    data: { ticketPanelChannelId: channel.id, ticketPanelMessageId: message.id },
  });

  await interaction.reply({
    embeds: [vacEmbed().setDescription(`✅ Ticket panel posted in ${channel}.`)],
    ephemeral: true,
  });
}

async function handleSettings(interaction: ChatInputCommandInteraction, ctx: BotContext) {
  if (!interaction.inCachedGuild()) return;
  const guildRow = await ctx.prisma.guild.findUniqueOrThrow({ where: { id: interaction.guild.id } });
  const categoryCount = await ctx.prisma.ticketCategory.count({
    where: { guildId: interaction.guild.id },
  });
  const openCount = await ctx.prisma.ticket.count({
    where: { guildId: interaction.guild.id, status: { in: ["OPEN", "CLAIMED"] } },
  });

  const embed = vacEmbed()
    .setTitle("Ticket Settings")
    .addFields(
      { name: "Enabled", value: guildRow.ticketsEnabled ? "Yes" : "No", inline: true },
      { name: "Categories", value: String(categoryCount), inline: true },
      { name: "Open tickets", value: String(openCount), inline: true },
      {
        name: "Panel location",
        value: guildRow.ticketPanelChannelId ? `<#${guildRow.ticketPanelChannelId}>` : "Not set — run `/ticket setup`",
      },
      {
        name: "Default staff role",
        value: guildRow.ticketDefaultStaffRoleId ? `<@&${guildRow.ticketDefaultStaffRoleId}>` : "Not set",
      },
      {
        name: "Customer role",
        value: guildRow.ticketCustomerRoleId ? `<@&${guildRow.ticketCustomerRoleId}>` : "Not set — run `/ticket customer-role set`",
      },
      {
        name: "Log channel",
        value: guildRow.ticketLogChannelId ? `<#${guildRow.ticketLogChannelId}>` : "Not set — run `/ticket log set`",
      }
    );

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

export const ticketCommand: SlashCommand = { data: data as any, execute };
