import { db, pgCode } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { landingInput, uuid } from "@/lib/validation";

export const GET = route(async (req) => {
  await requireAdminApi(req, "content:read");
  const webinar = new URL(req.url).searchParams.get("webinar");
  const sql = db();
  const rows = await sql`
    select l.id, l.slug, l.name, l.status, l.webinar_id, w.title as webinar_title
      from landing_pages l join webinars w on w.id = l.webinar_id
     where ${webinar ? sql`l.webinar_id = ${uuid.parse(webinar)}` : sql`true`}
     order by l.created_at desc
  `;
  return json({ items: rows });
});

export const POST = route(async (req) => {
  const admin = await requireAdminApi(req, "content:write");
  const v = landingInput.parse(await readJson(req));
  try {
    const rows = await db()`
      insert into landing_pages (webinar_id, slug, name, status, headline, show_title, show_datetime,
                                 button_text, button_color, button_text_color, sticky_button)
      values (${v.webinarId}, ${v.slug}, ${v.name}, ${v.status}, ${v.headline}, ${v.showTitle}, ${v.showDatetime},
              ${v.buttonText}, ${v.buttonColor}, ${v.buttonTextColor}, ${v.stickyButton})
      returning id`;
    await audit({ adminId: admin.id, action: "landing.create", objectType: "landing", objectId: rows[0].id, req });
    return json({ id: rows[0].id }, 201);
  } catch (e) {
    if (pgCode(e) === "23505") throw new ApiError(409, "slug_taken", "이미 사용 중인 slug 입니다.");
    if (pgCode(e) === "23503") throw new ApiError(400, "bad_webinar", "웨비나를 찾을 수 없습니다.");
    throw e;
  }
});
