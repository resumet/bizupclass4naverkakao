import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms/template";
import { dateToKstLocal } from "@/lib/time";
import { WebinarForm } from "../WebinarForm";

export const metadata = { title: "새 웨비나" };

export default async function NewWebinar() {
  await requireAdminPage("content:write");
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 86400_000);
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/webinars" className="text-sm text-gray-500">
        ← 웨비나 목록
      </Link>
      <h1 className="text-xl font-bold">새 웨비나</h1>
      <WebinarForm
        initial={{
          title: "",
          instructor: "",
          startsAt: dateToKstLocal(week).slice(0, 11) + "20:00",
          recruitmentStart: dateToKstLocal(now),
          recruitmentEnd: dateToKstLocal(week).slice(0, 11) + "19:00",
          chatUrl: "",
          completionText: "신청해 주셔서 감사합니다.\n아래 버튼을 눌러 오픈채팅방에 꼭 입장해 주세요. 강의 링크는 오픈채팅방에서 안내됩니다.",
          smsTemplate: DEFAULT_SMS_TEMPLATE,
          status: "draft",
        }}
      />
    </div>
  );
}
