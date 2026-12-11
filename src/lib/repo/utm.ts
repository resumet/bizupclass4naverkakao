import "server-only";
import { pgCode, type Sql } from "../db";
import { randomTid } from "../crypto";
import { ApiError } from "../http";

/** tid 충돌 시 재시도하며 UTM 링크 생성 */
export async function insertUtmLink(
  sql: Sql,
  v: {
    landingId: string;
    label: string;
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    utm_content: string | null;
    utm_term: string | null;
  },
): Promise<string> {
  for (let i = 0; i < 5; i++) {
    try {
      const rows = await sql`
        insert into utm_links (landing_id, tid, label, utm_source, utm_medium, utm_campaign, utm_content, utm_term)
        values (${v.landingId}, ${randomTid()}, ${v.label}, ${v.utm_source}, ${v.utm_medium}, ${v.utm_campaign},
                ${v.utm_content}, ${v.utm_term})
        returning id`;
      return rows[0].id;
    } catch (e) {
      if (pgCode(e) === "23505") continue;
      if (pgCode(e) === "23503") throw new ApiError(400, "bad_landing", "랜딩을 찾을 수 없습니다.");
      throw e;
    }
  }
  throw new ApiError(500, "tid_collision", "추적 ID 생성에 실패했습니다. 다시 시도해 주세요.");
}
