import { after } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { enqueueSms } from "@/lib/repo/applications";
import { processOutbox } from "@/lib/sms/worker";
import { uuid } from "@/lib/validation";

/** 선택 문자 재발송 (관리자 수동). 새 멱등키로 1건 등록 */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "pii:edit");
  const id = uuid.parse((await params).id);
  const sql = db();
  const smsId = await sql.begin(async (tx) => {
    const a = (
      await tx`
      select a.id, a.name, a.phone, a.status, w.title, w.starts_at, w.instructor, w.chat_url, w.sms_template
        from applications a join webinars w on w.id = a.webinar_id where a.id = ${id} for update of a`
    )[0];
    if (!a) throw new ApiError(404, "not_found", "신청을 찾을 수 없습니다.");
    if (a.status !== "applied" || !a.phone) throw new ApiError(409, "not_applicable", "신청 상태가 아니거나 전화번호가 없습니다.");
    // 진행 중인 발송이 있으면 중복 재발송 방지
    const inflight = await tx`select 1 from sms_messages where application_id = ${id} and status = 'pending' limit 1`;
    if (inflight.length) throw new ApiError(409, "in_flight", "대기 중인 발송이 있습니다. 잠시 후 확인해 주세요.");
    const sid = await enqueueSms(tx, {
      applicationId: id,
      kind: "resend",
      name: a.name,
      phone: a.phone,
      webinar: a as never,
      requestedBy: admin.id,
    });
    await audit({ adminId: admin.id, action: "sms.resend", objectType: "application", objectId: id, req }, tx);
    return sid;
  });
  if (smsId) {
    after(async () => {
      try {
        await processOutbox({ ids: [smsId], limit: 1 });
      } catch (e) {
        console.error("[sms] resend failed:", e instanceof Error ? e.message : "unknown");
      }
    });
  }
  return json({ ok: true, id: smsId });
});
