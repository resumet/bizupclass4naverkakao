import Link from "next/link";

export const metadata = { title: "인증 오류", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  expired: "인증 요청이 만료되었거나 이미 사용되었습니다. 신청 페이지에서 다시 시도해 주세요.",
};

export default async function AuthError({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold">인증을 완료하지 못했습니다</h1>
      <p className="text-gray-600">{MESSAGES[code ?? ""] ?? "알 수 없는 오류가 발생했습니다. 다시 시도해 주세요."}</p>
      <p className="text-sm text-gray-500">
        같은 브라우저에서 신청 버튼을 눌러 다시 진행해 주세요. 문제가 계속되면 운영자에게 문의해 주세요.
      </p>
      <Link href="/" className="text-sm underline">
        처음으로
      </Link>
    </main>
  );
}
