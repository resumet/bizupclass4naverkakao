import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { getOrigin } from "@/lib/origin";
import { publicImageUrl } from "@/lib/storage";
import { ActionButton } from "@/components/admin/ActionButton";
import { CopyButton } from "@/components/admin/CopyButton";
import { LandingForm } from "../LandingForm";
import { ImageManager } from "./ImageManager";

export const metadata = { title: "랜딩 편집" };

export default async function EditLanding({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sql = db();
  const l = (await sql`select * from landing_pages where id = ${id}`)[0];
  if (!l) notFound();
  const webinars = await sql`select id, title from webinars where status <> 'archived' or id = ${l.webinar_id} order by starts_at desc`;
  const images = await sql`select id, storage_key, alt_text, width, height from landing_images where landing_id = ${id} order by sort_order, created_at`;
  const applicants = (await sql`select count(*)::int as n from applications where landing_id = ${id}`)[0].n;
  const origin = await getOrigin();
  const writable = can(admin, "content:write");
  const url = `${origin}/w/${l.slug}`;

  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/admin/landings" className="text-sm text-gray-500">
        ← 랜딩 목록
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">{l.name}</h1>
        <code className="text-sm text-gray-500">{url}</code>
        <CopyButton text={url} label="URL 복사" />
        <div className="ml-auto flex flex-wrap gap-2">
          <a href={`/w/${l.slug}?preview=1`} target="_blank" rel="noopener" className="btn">
            미리보기
          </a>
          <Link href={`/admin/utm?landing=${id}`} className="btn">
            UTM 링크
          </Link>
          {writable && (
            <>
              <ActionButton
                url={`/api/admin/landings/${id}/duplicate`}
                label="복제"
                confirm="이 랜딩을 복제할까요?"
                redirectFromResult="/admin/landings/"
              />
              {applicants === 0 && (
                <ActionButton
                  method="DELETE"
                  url={`/api/admin/landings/${id}`}
                  label="삭제"
                  className="btn-danger"
                  confirm="랜딩과 이미지, UTM 링크를 영구 삭제할까요?"
                  redirectTo="/admin/landings"
                />
              )}
            </>
          )}
        </div>
      </div>

      <LandingForm
        id={id}
        origin={origin}
        readOnly={!writable}
        webinars={webinars.map((w) => ({ id: w.id, title: w.title }))}
        initial={{
          webinarId: l.webinar_id,
          slug: l.slug,
          name: l.name,
          status: l.status,
          headline: l.headline ?? "",
          showTitle: l.show_title,
          showDatetime: l.show_datetime,
          buttonText: l.button_text,
          buttonColor: l.button_color,
          buttonTextColor: l.button_text_color,
          stickyButton: l.sticky_button,
        }}
      />

      <ImageManager
        // 서버 데이터가 바뀌면(업로드/삭제/저장 후 refresh) 로컬 편집 상태를 초기화
        key={images.map((i) => `${i.id}:${i.alt_text}`).join("|")}
        landingId={id}
        writable={writable}
        images={images.map((i) => ({
          id: i.id,
          url: publicImageUrl(i.storage_key)!,
          alt: i.alt_text,
          width: i.width,
          height: i.height,
        }))}
      />
    </div>
  );
}
