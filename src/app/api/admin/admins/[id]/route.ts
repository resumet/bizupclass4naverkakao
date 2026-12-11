import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { passwordSchema, uuid } from "@/lib/validation";

const patchSchema = z.object({
  role: z.enum(["owner", "manager", "viewer"]).optional(),
  active: z.boolean().optional(),
  password: passwordSchema.optional(),
});

/** 권한/활성/비밀번호 변경. 변경 시 session_version 증가 → 기존 세션 즉시 무효화 */
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "admins:manage");
  const id = uuid.parse((await params).id);
  const v = patchSchema.parse(await readJson(req));
  const sql = db();
  await sql.begin(async (tx) => {
    const cur = (await tx`select role, active from admins where id = ${id} for update`)[0];
    if (!cur) throw new ApiError(404, "not_found", "관리자를 찾을 수 없습니다.");
    const demoting = cur.role === "owner" && ((v.role && v.role !== "owner") || v.active === false);
    if (demoting) {
      const owners = (await tx`select count(*)::int as n from admins where role = 'owner' and active = true`)[0].n;
      if (owners <= 1) throw new ApiError(409, "last_owner", "최소 1명의 활성 최고관리자가 필요합니다.");
    }
    const hash = v.password ? await bcrypt.hash(v.password, 12) : null;
    await tx`
      update admins set
        role = coalesce(${v.role ?? null}, role),
        active = coalesce(${v.active ?? null}, active),
        password_hash = coalesce(${hash}, password_hash),
        failed_attempts = case when ${!!hash} then 0 else failed_attempts end,
        locked_until = case when ${!!hash} then null else locked_until end,
        session_version = session_version + 1,
        updated_at = now()
      where id = ${id}`;
    await audit(
      {
        adminId: admin.id,
        action: "admin.update",
        objectType: "admin",
        objectId: id,
        detail: { role: v.role, active: v.active, passwordChanged: !!hash },
        req,
      },
      tx,
    );
  });
  return json({ ok: true });
});
