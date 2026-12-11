import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { anonymizeApplication } from "@/lib/repo/retention";
import { uuid } from "@/lib/validation";

/** 개인정보 삭제 요청 처리: 이름/전화번호/문자 본문 파기 (유입 통계용 비식별 정보만 유지) */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "pii:delete");
  const id = uuid.parse((await params).id);
  await db().begin(async (tx) => {
    const ok = await anonymizeApplication(tx, id);
    if (!ok) throw new ApiError(409, "already_deleted", "이미 삭제되었거나 존재하지 않는 신청입니다.");
    await audit({ adminId: admin.id, action: "pii.delete", objectType: "application", objectId: id, req }, tx);
  });
  return json({ ok: true });
});
