import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { insertUtmLink } from "@/lib/repo/utm";

/** 같은 UTM 조합으로 새 tid 를 가진 링크 생성 */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const sql = db();
  const src = (await sql`select * from utm_links where id = ${id}`)[0];
  if (!src) throw new ApiError(404, "not_found", "링크를 찾을 수 없습니다.");
  const newId = await insertUtmLink(sql, {
    landingId: src.landing_id,
    label: `${src.label} (복제)`.slice(0, 100),
    utm_source: src.utm_source,
    utm_medium: src.utm_medium,
    utm_campaign: src.utm_campaign,
    utm_content: src.utm_content,
    utm_term: src.utm_term,
  });
  await audit({ adminId: admin.id, action: "utm.duplicate", objectType: "utm_link", objectId: newId, detail: { from: id }, req });
  return json({ id: newId }, 201);
});
