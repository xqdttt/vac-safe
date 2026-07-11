import "dotenv/config";
import { REST, Routes } from "discord.js";
import { requireEnv, logger } from "@vac-safe/core";
import { ticketCommand } from "./commands/ticket";

async function main() {
  const token = requireEnv("DISCORD_TOKEN");
  const clientId = requireEnv("DISCORD_CLIENT_ID");
  const guildId = process.env.DISCORD_DEV_GUILD_ID; // optional: instant sync for one test server

  const rest = new REST({ version: "10" }).setToken(token);
  const body = [ticketCommand.data.toJSON()];

  const route = guildId
    ? Routes.applicationGuildCommands(clientId, guildId)
    : Routes.applicationCommands(clientId);

  await rest.put(route, { body });
  logger.info(
    `Registered ${body.length} command(s) ${guildId ? `to guild ${guildId}` : "globally (may take up to 1hr to propagate)"}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
