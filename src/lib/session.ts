import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env, isProd } from "./env";

// ATOZ 자체 세션. 비즈업클래스와 쿠키를 공유하지 않는다 (도메인 미지정 = host-only 쿠키).
export const ADMIN_COOKIE = "atoz_admin";
export const APPLICANT_COOKIE = "atoz_applicant";
export const OAUTH_COOKIE = "atoz_oauth";

const ADMIN_TTL_SEC = 12 * 3600;
const APPLICANT_TTL_SEC = 60 * 60;
export const OAUTH_TTL_SEC = 10 * 60;

function key(purpose: string) {
  // 용도별로 키를 분리해 토큰 혼용을 방지
  return new TextEncoder().encode(`${purpose}:${env.sessionSecret}`);
}

async function sign(purpose: string, payload: Record<string, unknown>, ttlSec: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSec)
    .setAudience(purpose)
    .sign(key(purpose));
}

async function verify<T>(purpose: string, token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(purpose), { audience: purpose, algorithms: ["HS256"] });
    return payload as T;
  } catch {
    return null;
  }
}

export function cookieOptions(maxAge: number, path = "/") {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path,
    maxAge,
  };
}

// ───────── 관리자 세션 ─────────
export type AdminToken = { sub: string; sv: number };

export async function createAdminToken(adminId: string, sessionVersion: number) {
  return { token: await sign("admin", { sub: adminId, sv: sessionVersion }, ADMIN_TTL_SEC), maxAge: ADMIN_TTL_SEC };
}

export async function readAdminToken(): Promise<AdminToken | null> {
  const c = await cookies();
  return verify<AdminToken>("admin", c.get(ADMIN_COOKIE)?.value);
}

// ───────── 신청자 세션 (카카오 인증 후) ─────────
export type ApplicantToken = { uid: string; osid: string };

export async function createApplicantToken(userId: string, oauthStateId: string) {
  return {
    token: await sign("applicant", { uid: userId, osid: oauthStateId }, APPLICANT_TTL_SEC),
    maxAge: APPLICANT_TTL_SEC,
  };
}

export async function readApplicantToken(): Promise<ApplicantToken | null> {
  const c = await cookies();
  return verify<ApplicantToken>("applicant", c.get(APPLICANT_COOKIE)?.value);
}
