import { can, requireAdminApi } from "@/lib/admin-auth";
import { json, route } from "@/lib/http";
import { listApplications, parseFilters } from "@/lib/repo/application-query";
import { maskName, maskPhone } from "@/lib/phone";

/** 신청자 필터 조회. 기본 마스킹, pii:read 권한이 있어도 목록은 마스킹 (상세/내보내기에서 확인) */
export const GET = route(async (req) => {
  const admin = await requireAdminApi(req, "content:read");
  const f = parseFilters(new URL(req.url).searchParams);
  const { total, rows } = await listApplications(f);
  return json({
    total,
    page: f.page,
    items: rows.map((r) => ({ ...r, name: can(admin, "pii:read") ? r.name : maskName(r.name), phone: maskPhone(r.phone) })),
  });
});
