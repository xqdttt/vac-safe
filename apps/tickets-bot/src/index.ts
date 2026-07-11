import "dotenv/config";
import { GatewayIntentBits, Partials, Collection } from "discord.js";
import {
  createVacSafeClient,
  createDatabase,
  requireEnv,
  envList,
  logger,
} from "@vac-safe/core";
import { BotContext, SlashCommand } from "./types";
import { ticketCommand } from "./commands/ticket";
import { registerReadyEvent } from "./events/ready";
import { registerInteractionCreateEvent } from "./events/interactionCreate";

async function main() {
  const token = requireEnv("DISCORD_TOKEN");
  const botOwnerIds = envList("BOT_OWNER_IDS");

  const prisma = createDatabase();
  const ctx: BotContext = { prisma, botOwnerIds };

  const client = createVacSafeClient({
    token,
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
    ],
    partials: [Partials.Channel],
  });

  const commands = new Collection<string, SlashCommand>();
  commands.set(ticketCommand.data.name, ticketCommand);

  registerReadyEvent(client);
  registerInteractionCreateEvent(client, commands, ctx);

  process.on("SIGTERM", async () => {
    logger.info("SIGTERM received, shutting down gracefully...");
    await prisma.$disconnect();
    client.destroy();
    process.exit(0);
  });

  await client.login(token);
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
