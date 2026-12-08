import fs from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

/**
 * Local development database without Docker or an admin install.
 *
 * Usage: npm run db:local
 *
 * Starts a real PostgreSQL cluster inside `.pgdata` on port 5432 with the same
 * credentials as docker-compose.yml, so `DATABASE_URL` in `.env` just works.
 * Keep this process running while the app is running.
 */
const databaseDir = path.join(process.cwd(), ".pgdata");
const databaseName = "volta_edu";

const pg = new EmbeddedPostgres({
  databaseDir,
  port: 5432,
  user: "volta",
  password: "volta_dev_password",
  persistent: true,
  authMethod: "password",
  // Windows defaults to WIN1252, which cannot store the emoji used in the app.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (message) => console.log(`[postgres] ${message}`),
  onError: (error) => console.error("[postgres]", error),
});

async function main() {
  const alreadyInitialised = fs.existsSync(path.join(databaseDir, "PG_VERSION"));

  if (!alreadyInitialised) {
    console.log(`Creating PostgreSQL cluster in ${databaseDir} ...`);
    await pg.initialise();
  }

  console.log("Starting PostgreSQL on port 5432 ...");
  await pg.start();

  try {
    await pg.createDatabase(databaseName);
    console.log(`Created database "${databaseName}".`);
  } catch {
    console.log(`Database "${databaseName}" already exists.`);
  }

  console.log("");
  console.log("Local database ready:");
  console.log("  postgresql://volta:volta_dev_password@localhost:5432/volta_edu");
  console.log("");
  console.log("Keep this window open. Press Ctrl+C to stop the database.");

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    console.log("\nStopping PostgreSQL ...");
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  process.on("SIGHUP", shutdown);

  // Keep the Node process (and therefore Postgres) alive.
  setInterval(() => undefined, 60_000);
}

main().catch(async (error) => {
  console.error("Could not start the local database:", error);
  try {
    await pg.stop();
  } catch {
    // ignore
  }
  process.exit(1);
});
