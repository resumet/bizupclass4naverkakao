import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { json } from "@/lib/http";
import { processOutbox, reconcile } from "@/lib/sms/worker";
import { purgeExpiredPii } from "@/lib/repo/retention";

/**
 * Vercel Cron 이 호출 (Authorization: Bearer $CRON_SECRET).
 * - 대기 문자 발송/재시도, 결과 확인
 * - 보존기간이 지난 개인정보 파기
 */
export async function GET(req: Request) {
  const secret = env.cronSecret;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return json({ error: "unauthorized" }, 401);

  const sent = await processOutbox({ limit: 50 });
  const rec = await reconcile(50);
  const purged = await purgeExpiredPii();
  return json({ ok: true, ...sent, reconciled: rec.checked, purged });
}
