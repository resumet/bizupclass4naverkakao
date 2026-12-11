import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { siteOrigin } from "@/lib/http";
import { authorizeUrl, kakaoMode } from "@/lib/kakao";
import { hit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { recruitState } from "@/lib/recruit";
import { OAUTH_COOKIE, OAUTH_TTL_SEC, cookieOptions } from "@/lib/session";
import { extractUtm, landingUrl } from "@/lib/utm";

/**
 * 신청 컨텍스트(랜딩 + 유입 정보)를 서버에 임시 저장하고 카카오 인증으로 이동.
 * 일회성 state 는 해시만 DB 에 저장하고, 브라우저 바인딩용 session_ref 는 HttpOnly 쿠키로 보관한다.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  const slug = url.searchParams.get("slug") ?? "";
  const utm = extractUtm(url.searchParams);
  const back = (reason: string) => NextResponse.redirect(landingUrl(origin, slug, utm, reason), 303);

  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return NextResponse.redirect(`${origin}/`, 303);

  if (!(await hit("oauth-start", clientIp(req), 120, 60))) return back("rate_limited");
  if (kakaoMode() === "unconfigured") return back("auth_unavailable");

  const sql = db();
  const rows = await sql`
    select l.id as landing_id, l.status as landing_status, w.status, w.recruitment_start, w.recruitment_end
      from landing_pages l join webinars w on w.id = l.webinar_id
     where l.slug = ${slug}
  `;
  const row = rows[0];
  if (!row) return NextResponse.redirect(`${origin}/`, 303);
  const state = recruitState(row as never, row.landing_status);
  if (state !== "open") return back(state);

  // tid 는 해당 랜딩 소속인 경우에만 연결 (보관된 링크도 실제 파라미터는 기록)
  let utmLinkId: string | null = null;
  if (utm.tid) {
    const l = await sql`select id from utm_links where tid = ${utm.tid} and landing_id = ${row.landing_id}`;
    utmLinkId = l[0]?.id ?? null;
    if (!utmLinkId) delete utm.tid;
  }

  const stateToken = randomToken(32);
  const sessionRef = randomToken(32);
  await sql`
    insert into oauth_states (state_hash, session_ref_hash, landing_id, utm_link_id, utm, expires_at)
    values (${sha256(stateToken)}, ${sha256(sessionRef)}, ${row.landing_id}, ${utmLinkId},
            ${sql.json(utm as never)}, now() + make_interval(secs => ${OAUTH_TTL_SEC}))
  `;
  // 만료된 state 정리 (가끔)
  if (Math.random() < 0.05) await sql`delete from oauth_states where expires_at < now() - interval '1 day'`;

  const res = NextResponse.redirect(authorizeUrl(origin, stateToken), 303);
  res.cookies.set(OAUTH_COOKIE, sessionRef, cookieOptions(OAUTH_TTL_SEC, "/auth/kakao"));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
