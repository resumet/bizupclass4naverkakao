import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { ApiError, json, route } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { removeObjects } from "@/lib/storage";

export const DELETE = route<{ params: Promise<{ id: string; imageId: string }> }>(async (req, { params }) => {
  const admin = await requireAdminApi(req, "content:write");
  const p = await params;
  const id = uuid.parse(p.id);
  const imageId = uuid.parse(p.imageId);
  const rows = await db()`delete from landing_images where id = ${imageId} and landing_id = ${id} returning storage_key`;
  if (!rows[0]) throw new ApiError(404, "not_found", "이미지를 찾을 수 없습니다.");
  await removeObjects([rows[0].storage_key]).catch(() => {});
  await audit({ adminId: admin.id, action: "landing.image_delete", objectType: "landing", objectId: id, req });
  return json({ ok: true });
});
