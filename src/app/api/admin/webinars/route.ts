import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { json, readJson, route } from "@/lib/http";
import { webinarInput } from "@/lib/validation";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms/template";

export const GET = route(async (req) => {
  await requireAdminApi(req, "content:read");
  const rows = await db()`
    select w.id, w.title, w.instructor, w.starts_at, w.recruitment_start, w.recruitment_end, w.status,
      (select count(*)::int from landing_pages l where l.webinar_id = w.id and l.status <> 'archived') as landing_count,
      (select count(*)::int from applications a where a.webinar_id = w.id and a.status = 'applied') as applicant_count
    from webinars w order by w.starts_at desc
  `;
  return json({ items: rows });
});

export const POST = route(async (req) => {
  const admin = await requireAdminApi(req, "content:write");
  const v = webinarInput.parse(await readJson(req));
  const rows = await db()`
    insert into webinars (title, instructor, starts_at, recruitment_start, recruitment_end, status, chat_url,
                          completion_text, sms_template, archived_at)
    values (${v.title}, ${v.instructor}, ${v.startsAt}, ${v.recruitmentStart}, ${v.recruitmentEnd}, ${v.status},
            ${v.chatUrl}, ${v.completionText}, ${v.smsTemplate || DEFAULT_SMS_TEMPLATE},
            ${v.status === "archived" ? new Date() : null})
    returning id
  `;
  await audit({ adminId: admin.id, action: "webinar.create", objectType: "webinar", objectId: rows[0].id, req });
  return json({ id: rows[0].id }, 201);
});
