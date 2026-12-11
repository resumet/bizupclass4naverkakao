import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can, requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { maskName, maskPhone, normalizePhone } from "@/lib/phone";
import { uuid } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** 상세 조회: pii:read 권한이면 원문 + 열람 감사 로그 */
export const GET = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:read");
  const id = uuid.parse((await params).id);
  const sql = db();
  const a = (await sql`select * from applications where id = ${id}`)[0];
  if (!a) throw new ApiError(404, "not_found", "신청을 찾을 수 없습니다.");
  const pii = can(admin, "pii:read");
  if (pii) await audit({ adminId: admin.id, action: "pii.view", objectType: "application", objectId: id, req });
  const consents = await sql`select purpose, policy_version, agreed, recorded_at from consents where application_id = ${id}`;
  const sms = await sql`
    select id, kind, status, provider, provider_message_id, attempts, error_code, error_message, created_at, sent_at, delivered_at
      from sms_messages where application_id = ${id} order by created_at desc`;
  return json({
    ...a,
    name: pii ? a.name : maskName(a.name),
    phone: pii ? a.phone : maskPhone(a.phone),
    consents,
    sms,
  });
});

const patch = z.object({
  name: z.string().trim().min(1).max(30).optional(),
  phone: z.string().trim().max(20).optional(),
  reason: z.string().trim().min(1, "정정 사유를 입력하세요").max(200),
});

/** 정보 정정 (감사 로그: 변경 필드명과 사유만 기록, 값은 기록하지 않음) */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "pii:edit");
  const id = uuid.parse((await params).id);
  const b = patch.parse(await readJson(req));
  const phone = b.phone !== undefined ? normalizePhone(b.phone) : undefined;
  if (b.phone !== undefined && !phone) throw new ApiError(400, "invalid_phone", "전화번호 형식이 올바르지 않습니다.");
  const sql = db();
  const cur = (await sql`select name, phone, status from applications where id = ${id}`)[0];
  if (!cur) throw new ApiError(404, "not_found", "신청을 찾을 수 없습니다.");
  if (cur.status === "deleted") throw new ApiError(409, "deleted", "개인정보가 삭제된 신청입니다.");
  const changed: string[] = [];
  if (b.name !== undefined && b.name !== cur.name) changed.push("name");
  if (phone !== undefined && phone !== cur.phone) changed.push("phone");
  if (changed.length === 0) return json({ ok: true, changed });
  await sql.begin(async (tx) => {
    await tx`
      update applications set
        name = ${changed.includes("name") ? b.name! : cur.name},
        phone = ${changed.includes("phone") ? phone! : cur.phone},
        updated_at = now()
      where id = ${id}`;
    await audit(
      { adminId: admin.id, action: "pii.correct", objectType: "application", objectId: id, detail: { fields: changed, reason: b.reason }, req },
      tx,
    );
  });
  return json({ ok: true, changed });
});
