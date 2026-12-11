import { notFound } from "next/navigation";
import { kakaoMode } from "@/lib/kakao";

export const metadata = { title: "가상 카카오 로그인", robots: { index: false } };

/** 프로토타입 전용 가상 카카오 인증 화면 (KAKAO_MOCK=1 일 때만) */
export default async function MockKakao({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (kakaoMode() !== "mock") notFound();
  const { state } = await searchParams;
  if (!state) notFound();

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="rounded-xl bg-[#FEE500] p-4 text-center text-[#191919]">
        <p className="text-lg font-bold">카카오 로그인 (가상)</p>
        <p className="mt-1 text-xs">실제 카카오와 연결되지 않은 테스트용 화면입니다.</p>
      </div>
      <form action="/auth/kakao/mock/authorize" method="get" className="flex flex-col gap-3">
        <input type="hidden" name="state" value={state} />
        <label className="flex flex-col gap-1 text-sm">
          카카오 회원번호(숫자)
          <input name="kakaoId" required pattern="[0-9]{1,20}" defaultValue="1000001" className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          이름 (비우면 &quot;제공 안 됨&quot;으로 처리)
          <input name="name" defaultValue="홍길동" className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          전화번호 (비우면 &quot;제공 안 됨&quot;으로 처리)
          <input name="phone" defaultValue="010-1234-5678" className="input" />
        </label>
        <button className="rounded-lg bg-[#FEE500] py-3 font-semibold text-[#191919]">동의하고 계속하기</button>
        <button name="cancel" value="1" className="rounded-lg border border-gray-300 py-3 text-sm">
          취소
        </button>
      </form>
    </main>
  );
}
