import EmbeddedPostgres from "embedded-postgres";

/** A Postgres that needs no installation. It behaves the same whatever this machine's locale is. */
export function embeddedPostgres(options: { databaseDir: string; port: number; persistent: boolean }) {
  let recentMessages: string[] = [];
  const keep = (message: unknown) => {
    recentMessages = [...recentMessages, String(message)].slice(-5);
  };
  const postgres = new EmbeddedPostgres({
    ...options,
    user: "postgres",
    password: "postgres",
    initdbFlags: ["--encoding=UTF8", "--locale-provider=builtin", "--builtin-locale=C.UTF-8"],
    onLog: keep,
    onError: keep,
  });

  return {
    postgres,
    /** `postgres.start()`, but a failure says why. */
    async start() {
      try {
        await postgres.start();
      } catch (err) {
        throw new Error(`Postgres did not start on port ${options.port}.\n${recentMessages.join("")}`, {
          cause: err,
        });
      }
    },
  };
}
