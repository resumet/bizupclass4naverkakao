import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can, requireAdminPage } from "@/lib/admin-auth";
import { formatPhone, maskName, maskPhone } from "@/lib/phone";
import { APPLICATION_STATUS_LABEL, SMS_STATUS_LABEL } from "@/lib/recruit";
import { formatKst } from "@/lib/time";
import { ActionButton } from "@/components/admin/ActionButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { CorrectForm } from "./CorrectForm";

export const metadata = { title: "신청 상세" };

const PURPOSE: Record<string, string> = {
  privacy_collection: "개인정보 수집·이용 (필수)",
  webinar_sms: "신청 안내 문자 수신 (필수)",
  marketing: "광고성 정보 수신 (선택)",
};

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sql = db();
  const a = (
    await sql`
    select a.*, w.title as webinar_title, w.id as webinar_id, l.name as landing_name, l.slug, u.label as utm_label, us.kakao_id
      from applications a
      join webinars w on w.id = a.webinar_id
      join landing_pages l on l.id = a.landing_id
      join users us on us.id = a.user_id
      left join utm_links u on u.id = a.utm_link_id
     where a.id = ${id}`
  )[0];
  if (!a) notFound();

  const pii = can(admin, "pii:read");
  if (pii) {
    const h = await headers();
    await audit({
      adminId: admin.id,
      action: "pii.view",
      objectType: "application",
      objectId: id,
      ip: h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip"),
    });
  }
  const consents = await sql`select purpose, policy_version, agreed, recorded_at from consents where application_id = ${id} order by id`;
  const sms = await sql`
    select id, kind, status, provider, provider_message_id, attempts, error_code, error_message, created_at, sent_at, delivered_at
      from sms_messages where application_id = ${id} order by created_at desc`;

  const rows: [string, React.ReactNode][] = [
    ["신청일시", formatKst(a.applied_at)],
    ["이름", pii ? (a.name ?? "-") : maskName(a.name)],
    ["전화번호", pii ? formatPhone(a.phone) || "-" : maskPhone(a.phone)],
    ["카카오 회원번호", pii ? a.kakao_id : "(권한 필요)"],
    ["웨비나", <Link key="w" href={`/admin/webinars/${a.webinar_id}`} className="underline">{a.webinar_title}</Link>],
    ["랜딩", `${a.landing_name} (/w/${a.slug})`],
    ["UTM 링크", a.utm_label ? `${a.utm_label} (tid=${a.tid})` : a.tid ? `tid=${a.tid}` : "직접 유입/미지정"],
    ["utm_source / medium", `${a.utm_source ?? "-"} / ${a.utm_medium ?? "-"}`],
    ["utm_campaign", a.utm_campaign ?? "-"],
    ["utm_content / term", `${a.utm_content ?? "-"} / ${a.utm_term ?? "-"}`],
    ["상태", <StatusBadge key="s" status={a.status} label={APPLICATION_STATUS_LABEL[a.status]} />],
  ];
  if (a.cancelled_at) rows.push(["취소일시", formatKst(a.cancelled_at)]);
  if (a.pii_deleted_at) rows.push(["개인정보 삭제일시", formatKst(a.pii_deleted_at)]);

  return (
    <div className="max-w-4xl space-y-4">
      <Link href={`/admin/applications?webinar=${a.webinar_id}`} className="text-sm text-gray-500">
        ← 신청자 목록
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">신청 상세</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          {can(admin, "pii:edit") && a.status === "applied" && (
            <>
              <ActionButton url={`/api/admin/applications/${id}/resend`} label="문자 재발송" confirm="안내 문자를 재발송할까요?" />
              <ActionButton
                url={`/api/admin/applications/${id}/cancel`}
                label="신청 취소"
                confirm="신청을 취소할까요? (ATOZ 신청만 취소되며 카카오 연결에는 영향이 없습니다)"
              />
            </>
          )}
          {can(admin, "pii:delete") && !a.pii_deleted_at && (
            <ActionButton
              url={`/api/admin/applications/${id}/delete-pii`}
              label="개인정보 삭제"
              className="btn-danger"
              confirm="이름·전화번호·문자 본문을 영구 삭제합니다. 되돌릴 수 없습니다. 계속할까요?"
            />
          )}
        </div>
      </div>

      <div className="card">
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-gray-500">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {can(admin, "pii:edit") && a.status !== "deleted" && <CorrectForm id={id} name={a.name ?? ""} phone={formatPhone(a.phone)} />}

      <section className="card space-y-2">
        <h2 className="font-semibold">동의 기록</h2>
        <table className="table">
          <thead>
            <tr>
              <th>항목</th>
              <th>동의</th>
              <th>정책 버전</th>
              <th>기록 시각</th>
            </tr>
          </thead>
          <tbody>
            {consents.map((c, i) => (
              <tr key={i}>
                <td>{PURPOSE[c.purpose] ?? c.purpose}</td>
                <td>{c.agreed ? "동의" : "미동의"}</td>
                <td>{c.policy_version}</td>
                <td>{formatKst(c.recorded_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">문자 발송 이력</h2>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>요청</th>
                <th>구분</th>
                <th>상태</th>
                <th>시도</th>
                <th>업체 / 메시지ID</th>
                <th>오류</th>
                <th>발송/완료</th>
              </tr>
            </thead>
            <tbody>
              {sms.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-gray-500">
                    발송 이력이 없습니다.
                  </td>
                </tr>
              )}
              {sms.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{formatKst(m.created_at)}</td>
                  <td>{m.kind === "initial" ? "최초" : m.kind === "resend" ? "재발송" : m.kind}</td>
                  <td>
                    <StatusBadge status={m.status} label={SMS_STATUS_LABEL[m.status]} />
                  </td>
                  <td>{m.attempts}</td>
                  <td className="font-mono text-xs">
                    {m.provider ?? "-"}
                    <br />
                    {m.provider_message_id ?? ""}
                  </td>
                  <td className="text-xs text-red-600">
                    {m.error_code}
                    {m.error_message ? ` · ${m.error_message}` : ""}
                  </td>
                  <td className="text-xs whitespace-nowrap">
                    {formatKst(m.sent_at)}
                    <br />
                    {formatKst(m.delivered_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
