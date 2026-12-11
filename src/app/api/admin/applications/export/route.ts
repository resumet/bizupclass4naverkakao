import { audit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/admin-auth";
import { route } from "@/lib/http";
import { toCsv } from "@/lib/csv";
import { formatPhone } from "@/lib/phone";
import { APPLICATION_STATUS_LABEL, SMS_STATUS_LABEL } from "@/lib/recruit";
import { exportApplications, parseFilters } from "@/lib/repo/application-query";
import { formatKst } from "@/lib/time";

/** 필터 결과 CSV(엑셀 호환) 다운로드. 개인정보 내보내기 권한 + 감사 로그 */
export const GET = route(async (req) => {
  const admin = await requireAdminApi(req, "pii:export");
  const f = parseFilters(new URL(req.url).searchParams);
  const rows = await exportApplications(f);

  await audit({
    adminId: admin.id,
    action: "pii.export",
    objectType: "application",
    detail: { filters: { ...f, q: f.q ? "(검색어)" : "" }, count: rows.length },
    req,
  });

  const csv = toCsv(
    [
      "신청일시(KST)",
      "이름",
      "전화번호",
      "웨비나",
      "랜딩",
      "UTM링크",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
      "tid",
      "문자상태",
      "개인정보동의",
      "광고성수신동의",
      "신청상태",
    ],
    rows.map((r) => [
      formatKst(r.applied_at),
      r.name ?? "",
      formatPhone(r.phone),
      r.webinar_title,
      r.landing_name,
      r.utm_label ?? "",
      r.utm_source ?? "",
      r.utm_medium ?? "",
      r.utm_campaign ?? "",
      r.utm_content ?? "",
      r.utm_term ?? "",
      r.tid ?? "",
      SMS_STATUS_LABEL[r.sms_status ?? "none"],
      r.privacy_agreed ? "Y" : "N",
      r.marketing_agreed ? "Y" : "N",
      APPLICATION_STATUS_LABEL[r.status] ?? r.status,
    ]),
  );
  const stamp = formatKst(new Date()).replace(/[-: ]/g, "").slice(0, 12);
  const filename = `applicants_${stamp}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
