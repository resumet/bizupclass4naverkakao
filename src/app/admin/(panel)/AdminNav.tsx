"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENUS = [
  { href: "/admin/webinars", label: "웨비나" },
  { href: "/admin/landings", label: "랜딩페이지" },
  { href: "/admin/utm", label: "UTM 링크" },
  { href: "/admin/applications", label: "신청자" },
  { href: "/admin/settings", label: "환경설정" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 text-sm">
      {MENUS.map((m) => {
        const active = path.startsWith(m.href);
        return (
          <Link
            key={m.href}
            href={m.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 ${active ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"}`}
          >
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}
