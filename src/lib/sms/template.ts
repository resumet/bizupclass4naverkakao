import { formatKstFriendly } from "../time";

export const TEMPLATE_VARS = ["이름", "웨비나명", "강의일시", "강사명", "단톡방링크"] as const;

export const DEFAULT_SMS_TEMPLATE = `[ATOZ] {{이름}}님, 무료 웨비나 신청이 완료되었습니다.

■ {{웨비나명}}
■ 일시: {{강의일시}}
■ 강사: {{강사명}}

아래 오픈채팅방에 입장해 주세요.
{{단톡방링크}}`;

export function renderSmsTemplate(
  template: string,
  v: { name: string | null; title: string; startsAt: Date | string; instructor: string; chatUrl: string | null },
): string {
  const map: Record<string, string> = {
    이름: v.name ?? "",
    웨비나명: v.title,
    강의일시: formatKstFriendly(v.startsAt),
    강사명: v.instructor,
    단톡방링크: v.chatUrl ?? "",
  };
  return (template || DEFAULT_SMS_TEMPLATE).replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (m, k: string) => map[k] ?? m).trim();
}
