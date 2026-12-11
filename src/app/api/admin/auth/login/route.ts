import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { ApiError, assertSameOrigin, readJson, route } from "@/lib/http";
import { limitByIp } from "@/lib/rate-limit";
import { ADMIN_COOKIE, cookieOptions, createAdminToken } from "@/lib/session";

const schema = z.object({ loginId: z.string().min(1).max(40), password: z.string().min(1).max(200) });
// 존재하지 않는 계정도 동일한 시간이 걸리도록 비교용 더미 해시
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("atoz-dummy-password", 12));
const MAX_FAILS = 5;

export const POST = route(async (req) => {
  assertSameOrigin(req);
  await limitByIp(req, "admin-login", 10, 300);
  const { loginId, password } = schema.parse(await readJson(req));
  const sql = db();
  const rows = await sql`
    select id, password_hash, active, failed_attempts, locked_until, session_version
      from admins where login_id = ${loginId}
  `;
  const a = rows[0];
  const ok = await bcrypt.compare(password, a?.password_hash ?? getDummyHash());
  const fail = new ApiError(401, "invalid_credentials", "아이디 또는 비밀번호가 올바르지 않습니다.");

  if (!a || !a.active) throw fail;
  if (a.locked_until && new Date(a.locked_until) > new Date()) {
    throw new ApiError(423, "locked", "로그인 실패가 반복되어 잠시 잠겼습니다. 15분 후 다시 시도해 주세요.");
  }
  if (!ok) {
    await sql`
      update admins set failed_attempts = failed_attempts + 1,
        locked_until = case when failed_attempts + 1 >= ${MAX_FAILS} then now() + interval '15 minutes' else locked_until end
      where id = ${a.id}`;
    await audit({ adminId: a.id, action: "admin.login_failed", req });
    throw fail;
  }
  await sql`update admins set failed_attempts = 0, locked_until = null, last_login_at = now() where id = ${a.id}`;
  await audit({ adminId: a.id, action: "admin.login", req });

  const { token, maxAge } = await createAdminToken(a.id, a.session_version);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, cookieOptions(maxAge));
  return res;
});
