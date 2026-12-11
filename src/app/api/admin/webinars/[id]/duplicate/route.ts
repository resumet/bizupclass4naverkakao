import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { copyObject } from "@/lib/storage";

/** 웨비나 복제: 새 ID, 초안 상태. 신청자/발송 이력/랜딩은 복제하지 않는다 */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const sql = db();
  const src = (await sql`select * from webinars where id = ${id}`)[0];
  if (!src) throw new ApiError(404, "not_found", "웨비나를 찾을 수 없습니다.");

  const newId = randomUUID();
  let imageKey: string | null = null;
  if (src.image_key) {
    const ext = String(src.image_key).split(".").pop();
    imageKey = `webinars/${newId}/${randomUUID()}.${ext}`;
    try {
      await copyObject(src.image_key, imageKey);
    } catch {
      imageKey = null;
    }
  }
  await sql`
    insert into webinars (id, title, instructor, image_key, starts_at, recruitment_start, recruitment_end, status,
                          chat_url, completion_text, sms_template)
    values (${newId}, ${`${src.title} (복제)`.slice(0, 200)}, ${src.instructor}, ${imageKey}, ${src.starts_at},
            ${src.recruitment_start}, ${src.recruitment_end}, 'draft', ${src.chat_url}, ${src.completion_text},
            ${src.sms_template})
  `;
  await audit({ adminId: admin.id, action: "webinar.duplicate", objectType: "webinar", objectId: newId, detail: { from: id }, req });
  return json({ id: newId }, 201);
});
