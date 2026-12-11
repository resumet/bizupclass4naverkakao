// 시간은 DB 에 UTC(timestamptz) 로 저장하고 화면에는 KST 로 표시한다.
const KST = "Asia/Seoul";

function toDate(d: Date | string): Date {
  return typeof d === "string" ? new Date(d) : d;
}

export function formatKst(d: Date | string | null | undefined, withTime = true): string {
  if (!d) return "-";
  const date = toDate(d);
  if (Number.isNaN(date.getTime())) return "-";
  const shifted = new Date(date.getTime() + 9 * 3600 * 1000).toISOString();
  return withTime ? `${shifted.slice(0, 10)} ${shifted.slice(11, 16)}` : shifted.slice(0, 10);
}

/** 사람이 읽기 좋은 한국어 일시 (예: 12월 20일 (토) 오후 8:00) */
export function formatKstFriendly(d: Date | string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(toDate(d));
}

/** <input type="datetime-local"> 값(KST 기준) → Date */
export function kstLocalToDate(local: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(local)) throw new Error("잘못된 일시 형식");
  const withSec = local.length === 16 ? `${local}:00` : local;
  const d = new Date(`${withSec}+09:00`);
  if (Number.isNaN(d.getTime())) throw new Error("잘못된 일시");
  return d;
}

/** Date → <input type="datetime-local"> 값(KST) */
export function dateToKstLocal(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = toDate(d);
  return new Date(date.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16);
}

/** "YYYY-MM-DD"(KST 날짜) → 해당 일 00:00 KST 의 Date */
export function kstDateStart(ymd: string | null | undefined): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T00:00:00+09:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
