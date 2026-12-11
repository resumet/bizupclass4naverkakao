/**
 * 외부 문자 업체 어댑터 인터페이스.
 * 업체 선정 후 이 인터페이스를 구현한 파일을 추가하고 providers.ts 에 등록한다.
 */
export type SendInput = {
  to: string; // 01012345678
  from: string | undefined;
  body: string;
  /** 업체가 지원하면 멱등키로 전달 (중복 발송 방지) */
  idempotencyKey: string;
};

export type SendResult =
  /** 업체가 요청을 접수함. delivered=true 면 즉시 발송 성공 확정 */
  | { kind: "accepted"; messageId: string; delivered?: boolean }
  /** 업체가 명확히 거절 (retryable 이면 재시도 가능) */
  | { kind: "rejected"; code: string; message: string; retryable: boolean }
  /** 타임아웃 등 결과를 알 수 없음 → 무조건 재발송하지 않고 상태 조회로 확인 */
  | { kind: "unknown"; code: string; message: string };

export type StatusResult = "delivered" | "failed" | "pending" | "not_found";

export type WebhookEvent = { messageId: string; status: "delivered" | "failed"; code?: string };

export interface SmsProvider {
  name: string;
  send(input: SendInput): Promise<SendResult>;
  /** 멱등키/메시지ID 로 결과 조회 (지원 시) */
  queryStatus?(args: { idempotencyKey: string; messageId: string | null }): Promise<StatusResult>;
  /** 발송 결과 콜백 파싱 + 서명 검증 (지원 시). 서명이 틀리면 throw */
  parseWebhook?(req: Request, rawBody: string): Promise<WebhookEvent[]>;
}
