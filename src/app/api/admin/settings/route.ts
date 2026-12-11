import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { json, readJson, route } from "@/lib/http";
import { footerSchema, privacySchema, setSetting, smsSettingsSchema } from "@/lib/settings";

const body = z.discriminatedUnion("key", [
  z.object({ key: z.literal("footer"), value: footerSchema }),
  z.object({ key: z.literal("privacy"), value: privacySchema }),
  z.object({ key: z.literal("sms"), value: smsSettingsSchema }),
]);

export const PUT = route(async (req) => {
  const admin = await requireAdminApi(req, "settings:write");
  const b = body.parse(await readJson(req));
  await setSetting(b.key, b.value as never, admin.id);
  await audit({ adminId: admin.id, action: "settings.update", objectType: "settings", objectId: b.key, req });
  return json({ ok: true });
});
