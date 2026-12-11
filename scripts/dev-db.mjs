// 로컬 개발용 Postgres (PGlite, Docker 불필요): node scripts/dev-db.mjs
// DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
// 데이터는 .data/pglite 에 저장된다. 운영/스테이징은 Supabase 를 사용할 것.
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.DEV_DB_PORT ?? 54329);
mkdirSync(".data", { recursive: true });
const db = await PGlite.create(process.argv.includes("--memory") ? undefined : ".data/pglite");
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });
await server.start();
console.log(`PGlite listening on postgres://postgres:postgres@127.0.0.1:${port}/postgres`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
