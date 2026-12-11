import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, readJson, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { createUploadTarget, removeObjects, validateUploadRequest, verifyUploadedObject } from "@/lib/storage";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sign"), contentType: z.string(), size: z.number() }),
  z.object({ action: z.literal("register"), key: z.string() }),
  z.object({ action: z.literal("remove") }),
]);

/** 웨비나 대표 이미지: sign(업로드 URL 발급) → 브라우저 직접 업로드 → register(검증 후 연결) */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const id = uuid.parse((await params).id);
  const b = body.parse(await readJson(req));
  const sql = db();
  const w = (await sql`select id, image_key from webinars where id = ${id}`)[0];
  if (!w) throw new ApiError(404, "not_found", "웨비나를 찾을 수 없습니다.");

  if (b.action === "sign") {
    const ext = validateUploadRequest(b.contentType, b.size);
    const key = `webinars/${id}/${randomUUID()}.${ext}`;
    return json({ key, ...(await createUploadTarget(key)) });
  }
  if (b.action === "register") {
    if (!b.key.startsWith(`webinars/${id}/`)) throw new ApiError(400, "bad_key", "잘못된 이미지 키입니다.");
    await verifyUploadedObject(b.key);
    await sql`update webinars set image_key = ${b.key}, updated_at = now() where id = ${id}`;
    if (w.image_key) await removeObjects([w.image_key]).catch(() => {});
    await audit({ adminId: admin.id, action: "webinar.image", objectType: "webinar", objectId: id, req });
    return json({ ok: true });
  }
  await sql`update webinars set image_key = null, updated_at = now() where id = ${id}`;
  if (w.image_key) await removeObjects([w.image_key]).catch(() => {});
  return json({ ok: true });
});
