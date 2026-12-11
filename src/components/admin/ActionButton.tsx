"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./client";

/** 확인 → API 호출 → 새로고침/이동 하는 범용 버튼 */
export function ActionButton({
  method = "POST",
  url,
  body,
  label,
  confirm,
  className = "btn",
  redirectTo,
  redirectFromResult,
}: {
  method?: string;
  url: string;
  body?: unknown;
  label: string;
  confirm?: string;
  className?: string;
  redirectTo?: string;
  /** 응답 JSON 의 id 로 이동할 경로 접두사 (예: /admin/webinars/) */
  redirectFromResult?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true);
        try {
          const r = await api<{ id?: string }>(method, url, body);
          if (redirectFromResult && r.id) router.push(`${redirectFromResult}${r.id}`);
          else if (redirectTo) router.push(redirectTo);
          else router.refresh();
        } catch (e) {
          window.alert(e instanceof Error ? e.message : "오류가 발생했습니다.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "처리 중…" : label}
    </button>
  );
}
