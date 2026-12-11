import "server-only";
import { db } from "../db";
import { env } from "../env";
import { getProvider } from "./providers";

const MAX_ATTEMPTS = 3;
const BACKOFF_SEC = [0, 60, 300, 900];

type Row = {
  id: string;
  to_phone: string | null;
  body: string | null;
  idempotency_key: string;
  attempts: number;
};

/**
 * outbox 처리: pending 메시지를 잠금(SKIP LOCKED) 후 외부 API 호출.
 * - 동시에 여러 워커가 돌아도 한 메시지는 한 워커만 처리
 * - 결과 불명확(unknown)은 자동 재발송하지 않고 reconcile 에서 상태 조회로 확인
 */
export async function processOutbox(opts: { limit?: number; ids?: string[] } = {}) {
  const sql = db();
  const limit = opts.limit ?? 20;
  const ids = opts.ids ?? null;
  const provider = getProvider();

  const claimed = await sql<Row[]>`
    update sms_messages m
       set locked_until = now() + interval '2 minutes',
           attempts = m.attempts + 1,
           provider = ${provider.name},
           updated_at = now()
     where m.id in (
       select id from sms_messages
        where status = 'pending'
          and next_attempt_at <= now()
          and (locked_until is null or locked_until < now())
          ${ids ? sql`and id = any(${ids}::uuid[])` : sql``}
        order by created_at
        limit ${limit}
        for update skip locked
     )
    returning m.id, m.to_phone, m.body, m.idempotency_key, m.attempts
  `;

  let sentCount = 0;
  for (const m of claimed) {
    if (!m.to_phone || !m.body) {
      await sql`update sms_messages set status = 'failed', error_code = 'NO_RECIPIENT', error_message = '수신번호 없음',
                locked_until = null, updated_at = now() where id = ${m.id}`;
      continue;
    }
    let result;
    try {
      result = await provider.send({ to: m.to_phone, from: env.smsSender, body: m.body, idempotencyKey: m.idempotency_key });
    } catch (e) {
      // 네트워크 예외: 업체에 도달했는지 알 수 없으므로 unknown
      result = { kind: "unknown" as const, code: "EXCEPTION", message: e instanceof Error ? e.message.slice(0, 200) : "error" };
    }

    if (result.kind === "accepted") {
      sentCount++;
      await sql`
        update sms_messages
           set status = ${result.delivered ? "delivered" : "requested"},
               provider_message_id = ${result.messageId},
               error_code = null, error_message = null,
               sent_at = now(),
               delivered_at = ${result.delivered ? sql`now()` : null},
               locked_until = null, updated_at = now()
         where id = ${m.id}`;
    } else if (result.kind === "rejected" && result.retryable && m.attempts < MAX_ATTEMPTS) {
      const wait = BACKOFF_SEC[Math.min(m.attempts, BACKOFF_SEC.length - 1)];
      await sql`
        update sms_messages
           set status = 'pending', error_code = ${result.code}, error_message = ${result.message},
               next_attempt_at = now() + make_interval(secs => ${wait}),
               locked_until = null, updated_at = now()
         where id = ${m.id}`;
    } else if (result.kind === "rejected") {
      await sql`
        update sms_messages
           set status = 'failed', error_code = ${result.code}, error_message = ${result.message},
               locked_until = null, updated_at = now()
         where id = ${m.id}`;
    } else {
      await sql`
        update sms_messages
           set status = 'unknown', error_code = ${result.code}, error_message = ${result.message},
               locked_until = null, updated_at = now()
         where id = ${m.id}`;
    }
  }
  return { claimed: claimed.length, sent: sentCount };
}

/**
 * 결과 확인: requested/unknown 상태를 업체 상태 조회로 확정.
 * unknown 이고 업체가 "받은 적 없음(not_found)"이라고 확인한 경우에만 같은 멱등키로 재시도.
 */
export async function reconcile(limit = 50) {
  const provider = getProvider();
  if (!provider.queryStatus) return { checked: 0 };
  const sql = db();
  const rows = await sql<{ id: string; status: string; idempotency_key: string; provider_message_id: string | null; attempts: number }[]>`
    select id, status, idempotency_key, provider_message_id, attempts from sms_messages
     where status in ('requested', 'unknown') and updated_at < now() - interval '30 seconds'
       and provider = ${provider.name}
     order by updated_at limit ${limit}
  `;
  for (const r of rows) {
    let st;
    try {
      st = await provider.queryStatus({ idempotencyKey: r.idempotency_key, messageId: r.provider_message_id });
    } catch {
      continue;
    }
    if (st === "delivered") {
      await sql`update sms_messages set status = 'delivered', delivered_at = now(), updated_at = now() where id = ${r.id} and status = ${r.status}`;
    } else if (st === "failed") {
      await sql`update sms_messages set status = 'failed', error_code = coalesce(error_code, 'PROVIDER_FAILED'), updated_at = now() where id = ${r.id} and status = ${r.status}`;
    } else if (st === "not_found" && r.status === "unknown") {
      if (r.attempts < MAX_ATTEMPTS) {
        await sql`update sms_messages set status = 'pending', next_attempt_at = now(), updated_at = now() where id = ${r.id} and status = 'unknown'`;
      } else {
        await sql`update sms_messages set status = 'failed', error_code = 'NOT_DELIVERED', updated_at = now() where id = ${r.id} and status = 'unknown'`;
      }
    } else {
      await sql`update sms_messages set updated_at = now() where id = ${r.id}`;
    }
  }
  return { checked: rows.length };
}

/** 발송 결과 콜백 반영 */
export async function applyWebhookEvents(events: { messageId: string; status: "delivered" | "failed"; code?: string }[]) {
  const sql = db();
  const provider = getProvider();
  for (const e of events) {
    if (e.status === "delivered") {
      await sql`update sms_messages set status = 'delivered', delivered_at = now(), updated_at = now()
                 where provider = ${provider.name} and provider_message_id = ${e.messageId} and status in ('requested', 'unknown')`;
    } else {
      await sql`update sms_messages set status = 'failed', error_code = ${e.code ?? "PROVIDER_FAILED"}, updated_at = now()
                 where provider = ${provider.name} and provider_message_id = ${e.messageId} and status in ('requested', 'unknown')`;
    }
  }
}
