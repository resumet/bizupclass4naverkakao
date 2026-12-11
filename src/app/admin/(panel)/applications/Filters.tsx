"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Opt = { value: string; label: string };
type F = { webinarId: string; landingId: string; utm: string; from: string; to: string; sms: string; status: string; q: string };

export function Filters({ f, webinars, landings, utmLinks }: { f: F; webinars: Opt[]; landings: Opt[]; utmLinks: Opt[] }) {
  const router = useRouter();
  const [v, setV] = useState(f);

  function go(next: F) {
    const p = new URLSearchParams();
    p.set("webinar", next.webinarId || "all");
    if (next.landingId) p.set("landing", next.landingId);
    if (next.utm) p.set("utm", next.utm);
    if (next.from) p.set("from", next.from);
    if (next.to) p.set("to", next.to);
    if (next.sms) p.set("sms", next.sms);
    if (next.status) p.set("status", next.status);
    if (next.q) p.set("q", next.q);
    router.push(`/admin/applications?${p.toString()}`);
  }

  const sel = (k: keyof F, reset: (keyof F)[] = []) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = { ...v, [k]: e.target.value };
    for (const r of reset) next[r] = "";
    setV(next);
    go(next);
  };

  return (
    <form
      className="card flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        go(v);
      }}
    >
      <label className="label">
        웨비나
        <select className="input w-56" value={v.webinarId} onChange={sel("webinarId", ["landingId", "utm"])}>
          <option value="all">전체</option>
          {webinars.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        랜딩
        <select className="input w-44" value={v.landingId} onChange={sel("landingId", ["utm"])}>
          <option value="">전체</option>
          {landings.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        UTM
        <select className="input w-44" value={v.utm} onChange={sel("utm")}>
          <option value="">전체</option>
          <option value="direct">직접 유입 (UTM 없음)</option>
          {utmLinks.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        신청일 (KST)
        <span className="flex items-center gap-1">
          <input type="date" className="input w-36" value={v.from} onChange={(e) => setV({ ...v, from: e.target.value })} />~
          <input type="date" className="input w-36" value={v.to} onChange={(e) => setV({ ...v, to: e.target.value })} />
        </span>
      </label>
      <label className="label">
        문자 상태
        <select className="input w-32" value={v.sms} onChange={sel("sms")}>
          <option value="">전체</option>
          <option value="pending">대기</option>
          <option value="requested">요청성공</option>
          <option value="delivered">발송성공</option>
          <option value="failed">실패</option>
          <option value="unknown">확인불가</option>
          <option value="cancelled">취소</option>
          <option value="none">없음</option>
        </select>
      </label>
      <label className="label">
        신청 상태
        <select className="input w-28" value={v.status} onChange={sel("status")}>
          <option value="">전체</option>
          <option value="applied">신청</option>
          <option value="cancelled">취소</option>
          <option value="deleted">삭제</option>
        </select>
      </label>
      <label className="label">
        이름/전화번호
        <input className="input w-40" value={v.q} onChange={(e) => setV({ ...v, q: e.target.value })} placeholder="검색" />
      </label>
      <button className="btn-primary">검색</button>
      <button
        type="button"
        className="btn"
        onClick={() => {
          const next = { ...v, landingId: "", utm: "", from: "", to: "", sms: "", status: "", q: "" };
          setV(next);
          go(next);
        }}
      >
        초기화
      </button>
    </form>
  );
}
