import { NextResponse } from "next/server";
import { assertSameOrigin, route } from "@/lib/http";
import { ADMIN_COOKIE, cookieOptions } from "@/lib/session";

export const POST = route(async (req) => {
  assertSameOrigin(req);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", cookieOptions(0));
  return res;
});
