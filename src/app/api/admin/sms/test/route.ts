import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { normalizePhone } from "@/lib/phone";
import { getSetting } from "@/lib/settings";
import { processOutbox } from "@/lib/sms/worker";

const body = z.object({ phone: z.string().max(20), text: z.string().trim().min(1).max(1000) });

/** 문자 테스트 발송: 환경설정의 허용 번호로만 가능 */
export const POST = route(async (req) => {
  const admin = await requireAdminApi(req, "settings:write");
  const b = body.parse(await readJson(req));
  const phone = normalizePhone(b.phone);
  if (!phone) throw new ApiError(400, "invalid_phone", "전화번호 형식이 올바르지 않습니다.");
  const { testAllowedNumbers } = await getSetting("sms");
  if (!testAllowedNumbers.includes(phone)) {
    throw new ApiError(403, "not_allowed", "테스트 허용 번호로 등록된 번호만 발송할 수 있습니다.");
  }
  const sql = db();
  const r = await sql`
    insert into sms_messages (application_id, kind, to_phone, body, idempotency_key, requested_by)
    values (null, 'test', ${phone}, ${b.text}, ${`test:${randomUUID()}`}, ${admin.id}) returning id`;
  await audit({ adminId: admin.id, action: "sms.test", objectType: "sms", objectId: r[0].id, req });
  await processOutbox({ ids: [r[0].id], limit: 1 });
  const m = (await sql`select status, error_code, error_message, provider_message_id from sms_messages where id = ${r[0].id}`)[0];
  return json({ ok: true, ...m });
});
