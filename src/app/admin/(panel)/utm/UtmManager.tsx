"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/admin/client";
import { CopyButton } from "@/components/admin/CopyButton";

type Link = {
  id: string;
  landingId: string;
  landingName: string;
  tid: string;
  label: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  archived: boolean;
  applicantCount: number;
  url: string;
};

type Form = Pick<Link, "label" | "utm_source" | "utm_medium" | "utm_campaign" | "utm_content" | "utm_term"> & { landingId: string };

const EMPTY: Form = { landingId: "", label: "", utm_source: "", utm_medium: "", utm_campaign: "", utm_content: "", utm_term: "" };
const PRESETS = [
  { label: "메타(페북·인스타)", utm_source: "meta", utm_medium: "cpc" },
  { label: "네이버", utm_source: "naver", utm_medium: "cpc" },
  { label: "구글", utm_source: "google", utm_medium: "cpc" },
  { label: "유튜브", utm_source: "youtube", utm_medium: "video" },
  { label: "카카오", utm_source: "kakao", utm_medium: "cpc" },
];

export function UtmManager({
  writable,
  landingId,
  landings,
  links,
}: {
  writable: boolean;
  landingId: string;
  landings: { id: string; label: string }[];
  links: Link[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form>({ ...EMPTY, landingId });
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (editing) await api("PATCH", `/api/admin/utm-links/${editing}`, form);
      else await api("POST", "/api/admin/utm-links", form);
      setForm({ ...EMPTY, landingId: form.landingId });
      setEditing(null);
      router.refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "저장 실패");
    } finally {
      setBusy(false);
    }
  }

  async function act(method: string, url: string, body?: unknown) {
    try {
      await api(method, url, body);
      router.refresh();
    } catch (ex) {
      window.alert(ex instanceof Error ? ex.message : "실패");
    }
  }

  return (
    <div className="space-y-4">
      {writable && (
        <form onSubmit={submit} className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{editing ? "UTM 링크 수정" : "UTM 링크 발급"}</h2>
            {!editing && (
              <div className="flex flex-wrap gap-1">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="btn px-2 py-0.5 text-xs"
                    onClick={() => setForm({ ...form, utm_source: p.utm_source, utm_medium: p.utm_medium })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="label md:col-span-2">
              랜딩 *
              <select className="input" value={form.landingId} onChange={set("landingId")} required disabled={!!editing}>
                <option value="">선택</option>
                {landings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="label md:col-span-2">
              관리명 *
              <input className="input" value={form.label} onChange={set("label")} required maxLength={100} placeholder="예: 메타 릴스 소재01" />
            </label>
            <label className="label">
              utm_source *
              <input className="input" value={form.utm_source} onChange={set("utm_source")} required maxLength={100} />
            </label>
            <label className="label">
              utm_medium *
              <input className="input" value={form.utm_medium} onChange={set("utm_medium")} required maxLength={100} />
            </label>
            <label className="label">
              utm_campaign *
              <input className="input" value={form.utm_campaign} onChange={set("utm_campaign")} required maxLength={100} />
            </label>
            <label className="label">
              utm_content
              <input className="input" value={form.utm_content} onChange={set("utm_content")} maxLength={100} />
            </label>
            <label className="label">
              utm_term
              <input className="input" value={form.utm_term} onChange={set("utm_term")} maxLength={100} />
            </label>
          </div>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>
              {editing ? "수정 저장" : "링크 발급"}
            </button>
            {editing && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setEditing(null);
                  setForm({ ...EMPTY, landingId });
                }}
              >
                취소
              </button>
            )}
          </div>
          {editing && <p className="text-xs text-gray-500">수정해도 이미 저장된 신청 기록의 UTM 값은 바뀌지 않습니다.</p>}
        </form>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="table">
          <thead>
            <tr>
              <th>관리명</th>
              <th>랜딩</th>
              <th>source / medium / campaign</th>
              <th>content / term</th>
              <th>링크</th>
              <th className="text-right">신청</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {links.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-gray-500">
                  UTM 링크가 없습니다.
                </td>
              </tr>
            )}
            {links.map((l) => (
              <tr key={l.id} className={l.archived ? "opacity-50" : ""}>
                <td className="font-medium">
                  {l.label}
                  {l.archived && <span className="badge ml-1 bg-gray-100 text-gray-500">보관</span>}
                  <div className="font-mono text-xs text-gray-400">tid={l.tid}</div>
                </td>
                <td className="text-gray-600">{l.landingName}</td>
                <td className="font-mono text-xs">
                  {l.utm_source} / {l.utm_medium} / {l.utm_campaign}
                </td>
                <td className="font-mono text-xs">
                  {l.utm_content || "-"} / {l.utm_term || "-"}
                </td>
                <td className="max-w-xs">
                  <div className="truncate font-mono text-xs text-gray-500" title={l.url}>
                    {l.url}
                  </div>
                  <CopyButton text={l.url} label="링크 복사" className="btn mt-1 px-2 py-0.5 text-xs" />
                </td>
                <td className="text-right">{l.applicantCount}</td>
                <td className="space-x-1 text-right whitespace-nowrap">
                  {writable && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditing(l.id);
                          setForm({
                            landingId: l.landingId,
                            label: l.label,
                            utm_source: l.utm_source,
                            utm_medium: l.utm_medium,
                            utm_campaign: l.utm_campaign,
                            utm_content: l.utm_content,
                            utm_term: l.utm_term,
                          });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        수정
                      </button>
                      <button type="button" className="btn" onClick={() => act("POST", `/api/admin/utm-links/${l.id}/duplicate`)}>
                        복제
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => act("PATCH", `/api/admin/utm-links/${l.id}`, { archived: !l.archived })}
                      >
                        {l.archived ? "복원" : "보관"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
