// 마이그레이션 적용: node scripts/migrate.mjs  (DATABASE_URL 필요, .env.local 자동 로드)
// supabase/migrations/*.sql 을 이름순으로 1회씩 적용하고 schema_migrations 에 기록한다.
// --skip-storage : storage 스키마가 없는 로컬 DB(PGlite)에서 storage 마이그레이션 건너뛰기
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

for (const f of [".env.local", ".env"]) {
  if (existsSync(f)) process.loadEnvFile(f);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL 이 필요합니다.");
  process.exit(1);
}
const skipStorage = process.argv.includes("--skip-storage");
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
const dir = path.join(process.cwd(), "supabase", "migrations");

try {
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    if (skipStorage && file.includes("storage")) {
      console.log(`skip ${file}`);
      continue;
    }
    const body = readFileSync(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`applied ${file}`);
  }
  console.log("migrations up to date");
} finally {
  await sql.end();
}
