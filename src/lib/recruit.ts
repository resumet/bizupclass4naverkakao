export type RecruitState = "open" | "not_started" | "closed" | "unavailable";

/** 신청 가능 여부 판단 (랜딩 공개 + 웨비나 모집중 + 모집 기간 내) */
export function recruitState(
  w: { status: string; recruitment_start: Date | string; recruitment_end: Date | string },
  landingStatus: string,
  now = new Date(),
): RecruitState {
  if (landingStatus !== "published") return "unavailable";
  if (w.status === "closed" || w.status === "archived") return "closed";
  if (w.status !== "recruiting") return "unavailable";
  if (now < new Date(w.recruitment_start)) return "not_started";
  if (now >= new Date(w.recruitment_end)) return "closed";
  return "open";
}

export const WEBINAR_STATUS_LABEL: Record<string, string> = {
  draft: "초안",
  recruiting: "모집중",
  closed: "마감",
  archived: "보관",
};

export const LANDING_STATUS_LABEL: Record<string, string> = {
  private: "비공개",
  published: "공개",
  archived: "보관",
};

export const SMS_STATUS_LABEL: Record<string, string> = {
  pending: "대기",
  requested: "요청성공",
  delivered: "발송성공",
  failed: "실패",
  unknown: "확인불가",
  cancelled: "취소",
  none: "없음",
};

export const APPLICATION_STATUS_LABEL: Record<string, string> = {
  applied: "신청",
  cancelled: "취소",
  deleted: "개인정보 삭제",
};
