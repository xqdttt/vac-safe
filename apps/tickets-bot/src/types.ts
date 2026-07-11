import {
  ChatInputCommandInteraction,
  ButtonInteraction,
  StringSelectMenuInteraction,
  UserSelectMenuInteraction,
  ModalSubmitInteraction,
  SlashCommandBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";
import { PrismaClient } from "@vac-safe/core";

export interface BotContext {
  prisma: PrismaClient;
  botOwnerIds: string[];
}

export interface SlashCommand {
  data: SlashCommandBuilder | SlashCommandSubcommandsOnlyBuilder | Omit<SlashCommandBuilder, "addSubcommand" | "addSubcommandGroup">;
  execute(interaction: ChatInputCommandInteraction, ctx: BotContext): Promise<void>;
}

export const TICKET_VARS = ["{user}", "{staff_role}", "{category}", "{ticket_name}"] as const;

export type ButtonHandler = (interaction: ButtonInteraction, ctx: BotContext) => Promise<void>;
export type StringSelectHandler = (
  interaction: StringSelectMenuInteraction,
  ctx: BotContext
) => Promise<void>;
export type UserSelectHandler = (
  interaction: UserSelectMenuInteraction,
  ctx: BotContext
) => Promise<void>;
export type ModalHandler = (interaction: ModalSubmitInteraction, ctx: BotContext) => Promise<void>;
