import "server-only";
import { db, type Tx } from "../db";
import { getSetting } from "../settings";

/** 신청 1건의 개인정보 파기 (신청 사실/유입 통계용 비식별 정보만 남김) */
export async function anonymizeApplication(tx: Tx, applicationId: string) {
  const rows = await tx`
    update applications
       set name = null, phone = null, status = 'deleted', pii_deleted_at = now(), updated_at = now()
     where id = ${applicationId} and pii_deleted_at is null
    returning user_id
  `;
  if (!rows[0]) return false;
  await tx`
    update sms_messages
       set to_phone = null, body = null,
           status = case when status = 'pending' then 'cancelled' else status end,
           updated_at = now()
     where application_id = ${applicationId}
  `;
  // 다른 유효 신청이 없으면 사용자 레코드의 연락처도 파기 (카카오 ID 는 중복 방지용으로 유지)
  await tx`
    update users u set name = null, phone = null, email = null, updated_at = now()
     where u.id = ${rows[0].user_id}
       and not exists (select 1 from applications a where a.user_id = u.id and a.pii_deleted_at is null)
  `;
  return true;
}

/** 환경설정 보존기간(웨비나 개최일 기준) 경과 신청의 개인정보 자동 파기 */
export async function purgeExpiredPii(): Promise<number> {
  const { retentionDays } = await getSetting("privacy");
  if (!retentionDays || retentionDays <= 0) return 0;
  const sql = db();
  const targets = await sql`
    select a.id from applications a join webinars w on w.id = a.webinar_id
     where a.pii_deleted_at is null and w.starts_at < now() - make_interval(days => ${retentionDays})
     limit 500
  `;
  let n = 0;
  for (const t of targets) {
    await sql.begin(async (tx) => {
      if (await anonymizeApplication(tx, t.id)) n++;
    });
  }
  if (n > 0) {
    await sql`insert into audit_logs (admin_id, action, object_type, detail) values (null, 'pii.auto_purge', 'application', ${sql.json({ count: n, retentionDays })})`;
  }
  return n;
}
