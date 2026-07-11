import { Client } from "discord.js";
import { logger, vacEmbed } from "@vac-safe/core";
import { BotContext, SlashCommand } from "../types";
import { handleCategorySelect } from "../components/categorySelect";
import {
  handleClose,
  handleReopen,
  handleTranscript,
  handleAddUserPrompt,
  handleRemoveUserPrompt,
  handleDeleteButton,
} from "../components/ticketButtons";
import { handleAddUserSelect, handleRemoveUserSelect } from "../components/userManage";
import { CATEGORY_SELECT_ID, TICKET_BUTTON_IDS } from "../lib/panel";
import {
  DELETE_ALL_CONFIRM_ID,
  DELETE_ALL_CANCEL_ID,
  handleDeleteAllConfirm,
  handleDeleteAllCancel,
} from "../commands/ticket/delete";

export function registerInteractionCreateEvent(
  client: Client,
  commands: Map<string, SlashCommand>,
  ctx: BotContext
) {
  client.on("interactionCreate", async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        const command = commands.get(interaction.commandName);
        if (!command) return;
        await command.execute(interaction, ctx);
        return;
      }

      if (interaction.isStringSelectMenu() && interaction.customId === CATEGORY_SELECT_ID) {
        await handleCategorySelect(interaction, ctx);
        return;
      }

      if (interaction.isUserSelectMenu()) {
        if (interaction.customId === "vac_ticket_add_user_select") {
          await handleAddUserSelect(interaction, ctx);
          return;
        }
        if (interaction.customId === "vac_ticket_remove_user_select") {
          await handleRemoveUserSelect(interaction, ctx);
          return;
        }
      }

      if (interaction.isButton()) {
        if (interaction.customId === DELETE_ALL_CONFIRM_ID) {
          await handleDeleteAllConfirm(interaction, ctx);
          return;
        }
        if (interaction.customId === DELETE_ALL_CANCEL_ID) {
          await handleDeleteAllCancel(interaction);
          return;
        }

        switch (interaction.customId) {
          case TICKET_BUTTON_IDS.close:
            return void (await handleClose(interaction, ctx));
          case TICKET_BUTTON_IDS.reopen:
            return void (await handleReopen(interaction, ctx));
          case TICKET_BUTTON_IDS.transcript:
            return void (await handleTranscript(interaction, ctx));
          case TICKET_BUTTON_IDS.addUser:
            return void (await handleAddUserPrompt(interaction, ctx));
          case TICKET_BUTTON_IDS.removeUser:
            return void (await handleRemoveUserPrompt(interaction, ctx));
          case TICKET_BUTTON_IDS.deleteTicket:
            return void (await handleDeleteButton(interaction, ctx));
        }
      }
    } catch (err) {
      logger.error("Interaction error:", err);
      const errorPayload = {
        embeds: [vacEmbed().setDescription("❌ Something went wrong handling that. Please try again.")],
        ephemeral: true,
      };
      try {
        if (interaction.isRepliable()) {
          if (interaction.replied || interaction.deferred) {
            await interaction.followUp(errorPayload);
          } else {
            await interaction.reply(errorPayload);
          }
        }
      } catch (nestedErr) {
        logger.error("Failed to send error reply:", nestedErr);
      }
    }
  });
}
