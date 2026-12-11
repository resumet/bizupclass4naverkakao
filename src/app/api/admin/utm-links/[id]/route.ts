import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { utmInput, uuid } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/**
 * 수정/보관. tid 는 변경하지 않으며, 과거 신청 기록의 UTM 스냅샷은 영향을 받지 않는다.
 */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const body = (await readJson(req)) as Record<string, unknown>;
  const sql = db();

  if ("archived" in body && Object.keys(body).length === 1) {
    const archived = z.boolean().parse(body.archived);
    const r = await sql`
      update utm_links set archived_at = ${archived ? sql`coalesce(archived_at, now())` : null}, updated_at = now()
      where id = ${id} returning id`;
    if (!r[0]) throw new ApiError(404, "not_found", "링크를 찾을 수 없습니다.");
    await audit({ adminId: admin.id, action: archived ? "utm.archive" : "utm.unarchive", objectType: "utm_link", objectId: id, req });
    return json({ ok: true });
  }

  const v = utmInput.parse(body);
  const r = await sql`
    update utm_links set label = ${v.label}, utm_source = ${v.utm_source}, utm_medium = ${v.utm_medium},
      utm_campaign = ${v.utm_campaign}, utm_content = ${v.utm_content}, utm_term = ${v.utm_term}, updated_at = now()
    where id = ${id} and landing_id = ${v.landingId} returning id`;
  if (!r[0]) throw new ApiError(404, "not_found", "링크를 찾을 수 없습니다. (랜딩은 변경할 수 없습니다)");
  await audit({ adminId: admin.id, action: "utm.update", objectType: "utm_link", objectId: id, req });
  return json({ ok: true });
});
