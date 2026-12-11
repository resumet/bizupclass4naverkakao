import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { dateToKstLocal } from "@/lib/time";
import { publicImageUrl } from "@/lib/storage";
import { ActionButton } from "@/components/admin/ActionButton";
import { WebinarForm } from "../WebinarForm";
import { WebinarImage } from "./WebinarImage";

export const metadata = { title: "웨비나 편집" };

export default async function EditWebinar({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const w = (await db()`select * from webinars where id = ${id}`)[0];
  if (!w) notFound();
  const counts = (
    await db()`
    select (select count(*)::int from landing_pages where webinar_id = ${id}) as landings,
           (select count(*)::int from applications where webinar_id = ${id} and status = 'applied') as applicants`
  )[0];
  const writable = can(admin, "content:write");

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/webinars" className="text-sm text-gray-500">
        ← 웨비나 목록
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">{w.title}</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          <Link href={`/admin/landings?webinar=${id}`} className="btn">
            랜딩 {counts.landings}
          </Link>
          <Link href={`/admin/applications?webinar=${id}`} className="btn">
            신청자 {counts.applicants}
          </Link>
          {writable && (
            <>
              <ActionButton
                url={`/api/admin/webinars/${id}/duplicate`}
                label="복제"
                confirm="이 웨비나를 복제할까요? (신청자·발송 이력·랜딩은 복제되지 않습니다)"
                redirectFromResult="/admin/webinars/"
              />
              {w.status !== "archived" ? (
                <ActionButton
                  method="PATCH"
                  url={`/api/admin/webinars/${id}`}
                  body={{ status: "archived" }}
                  label="보관"
                  confirm="보관하면 목록에서 숨겨지고 신청이 차단됩니다. 계속할까요?"
                />
              ) : (
                <ActionButton method="PATCH" url={`/api/admin/webinars/${id}`} body={{ status: "closed" }} label="보관 해제(마감)" />
              )}
              {counts.landings === 0 && counts.applicants === 0 && (
                <ActionButton
                  method="DELETE"
                  url={`/api/admin/webinars/${id}`}
                  label="삭제"
                  className="btn-danger"
                  confirm="웨비나를 영구 삭제할까요?"
                  redirectTo="/admin/webinars"
                />
              )}
            </>
          )}
        </div>
      </div>

      <WebinarImage id={id} url={publicImageUrl(w.image_key)} writable={writable} />

      <WebinarForm
        id={id}
        readOnly={!writable}
        initial={{
          title: w.title,
          instructor: w.instructor,
          startsAt: dateToKstLocal(w.starts_at),
          recruitmentStart: dateToKstLocal(w.recruitment_start),
          recruitmentEnd: dateToKstLocal(w.recruitment_end),
          chatUrl: w.chat_url ?? "",
          completionText: w.completion_text,
          smsTemplate: w.sms_template,
          status: w.status,
        }}
      />
    </div>
  );
}
