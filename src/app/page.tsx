import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-gray-50">
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-center justify-center gap-3 bg-white px-5 py-16 text-center">
        <h1 className="text-2xl font-bold">ATOZ</h1>
        <p className="text-gray-600">무료 웨비나 신청 페이지입니다.</p>
        <p className="text-sm text-gray-500">안내받으신 웨비나 신청 링크로 접속해 주세요.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
