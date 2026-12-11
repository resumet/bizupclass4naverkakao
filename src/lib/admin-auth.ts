import "server-only";
import { redirect } from "next/navigation";
import { db } from "./db";
import { ApiError, assertSameOrigin } from "./http";
import { readAdminToken } from "./session";

export type Role = "owner" | "manager" | "viewer";

export type Permission =
  | "content:read"
  | "content:write"
  | "pii:read" // 마스킹 해제된 개인정보 열람
  | "pii:export"
  | "pii:edit" // 정정/재발송
  | "pii:delete"
  | "settings:write"
  | "admins:manage";

const PERMS: Record<Role, Permission[]> = {
  owner: [
    "content:read",
    "content:write",
    "pii:read",
    "pii:export",
    "pii:edit",
    "pii:delete",
    "settings:write",
    "admins:manage",
  ],
  manager: ["content:read", "content:write", "pii:read", "pii:export", "pii:edit"],
  viewer: ["content:read"],
};

export const ROLE_LABEL: Record<Role, string> = { owner: "최고관리자", manager: "운영자", viewer: "조회자" };

export type Admin = { id: string; loginId: string; name: string; role: Role };

export function can(admin: Pick<Admin, "role">, perm: Permission): boolean {
  return PERMS[admin.role]?.includes(perm) ?? false;
}

/** 쿠키 → DB 재확인(활성/세션버전). 비활성화·비밀번호 변경 시 즉시 무효화 */
export async function getAdmin(): Promise<Admin | null> {
  const tok = await readAdminToken();
  if (!tok) return null;
  const rows = await db()`
    select id, login_id, name, role from admins
    where id = ${tok.sub} and active = true and session_version = ${tok.sv}
  `;
  const r = rows[0];
  if (!r) return null;
  return { id: r.id, loginId: r.login_id, name: r.name, role: r.role };
}

/** 서버 컴포넌트(관리자 페이지)용 */
export async function requireAdminPage(perm: Permission = "content:read"): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (!can(admin, perm)) redirect("/admin/webinars?denied=1");
  return admin;
}

/** 관리자 API 용: 인증 + 권한 + (변경 요청 시) Origin 검증 */
export async function requireAdminApi(req: Request, perm: Permission): Promise<Admin> {
  if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
  const admin = await getAdmin();
  if (!admin) throw new ApiError(401, "unauthorized", "로그인이 필요합니다.");
  if (!can(admin, perm)) throw new ApiError(403, "forbidden", "권한이 없습니다.");
  return admin;
}
