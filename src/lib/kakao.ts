import "server-only";
import { env } from "./env";
import { normalizePhone } from "./phone";

/**
 * 카카오 OAuth (기존 카카오 앱 재사용).
 * - code 교환/사용자 조회는 서버에서만 수행
 * - 서비스 사용자 식별은 카카오 서버가 돌려준 id 로만 결정 (브라우저 입력 불신)
 * - 카카오 앱 연결 해제(unlink)는 비즈업클래스에도 영향을 주므로 절대 호출하지 않음
 */
export type KakaoProfile = {
  kakaoId: string;
  name: string | null;
  phone: string | null;
  email: string | null;
};

export function kakaoMode(): "real" | "mock" | "unconfigured" {
  if (env.kakaoMock) return "mock";
  if (env.kakaoRestApiKey) return "real";
  return "unconfigured";
}

export function redirectUri(origin: string) {
  return `${origin}/auth/kakao/callback`;
}

export function authorizeUrl(origin: string, state: string): string {
  if (kakaoMode() === "mock") {
    return `${origin}/auth/kakao/mock?state=${encodeURIComponent(state)}`;
  }
  const u = new URL("https://kauth.kakao.com/oauth/authorize");
  u.searchParams.set("client_id", env.kakaoRestApiKey!);
  u.searchParams.set("redirect_uri", redirectUri(origin));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("state", state);
  if (env.kakaoScopes) u.searchParams.set("scope", env.kakaoScopes);
  return u.toString();
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

export async function exchangeAndFetchProfile(origin: string, code: string): Promise<KakaoProfile> {
  if (kakaoMode() === "mock") return parseMockCode(code);

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: env.kakaoRestApiKey!,
    redirect_uri: redirectUri(origin),
    code,
  });
  if (env.kakaoClientSecret) body.set("client_secret", env.kakaoClientSecret);

  const tokenRes = await fetchWithTimeout("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body,
  });
  if (!tokenRes.ok) throw new Error(`kakao token exchange failed: ${tokenRes.status}`);
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) throw new Error("kakao token missing");

  const meRes = await fetchWithTimeout("https://kapi.kakao.com/v2/user/me", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!meRes.ok) throw new Error(`kakao user/me failed: ${meRes.status}`);
  const me = (await meRes.json()) as {
    id?: number | string;
    kakao_account?: {
      name?: string;
      phone_number?: string;
      email?: string;
      is_email_valid?: boolean;
      profile?: { nickname?: string };
    };
  };
  if (me.id === undefined || me.id === null) throw new Error("kakao id missing");
  const acc = me.kakao_account ?? {};
  return {
    kakaoId: String(me.id),
    name: acc.name?.trim() || null,
    phone: normalizePhone(acc.phone_number),
    email: acc.email && acc.is_email_valid !== false ? acc.email : null,
  };
}

// ───────── 가상 인증 (프로토타입/개발 전용) ─────────
export function encodeMockCode(p: { kakaoId: string; name: string; phone: string }) {
  return "mock_" + Buffer.from(JSON.stringify(p)).toString("base64url");
}

function parseMockCode(code: string): KakaoProfile {
  if (!code.startsWith("mock_")) throw new Error("invalid mock code");
  const p = JSON.parse(Buffer.from(code.slice(5), "base64url").toString("utf8")) as {
    kakaoId?: string;
    name?: string;
    phone?: string;
  };
  if (!p.kakaoId || !/^[0-9]{1,20}$/.test(p.kakaoId)) throw new Error("invalid mock id");
  return {
    kakaoId: `mock-${p.kakaoId}`,
    name: p.name?.trim().slice(0, 50) || null,
    phone: normalizePhone(p.phone),
    email: null,
  };
}
