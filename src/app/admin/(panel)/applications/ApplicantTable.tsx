"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { APPLICATION_STATUS_LABEL, SMS_STATUS_LABEL } from "@/lib/recruit";

type Row = {
  id: string;
  appliedAt: string;
  name: string;
  phone: string;
  webinar: string;
  landing: string;
  utm: (string | null)[];
  utmLabel: string | null;
  smsStatus: string;
  smsError: string | null;
  privacy: boolean;
  marketing: boolean;
  status: string;
};

export function ApplicantTable({ rows, canResend }: { rows: Row[]; canResend: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setSelected(s);
  };

  async function resendSelected() {
    if (!window.confirm(`선택한 ${selected.size}명에게 안내 문자를 재발송할까요?`)) return;
    setBusy(true);
    const errors: string[] = [];
    for (const id of selected) {
      try {
        await api("POST", `/api/admin/applications/${id}/resend`);
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "실패");
      }
    }
    setBusy(false);
    setSelected(new Set());
    if (errors.length) window.alert(`${errors.length}건 실패:\n${[...new Set(errors)].join("\n")}`);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {canResend && (
        <div className="flex items-center gap-2 text-sm">
          <button type="button" className="btn" disabled={selected.size === 0 || busy} onClick={resendSelected}>
            {busy ? "재발송 중…" : `선택 문자 재발송 (${selected.size})`}
          </button>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="table">
          <thead>
            <tr>
              {canResend && (
                <th>
                  <input
                    type="checkbox"
                    aria-label="전체 선택"
                    checked={rows.length > 0 && selected.size === rows.length}
                    onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())}
                  />
                </th>
              )}
              <th>신청일시</th>
              <th>이름</th>
              <th>전화번호</th>
              <th>웨비나</th>
              <th>랜딩</th>
              <th>source</th>
              <th>medium</th>
              <th>campaign</th>
              <th>content</th>
              <th>term</th>
              <th>문자</th>
              <th>동의</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={14} className="py-10 text-center text-gray-500">
                  조건에 맞는 신청자가 없습니다.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className={r.status !== "applied" ? "text-gray-400" : ""}>
                {canResend && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label="선택"
                      checked={selected.has(r.id)}
                      disabled={r.status !== "applied"}
                      onChange={() => toggle(r.id)}
                    />
                  </td>
                )}
                <td className="whitespace-nowrap">
                  <Link href={`/admin/applications/${r.id}`} className="underline">
                    {r.appliedAt}
                  </Link>
                </td>
                <td className="whitespace-nowrap">{r.name}</td>
                <td className="font-mono whitespace-nowrap">{r.phone}</td>
                <td className="max-w-40 truncate" title={r.webinar}>
                  {r.webinar}
                </td>
                <td className="whitespace-nowrap">{r.landing}</td>
                {r.utm.map((u, i) => (
                  <td key={i} className="font-mono text-xs" title={i === 0 && r.utmLabel ? r.utmLabel : undefined}>
                    {u ?? <span className="text-gray-300">-</span>}
                  </td>
                ))}
                <td title={r.smsError ?? undefined}>
                  <StatusBadge status={r.smsStatus} label={SMS_STATUS_LABEL[r.smsStatus]} />
                </td>
                <td className="text-xs whitespace-nowrap">
                  필수 {r.privacy ? "Y" : "N"} · 광고 {r.marketing ? "Y" : "N"}
                </td>
                <td>
                  <StatusBadge status={r.status} label={APPLICATION_STATUS_LABEL[r.status]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
