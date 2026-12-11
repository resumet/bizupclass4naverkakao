import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { env } from "./env";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return json({ error: e.code, message: e.message }, e.status);
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return json(
      { error: "invalid_input", message: first ? `${first.path.join(".")}: ${first.message}` : "입력값 오류" },
      400,
    );
  }
  // 상세 오류는 서버 로그에만 (개인정보/비밀값이 포함되지 않도록 메시지만)
  console.error("[api] unhandled error:", e instanceof Error ? e.message : e);
  return json({ error: "internal_error", message: "일시적인 오류가 발생했습니다." }, 500);
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** 공통 에러 처리 래퍼 */
export function route<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** 상태 변경 요청의 Origin 검증 (CSRF 방어) */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const allowed = new Set<string>([new URL(req.url).origin]);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  if (host) allowed.add(`${proto}://${host}`);
  if (env.siteUrl) allowed.add(env.siteUrl);
  if (!origin || !allowed.has(origin)) throw new ApiError(403, "bad_origin", "허용되지 않은 요청 출처입니다.");
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** 공개 URL 의 기준 origin */
export function siteOrigin(req: Request): string {
  if (env.siteUrl) return env.siteUrl;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "invalid_json", "요청 형식이 올바르지 않습니다.");
  }
}
