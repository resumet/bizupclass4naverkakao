"use client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await fetch("/api/admin/auth/logout", { method: "POST" });
        window.location.href = "/admin/login";
      }}
    >
      로그아웃
    </button>
  );
}
