"use client";

import { useState } from "react";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loginId: fd.get("loginId"), password: fd.get("password") }),
    });
    if (res.ok) {
      window.location.href = "/admin/webinars";
      return;
    }
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    setError(data.message ?? "로그인에 실패했습니다.");
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="label">
        아이디
        <input name="loginId" className="input" autoComplete="username" required />
      </label>
      <label className="label">
        비밀번호
        <input name="password" type="password" className="input" autoComplete="current-password" required />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button className="btn-primary w-full py-2" disabled={busy}>
        {busy ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
