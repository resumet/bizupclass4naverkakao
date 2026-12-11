import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { siteOrigin } from "@/lib/http";
import { exchangeAndFetchProfile } from "@/lib/kakao";
import { APPLICANT_COOKIE, OAUTH_COOKIE, cookieOptions, createApplicantToken } from "@/lib/session";
import { landingUrl, type UtmSnapshot } from "@/lib/utm";

function errorPage(origin: string, code: string) {
  return NextResponse.redirect(`${origin}/auth/error?code=${code}`, 303);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const kakaoError = url.searchParams.get("error");

  const sessionRef = (await cookies()).get(OAUTH_COOKIE)?.value;
  if (!state || !sessionRef) return errorPage(origin, "expired");

  const sql = db();
  // 일회성 소비: 동일 state 재사용/다른 브라우저에서의 사용 차단
  const rows = await sql`
    update oauth_states s set consumed_at = now()
      from landing_pages l
     where s.state_hash = ${sha256(state)}
       and s.session_ref_hash = ${sha256(sessionRef)}
       and s.consumed_at is null
       and s.expires_at > now()
       and l.id = s.landing_id
    returning s.id, s.landing_id, s.utm, l.slug, l.webinar_id
  `;
  const st = rows[0];
  if (!st) return errorPage(origin, "expired");
  const utm = st.utm as UtmSnapshot;

  const backToLanding = (notice: string) => {
    const r = NextResponse.redirect(landingUrl(origin, st.slug, utm, notice), 303);
    r.cookies.set(OAUTH_COOKIE, "", cookieOptions(0, "/auth/kakao"));
    return r;
  };

  if (kakaoError || !code) return backToLanding("auth_cancelled");

  let profile;
  try {
    profile = await exchangeAndFetchProfile(origin, code);
  } catch (e) {
    console.error("[kakao] auth failed:", e instanceof Error ? e.message : "unknown");
    return backToLanding("auth_failed");
  }

  const users = await sql`
    insert into users (kakao_id, name, phone, email)
    values (${profile.kakaoId}, ${profile.name}, ${profile.phone}, ${profile.email})
    on conflict (kakao_id) do update set
      name = coalesce(excluded.name, users.name),
      phone = coalesce(excluded.phone, users.phone),
      email = coalesce(excluded.email, users.email),
      updated_at = now()
    returning id
  `;
  const userId = users[0].id as string;
  await sql`update oauth_states set user_id = ${userId} where id = ${st.id}`;

  const existing = await sql`
    select 1 from applications where webinar_id = ${st.webinar_id} and user_id = ${userId}
  `;
  const { token, maxAge } = await createApplicantToken(userId, st.id);
  const dest = existing.length > 0 ? `${origin}/w/${st.slug}/done?already=1` : `${origin}/w/${st.slug}/apply`;
  const res = NextResponse.redirect(dest, 303);
  res.cookies.set(APPLICANT_COOKIE, token, cookieOptions(maxAge));
  res.cookies.set(OAUTH_COOKIE, "", cookieOptions(0, "/auth/kakao"));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
