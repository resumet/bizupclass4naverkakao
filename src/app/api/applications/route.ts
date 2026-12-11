import { after } from "next/server";
import { z } from "zod";
import { ApiError, assertSameOrigin, json, readJson, route } from "@/lib/http";
import { limitByIp } from "@/lib/rate-limit";
import { loadApplyContext } from "@/lib/repo/applicant";
import { createApplication } from "@/lib/repo/applications";
import { recruitState } from "@/lib/recruit";
import { getSetting } from "@/lib/settings";
import { normalizePhone } from "@/lib/phone";
import { processOutbox } from "@/lib/sms/worker";
import { db } from "@/lib/db";

const bodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
  name: z.string().trim().max(30).optional().default(""),
  phone: z.string().trim().max(20).optional().default(""),
  consents: z.object({ privacy: z.boolean(), sms: z.boolean(), marketing: z.boolean() }),
});

/**
 * 신청 저장. 인증(카카오 세션) / 동의 / 모집 상태를 서버에서 검증한다.
 * 중복 신청은 DB UNIQUE(webinar_id, user_id) 로 차단되어 동시 요청에도 1건·문자 1회만 처리된다.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  await limitByIp(req, "apply", 60, 60);

  const body = bodySchema.parse(await readJson(req));
  // 신청 대상(랜딩/웨비나/유입)은 서명 쿠키 → 서버 저장 컨텍스트에서만 결정. slug 는 일치 확인용
  const ctx = await loadApplyContext(body.slug);
  if (!ctx) throw new ApiError(401, "session_expired", "인증이 만료되었습니다. 다시 신청해 주세요.");

  if (!body.consents.privacy || !body.consents.sms) {
    throw new ApiError(400, "consent_required", "필수 항목에 동의해 주세요.");
  }

  // 카카오에서 받은 값이 있으면 그 값을 우선 사용 (브라우저 입력 불신)
  const name = ctx.userName ?? body.name;
  const phone = ctx.userPhone ?? normalizePhone(body.phone);
  if (!name || name.length < 1) throw new ApiError(400, "invalid_name", "이름을 입력해 주세요.");
  if (!phone) throw new ApiError(400, "invalid_phone", "휴대전화번호를 정확히 입력해 주세요.");

  // 최신 모집 상태 재확인 (모집 종료 후 신규 신청 차단)
  const w = await db()`
    select w.status, w.recruitment_start, w.recruitment_end, l.status as landing_status
      from webinars w join landing_pages l on l.webinar_id = w.id where l.id = ${ctx.landingId}
  `;
  const state = recruitState(w[0] as never, w[0].landing_status);
  if (state !== "open") throw new ApiError(409, "not_open", "모집 기간이 아니거나 마감된 웨비나입니다.");

  const privacy = await getSetting("privacy");
  const result = await createApplication({
    userId: ctx.userId,
    webinarId: ctx.webinarId,
    landingId: ctx.landingId,
    utmLinkId: ctx.utmLinkId,
    utm: ctx.utm,
    name,
    phone,
    policyVersion: privacy.policyVersion,
    consents: [
      { purpose: "privacy_collection", agreed: true },
      { purpose: "webinar_sms", agreed: true },
      { purpose: "marketing", agreed: body.consents.marketing },
    ],
  });

  if (result.status === "duplicate") {
    return json({ error: "duplicate", message: "이미 신청하신 웨비나입니다." }, 409);
  }

  // 응답 후 즉시 발송 시도 (실패해도 신청은 보존, 크론이 재시도)
  if (result.smsId) {
    const smsId = result.smsId;
    after(async () => {
      try {
        await processOutbox({ ids: [smsId], limit: 1 });
      } catch (e) {
        console.error("[sms] immediate send failed:", e instanceof Error ? e.message : "unknown");
      }
    });
  }
  return json({ ok: true }, 201);
});
