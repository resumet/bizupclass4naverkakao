import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { getOrigin } from "@/lib/origin";
import { LandingForm } from "../LandingForm";

export const metadata = { title: "새 랜딩" };

export default async function NewLanding({ searchParams }: { searchParams: Promise<{ webinar?: string }> }) {
  await requireAdminPage("content:write");
  const sp = await searchParams;
  const webinars = await db()`select id, title from webinars where status <> 'archived' order by starts_at desc`;
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/landings" className="text-sm text-gray-500">
        ← 랜딩 목록
      </Link>
      <h1 className="text-xl font-bold">새 랜딩페이지</h1>
      <p className="text-sm text-gray-500">생성 후 상세 이미지를 업로드할 수 있습니다.</p>
      <LandingForm
        origin={await getOrigin()}
        webinars={webinars.map((w) => ({ id: w.id, title: w.title }))}
        initial={{
          webinarId: webinars.some((w) => w.id === sp.webinar) ? sp.webinar! : "",
          slug: "",
          name: "",
          status: "private",
          headline: "",
          showTitle: true,
          showDatetime: true,
          buttonText: "무료로 신청하기",
          buttonColor: "#FEE500",
          buttonTextColor: "#191919",
          stickyButton: true,
        }}
      />
    </div>
  );
}
