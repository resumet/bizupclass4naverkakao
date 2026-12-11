import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { loadApplyContext } from "@/lib/repo/applicant";
import { recruitState } from "@/lib/recruit";
import { getSetting } from "@/lib/settings";
import { formatKstFriendly } from "@/lib/time";
import { formatPhone } from "@/lib/phone";
import { landingUrl } from "@/lib/utm";
import { SiteFooter } from "@/components/SiteFooter";
import { ApplyForm } from "./ApplyForm";

export const metadata = { title: "웨비나 신청", robots: { index: false } };

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await loadApplyContext(slug);
  if (!ctx) redirect(`/w/${slug}`);

  const dup = await db()`select 1 from applications where webinar_id = ${ctx.webinarId} and user_id = ${ctx.userId}`;
  if (dup.length > 0) redirect(`/w/${slug}/done?already=1`);

  const state = recruitState(ctx.webinar, ctx.landingStatus);
  if (state !== "open") redirect(landingUrl("", slug, ctx.utm, state));

  const privacy = await getSetting("privacy");
  const footer = await getSetting("footer");

  return (
    <div className="min-h-dvh bg-gray-50">
      <main className="mx-auto max-w-[640px] bg-white px-5 py-8">
        <p className="text-sm text-gray-500">무료 웨비나 신청</p>
        <h1 className="mt-1 text-xl font-bold">{ctx.webinar.title}</h1>
        <p className="mt-1 text-sm text-gray-600">
          {formatKstFriendly(ctx.webinar.starts_at)}
          {ctx.webinar.instructor && ` · ${ctx.webinar.instructor}`}
        </p>
        <ApplyForm
          slug={slug}
          defaultName={ctx.userName ?? ctx.lastName ?? ""}
          defaultPhone={formatPhone(ctx.userPhone ?? ctx.lastPhone)}
          nameLocked={!!ctx.userName}
          phoneLocked={!!ctx.userPhone}
          collectionNotice={privacy.collectionNotice}
          privacyUrl={footer.privacyUrl}
          buttonColor={ctx.buttonColor}
          buttonTextColor={ctx.buttonTextColor}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
