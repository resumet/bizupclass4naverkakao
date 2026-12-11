import "server-only";
import { env } from "../env";
import { mockProvider } from "./mock";
import type { SmsProvider } from "./types";

/**
 * 문자 업체 어댑터 레지스트리.
 * 업체 확정 후: src/lib/sms/<업체>.ts 에 SmsProvider 구현 → 여기 등록 → SMS_PROVIDER=<업체>
 */
const registry: Record<string, SmsProvider> = {
  mock: mockProvider,
};

export function getProvider(): SmsProvider {
  const p = registry[env.smsProvider];
  if (!p) throw new Error(`알 수 없는 SMS_PROVIDER: ${env.smsProvider}`);
  return p;
}
