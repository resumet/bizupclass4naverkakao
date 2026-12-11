import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { getOrigin } from "@/lib/origin";
import { LANDING_STATUS_LABEL } from "@/lib/recruit";
import { ActionButton } from "@/components/admin/ActionButton";
import { CopyButton } from "@/components/admin/CopyButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { QuerySelect } from "@/components/admin/QuerySelect";

export const metadata = { title: "랜딩페이지" };

export default async function LandingsPage({ searchParams }: { searchParams: Promise<{ webinar?: string; archived?: string }> }) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const sql = db();
  const webinarId = sp.webinar && /^[0-9a-f-]{36}$/.test(sp.webinar) ? sp.webinar : "";
  const showArchived = sp.archived === "1";
  const webinars = await sql`select id, title, status from webinars where status <> 'archived' or id = ${webinarId || null} order by starts_at desc`;
  const rows = await sql`
    select l.id, l.slug, l.name, l.status, w.title as webinar_title, w.id as webinar_id,
      (select count(*)::int from landing_images i where i.landing_id = l.id) as image_count,
      (select count(*)::int from utm_links u where u.landing_id = l.id and u.archived_at is null) as utm_count,
      (select count(*)::int from applications a where a.landing_id = l.id and a.status = 'applied') as applicant_count
    from landing_pages l join webinars w on w.id = l.webinar_id
    where ${webinarId ? sql`l.webinar_id = ${webinarId}` : sql`true`}
      and ${showArchived ? sql`true` : sql`l.status <> 'archived'`}
    order by w.starts_at desc, l.created_at
  `;
  const origin = await getOrigin();
  const writable = can(admin, "content:write");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">랜딩페이지</h1>
        <Suspense>
          <QuerySelect
            name="webinar"
            value={webinarId}
            allLabel="전체 웨비나"
            options={webinars.map((w) => ({ value: w.id, label: w.title }))}
          />
        </Suspense>
        <Link
          href={`/admin/landings?${new URLSearchParams({ ...(webinarId ? { webinar: webinarId } : {}), ...(showArchived ? {} : { archived: "1" }) })}`}
          className="text-sm text-gray-500 underline"
        >
          {showArchived ? "보관 숨기기" : "보관 포함"}
        </Link>
        {writable && (
          <Link href={`/admin/landings/new${webinarId ? `?webinar=${webinarId}` : ""}`} className="btn-primary ml-auto">
            + 새 랜딩
          </Link>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="table">
          <thead>
            <tr>
              <th>관리명</th>
              <th>공개 URL</th>
              <th>웨비나</th>
              <th>상태</th>
              <th className="text-right">이미지</th>
              <th className="text-right">UTM</th>
              <th className="text-right">신청자</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-gray-500">
                  랜딩이 없습니다.
                </td>
              </tr>
            )}
            {rows.map((l) => {
              const url = `${origin}/w/${l.slug}`;
              return (
                <tr key={l.id}>
                  <td className="font-medium">
                    <Link href={`/admin/landings/${l.id}`} className="hover:underline">
                      {l.name}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">
                    <code className="text-xs">/w/{l.slug}</code> <CopyButton text={url} label="URL 복사" className="btn ml-1 px-2 py-0.5 text-xs" />
                  </td>
                  <td className="text-gray-600">{l.webinar_title}</td>
                  <td>
                    <StatusBadge status={l.status} label={LANDING_STATUS_LABEL[l.status]} />
                  </td>
                  <td className="text-right">{l.image_count}</td>
                  <td className="text-right">
                    <Link href={`/admin/utm?landing=${l.id}`} className="underline">
                      {l.utm_count}
                    </Link>
                  </td>
                  <td className="text-right">
                    <Link href={`/admin/applications?webinar=${l.webinar_id}&landing=${l.id}`} className="underline">
                      {l.applicant_count}
                    </Link>
                  </td>
                  <td className="space-x-1 text-right whitespace-nowrap">
                    <a href={`/w/${l.slug}?preview=1`} target="_blank" rel="noopener" className="btn">
                      미리보기
                    </a>
                    {writable && (
                      <ActionButton
                        url={`/api/admin/landings/${l.id}/duplicate`}
                        label="복제"
                        confirm="이 랜딩을 복제할까요? (비공개 상태로 생성, UTM 링크는 복제되지 않음)"
                        redirectFromResult="/admin/landings/"
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
