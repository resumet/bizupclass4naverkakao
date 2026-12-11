import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "관리자 로그인", robots: { index: false } };

export default async function AdminLogin() {
  if (await getAdmin()) redirect("/admin/webinars");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-gray-200 bg-white p-6">
        <div>
          <h1 className="text-xl font-bold">ATOZ 관리자</h1>
          <p className="text-sm text-gray-500">무료 웨비나 랜딩 · 신청자 관리</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
