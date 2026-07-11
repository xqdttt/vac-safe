import { Client, ClientOptions, GatewayIntentBits, Partials } from "discord.js";
import http from "node:http";

export interface VacSafeClientOptions {
  token: string;
  intents: GatewayIntentBits[];
  partials?: Partials[];
  /** Port for the Railway health check endpoint. Defaults to process.env.PORT or 3000. */
  healthCheckPort?: number;
}

/**
 * Creates a discord.js client plus a minimal HTTP server that answers
 * Railway's health checks on GET /health with 200 OK, so Railway doesn't
 * think the service is dead just because it has no web routes.
 */
export function createVacSafeClient(opts: VacSafeClientOptions): Client {
  const clientOptions: ClientOptions = {
    intents: opts.intents,
    partials: opts.partials,
  };

  const client = new Client(clientOptions);

  client.on("error", (err) => console.error("[discord.js client error]", err));
  client.on("shardError", (err) => console.error("[discord.js shard error]", err));
  client.on("warn", (msg) => console.warn("[discord.js warn]", msg));

  startHealthCheckServer(opts.healthCheckPort ?? Number(process.env.PORT) ?? 3000, () =>
    client.isReady()
  );

  process.on("unhandledRejection", (reason) => {
    console.error("[unhandledRejection]", reason);
  });

  return client;
}

function startHealthCheckServer(port: number, isReady: () => boolean) {
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      if (isReady()) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok" }));
      } else {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "starting" }));
      }
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(port, () => {
    console.log(`[health] listening on :${port}`);
  });
}
