import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { Guild as GuildRow, TicketCategory, vacEmbed } from "@vac-safe/core";

export const CATEGORY_SELECT_ID = "vac_ticket_category_select";

export interface PanelConfig {
  title?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  color?: string | null;
  footer?: string | null;
}

export function buildTicketPanel(
  guildRow: Pick<GuildRow, "colorPrimary" | "colorSecondary" | "footerText">,
  categories: TicketCategory[],
  panelConfig: PanelConfig = {}
) {
  const embed = vacEmbed({
    colorPrimary: panelConfig.color ?? guildRow.colorPrimary,
    footerText: panelConfig.footer ?? guildRow.footerText,
  })
    .setTitle(panelConfig.title ?? "Ticket System")
    .setDescription(
      panelConfig.description ?? "Select a category below to open a support ticket."
    );

  if (panelConfig.imageUrl) embed.setImage(panelConfig.imageUrl);

  const select = new StringSelectMenuBuilder()
    .setCustomId(CATEGORY_SELECT_ID)
    .setPlaceholder("Select a category")
    .setMinValues(1)
    .setMaxValues(1);

  if (categories.length === 0) {
    select
      .addOptions(
        new StringSelectMenuOptionBuilder()
          .setLabel("No categories configured")
          .setValue("none")
          .setDescription("Ask an admin to run /ticket category add")
      )
      .setDisabled(true);
  } else {
    for (const cat of categories.slice(0, 25)) {
      const option = new StringSelectMenuOptionBuilder()
        .setLabel(cat.name)
        .setValue(cat.id)
        .setDescription((cat.description ?? "").slice(0, 100) || "No description");
      if (cat.emoji) option.setEmoji(cat.emoji);
      select.addOptions(option);
    }
  }

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);

  return { embeds: [embed], components: [row] };
}

// Ticket control buttons shown inside an open ticket channel
export const TICKET_BUTTON_IDS = {
  close: "vac_ticket_close",
  reopen: "vac_ticket_reopen",
  transcript: "vac_ticket_transcript",
  addUser: "vac_ticket_add_user",
  removeUser: "vac_ticket_remove_user",
  deleteTicket: "vac_ticket_delete",
} as const;

export function buildTicketControlRows(status: "OPEN" | "CLAIMED" | "CLOSED") {
  const primaryRow = new ActionRowBuilder<ButtonBuilder>();

  if (status === "CLOSED") {
    primaryRow.addComponents(
      new ButtonBuilder()
        .setCustomId(TICKET_BUTTON_IDS.reopen)
        .setLabel("Reopen")
        .setStyle(ButtonStyle.Success)
        .setEmoji("🔓"),
      new ButtonBuilder()
        .setCustomId(TICKET_BUTTON_IDS.transcript)
        .setLabel("Transcript")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("📄"),
      new ButtonBuilder()
        .setCustomId(TICKET_BUTTON_IDS.deleteTicket)
        .setLabel("Delete")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("🗑️")
    );
    return [primaryRow];
  }

  primaryRow.addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_IDS.close)
      .setLabel("Close Ticket")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔒"),
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_IDS.transcript)
      .setLabel("Transcript")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("📄"),
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_IDS.deleteTicket)
      .setLabel("Delete")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🗑️")
  );

  const secondaryRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_IDS.addUser)
      .setLabel("Add User")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("➕"),
    new ButtonBuilder()
      .setCustomId(TICKET_BUTTON_IDS.removeUser)
      .setLabel("Remove User")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("➖")
  );

  return [primaryRow, secondaryRow];
}
