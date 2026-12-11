import Link from "next/link";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { filtersToQuery, listApplications, PAGE_SIZE, parseFilters } from "@/lib/repo/application-query";
import { maskName, maskPhone } from "@/lib/phone";
import { formatKst } from "@/lib/time";
import { Filters } from "./Filters";
import { ApplicantTable } from "./ApplicantTable";

export const metadata = { title: "신청자" };

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const sql = db();
  const webinars = await sql`select id, title, status from webinars order by starts_at desc`;

  // 기본 웨비나: 지정 없으면 가장 최근(보관 제외) 웨비나, "all" 이면 전체
  const f = parseFilters(sp);
  if (!sp.webinar) f.webinarId = webinars.find((w) => w.status !== "archived")?.id ?? "";

  const landings = await sql`
    select id, name, webinar_id from landing_pages
     where ${f.webinarId ? sql`webinar_id = ${f.webinarId}` : sql`true`} order by created_at`;
  const utmLinks = await sql`
    select u.id, u.label, u.landing_id from utm_links u join landing_pages l on l.id = u.landing_id
     where ${f.webinarId ? sql`l.webinar_id = ${f.webinarId}` : sql`true`}
       and ${f.landingId ? sql`u.landing_id = ${f.landingId}` : sql`true`}
     order by u.created_at`;

  const { total, rows } = await listApplications(f);
  const showName = can(admin, "pii:read");
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const q = filtersToQuery({ ...f, webinarId: f.webinarId || "all" });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">신청자</h1>
        <span className="text-sm text-gray-500">총 {total.toLocaleString()}건</span>
        {can(admin, "pii:export") && (
          <a href={`/api/admin/applications/export?${filtersToQuery(f)}`} className="btn-primary ml-auto">
            필터 결과 다운로드 (CSV·엑셀)
          </a>
        )}
      </div>

      <Filters
        f={{ ...f, webinarId: f.webinarId || "all" }}
        webinars={webinars.map((w) => ({ value: w.id, label: w.title }))}
        landings={landings.map((l) => ({ value: l.id, label: l.name }))}
        utmLinks={utmLinks.map((u) => ({ value: u.id, label: u.label }))}
      />

      <ApplicantTable
        canResend={can(admin, "pii:edit")}
        rows={rows.map((r) => ({
          id: r.id,
          appliedAt: formatKst(r.applied_at),
          name: showName ? (r.name ?? "") : maskName(r.name),
          phone: maskPhone(r.phone),
          webinar: r.webinar_title,
          landing: r.landing_name,
          utm: [r.utm_source, r.utm_medium, r.utm_campaign, r.utm_content, r.utm_term],
          utmLabel: r.utm_label,
          smsStatus: r.sms_status ?? "none",
          smsError: r.sms_error,
          privacy: !!r.privacy_agreed,
          marketing: !!r.marketing_agreed,
          status: r.status,
        }))}
      />

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm">
          {f.page > 1 && (
            <Link className="btn" href={`/admin/applications?${q}&page=${f.page - 1}`}>
              ← 이전
            </Link>
          )}
          <span>
            {f.page} / {pages}
          </span>
          {f.page < pages && (
            <Link className="btn" href={`/admin/applications?${q}&page=${f.page + 1}`}>
              다음 →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
