import "server-only";
import postgres from "postgres";
import { env } from "./env";

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;

const g = globalThis as unknown as { __atozSql?: Sql };

/** 단일 커넥션 풀 (서버리스 인스턴스당 1개) */
export function db(): Sql {
  if (!g.__atozSql) {
    g.__atozSql = postgres(env.databaseUrl, {
      // Supabase transaction pooler(6543) 는 prepared statement 미지원
      prepare: false,
      max: Number(process.env.DB_POOL_MAX ?? 5),
      idle_timeout: 20,
      connect_timeout: 10,
      // 개인정보가 로그에 남지 않도록 notice 출력 비활성화
      onnotice: () => {},
      transform: { undefined: null },
    });
  }
  return g.__atozSql;
}

/** postgres 에러 코드 확인 헬퍼 (23505 = unique violation 등) */
export function pgCode(e: unknown): string | undefined {
  return typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : undefined;
}
