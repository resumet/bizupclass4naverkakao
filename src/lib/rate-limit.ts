import "server-only";
import { db } from "./db";
import { ApiError, clientIp } from "./http";
import { hashIdentifier } from "./crypto";

/**
 * 고정 윈도우 속도 제한 (DB 기반이라 서버리스 인스턴스 간에도 공유).
 * @returns 허용 여부
 */
export async function hit(bucket: string, id: string, limit: number, windowSec: number): Promise<boolean> {
  const sql = db();
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / (windowSec * 1000)) * windowSec * 1000);
  const key = `${bucket}:${hashIdentifier(id)}`;
  const rows = await sql`
    insert into rate_limits (key, window_start, count) values (${key}, ${windowStart}, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count
  `;
  // 가끔 오래된 윈도우 정리
  if (Math.random() < 0.01) {
    await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
  }
  return Number(rows[0].count) <= limit;
}

export async function limitByIp(req: Request, bucket: string, limit: number, windowSec: number) {
  if (!(await hit(bucket, clientIp(req), limit, windowSec))) {
    throw new ApiError(429, "rate_limited", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
}
