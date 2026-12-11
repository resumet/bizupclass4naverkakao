import Link from "next/link";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { formatKst } from "@/lib/time";
import { WEBINAR_STATUS_LABEL } from "@/lib/recruit";
import { ActionButton } from "@/components/admin/ActionButton";
import { StatusBadge } from "@/components/admin/StatusBadge";

export const metadata = { title: "웨비나" };

export default async function WebinarsPage({ searchParams }: { searchParams: Promise<{ archived?: string; denied?: string }> }) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const showArchived = sp.archived === "1";
  const rows = await db()`
    select w.id, w.title, w.instructor, w.starts_at, w.recruitment_start, w.recruitment_end, w.status,
      (select count(*)::int from landing_pages l where l.webinar_id = w.id and l.status <> 'archived') as landing_count,
      (select count(*)::int from applications a where a.webinar_id = w.id and a.status = 'applied') as applicant_count
    from webinars w
    where ${showArchived ? db()`true` : db()`w.status <> 'archived'`}
    order by w.starts_at desc
  `;
  const writable = can(admin, "content:write");

  return (
    <div className="space-y-4">
      {sp.denied && <p className="rounded bg-red-50 p-3 text-sm text-red-700">해당 메뉴에 대한 권한이 없습니다.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">웨비나</h1>
        <Link href={showArchived ? "/admin/webinars" : "/admin/webinars?archived=1"} className="text-sm text-gray-500 underline">
          {showArchived ? "보관 숨기기" : "보관 포함"}
        </Link>
        {writable && (
          <Link href="/admin/webinars/new" className="btn-primary ml-auto">
            + 새 웨비나
          </Link>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="table">
          <thead>
            <tr>
              <th>제목</th>
              <th>강사</th>
              <th>개최일시(KST)</th>
              <th>모집 기간</th>
              <th>상태</th>
              <th className="text-right">랜딩</th>
              <th className="text-right">신청자</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-gray-500">
                  웨비나가 없습니다.
                </td>
              </tr>
            )}
            {rows.map((w) => (
              <tr key={w.id}>
                <td className="font-medium">
                  <Link href={`/admin/webinars/${w.id}`} className="hover:underline">
                    {w.title}
                  </Link>
                </td>
                <td>{w.instructor}</td>
                <td className="whitespace-nowrap">{formatKst(w.starts_at)}</td>
                <td className="text-xs whitespace-nowrap text-gray-600">
                  {formatKst(w.recruitment_start)}
                  <br />~ {formatKst(w.recruitment_end)}
                </td>
                <td>
                  <StatusBadge kind="webinar" status={w.status} label={WEBINAR_STATUS_LABEL[w.status]} />
                </td>
                <td className="text-right">
                  <Link href={`/admin/landings?webinar=${w.id}`} className="underline">
                    {w.landing_count}
                  </Link>
                </td>
                <td className="text-right">
                  <Link href={`/admin/applications?webinar=${w.id}`} className="underline">
                    {w.applicant_count.toLocaleString()}
                  </Link>
                </td>
                <td className="text-right whitespace-nowrap">
                  {writable && (
                    <ActionButton
                      url={`/api/admin/webinars/${w.id}/duplicate`}
                      label="복제"
                      confirm="이 웨비나를 복제할까요? (신청자·발송 이력·랜딩은 복제되지 않습니다)"
                      redirectFromResult="/admin/webinars/"
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
