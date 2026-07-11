import { TextChannel, AttachmentBuilder } from "discord.js";

/**
 * Fetches up to 500 most recent messages in a ticket channel and renders a
 * simple plain-text transcript, one line per message.
 */
export async function generateTranscript(channel: TextChannel): Promise<AttachmentBuilder> {
  const collected = [];
  let lastId: string | undefined;

  while (collected.length < 500) {
    const batch = await channel.messages.fetch({ limit: 100, before: lastId });
    if (batch.size === 0) break;
    collected.push(...batch.values());
    lastId = batch.last()?.id;
    if (batch.size < 100) break;
  }

  collected.reverse();

  const lines = collected.map((m) => {
    const time = new Date(m.createdTimestamp).toISOString().replace("T", " ").slice(0, 19);
    const text = m.content || "(no text content)";
    const attachments = m.attachments.map((a) => `[attachment] ${a.name}: ${a.url}`).join("\n");
    return `[${time}] ${m.author.tag}: ${text}${attachments ? "\n" + attachments : ""}`;
  });

  const header = `Transcript - #${channel.name}\nGenerated ${new Date().toISOString()}\n(c) VAC Safe Community\n${"=".repeat(50)}\n\n`;
  const body = header + lines.join("\n");

  return new AttachmentBuilder(Buffer.from(body, "utf-8"), {
    name: `transcript-${channel.name}.txt`,
  });
}
