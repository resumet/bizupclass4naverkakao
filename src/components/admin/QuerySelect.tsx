"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** URL 쿼리 파라미터를 바꾸는 필터용 select */
export function QuerySelect({
  name,
  value,
  options,
  allLabel,
  resetKeys = [],
}: {
  name: string;
  value: string;
  options: { value: string; label: string }[];
  allLabel?: string;
  resetKeys?: string[];
}) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <select
      className="input w-auto max-w-xs"
      value={value}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        if (e.target.value) p.set(name, e.target.value);
        else p.delete(name);
        for (const k of [...resetKeys, "page"]) p.delete(k);
        router.push(`${path}?${p.toString()}`);
      }}
    >
      {allLabel !== undefined && <option value="">{allLabel}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
