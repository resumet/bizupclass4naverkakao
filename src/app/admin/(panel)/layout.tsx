import Link from "next/link";
import { requireAdminPage, ROLE_LABEL } from "@/lib/admin-auth";
import { kakaoMode } from "@/lib/kakao";
import { env } from "@/lib/env";
import { AdminNav } from "./AdminNav";
import { LogoutButton } from "./LogoutButton";

export const metadata = { title: { default: "관리자", template: "%s | ATOZ 관리자" }, robots: { index: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const mode = kakaoMode();
  const warnings: string[] = [];
  if (mode === "mock") warnings.push("가상 카카오 인증(KAKAO_MOCK=1) 사용 중");
  if (mode === "unconfigured") warnings.push("카카오 앱 키 미설정 — 신청 불가");
  if (env.smsProvider === "mock") warnings.push("가상 문자 발송(mock) 사용 중 — 실제 문자 미발송");
  if (env.storageDriver === "local") warnings.push("로컬 이미지 저장소 사용 중 (개발 전용)");

  return (
    <div className="min-h-dvh bg-gray-50">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin/webinars" className="text-lg font-bold">
            ATOZ 관리자
          </Link>
          <AdminNav />
          <div className="ml-auto flex items-center gap-3 text-sm text-gray-600">
            <span>
              {admin.name} <span className="text-gray-400">({ROLE_LABEL[admin.role]})</span>
            </span>
            <LogoutButton />
          </div>
        </div>
        {warnings.length > 0 && (
          <div className="bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">{warnings.join(" · ")}</div>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
