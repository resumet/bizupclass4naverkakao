import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readApplicantToken } from "@/lib/session";
import { formatKstFriendly } from "@/lib/time";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "신청 완료", robots: { index: false } };

export default async function DonePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ already?: string }>;
}) {
  const { slug } = await params;
  const { already } = await searchParams;
  const tok = await readApplicantToken();
  if (!tok) redirect(`/w/${slug}`);

  const rows = await db()`
    select w.title, w.starts_at, w.instructor, w.chat_url, w.completion_text, a.status
      from landing_pages l
      join webinars w on w.id = l.webinar_id
      join applications a on a.webinar_id = w.id and a.user_id = ${tok.uid}
     where l.slug = ${slug}
  `;
  const r = rows[0];
  if (!r || r.status !== "applied") redirect(`/w/${slug}`);

  return (
    <div className="min-h-dvh bg-gray-50">
      <main className="mx-auto max-w-[640px] space-y-6 bg-white px-5 py-10 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-green-100 text-3xl" aria-hidden>
          ✓
        </div>
        <div>
          <h1 className="text-xl font-bold">{already ? "이미 신청하신 웨비나입니다" : "신청이 완료되었습니다"}</h1>
          <p className="mt-2 font-medium">{r.title}</p>
          <p className="text-sm text-gray-600">
            {formatKstFriendly(r.starts_at)}
            {r.instructor && ` · ${r.instructor}`}
          </p>
        </div>
        {r.completion_text && (
          <p className="rounded-lg bg-gray-50 p-4 text-left text-sm whitespace-pre-line text-gray-700">{r.completion_text}</p>
        )}
        {r.chat_url && (
          <a
            href={r.chat_url}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-xl bg-[#FEE500] py-4 text-lg font-bold text-[#191919]"
          >
            오픈채팅방 입장하기
          </a>
        )}
        <p className="text-xs text-gray-500">신청 안내 문자가 곧 발송됩니다. 문자를 받지 못하셨다면 운영자에게 문의해 주세요.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
