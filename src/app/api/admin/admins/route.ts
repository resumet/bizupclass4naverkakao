import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, pgCode } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { passwordSchema } from "@/lib/validation";

const createSchema = z.object({
  loginId: z.string().regex(/^[a-zA-Z0-9._-]{3,40}$/, "아이디는 영문/숫자/._- 3~40자"),
  name: z.string().trim().min(1).max(50),
  role: z.enum(["owner", "manager", "viewer"]),
  password: passwordSchema,
});

export const GET = route(async (req) => {
  await requireAdminApi(req, "admins:manage");
  const rows = await db()`select id, login_id, name, role, active, last_login_at, created_at from admins order by created_at`;
  return json({ items: rows });
});

export const POST = route(async (req) => {
  const admin = await requireAdminApi(req, "admins:manage");
  const v = createSchema.parse(await readJson(req));
  const hash = await bcrypt.hash(v.password, 12);
  try {
    const r = await db()`
      insert into admins (login_id, password_hash, name, role) values (${v.loginId}, ${hash}, ${v.name}, ${v.role}) returning id`;
    await audit({ adminId: admin.id, action: "admin.create", objectType: "admin", objectId: r[0].id, detail: { role: v.role }, req });
    return json({ id: r[0].id }, 201);
  } catch (e) {
    if (pgCode(e) === "23505") throw new ApiError(409, "login_taken", "이미 사용 중인 아이디입니다.");
    throw e;
  }
});
