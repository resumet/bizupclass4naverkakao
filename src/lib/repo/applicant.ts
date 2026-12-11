import "server-only";
import { db } from "../db";
import { readApplicantToken } from "../session";
import type { UtmSnapshot } from "../utm";

/**
 * 카카오 인증 후 신청 컨텍스트 로드.
 * 쿠키(서명) → oauth_state(서버 저장) 순으로 확인하며, 브라우저가 보낸 ID 는 신뢰하지 않는다.
 */
export async function loadApplyContext(slug: string) {
  const tok = await readApplicantToken();
  if (!tok) return null;
  const rows = await db()`
    select s.id as osid, s.utm, s.utm_link_id, s.landing_id, l.slug, l.status as landing_status, l.webinar_id,
           l.button_color, l.button_text_color,
           u.id as user_id, u.name as user_name, u.phone as user_phone,
           w.title, w.starts_at, w.instructor, w.status, w.recruitment_start, w.recruitment_end
      from oauth_states s
      join landing_pages l on l.id = s.landing_id
      join webinars w on w.id = l.webinar_id
      join users u on u.id = s.user_id
     where s.id = ${tok.osid} and s.user_id = ${tok.uid} and s.consumed_at is not null
       and s.created_at > now() - interval '2 hours'
  `;
  const r = rows[0];
  if (!r || r.slug !== slug) return null;
  // 카카오 미제공 항목은 직전 신청 때 직접 입력한 값으로 미리 채움 (수정 가능)
  const last = (
    await db()`
      select name, phone from applications
       where user_id = ${r.user_id} and pii_deleted_at is null order by applied_at desc limit 1`
  )[0];
  return {
    lastName: (last?.name as string | null) ?? null,
    lastPhone: (last?.phone as string | null) ?? null,
    oauthStateId: r.osid as string,
    userId: r.user_id as string,
    userName: r.user_name as string | null,
    userPhone: r.user_phone as string | null,
    landingId: r.landing_id as string,
    landingStatus: r.landing_status as string,
    webinarId: r.webinar_id as string,
    utmLinkId: r.utm_link_id as string | null,
    utm: r.utm as UtmSnapshot,
    buttonColor: r.button_color as string,
    buttonTextColor: r.button_text_color as string,
    webinar: {
      title: r.title as string,
      starts_at: r.starts_at as Date,
      instructor: r.instructor as string,
      status: r.status as string,
      recruitment_start: r.recruitment_start as Date,
      recruitment_end: r.recruitment_end as Date,
    },
  };
}
