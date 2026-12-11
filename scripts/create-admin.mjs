// 최초 관리자 생성: node scripts/create-admin.mjs <loginId> <이름> [owner|manager|viewer]
// 비밀번호는 환경변수 ADMIN_PASSWORD 로 전달 (셸 히스토리에 남지 않도록)
import { existsSync } from "node:fs";
import bcrypt from "bcryptjs";
import postgres from "postgres";

for (const f of [".env.local", ".env"]) {
  if (existsSync(f)) process.loadEnvFile(f);
}
const [loginId, name, role = "owner"] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD;
if (!loginId || !name || !password) {
  console.error("사용법: ADMIN_PASSWORD=... node scripts/create-admin.mjs <loginId> <이름> [owner|manager|viewer]");
  process.exit(1);
}
if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("비밀번호는 10자 이상, 영문+숫자를 포함해야 합니다.");
  process.exit(1);
}
if (!["owner", "manager", "viewer"].includes(role)) {
  console.error("role 은 owner|manager|viewer 중 하나");
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
try {
  const hash = await bcrypt.hash(password, 12);
  await sql`
    insert into admins (login_id, password_hash, name, role) values (${loginId}, ${hash}, ${name}, ${role})
    on conflict (login_id) do update set password_hash = excluded.password_hash, name = excluded.name, role = excluded.role,
      active = true, failed_attempts = 0, locked_until = null, session_version = admins.session_version + 1, updated_at = now()`;
  console.log(`관리자 ${loginId} (${role}) 준비 완료`);
} finally {
  await sql.end();
}
