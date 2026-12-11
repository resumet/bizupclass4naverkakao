import { db, pgCode } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { landingInput, landingStatus, uuid } from "@/lib/validation";
import { removeObjects } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  await requireAdminApi(req, "content:read");
  const id = uuid.parse((await params).id);
  const sql = db();
  const l = (await sql`select * from landing_pages where id = ${id}`)[0];
  if (!l) throw new ApiError(404, "not_found", "랜딩을 찾을 수 없습니다.");
  const images = await sql`select * from landing_images where landing_id = ${id} order by sort_order, created_at`;
  return json({ ...l, images });
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const body = (await readJson(req)) as Record<string, unknown>;
  const sql = db();

  if (Object.keys(body).length === 1 && typeof body.status === "string") {
    const status = landingStatus.parse(body.status);
    const r = await sql`update landing_pages set status = ${status}, updated_at = now() where id = ${id} returning id`;
    if (!r[0]) throw new ApiError(404, "not_found", "랜딩을 찾을 수 없습니다.");
    await audit({ adminId: admin.id, action: "landing.status", objectType: "landing", objectId: id, detail: { status }, req });
    return json({ ok: true });
  }

  const v = landingInput.parse(body);
  const cur = (await sql`select webinar_id from landing_pages where id = ${id}`)[0];
  if (!cur) throw new ApiError(404, "not_found", "랜딩을 찾을 수 없습니다.");
  if (cur.webinar_id !== v.webinarId) {
    const used = await sql`select 1 from applications where landing_id = ${id} limit 1`;
    if (used.length) throw new ApiError(409, "in_use", "신청 기록이 있는 랜딩은 연결 웨비나를 바꿀 수 없습니다. 복제 후 변경하세요.");
  }
  try {
    await sql`
      update landing_pages set webinar_id = ${v.webinarId}, slug = ${v.slug}, name = ${v.name}, status = ${v.status},
        headline = ${v.headline}, show_title = ${v.showTitle}, show_datetime = ${v.showDatetime},
        button_text = ${v.buttonText}, button_color = ${v.buttonColor}, button_text_color = ${v.buttonTextColor},
        sticky_button = ${v.stickyButton}, updated_at = now()
      where id = ${id}`;
  } catch (e) {
    if (pgCode(e) === "23505") throw new ApiError(409, "slug_taken", "이미 사용 중인 slug 입니다.");
    throw e;
  }
  await audit({ adminId: admin.id, action: "landing.update", objectType: "landing", objectId: id, req });
  return json({ ok: true });
});

/** 신청 기록이 없는 랜딩만 물리 삭제 (그 외에는 보관) */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const sql = db();
  const used = await sql`select 1 from applications where landing_id = ${id} limit 1`;
  if (used.length) throw new ApiError(409, "in_use", "신청 기록이 있는 랜딩은 삭제할 수 없습니다. 보관 처리해 주세요.");
  const keys = await sql.begin(async (tx) => {
    const imgs = await tx`select storage_key from landing_images where landing_id = ${id}`;
    await tx`delete from oauth_states where landing_id = ${id}`;
    await tx`delete from utm_links where landing_id = ${id}`;
    await tx`delete from landing_pages where id = ${id}`;
    return imgs.map((i) => i.storage_key as string);
  });
  await removeObjects(keys).catch(() => {});
  await audit({ adminId: admin.id, action: "landing.delete", objectType: "landing", objectId: id, req });
  return json({ ok: true });
});
