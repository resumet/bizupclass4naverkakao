"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";

export type LandingFormValues = {
  webinarId: string;
  slug: string;
  name: string;
  status: string;
  headline: string;
  showTitle: boolean;
  showDatetime: boolean;
  buttonText: string;
  buttonColor: string;
  buttonTextColor: string;
  stickyButton: boolean;
};

export function LandingForm({
  id,
  initial,
  webinars,
  origin,
  readOnly,
}: {
  id?: string;
  initial: LandingFormValues;
  webinars: { id: string; title: string }[];
  origin: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof LandingFormValues>(k: K, val: LandingFormValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (id) {
        await api("PATCH", `/api/admin/landings/${id}`, v);
        setMsg({ ok: true, text: "저장했습니다." });
        router.refresh();
      } else {
        const r = await api<{ id: string }>("POST", "/api/admin/landings", v);
        router.push(`/admin/landings/${r.id}`);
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
        <label className="label">
          관리명 *
          <input className="input" value={v.name} onChange={(e) => set("name", e.target.value)} required maxLength={100} />
        </label>
        <label className="label">
          연결 웨비나 *
          <select className="input" value={v.webinarId} onChange={(e) => set("webinarId", e.target.value)} required>
            <option value="">선택</option>
            {webinars.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          slug * <span className="font-normal text-gray-500">(영문 소문자·숫자·하이픈)</span>
          <input
            className="input font-mono"
            value={v.slug}
            onChange={(e) => set("slug", e.target.value.toLowerCase())}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={60}
          />
          <span className="text-xs font-normal text-gray-500">
            {origin}/w/{v.slug || "..."}
          </span>
        </label>
        <label className="label">
          공개 상태
          <select className="input" value={v.status} onChange={(e) => set("status", e.target.value)}>
            <option value="private">비공개 (관리자 미리보기만)</option>
            <option value="published">공개</option>
            <option value="archived">보관</option>
          </select>
        </label>
        <label className="label md:col-span-2">
          상단 제목 <span className="font-normal text-gray-500">(비우면 웨비나 제목 사용)</span>
          <input className="input" value={v.headline} onChange={(e) => set("headline", e.target.value)} maxLength={200} />
        </label>
        <div className="flex flex-wrap gap-6 text-sm md:col-span-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={v.showTitle} onChange={(e) => set("showTitle", e.target.checked)} />
            제목 표시
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={v.showDatetime} onChange={(e) => set("showDatetime", e.target.checked)} />
            일시·강사 표시
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={v.stickyButton} onChange={(e) => set("stickyButton", e.target.checked)} />
            하단 고정 버튼
          </label>
        </div>
        <label className="label">
          신청 버튼 문구 *
          <input className="input" value={v.buttonText} onChange={(e) => set("buttonText", e.target.value)} required maxLength={40} />
        </label>
        <div className="flex gap-4">
          <label className="label">
            버튼 색상
            <input type="color" className="h-9 w-16 rounded border" value={v.buttonColor} onChange={(e) => set("buttonColor", e.target.value)} />
          </label>
          <label className="label">
            글자 색상
            <input
              type="color"
              className="h-9 w-16 rounded border"
              value={v.buttonTextColor}
              onChange={(e) => set("buttonTextColor", e.target.value)}
            />
          </label>
          <div className="label flex-1">
            미리보기
            <span
              className="block rounded-lg py-2 text-center font-bold"
              style={{ backgroundColor: v.buttonColor, color: v.buttonTextColor }}
            >
              {v.buttonText || "버튼"}
            </span>
          </div>
        </div>
      </fieldset>
      {msg && <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
      {!readOnly && (
        <button className="btn-primary" disabled={busy}>
          {busy ? "저장 중…" : id ? "저장" : "랜딩 생성"}
        </button>
      )}
    </form>
  );
}
