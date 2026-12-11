"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";

export type WebinarFormValues = {
  title: string;
  instructor: string;
  startsAt: string; // datetime-local (KST)
  recruitmentStart: string;
  recruitmentEnd: string;
  chatUrl: string;
  completionText: string;
  smsTemplate: string;
  status: string;
};

const VARS = ["{{이름}}", "{{웨비나명}}", "{{강의일시}}", "{{강사명}}", "{{단톡방링크}}"];

export function WebinarForm({ id, initial, readOnly }: { id?: string; initial: WebinarFormValues; readOnly?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof WebinarFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (id) {
        await api("PATCH", `/api/admin/webinars/${id}`, v);
        setMsg({ ok: true, text: "저장했습니다." });
        router.refresh();
      } else {
        const r = await api<{ id: string }>("POST", "/api/admin/webinars", v);
        router.push(`/admin/webinars/${r.id}`);
      }
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "저장 실패" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4">
      <fieldset disabled={readOnly || busy} className="grid gap-4 md:grid-cols-2">
        <label className="label md:col-span-2">
          제목 *
          <input className="input" value={v.title} onChange={set("title")} required maxLength={200} />
        </label>
        <label className="label">
          강사명
          <input className="input" value={v.instructor} onChange={set("instructor")} maxLength={100} />
        </label>
        <label className="label">
          상태
          <select className="input" value={v.status} onChange={set("status")}>
            <option value="draft">초안</option>
            <option value="recruiting">모집중</option>
            <option value="closed">마감</option>
            <option value="archived">보관</option>
          </select>
        </label>
        <label className="label">
          개최일시 (KST) *
          <input type="datetime-local" className="input" value={v.startsAt} onChange={set("startsAt")} required />
        </label>
        <div />
        <label className="label">
          모집 시작 (KST) *
          <input type="datetime-local" className="input" value={v.recruitmentStart} onChange={set("recruitmentStart")} required />
        </label>
        <label className="label">
          모집 종료 (KST) *
          <input type="datetime-local" className="input" value={v.recruitmentEnd} onChange={set("recruitmentEnd")} required />
        </label>
        <label className="label md:col-span-2">
          오픈채팅 URL
          <input className="input" value={v.chatUrl} onChange={set("chatUrl")} placeholder="https://open.kakao.com/o/..." />
        </label>
        <label className="label md:col-span-2">
          완료 화면 안내
          <textarea className="input min-h-24" value={v.completionText} onChange={set("completionText")} maxLength={2000} />
        </label>
        <label className="label md:col-span-2">
          문자 템플릿 (정보성 안내 문자)
          <textarea className="input min-h-40 font-mono" value={v.smsTemplate} onChange={set("smsTemplate")} maxLength={2000} />
          <span className="text-xs font-normal text-gray-500">
            사용 가능한 변수: {VARS.join(" ")} · 광고성 내용은 넣지 마세요(별도 동의·표기 필요).
          </span>
        </label>
      </fieldset>
      {msg && <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
      {!readOnly && (
        <button className="btn-primary" disabled={busy}>
          {busy ? "저장 중…" : id ? "저장" : "웨비나 생성"}
        </button>
      )}
    </form>
  );
}
