import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { createUploadTarget, validateUploadRequest, verifyUploadedObject } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const postBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sign"), contentType: z.string(), size: z.number() }),
  z.object({
    action: z.literal("register"),
    key: z.string(),
    alt: z.string().max(300).default(""),
    width: z.number().int().positive().max(20000).optional(),
    height: z.number().int().positive().max(50000).optional(),
  }),
]);

/** 상세 이미지 업로드: sign → 브라우저 직접 업로드 → register */
export const POST = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const b = postBody.parse(await readJson(req));
  const sql = db();
  const l = (await sql`select id from landing_pages where id = ${id}`)[0];
  if (!l) throw new ApiError(404, "not_found", "랜딩을 찾을 수 없습니다.");

  if (b.action === "sign") {
    const count = (await sql`select count(*)::int as n from landing_images where landing_id = ${id}`)[0].n;
    if (count >= 50) throw new ApiError(400, "too_many", "랜딩당 이미지는 50개까지 등록할 수 있습니다.");
    const ext = validateUploadRequest(b.contentType, b.size);
    const key = `landings/${id}/${randomUUID()}.${ext}`;
    return json({ key, ...(await createUploadTarget(key)) });
  }

  if (!b.key.startsWith(`landings/${id}/`)) throw new ApiError(400, "bad_key", "잘못된 이미지 키입니다.");
  await verifyUploadedObject(b.key);
  const rows = await sql`
    insert into landing_images (landing_id, storage_key, sort_order, alt_text, width, height)
    values (${id}, ${b.key},
            (select coalesce(max(sort_order), -1) + 1 from landing_images where landing_id = ${id}),
            ${b.alt}, ${b.width ?? null}, ${b.height ?? null})
    returning id`;
  await audit({ adminId: admin.id, action: "landing.image_add", objectType: "landing", objectId: id, req });
  return json({ id: rows[0].id }, 201);
});

const patchBody = z.object({
  order: z.array(z.string().uuid()).max(50).optional(),
  alts: z.record(z.string().uuid(), z.string().max(300)).optional(),
});

/** 순서 변경 / 대체 텍스트 수정 */
export const PATCH = route<Ctx>(async (req, { params }) => {
  await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const b = patchBody.parse(await readJson(req));
  await db().begin(async (tx) => {
    if (b.order) {
      for (let i = 0; i < b.order.length; i++) {
        await tx`update landing_images set sort_order = ${i} where id = ${b.order[i]} and landing_id = ${id}`;
      }
    }
    if (b.alts) {
      for (const [imgId, alt] of Object.entries(b.alts)) {
        await tx`update landing_images set alt_text = ${alt} where id = ${imgId} and landing_id = ${id}`;
      }
    }
  });
  return json({ ok: true });
});
