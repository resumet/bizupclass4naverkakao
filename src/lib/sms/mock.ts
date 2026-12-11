import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "../env";
import { hmacHex, safeEqual } from "../crypto";
import type { SmsProvider, WebhookEvent } from "./types";

/**
 * 가상 문자 업체 (실제 발송 없음).
 * 테스트 규칙: 수신번호 끝자리
 *  - 0000 → 영구 실패(rejected)
 *  - 1111 → 일시 실패(retryable)
 *  - 9999 → 타임아웃(unknown) → 상태 조회 시 not_found → 같은 멱등키로 재시도
 *  - 그 외 → 접수 후 상태 조회 시 delivered
 */
const sent = new Map<string, string>(); // idempotencyKey → messageId (프로세스 메모리, 데모용)
const timedOut = new Set<string>();

export const mockProvider: SmsProvider = {
  name: "mock",
  async send({ to, body, idempotencyKey }) {
    if (to.endsWith("0000")) return { kind: "rejected", code: "INVALID_NUMBER", message: "수신 불가 번호", retryable: false };
    if (to.endsWith("1111")) return { kind: "rejected", code: "TEMP_UNAVAILABLE", message: "일시 장애", retryable: true };
    if (to.endsWith("9999") && !timedOut.has(idempotencyKey)) {
      timedOut.add(idempotencyKey);
      return { kind: "unknown", code: "TIMEOUT", message: "응답 시간 초과" };
    }
    const existing = sent.get(idempotencyKey);
    if (existing) return { kind: "accepted", messageId: existing };
    const messageId = `mock-${randomUUID()}`;
    sent.set(idempotencyKey, messageId);
    // 전화번호/본문은 로그에 남기지 않음
    console.info(`[sms:mock] accepted ${messageId} (len=${body.length})`);
    return { kind: "accepted", messageId };
  },
  async queryStatus({ idempotencyKey, messageId }) {
    if (messageId && messageId.startsWith("mock-")) return "delivered";
    return sent.has(idempotencyKey) ? "delivered" : "not_found";
  },
  async parseWebhook(req, rawBody) {
    // 서명: HMAC-SHA256(SMS_WEBHOOK_SECRET, rawBody) hex → X-Signature
    const secret = env.smsWebhookSecret;
    const sig = req.headers.get("x-signature") ?? "";
    if (!secret || !safeEqual(hmacHex(secret, rawBody), sig)) throw new Error("bad signature");
    const data = JSON.parse(rawBody) as { events?: WebhookEvent[] };
    return (data.events ?? []).filter(
      (e) => typeof e.messageId === "string" && (e.status === "delivered" || e.status === "failed"),
    );
  },
};
