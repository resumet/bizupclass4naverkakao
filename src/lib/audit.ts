import "server-only";
import { db, type Sql, type Tx } from "./db";
import { clientIp } from "./http";
import { hashIdentifier } from "./crypto";

/**
 * 감사 로그. detail 에는 개인정보 원문을 넣지 않고 "무엇이 바뀌었는지(필드명)" 등 최소 정보만 기록한다.
 */
export async function audit(
  args: {
    adminId: string | null;
    action: string;
    objectType?: string;
    objectId?: string | null;
    detail?: Record<string, unknown>;
    req?: Request;
    /** 서버 컴포넌트 등 Request 가 없을 때 */
    ip?: string | null;
  },
  q: Sql | Tx = db(),
) {
  const ip = args.req ? clientIp(args.req) : args.ip;
  const ipHash = ip ? hashIdentifier(ip) : null;
  await q`
    insert into audit_logs (admin_id, action, object_type, object_id, detail, ip_hash)
    values (${args.adminId}, ${args.action}, ${args.objectType ?? null}, ${args.objectId ?? null},
            ${args.detail ? q.json(args.detail as never) : null}, ${ipHash})
  `;
}
