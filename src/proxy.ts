import { NextResponse, type NextRequest } from "next/server";

/**
 * 관리자 화면 1차 차단 (쿠키 유무만 확인).
 * 실제 인증/권한 검증은 각 서버 컴포넌트와 API 에서 DB 로 재확인한다.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  if (!req.cookies.get("atoz_admin")) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
