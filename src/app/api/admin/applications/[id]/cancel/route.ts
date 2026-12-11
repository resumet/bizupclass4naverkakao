import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { uuid } from "@/lib/validation";

/**
 * 신청 취소 (ATOZ 내부 상태만 변경). 카카오 앱 연결 해제는 호출하지 않는다.
 * 대기 중인 문자는 취소한다.
 */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "pii:edit");
  const id = uuid.parse((await params).id);
  await db().begin(async (tx) => {
    const r = await tx`
      update applications set status = 'cancelled', cancelled_at = now(), updated_at = now()
       where id = ${id} and status = 'applied' returning id`;
    if (!r[0]) throw new ApiError(409, "not_applicable", "신청 상태가 아닙니다.");
    await tx`update sms_messages set status = 'cancelled', updated_at = now() where application_id = ${id} and status = 'pending'`;
    await audit({ adminId: admin.id, action: "application.cancel", objectType: "application", objectId: id, req }, tx);
  });
  return json({ ok: true });
});
