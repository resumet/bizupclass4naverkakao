"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";

export function CorrectForm({ id, name, phone }: { id: string; name: string; phone: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name, phone, reason: "" });
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        정보 정정
      </button>
    );
  }
  return (
    <form
      className="card space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        try {
          await api("PATCH", `/api/admin/applications/${id}`, v);
          setOpen(false);
          router.refresh();
        } catch (ex) {
          setMsg(ex instanceof Error ? ex.message : "실패");
        }
      }}
    >
      <h2 className="font-semibold">정보 정정</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="label">
          이름
          <input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={30} />
        </label>
        <label className="label">
          전화번호
          <input className="input" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </label>
        <label className="label">
          정정 사유 *
          <input className="input" value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} required maxLength={200} />
        </label>
      </div>
      <p className="text-xs text-gray-500">정정 내역(변경 항목·사유)은 감사 로그에 기록됩니다.</p>
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <div className="flex gap-2">
        <button className="btn-primary">저장</button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          취소
        </button>
      </div>
    </form>
  );
}
