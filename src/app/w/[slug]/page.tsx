import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";
import { getLandingBySlug } from "@/lib/repo/landing";
import { recruitState, type RecruitState } from "@/lib/recruit";
import { formatKstFriendly } from "@/lib/time";
import { extractUtm, utmToQuery } from "@/lib/utm";
import { SiteFooter } from "@/components/SiteFooter";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const l = await getLandingBySlug(slug);
  if (!l || l.status !== "published") return { title: "ATOZ", robots: { index: false } };
  return {
    title: l.headline || l.webinar.title,
    description: `${l.webinar.title} · ${formatKstFriendly(l.webinar.starts_at)}`,
    openGraph: { title: l.headline || l.webinar.title, images: l.images[0] ? [l.images[0].url] : undefined },
  };
}

const NOTICES: Record<string, string> = {
  auth_cancelled: "카카오 인증이 취소되었습니다. 신청하려면 다시 버튼을 눌러 주세요.",
  auth_failed: "카카오 인증 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
  auth_unavailable: "현재 신청 기능을 사용할 수 없습니다. 운영자에게 문의해 주세요.",
  rate_limited: "요청이 많아 잠시 후 다시 시도해 주세요.",
  closed: "모집이 마감되었습니다.",
  not_started: "아직 모집 기간이 아닙니다.",
  unavailable: "현재 신청할 수 없는 웨비나입니다.",
};

export default async function LandingPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const landing = await getLandingBySlug(slug);
  if (!landing || landing.status === "archived") notFound();

  // 비공개 랜딩은 관리자 미리보기만 허용
  const isPreview = sp.preview === "1";
  if (landing.status !== "published") {
    if (!isPreview || !(await getAdmin())) notFound();
  }

  const w = landing.webinar;
  const state = recruitState(w, landing.status);
  const utm = extractUtm(new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))));
  const q = utmToQuery(utm);
  const applyHref = `/auth/kakao/start?slug=${landing.slug}${q ? `&${q.slice(1)}` : ""}`;
  const notice = typeof sp.notice === "string" ? NOTICES[sp.notice] : undefined;

  return (
    <div className="min-h-dvh bg-gray-50">
      {isPreview && (
        <div className="sticky top-0 z-30 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          관리자 미리보기 · {landing.status === "published" ? "공개" : "비공개"} 랜딩
        </div>
      )}
      <main className="mx-auto max-w-[640px] bg-white shadow-sm">
        {notice && (
          <div role="alert" className="bg-red-50 px-4 py-3 text-center text-sm text-red-700">
            {notice}
          </div>
        )}

        {(landing.show_title || landing.show_datetime) && (
          <header className="space-y-1 px-5 pt-6 pb-4 text-center">
            {landing.show_title && <h1 className="text-xl font-bold">{landing.headline || w.title}</h1>}
            {landing.show_datetime && (
              <p className="text-sm text-gray-600">
                {formatKstFriendly(w.starts_at)}
                {w.instructor && ` · ${w.instructor}`}
              </p>
            )}
          </header>
        )}

        <div>
          {landing.images.map((img, i) => (
            // 외부 객체 저장소 이미지를 원본 비율 그대로 표시
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.id}
              src={img.url}
              alt={img.alt}
              width={img.width ?? undefined}
              height={img.height ?? undefined}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
              decoding="async"
              className="block h-auto w-full"
            />
          ))}
        </div>

        <section className="px-5 py-8">
          <CtaButton landing={landing} state={state} href={applyHref} preview={isPreview && landing.status !== "published"} />
        </section>
      </main>

      {landing.sticky_button && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto max-w-[640px]">
            <CtaButton landing={landing} state={state} href={applyHref} preview={isPreview && landing.status !== "published"} />
          </div>
        </div>
      )}

      <div className={landing.sticky_button ? "pb-24" : ""}>
        <SiteFooter />
      </div>
    </div>
  );
}

function CtaButton({
  landing,
  state,
  href,
  preview,
}: {
  landing: { button_text: string; button_color: string; button_text_color: string; webinar: { recruitment_start: Date } };
  state: RecruitState;
  href: string;
  preview: boolean;
}) {
  const base = "block w-full rounded-xl py-4 text-center text-lg font-bold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gray-900";
  if (state !== "open" || preview) {
    const label = preview
      ? "미리보기에서는 신청할 수 없습니다"
      : state === "not_started"
        ? `${formatKstFriendly(landing.webinar.recruitment_start)} 모집 시작`
        : state === "closed"
          ? "모집이 마감되었습니다"
          : "현재 신청할 수 없습니다";
    return (
      <button type="button" disabled aria-disabled="true" className={`${base} cursor-not-allowed bg-gray-300 text-gray-600`}>
        {label}
      </button>
    );
  }
  return (
    <a
      href={href}
      rel="nofollow"
      className={`${base} active:scale-[0.99]`}
      style={{ backgroundColor: landing.button_color, color: landing.button_text_color }}
    >
      {landing.button_text}
    </a>
  );
}
