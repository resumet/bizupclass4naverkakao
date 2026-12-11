import "server-only";
import { db, type Tx } from "../db";
import { renderSmsTemplate } from "../sms/template";
import { randomUUID } from "node:crypto";

type WebinarForSms = {
  title: string;
  starts_at: Date;
  instructor: string;
  chat_url: string | null;
  sms_template: string;
};

/** 문자 outbox 등록 (호출 측 트랜잭션 안에서) */
export async function enqueueSms(
  tx: Tx,
  args: {
    applicationId: string;
    kind: "initial" | "resend";
    name: string | null;
    phone: string | null;
    webinar: WebinarForSms;
    requestedBy?: string | null;
  },
) {
  const body = renderSmsTemplate(args.webinar.sms_template, {
    name: args.name,
    title: args.webinar.title,
    startsAt: args.webinar.starts_at,
    instructor: args.webinar.instructor,
    chatUrl: args.webinar.chat_url,
  });
  // 최초 발송은 신청당 1건으로 고정 (unique 멱등키) → 재시도/동시 요청에도 1회
  const key = args.kind === "initial" ? `app:${args.applicationId}:initial` : `app:${args.applicationId}:resend:${randomUUID()}`;
  const rows = await tx`
    insert into sms_messages (application_id, kind, to_phone, body, idempotency_key, requested_by)
    values (${args.applicationId}, ${args.kind}, ${args.phone}, ${body}, ${key}, ${args.requestedBy ?? null})
    on conflict (idempotency_key) do nothing
    returning id
  `;
  return rows[0]?.id as string | undefined;
}

export type CreateResult =
  | { status: "created"; applicationId: string; smsId: string | undefined }
  | { status: "duplicate"; applicationId: string };

/**
 * 신청 저장 + 동의 기록 + 문자 outbox 등록을 하나의 트랜잭션으로 처리.
 * 중복(웨비나+사용자)은 UNIQUE 제약으로 차단되며, 이 경우 기존 기록을 덮어쓰지 않고 문자도 등록하지 않는다.
 */
export async function createApplication(args: {
  userId: string;
  webinarId: string;
  landingId: string;
  utmLinkId: string | null;
  utm: Record<string, string | undefined>;
  name: string;
  phone: string;
  policyVersion: string;
  consents: { purpose: "privacy_collection" | "webinar_sms" | "marketing"; agreed: boolean }[];
}): Promise<CreateResult> {
  return db().begin(async (tx) => {
    const ins = await tx`
      insert into applications (user_id, webinar_id, landing_id, utm_link_id, tid,
        utm_source, utm_medium, utm_campaign, utm_content, utm_term, name, phone)
      values (${args.userId}, ${args.webinarId}, ${args.landingId}, ${args.utmLinkId}, ${args.utm.tid ?? null},
        ${args.utm.utm_source ?? null}, ${args.utm.utm_medium ?? null}, ${args.utm.utm_campaign ?? null},
        ${args.utm.utm_content ?? null}, ${args.utm.utm_term ?? null}, ${args.name}, ${args.phone})
      on conflict (webinar_id, user_id) do nothing
      returning id
    `;
    if (ins.length === 0) {
      const ex = await tx`select id from applications where webinar_id = ${args.webinarId} and user_id = ${args.userId}`;
      return { status: "duplicate", applicationId: ex[0].id as string };
    }
    const applicationId = ins[0].id as string;

    for (const c of args.consents) {
      await tx`
        insert into consents (user_id, application_id, purpose, policy_version, agreed)
        values (${args.userId}, ${applicationId}, ${c.purpose}, ${args.policyVersion}, ${c.agreed})
      `;
    }

    // users 의 이름/전화번호는 카카오가 제공한 값만 보관한다 (직접 입력값은 신청 스냅샷에만 저장)
    const w = await tx<WebinarForSms[]>`
      select title, starts_at, instructor, chat_url, sms_template from webinars where id = ${args.webinarId}
    `;
    const smsId = await enqueueSms(tx, {
      applicationId,
      kind: "initial",
      name: args.name,
      phone: args.phone,
      webinar: w[0],
    });
    return { status: "created", applicationId, smsId };
  });
}
