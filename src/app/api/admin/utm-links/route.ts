import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { json, readJson, route } from "@/lib/http";
import { insertUtmLink } from "@/lib/repo/utm";
import { utmInput, uuid } from "@/lib/validation";

export const GET = route(async (req) => {
  await requireAdminApi(req, "content:read");
  const landing = new URL(req.url).searchParams.get("landing");
  const sql = db();
  const rows = await sql`
    select u.*, l.slug from utm_links u join landing_pages l on l.id = u.landing_id
     where ${landing ? sql`u.landing_id = ${uuid.parse(landing)}` : sql`true`}
     order by u.created_at desc`;
  return json({ items: rows });
});

export const POST = route(async (req) => {
  const admin = await requireAdminApi(req, "content:write");
  const v = utmInput.parse(await readJson(req));
  const id = await insertUtmLink(db(), v);
  await audit({ adminId: admin.id, action: "utm.create", objectType: "utm_link", objectId: id, req });
  return json({ id }, 201);
});
