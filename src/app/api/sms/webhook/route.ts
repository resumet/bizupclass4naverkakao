import { json } from "@/lib/http";
import { getProvider } from "@/lib/sms/providers";
import { applyWebhookEvents } from "@/lib/sms/worker";

/** 문자 업체 발송 결과 수신 (업체가 지원하는 경우). 서명 검증 실패 시 401 */
export async function POST(req: Request) {
  const provider = getProvider();
  if (!provider.parseWebhook) return json({ error: "not_supported" }, 404);
  const raw = await req.text();
  if (raw.length > 512 * 1024) return json({ error: "too_large" }, 413);
  let events;
  try {
    events = await provider.parseWebhook(req, raw);
  } catch {
    return json({ error: "invalid_signature" }, 401);
  }
  await applyWebhookEvents(events);
  return json({ ok: true, count: events.length });
}
