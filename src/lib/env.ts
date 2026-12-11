import "server-only";

function opt(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

function req(name: string): string {
  const v = opt(name);
  if (!v) throw new Error(`환경변수 ${name} 가 설정되지 않았습니다.`);
  return v;
}

export const isProd = process.env.NODE_ENV === "production";

export const env = {
  get databaseUrl() {
    return req("DATABASE_URL");
  },
  get sessionSecret() {
    const s = req("SESSION_SECRET");
    if (s.length < 32) throw new Error("SESSION_SECRET 은 32자 이상이어야 합니다.");
    return s;
  },
  /** 공개 사이트 기준 URL (예: https://atoz.com). 미설정 시 요청 origin 사용 */
  get siteUrl() {
    return opt("SITE_URL")?.replace(/\/$/, "");
  },
  get kakaoRestApiKey() {
    return opt("KAKAO_REST_API_KEY");
  },
  get kakaoClientSecret() {
    return opt("KAKAO_CLIENT_SECRET");
  },
  /** 쉼표 구분 동의 항목. 예: "name,phone_number" (카카오 앱에서 승인된 항목만) */
  get kakaoScopes() {
    return opt("KAKAO_SCOPES");
  },
  /** 1 이면 가상 카카오 인증 사용 (개발/프로토타입 전용) */
  get kakaoMock() {
    return opt("KAKAO_MOCK") === "1";
  },
  get smsProvider() {
    return opt("SMS_PROVIDER") ?? "mock";
  },
  get smsSender() {
    return opt("SMS_SENDER_NUMBER");
  },
  get smsApiKey() {
    return opt("SMS_API_KEY");
  },
  get smsApiSecret() {
    return opt("SMS_API_SECRET");
  },
  get smsWebhookSecret() {
    return opt("SMS_WEBHOOK_SECRET");
  },
  get cronSecret() {
    return opt("CRON_SECRET");
  },
  get supabaseUrl() {
    return opt("SUPABASE_URL") ?? opt("NEXT_PUBLIC_SUPABASE_URL");
  },
  get supabaseServiceRoleKey() {
    return opt("SUPABASE_SERVICE_ROLE_KEY");
  },
  /** "supabase" | "local" (local 은 개발 전용) */
  get storageDriver(): "supabase" | "local" {
    const v = opt("STORAGE_DRIVER");
    if (v === "local" || v === "supabase") return v;
    return opt("SUPABASE_SERVICE_ROLE_KEY") ? "supabase" : "local";
  },
};

/** 관리자 화면에 노출할 "설정 여부" (값 자체는 절대 노출하지 않음) */
export function secretStatus() {
  return {
    database: !!opt("DATABASE_URL"),
    sessionSecret: !!opt("SESSION_SECRET"),
    siteUrl: opt("SITE_URL") ?? null,
    kakaoRestApiKey: !!opt("KAKAO_REST_API_KEY"),
    kakaoClientSecret: !!opt("KAKAO_CLIENT_SECRET"),
    kakaoScopes: opt("KAKAO_SCOPES") ?? null,
    kakaoMock: opt("KAKAO_MOCK") === "1",
    smsProvider: opt("SMS_PROVIDER") ?? "mock",
    smsApiKey: !!opt("SMS_API_KEY"),
    smsApiSecret: !!opt("SMS_API_SECRET"),
    smsSender: !!opt("SMS_SENDER_NUMBER"),
    smsWebhookSecret: !!opt("SMS_WEBHOOK_SECRET"),
    cronSecret: !!opt("CRON_SECRET"),
    storageDriver: env.storageDriver,
    supabaseUrl: !!(opt("SUPABASE_URL") ?? opt("NEXT_PUBLIC_SUPABASE_URL")),
    supabaseServiceRoleKey: !!opt("SUPABASE_SERVICE_ROLE_KEY"),
  };
}
