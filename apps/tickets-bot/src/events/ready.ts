import { ActivityType, Client } from "discord.js";
import { logger } from "@vac-safe/core";

function totalMemberCount(client: Client): number {
  return client.guilds.cache.reduce((sum, g) => sum + (g.memberCount ?? 0), 0);
}

function updatePresence(client: Client) {
  const count = totalMemberCount(client);
  client.user?.setActivity(`${count.toLocaleString()} members`, { type: ActivityType.Watching });
}

export function registerReadyEvent(client: Client) {
  client.once("ready", () => {
    logger.info(`VAC Safe Tickets online as ${client.user?.tag} (${client.guilds.cache.size} guilds)`);
    updatePresence(client);

    // Member counts drift as people join/leave; refresh every 5 minutes.
    setInterval(() => updatePresence(client), 5 * 60 * 1000);
  });

  // Also refresh immediately when membership changes, so it doesn't feel stale.
  client.on("guildMemberAdd", () => updatePresence(client));
  client.on("guildMemberRemove", () => updatePresence(client));
}
