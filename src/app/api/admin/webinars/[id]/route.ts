import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { uuid, webinarInput, webinarStatus } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  await requireAdminApi(req, "content:read");
  const id = uuid.parse((await params).id);
  const rows = await db()`select * from webinars where id = ${id}`;
  if (!rows[0]) throw new ApiError(404, "not_found", "웨비나를 찾을 수 없습니다.");
  return json(rows[0]);
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const body = (await readJson(req)) as Record<string, unknown>;
  const sql = db();

  // 상태만 변경 (보관/복원 등)
  if (Object.keys(body).length === 1 && typeof body.status === "string") {
    const status = webinarStatus.parse(body.status);
    const r = await sql`
      update webinars set status = ${status},
        archived_at = case when ${status} = 'archived' then coalesce(archived_at, now()) else null end,
        updated_at = now()
      where id = ${id} returning id`;
    if (!r[0]) throw new ApiError(404, "not_found", "웨비나를 찾을 수 없습니다.");
    await audit({ adminId: admin.id, action: "webinar.status", objectType: "webinar", objectId: id, detail: { status }, req });
    return json({ ok: true });
  }

  const v = webinarInput.parse(body);
  const r = await sql`
    update webinars set
      title = ${v.title}, instructor = ${v.instructor}, starts_at = ${v.startsAt},
      recruitment_start = ${v.recruitmentStart}, recruitment_end = ${v.recruitmentEnd},
      status = ${v.status}, chat_url = ${v.chatUrl}, completion_text = ${v.completionText},
      sms_template = ${v.smsTemplate},
      archived_at = case when ${v.status} = 'archived' then coalesce(archived_at, now()) else null end,
      updated_at = now()
    where id = ${id} returning id`;
  if (!r[0]) throw new ApiError(404, "not_found", "웨비나를 찾을 수 없습니다.");
  await audit({ adminId: admin.id, action: "webinar.update", objectType: "webinar", objectId: id, req });
  return json({ ok: true });
});

/** 물리 삭제는 랜딩/신청 기록이 전혀 없는 경우에만 허용 (그 외에는 보관) */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const sql = db();
  const used = await sql`
    select (select count(*) from landing_pages where webinar_id = ${id})::int as l,
           (select count(*) from applications where webinar_id = ${id})::int as a`;
  if (used[0].l > 0 || used[0].a > 0) {
    throw new ApiError(409, "in_use", "랜딩 또는 신청 기록이 있는 웨비나는 삭제할 수 없습니다. 보관 처리해 주세요.");
  }
  await sql`delete from webinars where id = ${id}`;
  await audit({ adminId: admin.id, action: "webinar.delete", objectType: "webinar", objectId: id, req });
  return json({ ok: true });
});
