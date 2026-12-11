import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { copyObject } from "@/lib/storage";

/** 랜딩 복제: 새 slug, 비공개 상태, 이미지는 객체까지 복사. UTM 링크/신청은 복제하지 않음 */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const sql = db();
  const src = (await sql`select * from landing_pages where id = ${id}`)[0];
  if (!src) throw new ApiError(404, "not_found", "랜딩을 찾을 수 없습니다.");

  // 사용 가능한 slug 찾기: {slug}-copy, {slug}-copy-2, ...
  const base = `${src.slug}`.slice(0, 50).replace(/-copy(-\d+)?$/, "");
  const taken = new Set(
    (await sql`select slug from landing_pages where slug like ${base + "-copy%"}`).map((r) => r.slug as string),
  );
  let slug = `${base}-copy`;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-copy-${n}`;

  const newId = randomUUID();
  const images = await sql`select * from landing_images where landing_id = ${id} order by sort_order`;
  const copied: { key: string; img: (typeof images)[number] }[] = [];
  for (const img of images) {
    const ext = String(img.storage_key).split(".").pop();
    const key = `landings/${newId}/${randomUUID()}.${ext}`;
    await copyObject(img.storage_key, key);
    copied.push({ key, img });
  }

  await sql.begin(async (tx) => {
    await tx`
      insert into landing_pages (id, webinar_id, slug, name, status, headline, show_title, show_datetime,
                                 button_text, button_color, button_text_color, sticky_button)
      values (${newId}, ${src.webinar_id}, ${slug}, ${`${src.name} (복제)`.slice(0, 100)}, 'private', ${src.headline},
              ${src.show_title}, ${src.show_datetime}, ${src.button_text}, ${src.button_color},
              ${src.button_text_color}, ${src.sticky_button})`;
    for (const c of copied) {
      await tx`
        insert into landing_images (landing_id, storage_key, sort_order, alt_text, width, height)
        values (${newId}, ${c.key}, ${c.img.sort_order}, ${c.img.alt_text}, ${c.img.width}, ${c.img.height})`;
    }
  });
  await audit({ adminId: admin.id, action: "landing.duplicate", objectType: "landing", objectId: newId, detail: { from: id }, req });
  return json({ id: newId }, 201);
});
