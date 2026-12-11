import { db } from "@/lib/db";
import { can, requireAdminPage, ROLE_LABEL, type Role } from "@/lib/admin-auth";
import { secretStatus } from "@/lib/env";
import { getOrigin } from "@/lib/origin";
import { getSetting } from "@/lib/settings";
import { formatKst } from "@/lib/time";
import { AdminsManager, FooterForm, PrivacyForm, SmsForm } from "./SettingsForms";

export const metadata = { title: "환경설정" };

const ACTION_LABEL: Record<string, string> = {
  "pii.view": "개인정보 열람",
  "pii.export": "신청자 내보내기",
  "pii.correct": "정보 정정",
  "pii.delete": "개인정보 삭제",
  "pii.auto_purge": "보존기간 경과 자동 파기",
  "sms.resend": "문자 재발송",
  "sms.test": "문자 테스트",
  "application.cancel": "신청 취소",
  "admin.login": "로그인",
  "admin.login_failed": "로그인 실패",
};

export default async function SettingsPage() {
  const admin = await requireAdminPage();
  const writable = can(admin, "settings:write");
  const [footer, privacy, sms] = await Promise.all([getSetting("footer"), getSetting("privacy"), getSetting("sms")]);
  const secrets = secretStatus();
  const origin = await getOrigin();
  const sql = db();
  const admins = can(admin, "admins:manage")
    ? await sql`select id, login_id, name, role, active, last_login_at from admins order by created_at`
    : [];
  const logs = can(admin, "admins:manage")
    ? await sql`
        select l.created_at, l.action, l.object_type, l.object_id, l.detail, a.name as admin_name
          from audit_logs l left join admins a on a.id = l.admin_id
         order by l.id desc limit 100`
    : [];

  const flag = (ok: boolean) =>
    ok ? <span className="badge bg-green-100 text-green-800">설정됨</span> : <span className="badge bg-red-100 text-red-700">미설정</span>;

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-xl font-bold">환경설정</h1>

      <section className="card space-y-3">
        <h2 className="font-semibold">연동 상태 (서버 환경변수)</h2>
        <p className="text-xs text-gray-500">
          카카오 앱 키·시크릿, 문자 업체 API 키, 발신번호는 Vercel 환경변수로만 관리하며 이 화면에는 설정 여부만 표시합니다.
        </p>
        <dl className="grid grid-cols-[14rem_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-gray-500">카카오 REST API 키</dt>
          <dd>{flag(secrets.kakaoRestApiKey)}</dd>
          <dt className="text-gray-500">카카오 Client Secret</dt>
          <dd>{flag(secrets.kakaoClientSecret)}</dd>
          <dt className="text-gray-500">카카오 동의항목 scope</dt>
          <dd className="font-mono text-xs">{secrets.kakaoScopes ?? "(앱 기본값)"}</dd>
          <dt className="text-gray-500">카카오 Redirect URI (앱에 추가 등록)</dt>
          <dd className="font-mono text-xs">{origin}/auth/kakao/callback</dd>
          <dt className="text-gray-500">가상 카카오 인증</dt>
          <dd>{secrets.kakaoMock ? <span className="badge bg-amber-100 text-amber-800">사용 중</span> : "사용 안 함"}</dd>
          <dt className="text-gray-500">문자 업체</dt>
          <dd className="font-mono text-xs">{secrets.smsProvider}</dd>
          <dt className="text-gray-500">문자 API 키 / 시크릿</dt>
          <dd>
            {flag(secrets.smsApiKey)} {flag(secrets.smsApiSecret)}
          </dd>
          <dt className="text-gray-500">발신번호</dt>
          <dd>{flag(secrets.smsSender)}</dd>
          <dt className="text-gray-500">문자 콜백 서명 시크릿</dt>
          <dd>{flag(secrets.smsWebhookSecret)}</dd>
          <dt className="text-gray-500">크론 시크릿</dt>
          <dd>{flag(secrets.cronSecret)}</dd>
          <dt className="text-gray-500">이미지 저장소</dt>
          <dd>
            <span className="font-mono text-xs">{secrets.storageDriver}</span> {flag(secrets.supabaseServiceRoleKey)}
          </dd>
        </dl>
      </section>

      <FooterForm initial={footer} writable={writable} />
      <PrivacyForm initial={privacy} writable={writable} />
      <SmsForm initial={sms} writable={writable} />

      {can(admin, "admins:manage") && (
        <AdminsManager
          me={admin.id}
          admins={admins.map((a) => ({
            id: a.id,
            loginId: a.login_id,
            name: a.name,
            role: a.role as Role,
            roleLabel: ROLE_LABEL[a.role as Role],
            active: a.active,
            lastLogin: formatKst(a.last_login_at),
          }))}
        />
      )}

      {can(admin, "admins:manage") && (
        <section className="card space-y-2">
          <h2 className="font-semibold">감사 로그 (최근 100건)</h2>
          <div className="max-h-96 overflow-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>시각</th>
                  <th>관리자</th>
                  <th>작업</th>
                  <th>대상</th>
                  <th>상세</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap">{formatKst(l.created_at)}</td>
                    <td>{l.admin_name ?? "시스템"}</td>
                    <td>{ACTION_LABEL[l.action] ?? l.action}</td>
                    <td className="font-mono text-xs">
                      {l.object_type}
                      {l.object_id ? `:${String(l.object_id).slice(0, 8)}` : ""}
                    </td>
                    <td className="max-w-xs truncate font-mono text-xs text-gray-500">{l.detail ? JSON.stringify(l.detail) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
